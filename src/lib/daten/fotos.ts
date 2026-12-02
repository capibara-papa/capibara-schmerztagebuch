// fotos.ts – Fotos zum Pi hochladen und Ausschnitte erzeugen.
// Das Original wird UNVERÄNDERT hochgeladen (Bytes wie von der Kamera). Ein Ausschnitt ist
// eine zusätzliche, neue Datei. Der Pi benennt jede Datei nach ihrem SHA-256-Prüfwert.

import { geraet } from '../api.svelte';
import { BASIS, ALLEIN } from '../basis';
// Eigenständige Handy-App: Fotos bleiben im Handy (allein/ablage.ts), gleicher Prüfwert-Name wie auf dem Heimserver
import { fotoSchreiben, lokaleFotoUrl, blobZuBase64, sha256Hex } from '../allein/ablage';

export interface Hochgeladen { sha: string; typ: string; groesse: number }

/** Lädt eine Bilddatei hoch; wirft einen Fehler mit verständlichem Text */
export async function fotoHochladen(datei: Blob): Promise<Hochgeladen> {
  if (ALLEIN) {
    if (!/^image\/(jpeg|png|webp)$/.test(datei.type)) throw new Error('Bitte ein Foto (JPEG, PNG oder WebP) wählen.');
    if (datei.size > 25 * 1024 * 1024) throw new Error('Das Foto ist zu groß (höchstens 25 MB).');
    const sha = await sha256Hex(await datei.arrayBuffer());
    await fotoSchreiben(sha, await blobZuBase64(datei), datei);
    return { sha, typ: datei.type, groesse: datei.size };
  }
  let antwort: Response;
  try {
    antwort = await fetch(BASIS + '/api/foto', {
      method: 'POST', body: datei, credentials: BASIS ? 'include' : 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': datei.type, 'X-Geraet': geraet() },
    });
  } catch {
    throw new Error('Fotos können nur mit Verbindung zum Heimserver gespeichert werden. Bitte später erneut versuchen.');
  }
  const inhalt = await antwort.json().catch(() => ({}));
  if (!antwort.ok) throw new Error(inhalt.fehler ?? 'Foto konnte nicht gespeichert werden.');
  return inhalt as Hochgeladen;
}

/** Ausschnitt (Bruchteile 0–1 des Bildes) als neues JPEG erzeugen – höchstens 2000 Pixel Kantenlänge */
export async function ausschnittErzeugen(bild: HTMLImageElement, r: { x: number; y: number; b: number; h: number }): Promise<Blob> {
  const sx = r.x * bild.naturalWidth, sy = r.y * bild.naturalHeight;
  const sb = r.b * bild.naturalWidth, sh = r.h * bild.naturalHeight;
  const faktor = Math.min(1, 2000 / Math.max(sb, sh));
  const leinwand = document.createElement('canvas');
  leinwand.width = Math.round(sb * faktor);
  leinwand.height = Math.round(sh * faktor);
  leinwand.getContext('2d')!.drawImage(bild, sx, sy, sb, sh, 0, 0, leinwand.width, leinwand.height);
  return new Promise((fertig, fehler) =>
    leinwand.toBlob((b) => (b ? fertig(b) : fehler(new Error('Ausschnitt fehlgeschlagen.'))), 'image/jpeg', 0.92));
}

/** Adresse eines Fotos auf dem Pi (nur mit Anmeldung abrufbar) */
export const fotoUrl = (sha: string) => (ALLEIN ? lokaleFotoUrl(sha) : `${BASIS}/api/foto/${sha}`);
