// erinnerung.ts – tägliche Erinnerung als Benachrichtigung auf dem Handy (eigenständige App, 22.11.2026).
//
// Ersetzt die ntfy-Nachricht des Heimservers: Das Handy selbst meldet sich jeden Tag zur gewählten Uhrzeit.
// Der Text enthält KEINE Gesundheitsdaten. Android fragt beim ersten Einschalten, ob die App
// Benachrichtigungen zeigen darf.
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const TAEGLICH = 1, PROBE = 2;
const TITEL = 'Schmerztagebuch';
const TEXT = 'Magst du kurz eintragen, wie es dir heute geht?';

async function erlaubt(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  let r = await LocalNotifications.checkPermissions();
  if (r.display !== 'granted') r = await LocalNotifications.requestPermissions();
  return r.display === 'granted';
}

/** Erinnerung an- bzw. abstellen. Gibt einen Fehlertext zurück oder null. */
export async function erinnerungPlanen(aktiv: boolean, uhrzeit: string): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try { await LocalNotifications.cancel({ notifications: [{ id: TAEGLICH }] }); } catch { /* war keine geplant */ }
  if (!aktiv) return null;
  if (!(await erlaubt())) return 'Bitte erlaube der App Benachrichtigungen (Android-Einstellungen → Apps → Schmerztagebuch → Benachrichtigungen).';
  const [hour, minute] = uhrzeit.split(':').map(Number);
  await LocalNotifications.schedule({ notifications: [{
    id: TAEGLICH, title: TITEL, body: TEXT,
    schedule: { on: { hour, minute }, allowWhileIdle: true },
  }] });
  return null;
}

/** Probe: in 5 Sekunden eine Benachrichtigung. Gibt einen Fehlertext zurück oder null. */
export async function erinnerungProbe(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return 'Die Probe geht nur in der Handy-App.';
  if (!(await erlaubt())) return 'Bitte erlaube der App Benachrichtigungen.';
  await LocalNotifications.schedule({ notifications: [{ id: PROBE, title: TITEL, body: TEXT + ' (Probe)', schedule: { at: new Date(Date.now() + 5000) } }] });
  return null;
}
