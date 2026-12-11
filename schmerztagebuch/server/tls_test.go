// tls_test.go – Tests für die automatische Erneuerung des Server-Zertifikats ohne Neustart.
// Läuft ohne Netz: go test ./...
package main

import (
	"crypto/tls"
	"crypto/x509"
	"sync/atomic"
	"testing"
	"time"
)

// zertifikatAus liest das ausgelieferte Zertifikat über GetCertificate (wie ein echter Verbindungsaufbau).
func zertifikatAus(t *testing.T, konfig *tls.Config) *x509.Certificate {
	t.Helper()
	if len(konfig.Certificates) != 0 || konfig.GetCertificate == nil {
		t.Fatal("tls.Config soll GetCertificate statt Certificates nutzen")
	}
	paar, err := konfig.GetCertificate(&tls.ClientHelloInfo{})
	if err != nil || paar == nil || len(paar.Certificate) == 0 {
		t.Fatalf("GetCertificate: %v", err)
	}
	z, err := x509.ParseCertificate(paar.Certificate[0])
	if err != nil {
		t.Fatal(err)
	}
	return z
}

func TestTLSErneuerung(t *testing.T) {
	ordner := t.TempDir()
	alt := serverLaufzeitTage
	t.Cleanup(func() { serverLaufzeitTage = alt })

	// 1. Zertifikat mit nur 10 Tagen Restlaufzeit anlegen.
	serverLaufzeitTage = 10
	aktuell := new(atomic.Pointer[tls.Certificate])
	if err := erneuereWennNoetig(ordner, aktuell); err != nil {
		t.Fatal(err)
	}
	konfig := tlsKonfigFuer(aktuell)
	kurz := zertifikatAus(t, konfig)
	if time.Until(kurz.NotAfter) > 30*24*time.Hour {
		t.Fatalf("Testzertifikat sollte kurz laufen, läuft bis %v", kurz.NotAfter)
	}
	caVorher, _, err := ladeOderErzeugeCA(ordner)
	if err != nil {
		t.Fatal(err)
	}

	// 2. Erneuerung: neues Zertifikat (lange Laufzeit), gleiche CA, GetCertificate liefert das neue.
	serverLaufzeitTage = 397
	if err := erneuereWennNoetig(ordner, aktuell); err != nil {
		t.Fatal(err)
	}
	neu := zertifikatAus(t, konfig)
	if neu.SerialNumber.Cmp(kurz.SerialNumber) == 0 {
		t.Fatal("Zertifikat wurde nicht erneuert")
	}
	if time.Until(neu.NotAfter) < 300*24*time.Hour {
		t.Errorf("neues Zertifikat läuft zu kurz: %v", neu.NotAfter)
	}
	caNachher, _, err := ladeOderErzeugeCA(ordner)
	if err != nil {
		t.Fatal(err)
	}
	if !caNachher.Equal(caVorher) {
		t.Error("Zertifizierungsstelle hat sich geändert")
	}
	if err := neu.CheckSignatureFrom(caVorher); err != nil {
		t.Errorf("neues Zertifikat nicht von der CA unterschrieben: %v", err)
	}

	// 3. Nichts zu tun: dasselbe Zertifikat bleibt geladen.
	vorher := aktuell.Load()
	if err := erneuereWennNoetig(ordner, aktuell); err != nil {
		t.Fatal(err)
	}
	if aktuell.Load() != vorher {
		t.Error("gültiges Zertifikat wurde unnötig ausgetauscht")
	}
}

func TestTLSKonfigOhneZertifikat(t *testing.T) {
	konfig := tlsKonfigFuer(new(atomic.Pointer[tls.Certificate]))
	if _, err := konfig.GetCertificate(&tls.ClientHelloInfo{}); err == nil {
		t.Error("ohne Zertifikat sollte GetCertificate einen Fehler liefern")
	}
}
