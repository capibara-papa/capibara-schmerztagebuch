// bereich.mjs – mehrere Stellen gewählt (Wunsch 22.11.2026): „Ganzer Bereich gleich“ = einmal eintragen für alle;
// „Jede Stelle anders“ = nacheinander. Dazu: „Was ist was?“ bei vielen Stellen zugeklappt; Zusatz in eigener Zeile.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
const PORT = 5178, URL = `http://127.0.0.1:${PORT}/`;
execFileSync('python', ['vorgeschichte.py', 'bereich.json', '2026-11-17']);
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'bereich.json', String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
fs.mkdirSync('rundum', { recursive: true });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
const b = await chromium.launch({ channel: 'msedge' });
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'de-DE' })).newPage();
const js = []; p.on('pageerror', (e) => js.push(e.message));
await p.goto(URL); await p.locator('nav.nav').waitFor();
async function dreiStellen() {
  await p.locator('nav.nav button', { hasText: 'Doku' }).click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: /Neuer Schmerz/ }).click(); await p.waitForTimeout(400);
  for (const w of ['Oberbauch rechts', 'Oberbauch links', 'Nabelregion']) {
    await p.fill('#kg-suche', w); await p.waitForTimeout(250);
    await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    const z = p.locator(`path[role=button][aria-label^="Rumpf: ${w}"]`).first();
    if (!(await z.getAttribute('aria-pressed') === 'true')) await z.click();
    await p.waitForTimeout(200);
  }
}
await dreiStellen();
// Liste „Was ist was?“ im Rumpf: viele Stellen → zugeklappt
const liste = p.locator('details.wasistwas').first();
pruef(await liste.count() > 0 && !(await liste.getAttribute('open')), '„Was ist was?“ bei großem Bereich zugeklappt');
await p.screenshot({ path: 'rundum/bereich-wahl.png' });
await p.locator('button', { hasText: /^Weiter \(3 Stellen\)/ }).click(); await p.waitForTimeout(400);
pruef(await p.locator('[role=dialog]', { hasText: 'Schmerzt der ganze Bereich gleich' }).isVisible(), 'Frage: „ganzer Bereich gleich – oder jede Stelle anders?“');
await p.locator('[role=dialog]').screenshot({ path: 'rundum/bereich-frage.png' });
await p.getByRole('button', { name: /Ganzer Bereich gleich/ }).click(); await p.waitForTimeout(400);
pruef(await p.locator('.stellenkopf h1', { hasText: 'Ganzer Bereich' }).isVisible(), 'ein gemeinsamer Schritt „Ganzer Bereich“');
// Zusatz in eigener Zeile
const kopf = await p.locator('.zusatz', { hasText: 'freiwillig, mehrere möglich' }).first().boundingBox();
const frage = await p.locator('strong', { hasText: 'Wie fühlt sich der Schmerz an?' }).boundingBox();
pruef(kopf && frage && kopf.y >= frage.y + frage.height - 2, '„freiwillig, mehrere möglich“ steht in eigener Zeile unter der Frage');
await p.locator('.regler.kompakt .reihe button').nth(4).click(); await p.waitForTimeout(150);
await p.getByRole('button', { name: 'Weiter →' }).last().click(); await p.waitForTimeout(400);
const zeilen = await p.locator('.ende li, .zusammenfassung li, ul li.karte').allInnerTexts().catch(() => []);
// Beeinträchtigungen passend zur Stelle (Bauch): Magen und Darm oben, „Sehen“ nur unter „Weitere“
const begl = p.locator('.begleitung');
pruef(await begl.locator('.gruppentitel', { hasText: 'Magen und Darm' }).first().isVisible(), 'Bauch: „Magen und Darm“ steht oben');
pruef(await begl.locator('.gruppe', { hasText: 'Schwindel' }).first().isVisible(), 'Bauch: Schwindel wird angeboten (Kreislauf)');
pruef(!(await begl.locator('.gruppentitel', { hasText: /^Sehen$/ }).first().isVisible()) && await begl.locator('details.weitere summary', { hasText: 'Sehen' }).isVisible(),
  'Bauch: „Sehen“ nur unter „Weitere Beeinträchtigungen“ (zugeklappt)');
await begl.screenshot({ path: 'rundum/begleitung-bauch.png' });
await p.getByRole('button', { name: 'Speichern' }).click(); await p.waitForTimeout(600);
pruef((await p.locator('.meldung').innerText()).includes('3 Einträge gespeichert'), 'gespeichert: 3 Einträge mit derselben Stärke');
await p.waitForTimeout(800);
const d = JSON.parse(fs.readFileSync('bereich.json', 'utf-8')).filter((e) => e.art === 'schmerz' && e.inhalt.staerke === 5 && /bauch|Nabel/i.test(e.inhalt.stelle));
pruef(d.length === 3, `Server: 3 Schmerzeinträge mit 5/10 (${d.length})`);
// Fehler 03.12.2026: „Ganzer Bereich gleich“, danach in der Zusammenfassung Stelle 2 „Ändern“ → eigener Wert muss bleiben
await dreiStellen();
await p.locator('button', { hasText: /^Weiter \(3 Stellen\)/ }).click(); await p.waitForTimeout(400);
for (let i = 0; i < 3 && await p.locator('[role=dialog]', { hasText: 'Gehört das' }).count(); i++) { await p.locator('[role=dialog] button', { hasText: /^Ja, zu/ }).first().click(); await p.waitForTimeout(300); }
await p.getByRole('button', { name: /Ganzer Bereich gleich/ }).click(); await p.waitForTimeout(400);
pruef(await p.getByRole('button', { name: 'Doch jede Stelle einzeln bewerten' }).isVisible(), 'Knopf „Doch jede Stelle einzeln bewerten“ im gemeinsamen Schritt');
await p.locator('.regler.kompakt .reihe button').nth(4).click(); await p.waitForTimeout(150);
await p.getByRole('button', { name: 'Weiter →' }).last().click(); await p.waitForTimeout(400);
await p.locator('ul.liste li.karte').nth(1).getByRole('button', { name: 'Ändern' }).click(); await p.waitForTimeout(400);
pruef(await p.locator('.stellenkopf', { hasText: 'Stelle 2 von 3' }).isVisible(), '„Ändern“ bei Stelle 2 zeigt genau diese Stelle einzeln');
await p.locator('.regler.kompakt .reihe button').nth(7).click(); await p.waitForTimeout(150);
await p.getByRole('button', { name: 'Zur Übersicht →' }).click(); await p.waitForTimeout(400);
const werte = (await p.locator('ul.liste li.karte strong').allInnerTexts()).join(' ');
pruef(werte === '5/10 8/10 5/10', `nach „Ändern“ zurück in der Zusammenfassung, eigener Wert bleibt (${werte})`);
await p.getByRole('button', { name: 'Speichern' }).click(); await p.waitForTimeout(1400);
const d2 = JSON.parse(fs.readFileSync('bereich.json', 'utf-8')).filter((e) => e.art === 'schmerz' && e.inhalt.staerke === 8 && /bauch|Nabel/i.test(e.inhalt.stelle));
pruef(d2.length === 1, `Server: genau ein Eintrag mit 8/10 (${d2.length})`);
// „Jede Stelle anders“ → nacheinander
await dreiStellen();
await p.locator('button', { hasText: /^Weiter \(3 Stellen\)/ }).click(); await p.waitForTimeout(400);
if (await p.locator('[role=dialog]', { hasText: 'Gehört das' }).count()) { for (let i = 0; i < 3 && await p.locator('[role=dialog]', { hasText: 'Gehört das' }).count(); i++) { await p.locator('[role=dialog] button', { hasText: /^Ja, zu/ }).first().click(); await p.waitForTimeout(300); } }
await p.getByRole('button', { name: /Jede Stelle anders/ }).click(); await p.waitForTimeout(400);
pruef(await p.locator('.stellenkopf', { hasText: 'Stelle 1 von 3' }).isVisible(), '„Jede Stelle anders“ → Stelle 1 von 3');
pruef(!js.length, 'keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
await b.close(); server.kill();
console.log(fehler ? `\n${fehler} FEHLER` : '\nALLE PRÜFUNGEN BESTANDEN');
