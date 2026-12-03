// aufbewahrung.go – Blutzucker-/Blutdruckwerte nach 365 Tagen automatisch löschen (Wunsch 22.11.2026).
//
// Grundsatz des Schmerztagebuchs: Einträge werden NIE gelöscht (Sperre in der Datenbank, siehe datenbank.go).
// Einzige Ausnahme auf ausdrücklichen Wunsch: Einträge der Art „vitalwert“ (Blutzucker, Blutdruck, Puls)
// und die Markierungen, die sich auf sie beziehen. Sie werden 365 Tage nach der Messung gelöscht.
// Jede Löschung steht mit Anzahl im Protokoll („aufbewahrung:geloescht“) – nachvollziehbar, aber ohne Werte.
package main

import (
	"database/sql"
	"fmt"
	"log"
	"time"
)

const vitalAufbewahrung = 365 * 24 * time.Hour

// Die alte Sperre wird durch eine ersetzt, die NUR Vitalwerte (und Markierungen zu Vitalwerten) löschen lässt.
const loeschSperreNeu = `
DROP TRIGGER IF EXISTS daten_nie_loeschen;
CREATE TRIGGER daten_nie_loeschen BEFORE DELETE ON daten
WHEN NOT (
  OLD.art = 'vitalwert'
  OR (OLD.art = 'markierung' AND EXISTS (
        SELECT 1 FROM daten v WHERE v.id = json_extract(OLD.inhalt, '$.ziel') AND v.art = 'vitalwert'))
)
BEGIN SELECT RAISE(ABORT, 'Einträge werden nie gelöscht – höchstens als irrtümlich markiert'); END;
`

// loeschSperreAnpassen wird beim Start aufgerufen (wirkt auch auf bestehende Datenbanken).
func loeschSperreAnpassen(db *sql.DB) error {
	_, err := db.Exec(loeschSperreNeu)
	return err
}

// alteVitalwerteLoeschen entfernt Vitalwerte, deren Messung länger als 365 Tage zurückliegt.
// Reihenfolge: erst die Markierungen (sie verweisen auf die Werte), dann die Werte selbst.
// Werte, auf die eine Korrektur („ersetzt“) zeigt, bleiben stehen, bis auch die Korrektur alt genug ist.
func (s *Server) alteVitalwerteLoeschen() (int64, error) {
	grenze := time.Now().Add(-vitalAufbewahrung).UTC().Format(time.RFC3339)
	tx, err := s.db.Begin()
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	alt := `SELECT id FROM daten WHERE art = 'vitalwert' AND COALESCE(ereignis, eingabe) < ?
	        AND id NOT IN (SELECT ersetzt FROM daten WHERE ersetzt IS NOT NULL AND art = 'vitalwert' AND COALESCE(ereignis, eingabe) >= ?)`
	if _, err := tx.Exec(`DELETE FROM daten WHERE art = 'markierung' AND json_extract(inhalt, '$.ziel') IN (`+alt+`)`, grenze, grenze); err != nil {
		return 0, err
	}
	// Korrekturen zuerst (neueste Fassungen), damit kein Verweis ins Leere zeigt
	var geloescht int64
	for i := 0; i < 20; i++ {
		res, err := tx.Exec(`DELETE FROM daten WHERE id IN (`+alt+`) AND id NOT IN (SELECT ersetzt FROM daten WHERE ersetzt IS NOT NULL)`, grenze, grenze)
		if err != nil {
			return 0, err
		}
		n, _ := res.RowsAffected()
		geloescht += n
		if n == 0 {
			break
		}
	}
	if geloescht > 0 {
		if err := protokolliere(tx, "", "", "aufbewahrung:geloescht", "", fmt.Sprintf("%d Blutzucker-/Blutdruckwerte älter als 365 Tage gelöscht", geloescht)); err != nil {
			return 0, err
		}
	}
	return geloescht, tx.Commit()
}

// aufbewahrungStarten prüft beim Start und danach alle 6 Stunden.
func (s *Server) aufbewahrungStarten() {
	go func() {
		for {
			if n, err := s.alteVitalwerteLoeschen(); err != nil {
				log.Printf("Aufbewahrung: %v", err)
			} else if n > 0 {
				log.Printf("Aufbewahrung: %d alte Vitalwerte gelöscht", n)
			}
			time.Sleep(6 * time.Hour)
		}
	}()
}
