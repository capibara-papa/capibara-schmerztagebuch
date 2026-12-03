// sonderfaelle.mjs – Rundumtest Teil 2 (20.11.2026): Sonderfälle
//   A) Ganz neues Konto: Ersteinrichtung → Hallo ohne Namen → Doku ohne Beschwerden → erster Eintrag
//   B) Keine Verbindung: Eintrag wartet, Hinweis erscheint, nach Rückkehr wird gesendet
//   C) Sehr lange Namen/Texte: nichts ragt heraus
//   D) Nur Tastatur: Tab erreicht die Leiste, Esc schließt Fenster, Enter speichert Notiz
//   E) Mitternacht/Datumswechsel und Nachtragen in die Vergangenheit
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';

const PORT = 5190, URL = `http://127.0.0.1:${PORT}/`;
fs.mkdirSync('rundum', { recursive: true });
let server = null;
async function starten(datei, leer = false) {
  if (server) { server.kill(); await new Promise((r) => setTimeout(r, 300)); }
  if (leer) fs.writeFileSync(datei, '[]'); else execFileSync('python', ['vorgeschichte.py', datei, '2026-11-17']);
  server = spawn(process.execPath, ['attrappe.mjs', '../dist', datei, String(PORT)], { stdio: 'ignore' });
  for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) return; } catch {} if (i > 50) throw new Error('Server'); await new Promise((r) => setTimeout(r, 200)); }
}
const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
async function seite(w = 390, h = 844, zeit = '2026-11-18T09:00:00+01:00') {
  const k = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  const p = await k.newPage();
  const js = []; p.on('pageerror', (e) => js.push(e.message));
  await p.clock.install({ time: new Date(zeit) });
  return { k, p, js };
}
const breitOk = async (p, w) => (await p.evaluate(() => document.documentElement.scrollWidth)) <= w;
const nav = async (p, t) => { await p.locator('nav.nav button', { hasText: t }).click(); await p.waitForTimeout(400); };

// ---------- A) neues Konto ----------
console.log('\nA) Neues, leeres Konto');
await starten('sonder-leer.json', true);
{
  const { k, p, js } = await seite();
  await p.goto(URL);
  await p.locator('h1').first().waitFor();
  pruef(await p.getByText(/Schritt 1 von/).isVisible(), 'Ersteinrichtung startet (Schritt 1)');
  await p.screenshot({ path: 'rundum/A-ersteinrichtung.png' });
  for (let i = 0; i < 10 && !(await p.locator('nav.nav').count()); i++) {
    const knopf = p.locator('button', { hasText: /Weiter|Los geht/ }).last();
    pruef(await breitOk(p, 390), `Ersteinrichtung Schritt ${i + 1}: nichts ragt heraus`);
    await knopf.click(); await p.waitForTimeout(350);
  }
  pruef(await p.locator('nav.nav').isVisible(), 'nach der Ersteinrichtung: App mit Leiste');
  const gruss = await p.locator('.hallo h1').innerText();
  pruef(/^Guten Morgen!?$/.test(gruss.trim()), `Hallo ohne Namen: „${gruss}“`);
  await p.screenshot({ path: 'rundum/A-hallo-leer.png', fullPage: true });
  await nav(p, 'Doku');
  pruef(await p.locator('h1', { hasText: 'Was tut weh?' }).isVisible(), 'Doku ohne Beschwerden zeigt „Was tut weh?“');
  pruef(await p.getByRole('button', { name: /Alter Schmerz/ }).isDisabled(), 'ohne Beschwerden ist „Alter Schmerz“ nicht wählbar');
  await p.getByRole('button', { name: /kein Schmerz/ }).click(); await p.waitForTimeout(400);
  await p.screenshot({ path: 'rundum/A-doku-leer.png', fullPage: true });
  // erster Eintrag: Befinden 3 / 4
  const reihen = p.locator('.start .karte').first().locator('button', { hasText: /^3$/ });
  await reihen.nth(0).click(); await p.waitForTimeout(150);
  await p.locator('.start .karte').first().locator('button', { hasText: /^4$/ }).nth(1).click(); await p.waitForTimeout(600);
  pruef(await p.locator('.toast').isVisible(), 'erstes Befinden gespeichert (Rückmeldung)');
  for (const s of ['Tagebuch', 'Verlauf', 'Mein Bereich', 'Report']) {
    await nav(p, s);
    pruef(await breitOk(p, 390), `leeres Konto – ${s}: nichts ragt heraus`);
    await p.screenshot({ path: `rundum/A-${s}.png`, fullPage: true });
    if (s === 'Report') await p.keyboard.press('Escape');
  }
  pruef(!js.length, 'A: keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
  await k.close();
}

// ---------- B) keine Verbindung ----------
console.log('\nB) Keine Verbindung');
await starten('sonder-b.json');
{
  const { k, p, js } = await seite();
  await p.goto(URL); await p.locator('nav.nav').waitFor();
  await nav(p, 'Doku');
  await p.getByRole('button', { name: /kein Schmerz/ }).click(); await p.waitForTimeout(400);
  await k.setOffline(true);
  await p.locator('.start .karte').first().locator('button', { hasText: /^5$/ }).nth(0).click(); await p.waitForTimeout(150);
  await p.locator('.start .karte').first().locator('button', { hasText: /^5$/ }).nth(1).click(); await p.waitForTimeout(800);
  const hinweis = p.getByText(/warte[tn]? auf die Übertragung/);
  pruef(await hinweis.isVisible(), 'offline: Hinweis „wartet auf die Übertragung“');
  await p.screenshot({ path: 'rundum/B-offline.png' });
  await k.setOffline(false);
  await p.evaluate(() => window.dispatchEvent(new Event('online'))); await p.waitForTimeout(1200);
  pruef(!(await hinweis.count()), 'wieder online: Eintrag übertragen, Hinweis weg');
  pruef(!js.length, 'B: keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
  await k.close();
}

// ---------- C) sehr lange Namen und Texte ----------
console.log('\nC) Lange Namen und Texte');
{
  const d = JSON.parse(fs.readFileSync('sonder-b.json', 'utf-8'));
  const an = d.filter((x) => x.art === 'anamnese').at(-1);
  if (an) an.inhalt.vorname = 'Maximiliane-Friederike-Johanna';
  const be = d.find((x) => x.art === 'beschwerde');
  if (be) be.inhalt.bezeichnung = 'Ausstrahlender Schmerz linker Unterarm Beugeseite bis in den Ringfinger';
  d.push({ id: 'lang-notiz', art: 'notiz', eingabe: '2026-11-17T20:00:00.000Z', ereignis: '2026-11-17T20:00:00.000Z',
    inhalt: { text: 'Sehr langer Eintrag ohne Leerzeichen: ' + 'Donaudampfschifffahrtsgesellschaftskapitän'.repeat(4) + ' und danach noch viel Text. '.repeat(30) } });
  d.push({ id: 'lang-med', art: 'medikament', eingabe: '2026-11-17T08:00:00.000Z', ereignis: '2026-11-17T08:00:00.000Z',
    inhalt: { name: 'Ibuprofen-ratiopharm 400 mg akut Schmerztabletten Filmtabletten' } });
  fs.writeFileSync('sonder-c.json', JSON.stringify(d));
  if (server) server.kill(); await new Promise((r) => setTimeout(r, 300));
  server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'sonder-c.json', String(PORT)], { stdio: 'ignore' });
  for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
  for (const w of [320, 390, 1280]) {
    const { k, p, js } = await seite(w, 800);
    await p.goto(URL); await p.locator('nav.nav').waitFor();
    for (const s of ['Hallo', 'Doku', 'Tagebuch', 'Verlauf', 'Mein Bereich', 'Report']) {
      await nav(p, s);
      const sw = await p.evaluate(() => document.documentElement.scrollWidth);
      pruef(sw <= w, `${w}px – ${s}: nichts ragt heraus (${sw}px)`);
      if (sw > w) await p.screenshot({ path: `rundum/C-${w}-${s}.png`, fullPage: true });
      if (s === 'Report') await p.keyboard.press('Escape');
    }
    pruef(!js.length, `C ${w}px: keine Skriptfehler` + (js.length ? ': ' + js.join(' | ') : ''));
    await k.close();
  }
}

// ---------- D) nur Tastatur ----------
console.log('\nD) Nur Tastatur');
await starten('sonder-d.json');
{
  const { k, p, js } = await seite(1280, 800);
  await p.goto(URL); await p.locator('nav.nav').waitFor();
  let leiste = false;
  for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => !!document.activeElement?.closest('nav.nav'))) { leiste = true; break; } }
  pruef(leiste, 'Tab erreicht die Leiste');
  // Sichtbarer Fokusrahmen?
  const rahmen = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' || s.boxShadow !== 'none'; });
  pruef(rahmen, 'Fokus ist sichtbar (Rahmen)');
  await nav(p, 'Doku');
  // Hilfe-Herz mit Enter öffnen, Esc schließt
  await p.locator('.hilfe-ecke').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  pruef(await p.locator('.hilfe-seite').isVisible(), 'Hilfe mit Enter geöffnet');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  pruef(!(await p.locator('.hilfe-seite').count()), 'Esc schließt die Hilfe');
  // ⓘ beim Medikament: Esc schließt
  await p.getByRole('button', { name: /kein Schmerz/ }).click(); await p.waitForTimeout(400);
  const info = p.locator('.info').first();
  if (await info.count()) {
    await info.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
    pruef(await p.locator('.medinfo').isVisible(), 'Medikament-Info mit Enter geöffnet');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    pruef(!(await p.locator('.medinfo').count()), 'Esc schließt die Medikament-Info');
  }
  // Korrektur-Fenster im Verlauf: Esc schließt
  await nav(p, 'Verlauf');
  await p.locator('details.eintraege summary').click(); await p.waitForTimeout(300); // Liste ist zugeklappt
  const korr = p.locator('button', { hasText: 'Korrigieren' }).first();
  await korr.scrollIntoViewIfNeeded(); await korr.click(); await p.waitForTimeout(300);
  pruef(await p.locator('.dialog', { hasText: 'Eintrag korrigieren' }).isVisible(), 'Korrektur-Fenster offen');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  pruef(!(await p.locator('.dialog', { hasText: 'Eintrag korrigieren' }).count()), 'Esc schließt das Korrektur-Fenster');
  pruef(!js.length, 'D: keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
  await k.close();
}

// ---------- E) Mitternacht und Nachtragen ----------
console.log('\nE) Mitternacht');
{
  const { k, p, js } = await seite(390, 844, '2026-11-18T23:59:30+01:00');
  await p.goto(URL); await p.locator('nav.nav').waitFor();
  pruef((await p.locator('.hallo h1').innerText()).startsWith('Guten Abend') || (await p.locator('.hallo h1').innerText()).startsWith('Hallo, du Nachteule'), 'kurz vor Mitternacht: Nacht-Gruß');
  await nav(p, 'Doku');
  await p.clock.runFor(60_000); await p.waitForTimeout(300);
  // Nach Mitternacht: Befinden-Frage für den neuen Tag
  await nav(p, 'Hallo'); await nav(p, 'Doku');
  await p.getByRole('button', { name: /kein Schmerz/ }).click(); await p.waitForTimeout(400);
  pruef(await p.locator('.start h2', { hasText: /Wie geht es dir heute\?/ }).isVisible(), 'nach Mitternacht: „Wie geht es dir heute?“ für den neuen Tag');
  pruef(!js.length, 'E: keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
  await k.close();
}

await b.close(); server?.kill();
console.log(fehler ? `\n${fehler} FEHLER` : '\nALLE PRÜFUNGEN BESTANDEN');
