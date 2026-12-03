// pzn.go – Name zu einer Pharmazentralnummer (PZN) aus dem Netz holen (Wunsch 22.11.2026: Medikamenten-Scanner).
//
// Ablauf:
//   - Die App scannt den Code auf der Packung (DataMatrix nach securPharm oder den alten PZN-Strichcode)
//     und kennt dann nur die achtstellige PZN.
//   - Steht die PZN schon in der eigenen Medikamentenliste (Einträge der Art „pzn“), zeigt die App den Namen sofort.
//   - Sonst fragt die App hier: GET /api/pzn?nr=04100218
//     Der Server ruft die öffentliche Suchseite von medizinfuchs.de auf (Ersatz: aponeo.de) und liest den
//     Produktnamen aus dem Seitentitel. Die App zeigt ihn an, der Nutzer tippt nur „Übernehmen“.
//   - Ins Netz geht NUR die PZN (keine Person, keine Uhrzeit, kein Gesundheitswert).
//   - Antworten werden gemerkt (pzn-cache.json im Datenordner): gefunden 90 Tage, nicht gefunden 1 Tag.
package main

import (
	"encoding/json"
	"errors"
	"html"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

// PznAntwort geht an die App.
type PznAntwort struct {
	Pzn       string `json:"pzn"`
	Gefunden  bool   `json:"gefunden"`
	Name      string `json:"name,omitempty"`      // z. B. „IBUFLAM akut 400 mg Filmtabletten“
	Staerke   string `json:"staerke,omitempty"`   // z. B. „400 mg“ (aus dem Namen gelesen)
	Quelle    string `json:"quelle,omitempty"`    // Adresse der Seite, von der der Name stammt
	Suchseite string `json:"suchseite"`           // zum Selbst-Nachsehen im Browser
	Abgerufen string `json:"abgerufen"`
}

var (
	pznCacheSperre sync.Mutex
	pznCache       map[string]PznAntwort
	pznClient      = &http.Client{Timeout: 10 * time.Second}
	// Browser-ähnliche Kennung: manche Shops liefern einfachen Programmen sonst eine leere Seite
	pznAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36 Schmerztagebuch-privat"
)

const (
	pznGefundenDauer = 90 * 24 * time.Hour
	pznFehlerDauer   = 24 * time.Hour
)

var (
	titelMuster   = regexp.MustCompile(`(?is)<title>\s*(.*?)\s*</title>`)
	ogTitelMuster = regexp.MustCompile(`(?i)<meta[^>]+property="og:title"[^>]+content="([^"]*)"`)
	staerkeMuster = regexp.MustCompile(`(?i)\b(\d+(?:[.,]\d+)?)\s?(mg|µg|mcg|g|ml|i\.?e\.?|%)(?:\s?/\s?(\d+(?:[.,]\d+)?)\s?(mg|ml|g))?\b`)
	nurZiffern    = regexp.MustCompile(`^\d{8}$`)
)

// pznGueltig prüft die Prüfziffer einer achtstelligen PZN (Gewichte 1…7, Summe mod 11 = letzte Ziffer).
func pznGueltig(p string) bool {
	if !nurZiffern.MatchString(p) {
		return false
	}
	summe := 0
	for i := 0; i < 7; i++ {
		summe += int(p[i]-'0') * (i + 1)
	}
	pz := summe % 11
	return pz != 10 && pz == int(p[7]-'0')
}

// staerkeAus liest die Stärke aus einem Produktnamen („… 400 mg Filmtabletten“ → „400 mg“).
func staerkeAus(name string) string {
	m := staerkeMuster.FindString(name)
	return strings.TrimSpace(m)
}

func (s *Server) pznCachePfad() string { return filepath.Join(s.k.Daten, "pzn-cache.json") }

func (s *Server) pznCacheLaden() {
	if pznCache != nil {
		return
	}
	pznCache = map[string]PznAntwort{}
	if roh, err := os.ReadFile(s.pznCachePfad()); err == nil {
		_ = json.Unmarshal(roh, &pznCache)
	}
}

func (s *Server) pznCacheSichern() {
	if roh, err := json.Marshal(pznCache); err == nil {
		tmp := s.pznCachePfad() + ".neu"
		if os.WriteFile(tmp, roh, 0o600) == nil {
			_ = os.Rename(tmp, s.pznCachePfad())
		}
	}
}

// seiteHolen lädt eine Seite (höchstens 3 MB) und liefert Inhalt und die Adresse nach Weiterleitungen.
func seiteHolen(adresse string) (string, string, error) {
	req, _ := http.NewRequest("GET", adresse, nil)
	req.Header.Set("User-Agent", pznAgent)
	req.Header.Set("Accept-Language", "de-DE,de;q=0.9")
	res, err := pznClient.Do(req)
	if err != nil {
		return "", "", err
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return "", res.Request.URL.String(), errors.New(res.Status)
	}
	roh, err := io.ReadAll(io.LimitReader(res.Body, 3<<20))
	return string(roh), res.Request.URL.String(), err
}

// sauber entfernt HTML-Zeichen und Shop-Anhängsel („… günstig kaufen“, „… bei APONEO kaufen“).
func sauber(t string) string {
	t = strings.TrimSpace(html.UnescapeString(t))
	for _, weg := range []string{" günstig kaufen", " bei APONEO kaufen", " | APONEO"} {
		t = strings.TrimSuffix(t, weg)
	}
	return strings.TrimSpace(t)
}

// pznAbrufen fragt erst medizinfuchs.de, dann aponeo.de.
func pznAbrufen(pzn string) (PznAntwort, error) {
	a := PznAntwort{Pzn: pzn, Suchseite: "https://www.medizinfuchs.de/?params%5Bsearch%5D=" + pzn,
		Abgerufen: time.Now().Format(time.RFC3339)}
	var letzterFehler error

	// 1) medizinfuchs: gefunden = Produktseite, deren Titel auf „günstig kaufen“ endet
	//    (nicht gefunden = allgemeine Startseite „Medikamente Preisvergleich …“)
	if seite, _, err := seiteHolen(a.Suchseite); err == nil {
		if m := titelMuster.FindStringSubmatch(seite); m != nil {
			t := html.UnescapeString(m[1])
			if strings.HasSuffix(t, " günstig kaufen") && !strings.Contains(t, "Preisvergleich") {
				a.Gefunden, a.Name, a.Quelle = true, sauber(t), a.Suchseite
			}
		}
	} else {
		letzterFehler = err
	}

	// 2) aponeo: gefunden = Weiterleitung auf die Produktseite „/<PZN>-…html“
	if !a.Gefunden {
		if seite, ziel, err := seiteHolen("https://www.aponeo.de/suche?q=" + pzn); err == nil {
			if strings.Contains(ziel, "/"+pzn+"-") {
				if m := ogTitelMuster.FindStringSubmatch(seite); m != nil {
					a.Gefunden, a.Name, a.Quelle = true, sauber(m[1]), ziel
				}
			}
		} else {
			letzterFehler = err
		}
	}
	if a.Gefunden {
		a.Staerke = staerkeAus(a.Name)
		return a, nil
	}
	return a, letzterFehler
}

// pznSuchen beantwortet GET /api/pzn?nr=04100218
func (s *Server) pznSuchen(w http.ResponseWriter, r *http.Request) {
	pzn := strings.TrimSpace(r.URL.Query().Get("nr"))
	if !pznGueltig(pzn) {
		fehler(w, 400, "Das ist keine gültige PZN.")
		return
	}
	pznCacheSperre.Lock()
	s.pznCacheLaden()
	if a, ok := pznCache[pzn]; ok {
		t, _ := time.Parse(time.RFC3339, a.Abgerufen)
		dauer := pznGefundenDauer
		if !a.Gefunden {
			dauer = pznFehlerDauer
		}
		if time.Since(t) < dauer {
			pznCacheSperre.Unlock()
			antworte(w, 200, a)
			return
		}
	}
	pznCacheSperre.Unlock()

	a, err := pznAbrufen(pzn)
	if err != nil && !a.Gefunden {
		// kein Netz: nichts merken, die App bietet die Suchseite zum Selbst-Öffnen an
		antworte(w, 200, a)
		return
	}
	pznCacheSperre.Lock()
	pznCache[pzn] = a
	s.pznCacheSichern()
	pznCacheSperre.Unlock()
	antworte(w, 200, a)
}
