// netz.ts – die zwei Internet-Abfragen der eigenständigen App (übertragen aus server/pzn.go und server/medinfo.go).
//
// • Packungsnummer (PZN) → Medikamentname: medizinfuchs.de, sonst aponeo.de. Ins Netz geht NUR die PZN.
// • Medikament → Kurzinfo (Wofür / Nebenwirkungen / Wann nicht) aus der deutschen Wikipedia. Ins Netz geht NUR der Name.
// Nie Gesundheitsdaten, nie Namen oder Einträge. Ergebnisse werden im Handy gemerkt (PZN 90 Tage, Kurzinfo 30 Tage,
// „nicht gefunden“ 1 Tag), damit nicht jedes Mal neu gefragt wird.
// In der App gehen Abfragen über die Netzwerk-Schicht von Android (CapacitorHttp) – deshalb klappt auch das Lesen
// fremder Seiten, das ein normaler Browser verbieten würde.
import { jsonLesen, jsonSchreiben } from './ablage';

const TAG = 86_400_000;
type Cache<T> = Record<string, T & { abgerufen?: string }>;
let pznCache: Cache<PznAntwort> | null = null;
let medCache: Cache<MedInfo> | null = null;

function frisch(a: { abgerufen?: string; gefunden?: boolean } | undefined, tage: number): boolean {
  if (!a?.abgerufen) return false;
  return Date.now() - new Date(a.abgerufen).getTime() < (a.gefunden ? tage : 1) * TAG;
}

/** HTML-Zeichen wie &amp; in normalen Text umwandeln */
function entschluesseln(t: string): string {
  const el = document.createElement('textarea');
  el.innerHTML = t;
  return el.value;
}

async function seiteHolen(adresse: string): Promise<{ text: string; ziel: string }> {
  const steuerung = new AbortController();
  const uhr = setTimeout(() => steuerung.abort(), 10_000);
  try {
    const r = await fetch(adresse, { headers: { 'Accept-Language': 'de-DE,de;q=0.9' }, signal: steuerung.signal });
    if (!r.ok) throw new Error(String(r.status));
    return { text: (await r.text()).slice(0, 3 << 20), ziel: r.url || adresse };
  } finally { clearTimeout(uhr); }
}

// ---------- PZN ----------
export interface PznAntwort { pzn: string; gefunden: boolean; name?: string; staerke?: string; quelle?: string; suchseite: string; abgerufen?: string }

export function pznGueltig(p: string): boolean {
  if (!/^\d{8}$/.test(p)) return false;
  let summe = 0;
  for (let i = 0; i < 7; i++) summe += Number(p[i]) * (i + 1);
  const pz = summe % 11;
  return pz !== 10 && pz === Number(p[7]);
}

const staerkeAus = (name: string) =>
  (name.match(/\b(\d+(?:[.,]\d+)?)\s?(mg|µg|mcg|g|ml|i\.?e\.?|%)(?:\s?\/\s?(\d+(?:[.,]\d+)?)\s?(mg|ml|g))?\b/i)?.[0] ?? '').trim();

function sauber(t: string): string {
  t = entschluesseln(t).trim();
  for (const weg of [' günstig kaufen', ' bei APONEO kaufen', ' | APONEO']) if (t.endsWith(weg)) t = t.slice(0, -weg.length);
  return t.trim();
}

export async function pznSuchen(pzn: string): Promise<PznAntwort | { fehler: string }> {
  pzn = pzn.trim();
  if (!pznGueltig(pzn)) return { fehler: 'Das ist keine gültige PZN.' };
  pznCache ??= await jsonLesen<Cache<PznAntwort>>('pzn-cache.json', {});
  if (frisch(pznCache[pzn], 90)) return pznCache[pzn];

  const a: PznAntwort = { pzn, gefunden: false, suchseite: 'https://www.medizinfuchs.de/?params%5Bsearch%5D=' + pzn, abgerufen: new Date().toISOString() };
  let netzFehler = false;
  // 1) medizinfuchs: gefunden = Produktseite mit Titel „… günstig kaufen“
  try {
    const { text } = await seiteHolen(a.suchseite);
    const t = text.match(/<title>\s*([\s\S]*?)\s*<\/title>/i)?.[1];
    if (t) {
      const titel = entschluesseln(t);
      if (titel.endsWith(' günstig kaufen') && !titel.includes('Preisvergleich')) Object.assign(a, { gefunden: true, name: sauber(titel), quelle: a.suchseite });
    }
  } catch { netzFehler = true; }
  // 2) aponeo: gefunden = Produktseite „/<PZN>-…html“
  if (!a.gefunden) {
    try {
      const { text, ziel } = await seiteHolen('https://www.aponeo.de/suche?q=' + pzn);
      const ogUrl = text.match(/<meta[^>]+property="og:url"[^>]+content="([^"]*)"/i)?.[1] ?? '';
      const produkt = [ziel, ogUrl].find((u) => u.includes('/' + pzn + '-'));
      const og = text.match(/<meta[^>]+property="og:title"[^>]+content="([^"]*)"/i)?.[1];
      if (produkt && og) Object.assign(a, { gefunden: true, name: sauber(og), quelle: produkt });
    } catch { netzFehler = true; }
  }
  if (a.gefunden) a.staerke = staerkeAus(a.name!);
  if (a.gefunden || !netzFehler) { pznCache[pzn] = a; await jsonSchreiben('pzn-cache.json', pznCache); }
  return a;
}

// ---------- Kurzinfo aus der Wikipedia ----------
export interface MedInfo { gefunden: boolean; titel?: string; adresse?: string; wofuer?: string; nebenwirkungen?: string; wann_nicht?: string; abgerufen?: string; quelle?: string }

function suchbegriffe(name: string, wirkstoff: string): string[] {
  const liste: string[] = [];
  const dazu = (t: string) => {
    t = t.replace(/[^\p{L}\p{N} -]/gu, ' ').split(/\s+/).filter(Boolean).join(' ');
    if (t.length < 3 || t.length > 60 || liste.some((x) => x.toLowerCase() === t.toLowerCase())) return;
    liste.push(t);
  };
  const i = wirkstoff.indexOf('(');
  dazu(i > 0 ? wirkstoff.slice(0, i) : wirkstoff);
  const ohneMenge = name.replace(/[\s-]*\d+([.,]\d+)?\s*(mg|g|µg|ug|ml|ie|%)?\b.*$/i, '');
  dazu(ohneMenge);
  const w = ohneMenge.trim().split(/\s+/);
  if (w.length > 1) dazu(w[0]);
  return liste;
}

function klartext(h: string): string {
  return entschluesseln(h
    .replace(/<(style|table|figure|sup)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/p>|<br\s*\/?>|<\/li>|<\/dd>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, ''))
    .replace(/\[\d+\]|\[Anm\. \d+\]/g, '')
    .replace(/[ \t ]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function kuerzen(t: string, n: number): string {
  if ([...t].length <= n) return t;
  let s = [...t].slice(0, n).join('');
  const satz = Math.max(s.lastIndexOf('.'), s.lastIndexOf('!'), s.lastIndexOf('?'));
  if (satz > s.length / 3) return s.slice(0, satz + 1);
  const zeile = s.lastIndexOf('\n');
  if (zeile > s.length / 3) return s.slice(0, zeile).trim() + '\n…';
  const wort = s.lastIndexOf(' ');
  if (wort > 0) s = s.slice(0, wort);
  return s.trim() + ' …';
}

function zerlegen(artikel: string): { titel: string; html: string }[] {
  const liste: { titel: string; html: string }[] = [];
  const re = /<h([2-4])\b[^>]*>([\s\S]*?)<\/h[2-4]>/gi;
  let start = 0, titel = '', m: RegExpExecArray | null;
  while ((m = re.exec(artikel))) {
    liste.push({ titel, html: artikel.slice(start, m.index) });
    titel = klartext(m[2]);
    start = m.index + m[0].length;
  }
  liste.push({ titel, html: artikel.slice(start) });
  return liste;
}

function textVon(teile: { titel: string; html: string }[], ...stichwoerter: string[]): string {
  for (const w of stichwoerter) for (const a of teile) {
    if (a.titel && a.titel.toLowerCase().includes(w)) { const t = klartext(a.html); if (t) return kuerzen(t, 520); }
  }
  return '';
}

export async function medInfo(name: string, wirkstoff: string): Promise<MedInfo | { fehler: string }> {
  name = name.trim(); wirkstoff = wirkstoff.trim();
  if (!name || name.length > 100 || wirkstoff.length > 100) return { fehler: 'Ungültiger Name.' };
  const begriffe = suchbegriffe(name, wirkstoff);
  if (!begriffe.length) return { gefunden: false };
  const schluessel = begriffe.join('|').toLowerCase();
  medCache ??= await jsonLesen<Cache<MedInfo>>('medinfo-cache.json', {});
  if (frisch(medCache[schluessel], 30)) return medCache[schluessel];

  let netzFehler = false;
  for (const b of begriffe) {
    const p = new URLSearchParams({ action: 'parse', page: b, redirects: '1', prop: 'text', disabletoc: '1', disableeditsection: '1',
      format: 'json', formatversion: '2', origin: '*' });
    let d: { parse?: { title: string; text: string }; error?: unknown };
    try {
      const { text } = await seiteHolen('https://de.wikipedia.org/w/api.php?' + p);
      d = JSON.parse(text);
    } catch { netzFehler = true; continue; }
    if (d.error || !d.parse?.title) continue;
    const teile = zerlegen(d.parse.text);
    const neben = textVon(teile, 'nebenwirkung', 'unerwünschte');
    if (!neben) continue; // kein Arzneimittel-Artikel
    const titel = d.parse.title;
    const a: MedInfo = {
      gefunden: true, titel,
      adresse: 'https://de.wikipedia.org/wiki/' + encodeURIComponent(titel.replace(/ /g, '_')),
      abgerufen: new Date().toISOString(),
      quelle: 'Wikipedia – Die freie Enzyklopädie, Lizenz CC BY-SA 4.0',
      wofuer: textVon(teile, 'anwendungsgebiet', 'indikation', 'anwendung') || (teile[0] ? kuerzen(klartext(teile[0].html), 520) : ''),
      nebenwirkungen: neben,
      wann_nicht: textVon(teile, 'gegenanzeige', 'kontraindikation'),
    };
    medCache[schluessel] = a; await jsonSchreiben('medinfo-cache.json', medCache);
    return a;
  }
  if (netzFehler) return { fehler: 'Gerade keine Internetverbindung – die Kurzinfo kommt, sobald das Handy online ist.' };
  const nichts: MedInfo = { gefunden: false, abgerufen: new Date().toISOString() };
  medCache[schluessel] = nichts; await jsonSchreiben('medinfo-cache.json', medCache);
  return nichts;
}
