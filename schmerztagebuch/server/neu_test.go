// neu_test.go – Tests für PZN-Hilfen und die 365-Tage-Aufbewahrung der Vitalwerte (22.11.2026).
// Läuft ohne Netz: go test ./...
package main

import (
	"path/filepath"
	"testing"
	"time"
)

func TestPznGueltig(t *testing.T) {
	for _, p := range []string{"04100218", "01126111"} { // echte PZN (Ibuflam akut 400, Paracetamol-ratiopharm 500)
		if !pznGueltig(p) {
			t.Errorf("%s sollte gültig sein", p)
		}
	}
	for _, p := range []string{"04100219", "1234567", "abcdefgh", "", "041002180"} {
		if pznGueltig(p) {
			t.Errorf("%q sollte ungültig sein", p)
		}
	}
}

func TestStaerkeUndSauber(t *testing.T) {
	if s := staerkeAus("IBUFLAM akut 400 mg Filmtabletten"); s != "400 mg" {
		t.Errorf("Stärke: %q", s)
	}
	if s := staerkeAus("Paracetamol ratiopharm 500mg - bei Fieber 20 St"); s != "500mg" {
		t.Errorf("Stärke: %q", s)
	}
	if n := sauber("PARACETAMOL ratiopharm 500 mg Tabletten g&uuml;nstig kaufen"); n != "PARACETAMOL ratiopharm 500 mg Tabletten" {
		t.Errorf("sauber: %q", n)
	}
}

// Alte Vitalwerte (und ihre Markierungen) werden gelöscht, alles andere bleibt – und bleibt unlöschbar.
func TestAufbewahrung(t *testing.T) {
	db, err := oeffneDatenbank(filepath.Join(t.TempDir(), "t.db"))
	if err != nil {
		t.Fatal(err)
	}
	if err := loeschSperreAnpassen(db); err != nil {
		t.Fatal(err)
	}
	s := &Server{db: db}
	j := jetzt()
	mustExec := func(q string, a ...any) {
		if _, err := db.Exec(q, a...); err != nil {
			t.Fatalf("%s: %v", q, err)
		}
	}
	mustExec(`INSERT INTO person (id, vorname, angelegt_am) VALUES ('p', 'Test', ?)`, j)
	mustExec(`INSERT INTO benutzer (id, name, rolle, person_id, passwort_hash, angelegt_am) VALUES ('b', 'test', 'betroffen', 'p', 'x', ?)`, j)
	alt := time.Now().Add(-400 * 24 * time.Hour).UTC().Format(time.RFC3339)
	neu := time.Now().Add(-10 * 24 * time.Hour).UTC().Format(time.RFC3339)
	rein := func(id, art, ereignis, inhalt string) {
		mustExec(`INSERT INTO daten (id, art, person_id, benutzer_id, ereignis, eingabe, empfangen, inhalt, pruefsumme) VALUES (?, ?, 'p', 'b', ?, ?, ?, ?, 'x')`,
			id, art, ereignis, ereignis, j, inhalt)
	}
	rein("v-alt", "vitalwert", alt, `{"zucker":120}`)
	rein("m-alt", "markierung", neu, `{"ziel":"v-alt","irrtuemlich":true}`)
	rein("v-neu", "vitalwert", neu, `{"zucker":110}`)
	rein("s-alt", "schmerz", alt, `{"staerke":5}`)

	n, err := s.alteVitalwerteLoeschen()
	if err != nil {
		t.Fatal(err)
	}
	if n != 1 {
		t.Errorf("gelöscht: %d, erwartet 1", n)
	}
	rest := map[string]bool{}
	z, _ := db.Query(`SELECT id FROM daten`)
	for z.Next() {
		var id string
		_ = z.Scan(&id)
		rest[id] = true
	}
	z.Close()
	if rest["v-alt"] || rest["m-alt"] {
		t.Error("alter Vitalwert oder seine Markierung noch da")
	}
	if !rest["v-neu"] || !rest["s-alt"] {
		t.Error("neuer Vitalwert oder alter Schmerzeintrag fehlt")
	}
	// Sperre: ein Schmerzeintrag darf weiterhin nie gelöscht werden
	if _, err := db.Exec(`DELETE FROM daten WHERE id = 's-alt'`); err == nil {
		t.Error("Schmerzeintrag ließ sich löschen – Sperre fehlt")
	}
	// Protokoll enthält die Löschung
	var anzahl int
	_ = db.QueryRow(`SELECT COUNT(*) FROM protokoll WHERE aktion = 'aufbewahrung:geloescht'`).Scan(&anzahl)
	if anzahl != 1 {
		t.Errorf("Protokolleinträge: %d", anzahl)
	}
}

// TestDokumentPruefen (23.11.2026): Ein Befund darf nur auf hochgeladene Fotos desselben Tagebuchs verweisen.
func TestDokumentPruefen(t *testing.T) {
	db, err := oeffneDatenbank(filepath.Join(t.TempDir(), "t.db"))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(fotoAufbau); err != nil { // wie in main.go beim Start
		t.Fatal(err)
	}
	s := &Server{db: db}
	j := jetzt()
	for _, q := range []string{
		`INSERT INTO person (id, vorname, angelegt_am) VALUES ('p', 'Test', '` + j + `')`,
		`INSERT INTO benutzer (id, name, rolle, person_id, passwort_hash, angelegt_am) VALUES ('b', 'test', 'betroffen', 'p', 'x', '` + j + `')`,
	} {
		if _, err := db.Exec(q); err != nil {
			t.Fatal(err)
		}
	}
	da := "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
	fehlt := "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
	if _, err := db.Exec(`INSERT INTO foto (sha, person_id, typ, groesse, benutzer_id, empfangen) VALUES (?, 'p', 'image/jpeg', 10, 'b', ?)`, da, j); err != nil {
		t.Fatal(err)
	}
	faelle := []struct {
		inhalt string
		ok     bool
	}{
		{`{"titel":"Arztbrief","kategorie":"arztbrief","seiten":["` + da + `"]}`, true},
		{`{"titel":"Schachtel","kategorie":"medikament","pzn":"04100218"}`, true},
		{`{"titel":"x","seiten":["` + fehlt + `"]}`, false},
		{`{"titel":"x","seiten":["` + da + `","` + fehlt + `"]}`, false},
	}
	for i, f := range faelle {
		if m := s.dokumentEintragPruefen(f.inhalt, "p"); (m == "") != f.ok {
			t.Errorf("Fall %d: Meldung %q, erwartet ok=%v", i, m, f.ok)
		}
	}
	if !erlaubteArten["dokument"] {
		t.Error("Art „dokument“ ist nicht erlaubt")
	}
}
