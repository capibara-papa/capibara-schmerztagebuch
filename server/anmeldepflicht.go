// anmeldepflicht.go – Anmeldung mit Passwort als einschaltbare Option (Standard: AUS).
//
//   - Ausgeschaltet: Die App öffnet sich ohne Passwort-Abfrage und arbeitet als „Hauptbenutzer“
//     (das zuerst angelegte Konto der betroffenen Person). Weitere Benutzer (z. B. Betreuung)
//     melden sich weiterhin mit ihrem Passwort an.
//   - Eingeschaltet: wie bisher – ohne gültige Anmeldung keine Daten, automatische Abmeldung.
//   - Ein- und Ausschalten verlangt das Passwort der betroffenen Person und steht im Protokoll.
//   - Gespeichert in der Tabelle „systemeinstellung“ (nur anhängen; der neueste Wert gilt).
package main

import (
	"context"
	"net/http"
	"time"

	"golang.org/x/crypto/bcrypt"
)

const pflichtAufbau = `
CREATE TABLE IF NOT EXISTS systemeinstellung (
  nr          INTEGER PRIMARY KEY AUTOINCREMENT,
  schluessel  TEXT NOT NULL,
  wert        TEXT NOT NULL,
  benutzer_id TEXT,
  geaendert   TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS systemeinstellung_nie_aendern BEFORE UPDATE ON systemeinstellung
BEGIN SELECT RAISE(ABORT, 'Einstellungen werden nur angehängt'); END;
CREATE TRIGGER IF NOT EXISTS systemeinstellung_nie_loeschen BEFORE DELETE ON systemeinstellung
BEGIN SELECT RAISE(ABORT, 'Einstellungen werden nur angehängt'); END;
`

// anmeldungPflicht: Muss man sich mit Passwort anmelden? Ohne Eintrag gilt: nein.
func (s *Server) anmeldungPflicht() bool {
	var w string
	if s.db.QueryRow(`SELECT wert FROM systemeinstellung WHERE schluessel = 'anmeldung_pflicht' ORDER BY nr DESC LIMIT 1`).Scan(&w) != nil {
		return false
	}
	return w == "1"
}

// hauptbenutzer: das zuerst angelegte, aktive Konto der betroffenen Person.
func (s *Server) hauptbenutzer() (Benutzer, bool) {
	var b Benutzer
	err := s.db.QueryRow(`SELECT id, name, rolle, person_id FROM benutzer WHERE rolle = 'betroffen' AND aktiv = 1
		ORDER BY angelegt_am LIMIT 1`).Scan(&b.ID, &b.Name, &b.Rolle, &b.PersonID)
	return b, err == nil
}

// ohnePasswort: Benutzer für Anfragen ohne Sitzung, wenn die Anmeldung ausgeschaltet ist.
func (s *Server) ohnePasswort() (Benutzer, bool) {
	if s.anmeldungPflicht() {
		return Benutzer{}, false
	}
	return s.hauptbenutzer()
}

// mitBenutzer hängt den Benutzer an die Anfrage (für benutzerAus).
func mitBenutzer(r *http.Request, b Benutzer) *http.Request {
	return r.WithContext(context.WithValue(r.Context(), schluesselTyp{}, b))
}

// anmeldungUmschalten: POST /api/anmeldung {"pflicht": true|false, "passwort": "…"}
func (s *Server) anmeldungUmschalten(w http.ResponseWriter, r *http.Request) {
	b := benutzerAus(r)
	if b.Rolle != "betroffen" {
		fehler(w, 403, "Nur die betroffene Person kann die Anmeldung ein- oder ausschalten.")
		return
	}
	var d struct {
		Pflicht  bool   `json:"pflicht"`
		Passwort string `json:"passwort"`
	}
	if err := lies(r, &d); err != nil {
		fehler(w, 400, "Ungültige Anfrage.")
		return
	}
	var hash string
	_ = s.db.QueryRow(`SELECT passwort_hash FROM benutzer WHERE id = ?`, b.ID).Scan(&hash)
	if bcrypt.CompareHashAndPassword([]byte(hash), []byte(d.Passwort)) != nil {
		time.Sleep(1500 * time.Millisecond)
		fehler(w, 401, "Das Passwort stimmt nicht.")
		return
	}
	wert, aktion := "0", "anmeldung ausgeschaltet"
	if d.Pflicht {
		wert, aktion = "1", "anmeldung eingeschaltet"
	}
	tx, err := s.db.Begin()
	if err != nil {
		fehler(w, 500, "Datenbank nicht erreichbar.")
		return
	}
	defer tx.Rollback()
	_, err1 := tx.Exec(`INSERT INTO systemeinstellung (schluessel, wert, benutzer_id, geaendert) VALUES ('anmeldung_pflicht', ?, ?, ?)`, wert, b.ID, jetzt())
	err2 := protokolliere(tx, b.ID, geraetVon(r), aktion, "", "")
	// Beim Einschalten bleibt dieses Gerät angemeldet (sonst stünde man sofort vor der Anmeldung)
	var err3 error
	if _, _, ok := s.sitzungsBenutzer(r); d.Pflicht && !ok {
		err3 = s.neueSitzung(w, r, tx, b.ID)
	}
	if err1 != nil || err2 != nil || err3 != nil || tx.Commit() != nil {
		fehler(w, 500, "Speichern fehlgeschlagen.")
		return
	}
	antworte(w, 200, map[string]bool{"pflicht": d.Pflicht})
}
