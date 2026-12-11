// anmeldung.go – Benutzer, Anmeldung, Sitzungen und automatische Abmeldung.
//
//   - Beim allerersten Start gibt es noch keinen Benutzer: dann legt die betroffene Person
//     über /api/einrichten ihr eigenes Konto mit eigenem Passwort an.
//   - Passwörter werden nur als bcrypt-Prüfwert gespeichert, nie im Klartext.
//   - Die Sitzung steckt in einem Cookie, das Skripte nicht lesen können (HttpOnly).
//   - Nach der eingestellten Zeit ohne Bedienung ist die Sitzung ungültig (automatische Abmeldung).
//   - Jede Anmeldung, Abmeldung und Kontoänderung wird protokolliert.
package main

import (
	"context"
	"database/sql"
	"net/http"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
)

const cookieName = "stb_sitzung"

// Benutzer ist ein angemeldeter Benutzer (nur die für die App nötigen Felder).
type Benutzer struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Rolle    string `json:"rolle"`
	PersonID string `json:"person_id"`
}

type schluesselTyp struct{}

// benutzerAus holt den angemeldeten Benutzer aus dem Anfrage-Zusammenhang.
func benutzerAus(r *http.Request) Benutzer { return r.Context().Value(schluesselTyp{}).(Benutzer) }

// anzahlBenutzer: 0 bedeutet „App ist noch nicht eingerichtet“. Bei einem Datenbankfehler kommt der
// Fehler zurück – nie 0, denn „nicht eingerichtet“ würde das Anlegen eines neuen Kontos anbieten.
func (s *Server) anzahlBenutzer() (int, error) {
	var n int
	err := s.db.QueryRow(`SELECT COUNT(*) FROM benutzer`).Scan(&n)
	return n, err
}

// status: einfache Lebenszeichen-Abfrage (auch für die Systemüberwachung), ohne Gesundheitsdaten.
func (s *Server) status(w http.ResponseWriter, r *http.Request) {
	n, err := s.anzahlBenutzer()
	if err != nil {
		fehler(w, 500, "Datenbank nicht erreichbar.")
		return
	}
	antworte(w, 200, map[string]any{"ok": true, "eingerichtet": n > 0, "zeit": jetzt()})
}

// sitzungsBenutzer prüft das Sitzungs-Cookie. Abgelaufene Sitzungen werden entfernt.
func (s *Server) sitzungsBenutzer(r *http.Request) (Benutzer, string, bool) {
	c, err := r.Cookie(cookieName)
	if err != nil || len(c.Value) != 64 {
		return Benutzer{}, "", false
	}
	h := sha(c.Value)
	var b Benutzer
	var zuletzt string
	err = s.db.QueryRow(`SELECT b.id, b.name, b.rolle, b.person_id, s.zuletzt_am FROM sitzung s
		JOIN benutzer b ON b.id = s.benutzer_id WHERE s.token_hash = ? AND b.aktiv = 1`, h).
		Scan(&b.ID, &b.Name, &b.Rolle, &b.PersonID, &zuletzt)
	if err != nil {
		return Benutzer{}, "", false
	}
	t, _ := time.Parse(time.RFC3339, zuletzt)
	if time.Since(t) > time.Duration(s.k.AbmeldenMinuten)*time.Minute {
		_, _ = s.db.Exec(`DELETE FROM sitzung WHERE token_hash = ?`, h)
		_ = protokolliere(s.db, b.ID, geraetVon(r), "automatisch abgemeldet", "", "")
		return Benutzer{}, "", false
	}
	return b, h, true
}

// mitAnmeldung lässt eine Anfrage nur mit gültiger Sitzung durch und verlängert die Sitzung.
func (s *Server) mitAnmeldung(n http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		b, h, ok := s.sitzungsBenutzer(r)
		if !ok {
			// Anmeldung ausgeschaltet → ohne Passwort als Hauptbenutzer weiter (siehe anmeldepflicht.go)
			if hb, frei := s.ohnePasswort(); frei {
				n(w, mitBenutzer(r, hb))
				return
			}
			fehler(w, http.StatusUnauthorized, "Bitte melde dich an.")
			return
		}
		_, _ = s.db.Exec(`UPDATE sitzung SET zuletzt_am = ? WHERE token_hash = ?`, jetzt(), h)
		n(w, r.WithContext(context.WithValue(r.Context(), schluesselTyp{}, b)))
	}
}

// ich: wer ist angemeldet? Ohne Anmeldung kommt 401 und die Info, ob die App schon eingerichtet ist.
func (s *Server) ich(w http.ResponseWriter, r *http.Request) {
	pflicht := s.anmeldungPflicht()
	b, h, ok := s.sitzungsBenutzer(r)
	if !ok {
		hb, frei := s.ohnePasswort()
		if !frei {
			n, err := s.anzahlBenutzer()
			if err != nil {
				fehler(w, 500, "Datenbank nicht erreichbar.")
				return
			}
			antworte(w, http.StatusUnauthorized, map[string]any{"eingerichtet": n > 0, "anmeldung": pflicht})
			return
		}
		b = hb // Anmeldung ausgeschaltet: Hauptbenutzer ohne Passwort
	} else {
		_, _ = s.db.Exec(`UPDATE sitzung SET zuletzt_am = ? WHERE token_hash = ?`, jetzt(), h)
	}
	var vorname string
	_ = s.db.QueryRow(`SELECT vorname FROM person WHERE id = ?`, b.PersonID).Scan(&vorname)
	antworte(w, 200, map[string]any{"benutzer": b, "vorname": vorname, "abmelden_minuten": s.k.AbmeldenMinuten,
		"anmeldung": pflicht, "mit_sitzung": ok})
}

// Anmeldedaten aus dem Formular.
type anmeldeDaten struct {
	Name     string `json:"name"`
	Passwort string `json:"passwort"`
	Vorname  string `json:"vorname,omitempty"` // nur beim Einrichten
}

// pruefeEingaben: Name 2–40 Zeichen, Passwort mindestens 8 Zeichen.
func pruefeEingaben(d anmeldeDaten) string {
	d.Name = strings.TrimSpace(d.Name)
	if len([]rune(d.Name)) < 2 || len([]rune(d.Name)) > 40 {
		return "Der Benutzername muss 2 bis 40 Zeichen lang sein."
	}
	if len([]rune(d.Passwort)) < 8 {
		return "Das Passwort muss mindestens 8 Zeichen lang sein."
	}
	if len(d.Passwort) > 72 {
		return "Das Passwort darf höchstens 72 Zeichen lang sein."
	}
	return ""
}

// neueSitzung legt eine Sitzung an und setzt das Cookie.
func (s *Server) neueSitzung(w http.ResponseWriter, r *http.Request, tx ausfuehrer, benutzerID string) error {
	token := zufallsText()
	if _, err := tx.Exec(`INSERT INTO sitzung (token_hash, benutzer_id, geraet, angelegt_am, zuletzt_am) VALUES (?, ?, ?, ?, ?)`,
		sha(token), benutzerID, nullWenn(geraetVon(r)), jetzt(), jetzt()); err != nil {
		return err
	}
	art := http.SameSiteStrictMode
	if r.TLS != nil && len(einbettenErlaubt) > 0 {
		art = http.SameSiteNoneMode // im Rahmen (Home Assistant) angemeldet bleiben – nur verschlüsselt erlaubt
	}
	http.SetCookie(w, &http.Cookie{
		Name: cookieName, Value: token, Path: "/", HttpOnly: true, SameSite: art,
		Secure: r.TLS != nil, // sobald HTTPS läuft (Stufe 7), nur noch verschlüsselt senden
	})
	return nil
}

// einrichten: erstes Konto anlegen (nur möglich, solange es noch keinen Benutzer gibt).
func (s *Server) einrichten(w http.ResponseWriter, r *http.Request) {
	var d anmeldeDaten
	if err := lies(r, &d); err != nil {
		fehler(w, 400, "Ungültige Anfrage.")
		return
	}
	if m := pruefeEingaben(d); m != "" {
		fehler(w, 400, m)
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(d.Passwort), 12)
	if err != nil {
		fehler(w, 500, "Passwort konnte nicht verarbeitet werden.")
		return
	}
	tx, err := s.db.Begin()
	if err != nil {
		fehler(w, 500, "Datenbank nicht erreichbar.")
		return
	}
	defer tx.Rollback()
	var n int
	if err := tx.QueryRow(`SELECT COUNT(*) FROM benutzer`).Scan(&n); err != nil {
		fehler(w, 500, "Datenbank nicht erreichbar.")
		return
	}
	if n > 0 {
		fehler(w, 409, "Die App ist bereits eingerichtet. Bitte melde dich an.")
		return
	}
	vorname := strings.TrimSpace(d.Vorname)
	if vorname == "" {
		vorname = strings.TrimSpace(d.Name)
	}
	personID, benutzerID := neueID(), neueID()
	_, err1 := tx.Exec(`INSERT INTO person (id, vorname, angelegt_am) VALUES (?, ?, ?)`, personID, vorname, jetzt())
	_, err2 := tx.Exec(`INSERT INTO benutzer (id, name, rolle, person_id, passwort_hash, angelegt_am) VALUES (?, ?, 'betroffen', ?, ?, ?)`,
		benutzerID, strings.TrimSpace(d.Name), personID, string(hash), jetzt())
	err3 := protokolliere(tx, benutzerID, geraetVon(r), "app eingerichtet", benutzerID, "erstes Konto angelegt")
	err4 := s.neueSitzung(w, r, tx, benutzerID)
	if err1 != nil || err2 != nil || err3 != nil || err4 != nil || tx.Commit() != nil {
		fehler(w, 500, "Einrichten fehlgeschlagen.")
		return
	}
	antworte(w, 200, map[string]bool{"ok": true})
}

// anmelden: Name + Passwort prüfen. Bei Fehlern kurze Wartezeit, nach 5 Fehlversuchen eine
// wachsende Sperre (bremse.go) gegen Durchprobieren.
func (s *Server) anmelden(w http.ResponseWriter, r *http.Request) {
	var d anmeldeDaten
	if err := lies(r, &d); err != nil {
		fehler(w, 400, "Ungültige Anfrage.")
		return
	}
	name := strings.TrimSpace(d.Name)
	schluessel := bremsSchluessel(r, name)
	if rest, ja := anmeldeBremse.gesperrt(schluessel); ja {
		zuVieleVersuche(w, rest) // ohne Datenbank und ohne Protokoll: Sperre nicht als Hebel nutzbar
		return
	}
	var id, hash string
	var err error
	zuLang := len([]rune(name)) > bremseMaxName
	if !zuLang {
		err = s.db.QueryRow(`SELECT id, passwort_hash FROM benutzer WHERE name = ? AND aktiv = 1`, name).Scan(&id, &hash)
	}
	if zuLang || err != nil || bcrypt.CompareHashAndPassword([]byte(hash), []byte(d.Passwort)) != nil {
		anmeldeBremse.fehlschlag(schluessel)
		time.Sleep(fehlWartezeit)
		_ = protokolliere(s.db, "", geraetVon(r), "anmeldung fehlgeschlagen", "", "Name: "+kuerze(name, bremseMaxName))
		fehler(w, 401, "Benutzername oder Passwort stimmt nicht.")
		return
	}
	tx, err := s.db.Begin()
	if err != nil {
		fehler(w, 500, "Datenbank nicht erreichbar.")
		return
	}
	defer tx.Rollback()
	if s.neueSitzung(w, r, tx, id) != nil || protokolliere(tx, id, geraetVon(r), "angemeldet", "", "") != nil || tx.Commit() != nil {
		fehler(w, 500, "Anmeldung fehlgeschlagen.")
		return
	}
	anmeldeBremse.erfolg(schluessel)
	antworte(w, 200, map[string]bool{"ok": true})
}

// abmelden: Sitzung entfernen und Cookie löschen.
func (s *Server) abmelden(w http.ResponseWriter, r *http.Request) {
	if b, h, ok := s.sitzungsBenutzer(r); ok {
		_, _ = s.db.Exec(`DELETE FROM sitzung WHERE token_hash = ?`, h)
		_ = protokolliere(s.db, b.ID, geraetVon(r), "abgemeldet", "", "")
	}
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: "", Path: "/", MaxAge: -1, HttpOnly: true, SameSite: http.SameSiteStrictMode})
	antworte(w, 200, map[string]bool{"ok": true})
}

// passwortAendern: altes Passwort bestätigen, neues setzen; alle anderen Sitzungen werden beendet.
func (s *Server) passwortAendern(w http.ResponseWriter, r *http.Request) {
	b := benutzerAus(r)
	var d struct {
		Alt string `json:"alt"`
		Neu string `json:"neu"`
	}
	if err := lies(r, &d); err != nil {
		fehler(w, 400, "Ungültige Anfrage.")
		return
	}
	schluessel := bremsSchluessel(r, b.Name)
	if rest, ja := anmeldeBremse.gesperrt(schluessel); ja {
		zuVieleVersuche(w, rest)
		return
	}
	var hash string
	if err := s.db.QueryRow(`SELECT passwort_hash FROM benutzer WHERE id = ?`, b.ID).Scan(&hash); err != nil {
		fehler(w, 500, "Datenbank nicht erreichbar.")
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(hash), []byte(d.Alt)) != nil {
		anmeldeBremse.fehlschlag(schluessel)
		time.Sleep(fehlWartezeit)
		fehler(w, 401, "Das bisherige Passwort stimmt nicht.")
		return
	}
	anmeldeBremse.erfolg(schluessel)
	if m := pruefeEingaben(anmeldeDaten{Name: b.Name, Passwort: d.Neu}); m != "" {
		fehler(w, 400, m)
		return
	}
	neu, _ := bcrypt.GenerateFromPassword([]byte(d.Neu), 12)
	// Eigene Sitzung behalten, alle anderen beenden. Ohne Cookie (Anmeldung aus) gibt es keine
	// eigene Sitzung – dann werden alle Sitzungen dieses Benutzers beendet (altes Passwort ist geprüft).
	eigene := ""
	if c, err := r.Cookie(cookieName); err == nil {
		eigene = sha(c.Value)
	}
	tx, err := s.db.Begin()
	if err != nil {
		fehler(w, 500, "Datenbank nicht erreichbar.")
		return
	}
	defer tx.Rollback()
	_, e1 := tx.Exec(`UPDATE benutzer SET passwort_hash = ? WHERE id = ?`, string(neu), b.ID)
	_, e2 := tx.Exec(`DELETE FROM sitzung WHERE benutzer_id = ? AND token_hash <> ?`, b.ID, eigene)
	e3 := protokolliere(tx, b.ID, geraetVon(r), "passwort geändert", b.ID, "")
	if e1 != nil || e2 != nil || e3 != nil || tx.Commit() != nil {
		fehler(w, 500, "Passwort konnte nicht geändert werden.")
		return
	}
	antworte(w, 200, map[string]bool{"ok": true})
}

// benutzerListe: alle Benutzer derselben Person (ohne Passwörter).
func (s *Server) benutzerListe(w http.ResponseWriter, r *http.Request) {
	b := benutzerAus(r)
	zeilen, err := s.db.Query(`SELECT id, name, rolle, person_id, aktiv, angelegt_am FROM benutzer WHERE person_id = ? ORDER BY angelegt_am`, b.PersonID)
	if err != nil {
		fehler(w, 500, "Datenbank nicht erreichbar.")
		return
	}
	defer zeilen.Close()
	liste := []map[string]any{}
	for zeilen.Next() {
		var x Benutzer
		var aktiv int
		var am string
		if err := zeilen.Scan(&x.ID, &x.Name, &x.Rolle, &x.PersonID, &aktiv, &am); err != nil {
			fehler(w, 500, "Datenbank nicht lesbar.")
			return
		}
		liste = append(liste, map[string]any{"id": x.ID, "name": x.Name, "rolle": x.Rolle, "aktiv": aktiv == 1, "angelegt_am": am})
	}
	if zeilen.Err() != nil {
		fehler(w, 500, "Datenbank nicht lesbar.")
		return
	}
	antworte(w, 200, liste)
}

// benutzerAnlegen: weiteres Konto (z. B. Betreuungsperson) für dasselbe Tagebuch anlegen.
// Nur die betroffene Person selbst darf das.
func (s *Server) benutzerAnlegen(w http.ResponseWriter, r *http.Request) {
	b := benutzerAus(r)
	if b.Rolle != "betroffen" {
		fehler(w, 403, "Nur die betroffene Person kann weitere Benutzer anlegen.")
		return
	}
	var d struct {
		Name     string `json:"name"`
		Passwort string `json:"passwort"`
		Rolle    string `json:"rolle"`
	}
	if err := lies(r, &d); err != nil || (d.Rolle != "betroffen" && d.Rolle != "betreuung") {
		fehler(w, 400, "Ungültige Anfrage.")
		return
	}
	if m := pruefeEingaben(anmeldeDaten{Name: d.Name, Passwort: d.Passwort}); m != "" {
		fehler(w, 400, m)
		return
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte(d.Passwort), 12)
	id := neueID()
	tx, err := s.db.Begin()
	if err != nil {
		fehler(w, 500, "Datenbank nicht erreichbar.")
		return
	}
	defer tx.Rollback()
	if _, err := tx.Exec(`INSERT INTO benutzer (id, name, rolle, person_id, passwort_hash, angelegt_am, angelegt_von) VALUES (?, ?, ?, ?, ?, ?, ?)`,
		id, strings.TrimSpace(d.Name), d.Rolle, b.PersonID, string(hash), jetzt(), b.ID); err != nil {
		fehler(w, 409, "Diesen Benutzernamen gibt es schon.")
		return
	}
	if protokolliere(tx, b.ID, geraetVon(r), "benutzer angelegt", id, d.Rolle+": "+strings.TrimSpace(d.Name)) != nil || tx.Commit() != nil {
		fehler(w, 500, "Benutzer konnte nicht angelegt werden.")
		return
	}
	antworte(w, 200, map[string]string{"id": id})
}

// sicherstellen, dass sql benutzt wird (für ausfuehrer mit *sql.Tx)
var _ ausfuehrer = (*sql.Tx)(nil)
