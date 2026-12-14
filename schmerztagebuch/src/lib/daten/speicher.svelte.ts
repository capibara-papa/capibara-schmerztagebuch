// speicher.svelte.ts – zentraler Datenspeicher der App (ersetzt die Beispieldaten).
//
// Ablauf:
//   • Nach der Anmeldung werden alle Einträge des Tagebuchs vom Pi geladen (laden()).
//   • Daraus werden die Listen für die Oberfläche gebaut: Befinden, Gewicht, Beschwerden,
//     Schmerzeinträge und der Stand von heute für die Tagesfigur.
//   • Neue Einträge (neu()) bekommen eine eindeutige Kennung, kommen sofort in die Anzeige und
//     in eine Warteschlange auf dem Gerät; von dort werden sie an den Pi geschickt (senden()).
//     Ohne Verbindung bleiben sie in der Warteschlange und werden später übertragen –
//     dank der Kennung nie doppelt (der Pi erkennt Wiederholungen).
//   • NICHTS wird verändert oder gelöscht: Eine Korrektur ist ein neuer Eintrag mit „ersetzt“,
//     ein Fehleintrag bekommt einen zusätzlichen Eintrag der Art „markierung“ (irrtümlich).
//     Angezeigt wird jeweils die aktuelle Fassung; die alten bleiben im Verlauf nachvollziehbar.
//   • Einstellungen und persönliche Angaben werden bei jeder Änderung als neue Fassung gespeichert.

import { api, sitzung } from '../api.svelte';
import { einstellungen } from '../einstellungen.svelte';
import { anamnese, gewichte } from '../anamnese.svelte';
import { entwurf, heute } from '../entwurf.svelte';
import { uuid } from '../uuid';
import { inPakete } from './pakete';
import { ABGELEHNT, istFest, parken, geparkte, finden, entfernen } from './nicht-uebertragbar';

// ---------- Datentypen der Oberfläche ----------
export interface Befindlichkeit {
  id: string;
  ereignis: string;      // Ereigniszeit (ISO)
  eingabe: string;       // tatsächliche Eingabezeit (ISO, nicht änderbar)
  art: 'tag' | 'jetzt';  // Tagesabfrage oder „gerade jetzt“
  geistig: number;       // 1–10 (1 = Sehr gut, 10 = Extrem schlecht)
  koerperlich: number;   // 1–10
  gewicht?: number;      // freiwillig, kg
}
export interface Beschwerde {
  id: string;
  bezeichnung: string;
  stelle: string;
  seite: 'links' | 'rechts' | 'beide' | 'mittig';
}
export interface SchmerzEintrag {
  id: string;
  beschwerde: string;    // Kennung der Beschwerde
  stelle: string;        // Hauptstelle, z. B. „Rechtes Knie“
  genauer: string[];     // freiwillig genauere Stellen, z. B. „Rechtes Knie: Kniescheibe“
  ereignis: string;
  eingabe: string;
  staerke: number;       // 1–10 (1 = Keine Schmerzen)
  arten?: string[];      // Schmerzarten (stechend, brennend …)
  text?: string;
  antwort?: string;      // Antwort auf die Nachfrage bei 1/10
  zeit?: Zeitangabe;     // Art der Zeitangabe (Nachtrag), siehe Stufe 5
  benutzer?: string;     // wer eingetragen hat
  korrigiert?: boolean;  // gibt es ältere Fassungen?
}
/** Medikament genommen (seit 18.11.2026) – Name so, wie eingegeben, z. B. „Ibuprofen 400“ */
export interface MedikamentEintrag { id: string; ereignis: string; name: string; pzn?: string; charge?: string; verfall?: string }
/** Eigene Medikamentenliste (22.11.2026): PZN → Name und Stärke, damit ein Scan den Namen sofort kennt */
export interface PznEintrag { id: string; pzn: string; name: string; staerke?: string }
/** Blutzucker / Blutdruck / Puls (22.11.2026, „Diabetes & Blutdruck“) – der Server löscht sie nach 365 Tagen */
export interface Vitalwert {
  id: string; ereignis: string; zucker?: number; sys?: number; dia?: number; puls?: number;
  insulin?: number; sorte?: string;   // Insulin: Einheiten (IE) und Sorte (seit 22.11.2026 abends)
  notfall?: string;                   // Notfall-Medikament: Name (eingenommen zur Ereigniszeit)
  gewicht?: number;                   // kg (seit 22.11.2026 auch auf der Seite „Werte“)
}
/** Möglicher Auslöser an einem Tag (Wetter, Schlaf, Stress …) – nur festgehalten, nie bewertet */
/**
 * Befund / Dokument (23.11.2026, Bereich „Befunde“): gescannte Seiten (Fotos, Prüfwert-Namen) mit Kategorie.
 * Kategorie ist eine feste Kennung (arztbrief, befund, …) oder ein eigener Name.
 * Für Medikamentenschachteln zusätzlich PZN, Charge und Verfall aus dem Packungscode.
 */
export interface Dokument {
  id: string; ereignis: string; eingabe: string;
  titel: string; kategorie: string; datum: string;   // datum = Datum des Dokuments (JJJJ-MM-TT)
  seiten: string[]; von?: string; notiz?: string;
  pzn?: string; charge?: string; verfall?: string; korrigiert: boolean;
}
export interface AusloeserEintrag { id: string; ereignis: string; merkmal: string }
/** Frage für den nächsten Arzttermin; „erledigt“ ist eine neue Fassung desselben Eintrags */
export interface ArztFrage { id: string; ereignis: string; text: string; erledigt: boolean; besprochen?: string }

/** Art der Zeitangabe (Nachträge mit unsicherer Zeit) */
export interface Zeitangabe {
  art: 'zeitpunkt' | 'zeitraum' | 'tageszeit' | 'ganzertag';
  bis?: string;                                          // nur Zeitraum
  tageszeit?: 'morgens' | 'mittags' | 'abends' | 'nachts'; // nur Tageszeit
}

/** Ein Eintrag so, wie er auf dem Pi gespeichert ist */
export interface Roh {
  id: string;
  art: string;
  ereignis?: string;
  eingabe: string;
  ersetzt?: string;
  inhalt: any;
  benutzer_id?: string;
  benutzer?: string;
  empfangen?: string;
}

// ---------- Reaktive Listen (dieselben Objekte bleiben erhalten, nur der Inhalt wechselt) ----------
export const befindlichkeiten: Befindlichkeit[] = $state([]);
export const beschwerden: Beschwerde[] = $state([]);
export const schmerzEintraege: SchmerzEintrag[] = $state([]);
export const medikamente: MedikamentEintrag[] = $state([]);
export const pznListe: PznEintrag[] = $state([]);
export const vitalwerte: Vitalwert[] = $state([]);
export const ausloeser: AusloeserEintrag[] = $state([]);
export const dokumente: Dokument[] = $state([]);
export const arztfragen: ArztFrage[] = $state([]);
/** Alle Rohdaten (für Verlauf mit Korrekturen, Protokoll, Export) */
export const alleEintraege: Roh[] = $state([]);

export const speicherStand = $state({
  geladen: false,   // Daten vom Heimserver da (oder ohne Verbindung: die vom Gerät)
  offen: 0,         // Einträge, die noch nicht beim Heimserver angekommen sind
  fehler: '',       // letzte Fehlermeldung beim Übertragen
  offline: false,   // Heimserver gerade nicht erreichbar
  nichtUebertragbar: 0, // dauerhaft abgelehnte Einträge (nicht-uebertragbar.ts)
});

// ---------- Warteschlange auf dem Gerät ----------
const WS = 'stb-warteschlange';
function alleWartenden(): Roh[] {
  try { return JSON.parse(localStorage.getItem(WS) ?? '[]'); } catch { return []; }
}
/** Wartende Einträge des angemeldeten Benutzers (Einträge anderer Konten auf diesem Gerät bleiben unberührt liegen) */
function warteschlange(): Roh[] {
  return alleWartenden().filter((e) => e.benutzer_id === sitzung.benutzer?.id);
}
function setzeWarteschlange(liste: Roh[]) {
  const fremde = alleWartenden().filter((e) => e.benutzer_id !== sitzung.benutzer?.id);
  try { localStorage.setItem(WS, JSON.stringify([...fremde, ...liste])); } catch { /* Speicher voll/privat: bleibt im Arbeitsspeicher */ }
  speicherStand.offen = liste.length;
}

/** Zeit jetzt als ISO-Text (sekundengenau, UTC) */
export const jetztIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

// ---------- Laden und Aufbauen ----------
let zuletztEinstellungen = '';
let zuletztAnamnese = '';

// ---------- Zwischenstand für den Offline-Betrieb ----------
// Der zuletzt vom Pi geladene Stand bleibt auf dem Gerät, damit die App auch ohne WLAN
// Verlauf und Tagesfigur zeigen kann. Beim Abmelden wird er vom Gerät gelöscht.
const STAND = 'stb-stand';
function standMerken(liste: Roh[]) {
  try { localStorage.setItem(STAND, JSON.stringify({ benutzer: sitzung.benutzer?.id, liste })); } catch { /* Speicher voll: egal */ }
}
function standLesen(): Roh[] {
  try { const s = JSON.parse(localStorage.getItem(STAND) ?? 'null'); return s?.benutzer === sitzung.benutzer?.id ? s.liste : []; } catch { return []; }
}

/** Alle Einträge vom Pi holen (nach der Anmeldung) */
export async function laden(): Promise<void> {
  let vomPi: Roh[] = [];
  try {
    vomPi = await api<Roh[]>('daten');
    speicherStand.offline = false;
    standMerken(vomPi);
  } catch {
    speicherStand.offline = true; // ohne Verbindung: mit den Daten auf dem Gerät weiterarbeiten
    vomPi = standLesen();
  }
  const bekannt = new Set(vomPi.map((e) => e.id));
  alleEintraege.splice(0, alleEintraege.length, ...vomPi, ...warteschlange().filter((w) => !bekannt.has(w.id)));
  uebernehmeEinstellungenUndAnamnese();
  aufbauen();
  speicherStand.geladen = true;
  speicherStand.offen = warteschlange().length;
  zaehleGeparkte();
  await senden();
}

/** Beim Abmelden: alles aus der Anzeige entfernen (der nächste Benutzer lädt seine eigenen Daten) */
export function leeren(): void {
  alleEintraege.splice(0);
  befindlichkeiten.splice(0);
  beschwerden.splice(0);
  schmerzEintraege.splice(0);
  gewichte.splice(0);
  medikamente.splice(0);
  ausloeser.splice(0);
  arztfragen.splice(0);
  pznListe.splice(0);
  vitalwerte.splice(0);
  dokumente.splice(0);
  speicherStand.geladen = false;
  try { localStorage.removeItem(STAND); } catch { /* egal */ }
}

// ---------- Neu anfangen (Zurücksetzen, Wunsch 20.11.2026) ----------
// „Neu anfangen“ ist – wie alles hier – nur ein zusätzlicher Eintrag (markierung mit neubeginn: true).
// Alle Einträge, die VOR diesem Zeitpunkt eingegeben wurden, werden ausgeblendet; gelöscht wird nichts.
// Aufheben = noch eine markierung mit aufheben: <Kennung des Neubeginns>. Person und Einstellungen bleiben immer.
const BLEIBT_BEIM_NEUBEGINN = new Set(['einstellungen', 'anamnese', 'markierung', 'pzn']); // pzn = Nachschlageliste, keine Einträge

/** Der zurzeit gültige Neubeginn (oder null) */
export function aktuellerNeubeginn(): Roh | null {
  const aufgehoben = new Set(alleEintraege.filter((e) => e.art === 'markierung' && e.inhalt?.aufheben).map((e) => e.inhalt.aufheben));
  return alleEintraege.filter((e) => e.art === 'markierung' && e.inhalt?.neubeginn && !aufgehoben.has(e.id))
    .sort((a, b) => a.eingabe.localeCompare(b.eingabe)).at(-1) ?? null;
}

/** Liegt dieser Eintrag vor dem gültigen Neubeginn (und wird deshalb ausgeblendet)? */
export function vorNeubeginn(e: Roh, seit = aktuellerNeubeginn()?.eingabe): boolean {
  return !!seit && !BLEIBT_BEIM_NEUBEGINN.has(e.art) && e.eingabe < seit;
}

/** Neu anfangen: alle bisherigen Einträge ausblenden (nichts wird gelöscht) */
export function neuAnfangen(): void {
  neu('markierung', { neubeginn: true, grund: 'Neu anfangen (Zurücksetzen in „Mein Bereich“)' });
}

/** Den letzten Neubeginn aufheben: die alten Einträge sind wieder da */
export function neubeginnAufheben(): void {
  const nb = aktuellerNeubeginn();
  if (nb) neu('markierung', { aufheben: nb.id, grund: 'Neu anfangen rückgängig gemacht' });
}

/** Aktuelle Fassungen: ohne ersetzte, ohne als irrtümlich markierte und ohne Einträge vor einem Neubeginn */
export function aktuelleFassungen(): Roh[] {
  const ersetzte = new Set(alleEintraege.filter((e) => e.ersetzt).map((e) => e.ersetzt!));
  const irrtuemlich = new Set(alleEintraege.filter((e) => e.art === 'markierung' && e.inhalt?.irrtuemlich).map((e) => e.inhalt.ziel));
  const seit = aktuellerNeubeginn()?.eingabe;
  return alleEintraege.filter((e) => e.art !== 'markierung' && !ersetzte.has(e.id) && !irrtuemlich.has(e.id) && !vorNeubeginn(e, seit));
}

/** Kennungen aller Einträge, die eine ältere Fassung ersetzen (für „korrigiert“-Hinweise) */
const korrekturen = () => new Set(alleEintraege.filter((e) => e.ersetzt).map((e) => e.id));

/** Sortierung nach Ereigniszeit (ältestes zuerst) */
const nachZeit = <T extends { ereignis: string }>(a: T, b: T) => a.ereignis.localeCompare(b.ereignis);

/** Baut aus den Rohdaten alle Listen für die Oberfläche */
function aufbauen(): void {
  const aktuell = aktuelleFassungen();
  const korr = korrekturen();

  const bef = aktuell.filter((e) => e.art === 'befinden').map((e): Befindlichkeit => ({
    id: e.id, ereignis: e.ereignis ?? e.eingabe, eingabe: e.eingabe, art: e.inhalt.art ?? 'jetzt',
    geistig: e.inhalt.geistig, koerperlich: e.inhalt.koerperlich, gewicht: e.inhalt.gewicht ?? undefined,
  })).sort(nachZeit);
  befindlichkeiten.splice(0, befindlichkeiten.length, ...bef);


  const besch = aktuell.filter((e) => e.art === 'beschwerde').map((e): Beschwerde => ({
    id: e.id, bezeichnung: e.inhalt.bezeichnung, stelle: e.inhalt.stelle, seite: e.inhalt.seite ?? 'mittig',
  }));
  beschwerden.splice(0, beschwerden.length, ...besch);

  const schm = aktuell.filter((e) => e.art === 'schmerz').map((e): SchmerzEintrag => ({
    // Bei Korrekturen bleibt die Beschwerde-Zuordnung über die Kennung der Beschwerde erhalten
    id: e.id, beschwerde: e.inhalt.beschwerde, stelle: e.inhalt.stelle, genauer: e.inhalt.genauer ?? [],
    ereignis: e.ereignis ?? e.eingabe, eingabe: e.eingabe, staerke: e.inhalt.staerke, arten: e.inhalt.arten ?? [],
    text: e.inhalt.notiz || undefined, antwort: e.inhalt.antwort || undefined, zeit: e.inhalt.zeit,
    benutzer: e.benutzer, korrigiert: korr.has(e.id),
  })).sort(nachZeit);
  schmerzEintraege.splice(0, schmerzEintraege.length, ...schm);

  // Medikamente, Auslöser und Arztfragen (seit 18.11.2026)
  const zeit = (e: Roh) => e.ereignis ?? e.eingabe;
  medikamente.splice(0, medikamente.length, ...aktuell.filter((e) => e.art === 'medikament')
    .map((e): MedikamentEintrag => ({ id: e.id, ereignis: zeit(e), name: String(e.inhalt.name ?? ''),
      pzn: e.inhalt.pzn, charge: e.inhalt.charge, verfall: e.inhalt.verfall })).sort(nachZeit));
  // Eigene PZN-Liste: je PZN gilt der neueste Eintrag
  const jePzn = new Map<string, PznEintrag>();
  for (const e of aktuell.filter((x) => x.art === 'pzn').sort((a, b) => a.eingabe.localeCompare(b.eingabe)))
    jePzn.set(String(e.inhalt.pzn), { id: e.id, pzn: String(e.inhalt.pzn), name: String(e.inhalt.name ?? ''), staerke: e.inhalt.staerke || undefined });
  pznListe.splice(0, pznListe.length, ...jePzn.values());
  const zahl = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
  vitalwerte.splice(0, vitalwerte.length, ...aktuell.filter((e) => e.art === 'vitalwert')
    .map((e): Vitalwert => ({ id: e.id, ereignis: zeit(e), zucker: zahl(e.inhalt.zucker), sys: zahl(e.inhalt.sys), dia: zahl(e.inhalt.dia), puls: zahl(e.inhalt.puls),
      insulin: zahl(e.inhalt.insulin), sorte: e.inhalt.sorte || undefined, notfall: e.inhalt.notfall || undefined, gewicht: zahl(e.inhalt.gewicht) }))
    .sort(nachZeit));
  ausloeser.splice(0, ausloeser.length, ...aktuell.filter((e) => e.art === 'ausloeser')
    .map((e): AusloeserEintrag => ({ id: e.id, ereignis: zeit(e), merkmal: String(e.inhalt.merkmal ?? '') })).sort(nachZeit));
  arztfragen.splice(0, arztfragen.length, ...aktuell.filter((e) => e.art === 'arztfrage')
    .map((e): ArztFrage => ({ id: e.id, ereignis: zeit(e), text: String(e.inhalt.text ?? ''), erledigt: e.inhalt.erledigt === true,
      besprochen: e.inhalt.besprochen })).sort(nachZeit));

  // Befunde/Dokumente (23.11.2026) – neuestes Dokumentdatum zuerst
  dokumente.splice(0, dokumente.length, ...aktuell.filter((e) => e.art === 'dokument')
    .map((e): Dokument => ({ id: e.id, ereignis: zeit(e), eingabe: e.eingabe, titel: String(e.inhalt.titel ?? ''),
      kategorie: String(e.inhalt.kategorie ?? 'sonstiges'), datum: String(e.inhalt.datum ?? zeit(e).slice(0, 10)),
      seiten: Array.isArray(e.inhalt.seiten) ? e.inhalt.seiten.filter((x: unknown) => typeof x === 'string') : [],
      von: e.inhalt.von || undefined, notiz: e.inhalt.notiz || undefined,
      pzn: e.inhalt.pzn || undefined, charge: e.inhalt.charge || undefined, verfall: e.inhalt.verfall || undefined,
      korrigiert: korr.has(e.id) }))
    .sort((a, b) => b.datum.localeCompare(a.datum) || b.eingabe.localeCompare(a.eingabe)));

  // Gewichte: aus dem Befinden (Doku) und von der Seite „Werte“, zeitlich sortiert
  gewichte.splice(0, gewichte.length, ...[
    ...bef.filter((b) => typeof b.gewicht === 'number').map((b) => ({ datum: b.ereignis, kg: b.gewicht! })),
    ...vitalwerte.filter((v) => v.gewicht !== undefined).map((v) => ({ datum: v.ereignis, kg: v.gewicht! })),
  ].sort((x, y) => x.datum.localeCompare(y.datum)));

  heuteAufbauen();
}

/** Stand von heute für die Tagesfigur: letzte Befindlichkeit und letzte Stärke je Stelle */
function heuteAufbauen(): void {
  const tag = new Date().toDateString();
  const istHeute = (iso: string) => new Date(iso).toDateString() === tag;
  const b = befindlichkeiten.filter((x) => istHeute(x.ereignis)).at(-1);
  heute.geistig = b?.geistig ?? null;
  heute.koerperlich = b?.koerperlich ?? null;
  const s: Record<string, number> = {};
  for (const e of schmerzEintraege.filter((x) => istHeute(x.ereignis))) {
    for (const n of e.genauer.length ? e.genauer : [e.stelle]) s[n] = e.staerke;
  }
  for (const k of Object.keys(heute.schmerzen)) delete heute.schmerzen[k];
  Object.assign(heute.schmerzen, s);
  // Tagesabfrage heute schon beantwortet? (nur im normalen Modus, nicht bei „gerade jetzt“)
  if (entwurf.art === 'tag') entwurf.tagErledigt = befindlichkeiten.some((x) => x.art === 'tag' && istHeute(x.ereignis));
}

/** Neueste gespeicherte Einstellungen (dieses Benutzers) und persönliche Angaben übernehmen */
function uebernehmeEinstellungenUndAnamnese(): void {
  const ich = sitzung.benutzer?.id;
  const aktuell = aktuelleFassungen();
  const einst = aktuell.filter((e) => e.art === 'einstellungen' && (!e.benutzer_id || e.benutzer_id === ich)).at(-1);
  if (einst) Object.assign(einstellungen, einst.inhalt);
  const anam = aktuell.filter((e) => e.art === 'anamnese').at(-1);
  if (anam) Object.assign(anamnese, anam.inhalt);
  // Merken, was schon gespeichert ist → keine unnötigen neuen Fassungen
  zuletztEinstellungen = JSON.stringify(einstellungen);
  zuletztAnamnese = JSON.stringify(anamnese);
  // Einmalig (18.11.2026): bestehende Konten auf die schnelle Antipp-Reihe umstellen.
  // Wird danach als neue Fassung gespeichert; zurückstellen geht jederzeit in „Mein Bereich → Bedienung“.
  // (Geprüft wird die gespeicherte Fassung – im Gerät steht der neue Standardwert schon auf „erledigt“.)
  if (einst && einstellungen.eingerichtet && !einst.inhalt?.reiheEingefuehrt) {
    einstellungen.eingabeart = 'reihe';
    einstellungen.reiheEingefuehrt = true;
  }
}

// ---------- Neue Einträge ----------
/**
 * Legt einen neuen Eintrag an (oder eine Korrektur mit „ersetzt“).
 * Er erscheint sofort in der Anzeige und wird an den Pi geschickt.
 */
export function neu(art: string, inhalt: object, optionen: { ereignis?: string; ersetzt?: string } = {}): Roh {
  const e: Roh = {
    id: uuid(), art, eingabe: jetztIso(),
    ereignis: optionen.ereignis, ersetzt: optionen.ersetzt,
    inhalt: JSON.parse(JSON.stringify(inhalt)), // reine Daten (keine reaktiven Objekte)
    benutzer_id: sitzung.benutzer?.id, benutzer: sitzung.benutzer?.name,
  };
  if (!e.ereignis) delete e.ereignis;
  if (!e.ersetzt) delete e.ersetzt;
  alleEintraege.push(e);
  setzeWarteschlange([...warteschlange(), e]);
  aufbauen();
  senden();
  return e;
}

/** Arztfrage als „besprochen“ abhaken (neue Fassung; die offene Frage bleibt im Verlauf erhalten) */
export function arztfrageAbhaken(f: ArztFrage, erledigt = true): void {
  neu('arztfrage', { text: f.text, erledigt, ...(erledigt ? { besprochen: jetztIso() } : {}) }, { ereignis: f.ereignis, ersetzt: f.id });
}

/** Eintrag als irrtümlich markieren (er bleibt erhalten, wird aber ausgegraut) */
export function alsIrrtuemlichMarkieren(id: string, grund: string): void {
  neu('markierung', { ziel: id, irrtuemlich: true, grund });
}

// ---------- Übertragen ----------
let sendetGerade = false;
let nochmal = false; // während des Sendens kam ein neuer Eintrag dazu
type Nutzdaten = Pick<Roh, 'id' | 'art' | 'ereignis' | 'eingabe' | 'ersetzt' | 'inhalt'>;
// ABGELEHNT (Antworttext bei HTTP 400, server/daten.go) steht jetzt in nicht-uebertragbar.ts

/**
 * Schickt alle wartenden Einträge an den Pi (bereits angekommene werden erkannt).
 * In Paketen (pakete.ts), weil der Server je Anfrage höchstens 500 Einträge / 2 MB annimmt –
 * sonst hinge der Abgleich nach langer Zeit ohne Verbindung für immer fest.
 */
export async function senden(): Promise<void> {
  if (sitzung.stand !== 'angemeldet') return;
  if (sendetGerade) { nochmal = true; return; } // läuft schon: danach sofort noch einmal senden
  if (!warteschlange().length) { speicherStand.offen = 0; return; }
  sendetGerade = true;
  const versucht = new Set<string>();       // in diesem Durchgang schon geschickt (auch abgelehnte)
  const abgelehnt: string[] = [];           // Gründe der abgelehnten Einträge
  try {
    for (;;) {
      if (sitzung.stand !== 'angemeldet') break;
      // Jedes Paket aus der frisch gelesenen Warteschlange (inzwischen Neues kommt mit)
      const rest = warteschlange().filter((e) => !versucht.has(e.id));
      if (!rest.length) break;
      // Nur die Felder, die der Pi annimmt
      const paket = inPakete(rest.map(({ id, art, ereignis, eingabe, ersetzt, inhalt }): Nutzdaten => ({ id, art, ereignis, eingabe, ersetzt, inhalt })))[0];
      await paketSenden(paket, versucht, abgelehnt);
    }
    speicherStand.fehler = abgelehnt.length ? `${abgelehnt.length} Eintrag/Einträge abgelehnt: ${abgelehnt[0]}` : '';
    speicherStand.offline = false;
  } catch (e) {
    speicherStand.offline = true; // später erneut versuchen
    speicherStand.fehler = (e as Error).message;
  } finally {
    sendetGerade = false;
    if (nochmal) { nochmal = false; void senden(); }
  }
}

/**
 * Schickt ein Paket; angenommene Einträge verlassen sofort die Warteschlange.
 * Lehnt der Server das ganze Paket ab (HTTP 400), wird es halbiert, bis einzelne Einträge übrig sind –
 * ein abgelehnter Einzeleintrag wird geparkt (nicht-uebertragbar.ts), die übrigen kommen trotzdem an.
 * Netzfehler werden weitergereicht (= Abbruch, später erneut versuchen).
 */
async function paketSenden(paket: Nutzdaten[], versucht: Set<string>, abgelehnt: string[]): Promise<void> {
  let r: { ergebnis: Record<string, string> };
  try {
    r = await api<{ ergebnis: Record<string, string> }>('daten', { eintraege: paket });
  } catch (e) {
    if ((e as Error).message !== ABGELEHNT || sitzung.stand !== 'angemeldet') throw e;
    if (paket.length > 1) {
      const mitte = Math.ceil(paket.length / 2);
      await paketSenden(paket.slice(0, mitte), versucht, abgelehnt);
      await paketSenden(paket.slice(mitte), versucht, abgelehnt);
      return;
    }
    versucht.add(paket[0].id);
    abgelehnt.push(ABGELEHNT);
    ablegen({ [paket[0].id]: ABGELEHNT });
    return;
  }
  for (const e of paket) versucht.add(e.id); // auch ohne Antwort zur Kennung: kein Endlos-Senden
  const angekommen = new Set(Object.entries(r.ergebnis).filter(([, s]) => s === 'gespeichert' || s === 'bereits vorhanden').map(([id]) => id));
  for (const [id, s] of Object.entries(r.ergebnis)) if (!angekommen.has(id)) abgelehnt.push(s);
  ablegen(Object.fromEntries(Object.entries(r.ergebnis).filter(([, s]) => istFest(s)))); // nur dauerhafte Gründe
  setzeWarteschlange(warteschlange().filter((e) => !angekommen.has(e.id)));
}

// ---------- Dauerhaft abgelehnte Einträge (nicht-uebertragbar.ts) ----------
const zaehleGeparkte = () => { speicherStand.nichtUebertragbar = geparkte(sitzung.benutzer?.id).length; };
/** Parken – und NUR sicher Geparktes aus der Warteschlange nehmen (Speicher voll → bleibt in der Warteschlange) */
function ablegen(gruende: Record<string, string>): void {
  const weg = parken(warteschlange().filter((e) => e.id in gruende).map((eintrag) => ({ eintrag, grund: gruende[eintrag.id] })));
  if (weg.size) setzeWarteschlange(warteschlange().filter((e) => !weg.has(e.id)));
  zaehleGeparkte();
}
/** „Erneut versuchen“: erst zurück in die Warteschlange, dann aus der Ablage nehmen */
export function erneutVersuchen(id: string): void {
  const g = finden(id);
  if (!g) return;
  setzeWarteschlange([...warteschlange().filter((e) => e.id !== id), g.eintrag]);
  if (warteschlange().some((e) => e.id === id)) entfernen(id);
  zaehleGeparkte();
  void senden();
}
/** „Löschen“ (nur nach Rückfrage in der Oberfläche): aus Ablage und Anzeige nehmen */
export function geparktLoeschen(id: string): void {
  const i = alleEintraege.findIndex((e) => e.id === id);
  if (entfernen(id) && i >= 0) { alleEintraege.splice(i, 1); aufbauen(); }
  zaehleGeparkte();
}

// Alle 30 Sekunden und beim Wiederkehren der Verbindung Wartendes erneut senden
if (typeof window !== 'undefined') {
  setInterval(() => { if (warteschlange().length) senden(); }, 30_000);
  window.addEventListener('online', () => senden());
}

// ---------- Einstellungen und persönliche Angaben automatisch sichern ----------
// Jede Änderung wird (kurz verzögert, damit nicht jeder Tastendruck ein Eintrag wird)
// als neue Fassung gespeichert. Die alte Fassung bleibt auf dem Pi erhalten.
const zeitgeber: Record<string, ReturnType<typeof setTimeout>> = {};
function spaeter(schluessel: string, aktion: () => void, ms = 1500) {
  clearTimeout(zeitgeber[schluessel]);
  zeitgeber[schluessel] = setTimeout(aktion, ms);
}
$effect.root(() => {
  $effect(() => {
    const j = JSON.stringify(einstellungen);
    if (!speicherStand.geladen || j === zuletztEinstellungen) return;
    spaeter('einstellungen', () => {
      const jetzt = JSON.stringify(einstellungen);
      if (jetzt === zuletztEinstellungen) return;
      zuletztEinstellungen = jetzt;
      neu('einstellungen', JSON.parse(jetzt));
    });
  });
  $effect(() => {
    const j = JSON.stringify(anamnese);
    if (!speicherStand.geladen || j === zuletztAnamnese) return;
    spaeter('anamnese', () => {
      const jetzt = JSON.stringify(anamnese);
      if (jetzt === zuletztAnamnese) return;
      zuletztAnamnese = jetzt;
      neu('anamnese', JSON.parse(jetzt));
    }, 3000);
  });
});
