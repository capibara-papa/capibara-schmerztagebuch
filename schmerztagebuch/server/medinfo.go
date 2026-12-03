// medinfo.go – Kurzinfo zu einem Medikament aus der deutschen Wikipedia (Wunsch 18.11.2026: „immer aus dem Netz“).
//
//	GET /api/medinfo?name=Arcoxia%2090mg&wirkstoff=Etoricoxib
//
// Ablauf:
//   - Der Server (nicht das Handy) fragt die Wikipedia. So bleibt die Sicherheitsregel der Seite
//     („nur mit dem eigenen Server sprechen“) bestehen, und die Geräte sind nicht beteiligt.
//   - Gesucht wird zuerst nach dem Wirkstoff (falls die App ihn erkannt hat), dann nach dem Namen ohne
//     Mengenangabe („Arcoxia 90mg“ → „Arcoxia“). Handelsnamen leitet die Wikipedia selbst zum Wirkstoff um.
//   - Aus dem Artikel kommen die Abschnitte Anwendungsgebiete/Indikationen, Nebenwirkungen und
//     Gegenanzeigen/Kontraindikationen – jeweils gekürzt auf wenige Sätze.
//   - Antworten werden 30 Tage gemerkt (Datei medinfo-cache.json im Datenordner), „nicht gefunden“ 1 Tag.
//     Dadurch geht ein Medikamentenname nur selten nach außen.
//   - Es wird NICHTS Persönliches mitgeschickt: nur der Suchbegriff, ein allgemeiner Programmname, keine Kennung.
//
// Lizenz der Texte: CC BY-SA 4.0 – die App nennt Quelle und Link.
package main

import (
	"encoding/json"
	"fmt"
	"html"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

// MedInfoAntwort geht an die App.
type MedInfoAntwort struct {
	Gefunden       bool   `json:"gefunden"`
	Titel          string `json:"titel,omitempty"`
	Adresse        string `json:"adresse,omitempty"`
	Wofuer         string `json:"wofuer,omitempty"`
	Nebenwirkungen string `json:"nebenwirkungen,omitempty"`
	WannNicht      string `json:"wann_nicht,omitempty"`
	Abgerufen      string `json:"abgerufen,omitempty"`
	Quelle         string `json:"quelle,omitempty"`
}

var (
	medCacheSperre sync.Mutex
	medCache       map[string]MedInfoAntwort
	wikiClient     = &http.Client{Timeout: 8 * time.Second}
	mengeMuster    = regexp.MustCompile(`(?i)[\s\-]*\d+([.,]\d+)?\s*(mg|g|µg|ug|ml|ie|%)?\b.*$`)
	sauberMuster   = regexp.MustCompile(`[^\pL\pN \-]`)
)

const (
	wikiAPI     = "https://de.wikipedia.org/w/api.php"
	wikiAgent   = "Schmerztagebuch-Kurzinfo/1.0 (privates Heimnetz)"
	cacheDauer  = 30 * 24 * time.Hour
	fehlerDauer = 24 * time.Hour
)

func (s *Server) medCachePfad() string { return filepath.Join(s.k.Daten, "medinfo-cache.json") }

func (s *Server) medCacheLaden() {
	if medCache != nil {
		return
	}
	medCache = map[string]MedInfoAntwort{}
	if roh, err := os.ReadFile(s.medCachePfad()); err == nil {
		_ = json.Unmarshal(roh, &medCache)
	}
}

func (s *Server) medCacheSichern() {
	if roh, err := json.Marshal(medCache); err == nil {
		tmp := s.medCachePfad() + ".neu"
		if os.WriteFile(tmp, roh, 0o600) == nil {
			_ = os.Rename(tmp, s.medCachePfad())
		}
	}
}

// suchbegriffe: Wirkstoff (falls bekannt), Name ohne Mengenangabe, erstes Wort – ohne Doppelte.
func suchbegriffe(name, wirkstoff string) []string {
	var liste []string
	dazu := func(t string) {
		t = strings.TrimSpace(sauberMuster.ReplaceAllString(t, " "))
		t = strings.Join(strings.Fields(t), " ")
		if len([]rune(t)) < 3 || len([]rune(t)) > 60 {
			return
		}
		for _, x := range liste {
			if strings.EqualFold(x, t) {
				return
			}
		}
		liste = append(liste, t)
	}
	// „Acetylsalicylsäure (ASS)“ → „Acetylsalicylsäure“
	if i := strings.Index(wirkstoff, "("); i > 0 {
		wirkstoff = wirkstoff[:i]
	}
	dazu(wirkstoff)
	ohneMenge := mengeMuster.ReplaceAllString(name, "")
	dazu(ohneMenge)
	if f := strings.Fields(ohneMenge); len(f) > 1 {
		dazu(f[0])
	}
	return liste
}

// wikiHolen ruft die Wikipedia-Schnittstelle auf und liest die JSON-Antwort.
func wikiHolen(parameter url.Values, ziel any) error {
	parameter.Set("format", "json")
	parameter.Set("formatversion", "2")
	// Bei „zu viele Anfragen“ (429) kurz warten und bis zu zweimal erneut versuchen
	for versuch := 0; ; versuch++ {
		anfrage, _ := http.NewRequest("GET", wikiAPI+"?"+parameter.Encode(), nil)
		anfrage.Header.Set("User-Agent", wikiAgent)
		antwort, err := wikiClient.Do(anfrage)
		if err != nil {
			return err
		}
		if antwort.StatusCode == http.StatusTooManyRequests && versuch < 2 {
			antwort.Body.Close()
			time.Sleep(time.Duration(2+versuch*2) * time.Second)
			continue
		}
		defer antwort.Body.Close()
		if antwort.StatusCode != 200 {
			return fmt.Errorf("Wikipedia antwortet mit %d", antwort.StatusCode)
		}
		return json.NewDecoder(io.LimitReader(antwort.Body, 4<<20)).Decode(ziel)
	}
}

// abschnitt: Überschrift und HTML-Inhalt eines Artikelabschnitts (Einleitung hat die Überschrift "")
type abschnitt struct {
	titel string
	html  string
}

var ueberschrift = regexp.MustCompile(`(?is)<h([2-4])\b[^>]*>(.*?)</h[2-4]>`)

// zerlegen teilt den ganzen Artikel an den Überschriften (h2–h4) in Abschnitte.
func zerlegen(artikel string) []abschnitt {
	treffer := ueberschrift.FindAllStringSubmatchIndex(artikel, -1)
	liste := []abschnitt{}
	start, titel := 0, ""
	for _, t := range treffer {
		liste = append(liste, abschnitt{titel, artikel[start:t[0]]})
		titel = klartext(artikel[t[4]:t[5]])
		start = t[1]
	}
	return append(liste, abschnitt{titel, artikel[start:]})
}

var (
	wegBloecke = regexp.MustCompile(`(?is)<(style|table|figure|sup)\b[^>]*>.*?</(style|table|figure|sup)>`)
	zeilenEnde = regexp.MustCompile(`(?i)</p>|<br\s*/?>|</li>|</dd>`)
	listePunkt = regexp.MustCompile(`(?i)<li[^>]*>`)
	alleTags   = regexp.MustCompile(`(?s)<[^>]+>`)
	fussnoten  = regexp.MustCompile(`\[\d+\]|\[Anm\. \d+\]`)
	leer       = regexp.MustCompile(`[ \t\x{00a0}]+`)
	leerzeilen = regexp.MustCompile(`\n\s*\n+`)
)

func klartext(h string) string {
	h = wegBloecke.ReplaceAllString(h, "")
	h = zeilenEnde.ReplaceAllString(h, "\n")
	h = listePunkt.ReplaceAllString(h, "• ")
	h = alleTags.ReplaceAllString(h, "")
	h = html.UnescapeString(h)
	h = fussnoten.ReplaceAllString(h, "")
	h = leer.ReplaceAllString(h, " ")
	h = leerzeilen.ReplaceAllString(h, "\n")
	return strings.TrimSpace(h)
}

// kuerzen: höchstens etwa n Zeichen, möglichst an einem Satzende.
func kuerzen(t string, n int) string {
	r := []rune(t)
	if len(r) <= n {
		return t
	}
	stueck := string(r[:n])
	// am liebsten am Satzende, sonst am Zeilenende (Listen), sonst am Wortende – nie mitten im Wort
	if i := strings.LastIndexAny(stueck, ".!?"); i > len(stueck)/3 {
		return stueck[:i+1]
	}
	if i := strings.LastIndex(stueck, "\n"); i > len(stueck)/3 {
		return strings.TrimSpace(stueck[:i]) + "\n…"
	}
	if i := strings.LastIndex(stueck, " "); i > 0 {
		stueck = stueck[:i]
	}
	return strings.TrimSpace(stueck) + " …"
}

// textVon: Klartext des ersten Abschnitts, dessen Überschrift eines der Stichwörter enthält
// (Stichwörter in Rangfolge). Leere Abschnitte (nur Unterüberschriften) werden übersprungen.
func textVon(liste []abschnitt, stichwoerter ...string) string {
	for _, w := range stichwoerter {
		for _, a := range liste {
			if a.titel != "" && strings.Contains(strings.ToLower(a.titel), w) {
				if t := klartext(a.html); t != "" {
					return kuerzen(t, 520)
				}
			}
		}
	}
	return ""
}

// medInfoAbrufen versucht die Suchbegriffe nacheinander – pro Begriff EINE Anfrage (ganzer Artikel).
func medInfoAbrufen(begriffe []string) (MedInfoAntwort, error) {
	var letzterFehler error
	for _, b := range begriffe {
		var d struct {
			Parse struct {
				Title string `json:"title"`
				Text  string `json:"text"`
			} `json:"parse"`
			Error *struct{ Code string } `json:"error"`
		}
		p := url.Values{"action": {"parse"}, "page": {b}, "redirects": {"1"}, "prop": {"text"}, "disabletoc": {"1"}, "disableeditsection": {"1"}}
		if err := wikiHolen(p, &d); err != nil {
			letzterFehler = err
			continue
		}
		if d.Error != nil || d.Parse.Title == "" {
			continue
		}
		teile := zerlegen(d.Parse.Text)
		neben := textVon(teile, "nebenwirkung", "unerwünschte")
		if neben == "" {
			continue // kein Arzneimittel-Artikel (z. B. Begriffsklärung)
		}
		titel := d.Parse.Title
		a := MedInfoAntwort{
			Gefunden: true, Titel: titel,
			Adresse:        "https://de.wikipedia.org/wiki/" + url.PathEscape(strings.ReplaceAll(titel, " ", "_")),
			Abgerufen:      time.Now().Format(time.RFC3339),
			Quelle:         "Wikipedia – Die freie Enzyklopädie, Lizenz CC BY-SA 4.0",
			Wofuer:         textVon(teile, "anwendungsgebiet", "indikation", "anwendung"),
			Nebenwirkungen: neben,
			WannNicht:      textVon(teile, "gegenanzeige", "kontraindikation"),
		}
		if a.Wofuer == "" && len(teile) > 0 {
			a.Wofuer = kuerzen(klartext(teile[0].html), 520) // Einleitung des Artikels
		}
		return a, nil
	}
	return MedInfoAntwort{Gefunden: false}, letzterFehler
}

// medInfo beantwortet GET /api/medinfo.
func (s *Server) medInfo(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimSpace(r.URL.Query().Get("name"))
	wirkstoff := strings.TrimSpace(r.URL.Query().Get("wirkstoff"))
	if name == "" || len(name) > 100 || len(wirkstoff) > 100 {
		fehler(w, 400, "Ungültiger Name.")
		return
	}
	begriffe := suchbegriffe(name, wirkstoff)
	if len(begriffe) == 0 {
		antworte(w, 200, MedInfoAntwort{Gefunden: false})
		return
	}
	schluessel := strings.ToLower(strings.Join(begriffe, "|"))

	medCacheSperre.Lock()
	s.medCacheLaden()
	if a, ok := medCache[schluessel]; ok {
		t, _ := time.Parse(time.RFC3339, a.Abgerufen)
		dauer := cacheDauer
		if !a.Gefunden {
			dauer = fehlerDauer
		}
		if time.Since(t) < dauer {
			medCacheSperre.Unlock()
			antworte(w, 200, a)
			return
		}
	}
	medCacheSperre.Unlock()

	a, err := medInfoAbrufen(begriffe)
	if err != nil && !a.Gefunden {
		// Kein Netz o. Ä.: nicht merken, die App zeigt dann die hinterlegte Kurzinfo
		fehler(w, 502, "Wikipedia gerade nicht erreichbar.")
		return
	}
	if !a.Gefunden {
		a.Abgerufen = time.Now().Format(time.RFC3339)
	}
	medCacheSperre.Lock()
	medCache[schluessel] = a
	s.medCacheSichern()
	medCacheSperre.Unlock()
	antworte(w, 200, a)
}
