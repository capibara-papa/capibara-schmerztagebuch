// datenbank.go – Aufbau der SQLite-Datenbank und gemeinsame Hilfsfunktionen.
//
// GRUNDREGEL (Datenintegrität): Einträge werden nur ANGEHÄNGT, nie verändert oder gelöscht.
// Das erzwingt die Datenbank selbst mit Sperren (Triggern), nicht nur die Oberfläche:
//   • daten      – alle Einträge (Befinden, Schmerz, Beschwerden, Anamnese, Einstellungen …)
//   • protokoll  – jede Aktion mit Zeit, Benutzer und Gerät
// Korrekturen sind neue Fassungen (Feld „ersetzt“), Fehleinträge werden als „irrtümlich“
// markiert (eigener Eintrag der Art „markierung“). Die alte Fassung bleibt immer erhalten.
//
// Spätere Änderungen am Aufbau nur durch HINZUFÜGEN (neue Tabellen/Felder), nie durch Umbauen.
package main

import (
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	_ "modernc.org/sqlite" // SQLite rein in Go (kein C-Compiler nötig)
)

// Server bündelt Datenbank und Einstellungen für alle Schnittstellen.
type Server struct {
	db *sql.DB
	k  Konfig
}

// aufbau: alle Tabellen und Sperren. „IF NOT EXISTS“ → bei jedem Start gefahrlos ausführbar.
const aufbau = `
CREATE TABLE IF NOT EXISTS person (
  id          TEXT PRIMARY KEY,           -- wessen Tagebuch (später mehrere Personen möglich)
  vorname     TEXT NOT NULL,
  angelegt_am TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS person_nie_loeschen BEFORE DELETE ON person
BEGIN SELECT RAISE(ABORT, 'Personen werden nie gelöscht'); END;

CREATE TABLE IF NOT EXISTS benutzer (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL UNIQUE COLLATE NOCASE,  -- Anmeldename
  rolle         TEXT NOT NULL CHECK (rolle IN ('betroffen', 'betreuung')),
  person_id     TEXT NOT NULL REFERENCES person(id),  -- für wessen Tagebuch er einträgt
  passwort_hash TEXT NOT NULL,
  aktiv         INTEGER NOT NULL DEFAULT 1,
  angelegt_am   TEXT NOT NULL,
  angelegt_von  TEXT
);
CREATE TRIGGER IF NOT EXISTS benutzer_nie_loeschen BEFORE DELETE ON benutzer
BEGIN SELECT RAISE(ABORT, 'Benutzer werden nie gelöscht, nur deaktiviert'); END;
CREATE TRIGGER IF NOT EXISTS benutzer_feste_felder BEFORE UPDATE OF id, name, rolle, person_id, angelegt_am, angelegt_von ON benutzer
BEGIN SELECT RAISE(ABORT, 'Diese Felder eines Benutzers sind unveränderlich'); END;

-- Sitzungen dürfen gelöscht werden (Abmelden); gespeichert wird nur ein Prüfwert des Schlüssels
CREATE TABLE IF NOT EXISTS sitzung (
  token_hash  TEXT PRIMARY KEY,
  benutzer_id TEXT NOT NULL REFERENCES benutzer(id),
  geraet      TEXT,
  angelegt_am TEXT NOT NULL,
  zuletzt_am  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS daten (
  id          TEXT PRIMARY KEY,   -- eindeutige Kennung, vom Gerät erzeugt → beim Abgleich nichts doppelt
  art         TEXT NOT NULL,      -- befinden, schmerz, beschwerde, anamnese, einstellungen, markierung, notiz, foto, medikament, ausloeser, arztfrage
  person_id   TEXT NOT NULL REFERENCES person(id),
  benutzer_id TEXT NOT NULL REFERENCES benutzer(id), -- eingetragen von
  geraet      TEXT,
  ereignis    TEXT,               -- Ereigniszeit (wann es war)
  eingabe     TEXT NOT NULL,      -- Eingabezeit am Gerät (nicht änderbar)
  empfangen   TEXT NOT NULL,      -- Zeit, zu der der Pi den Eintrag erhalten hat
  ersetzt     TEXT REFERENCES daten(id), -- Korrektur: neue Fassung von diesem Eintrag
  inhalt      TEXT NOT NULL,      -- eigentliche Angaben als JSON
  pruefsumme  TEXT NOT NULL       -- SHA-256 über alle Felder → spätere Prüfung auf Unverändertheit
);
CREATE INDEX IF NOT EXISTS daten_art ON daten(person_id, art, ereignis);
CREATE TRIGGER IF NOT EXISTS daten_nie_aendern BEFORE UPDATE ON daten
BEGIN SELECT RAISE(ABORT, 'Einträge sind unveränderlich – Korrektur nur als neue Fassung'); END;
CREATE TRIGGER IF NOT EXISTS daten_nie_loeschen BEFORE DELETE ON daten
BEGIN SELECT RAISE(ABORT, 'Einträge werden nie gelöscht – höchstens als irrtümlich markiert'); END;

CREATE TABLE IF NOT EXISTS protokoll (
  nr          INTEGER PRIMARY KEY AUTOINCREMENT,
  wann        TEXT NOT NULL,
  benutzer_id TEXT,
  geraet      TEXT,
  aktion      TEXT NOT NULL,     -- z. B. „angemeldet“, „eintrag:schmerz“, „korrektur:befinden“
  ziel        TEXT,              -- betroffene Kennung
  details     TEXT
);
CREATE TRIGGER IF NOT EXISTS protokoll_nie_aendern BEFORE UPDATE ON protokoll
BEGIN SELECT RAISE(ABORT, 'Das Protokoll ist unveränderlich'); END;
CREATE TRIGGER IF NOT EXISTS protokoll_nie_loeschen BEFORE DELETE ON protokoll
BEGIN SELECT RAISE(ABORT, 'Das Protokoll wird nie gelöscht'); END;
`

// oeffneDatenbank öffnet (oder erzeugt) schmerz.db und legt Tabellen und Sperren an.
func oeffneDatenbank(pfad string) (*sql.DB, error) {
	// WAL: Lesen und Schreiben gleichzeitig; busy_timeout: kurz warten statt Fehler; Fremdschlüssel prüfen
	db, err := sql.Open("sqlite", "file:"+pfad+"?_pragma=journal_mode(WAL)&_pragma=busy_timeout(5000)&_pragma=foreign_keys(1)&_pragma=synchronous(FULL)")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1) // SQLite: ein Schreiber zur Zeit – so gibt es keine Sperrkonflikte
	if _, err := db.Exec(aufbau); err != nil {
		return nil, fmt.Errorf("Aufbau: %w", err)
	}
	return db, nil
}

// jetzt liefert die aktuelle Zeit als Text in UTC (sekundengenau, sortierbar).
func jetzt() string { return time.Now().UTC().Format(time.RFC3339) }

// neueID erzeugt eine zufällige Kennung (UUID Version 4).
func neueID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	b[6] = (b[6] & 0x0f) | 0x40
	b[8] = (b[8] & 0x3f) | 0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}

// zufallsText erzeugt einen langen, nicht erratbaren Schlüssel (für Sitzungen).
func zufallsText() string {
	b := make([]byte, 32)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// sha erzeugt den SHA-256-Prüfwert eines Textes.
func sha(t string) string { s := sha256.Sum256([]byte(t)); return hex.EncodeToString(s[:]) }

// protokolliere hängt eine Zeile an das Protokoll an (innerhalb derselben Transaktion wie die Aktion).
type ausfuehrer interface {
	Exec(query string, args ...any) (sql.Result, error)
}

func protokolliere(db ausfuehrer, benutzerID, geraet, aktion, ziel, details string) error {
	_, err := db.Exec(`INSERT INTO protokoll (wann, benutzer_id, geraet, aktion, ziel, details) VALUES (?, ?, ?, ?, ?, ?)`,
		jetzt(), nullWenn(benutzerID), nullWenn(geraet), aktion, nullWenn(ziel), nullWenn(details))
	return err
}

// nullWenn macht aus einem leeren Text ein NULL in der Datenbank.
func nullWenn(t string) any {
	if t == "" {
		return nil
	}
	return t
}

// geraetVon liest die Gerätekennung, die die App bei jeder Anfrage mitschickt (für das Protokoll).
func geraetVon(r *http.Request) string {
	g := r.Header.Get("X-Geraet")
	if len(g) > 80 {
		g = g[:80]
	}
	return g
}

// antworte schreibt eine JSON-Antwort.
func antworte(w http.ResponseWriter, status int, wert any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store") // Gesundheitsdaten nie zwischenspeichern
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(wert)
}

// fehler schreibt eine verständliche Fehlermeldung als JSON.
func fehler(w http.ResponseWriter, status int, meldung string) {
	antworte(w, status, map[string]string{"fehler": meldung})
}

// lies dekodiert den JSON-Inhalt einer Anfrage (höchstens 2 MB).
func lies(r *http.Request, ziel any) error {
	r.Body = http.MaxBytesReader(nil, r.Body, 2<<20)
	d := json.NewDecoder(r.Body)
	d.DisallowUnknownFields()
	return d.Decode(ziel)
}
