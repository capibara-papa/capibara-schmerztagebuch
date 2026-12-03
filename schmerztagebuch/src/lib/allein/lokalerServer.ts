// lokalerServer.ts – beantwortet in der eigenständigen App alle Anfragen, die sonst der Heimserver bekäme.
//
// Die übrige App ruft weiter api('daten'), api('ich') … auf und merkt keinen Unterschied. Regeln wie auf dem
// Heimserver (server/daten.go): Einträge werden nur angehängt, nie verändert oder gelöscht; eine Korrektur
// ist ein neuer Eintrag mit „ersetzt“.
//
// PIN-Sperre (Wunsch 22.11.2026: „standardmäßig aus, nur selbst aktivieren“):
//   • Ab Werk AUS – die App öffnet sich direkt.
//   • Einschalten unter Mein Bereich → Konto: neue PIN zweimal eingeben.
//   • Gespeichert wird nur ein Prüfwert (PBKDF2-SHA-256, 210 000 Runden, zufälliges Salz) – nie die PIN selbst.
//   • Nach 5 falschen Versuchen 30 Sekunden Pause, danach jeweils doppelt so lange (höchstens 15 Minuten).
import { jsonLesen, jsonSchreiben, fotosVorbereiten } from './ablage';
import { pznSuchen, medInfo } from './netz';
import { erinnerungProbe } from './erinnerung';

export interface Antwort { status: number; inhalt: unknown }

type Roh = Record<string, unknown> & { id: string; art: string; ersetzt?: string };
interface Sicherheit { pflicht: boolean; salz?: string; pruefwert?: string; fehlversuche?: number; sperreBis?: number }

const BENUTZER = { id: 'b-handy', name: 'Dieses Handy', rolle: 'betroffen' as const, person_id: 'p-handy' };
// Dieselbe Liste wie im Heimserver (server/daten.go)
const ERLAUBTE_ARTEN = new Set(['befinden', 'schmerz', 'beschwerde', 'anamnese', 'einstellungen', 'markierung', 'notiz', 'foto',
  'medikament', 'ausloeser', 'arztfrage', 'pzn', 'vitalwert', 'dokument']);
const RUNDEN = 210_000;

let daten: Roh[] | null = null;
let sicherheit: Sicherheit = { pflicht: false };
let entsperrt = false;
let bereit: Promise<void> | null = null;

/** Einmal laden (Einträge, PIN-Einstellung, Foto-Ordner) */
function vorbereiten(): Promise<void> {
  bereit ??= (async () => {
    await fotosVorbereiten();
    daten = await jsonLesen<Roh[]>('daten.json', []);
    sicherheit = await jsonLesen<Sicherheit>('sicherheit.json', { pflicht: false });
  })();
  return bereit;
}

/** Alle Einträge (für die Sicherung) */
export async function alleEintraege(): Promise<Roh[]> { await vorbereiten(); return [...daten!]; }

/** Einträge aus einer Sicherung dazunehmen – vorhandene (gleiche Kennung) bleiben unverändert. Gibt die Anzahl neuer zurück. */
export async function eintraegeUebernehmen(liste: Roh[]): Promise<number> {
  await vorbereiten();
  const bekannt = new Set(daten!.map((e) => e.id));
  let neu = 0;
  for (const e of liste) {
    if (!e?.id || bekannt.has(e.id) || !ERLAUBTE_ARTEN.has(e.art)) continue;
    daten!.push(e); bekannt.add(e.id); neu++;
  }
  if (neu) await jsonSchreiben('daten.json', daten);
  return neu;
}

// ---------- PIN ----------
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function pruefwertVon(pin: string, salzHex: string): Promise<string> {
  const salz = new Uint8Array(salzHex.match(/../g)!.map((x) => parseInt(x, 16)));
  const schluessel = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: RUNDEN }, schluessel, 256));
}
const pinGueltig = (p: unknown): p is string => typeof p === 'string' && /^\d{4,8}$/.test(p);

/** PIN prüfen – mit Pause nach zu vielen Fehlversuchen */
async function pinPruefen(pin: unknown): Promise<Antwort | null> {
  const jetzt = Date.now();
  if (sicherheit.sperreBis && jetzt < sicherheit.sperreBis) {
    const s = Math.ceil((sicherheit.sperreBis - jetzt) / 1000);
    return { status: 429, inhalt: { fehler: `Zu viele falsche Versuche. Bitte ${s > 90 ? Math.ceil(s / 60) + ' Minuten' : s + ' Sekunden'} warten.` } };
  }
  if (typeof pin === 'string' && sicherheit.salz && sicherheit.pruefwert && (await pruefwertVon(pin, sicherheit.salz)) === sicherheit.pruefwert) {
    if (sicherheit.fehlversuche) { sicherheit.fehlversuche = 0; sicherheit.sperreBis = 0; await jsonSchreiben('sicherheit.json', sicherheit); }
    return null; // richtig
  }
  sicherheit.fehlversuche = (sicherheit.fehlversuche ?? 0) + 1;
  if (sicherheit.fehlversuche >= 5) sicherheit.sperreBis = jetzt + Math.min(15 * 60_000, 30_000 * 2 ** (sicherheit.fehlversuche - 5));
  await jsonSchreiben('sicherheit.json', sicherheit);
  return { status: 401, inhalt: { fehler: 'Die PIN stimmt nicht.' } };
}

async function pinSetzen(pin: string): Promise<void> {
  const salz = hex(crypto.getRandomValues(new Uint8Array(16)));
  sicherheit = { pflicht: true, salz, pruefwert: await pruefwertVon(pin, salz), fehlversuche: 0, sperreBis: 0 };
  await jsonSchreiben('sicherheit.json', sicherheit);
}

/** Beim Wechsel in den Hintergrund o. Ä. wieder sperren (nur wenn die PIN an ist) */
export function sperren(): void { entsperrt = false; }
export const pinAn = () => sicherheit.pflicht;

// ---------- Anfragen ----------
const ok = (inhalt: unknown = {}): Antwort => ({ status: 200, inhalt });
const fehler = (status: number, text: string): Antwort => ({ status, inhalt: { fehler: text } });

export async function anfrage(pfadRoh: string, koerper?: unknown): Promise<Antwort> {
  await vorbereiten();
  const [pfad, abfrage = ''] = pfadRoh.split('?');
  const q = new URLSearchParams(abfrage);
  const k = (koerper ?? {}) as Record<string, unknown>;
  const gesperrt = sicherheit.pflicht && !entsperrt;

  switch (pfad) {
    case 'ich':
      if (gesperrt) return { status: 401, inhalt: { eingerichtet: true, fehler: 'Bitte PIN eingeben.' } };
      return ok({ benutzer: BENUTZER, vorname: '', abmelden_minuten: 5, anmeldung: sicherheit.pflicht });
    case 'anmelden': {
      const f = await pinPruefen(k.passwort);
      if (f) return f;
      entsperrt = true;
      return ok();
    }
    case 'abmelden':
      entsperrt = false;
      return ok();
  }
  if (gesperrt) return fehler(401, 'Bitte PIN eingeben.');

  switch (pfad) {
    case 'daten': {
      if (koerper === undefined) return ok(daten);
      if (!Array.isArray(k.eintraege)) return fehler(400, 'Ungültige Anfrage.');
      const ergebnis = speichern(k.eintraege as Roh[]);
      if (Object.values(ergebnis).includes('gespeichert')) await jsonSchreiben('daten.json', daten);
      return ok({ ergebnis });
    }
    case 'anmeldung': {
      // PIN-Sperre ein (neue PIN) oder aus (bisherige PIN bestätigen)
      if (k.pflicht === true) {
        if (!pinGueltig(k.passwort)) return fehler(400, 'Die PIN muss aus 4 bis 8 Ziffern bestehen.');
        await pinSetzen(k.passwort);
        entsperrt = true;
        return ok();
      }
      const f = await pinPruefen(k.passwort);
      if (f) return f;
      sicherheit = { pflicht: false };
      await jsonSchreiben('sicherheit.json', sicherheit);
      return ok();
    }
    case 'passwort': {
      const f = await pinPruefen(k.alt);
      if (f) return f;
      if (!pinGueltig(k.neu)) return fehler(400, 'Die neue PIN muss aus 4 bis 8 Ziffern bestehen.');
      await pinSetzen(k.neu);
      entsperrt = true;
      return ok();
    }
    case 'benutzer':
      if (koerper !== undefined) return fehler(400, 'Weitere Benutzer gibt es nur mit einem Heimserver.');
      return ok([{ ...BENUTZER, aktiv: true, angelegt_am: (daten![0]?.eingabe as string) ?? new Date().toISOString() }]);
    case 'pzn': {
      const a = await pznSuchen(q.get('nr') ?? '');
      return 'fehler' in a ? fehler(400, a.fehler) : ok(a);
    }
    case 'medinfo': {
      const a = await medInfo(q.get('name') ?? '', q.get('wirkstoff') ?? '');
      return 'fehler' in a ? fehler(502, a.fehler as string) : ok(a);
    }
    case 'erinnerung/test': {
      const f = await erinnerungProbe();
      return f ? fehler(400, f) : ok();
    }
    case 'protokoll':
      return ok([]);
  }
  return fehler(404, 'Das gibt es in der Handy-App nicht.');
}

// Speichern wie server/daten.go: bekannte Kennung → „bereits vorhanden“, Korrektur nur auf vorhandenen Eintrag derselben Art
function speichern(liste: Roh[]): Record<string, string> {
  const ergebnis: Record<string, string> = {};
  const bekannt = new Set(daten!.map((e) => e.id));
  for (const e of liste) {
    if (!e?.id) continue;
    if (bekannt.has(e.id)) { ergebnis[e.id] = 'bereits vorhanden'; continue; }
    if (!ERLAUBTE_ARTEN.has(e.art)) { ergebnis[e.id] = 'unbekannte Art'; continue; }
    if (e.ersetzt && !daten!.some((x) => x.id === e.ersetzt && x.art === e.art)) { ergebnis[e.id] = 'zu korrigierender Eintrag nicht gefunden'; continue; }
    daten!.push({ ...e, benutzer_id: BENUTZER.id, benutzer: BENUTZER.name });
    bekannt.add(e.id);
    ergebnis[e.id] = 'gespeichert';
  }
  return ergebnis;
}
