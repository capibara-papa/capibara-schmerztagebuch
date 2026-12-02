// basis.ts – Läuft die Oberfläche im Browser (Heimserver) oder als eigenständige Handy-App?
//
// • Im Browser (Seite kommt vom Heimserver): alles wie bisher, Daten auf dem Heimserver („/api/…“).
// • In der Android-App (seit 22.11.2026 abends, Wunsch: ganz autark, ohne eigenen Heimserver):
//   Die App braucht KEINEN Heimserver. Alle Einträge, Fotos und Einstellungen liegen nur im Handy
//   (src/lib/allein/). Ins Internet geht nur, was ausdrücklich angefragt wird (Packungsnummer → Medikamentname,
//   Medikament → Kurzinfo aus der Wikipedia) – nie Gesundheitsdaten.
// • Zum Testen im Browser: mit VITE_ALLEIN=1 bauen (Daten dann im Browser-Speicher, nur erfundene Daten verwenden).

/** Läuft die Oberfläche in der Android-App (Capacitor)? */
export const IST_APP: boolean = typeof window !== 'undefined'
  && !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();

/** Eigenständig ohne Heimserver: immer in der App, im Browser nur im Testbau */
export const ALLEIN: boolean = IST_APP || import.meta.env.VITE_ALLEIN === '1';

/** Vorsilbe für Server-Adressen – leer: im Browser relativ zum Heimserver, in der App aus der App selbst */
export const BASIS = '';
