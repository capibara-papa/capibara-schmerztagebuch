// bremse_test.go – Tests für die Bremse gegen Passwort-Durchprobieren (bremse.go, anmeldung.go). Läuft ohne Netz.
package main

import (
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"
	"unicode/utf8"
)

// testUhr: verstellbare Uhr für die Bremse.
type testUhr struct{ t time.Time }

func (u *testUhr) jetzt() time.Time {
	return u.t
}

func (u *testUhr) weiter(d time.Duration) {
	u.t = u.t.Add(d)
}

func neueTestBremse() (*bremse, *testUhr) {
	u := &testUhr{t: time.Date(2026, 12, 10, 12, 0, 0, 0, time.UTC)}
	return neueBremse(u.jetzt), u
}

func TestBremseAbFuenfFehlversuchen(t *testing.T) {
	b, _ := neueTestBremse()
	for i := 1; i <= 4; i++ {
		b.fehlschlag("a|anna")
		if _, ja := b.gesperrt("a|anna"); ja {
			t.Fatalf("nach %d Fehlversuchen schon gesperrt", i)
		}
	}
	b.fehlschlag("a|anna")
	rest, ja := b.gesperrt("a|anna")
	if !ja || rest != 30*time.Second {
		t.Fatalf("nach 5 Fehlversuchen: gesperrt=%v, rest=%v, erwartet 30 s", ja, rest)
	}
}

func TestBremseVerdoppeltBisHoechstens15Minuten(t *testing.T) {
	b, u := neueTestBremse()
	for i := 0; i < 5; i++ {
		b.fehlschlag("k")
	}
	erwartet := []time.Duration{60 * time.Second, 2 * time.Minute, 4 * time.Minute, 8 * time.Minute, 15 * time.Minute, 15 * time.Minute}
	for i, e := range erwartet {
		rest, _ := b.gesperrt("k")
		u.weiter(rest + time.Second) // Sperre ablaufen lassen
		if _, ja := b.gesperrt("k"); ja {
			t.Fatalf("Schritt %d: nach Ablauf noch gesperrt", i)
		}
		b.fehlschlag("k")
		if rest, ja := b.gesperrt("k"); !ja || rest != e {
			t.Errorf("Schritt %d: rest=%v, erwartet %v", i, rest, e)
		}
	}
}

func TestBremseErfolgSetztZurueck(t *testing.T) {
	b, _ := neueTestBremse()
	for i := 0; i < 5; i++ {
		b.fehlschlag("k")
	}
	b.erfolg("k")
	if _, ja := b.gesperrt("k"); ja {
		t.Fatal("nach Erfolg noch gesperrt")
	}
	for i := 0; i < 4; i++ {
		b.fehlschlag("k")
	}
	if _, ja := b.gesperrt("k"); ja {
		t.Fatal("Zähler wurde nicht zurückgesetzt")
	}
}

func TestBremseNamenGetrennt(t *testing.T) {
	b, _ := neueTestBremse()
	for i := 0; i < 5; i++ {
		b.fehlschlag("1.2.3.4|anna")
	}
	if _, ja := b.gesperrt("1.2.3.4|bernd"); ja {
		t.Fatal("anderer Name ist mitgesperrt")
	}
	if _, ja := b.gesperrt("5.6.7.8|anna"); ja {
		t.Fatal("anderes Gerät ist mitgesperrt")
	}
}

func TestBremseObergrenze(t *testing.T) {
	b, u := neueTestBremse()
	b.max = 3
	b.fehlschlag("a")
	b.fehlschlag("b")
	b.fehlschlag("c")
	u.weiter(2 * time.Hour) // alle drei sind vergessen
	b.fehlschlag("d")
	if len(b.je) != 1 {
		t.Fatalf("Einträge nach Aufräumen: %d, erwartet 1", len(b.je))
	}
	for _, k := range []string{"e", "f", "g", "h"} {
		b.fehlschlag(k)
	}
	if len(b.je) > b.max {
		t.Fatalf("Obergrenze überschritten: %d", len(b.je))
	}
}

func TestBremsSchluesselUndKuerze(t *testing.T) {
	r := httptest.NewRequest("POST", "/api/anmelden", nil)
	r.RemoteAddr = "192.0.2.7:51234"
	if k := bremsSchluessel(r, "  Anna "); k != "192.0.2.7|anna" {
		t.Errorf("Schlüssel: %q", k)
	}
	if k := kuerze(strings.Repeat("ä", 100), 64); utf8.RuneCountInString(k) != 64 || !utf8.ValidString(k) {
		t.Errorf("kuerze: %d Zeichen, gültig=%v", utf8.RuneCountInString(k), utf8.ValidString(k))
	}
}

// Handler: sehr langer Name → Fehlversuch, Protokoll höchstens 64 Zeichen; gesperrt → 429 ohne Protokolleintrag.
func TestAnmeldenLangerNameUndSperre(t *testing.T) {
	db, err := oeffneDatenbank(filepath.Join(t.TempDir(), "t.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	s := &Server{db: db}
	alteBremse, alteWartezeit := anmeldeBremse, fehlWartezeit
	anmeldeBremse, fehlWartezeit = neueBremse(time.Now), time.Millisecond
	defer func() { anmeldeBremse, fehlWartezeit = alteBremse, alteWartezeit }()

	anfrage := func(name string) int {
		r := httptest.NewRequest("POST", "/api/anmelden", strings.NewReader(`{"name":"`+name+`","passwort":"falsch1234"}`))
		r.RemoteAddr = "192.0.2.9:4000"
		w := httptest.NewRecorder()
		s.anmelden(w, r)
		return w.Code
	}
	if c := anfrage(strings.Repeat("x", 10000)); c != http.StatusUnauthorized {
		t.Fatalf("langer Name: Status %d", c)
	}
	var details string
	if err := db.QueryRow(`SELECT details FROM protokoll WHERE aktion = 'anmeldung fehlgeschlagen'`).Scan(&details); err != nil {
		t.Fatal(err)
	}
	if n := utf8.RuneCountInString(strings.TrimPrefix(details, "Name: ")); n > 64 {
		t.Errorf("Protokoll enthält %d Zeichen Name", n)
	}

	for i := 0; i < 5; i++ {
		anmeldeBremse.fehlschlag(bremsSchluessel(&http.Request{RemoteAddr: "192.0.2.9:1"}, "anna"))
	}
	var vorher, nachher int
	_ = db.QueryRow(`SELECT COUNT(*) FROM protokoll`).Scan(&vorher)
	if c := anfrage("Anna"); c != http.StatusTooManyRequests {
		t.Fatalf("gesperrt: Status %d, erwartet 429", c)
	}
	_ = db.QueryRow(`SELECT COUNT(*) FROM protokoll`).Scan(&nachher)
	if nachher != vorher {
		t.Errorf("Sperre schrieb Protokoll: %d → %d", vorher, nachher)
	}
}
