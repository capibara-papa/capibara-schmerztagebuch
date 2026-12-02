// teilen.ts – eine Datei (PDF, CSV, Sicherung) aus der App herausgeben.
//
// • Browser: wie bisher als Download.
// • Android-App: Downloads gibt es dort nicht – die Datei wird kurz im App-Zwischenspeicher abgelegt und das
//   Android-Menü „Teilen“ geöffnet (Mail, WhatsApp, Google Drive, „In Dateien speichern“ …).
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { blobZuBase64 } from './ablage';

/** Gibt die Datei aus. Rückgabe: true = geteilt/gespeichert, false = vom Benutzer abgebrochen. */
export async function dateiAusgeben(blob: Blob, name: string, titel = name): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return true;
  }
  const { uri } = await Filesystem.writeFile({ path: `teilen/${name}`, directory: Directory.Cache, data: await blobZuBase64(blob), recursive: true });
  try {
    await Share.share({ title: titel, dialogTitle: titel, files: [uri] });
    return true;
  } catch (e) {
    // Schließen des Menüs ohne Auswahl meldet Android als Fehler „Share canceled“
    if (/cancel/i.test(String((e as Error)?.message ?? e))) return false;
    throw e;
  }
}
