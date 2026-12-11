// ntfy_test.go – Tests für die abgesicherte ntfy-Erinnerung (Zielprüfung, gesperrte Adressen, Weiterleitungen).
// Läuft ohne Internet: go test ./...
package main

import (
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
)

// alleAdressenErlauben ersetzt die IP-Prüfung für einen Test (httptest läuft auf 127.0.0.1).
func alleAdressenErlauben(t *testing.T) {
	t.Helper()
	alt := ntfyAdresseErlaubt
	ntfyAdresseErlaubt = func(net.IP) bool { return true }
	t.Cleanup(func() { ntfyAdresseErlaubt = alt })
}

func TestNtfyZiel(t *testing.T) {
	gueltig := map[string]string{
		"https://ntfy.sh":           "https://ntfy.sh/kanal",
		" https://ntfy.sh/ ":        "https://ntfy.sh/kanal",
		"http://10.20.30.40:8080":  "http://10.20.30.40:8080/kanal",
		"https://ntfy.example.org/": "https://ntfy.example.org/kanal",
	}
	for server, erwartet := range gueltig {
		ziel, err := ntfyZiel(erinnerungsEinstellung{Server: server, Kanal: "kanal"})
		if err != nil || ziel != erwartet {
			t.Errorf("%q: ziel=%q err=%v, erwartet %q", server, ziel, err, erwartet)
		}
	}
	ungueltig := []string{
		"", "ftp://ntfy.sh", "ntfy.sh", "http://localhost", "http://LOCALHOST.:80",
		"http://foo.localhost", "http://127.0.0.1", "http://127.8.9.1:81", "http://[::1]:80",
		"http://169.254.169.254", "http://[fe80::1]", "http://0.0.0.0", "http://224.0.0.1",
	}
	for _, server := range ungueltig {
		if ziel, err := ntfyZiel(erinnerungsEinstellung{Server: server, Kanal: "kanal"}); err == nil {
			t.Errorf("%q sollte ungültig sein, ergab %q", server, ziel)
		}
	}
	if _, err := ntfyZiel(erinnerungsEinstellung{Server: "https://ntfy.sh", Kanal: "a/b"}); err == nil {
		t.Error("Kanal mit / sollte ungültig sein")
	}
}

func TestNtfyIPGesperrt(t *testing.T) {
	for _, a := range []string{"127.0.0.1", "::1", "169.254.1.1", "fe80::1", "0.0.0.0", "::", "224.0.0.1", "ff02::1", "::ffff:127.0.0.1"} {
		if !ntfyIPGesperrt(net.ParseIP(a)) {
			t.Errorf("%s sollte gesperrt sein", a)
		}
	}
	for _, a := range []string{"10.20.30.40", "10.0.0.5", "172.16.3.4", "8.8.8.8", "2001:db8::1"} {
		if ntfyIPGesperrt(net.ParseIP(a)) {
			t.Errorf("%s sollte erlaubt sein", a)
		}
	}
	if !ntfyIPGesperrt(nil) {
		t.Error("nil sollte gesperrt sein")
	}
}

// Verbindungen zu diesem Rechner selbst werden beim Verbinden abgelehnt – die Anfrage kommt nie an.
func TestNtfySendenLoopbackGesperrt(t *testing.T) {
	var aufrufe atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { aufrufe.Add(1) }))
	defer srv.Close()
	err := ntfySenden(srv.URL+"/kanal", "Titel", "Text")
	if err == nil || !strings.Contains(err.Error(), "abgelehnt") {
		t.Fatalf("erwartet Ablehnung, bekam %v", err)
	}
	if aufrufe.Load() != 0 {
		t.Errorf("Server wurde trotz Sperre %d-mal erreicht", aufrufe.Load())
	}
}

func TestNtfySendenKlappt(t *testing.T) {
	alleAdressenErlauben(t)
	var titel, text string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		titel = r.Header.Get("Title")
		roh, _ := io.ReadAll(r.Body)
		text = string(roh)
	}))
	defer srv.Close()
	if err := ntfySenden(srv.URL+"/kanal", "Schmerztagebuch", "Hallo"); err != nil {
		t.Fatalf("Senden fehlgeschlagen: %v", err)
	}
	if titel != "Schmerztagebuch" || text != "Hallo" {
		t.Errorf("angekommen: Titel=%q Text=%q", titel, text)
	}
}

// Weiterleitungen werden nicht verfolgt, sondern gelten als Ablehnung.
func TestNtfySendenWeiterleitung(t *testing.T) {
	alleAdressenErlauben(t)
	var zielAufrufe atomic.Int32
	ziel := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { zielAufrufe.Add(1) }))
	defer ziel.Close()
	umleiter := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, ziel.URL+"/anders", http.StatusTemporaryRedirect)
	}))
	defer umleiter.Close()
	err := ntfySenden(umleiter.URL+"/kanal", "Titel", "Text")
	if err == nil || !strings.Contains(err.Error(), "abgelehnt") {
		t.Fatalf("erwartet Fehler bei Weiterleitung, bekam %v", err)
	}
	if zielAufrufe.Load() != 0 {
		t.Error("Weiterleitung wurde verfolgt")
	}
}
