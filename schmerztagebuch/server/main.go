// main.go – Server des Schmerztagebuchs.
//
// Aufgaben:
//   - liefert die fertig gebaute Oberfläche (Svelte, Ordner app/dist) aus
//   - stellt die Schnittstelle /api/… bereit (Anmeldung, Daten, Protokoll, Prüfung)
//   - speichert alles in einer SQLite-Datenbank, in der nur ANGEHÄNGT werden kann
//
// Alle Pfade und der Port kommen aus einer Einstellungsdatei (konfig.json), damit ein
// späterer Umzug (z. B. auf den Home-Assistant-Pi) ohne Programmänderung möglich ist.
// Es werden keine externen Dienste, Schriften oder Skripte aus dem Internet benutzt.
package main

import (
	"encoding/json"
	"flag"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// Konfig enthält alle Einstellungen aus konfig.json (fehlende Werte bekommen Standardwerte).
type Konfig struct {
	Adresse         string `json:"adresse"`          // z. B. ":8001"
	Daten           string `json:"daten"`            // Ordner für schmerz.db (und später Fotos)
	App             string `json:"app"`              // Ordner der gebauten Oberfläche (index.html)
	AbmeldenMinuten int    `json:"abmelden_minuten"` // automatische Abmeldung nach so vielen Minuten ohne Bedienung
	TLSAdresse      string `json:"tls_adresse"`      // HTTPS mit eigenem Zertifikat, z. B. ":8443" („aus“ = kein HTTPS)
	// Seiten, die das Tagebuch in einem Rahmen zeigen dürfen (z. B. Home Assistant „http://homeassistant.local“).
	// Leer = niemand (Standard). Angemeldet bleibt man im Rahmen nur über HTTPS.
	EinbettenErlaubt []string `json:"einbetten_erlaubt"`
}

// einbettenErlaubt: aus der Konfiguration – nur saubere Adressen wie „http://host[:port]“ werden übernommen.
var einbettenErlaubt []string

func einbettenSetzen(liste []string) {
	for _, a := range liste {
		a = strings.TrimRight(strings.TrimSpace(a), "/")
		gueltig := strings.HasPrefix(a, "http://") || strings.HasPrefix(a, "https://")
		if gueltig && !strings.ContainsAny(a, " ;,'\"*") {
			einbettenErlaubt = append(einbettenErlaubt, a)
		}
	}
}

// ladeKonfig liest die Einstellungsdatei; fehlt sie, gelten die Standardwerte.
func ladeKonfig(pfad string) Konfig {
	heim, _ := os.UserHomeDir()
	k := Konfig{
		Adresse:         ":8001",
		Daten:           filepath.Join(heim, "SchmerzTageBuch", "daten"),
		App:             filepath.Join(heim, "SchmerzTageBuch", "app", "dist"),
		AbmeldenMinuten: 15,
		TLSAdresse:      ":8443",
	}
	if roh, err := os.ReadFile(pfad); err == nil {
		if err := json.Unmarshal(roh, &k); err != nil {
			log.Fatalf("konfig.json ist fehlerhaft: %v", err)
		}
	}
	if k.AbmeldenMinuten < 1 {
		k.AbmeldenMinuten = 15
	}
	return k
}

func main() {
	konfigPfad := flag.String("konfig", "konfig.json", "Pfad zur Einstellungsdatei")
	flag.Parse()
	k := ladeKonfig(*konfigPfad)
	einbettenSetzen(k.EinbettenErlaubt)

	if err := os.MkdirAll(k.Daten, 0o700); err != nil {
		log.Fatalf("Datenordner nicht anlegbar: %v", err)
	}
	db, err := oeffneDatenbank(filepath.Join(k.Daten, "schmerz.db"))
	if err != nil {
		log.Fatalf("Datenbank: %v", err)
	}
	defer db.Close()
	if _, err := db.Exec(pflichtAufbau); err != nil {
		log.Fatalf("Datenbank (Einstellungen): %v", err)
	}
	if _, err := db.Exec(fotoAufbau); err != nil {
		log.Fatalf("Datenbank (Fotos): %v", err)
	}

	s := &Server{db: db, k: k}
	// Vitalwerte (Blutzucker/Blutdruck) dürfen nach 365 Tagen gelöscht werden – alles andere nie (aufbewahrung.go)
	if err := loeschSperreAnpassen(db); err != nil {
		log.Fatalf("Löschsperre: %v", err)
	}
	s.aufbewahrungStarten()

	mux := http.NewServeMux()
	// ---- Anmeldung (ohne vorherige Anmeldung erreichbar) ----
	mux.HandleFunc("GET /api/status", s.status)
	mux.HandleFunc("GET /api/ich", s.ich)
	mux.HandleFunc("POST /api/einrichten", s.einrichten)
	mux.HandleFunc("POST /api/anmelden", s.anmelden)
	mux.HandleFunc("POST /api/abmelden", s.abmelden)
	// ---- nur nach Anmeldung ----
	mux.HandleFunc("POST /api/passwort", s.mitAnmeldung(s.passwortAendern))
	mux.HandleFunc("GET /api/benutzer", s.mitAnmeldung(s.benutzerListe))
	mux.HandleFunc("POST /api/benutzer", s.mitAnmeldung(s.benutzerAnlegen))
	mux.HandleFunc("POST /api/daten", s.mitAnmeldung(s.datenSpeichern))
	mux.HandleFunc("GET /api/daten", s.mitAnmeldung(s.datenLesen))
	mux.HandleFunc("GET /api/protokoll", s.mitAnmeldung(s.protokollLesen))
	mux.HandleFunc("GET /api/pruefung", s.mitAnmeldung(s.pruefung))
	mux.HandleFunc("POST /api/foto", s.mitAnmeldung(s.fotoHochladen))
	mux.HandleFunc("GET /api/foto/{sha}", s.mitAnmeldung(s.fotoLesen))
	mux.HandleFunc("POST /api/erinnerung/test", s.mitAnmeldung(s.erinnerungTesten))
	mux.HandleFunc("POST /api/anmeldung", s.mitAnmeldung(s.anmeldungUmschalten))
	mux.HandleFunc("GET /api/medinfo", s.mitAnmeldung(s.medInfo)) // Kurzinfo aus der Wikipedia (medinfo.go)
	mux.HandleFunc("GET /api/pzn", s.mitAnmeldung(s.pznSuchen))   // Name zu einer PZN (pzn.go)
	// ---- Zertifikat der eigenen Zertifizierungsstelle zum Installieren auf dem Handy (öffentlich) ----
	mux.HandleFunc("GET /ca.crt", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/x-x509-ca-cert")
		w.Header().Set("Content-Disposition", `attachment; filename="schmerztagebuch-ca.crt"`)
		http.ServeFile(w, r, filepath.Join(k.Daten, "tls", "ca.crt"))
	})
	// ---- Oberfläche ----
	mux.Handle("/", oberflaeche(k.App))

	srv := &http.Server{
		Addr:              k.Adresse,
		Handler:           sicherheitsKoepfe(fremdeSeitenSperren(mux)), // herkunft.go: Schutz vor fremden Webseiten
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       60 * time.Second, // großzügig für spätere Foto-Uploads
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       120 * time.Second,
	}
	// Tägliche Erinnerungen (ntfy) im Hintergrund
	go s.erinnerungen()

	// Zusätzlich HTTPS mit eigenem Zertifikat (für Handy-App, Startbildschirm und Offline-Betrieb)
	if k.TLSAdresse != "" && k.TLSAdresse != "aus" {
		tlsKonfig, err := bereiteTLS(filepath.Join(k.Daten, "tls"))
		if err != nil {
			log.Printf("HTTPS nicht verfügbar: %v", err)
		} else {
			sicher := &http.Server{
				Addr: k.TLSAdresse, Handler: srv.Handler, TLSConfig: tlsKonfig,
				ReadHeaderTimeout: srv.ReadHeaderTimeout, ReadTimeout: srv.ReadTimeout,
				WriteTimeout: srv.WriteTimeout, IdleTimeout: srv.IdleTimeout,
			}
			go func() {
				log.Printf("HTTPS auf %s", k.TLSAdresse)
				// Fehler (z. B. Port belegt) beenden NICHT den ganzen Server – HTTP läuft weiter
				if err := sicher.ListenAndServeTLS("", ""); err != nil {
					log.Printf("HTTPS nicht gestartet: %v", err)
				}
			}()
		}
	}
	log.Printf("Schmerztagebuch läuft auf %s (Daten: %s, App: %s)", k.Adresse, k.Daten, k.App)
	log.Fatal(srv.ListenAndServe())
}

// sicherheitsKoepfe setzt für jede Antwort strenge Sicherheitsregeln:
// nur Inhalte vom eigenen Pi, keine Einbettung in fremde Seiten, keine Weitergabe der Adresse.
func sicherheitsKoepfe(n http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		rahmen := "'none'"
		if len(einbettenErlaubt) > 0 { // nur die eingetragenen Seiten dürfen einbetten
			rahmen = "'self' " + strings.Join(einbettenErlaubt, " ")
		}
		h.Set("Content-Security-Policy", "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors "+rahmen+"; base-uri 'self'")
		h.Set("X-Content-Type-Options", "nosniff")
		if len(einbettenErlaubt) == 0 {
			h.Set("X-Frame-Options", "DENY")
		}
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Permissions-Policy", "geolocation=(), microphone=(), camera=(self)")
		n.ServeHTTP(w, r)
	})
}

// oberflaeche liefert die gebaute App aus. Unbekannte Pfade (ohne Dateiendung) bekommen
// index.html, damit die App auch nach einem Neuladen auf einer Unterseite startet.
func oberflaeche(ordner string) http.Handler {
	dateien := http.FileServer(http.Dir(ordner))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		pfad := filepath.Clean("/" + r.URL.Path)
		if pfad == "/" || pfad == "/index.html" || (!strings.Contains(filepath.Base(pfad), ".") && !strings.HasPrefix(pfad, "/api/")) {
			// index.html nie zwischenspeichern, damit Updates sofort ankommen
			w.Header().Set("Cache-Control", "no-cache")
			http.ServeFile(w, r, filepath.Join(ordner, "index.html"))
			return
		}
		if pfad == "/sw.js" || pfad == "/manifest.webmanifest" {
			// Hilfsprogramm für den Offline-Betrieb: immer frisch laden, damit Updates ankommen
			w.Header().Set("Cache-Control", "no-cache")
			if pfad == "/manifest.webmanifest" {
				w.Header().Set("Content-Type", "application/manifest+json")
			}
		}
		if strings.HasPrefix(pfad, "/assets/") {
			// gebaute Dateien haben einen Prüfwert im Namen → dürfen lange zwischengespeichert werden
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		}
		dateien.ServeHTTP(w, r)
	})
}
