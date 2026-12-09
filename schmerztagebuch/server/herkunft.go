// herkunft.go – Schutz vor „fremden Webseiten“ (CSRF), 08.12.2026.
//
// Problem: Ist die Anmeldung aus (Standard), nimmt der Server Schreib-Anfragen von jedem
// Gerät im Heimnetz an. Eine fremde Webseite, die jemand im Heim-WLAN öffnet, könnte dann
// über den Browser heimlich Einträge schreiben oder Konten anlegen.
//
// Lösung: Jede Anfrage, die etwas ändern kann (alles außer GET/HEAD/OPTIONS), muss aus der
// Oberfläche des Tagebuchs selbst stammen. Browser verraten die Herkunft in zwei Kopfzeilen:
//   - Origin: „http://host:port“ der Seite, die die Anfrage schickt (Hauptprüfung)
//   - Sec-Fetch-Site: „same-origin“, „cross-site“ usw. (nur Zusatz, wird über reines http
//     im Heimnetz oft nicht gesendet)
//
// Fehlen beide (z. B. curl oder eigene Skripte), ist es kein Browser – dann gibt es auch
// keine fremde Webseite, die ihn missbrauchen könnte, und die Anfrage darf durch.
package main

import (
	"net/http"
	"net/url"
	"strings"
)

// lesendeMethode: diese Methoden ändern nie etwas und werden nicht geprüft.
func lesendeMethode(m string) bool {
	return m == http.MethodGet || m == http.MethodHead || m == http.MethodOptions
}

// gleicheHerkunft prüft, ob die Anfrage von der Oberfläche des Tagebuchs selbst kommt.
func gleicheHerkunft(r *http.Request) bool {
	if sfs := r.Header.Get("Sec-Fetch-Site"); sfs != "" && sfs != "same-origin" && sfs != "none" {
		return false
	}
	herkunft := r.Header.Get("Origin")
	if herkunft == "" {
		return true // kein Browser-Hinweis auf fremde Herkunft
	}
	u, err := url.Parse(herkunft) // „null“ (Sandbox, Datei) ergibt kein Schema → gesperrt
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return false
	}
	schema := "http"
	if r.TLS != nil {
		schema = "https"
	}
	return u.Scheme == schema && strings.EqualFold(u.Host, r.Host)
}

// fremdeSeitenSperren lässt ändernde Anfragen nur von gleicher Herkunft durch.
func fremdeSeitenSperren(n http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !lesendeMethode(r.Method) && !gleicheHerkunft(r) {
			fehler(w, http.StatusForbidden, "Anfrage von einer fremden Seite abgelehnt.")
			return
		}
		n.ServeHTTP(w, r)
	})
}
