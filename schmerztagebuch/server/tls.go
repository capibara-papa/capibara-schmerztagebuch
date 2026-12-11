// tls.go – verschlüsselte Verbindung (HTTPS) mit eigenem Zertifikat, ganz ohne Internetdienst.
//
// Beim Start wird im Datenordner unter „tls/“ angelegt, falls noch nicht vorhanden:
//   - ca.crt / ca.key         – eigene kleine Zertifizierungsstelle „Schmerztagebuch Heimnetz“ (10 Jahre)
//   - server.crt / server.key – Zertifikat für diesen Pi: alle seine IP-Adressen und sein Rechnername
//
// Die Datei ca.crt wird EINMAL auf dem Handy installiert – danach vertraut das Handy dem Pi,
// und die App kann installiert werden (Startbildschirm) und offline arbeiten.
// Ändern sich IP-Adressen oder läuft das Server-Zertifikat bald ab, wird nur das
// Server-Zertifikat neu ausgestellt; die Zertifizierungsstelle (und damit das Handy) bleibt gleich.
package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/pem"
	"errors"
	"fmt"
	"log"
	"math/big"
	"net"
	"os"
	"path/filepath"
	"slices"
	"sync/atomic"
	"time"
)

// serverLaufzeitTage: Gültigkeit neuer Server-Zertifikate (397 Tage – das akzeptieren alle Handys).
// Als Variable, damit Tests kurzlebige Zertifikate erzeugen können.
var serverLaufzeitTage = 397

// bereiteTLS sorgt für gültige Zertifikate und liefert die TLS-Einstellungen für den Server.
// Das Zertifikat wird über GetCertificate ausgeliefert; ein Hintergrund-Auftrag prüft alle 24 Stunden,
// ob es erneuert werden muss – so bleibt HTTPS auch ohne Neustart gültig.
func bereiteTLS(ordner string) (*tls.Config, error) {
	if err := os.MkdirAll(ordner, 0o700); err != nil {
		return nil, err
	}
	aktuell := new(atomic.Pointer[tls.Certificate])
	if err := erneuereWennNoetig(ordner, aktuell); err != nil {
		return nil, err
	}
	go func() {
		for {
			time.Sleep(24 * time.Hour)
			if err := erneuereWennNoetig(ordner, aktuell); err != nil {
				log.Printf("TLS-Zertifikat nicht erneuert: %v", err)
			}
		}
	}()
	return tlsKonfigFuer(aktuell), nil
}

// tlsKonfigFuer liefert TLS-Einstellungen, die immer das gerade gültige Zertifikat ausliefern.
func tlsKonfigFuer(aktuell *atomic.Pointer[tls.Certificate]) *tls.Config {
	return &tls.Config{
		GetCertificate: func(*tls.ClientHelloInfo) (*tls.Certificate, error) {
			if z := aktuell.Load(); z != nil {
				return z, nil
			}
			return nil, errors.New("kein Server-Zertifikat geladen")
		},
		MinVersion: tls.VersionTLS12,
	}
}

// erneuereWennNoetig stellt das Server-Zertifikat neu aus, wenn es fehlt, bald abläuft oder nicht
// mehr alle Namen/IPs abdeckt, und legt das gültige Zertifikat in „ziel“ ab.
// Ist nichts zu tun und schon ein Zertifikat geladen, bleibt alles unverändert.
func erneuereWennNoetig(ordner string, ziel *atomic.Pointer[tls.Certificate]) error {
	caZert, caSchluessel, err := ladeOderErzeugeCA(ordner)
	if err != nil {
		return fmt.Errorf("Zertifizierungsstelle: %w", err)
	}
	namen, ips := eigeneAdressen()
	zertPfad, schlPfad := filepath.Join(ordner, "server.crt"), filepath.Join(ordner, "server.key")
	neu := false
	if !serverZertifikatPasst(zertPfad, namen, ips) {
		if err := erzeugeServerZertifikat(zertPfad, schlPfad, caZert, caSchluessel, namen, ips); err != nil {
			return fmt.Errorf("Server-Zertifikat: %w", err)
		}
		neu = true
	}
	if !neu && ziel.Load() != nil {
		return nil
	}
	paar, err := tls.LoadX509KeyPair(zertPfad, schlPfad)
	if err != nil {
		return err
	}
	ziel.Store(&paar)
	if neu {
		log.Printf("TLS: neues Server-Zertifikat ausgestellt")
	}
	return nil
}

// eigeneAdressen: Rechnername (auch mit .local) und alle IP-Adressen dieses Pi.
func eigeneAdressen() ([]string, []net.IP) {
	namen := []string{"localhost"}
	if h, err := os.Hostname(); err == nil && h != "" {
		namen = append(namen, h, h+".local")
	}
	ips := []net.IP{net.ParseIP("127.0.0.1")}
	if adr, err := net.InterfaceAddrs(); err == nil {
		for _, a := range adr {
			// nur IPv4 (IPv6-Adressen wechseln oft und würden ständig neue Zertifikate erzwingen)
			if n, ok := a.(*net.IPNet); ok && n.IP.To4() != nil && !n.IP.IsLoopback() && !n.IP.IsLinkLocalUnicast() {
				ips = append(ips, n.IP)
			}
		}
	}
	return namen, ips
}

// ladeOderErzeugeCA lädt die eigene Zertifizierungsstelle oder legt sie einmalig an.
func ladeOderErzeugeCA(ordner string) (*x509.Certificate, *ecdsa.PrivateKey, error) {
	zertPfad, schlPfad := filepath.Join(ordner, "ca.crt"), filepath.Join(ordner, "ca.key")
	if z, k, err := ladePaar(zertPfad, schlPfad); err == nil {
		return z, k, nil
	}
	schluessel, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return nil, nil, err
	}
	vorlage := &x509.Certificate{
		SerialNumber:          zufallsNummer(),
		Subject:               pkix.Name{CommonName: "Schmerztagebuch Heimnetz", Organization: []string{"Schmerztagebuch (privat)"}},
		NotBefore:             time.Now().Add(-time.Hour),
		NotAfter:              time.Now().AddDate(10, 0, 0),
		IsCA:                  true,
		BasicConstraintsValid: true,
		MaxPathLenZero:        true,
		KeyUsage:              x509.KeyUsageCertSign | x509.KeyUsageCRLSign,
	}
	der, err := x509.CreateCertificate(rand.Reader, vorlage, vorlage, &schluessel.PublicKey, schluessel)
	if err != nil {
		return nil, nil, err
	}
	if err := schreibePaar(zertPfad, schlPfad, der, schluessel); err != nil {
		return nil, nil, err
	}
	z, _ := x509.ParseCertificate(der)
	return z, schluessel, nil
}

// serverZertifikatPasst: vorhanden, noch mindestens 30 Tage gültig und deckt alle Namen/IPs ab?
func serverZertifikatPasst(pfad string, namen []string, ips []net.IP) bool {
	roh, err := os.ReadFile(pfad)
	if err != nil {
		return false
	}
	block, _ := pem.Decode(roh)
	if block == nil {
		return false
	}
	z, err := x509.ParseCertificate(block.Bytes)
	if err != nil || time.Until(z.NotAfter) < 30*24*time.Hour {
		return false
	}
	for _, n := range namen {
		if !slices.Contains(z.DNSNames, n) {
			return false
		}
	}
	for _, ip := range ips {
		if !slices.ContainsFunc(z.IPAddresses, func(x net.IP) bool { return x.Equal(ip) }) {
			return false
		}
	}
	return true
}

// erzeugeServerZertifikat stellt ein Zertifikat für diesen Pi aus (397 Tage – das akzeptieren alle Handys).
func erzeugeServerZertifikat(zertPfad, schlPfad string, ca *x509.Certificate, caSchluessel *ecdsa.PrivateKey, namen []string, ips []net.IP) error {
	schluessel, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return err
	}
	vorlage := &x509.Certificate{
		SerialNumber: zufallsNummer(),
		Subject:      pkix.Name{CommonName: "Schmerztagebuch auf " + namen[len(namen)-1]},
		NotBefore:    time.Now().Add(-time.Hour),
		NotAfter:     time.Now().AddDate(0, 0, serverLaufzeitTage),
		KeyUsage:     x509.KeyUsageDigitalSignature,
		ExtKeyUsage:  []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth},
		DNSNames:     namen,
		IPAddresses:  ips,
	}
	der, err := x509.CreateCertificate(rand.Reader, vorlage, ca, &schluessel.PublicKey, caSchluessel)
	if err != nil {
		return err
	}
	return schreibePaar(zertPfad, schlPfad, der, schluessel)
}

// ladePaar liest Zertifikat und Schlüssel (PEM).
func ladePaar(zertPfad, schlPfad string) (*x509.Certificate, *ecdsa.PrivateKey, error) {
	zRoh, err1 := os.ReadFile(zertPfad)
	kRoh, err2 := os.ReadFile(schlPfad)
	if err1 != nil || err2 != nil {
		return nil, nil, errors.New("fehlt")
	}
	zb, _ := pem.Decode(zRoh)
	kb, _ := pem.Decode(kRoh)
	if zb == nil || kb == nil {
		return nil, nil, errors.New("beschädigt")
	}
	z, err := x509.ParseCertificate(zb.Bytes)
	if err != nil {
		return nil, nil, err
	}
	k, err := x509.ParseECPrivateKey(kb.Bytes)
	if err != nil {
		return nil, nil, err
	}
	return z, k, nil
}

// schreibePaar speichert Zertifikat (lesbar) und Schlüssel (nur für den Besitzer lesbar).
func schreibePaar(zertPfad, schlPfad string, der []byte, k *ecdsa.PrivateKey) error {
	kDer, err := x509.MarshalECPrivateKey(k)
	if err != nil {
		return err
	}
	if err := os.WriteFile(schlPfad, pem.EncodeToMemory(&pem.Block{Type: "EC PRIVATE KEY", Bytes: kDer}), 0o600); err != nil {
		return err
	}
	return os.WriteFile(zertPfad, pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}), 0o644)
}

func zufallsNummer() *big.Int {
	n, _ := rand.Int(rand.Reader, new(big.Int).Lsh(big.NewInt(1), 126))
	return n
}
