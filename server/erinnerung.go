// erinnerung.go – tägliche Erinnerung aufs Handy über die App „ntfy“.
//
// Die Einstellung steht im neuesten Eintrag der Art „einstellungen“ eines Benutzers:
//
//	inhalt.erinnerung = { "aktiv": true, "uhrzeit": "19:30", "server": "https://ntfy.sh", "kanal": "geheimer-name" }
//
// Zur eingestellten Uhrzeit wird nur dann erinnert, wenn an diesem Tag noch KEINE Tagesabfrage
// eingetragen ist. Die Nachricht enthält KEINE Gesundheitsdaten – nur einen freundlichen Hinweis.
// Jede gesendete Erinnerung steht im Protokoll.
package main

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"
)

type erinnerungsEinstellung struct {
	Aktiv   bool   `json:"aktiv"`
	Uhrzeit string `json:"uhrzeit"` // „HH:MM“ (Ortszeit des Pi)
	Server  string `json:"server"`  // z. B. https://ntfy.sh
	Kanal   string `json:"kanal"`   // Kanalname (wirkt wie ein Passwort – nicht weitergeben)
}

var kanalMuster = regexp.MustCompile(`^[A-Za-z0-9_-]{1,64}$`)
var uhrMuster = regexp.MustCompile(`^([01][0-9]|2[0-3]):[0-5][0-9]$`)

// ntfyZiel prüft Server und Kanal und baut die Zieladresse.
func ntfyZiel(e erinnerungsEinstellung) (string, error) {
	u, err := url.Parse(strings.TrimRight(strings.TrimSpace(e.Server), "/"))
	if err != nil || (u.Scheme != "https" && u.Scheme != "http") || u.Host == "" {
		return "", errors.New("Bitte eine gültige Server-Adresse angeben (z. B. https://ntfy.sh).")
	}
	if !kanalMuster.MatchString(e.Kanal) {
		return "", errors.New("Der Kanalname darf nur Buchstaben, Ziffern, - und _ enthalten (max. 64 Zeichen).")
	}
	return u.String() + "/" + e.Kanal, nil
}

// ntfySenden schickt eine Nachricht OHNE Gesundheitsdaten.
func ntfySenden(ziel, titel, text string) error {
	anfrage, _ := http.NewRequest("POST", ziel, strings.NewReader(text))
	anfrage.Header.Set("Title", titel)
	anfrage.Header.Set("Tags", "memo")
	client := &http.Client{Timeout: 10 * time.Second}
	antwort, err := client.Do(anfrage)
	if err != nil {
		return errors.New("ntfy-Server nicht erreichbar.")
	}
	antwort.Body.Close()
	if antwort.StatusCode >= 300 {
		return errors.New("ntfy-Server hat die Nachricht abgelehnt (" + antwort.Status + ").")
	}
	return nil
}

// erinnerungTesten: POST /api/erinnerung/test – schickt sofort eine Probe-Nachricht.
func (s *Server) erinnerungTesten(w http.ResponseWriter, r *http.Request) {
	b := benutzerAus(r)
	var e erinnerungsEinstellung
	if err := lies(r, &e); err != nil {
		fehler(w, 400, "Ungültige Anfrage.")
		return
	}
	ziel, err := ntfyZiel(e)
	if err == nil {
		err = ntfySenden(ziel, "Schmerztagebuch", "Probe: So sieht deine Erinnerung aus. 🌿")
	}
	if err != nil {
		fehler(w, 400, err.Error())
		return
	}
	_ = protokolliere(s.db, b.ID, geraetVon(r), "erinnerung_probe", "", "")
	antworte(w, 200, map[string]string{"ergebnis": "gesendet"})
}

// erinnerungen läuft dauerhaft im Hintergrund und prüft jede halbe Minute.
func (s *Server) erinnerungen() {
	var mu sync.Mutex
	gesendet := map[string]string{} // Benutzer → Tag der letzten Erinnerung
	for {
		jetztZeit := time.Now()
		mu.Lock()
		s.erinnerungPruefen(jetztZeit, gesendet)
		mu.Unlock()
		time.Sleep(30 * time.Second)
	}
}

func (s *Server) erinnerungPruefen(jetztZeit time.Time, gesendet map[string]string) {
	hhmm, heute := jetztZeit.Format("15:04"), jetztZeit.Format("2006-01-02")
	// Neueste Einstellungen je Benutzer
	zeilen, err := s.db.Query(`SELECT benutzer_id, person_id, inhalt FROM daten WHERE art = 'einstellungen' ORDER BY eingabe, empfangen`)
	if err != nil {
		return
	}
	type stand struct{ person, inhalt string }
	neueste := map[string]stand{}
	for zeilen.Next() {
		var b, p, i string
		_ = zeilen.Scan(&b, &p, &i)
		neueste[b] = stand{p, i}
	}
	zeilen.Close()

	tagesbeginn := time.Date(jetztZeit.Year(), jetztZeit.Month(), jetztZeit.Day(), 0, 0, 0, 0, jetztZeit.Location()).UTC().Format(time.RFC3339)
	for benutzer, st := range neueste {
		var inhalt struct {
			Erinnerung erinnerungsEinstellung `json:"erinnerung"`
		}
		if json.Unmarshal([]byte(st.inhalt), &inhalt) != nil {
			continue
		}
		e := inhalt.Erinnerung
		if !e.Aktiv || !uhrMuster.MatchString(e.Uhrzeit) || e.Uhrzeit != hhmm || gesendet[benutzer] == heute {
			continue
		}
		gesendet[benutzer] = heute
		// Heute schon eine Tagesabfrage? Dann keine Erinnerung.
		var n int
		_ = s.db.QueryRow(`SELECT COUNT(*) FROM daten WHERE person_id = ? AND art = 'befinden'
			AND json_extract(inhalt, '$.art') = 'tag' AND COALESCE(ereignis, eingabe) >= ?`, st.person, tagesbeginn).Scan(&n)
		if n > 0 {
			continue
		}
		ziel, err := ntfyZiel(e)
		if err == nil {
			err = ntfySenden(ziel, "Schmerztagebuch", "Kleine Erinnerung: Magst du kurz eintragen, wie es dir heute geht? 🌿")
		}
		details := ""
		if err != nil {
			details = err.Error()
			log.Printf("Erinnerung für %s nicht gesendet: %v", benutzer, err)
		}
		_ = protokolliere(s.db, benutzer, "", "erinnerung_gesendet", "", details)
	}
}
