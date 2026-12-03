// sicherung.ts – Sicherung der eigenständigen App als eine Datei (22.11.2026).
//
// Die Daten liegen nur im Handy. Geht es verloren oder kaputt, wäre ohne Sicherung alles weg.
// • „Sicherung speichern“: alle Einträge + Fotos in EINE Datei (JSON) → Android-Menü „Teilen“
//   (z. B. an sich selbst mailen, in Google Drive oder „In Dateien speichern“).
// • „Sicherung laden“: Datei auswählen → fehlende Einträge und Fotos kommen dazu. Vorhandenes wird nie
//   überschrieben oder gelöscht (gleiche Kennung = gleicher Eintrag) – man kann also gefahrlos mehrfach laden.
// • Erinnerung: 14 Tage nach der letzten Sicherung (bzw. nach dem ersten Eintrag) erscheint auf „Hallo“ ein Hinweis.
// Die Datei ist NICHT verschlüsselt – wer sie hat, kann das Tagebuch lesen. Das steht auch beim Knopf.
import { alleEintraege, eintraegeUebernehmen } from './lokalerServer';
import { fotoLesen, fotoSchreiben, fotoVorhanden, jsonLesen, jsonSchreiben } from './ablage';
import { dateiAusgeben } from './teilen';

const FORMAT = 'schmerztagebuch-sicherung';
const TAGE_BIS_ERINNERUNG = 14;

interface Datei { format: string; version: number; erstellt: string; eintraege: Record<string, unknown>[]; fotos: Record<string, string> }
interface Stand { zuletzt?: string }

/** Wann wurde zuletzt gesichert? */
export async function letzteSicherung(): Promise<string | null> {
  return (await jsonLesen<Stand>('sicherung-stand.json', {})).zuletzt ?? null;
}

/** Soll an die Sicherung erinnert werden? (Tage seit letzter Sicherung bzw. seit dem ersten Eintrag) */
export async function sicherungFaellig(): Promise<number | null> {
  const liste = await alleEintraege();
  const eigene = liste.filter((e) => e.art !== 'einstellungen');
  if (!eigene.length) return null;
  const seit = (await letzteSicherung()) ?? (eigene.map((e) => String(e.eingabe ?? '')).filter(Boolean).sort()[0] ?? null);
  if (!seit) return null;
  const tage = Math.floor((Date.now() - Date.parse(seit)) / 86_400_000);
  return tage >= TAGE_BIS_ERINNERUNG ? tage : null;
}

/** Alle Fotos, auf die Einträge verweisen */
function fotoKennungen(liste: Record<string, unknown>[]): string[] {
  const s = new Set<string>();
  for (const e of liste) {
    const i = (e.inhalt ?? {}) as Record<string, unknown>;
    // Fotos (Original, Ausschnitt) und gescannte Befund-Seiten (seit 23.11.2026)
    const kandidaten = e.art === 'foto' ? [i.original, i.ausschnitt] : e.art === 'dokument' && Array.isArray(i.seiten) ? i.seiten : [];
    for (const k of kandidaten) if (typeof k === 'string' && /^[0-9a-f]{64}$/.test(k)) s.add(k);
  }
  return [...s];
}

/** Sicherung bauen und über „Teilen“ herausgeben. Rückgabe: Anzahl Einträge, oder null bei Abbruch. */
export async function sicherungSpeichern(): Promise<number | null> {
  const eintraege = await alleEintraege();
  const fotos: Record<string, string> = {};
  for (const sha of fotoKennungen(eintraege)) { const b = await fotoLesen(sha); if (b) fotos[sha] = b; }
  const datei: Datei = { format: FORMAT, version: 1, erstellt: new Date().toISOString(), eintraege, fotos };
  const t = new Date();
  const name = `schmerztagebuch_sicherung_${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}.json`;
  const geteilt = await dateiAusgeben(new Blob([JSON.stringify(datei)], { type: 'application/json' }), name, 'Schmerztagebuch – Sicherung');
  if (!geteilt) return null;
  await jsonSchreiben('sicherung-stand.json', { zuletzt: new Date().toISOString() } satisfies Stand);
  return eintraege.length;
}

/** Sicherung aus einer Datei laden. Rückgabe: wie viele Einträge und Fotos neu dazukamen. */
export async function sicherungLaden(datei: File): Promise<{ eintraege: number; fotos: number }> {
  let d: Datei;
  try { d = JSON.parse(await datei.text()); } catch { throw new Error('Die Datei ist keine Sicherung des Schmerztagebuchs.'); }
  if (d?.format !== FORMAT || !Array.isArray(d.eintraege)) throw new Error('Die Datei ist keine Sicherung des Schmerztagebuchs.');
  let fotos = 0;
  for (const [sha, b64] of Object.entries(d.fotos ?? {})) {
    if (!/^[0-9a-f]{64}$/.test(sha) || typeof b64 !== 'string' || (await fotoVorhanden(sha))) continue;
    await fotoSchreiben(sha, b64);
    fotos++;
  }
  const eintraege = await eintraegeUebernehmen(d.eintraege as never);
  return { eintraege, fotos };
}
