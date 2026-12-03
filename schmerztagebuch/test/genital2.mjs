// Genitalbereich je Figur + deutlicher Hinweis bei fehlender Stärke (iPad-Format, Touch)
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
const p = await (await b.newContext({ viewport: { width: 1152, height: 825 }, hasTouch: true })).newPage();
const js = []; p.on('pageerror', (e) => js.push(e.message));
await p.goto('http://127.0.0.1:5199/'); await p.locator('nav.nav').waitFor();
const doku = async () => { await p.locator('nav.nav button', { hasText: 'Doku' }).tap(); await p.waitForTimeout(300);
  const neu = p.getByRole('button', { name: /Neuer Schmerz/ }); if (await neu.count()) { await neu.tap(); await p.waitForTimeout(300); } };
const treffer = async (w) => { await p.fill('#kg-suche', w); await p.waitForTimeout(300); return p.locator('#kg-suche').locator('xpath=..').locator('li button').allInnerTexts(); };
// Figur Frau (Vorgeschichte)
await doku();
pruef((await treffer('penis')).length === 0, 'Frau: kein Treffer „Penis“');
pruef((await treffer('vulva')).some((t) => t.includes('Vulva')), 'Frau: „Vulva / Schamlippen“ wird gefunden');
// Figur auf Mann umstellen
await p.locator('nav.nav button', { hasText: 'Mein Bereich' }).tap(); await p.waitForTimeout(300);
await p.locator('summary', { hasText: 'Ich & Einstellungen' }).tap(); await p.waitForTimeout(200); await p.locator('summary', { hasText: 'Aussehen & Bedienung' }).tap(); await p.waitForTimeout(200);
await p.locator('button[role=radio]', { hasText: /^Mann$/ }).tap(); await p.waitForTimeout(300);
await doku();
const t = await treffer('penis');
pruef(t.some((x) => x.includes('Penis')), 'Mann: „Penis“ wird gefunden (' + t.join(', ') + ')');
pruef((await treffer('hoden')).filter((x) => x.includes('Hoden')).length >= 2, 'Mann: „Hoden rechts“ und „Hoden links“ werden gefunden');
await treffer('penis'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
pruef(await p.getByRole('button', { name: /: Penis$/ }).count() > 0, 'Mann: Penis ist an der Figur antippbar');
pruef(await p.getByRole('button', { name: /Genitalbereich$/ }).count() === 0, 'Mann: kein allgemeines „Genitalbereich“ mehr');
await p.getByRole('button', { name: /: Penis$/ }).first().tap(); await p.waitForTimeout(300);
await p.screenshot({ path: 'tage/penis-wahl.png' });
await p.locator('button', { hasText: /^Weiter \(/ }).tap(); await p.waitForTimeout(500);
pruef((await p.locator('.stellenkopf h1').innerText()).includes('Penis'), 'Ablauf: Stelle „Rumpf: Penis“');
// ohne Stärke weiter → deutlicher Hinweis
await p.locator('button', { hasText: /^Weiter →$/ }).last().tap(); await p.waitForTimeout(300);
pruef((await p.locator('.meldung').innerText()).includes('Zahl von 1 bis 10'), 'ohne Stärke: klarer Hinweis');
pruef(await p.locator('.regler.blinken').count() === 1, 'ohne Stärke: Zahlenreihe blinkt');
await p.screenshot({ path: 'tage/staerke-hinweis.png' });
await p.locator('.regler.kompakt .reihe button').nth(3).tap(); await p.waitForTimeout(200);
await p.locator('button', { hasText: /^Weiter →$/ }).last().tap(); await p.waitForTimeout(400);
pruef((await p.locator('h1').first().innerText()) === 'Zusammenfassung', 'mit Stärke geht es weiter zur Zusammenfassung');
pruef(js.length === 0, 'keine Skriptfehler ' + js.join('; '));
await b.close();
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
