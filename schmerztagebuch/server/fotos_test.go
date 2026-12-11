// fotos_test.go – Tests für das Ablegen und Prüfen von Fotos (fotos.go). Läuft ohne Netz.
package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
)

// fotoTestServer: Datenbank und Datenordner im Temp-Ordner, mit einer Person und einem Benutzer.
func fotoTestServer(t *testing.T) (*Server, Benutzer) {
	t.Helper()
	ordner := t.TempDir()
	db, err := oeffneDatenbank(filepath.Join(ordner, "t.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	if _, err := db.Exec(fotoAufbau); err != nil { // wie in main.go beim Start
		t.Fatal(err)
	}
	j := jetzt()
	for _, q := range []string{
		`INSERT INTO person (id, vorname, angelegt_am) VALUES ('p', 'Test', '` + j + `')`,
		`INSERT INTO benutzer (id, name, rolle, person_id, passwort_hash, angelegt_am) VALUES ('b', 'test', 'betroffen', 'p', 'x', '` + j + `')`,
	} {
		if _, err := db.Exec(q); err != nil {
			t.Fatal(err)
		}
	}
	return &Server{db: db, k: Konfig{Daten: ordner}}, Benutzer{ID: "b", Name: "test", Rolle: "betroffen", PersonID: "p"}
}

// testJPEG: kleine Bytefolge, die als JPEG erkannt wird.
func testJPEG() []byte {
	return append([]byte{0xFF, 0xD8, 0xFF, 0xE0}, bytes.Repeat([]byte("schmerz"), 200)...)
}

// 20 gleichzeitige Uploads desselben Bildes: alle 200, genau eine Datei, keine Zwischendatei-Reste.
func TestFotoGleichzeitigHochladen(t *testing.T) {
	s, b := fotoTestServer(t)
	roh := testJPEG()
	var wg sync.WaitGroup
	codes := make([]int, 20)
	for i := range codes {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			r := httptest.NewRequest("POST", "/api/foto", bytes.NewReader(roh))
			r.Header.Set("Content-Type", "image/jpeg")
			w := httptest.NewRecorder()
			s.fotoHochladen(w, mitBenutzer(r, b))
			codes[i] = w.Code
		}(i)
	}
	wg.Wait()
	for i, c := range codes {
		if c != http.StatusOK {
			t.Errorf("Upload %d: Status %d", i, c)
		}
	}
	eintraege, err := os.ReadDir(s.fotoOrdner())
	if err != nil {
		t.Fatal(err)
	}
	s1 := sha256.Sum256(roh)
	erwartet := hex.EncodeToString(s1[:]) + ".jpg"
	if len(eintraege) != 1 || eintraege[0].Name() != erwartet {
		namen := []string{}
		for _, e := range eintraege {
			namen = append(namen, e.Name())
		}
		t.Fatalf("Dateien im Fotoordner: %v, erwartet nur %s", namen, erwartet)
	}
	var n int
	_ = s.db.QueryRow(`SELECT COUNT(*) FROM foto`).Scan(&n)
	if n != 1 {
		t.Errorf("Fotozeilen: %d, erwartet 1", n)
	}
	_ = s.db.QueryRow(`SELECT COUNT(*) FROM protokoll WHERE aktion = 'foto_hochgeladen'`).Scan(&n)
	if n != 1 {
		t.Errorf("Protokolleinträge: %d, erwartet 1", n)
	}
}

// fotosPruefen erkennt eine nachträglich veränderte Fotodatei.
func TestFotosPruefenFindetManipulation(t *testing.T) {
	s, b := fotoTestServer(t)
	roh := testJPEG()
	r := httptest.NewRequest("POST", "/api/foto", bytes.NewReader(roh))
	r.Header.Set("Content-Type", "image/jpeg")
	w := httptest.NewRecorder()
	s.fotoHochladen(w, mitBenutzer(r, b))
	if w.Code != http.StatusOK {
		t.Fatalf("Upload: Status %d", w.Code)
	}
	anzahl, abweichend := s.fotosPruefen()
	if anzahl != 1 || len(abweichend) != 0 {
		t.Fatalf("vorher: anzahl=%d, abweichend=%v", anzahl, abweichend)
	}
	s1 := sha256.Sum256(roh)
	summe := hex.EncodeToString(s1[:])
	pfad := filepath.Join(s.fotoOrdner(), summe+".jpg")
	if err := os.WriteFile(pfad, append(roh, 'X'), 0o600); err != nil {
		t.Fatal(err)
	}
	anzahl, abweichend = s.fotosPruefen()
	if anzahl != 1 || len(abweichend) != 1 || abweichend[0] != summe {
		t.Errorf("nach Veränderung: anzahl=%d, abweichend=%v", anzahl, abweichend)
	}
	// fehlende Datei zählt ebenfalls als abweichend
	if err := os.Remove(pfad); err != nil {
		t.Fatal(err)
	}
	if _, abweichend = s.fotosPruefen(); len(abweichend) != 1 || !strings.HasPrefix(abweichend[0], summe) {
		t.Errorf("fehlende Datei: abweichend=%v", abweichend)
	}
}
