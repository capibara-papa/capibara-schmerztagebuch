// herkunft_test.go – Tests für den Schutz vor fremden Webseiten (herkunft.go). Läuft ohne Netz.
package main

import (
	"crypto/tls"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestFremdeSeitenSperren(t *testing.T) {
	ziel := fremdeSeitenSperren(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	}))
	faelle := []struct {
		name, methode, host, origin, sfs string
		https                            bool
		erwartet                         int
	}{
		{"GET von fremder Seite bleibt lesbar", "GET", "heimserver.local:8001", "http://boese.de", "", false, 204},
		{"HEAD immer erlaubt", "HEAD", "heimserver.local:8001", "http://boese.de", "cross-site", false, 204},
		{"OPTIONS immer erlaubt", "OPTIONS", "heimserver.local:8001", "http://boese.de", "", false, 204},
		{"POST ohne Herkunftsangaben (curl)", "POST", "heimserver.local:8001", "", "", false, 204},
		{"POST gleiche Herkunft", "POST", "heimserver.local:8001", "http://heimserver.local:8001", "", false, 204},
		{"POST gleiche Herkunft, Groß/klein", "POST", "Heimserver.Local:8001", "http://heimserver.local:8001", "", false, 204},
		{"POST gleiche Herkunft per IP", "POST", "10.0.0.5:8001", "http://10.0.0.5:8001", "same-origin", false, 204},
		{"POST https gleiche Herkunft", "POST", "10.0.0.5:8443", "https://10.0.0.5:8443", "same-origin", true, 204},
		{"POST Adressleiste (none)", "POST", "heimserver.local:8001", "", "none", false, 204},
		{"POST fremde Seite", "POST", "heimserver.local:8001", "http://boese.de", "", false, 403},
		{"POST anderer Port", "POST", "heimserver.local:8001", "http://heimserver.local:8000", "", false, 403},
		{"POST falsches Schema", "POST", "heimserver.local:8443", "http://heimserver.local:8443", "", true, 403},
		{"POST Origin null", "POST", "heimserver.local:8001", "null", "", false, 403},
		{"POST cross-site ohne Origin", "POST", "heimserver.local:8001", "", "cross-site", false, 403},
		{"POST same-site gesperrt", "POST", "heimserver.local:8001", "http://heimserver.local:8001", "same-site", false, 403},
		{"DELETE fremde Seite", "DELETE", "heimserver.local:8001", "http://boese.de", "", false, 403},
		{"IPv6 gleiche Herkunft", "POST", "[fe80::1]:8001", "http://[fe80::1]:8001", "", false, 204},
	}
	for _, f := range faelle {
		r := httptest.NewRequest(f.methode, "/api/daten", nil)
		r.Host = f.host
		if f.origin != "" {
			r.Header.Set("Origin", f.origin)
		}
		if f.sfs != "" {
			r.Header.Set("Sec-Fetch-Site", f.sfs)
		}
		if f.https {
			r.TLS = &tls.ConnectionState{}
		}
		w := httptest.NewRecorder()
		ziel.ServeHTTP(w, r)
		if w.Code != f.erwartet {
			t.Errorf("%s: Status %d, erwartet %d", f.name, w.Code, f.erwartet)
		}
	}
}
