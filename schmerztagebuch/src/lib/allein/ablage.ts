// ablage.ts – Dateien im privaten App-Speicher des Handys (nur diese App kommt daran).
//
// Ordner „stb“ im App-Datenbereich (Android: /data/data/<app>/files/stb):
//   daten.json        alle Einträge (wie auf dem Heimserver: nur anhängen, nie überschreiben)
//   sicherheit.json   PIN-Sperre an/aus + Prüfwert der PIN (nie die PIN selbst)
//   fotos/<sha256>    Fotos, benannt nach ihrem Prüfwert (gleiches Foto = gleiche Datei)
// Geschrieben wird immer erst in eine „.neu“-Datei und dann umbenannt; die Vorgängerfassung bleibt als
// „.alt“ liegen – so bleibt bei einem Absturz mitten im Schreiben immer eine vollständige Fassung erhalten.
// Im Browser-Testbau speichert dasselbe Modul im Browser-Speicher (IndexedDB) – nur für Tests.
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';

const ORDNER = 'stb';
const D = Directory.Data;

async function ordnerSicher(pfad: string): Promise<void> {
  try { await Filesystem.mkdir({ path: pfad, directory: D, recursive: true }); } catch { /* gibt es schon */ }
}

async function vorhanden(pfad: string): Promise<boolean> {
  try { await Filesystem.stat({ path: pfad, directory: D }); return true; } catch { return false; }
}

/** Eine Datei lesen: 'fehlt' (gibt es nicht), 'kaputt' (da, aber nicht lesbar/kein JSON) oder der Inhalt */
async function versuchLesen(pfad: string): Promise<'fehlt' | 'kaputt' | { wert: unknown }> {
  let text: string;
  try {
    const r = await Filesystem.readFile({ path: pfad, directory: D, encoding: Encoding.UTF8 });
    text = typeof r.data === 'string' ? r.data : await (r.data as Blob).text();
  } catch {
    return (await vorhanden(pfad)) ? 'kaputt' : 'fehlt';
  }
  try { return { wert: JSON.parse(text) }; } catch { return 'kaputt'; }
}

/** Umbenennen nur, wenn das Ziel frei ist (Capacitor überschreibt nicht überall zuverlässig) */
async function umbenennen(von: string, nach: string): Promise<void> {
  if (await vorhanden(nach)) throw new Error(`${nach} ist noch belegt – Umbenennen abgebrochen.`);
  await Filesystem.rename({ from: von, to: nach, directory: D, toDirectory: D });
}

/**
 * JSON-Datei lesen. Reihenfolge: Datei, „.neu“, „.alt“ – die erste gültige gewinnt.
 * Gibt es keine der drei, kommt `ersatz` zurück. Sind welche da, aber alle kaputt, gibt es einen Fehler
 * (nie still `ersatz` – sonst würde der nächste Schreibvorgang das Tagebuch leeren).
 */
export async function jsonLesen<T>(name: string, ersatz: T): Promise<T> {
  const ziel = `${ORDNER}/${name}`;
  let irgendwasDa = false;
  for (const pfad of [ziel, `${ziel}.neu`, `${ziel}.alt`]) {
    const r = await versuchLesen(pfad);
    if (r === 'fehlt') continue;
    if (r === 'kaputt') { irgendwasDa = true; continue; }
    return r.wert as T;
  }
  if (irgendwasDa) throw new Error(`${name} ist beschädigt und keine Ersatzkopie lesbar.`);
  return ersatz;
}

/**
 * JSON-Datei sicher schreiben. Zu jedem Zeitpunkt liegt mindestens eine vollständige Fassung vor:
 *   (a) Wiederherstellung: fehlt die Datei, aber „.neu“ ist gültig → „.neu“ wird zur Datei
 *   (b) „.neu“ vollständig schreiben
 *   (c) bisherige Datei → „.alt“ (altes „.alt“ vorher löschen)
 *   (d) „.neu“ → Datei
 */
export async function jsonSchreiben(name: string, wert: unknown): Promise<void> {
  await ordnerSicher(ORDNER);
  const ziel = `${ORDNER}/${name}`, neu = `${ziel}.neu`, alt = `${ziel}.alt`;
  if (!(await vorhanden(ziel)) && typeof (await versuchLesen(neu)) === 'object') await umbenennen(neu, ziel);   // (a)
  await Filesystem.writeFile({ path: neu, directory: D, data: JSON.stringify(wert), encoding: Encoding.UTF8 }); // (b)
  if (await vorhanden(ziel)) {                                                                                  // (c)
    if (await vorhanden(alt)) await Filesystem.deleteFile({ path: alt, directory: D });
    await umbenennen(ziel, alt);
  }
  await umbenennen(neu, ziel);                                                                                  // (d)
}

// ---------- Fotos ----------
let fotoBasis = '';   // Adresse des Foto-Ordners für <img> (in der App über den eingebauten Webserver)

/** Einmal beim Start: Foto-Ordner anlegen und seine Adresse merken */
export async function fotosVorbereiten(): Promise<void> {
  await ordnerSicher(`${ORDNER}/fotos`);
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.getUri({ path: `${ORDNER}/fotos`, directory: D });
    fotoBasis = Capacitor.convertFileSrc(uri).replace(/\/+$/, '');
  }
}

/** Im Browser-Testbau gibt es keine Dateiadresse – dort bekommen Fotos eine Blob-Adresse */
const testAdressen = new Map<string, string>();

export async function fotoSchreiben(sha: string, base64: string, blob?: Blob): Promise<void> {
  await ordnerSicher(`${ORDNER}/fotos`);
  await Filesystem.writeFile({ path: `${ORDNER}/fotos/${sha}`, directory: D, data: base64 });
  if (!Capacitor.isNativePlatform() && blob) testAdressen.set(sha, URL.createObjectURL(blob));
}

export async function fotoLesen(sha: string): Promise<string | null> {
  try {
    const r = await Filesystem.readFile({ path: `${ORDNER}/fotos/${sha}`, directory: D });
    return typeof r.data === 'string' ? r.data : await blobZuBase64(r.data as Blob);
  } catch { return null; }
}

export async function fotoVorhanden(sha: string): Promise<boolean> {
  try { await Filesystem.stat({ path: `${ORDNER}/fotos/${sha}`, directory: D }); return true; } catch { return false; }
}

export function lokaleFotoUrl(sha: string): string {
  return fotoBasis ? `${fotoBasis}/${sha}` : (testAdressen.get(sha) ?? '');
}

// ---------- Hilfen ----------
export async function blobZuBase64(b: Blob): Promise<string> {
  const bytes = new Uint8Array(await b.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function sha256Hex(daten: ArrayBuffer | Uint8Array): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', daten as BufferSource);
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
