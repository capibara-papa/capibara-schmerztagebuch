//go:build netz

// medinfo_netz_test.go – fragt die echte Wikipedia ab (nur mit Internet).
// Aufruf: go test -tags netz -run TestMedInfo -v .
package main

import (
	"strings"
	"testing"
)

func TestMedInfoNetz(t *testing.T) {
	faelle := []struct{ name, wirkstoff, titel string }{
		{"Arcoxia 90mg", "Etoricoxib", "Etoricoxib"},
		{"Ibuprofen 400", "Ibuprofen", "Ibuprofen"},
		{"Novalgin", "Metamizol", "Metamizol"},
		{"Sumatriptan 50", "", "Sumatriptan"},
		{"Gibtsnichtxyz 5mg", "", ""},
	}
	for _, f := range faelle {
		a, err := medInfoAbrufen(suchbegriffe(f.name, f.wirkstoff))
		if f.titel == "" {
			if a.Gefunden {
				t.Errorf("%s: sollte nicht gefunden werden, bekam %s", f.name, a.Titel)
			}
			continue
		}
		if err != nil || !a.Gefunden || !strings.HasPrefix(a.Titel, f.titel) {
			t.Errorf("%s: erwartet %s, bekam %+v (Fehler %v)", f.name, f.titel, a, err)
			continue
		}
		if a.Nebenwirkungen == "" || a.Wofuer == "" {
			t.Errorf("%s: Abschnitte fehlen: %+v", f.name, a)
		}
		t.Logf("%s → %s\n  Wofür: %.140s\n  Neben: %.140s\n  Nicht: %.140s", f.name, a.Titel, a.Wofuer, a.Nebenwirkungen, a.WannNicht)
	}
}

func TestSuchbegriffe(t *testing.T) {
	got := suchbegriffe("Arcoxia 90mg", "Etoricoxib")
	if len(got) < 2 || got[0] != "Etoricoxib" || got[1] != "Arcoxia" {
		t.Errorf("suchbegriffe: %v", got)
	}
	got = suchbegriffe("Ibu 600", "Acetylsalicylsäure (ASS)")
	if got[0] != "Acetylsalicylsäure" {
		t.Errorf("Klammer nicht entfernt: %v", got)
	}
}
