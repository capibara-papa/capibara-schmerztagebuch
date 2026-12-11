// bremse.go – Bremse gegen das Durchprobieren von Passwörtern (Anmeldung und Passwort ändern).
//
//   - Gezählt wird je Gerät (Adresse ohne Port) und Benutzername. So sperrt ein falsches Passwort
//     nicht die ganze Familie, falls später alle Anfragen über dieselbe Adresse kommen.
//   - Ab 5 Fehlversuchen: 30 Sekunden Sperre, jeder weitere Fehlversuch verdoppelt sie, höchstens 15 Minuten.
//   - Eine erfolgreiche Anmeldung setzt den Zähler zurück.
//   - Die Liste ist nach oben begrenzt; alte Einträge werden aufgeräumt.
package main

import (
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	bremseAbVersuch  = 5                // ab so vielen Fehlversuchen wird gesperrt
	bremseStart      = 30 * time.Second // erste Sperre
	bremseHoechstens = 15 * time.Minute // längste Sperre
	bremseVergessen  = time.Hour        // so lange nach Sperrende/letztem Fehlversuch wird ein Eintrag vergessen
	bremseMaxEintrag = 10000            // Obergrenze der gemerkten Schlüssel
	bremseMaxName    = 64               // längere Namen werden gekürzt (Schlüssel und Protokoll)
)

// fehlWartezeit: kurze Pause nach jedem Fehlversuch (in Tests verkürzbar).
var fehlWartezeit = 1500 * time.Millisecond

// anmeldeBremse: gemeinsame Bremse für Anmeldung und Passwort ändern.
var anmeldeBremse = neueBremse(time.Now)

type zaehler struct {
	fehl      int       // Fehlversuche seit dem letzten Erfolg
	sperreBis time.Time // bis dahin gesperrt
	zuletzt   time.Time // letzter Fehlversuch
}

type bremse struct {
	mu  sync.Mutex
	je  map[string]*zaehler
	uhr func() time.Time
	max int
}

func neueBremse(uhr func() time.Time) *bremse {
	return &bremse{je: map[string]*zaehler{}, uhr: uhr, max: bremseMaxEintrag}
}

// gesperrt meldet, ob der Schlüssel gerade gesperrt ist, und wie lange noch.
func (b *bremse) gesperrt(schluessel string) (time.Duration, bool) {
	b.mu.Lock()
	defer b.mu.Unlock()
	z, ok := b.je[schluessel]
	if !ok {
		return 0, false
	}
	rest := z.sperreBis.Sub(b.uhr())
	if rest <= 0 {
		return 0, false
	}
	return rest, true
}

// fehlschlag zählt einen Fehlversuch und setzt ab dem 5. eine Sperre (30 s, dann verdoppelt, max. 15 min).
func (b *bremse) fehlschlag(schluessel string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	jetztZeit := b.uhr()
	z, ok := b.je[schluessel]
	if !ok {
		if len(b.je) >= b.max {
			b.aufraeumen(jetztZeit)
		}
		if len(b.je) >= b.max {
			return // Liste voll mit laufenden Sperren: nichts Neues merken (Speicher bleibt begrenzt)
		}
		z = &zaehler{}
		b.je[schluessel] = z
	} else if jetztZeit.After(z.sperreBis) && jetztZeit.Sub(z.zuletzt) > bremseVergessen {
		*z = zaehler{} // lange nichts passiert: von vorn zählen
	}
	z.fehl++
	z.zuletzt = jetztZeit
	if z.fehl >= bremseAbVersuch {
		z.sperreBis = jetztZeit.Add(sperrDauer(z.fehl))
	}
}

// erfolg setzt den Zähler zurück.
func (b *bremse) erfolg(schluessel string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	delete(b.je, schluessel)
}

// aufraeumen entfernt vergessene Einträge; reicht das nicht, alle ohne laufende Sperre.
// Aufruf nur mit gehaltener Sperre b.mu.
func (b *bremse) aufraeumen(jetztZeit time.Time) {
	for k, z := range b.je {
		if jetztZeit.After(z.sperreBis) && jetztZeit.Sub(z.zuletzt) > bremseVergessen {
			delete(b.je, k)
		}
	}
	if len(b.je) < b.max {
		return
	}
	for k, z := range b.je {
		if !jetztZeit.Before(z.sperreBis) {
			delete(b.je, k)
		}
	}
}

// sperrDauer: 5. Fehlversuch 30 s, 6. 60 s, 7. 120 s … höchstens 15 min.
func sperrDauer(fehl int) time.Duration {
	d := bremseStart
	for i := bremseAbVersuch; i < fehl; i++ {
		d *= 2
		if d >= bremseHoechstens {
			return bremseHoechstens
		}
	}
	return d
}

// kuerze schneidet einen Text nach n Zeichen ab (ohne Umlaute o. Ä. zu zerteilen).
func kuerze(t string, n int) string {
	if len(t) <= n {
		return t
	}
	zeichen := 0
	for i := range t {
		if zeichen == n {
			return t[:i]
		}
		zeichen++
	}
	return t
}

// bremsSchluessel: Adresse ohne Port + "|" + Benutzername (klein, gekürzt).
func bremsSchluessel(r *http.Request, name string) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	return host + "|" + kuerze(strings.ToLower(strings.TrimSpace(name)), bremseMaxName)
}

// zuVieleVersuche antwortet mit 429 und der verbleibenden Wartezeit.
func zuVieleVersuche(w http.ResponseWriter, rest time.Duration) {
	sek := int((rest + time.Second - 1) / time.Second)
	w.Header().Set("Retry-After", strconv.Itoa(sek))
	text := strconv.Itoa(sek) + " Sekunden"
	if minuten := (sek + 59) / 60; sek == 60 {
		text = "1 Minute"
	} else if sek > 60 {
		text = strconv.Itoa(minuten) + " Minuten"
	}
	fehler(w, http.StatusTooManyRequests, "Zu viele Fehlversuche. Bitte "+text+" warten.")
}
