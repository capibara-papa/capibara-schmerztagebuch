// erinnerung.ts – tägliche Erinnerung als Benachrichtigung auf dem Handy (eigenständige App, 22.11.2026).
//
// Ersetzt die ntfy-Nachricht des Heimservers: Das Handy selbst meldet sich jeden Tag zur gewählten Uhrzeit.
// Der Text enthält KEINE Gesundheitsdaten. Android fragt beim ersten Einschalten, ob die App
// Benachrichtigungen zeigen darf.
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { termine, folgetag } from './erinnerung-termine';

const TAEGLICH = 1, PROBE = 2; // TAEGLICH: alte wiederholte Meldung, wird nur noch aufgehoben
const TITEL = 'Schmerztagebuch';
const TEXT = 'Magst du kurz eintragen, wie es dir heute geht?';

async function erlaubt(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  let r = await LocalNotifications.checkPermissions();
  if (r.display !== 'granted') r = await LocalNotifications.requestPermissions();
  return r.display === 'granted';
}

// Paket F5 (14.12.2026): statt einer täglich wiederholten Meldung 30 einzelne Termine (IDs 100–129).
// So kann der heutige Termin ausfallen, wenn schon eingetragen ist (wie beim Heimserver).
// ID 130 = Ersatz einen Tag nach dem letzten Termin, falls die App über 30 Tage nicht geöffnet wird.
// Hinweis: Das Plugin kann „täglich ab Datum X“ nicht (on = ohne Startdatum, every startet ab jetzt,
// at + every wiederholt auf Android NICHT) – deshalb ist ID 130 eine einmalige Meldung.
const ERSTE = 100, ANZAHL = 30, ERSATZ = ERSTE + ANZAHL;

// Aufrufe nacheinander abarbeiten, damit sich Aufheben und Planen zweier Aufrufe nicht mischen
let kette: Promise<unknown> = Promise.resolve();

/** Erinnerung an- bzw. abstellen. Gibt einen Fehlertext zurück oder null. */
export function erinnerungPlanen(aktiv: boolean, uhrzeit: string, heuteSchon = false): Promise<string | null> {
  const lauf = kette.then(() => planen(aktiv, uhrzeit, heuteSchon));
  kette = lauf.catch(() => null);
  return lauf;
}

async function planen(aktiv: boolean, uhrzeit: string, heuteSchon: boolean): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  // Alte tägliche Meldung (bis 13.12.2026) und alle Einzeltermine aufheben
  try { await LocalNotifications.cancel({ notifications: [{ id: TAEGLICH }] }); } catch { /* war keine geplant */ }
  try {
    await LocalNotifications.cancel({ notifications: Array.from({ length: ANZAHL + 1 }, (_, i) => ({ id: ERSTE + i })) });
  } catch { /* waren keine geplant */ }
  if (!aktiv) return null;
  if (!(await erlaubt())) return 'Bitte erlaube der App Benachrichtigungen (Android-Einstellungen → Apps → Schmerztagebuch → Benachrichtigungen).';
  const liste = termine(new Date(), uhrzeit, heuteSchon, ANZAHL);
  if (!liste.length) return 'Die Uhrzeit ist ungültig.';
  const meldung = (id: number, at: Date) => ({ id, title: TITEL, body: TEXT, schedule: { at, allowWhileIdle: true } });
  await LocalNotifications.schedule({ notifications: [
    ...liste.map((at, i) => meldung(ERSTE + i, at)),
    meldung(ERSATZ, folgetag(liste[liste.length - 1])),
  ] });
  return null;
}

/** Probe: in 5 Sekunden eine Benachrichtigung. Gibt einen Fehlertext zurück oder null. */
export async function erinnerungProbe(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return 'Die Probe geht nur in der Handy-App.';
  if (!(await erlaubt())) return 'Bitte erlaube der App Benachrichtigungen.';
  await LocalNotifications.schedule({ notifications: [{ id: PROBE, title: TITEL, body: TEXT + ' (Probe)', schedule: { at: new Date(Date.now() + 5000) } }] });
  return null;
}
