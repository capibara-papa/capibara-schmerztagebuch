// rundum.mjs – „Godmodus“-Rundumtest (Wunsch 20.11.2026): jede Seite × viele Bildschirmgrößen × Darstellungen.
// Prüft je Ansicht automatisch:
//   • Skriptfehler • seitliches Herausragen • Text, der NICHT mittig steht (Wunsch: alles mittig)
//   • Knöpfe, die über den Bildschirm hinausragen • zu kleine Tippflächen (< 36 px) • sich überlappende Knöpfe
// Danach „Antipp-Runde“: auf jeder Seite jeden Knopf einzeln antippen und erneut prüfen.
// Ergebnis: Liste der Funde (gruppiert) + Bilder in rundum/.
// Aufruf: node rundum.mjs [schnell]   (schnell = weniger Größen, ohne Antipp-Runde)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';

const SCHNELL = process.argv.includes('schnell');
const PORT = 5191, URL = `http://127.0.0.1:${PORT}/`;
fs.mkdirSync('rundum', { recursive: true });
const funde = new Map(); // Text → Anzahl / Beispiele
const fund = (art, wo, was) => {
  const k = `${art} | ${was}`;
  const f = funde.get(k) ?? { art, was, wo: new Set(), n: 0 };
  f.n++; if (f.wo.size < 6) f.wo.add(wo); funde.set(k, f);
};

let server = null;
async function serverStarten(datei, einst = {}) {
  if (server) { server.kill(); await new Promise((r) => setTimeout(r, 300)); }
  execFileSync('python', ['vorgeschichte.py', datei, '2026-11-17']);
  const d = JSON.parse(fs.readFileSync(datei, 'utf-8'));
  const e = d.filter((x) => x.art === 'einstellungen').at(-1);
  if (e) Object.assign(e.inhalt, { eingabeart: 'reihe', reiheEingefuehrt: true }, einst);
  fs.writeFileSync(datei, JSON.stringify(d));
  server = spawn(process.execPath, ['attrappe.mjs', '../dist', datei, String(PORT)], { stdio: 'ignore' });
  for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) return; } catch {} if (i > 50) throw new Error('Server'); await new Promise((r) => setTimeout(r, 200)); }
}

/** Prüft die aktuelle Ansicht und meldet Funde */
async function pruefen(p, wo, breite) {
  const r = await p.evaluate(() => {
    const aus = { breit: document.documentElement.scrollWidth, links: [], raus: [], klein: [], ueber: [] };
    const sichtbar = (el) => { const b = el.getBoundingClientRect();
      return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true }) && b.width > 0 && b.height > 0
        && !el.closest('details:not([open]) > :not(summary)'); };
    // Liegt das Element in einem eigenen Scrollbereich (z. B. Scrollrad)? Dann darf es seitlich „draußen“ sein.
    const imScrollbereich = (el) => { for (let x = el.parentElement; x && x !== document.body; x = x.parentElement) {
      const o = getComputedStyle(x).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return true; } return false; };
    const name = (el) => {
      const t = (el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      const k = [...el.classList].filter((c) => !c.startsWith('svelte-')).slice(0, 2).join('.');
      return `${el.tagName.toLowerCase()}${k ? '.' + k : ''}${t ? ` „${t}“` : ''}`;
    };
    const imNav = (el) => !!el.closest('nav.nav');
    // 1) Text, der nicht mittig steht (nur Elemente mit eigenem sichtbarem Text, mehrzeilige Schreibfelder ausgenommen)
    for (const el of document.querySelectorAll('body *')) {
      if (['SCRIPT', 'STYLE', 'TEXTAREA', 'svg', 'SVG'].includes(el.tagName) || el.closest('svg')) continue;
      const eigen = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!eigen || !sichtbar(el)) continue;
      const ta = getComputedStyle(el).textAlign;
      if (!['center', '-webkit-center'].includes(ta)) aus.links.push(name(el) + ` [${ta}]`);
    }
    // 2) Knöpfe / Eingaben: ragen heraus? zu klein? überlappen?
    const knoepfe = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, summary, [role=button], label:has(> input[type=checkbox])')]
      .filter((el) => sichtbar(el) && !el.closest('[inert]'));
    const W = innerWidth;
    for (const el of knoepfe) {
      const b = el.getBoundingClientRect();
      if ((b.left < -1 || b.right > W + 1) && !imScrollbereich(el)) aus.raus.push(name(el) + ` (${Math.round(b.left)}–${Math.round(b.right)})`);
      if (!imNav(el) && !(el instanceof SVGElement) && (b.width < 36 || b.height < 36) && !['checkbox', 'radio', 'range'].includes(el.type)) aus.klein.push(name(el) + ` ${Math.round(b.width)}×${Math.round(b.height)}`);
    }
    const kb = knoepfe.filter((el) => el.tagName === 'BUTTON' && !imNav(el)).map((el) => [el, el.getBoundingClientRect()]);
    for (let i = 0; i < kb.length; i++) for (let j = i + 1; j < kb.length; j++) {
      const [a, ra] = kb[i], [c, rc] = kb[j];
      if (a.contains(c) || c.contains(a)) continue;
      const x = Math.min(ra.right, rc.right) - Math.max(ra.left, rc.left), y = Math.min(ra.bottom, rc.bottom) - Math.max(ra.top, rc.top);
      // Absichtlich übereinander: ✕ auf der Kachel, ⓘ in der Medikament-Pille
      if (x > 4 && y > 4 && !(a.closest('.kachel-huelle') && a.closest('.kachel-huelle') === c.closest('.kachel-huelle'))
          && !(a.closest('.medgruppe') && a.closest('.medgruppe') === c.closest('.medgruppe')))
        aus.ueber.push(`${name(a)} ↔ ${name(c)}`);
    }
    return aus;
  });
  if (r.breit > breite + 1) fund('ragt seitlich heraus', wo, `Seite ${r.breit}px breit`);
  for (const x of new Set(r.links)) fund('Text nicht mittig', wo, x);
  for (const x of new Set(r.raus)) fund('Knopf ragt aus dem Bild', wo, x);
  for (const x of new Set(r.klein)) fund('Tippfläche zu klein', wo, x);
  for (const x of new Set(r.ueber)) fund('Knöpfe überlappen', wo, x);
}

const GROESSEN = SCHNELL
  ? [['Handy', 390, 844, true], ['Computer', 1440, 900, false]]
  : [['Handy-klein', 320, 640, true], ['Handy', 390, 844, true], ['Handy-quer', 844, 390, true], ['iPad-hoch', 820, 1180, true],
     ['iPad-quer', 1180, 820, true], ['Laptop', 1280, 720, false], ['Gross', 1920, 1080, false]];
const DARSTELLUNGEN = SCHNELL ? [['hell', {}]] : [
  ['hell', {}], ['dunkel', { modus: 'dunkel' }], ['gross', { schrift: 'gross' }], ['sehrgross', { schrift: 'sehrgross' }],
  ['kontrast', { kontrast: true }], ['mann', { figur: 'mann' }]];
const SEITEN = ['Hallo', 'Doku', 'Werte', 'Tagebuch', 'Verlauf', 'Mein Bereich', 'Report'];

const b = await chromium.launch({ channel: 'msedge' });
const js = [];
let ansichten = 0;

for (const [dname, einst] of DARSTELLUNGEN) {
  await serverStarten('rundum.json', einst);
  for (const [gname, w, h, touch] of GROESSEN) {
    const k = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
    const p = await k.newPage();
    p.on('pageerror', (e) => js.push(`${dname}/${gname}: ${e.message}`));
    await p.clock.install({ time: new Date('2026-11-18T09:00:00+01:00') });
    await p.goto(URL); await p.locator('nav.nav').waitFor();
    for (const s of SEITEN) {
      await p.locator('nav.nav button', { hasText: s }).click(); await p.waitForTimeout(350);
      if (s === 'Mein Bereich') {
        // jedes Thema einzeln öffnen und prüfen
        const themen = await p.locator('summary').allInnerTexts();
        for (const t of themen) {
          await p.locator('summary', { hasText: t.trim() }).first().click(); await p.waitForTimeout(250);
          await pruefen(p, `${dname}/${gname}/Mein Bereich/${t.trim()}`, w); ansichten++;
        }
      } else { await pruefen(p, `${dname}/${gname}/${s}`, w); ansichten++; }
      if (dname === 'hell' || gname === 'Handy') await p.screenshot({ path: `rundum/${dname}-${gname}-${s}.png`, fullPage: true });
      if (s === 'Report') { await p.keyboard.press('Escape'); await p.waitForTimeout(250); }
    }
    await k.close();
  }
}
console.log(`Ansichten geprüft: ${ansichten}`);

// ---------- Antipp-Runde: jeden Knopf einzeln ----------
let getippt = 0;
if (!SCHNELL) {
  const VERBOTEN = /Drucken|PDF|Per Mail|CSV|Abmelden|Probe senden|Foto|Kamera/i;
  for (const [gname, w, h, touch] of [['Handy', 390, 844, true], ['Computer', 1440, 900, false]]) {
    for (const s of SEITEN) {
      await serverStarten('rundum.json');
      const k = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
      const p = await k.newPage();
      p.on('pageerror', (e) => js.push(`Antippen ${gname}/${s}: ${e.message}`));
      p.on('dialog', (d) => d.dismiss());
      await p.clock.install({ time: new Date('2026-11-18T09:00:00+01:00') });
      const hin = async () => {
        await p.goto(URL); await p.locator('nav.nav').waitFor();
        await p.locator('nav.nav button', { hasText: s }).click(); await p.waitForTimeout(300);
      };
      await hin();
      const anzahl = await p.locator('main button:visible, .seite button:visible').count();
      for (let i = 0; i < Math.min(anzahl, 80); i++) {
        try {
          const kn = p.locator('main button:visible, .seite button:visible').nth(i);
          if (!(await kn.count())) break;
          const t = ((await kn.getAttribute('aria-label')) || (await kn.innerText())).trim().replace(/\s+/g, ' ').slice(0, 40);
          if (VERBOTEN.test(t)) continue;
          await kn.click({ timeout: 2000 }); await p.waitForTimeout(250); getippt++;
          await pruefen(p, `Antippen ${gname}/${s} → „${t}“`, w);
          // zurück in einen sauberen Zustand
          await p.keyboard.press('Escape').catch(() => {});
          if (!(await p.locator('nav.nav').count())) await hin();
          else { await p.locator('nav.nav button', { hasText: s }).click(); await p.waitForTimeout(200); }
        } catch (e) { fund('Knopf nicht antippbar', `${gname}/${s}`, `Nr. ${i}: ${String(e.message).split('\n')[0].slice(0, 90)}`); await hin().catch(() => {}); }
      }
      await k.close();
    }
  }
}
await b.close(); server?.kill();

// ---------- Bericht ----------
const zeilen = [`Ansichten: ${ansichten}, Knöpfe angetippt: ${getippt}`, ''];
if (js.length) { zeilen.push(`SKRIPTFEHLER (${js.length}):`); for (const x of [...new Set(js)].slice(0, 30)) zeilen.push('  ' + x); zeilen.push(''); }
const nachArt = {};
for (const f of funde.values()) (nachArt[f.art] ??= []).push(f);
for (const [art, liste] of Object.entries(nachArt)) {
  zeilen.push(`${art} (${liste.length} verschiedene):`);
  for (const f of liste.sort((a, b) => b.n - a.n).slice(0, 60)) zeilen.push(`  ${f.n}× ${f.was}   ← z. B. ${[...f.wo][0]}`);
  zeilen.push('');
}
fs.writeFileSync('rundum/bericht.txt', zeilen.join('\n'));
console.log(zeilen.join('\n'));
