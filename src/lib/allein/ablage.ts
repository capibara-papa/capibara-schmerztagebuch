// ablage.ts – Dateien im privaten App-Speicher des Handys (nur diese App kommt daran).
//
// Ordner „stb“ im App-Datenbereich (Android: /data/data/<app>/files/stb):
//   daten.json        alle Einträge (wie auf dem Heimserver: nur anhängen, nie überschreiben)
//   sicherheit.json   PIN-Sperre an/aus + Prüfwert der PIN (nie die PIN selbst)
//   fotos/<sha256>    Fotos, benannt nach ihrem Prüfwert (gleiches Foto = gleiche Datei)
// Geschrieben wird immer erst in eine „.neu“-Datei und dann umbenannt – so bleibt bei einem Absturz
// mitten im Schreiben die alte, vollständige Datei erhalten.
// Im Browser-Testbau speichert dasselbe Modul im Browser-Speicher (IndexedDB) – nur für Tests.
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';

const ORDNER = 'stb';
const D = Directory.Data;

async function ordnerSicher(pfad: string): Promise<void> {
  try { await Filesystem.mkdir({ path: pfad, directory: D, recursive: true }); } catch { /* gibt es schon */ }
}

/** JSON-Datei lesen; fehlt sie, kommt `ersatz` zurück */
export async function jsonLesen<T>(name: string, ersatz: T): Promise<T> {
  try {
    const r = await Filesystem.readFile({ path: `${ORDNER}/${name}`, directory: D, encoding: Encoding.UTF8 });
    return JSON.parse(typeof r.data === 'string' ? r.data : await (r.data as Blob).text()) as T;
  } catch {
    return ersatz;
  }
}

/** JSON-Datei sicher schreiben (erst .neu, dann umbenennen) */
export async function jsonSchreiben(name: string, wert: unknown): Promise<void> {
  await ordnerSicher(ORDNER);
  const ziel = `${ORDNER}/${name}`, neu = `${ziel}.neu`;
  await Filesystem.writeFile({ path: neu, directory: D, data: JSON.stringify(wert), encoding: Encoding.UTF8 });
  try { await Filesystem.deleteFile({ path: ziel, directory: D }); } catch { /* gab es noch nicht */ }
  await Filesystem.rename({ from: neu, to: ziel, directory: D, toDirectory: D });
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
