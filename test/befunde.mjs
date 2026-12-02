// befunde.mjs – Test für den Bereich „Befunde“ (23.11.2026), nur erfundene Daten und erzeugte Testbilder.
// Ablauf: Leiste hat „Befunde“ → zwei Seiten aus der „Galerie“ → Kategorie Laborwerte, Titel automatisch →
// gespeichert (Server bekommt Fotos + Eintrag) → Filter → Ansicht mit beiden Seiten → Ändern in eigene Kategorie →
// irrtümlich ausblenden → Schalter „Befunde“ in der Leiste aus. Dazu: schmaler Bildschirm (320 px) mit 8 Leistenpunkten.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import sharp from 'sharp';
import { spawn } from 'node:child_process';

const PORT = 5187, URL = `http://127.0.0.1:${PORT}/`;
const basis = JSON.parse(fs.readFileSync('herz.json', 'utf-8'));
fs.writeFileSync('rundum/befunde.json', JSON.stringify(basis));
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'rundum/befunde.json', String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));

// zwei Testseiten (weiß mit Text-Balken), wie fotografierte Blätter
const seite = (farbe) => sharp({ create: { width: 600, height: 800, channels: 3, background: '#ffffff' } })
  .composite([{ input: Buffer.from(`<svg width="600" height="800"><rect x="60" y="80" width="480" height="30" fill="${farbe}"/><rect x="60" y="150" width="400" height="14" fill="#333"/><rect x="60" y="180" width="420" height="14" fill="#333"/></svg>`) }])
  .jpeg().toFile(`rundum/seite-${farbe.slice(1)}.jpg`);
await seite('#c00000'); await seite('#0050c0');

let fehler = 0; const pruef = (b, t) => { console.log((b ? 'OK     ' : 'FEHLER ') + t); if (!b) fehler++; };
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const js = []; p.on('pageerror', (e) => js.push(e.message));
await p.goto(URL); await p.locator('nav.nav').waitFor();
const nav = async (n) => { await p.locator('nav.nav button', { hasText: n }).click(); await p.waitForTimeout(400); };
const text = async () => p.locator('body').innerText();

pruef(await p.locator('nav.nav button', { hasText: 'Befunde' }).count() === 1, 'Leiste hat „Befunde“');
await nav('Befunde');
pruef((await text()).includes('Noch keine Befunde'), 'leer: Hinweis „Noch keine Befunde“');

// Dokument scannen: zwei Seiten aus der Galerie
await p.getByRole('button', { name: /Dokument scannen/ }).click(); await p.waitForTimeout(300);
await p.locator('input[type=file][multiple]').setInputFiles(['rundum/seite-c00000.jpg', 'rundum/seite-0050c0.jpg']); await p.waitForTimeout(400);
pruef(await p.locator('.seite-klein').count() === 2, 'zwei Seiten in der Vorschau');
await p.getByRole('radio', { name: /Laborwerte/ }).click();
await p.getByLabel('Von wem (freiwillig)').fill('Dr. Test');
await p.screenshot({ path: 'rundum/befunde-erfassen.png', fullPage: true });
await p.getByRole('button', { name: 'Speichern', exact: true }).click(); await p.waitForTimeout(1200);
const heute = new Date().toLocaleDateString('de-DE');
pruef((await text()).includes(`Laborwerte vom ${heute}`), 'gespeichert, Titel automatisch „Laborwerte vom …“');
pruef((await text()).includes('2 Seiten'), 'Liste zeigt „2 Seiten“');
let gespeichert = JSON.parse(fs.readFileSync('rundum/befunde.json', 'utf-8')).filter((e) => e.art === 'dokument');
pruef(gespeichert.length === 1 && gespeichert[0].inhalt.seiten.length === 2 && gespeichert[0].inhalt.kategorie === 'labor', 'Server hat den Befund mit 2 Seiten (Kategorie labor)');

// Filter
pruef(await p.locator('.filter .chip', { hasText: 'Laborwerte (1)' }).count() === 1, 'Filter-Knopf „🧪 Laborwerte (1)“');

// Ansicht: beide Bilder geladen
await p.locator('button.eintrag').first().click(); await p.waitForTimeout(800);
const breiten = await p.locator('.seite-gross img').evaluateAll((i) => i.map((x) => x.naturalWidth));
pruef(breiten.length === 2 && breiten.every((w) => w === 600), `Ansicht: beide Seiten geladen (${breiten.join(', ')} px breit)`);
await p.screenshot({ path: 'rundum/befunde-ansicht.png' });

// Ändern: eigene Kategorie „Zahnarzt“
await p.getByRole('button', { name: /Ändern/ }).click(); await p.waitForTimeout(400);
await p.getByRole('radio', { name: /Eigene/ }).click();
await p.getByLabel('Name der eigenen Kategorie').fill('Zahnarzt');
await p.getByLabel('Titel (freiwillig)').fill('Röntgen Zahn 36');
await p.getByRole('button', { name: 'Änderung speichern' }).click(); await p.waitForTimeout(1200);
pruef(await p.locator('button.eintrag').count() === 1, 'nach Ändern weiter genau 1 Befund (neue Fassung ersetzt alte)');
pruef((await text()).includes('Röntgen Zahn 36') && (await text()).includes('Zahnarzt'), 'neuer Titel und eigene Kategorie „Zahnarzt“');
gespeichert = JSON.parse(fs.readFileSync('rundum/befunde.json', 'utf-8')).filter((e) => e.art === 'dokument');
pruef(gespeichert.length === 2 && gespeichert[1].ersetzt === gespeichert[0].id, 'alte Fassung bleibt gespeichert, neue mit „ersetzt“');

// irrtümlich ausblenden
await p.locator('button.eintrag').first().click(); await p.waitForTimeout(400);
await p.getByRole('button', { name: 'Irrtümlich gespeichert' }).click();
await p.getByRole('button', { name: 'Ausblenden' }).click(); await p.waitForTimeout(800);
pruef(await p.locator('button.eintrag').count() === 0, 'irrtümlich: ausgeblendet');
pruef(JSON.parse(fs.readFileSync('rundum/befunde.json', 'utf-8')).some((e) => e.art === 'markierung' && e.inhalt.irrtuemlich), 'nichts gelöscht: Markierung gespeichert');

// Medikamentenschachtel: Packungscode (Testbild) → Formular vorausgefüllt → speichern ohne Foto
await p.getByRole('button', { name: /Medikamentenschachtel/ }).click(); await p.waitForTimeout(250);
await p.locator('.fenster input[type="file"]').setInputFiles('codes/ifa-ibuflam.png'); await p.waitForTimeout(1200);
await p.getByRole('button', { name: '✓ Übernehmen' }).click(); await p.waitForTimeout(400);
pruef(await p.getByLabel('Titel (freiwillig)').inputValue() === 'IBUFLAM akut 400 mg Filmtabletten', 'Schachtel: Name als Titel übernommen');
pruef((await text()).includes('Charge CH4711A') && (await text()).includes('12/2027'), 'Schachtel: Charge und Verfall angezeigt');
pruef(await p.getByRole('radio', { name: /Medikament/ }).getAttribute('aria-checked') === 'true', 'Schachtel: Kategorie „Medikament“ vorgewählt');
await p.getByRole('button', { name: 'Speichern', exact: true }).click(); await p.waitForTimeout(1000);
pruef((await text()).includes('IBUFLAM akut 400 mg Filmtabletten') && await p.locator('button.eintrag .daumen.zeichen').count() === 1, 'Schachtel gespeichert (ohne Foto, mit 💊-Zeichen)');
const sch = JSON.parse(fs.readFileSync('rundum/befunde.json', 'utf-8')).filter((e) => e.art === 'dokument').at(-1);
pruef(sch.inhalt.pzn === '04100218' && sch.inhalt.charge === 'CH4711A' && sch.inhalt.kategorie === 'medikament', 'Server: PZN, Charge, Kategorie gespeichert');

// Wunsch 24.11.2026: eingescannte Schachtel wird in der Doku unter „Medikament genommen“ angeboten
await nav('Doku');
await p.getByRole('button', { name: /Heute kein Schmerz/ }).click(); await p.waitForTimeout(500);
const medKnopf = p.locator('button.medname', { hasText: 'IBUFLAM akut 400 mg Filmtabletten' });
pruef(await medKnopf.count() === 1, 'Doku: eingescannte Schachtel steht als Knopf unter „Medikament genommen“');
pruef((await medKnopf.innerText()).includes('📦'), 'Knopf zeigt 📦 (eingescannt, noch nie genommen)');
await medKnopf.click(); await p.waitForTimeout(800);
const einnahme = JSON.parse(fs.readFileSync('rundum/befunde.json', 'utf-8')).filter((e) => e.art === 'medikament').at(-1);
pruef(einnahme?.inhalt.name === 'IBUFLAM akut 400 mg Filmtabletten' && einnahme.inhalt.pzn === '04100218', 'Tipp trägt die Einnahme mit PZN ein');
pruef(!(await p.locator('button.medname', { hasText: 'IBUFLAM' }).innerText()).includes('📦'), 'danach normaler Knopf (ohne 📦)');

// Schalter in Mein Bereich
await nav('Mein Bereich');
await p.locator('summary', { hasText: 'Ich & Einstellungen' }).click(); await p.waitForTimeout(200);
await p.locator('summary', { hasText: 'Aussehen & Bedienung' }).click(); await p.waitForTimeout(200);
await p.locator('.zeile', { hasText: 'Bereich „Befunde“' }).getByRole('button', { name: 'Aus' }).click(); await p.waitForTimeout(300);
pruef(!(await p.locator('nav.nav button', { hasText: 'Befunde' }).count()), 'Schalter „Aus“ nimmt „Befunde“ aus der Leiste');
await p.locator('.zeile', { hasText: 'Bereich „Befunde“' }).getByRole('button', { name: 'An' }).click(); await p.waitForTimeout(300);

// schmaler Bildschirm: 8 Punkte, jeder groß genug zum Tippen
await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
const knoepfe = await p.locator('nav.nav button').evaluateAll((k) => k.map((x) => Math.round(x.getBoundingClientRect().width)));
pruef(knoepfe.length === 8 && Math.min(...knoepfe) >= 34 && Math.max(...knoepfe) - Math.min(...knoepfe) <= 1, `320 px: ${knoepfe.length} Leistenpunkte, alle gleich breit (${Math.min(...knoepfe)} px)`);
pruef(await p.evaluate(() => document.documentElement.scrollWidth) <= 320, '320 px: nichts ragt heraus');
await p.locator('nav.nav').screenshot({ path: 'rundum/befunde-leiste-320.png' });

pruef(!js.length, 'keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
await b.close(); server.kill();
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
