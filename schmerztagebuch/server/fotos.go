// fotos.go – Fotos hochladen, abrufen und prüfen.
//
//   - Jede Bilddatei wird unter ihrem SHA-256-Prüfwert gespeichert: daten/fotos/<prüfwert>.<endung>
//     Gleicher Inhalt → gleicher Name: nichts wird doppelt abgelegt, jede Veränderung wäre erkennbar.
//   - Dateien werden nie überschrieben oder gelöscht. Das ORIGINAL bleibt immer erhalten;
//     ein Ausschnitt (Zuschnitt in der App) ist eine eigene, zusätzliche Datei.
//   - Welche Fotos zu welchem Tagebuch gehören, steht in der Tabelle „foto“ (nur anhängen).
//   - Wann/wo/was (Stelle, Beschreibung, Original + Ausschnitt) ist ein normaler Eintrag der Art „foto“.
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
)

// fotoAufbau: Zuordnung Foto ↔ Tagebuch, mit Sperren gegen Ändern und Löschen.
const fotoAufbau = `
CREATE TABLE IF NOT EXISTS foto (
  sha         TEXT NOT NULL,                         -- SHA-256 des Dateiinhalts = Dateiname
  person_id   TEXT NOT NULL REFERENCES person(id),   -- zu wessen Tagebuch das Foto gehört
  typ         TEXT NOT NULL,                         -- image/jpeg, image/png, image/webp
  groesse     INTEGER NOT NULL,                      -- Bytes
  benutzer_id TEXT NOT NULL REFERENCES benutzer(id), -- hochgeladen von
  empfangen   TEXT NOT NULL,
  PRIMARY KEY (sha, person_id)
);
CREATE TRIGGER IF NOT EXISTS foto_nie_aendern BEFORE UPDATE ON foto
BEGIN SELECT RAISE(ABORT, 'Fotos sind unveränderlich'); END;
CREATE TRIGGER IF NOT EXISTS foto_nie_loeschen BEFORE DELETE ON foto
BEGIN SELECT RAISE(ABORT, 'Fotos werden nie gelöscht'); END;
`

var fotoTypen = map[string]string{"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
var shaMuster = regexp.MustCompile(`^[0-9a-f]{64}$`)

const maxFoto = 15 << 20 // höchstens 15 MB je Bild

func (s *Server) fotoOrdner() string { return filepath.Join(s.k.Daten, "fotos") }

// fotoHochladen nimmt ein Bild als rohe Datei entgegen (Content-Type image/jpeg|png|webp).
// Antwort: {"sha": "...", "typ": "...", "groesse": 123}
func (s *Server) fotoHochladen(w http.ResponseWriter, r *http.Request) {
	b := benutzerAus(r)
	typ := r.Header.Get("Content-Type")
	endung, ok := fotoTypen[typ]
	if !ok {
		fehler(w, 415, "Nur JPEG-, PNG- oder WebP-Bilder.")
		return
	}
	roh, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxFoto))
	if err != nil || len(roh) == 0 {
		fehler(w, 413, "Das Foto ist zu groß (höchstens 15 MB) oder leer.")
		return
	}
	// Ist es wirklich ein Bild der angegebenen Art? (die ersten Bytes verraten es)
	if http.DetectContentType(roh) != typ {
		fehler(w, 415, "Die Datei ist kein passendes Bild.")
		return
	}
	s1 := sha256.Sum256(roh)
	summe := hex.EncodeToString(s1[:])
	if err := os.MkdirAll(s.fotoOrdner(), 0o700); err != nil {
		fehler(w, 500, "Fotoordner nicht anlegbar.")
		return
	}
	if err := fotoAblegen(s.fotoOrdner(), summe, endung, roh); err != nil {
		fehler(w, 500, "Foto konnte nicht gespeichert werden.")
		return
	}
	tx, err := s.db.Begin()
	if err != nil {
		fehler(w, 500, "Datenbank nicht erreichbar.")
		return
	}
	defer tx.Rollback()
	res, err := tx.Exec(`INSERT OR IGNORE INTO foto (sha, person_id, typ, groesse, benutzer_id, empfangen) VALUES (?, ?, ?, ?, ?, ?)`,
		summe, b.PersonID, typ, len(roh), b.ID, jetzt())
	if err != nil {
		fehler(w, 500, "Foto konnte nicht eingetragen werden.")
		return
	}
	if n, _ := res.RowsAffected(); n > 0 {
		if protokolliere(tx, b.ID, geraetVon(r), "foto_hochgeladen", summe, typ+" "+strconv.Itoa(len(roh))+" Bytes") != nil {
			fehler(w, 500, "Protokoll fehlgeschlagen.")
			return
		}
	}
	if tx.Commit() != nil {
		fehler(w, 500, "Speichern fehlgeschlagen.")
		return
	}
	antworte(w, 200, map[string]any{"sha": summe, "typ": typ, "groesse": len(roh)})
}

// fotoAblegen speichert ein Bild unter <ordner>/<summe>.<endung>, falls es dort noch nicht liegt.
// Erst in eine eigene Zwischendatei (eindeutiger Name, auch bei gleichzeitigem Hochladen desselben Bildes)
// schreiben, auf die Karte zwingen, dann umbenennen → nie eine halb geschriebene Datei unter dem
// endgültigen Namen. Ist die Datei inzwischen da (paralleles Hochladen), ist das kein Fehler.
func fotoAblegen(ordner, summe, endung string, roh []byte) error {
	pfad := filepath.Join(ordner, summe+"."+endung)
	if _, err := os.Stat(pfad); err == nil {
		return nil
	}
	f, err := os.CreateTemp(ordner, summe+".*.neu")
	if err != nil {
		return err
	}
	tmp := f.Name()
	_, err = f.Write(roh)
	if err == nil {
		err = f.Sync()
	}
	if e := f.Close(); err == nil {
		err = e
	}
	if err == nil {
		if _, e := os.Stat(pfad); e == nil {
			os.Remove(tmp) // ein gleichzeitiges Hochladen war schneller – Inhalt ist gleich
			return nil
		}
		err = os.Rename(tmp, pfad)
	}
	if err != nil {
		os.Remove(tmp)
		if _, e := os.Stat(pfad); e == nil {
			return nil // z. B. Umbenennen scheiterte, weil die Datei gerade entstanden ist
		}
		return err
	}
	return nil
}

// fotoLesen liefert ein Foto – nur, wenn es zum Tagebuch des angemeldeten Benutzers gehört.
func (s *Server) fotoLesen(w http.ResponseWriter, r *http.Request) {
	b := benutzerAus(r)
	summe := r.PathValue("sha")
	var typ string
	if !shaMuster.MatchString(summe) || s.db.QueryRow(`SELECT typ FROM foto WHERE sha = ? AND person_id = ?`, summe, b.PersonID).Scan(&typ) != nil {
		fehler(w, 404, "Foto nicht gefunden.")
		return
	}
	f, err := os.Open(filepath.Join(s.fotoOrdner(), summe+"."+fotoTypen[typ]))
	if err != nil {
		fehler(w, 404, "Fotodatei fehlt.")
		return
	}
	defer f.Close()
	info, _ := f.Stat()
	w.Header().Set("Content-Type", typ)
	w.Header().Set("Cache-Control", "private, no-store") // Gesundheitsdaten nicht zwischenspeichern
	http.ServeContent(w, r, "", info.ModTime(), f)
}

// fotoVorhanden prüft, ob ein Foto (Prüfwert) zum Tagebuch gehört – für Einträge der Art „foto“.
func (s *Server) fotoVorhanden(summe, person string) bool {
	var n int
	return shaMuster.MatchString(summe) &&
		s.db.QueryRow(`SELECT COUNT(*) FROM foto WHERE sha = ? AND person_id = ?`, summe, person).Scan(&n) == nil && n > 0
}

// fotoEintragPruefen: Ein Eintrag „foto“ darf nur auf bereits hochgeladene Fotos verweisen.
func (s *Server) fotoEintragPruefen(inhalt, person string) string {
	var f struct {
		Original   string `json:"original"`
		Ausschnitt string `json:"ausschnitt"`
	}
	if json.Unmarshal([]byte(inhalt), &f) != nil || !s.fotoVorhanden(f.Original, person) {
		return "Foto nicht gefunden – bitte erneut hochladen"
	}
	if f.Ausschnitt != "" && !s.fotoVorhanden(f.Ausschnitt, person) {
		return "Ausschnitt nicht gefunden – bitte erneut hochladen"
	}
	return ""
}

// dokumentEintragPruefen: Ein Eintrag „dokument“ (Befund, 23.11.2026) darf nur auf bereits hochgeladene Fotos
// verweisen – höchstens 30 Seiten; ohne Seiten ist er erlaubt (z. B. Medikamentenschachtel nur per Code).
func (s *Server) dokumentEintragPruefen(inhalt, person string) string {
	var d struct {
		Seiten []string `json:"seiten"`
	}
	if json.Unmarshal([]byte(inhalt), &d) != nil {
		return "ungültiger Inhalt"
	}
	if len(d.Seiten) > 30 {
		return "zu viele Seiten (höchstens 30)"
	}
	for _, sha := range d.Seiten {
		if !s.fotoVorhanden(sha, person) {
			return "Seite nicht gefunden – bitte erneut hochladen"
		}
	}
	return ""
}

// fotosPruefen rechnet den Prüfwert jeder Fotodatei nach (Teil der Datenprüfung).
// Erst werden alle Einträge gelesen und die Abfrage geschlossen, dann wird gerechnet –
// so blockiert das lange Nachrechnen nicht die (einzige) Datenbankverbindung.
func (s *Server) fotosPruefen() (anzahl int, abweichend []string) {
	abweichend = []string{}
	zeilen, err := s.db.Query(`SELECT DISTINCT sha, typ FROM foto`)
	if err != nil {
		return 0, []string{"Datenbank"}
	}
	type fotoZeile struct{ summe, typ string }
	liste := []fotoZeile{}
	for zeilen.Next() {
		var z fotoZeile
		if err := zeilen.Scan(&z.summe, &z.typ); err != nil {
			anzahl++
			abweichend = append(abweichend, "Datenbank: Zeile nicht lesbar")
			continue
		}
		liste = append(liste, z)
	}
	lesefehler := zeilen.Err()
	zeilen.Close()
	if lesefehler != nil {
		abweichend = append(abweichend, "Datenbank")
	}
	for _, z := range liste {
		anzahl++
		if !dateiPasst(filepath.Join(s.fotoOrdner(), z.summe+"."+fotoTypen[z.typ]), z.summe) {
			abweichend = append(abweichend, z.summe)
		}
	}
	return anzahl, abweichend
}

// dateiPasst: Hat die Datei genau den erwarteten SHA-256-Prüfwert? (liest stückweise, nicht alles auf einmal)
func dateiPasst(pfad, summe string) bool {
	f, err := os.Open(pfad)
	if err != nil {
		return false
	}
	defer f.Close()
	h := sha256.New()
	if _, err := io.Copy(h, f); err != nil {
		return false
	}
	return hex.EncodeToString(h.Sum(nil)) == summe
}
