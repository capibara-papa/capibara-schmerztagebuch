// api.svelte.ts – Verbindung der App zum Server auf dem Pi (/api/…).
//
// • Jede Anfrage schickt die Gerätekennung mit (für das Protokoll „von welchem Gerät“).
// • Die Anmeldung steckt in einem Cookie, das nur der Browser kennt (kein Zugriff aus Skripten).
// • Antwortet der Server mit 401, ist man abgemeldet → die App zeigt wieder die Anmeldung.
// • Automatische Abmeldung: nach der vom Server vorgegebenen Zeit ohne Bedienung.

import { BASIS, ALLEIN } from './basis';

/** Eigenständige Handy-App: Anfragen beantwortet der „Server im Handy“ (allein/lokalerServer.ts) */
async function lokal(pfad: string, daten?: unknown) {
  const { anfrage } = await import('./allein/lokalerServer');
  return anfrage(pfad, daten);
}
import { uuid } from './uuid';

/** Zustand der Anmeldung (reaktiv für die ganze App) */
export const sitzung = $state({
  // 'lesefehler' = Handy-App: das Tagebuch auf dem Gerät lässt sich nicht lesen (Daten bleiben unangetastet)
  stand: 'laden' as 'laden' | 'anmelden' | 'angemeldet' | 'offline' | 'lesefehler',
  eingerichtet: true,               // false = es gibt noch kein Konto → „Konto anlegen“ zeigen
  benutzer: null as null | { id: string; name: string; rolle: 'betroffen' | 'betreuung'; person_id: string },
  vorname: '',
  minuten: 15,                      // automatische Abmeldung nach so vielen Minuten ohne Bedienung
  anmeldung: false,                 // Anmeldung mit Passwort eingeschaltet? (Standard: aus)
  hinweis: '',                      // z. B. „Du wurdest automatisch abgemeldet.“
});

/** Eindeutige Kennung dieses Geräts (einmal erzeugt, im Browser gemerkt) */
export function geraet(): string {
  try {
    let g = localStorage.getItem('stb-geraet');
    if (!g) {
      g = uuid();
      localStorage.setItem('stb-geraet', g);
    }
    // Kurzbeschreibung fürs Protokoll: Kennung + grobe Geräteart
    const art = /Android/i.test(navigator.userAgent) ? 'Android' : /iPhone|iPad/i.test(navigator.userAgent) ? 'iOS' : 'PC';
    return `${art}-${g.slice(0, 8)}`;
  } catch {
    return 'unbekannt';
  }
}

/** Anfrage an den Server; wirft einen Fehler mit verständlichem Text */
export async function api<T>(pfad: string, daten?: unknown): Promise<T> {
  if (ALLEIN) {
    const r = await lokal(pfad, daten);
    const inhalt = r.inhalt as { fehler?: string };
    if (r.status === 401 && pfad !== 'anmelden' && pfad !== 'ich' && pfad !== 'passwort' && pfad !== 'anmeldung') {
      sitzung.stand = 'anmelden'; sitzung.benutzer = null;
    }
    if (r.status >= 400) throw new Error(inhalt?.fehler ?? 'Unbekannter Fehler.');
    return r.inhalt as T;
  }
  let antwort: Response;
  try {
    antwort = await fetch(BASIS + '/api/' + pfad, {
      method: daten === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Geraet': geraet() },
      body: daten === undefined ? undefined : JSON.stringify(daten),
      credentials: BASIS ? 'include' : 'same-origin',
      cache: 'no-store',
    });
  } catch {
    throw new Error('Der Heimserver ist gerade nicht erreichbar.');
  }
  const inhalt = await antwort.json().catch(() => ({}));
  if (antwort.status === 401 && pfad !== 'anmelden' && pfad !== 'ich' && pfad !== 'passwort' && pfad !== 'anmeldung') {
    sitzung.stand = 'anmelden';
    sitzung.benutzer = null;
  }
  if (!antwort.ok) throw new Error(inhalt.fehler ?? 'Unbekannter Fehler.');
  return inhalt as T;
}

/** Beim Start: bin ich noch angemeldet? Gibt es schon ein Konto? */
export async function pruefeSitzung(): Promise<void> {
  if (ALLEIN) {
    let r: Awaited<ReturnType<typeof lokal>>;
    try {
      r = await lokal('ich');
    } catch {
      // Alle Datendateien beschädigt: nichts überschreiben, Hinweis + „Erneut versuchen“ zeigen
      sitzung.stand = 'lesefehler';
      return;
    }
    const d = r.inhalt as { benutzer: typeof sitzung.benutzer; vorname: string; abmelden_minuten: number; anmeldung: boolean };
    if (r.status === 200) {
      sitzung.benutzer = d.benutzer; sitzung.vorname = d.vorname; sitzung.minuten = d.abmelden_minuten;
      sitzung.anmeldung = d.anmeldung; sitzung.stand = 'angemeldet'; zuletztBedient = Date.now();
    } else {
      sitzung.eingerichtet = true; sitzung.stand = 'anmelden';
    }
    return;
  }
  try {
    const r = await fetch(BASIS + '/api/ich', { headers: { 'X-Geraet': geraet() }, credentials: BASIS ? 'include' : 'same-origin', cache: 'no-store' });
    const d = await r.json();
    if (r.ok) {
      sitzung.benutzer = d.benutzer;
      sitzung.vorname = d.vorname;
      sitzung.minuten = d.abmelden_minuten;
      sitzung.anmeldung = d.anmeldung === true;
      sitzung.stand = 'angemeldet';
      zuletztBedient = Date.now();
      merkSchreiben(true);
    } else {
      sitzung.eingerichtet = d.eingerichtet !== false;
      sitzung.stand = 'anmelden';
    }
  } catch {
    // Ohne Verbindung: Wer vor Kurzem angemeldet war (innerhalb der Abmeldezeit), darf offline
    // weiter eintragen – die Einträge warten auf dem Gerät und gehen später zum Pi.
    const m = merkLesen();
    // Ohne Passwort-Pflicht immer; mit Pflicht nur innerhalb der Abmeldezeit
    if (m && (m.anmeldung === false || Date.now() - m.zuletzt < m.minuten * 60_000)) {
      sitzung.benutzer = m.benutzer; sitzung.vorname = m.vorname; sitzung.minuten = m.minuten; sitzung.anmeldung = m.anmeldung !== false;
      sitzung.stand = 'angemeldet';
      zuletztBedient = Date.now();
    } else {
      sitzung.stand = 'offline';
    }
  }
}

export async function anmelden(name: string, passwort: string): Promise<void> {
  await api('anmelden', { name, passwort });
  sitzung.hinweis = '';
  await pruefeSitzung();
}

export async function kontoAnlegen(vorname: string, name: string, passwort: string): Promise<void> {
  await api('einrichten', { vorname, name, passwort });
  sitzung.hinweis = '';
  await pruefeSitzung();
}

export async function abmelden(hinweis = ''): Promise<void> {
  try { await api('abmelden', {}); } catch { /* auch ohne Verbindung lokal abmelden */ }
  try { localStorage.removeItem(MERK); } catch { /* egal */ }
  sitzung.benutzer = null;
  sitzung.stand = 'anmelden';
  sitzung.hinweis = hinweis;
}

// ---------- Automatische Abmeldung ohne Bedienung ----------
let zuletztBedient = Date.now();
/** Startet die Überwachung (einmal beim Start der App aufrufen) */
export function abmeldeUhrStarten(): void {
  const bedient = () => { zuletztBedient = Date.now(); merkSchreiben(); };
  for (const ereignis of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
    window.addEventListener(ereignis, bedient, { passive: true });
  }
  setInterval(() => {
    // Nur wenn die Anmeldung eingeschaltet ist
    if (sitzung.stand === 'angemeldet' && sitzung.anmeldung && Date.now() - zuletztBedient > sitzung.minuten * 60_000) {
      abmelden('Du wurdest nach ' + sitzung.minuten + ' Minuten ohne Bedienung automatisch abgemeldet.');
    }
  }, 20_000);
}

// ---------- Anmeldung für den Offline-Betrieb merken ----------
// Nur Name, Rolle und Kennung (KEIN Passwort, kein Sitzungsschlüssel). Gilt nur so lange wie die
// automatische Abmeldung: Wer länger nichts bedient hat, muss sich wieder mit Passwort anmelden.
const MERK = 'stb-angemeldet';
let zuletztGemerkt = 0;
function merkSchreiben(sofort = false): void {
  if (sitzung.stand !== 'angemeldet' || !sitzung.benutzer) return;
  if (!sofort && Date.now() - zuletztGemerkt < 30_000) return; // höchstens alle 30 Sekunden schreiben
  zuletztGemerkt = Date.now();
  try {
    localStorage.setItem(MERK, JSON.stringify({ benutzer: sitzung.benutzer, vorname: sitzung.vorname, minuten: sitzung.minuten, anmeldung: sitzung.anmeldung, zuletzt: Date.now() }));
  } catch { /* privat-Modus: dann eben kein Offline-Betrieb */ }
}
function merkLesen(): { benutzer: typeof sitzung.benutzer; vorname: string; minuten: number; anmeldung?: boolean; zuletzt: number } | null {
  try { return JSON.parse(localStorage.getItem(MERK) ?? 'null'); } catch { return null; }
}

