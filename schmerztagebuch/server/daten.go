// daten.go – Einträge speichern und lesen, Protokoll lesen, Unverändertheit prüfen.
//
// Alle Einträge (Befinden, Schmerz, Beschwerden, Anamnese, Einstellungen, Markierungen …)
// landen in der Tabelle „daten“. Jeder Eintrag hat eine vom Gerät erzeugte Kennung:
//   - kommt derselbe Eintrag beim Abgleich ein zweites Mal, wird er erkannt und nicht doppelt gespeichert
//   - kommt unter derselben Kennung ein ANDERER Inhalt, wird das abgelehnt (nichts wird überschrieben)
//
// Die Prüfsumme über alle Felder erlaubt jederzeit den Nachweis, dass nichts verändert wurde.
package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"regexp"
	"strings"
	"time"
)

// erlaubte Arten von Einträgen
var erlaubteArten = map[string]bool{
	"befinden": true, "schmerz": true, "beschwerde": true, "anamnese": true,
	"einstellungen": true, "markierung": true, "notiz": true, "foto": true,
	// seit 18.11.2026: Medikament genommen, Auslöser (Wetter, Schlaf …), Frage an den Arzt
	"medikament": true, "ausloeser": true, "arztfrage": true,
	// seit 22.11.2026: eigene Medikamentenliste (PZN → Name) und Blutzucker/Blutdruck (werden nach 365 Tagen gelöscht)
	"pzn": true, "vitalwert": true,
	// seit 23.11.2026: gescannte Befunde/Dokumente (Seiten = bereits hochgeladene Fotos, Kategorie)
	"dokument": true,
}

var uuidMuster = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

// Eintrag so, wie die App ihn schickt bzw. zurückbekommt.
type Eintrag struct {
	ID         string          `json:"id"`
	Art        string          `json:"art"`
	Ereignis   string          `json:"ereignis,omitempty"`
	Eingabe    string          `json:"eingabe"`
	Ersetzt    string          `json:"ersetzt,omitempty"`
	Inhalt     json.RawMessage `json:"inhalt"`
	BenutzerID string          `json:"benutzer_id,omitempty"` // nur in Antworten
	Benutzer   string          `json:"benutzer,omitempty"`    // Name, nur in Antworten
	Empfangen  string          `json:"empfangen,omitempty"`   // nur in Antworten
}

// pruefsummeVon bildet den Prüfwert über alle gespeicherten Felder.
func pruefsummeVon(id, art, person, benutzer, ereignis, eingabe, ersetzt, inhalt string) string {
	return sha(strings.Join([]string{id, art, person, benutzer, ereignis, eingabe, ersetzt, inhalt}, "\x1f"))
}

// gueltigeZeit prüft, ob ein Text eine gültige Zeitangabe (RFC 3339) ist.
func gueltigeZeit(t string) bool { _, err := time.Parse(time.RFC3339, t); return err == nil }

// datenSpeichern nimmt einen oder mehrere Einträge an (auch für den späteren Abgleich vom Handy).
// Antwort je Eintrag: "gespeichert", "bereits vorhanden" oder eine Fehlermeldung.
func (s *Server) datenSpeichern(w http.ResponseWriter, r *http.Request) {
	b := benutzerAus(r)
	var anfrage struct {
		Eintraege []Eintrag `json:"eintraege"`
	}
	if err := lies(r, &anfrage); err != nil || len(anfrage.Eintraege) == 0 || len(anfrage.Eintraege) > 500 {
		// Achtung: Genau dieser Text wird vom Frontend erkannt (src/lib/daten/nicht-uebertragbar.ts,
		// Konstante ABGELEHNT; genutzt in speicher.svelte.ts), um zu große Pakete zu halbieren – nicht ändern, ohne dort anzupassen.
		fehler(w, 400, "Ungültige Anfrage.")
		return
	}
	ergebnis := map[string]string{}
	for _, e := range anfrage.Eintraege {
		ergebnis[e.ID] = s.speichereEinen(r, b, e)
	}
	antworte(w, 200, map[string]any{"ergebnis": ergebnis})
}

// speichereEinen prüft und speichert einen einzelnen Eintrag in einer eigenen Transaktion.
func (s *Server) speichereEinen(r *http.Request, b Benutzer, e Eintrag) string {
	// ---- Prüfungen ----
	if !uuidMuster.MatchString(e.ID) {
		return "ungültige Kennung"
	}
	if !erlaubteArten[e.Art] {
		return "unbekannte Art"
	}
	if !gueltigeZeit(e.Eingabe) || (e.Ereignis != "" && !gueltigeZeit(e.Ereignis)) {
		return "ungültige Zeitangabe"
	}
	var kompakt bytes.Buffer
	if err := json.Compact(&kompakt, e.Inhalt); err != nil || kompakt.Len() == 0 || kompakt.Bytes()[0] != '{' {
		return "ungültiger Inhalt"
	}
	inhalt := kompakt.String()
	if e.Art == "foto" {
		if meldung := s.fotoEintragPruefen(inhalt, b.PersonID); meldung != "" {
			return meldung
		}
	}
	if e.Art == "dokument" {
		if meldung := s.dokumentEintragPruefen(inhalt, b.PersonID); meldung != "" {
			return meldung
		}
	}
	summe := pruefsummeVon(e.ID, e.Art, b.PersonID, b.ID, e.Ereignis, e.Eingabe, e.Ersetzt, inhalt)

	tx, err := s.db.Begin()
	if err != nil {
		return "Datenbank nicht erreichbar"
	}
	defer tx.Rollback()

	// Schon vorhanden? Dann nur bestätigen, wenn es wirklich derselbe Eintrag ist.
	var alteSumme string
	if tx.QueryRow(`SELECT pruefsumme FROM daten WHERE id = ?`, e.ID).Scan(&alteSumme) == nil {
		if alteSumme == summe {
			return "bereits vorhanden"
		}
		return "Kennung schon mit anderem Inhalt belegt – nichts überschrieben"
	}
	// Korrektur: der ersetzte Eintrag muss zum selben Tagebuch und zur selben Art gehören
	aktion := "eintrag:" + e.Art
	if e.Ersetzt != "" {
		var art, person string
		if tx.QueryRow(`SELECT art, person_id FROM daten WHERE id = ?`, e.Ersetzt).Scan(&art, &person) != nil || person != b.PersonID || art != e.Art {
			return "zu korrigierender Eintrag nicht gefunden"
		}
		aktion = "korrektur:" + e.Art
	}
	if e.Art == "markierung" {
		aktion = "markiert"
	}
	_, err = tx.Exec(`INSERT INTO daten (id, art, person_id, benutzer_id, geraet, ereignis, eingabe, empfangen, ersetzt, inhalt, pruefsumme)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		e.ID, e.Art, b.PersonID, b.ID, nullWenn(geraetVon(r)), nullWenn(e.Ereignis), e.Eingabe, jetzt(), nullWenn(e.Ersetzt), inhalt, summe)
	if err != nil {
		return "Speichern fehlgeschlagen"
	}
	if protokolliere(tx, b.ID, geraetVon(r), aktion, e.ID, "") != nil || tx.Commit() != nil {
		return "Speichern fehlgeschlagen"
	}
	return "gespeichert"
}

// datenLesen liefert alle Einträge des Tagebuchs, wahlweise nur einer Art oder seit einem Zeitpunkt.
func (s *Server) datenLesen(w http.ResponseWriter, r *http.Request) {
	b := benutzerAus(r)
	art, seit := r.URL.Query().Get("art"), r.URL.Query().Get("seit")
	zeilen, err := s.db.Query(`SELECT d.id, d.art, COALESCE(d.ereignis, ''), d.eingabe, COALESCE(d.ersetzt, ''), d.inhalt, d.benutzer_id, u.name, d.empfangen
		FROM daten d JOIN benutzer u ON u.id = d.benutzer_id
		WHERE d.person_id = ? AND (? = '' OR d.art = ?) AND (? = '' OR d.empfangen > ?)
		ORDER BY d.empfangen, d.rowid`, b.PersonID, art, art, seit, seit)
	if err != nil {
		fehler(w, 500, "Datenbank nicht erreichbar.")
		return
	}
	defer zeilen.Close()
	liste := []Eintrag{}
	for zeilen.Next() {
		var e Eintrag
		var inhalt string
		if err := zeilen.Scan(&e.ID, &e.Art, &e.Ereignis, &e.Eingabe, &e.Ersetzt, &inhalt, &e.BenutzerID, &e.Benutzer, &e.Empfangen); err != nil {
			fehler(w, 500, "Datenbank nicht lesbar.")
			return
		}
		e.Inhalt = json.RawMessage(inhalt)
		liste = append(liste, e)
	}
	if zeilen.Err() != nil {
		fehler(w, 500, "Datenbank nicht lesbar.")
		return
	}
	antworte(w, 200, liste)
}

// protokollLesen: „Was ist wann passiert?“ – die letzten Aktionen der Benutzer dieses Tagebuchs.
func (s *Server) protokollLesen(w http.ResponseWriter, r *http.Request) {
	b := benutzerAus(r)
	zeilen, err := s.db.Query(`SELECT p.nr, p.wann, COALESCE(u.name, ''), COALESCE(p.geraet, ''), p.aktion, COALESCE(p.ziel, ''), COALESCE(p.details, '')
		FROM protokoll p LEFT JOIN benutzer u ON u.id = p.benutzer_id
		WHERE p.benutzer_id IS NULL OR u.person_id = ? ORDER BY p.nr DESC LIMIT 500`, b.PersonID)
	if err != nil {
		fehler(w, 500, "Datenbank nicht erreichbar.")
		return
	}
	defer zeilen.Close()
	liste := []map[string]any{}
	for zeilen.Next() {
		var nr int
		var wann, wer, geraet, aktion, ziel, details string
		if err := zeilen.Scan(&nr, &wann, &wer, &geraet, &aktion, &ziel, &details); err != nil {
			fehler(w, 500, "Datenbank nicht lesbar.")
			return
		}
		liste = append(liste, map[string]any{"nr": nr, "wann": wann, "wer": wer, "geraet": geraet, "aktion": aktion, "ziel": ziel, "details": details})
	}
	if zeilen.Err() != nil {
		fehler(w, 500, "Datenbank nicht lesbar.")
		return
	}
	antworte(w, 200, liste)
}

// pruefung rechnet die Prüfsumme jedes Eintrags nach und lässt SQLite die Datei prüfen.
// So lässt sich nach jedem Update belegen, dass alle Einträge vollständig und unverändert sind.
func (s *Server) pruefung(w http.ResponseWriter, r *http.Request) {
	var integritaet string
	_ = s.db.QueryRow(`PRAGMA integrity_check`).Scan(&integritaet)
	zeilen, err := s.db.Query(`SELECT id, art, person_id, benutzer_id, COALESCE(ereignis, ''), eingabe, COALESCE(ersetzt, ''), inhalt, pruefsumme FROM daten`)
	if err != nil {
		fehler(w, 500, "Datenbank nicht erreichbar.")
		return
	}
	defer zeilen.Close()
	anzahl, abweichend := 0, []string{}
	for zeilen.Next() {
		var id, art, person, benutzer, ereignis, eingabe, ersetzt, inhalt, summe string
		anzahl++
		if err := zeilen.Scan(&id, &art, &person, &benutzer, &ereignis, &eingabe, &ersetzt, &inhalt, &summe); err != nil {
			abweichend = append(abweichend, "Datenbank: Zeile nicht lesbar")
			continue
		}
		if pruefsummeVon(id, art, person, benutzer, ereignis, eingabe, ersetzt, inhalt) != summe {
			abweichend = append(abweichend, id)
		}
	}
	if zeilen.Err() != nil {
		abweichend = append(abweichend, "Datenbank")
	}
	zeilen.Close() // vor dem Nachrechnen der Fotos freigeben (nur eine Datenbankverbindung)
	fotos, fotosAbweichend := s.fotosPruefen()
	antworte(w, 200, map[string]any{"datei": integritaet, "eintraege": anzahl, "abweichend": abweichend,
		"fotos": fotos, "fotos_abweichend": fotosAbweichend,
		"ok": integritaet == "ok" && len(abweichend) == 0 && len(fotosAbweichend) == 0})
}
