// tage.mjs – spielt einen Alltag mit dem Schmerztagebuch durch (Handy-Größe, erfundene Daten).
// Startet selbst einen Testserver (attrappe.mjs) mit frischer Vorgeschichte (vorgeschichte.py).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';

// Eigener Testserver mit frischer Vorgeschichte – jeder Durchlauf beginnt gleich
const PORT = 5177;
const URL = `http://127.0.0.1:${PORT}/`;
execFileSync('python', ['vorgeschichte.py', 'sim.json', '2026-11-17']);
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'sim.json', String(PORT)], { stdio: ['ignore', 'ignore', 'inherit'] });
process.on('exit', () => server.kill());
for (let i = 0; ; i++) {
  try { if ((await fetch(URL + 'api/ich')).ok) break; } catch { /* startet noch */ }
  if (i > 50) throw new Error('Testserver startet nicht');
  await new Promise((r) => setTimeout(r, 200));
}
const b = await chromium.launch({ channel: 'msedge' });
fs.mkdirSync('tage', { recursive: true });
let fehler = 0;
const pruef = (ok, text) => { console.log((ok ? '  OK     ' : '  FEHLER ') + text); if (!ok) fehler++; };

/** App zu einer bestimmten Uhrzeit öffnen (wie Handy aus der Tasche ziehen) */
async function oeffnen(zeit, name, { rest = true } = {}) {
  const k = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  const p = await k.newPage();
  await p.clock.install({ time: new Date(zeit) });
  const js = []; p.on('pageerror', (e) => js.push(e.message));
  p.on('requestfailed', (r) => console.log('  Anfrage fehlgeschlagen:', r.url(), r.failure()?.errorText));
  await p.goto(URL);
  try { await p.locator('nav.nav').waitFor({ timeout: 8000 }); }
  catch (e) { console.log('  App nicht bereit – Bildschirm zeigt:', JSON.stringify((await p.innerText('body')).slice(0, 200))); throw e; }
  await p.waitForTimeout(300);
  console.log(`\n${zeit.slice(0, 16).replace('T', ' ')} – ${name}`);
  let tipps = 0;
  const tipp = async (loc) => { await loc.click(); tipps++; await p.waitForTimeout(120); };
  // Seit 20.11.2026: erste Seite „Hallo“ (nur Begrüßung) – Eintragen geht über „Doku“ (ein Tipp mehr)
  const hallo = { gruss: await p.locator('.hallo h1').innerText(), spruch: await p.locator('.hallo .spruch').isVisible() ? await p.locator('.hallo .spruch').innerText() : '' };
  await p.screenshot({ path: `tage/hallo-${zeit.slice(5, 16).replace(/[:T]/g, '-')}.png` });
  await tipp(p.locator('nav.nav button', { hasText: 'Doku' }));
  // Seit 22.11.2026 abends: Doku fragt zuerst „Alter / Neuer Schmerz“. Für Befinden, Medikament usw.: „kein Schmerz – weiter“
  if (rest) await tipp(p.getByRole('button', { name: /kein Schmerz/ }));
  const fertig = async (bild) => {
    await p.waitForTimeout(400);
    const breite = await p.evaluate(() => document.documentElement.scrollWidth);
    pruef(breite <= 390, `Seite nicht breiter als das Handy (${breite}px)`);
    if (bild) await p.screenshot({ path: `tage/${bild}.png`, fullPage: true });
    pruef(js.length === 0, 'keine Skriptfehler ' + js.join('; '));
    console.log(`  → ${tipps} Fingertipps`);
    await k.close();
  };
  return { p, tipp, fertig, hallo };
}
const toast = (p) => p.locator('.toast').innerText().catch(() => '');
/** Bekannten Schmerz über die Doku eintragen: Alter Schmerz → auswählen → Weiter → Stärke → Weiter → Speichern */
async function alterSchmerz(p, tipp, name, staerkeIndex, antwort = 'Aktuell keine Schmerzen') {
  await tipp(p.getByRole('button', { name: /Alter Schmerz/ }));
  await tipp(p.locator('.vorige button', { hasText: name }).first());
  await tipp(p.locator('button', { hasText: /^Weiter \(1\)/ }));
  await tipp(p.locator('.regler.kompakt .reihe button').nth(staerkeIndex));
  if (await p.locator('.antworten').isVisible()) await tipp(p.locator('.antworten button', { hasText: antwort }));
  await tipp(p.locator('button', { hasText: 'Weiter →' }).last());
  if (await p.locator('.antworten').isVisible()) await tipp(p.locator('.antworten button', { hasText: antwort }));
  await tipp(p.locator('button', { hasText: 'Speichern' }));
}
const reihe = (p, titel) => p.locator('.schnellwahl', { hasText: titel }).locator('.reihe button');

// 1) Morgens auf dem Klo: Befinden
{
  const { p, tipp, fertig, hallo } = await oeffnen('2026-11-18T07:10:00+01:00', 'Morgens, kurz auf dem Klo: Befinden');
  await p.screenshot({ path: 'tage/1-start-morgens.png' });
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  console.log(`  Startseite: ${h}px hoch (= ${(h / 844).toFixed(1)} Bildschirme)`);
  pruef(hallo.gruss.startsWith('Guten Morgen, Anna'), 'Hallo: Begrüßung „Guten Morgen, Anna!“');
  pruef(!!hallo.spruch, 'Hallo: Gedanke des Tages sichtbar: ' + hallo.spruch.replace(/\n/g, ' '));
  // Befinden-Reihen ohne Scrollen sichtbar?
  const unten = await reihe(p, 'Körper').first().evaluate((e) => e.getBoundingClientRect().bottom);
  pruef(unten < 844 - 70, `Befinden ohne Scrollen erreichbar (Unterkante ${Math.round(unten)}px)`);
  await tipp(reihe(p, 'Seele').nth(2));
  await tipp(reihe(p, 'Körper').nth(4));
  pruef((await toast(p)).includes('Gespeichert: Seele 3, Körper 5'), 'automatisch gespeichert nach 2 Tipps');
  await p.waitForTimeout(300);
  pruef(await p.locator('.erledigt').isVisible(), 'danach nur noch eine Zeile „Heute: Seele 3 · Körper 5“');
  await fertig('1-nach-befinden');
}

// 2) Im Bus: Knie meldet sich
{
  const { p, tipp, fertig } = await oeffnen('2026-11-18T08:05:00+01:00', 'Im Bus: Knie tut weh', { rest: false });
  pruef(await p.getByRole('button', { name: /Alter Schmerz/ }).isVisible() && await p.getByRole('button', { name: /Neuer Schmerz/ }).isVisible(), 'Doku beginnt mit „Alter Schmerz“ / „Neuer Schmerz“');
  await alterSchmerz(p, tipp, 'Rechtes Knie', 5);
  pruef((await p.locator('.meldung').innerText()).includes('gespeichert'), 'Knie 6/10 über „Alter Schmerz“ gespeichert');
  pruef(await p.locator('.erledigt').isVisible(), 'danach weiter: Befinden von heute früh wird erkannt (keine erneute Abfrage)');
  await fertig('2-bus');
}

// 3) In der Warteschlange: kurze Notiz
{
  const { p, tipp, fertig } = await oeffnen('2026-11-18T12:40:00+01:00', 'Warteschlange: kurze Notiz');
  await p.locator('.notizfeld').fill('Kopfweh nach dem Kantinenessen, viel Lärm');
  await tipp(p.locator('button', { hasText: 'Ins Tagebuch' }));
  pruef((await toast(p)).includes('Notiz im Tagebuch'), 'Notiz gespeichert');
  await fertig();
}

// 4) Nachmittags: vertippt → Rückgängig → richtig
{
  const { p, tipp, fertig } = await oeffnen('2026-11-18T15:00:00+01:00', 'Nachmittag: Kopf, erst vertippt', { rest: false });
  await tipp(p.getByRole('button', { name: /Alter Schmerz/ }));
  await tipp(p.locator('.vorige li', { hasText: 'Kopf' }).first().locator('button').first());
  await tipp(p.locator('button', { hasText: /^Weiter \(1\)/ }));
  await tipp(p.locator('.regler.kompakt .reihe button').nth(8));  // vertippt: 9
  await tipp(p.locator('.regler.kompakt .reihe button').nth(6));  // richtig: 7
  await tipp(p.locator('button', { hasText: 'Weiter →' }).last());
  await tipp(p.locator('button', { hasText: 'Speichern' }));
  pruef((await p.locator('.meldung').innerText()).includes('gespeichert'), 'vor dem Speichern korrigiert, Kopf 7/10 gespeichert');
  await fertig('4-nachmittag');
}

// 5) Abends: neu einschätzen, Rücken ist weg (1/10 → Nachfrage)
{
  const { p, tipp, fertig, hallo } = await oeffnen('2026-11-18T19:30:00+01:00', 'Abends: neu einschätzen, Rücken heute gut');
  pruef(hallo.gruss.startsWith('Guten Abend'), 'Hallo: Begrüßung „Guten Abend“');
  await tipp(p.locator('button', { hasText: 'Jetzt neu einschätzen' }));
  await tipp(reihe(p, 'Seele').nth(1));
  await tipp(reihe(p, 'Körper').nth(3));
  pruef((await toast(p)).includes('Seele 2, Körper 4'), '„Jetzt“-Wert gespeichert');
  await tipp(p.getByRole('button', { name: /Schmerz eintragen/ }));
  await alterSchmerz(p, tipp, 'Unterer Rücken', 0);
  pruef((await p.locator('.meldung').innerText()).includes('gespeichert'), 'Rücken 1/10 mit Antwort gespeichert');
  await tipp(p.locator('button.aufklapp', { hasText: 'Mein Tag als Figur' }));
  await fertig('5-abend');
}

// 5b) Spätabends: Tablette, Auslöser, Frage an den Arzt
{
  const { p, tipp, fertig } = await oeffnen('2026-11-18T21:00:00+01:00', 'Spätabends: Tablette, Auslöser, Arztfrage');
  const med = p.locator('section', { hasText: 'Medikament genommen' });
  pruef(await med.locator('.medname', { hasText: 'Ibuprofen 400' }).count() === 1, 'bekanntes Medikament steht als Knopf da');
  await tipp(med.locator('.medname', { hasText: 'Ibuprofen 400' }));
  pruef((await toast(p)).includes('Ibuprofen 400 eingetragen'), 'Medikament mit 1 Tipp eingetragen');
  await tipp(med.locator('.chip', { hasText: 'anderes' }));
  await med.locator('input').fill('Magnesium 300');
  await tipp(med.locator('button', { hasText: 'Eintragen' }));
  pruef((await toast(p)).includes('Magnesium 300'), 'neues Medikament eingetragen');
  const ausl = p.locator('section', { hasText: 'Was war heute los?' });
  await tipp(ausl.locator('.chip', { hasText: 'Stress' }));
  pruef(await ausl.locator('.chip.an', { hasText: 'Stress' }).count() === 1, 'Auslöser „Stress“ für heute markiert');
  await tipp(ausl.locator('.chip', { hasText: 'Wetterwechsel' }));
  await tipp(ausl.locator('.chip', { hasText: 'Wetterwechsel' }));
  await p.waitForTimeout(300);
  pruef(await ausl.locator('.chip.an', { hasText: 'Wetterwechsel' }).count() === 0, 'zweiter Tipp nimmt „Wetterwechsel“ zurück');
  await p.locator('.notizfeld').fill('Darf ich Ibuprofen und Magnesium zusammen nehmen?');
  await tipp(p.locator('button', { hasText: 'Arztfrage' }));
  pruef((await toast(p)).includes('Arztfrage gemerkt'), 'Arztfrage gemerkt');
  pruef((await p.locator('button.aufklapp', { hasText: 'Fragen für den Arzt' }).innerText()).includes('2 Fragen'), '2 Fragen gesammelt');
  // ❓ und rotes ⓘ beim Medikament
  await tipp(med.locator('button.frage'));
  pruef((await med.locator('.erklaerung').innerText()).includes('Report'), '❓ erklärt, wofür das Feld da ist');
  await tipp(med.locator('button.info[aria-label="Info zu Ibuprofen 400"]'));
  await p.waitForTimeout(250);
  const dlg = p.locator('.medinfo');
  const t = await dlg.innerText();
  pruef(t.includes('TEST-NETZ: Schmerztherapie') && t.includes('TEST-NETZ: Sodbrennen'), 'ⓘ holt Wofür und Nebenwirkungen aus dem Netz');
  pruef(/Wann nicht[\s\S]*hinterlegte Kurzinfo/.test(t), 'fehlendes „Wann nicht“ kommt aus der hinterlegten Kurzinfo – gekennzeichnet');
  pruef(t.includes('Quelle: Wikipedia') && t.includes('CC BY-SA') && t.includes('ersetzt nicht den Beipackzettel'), 'Quelle, Lizenz und Hinweis stehen dabei');
  await p.screenshot({ path: 'tage/5c-medinfo.png' });
  await dlg.locator('textarea').fill('gegen Migräne, höchstens 2× pro Woche');
  await tipp(dlg.locator('button.zu'));
  await p.waitForTimeout(1800); // Einstellungen werden kurz verzögert gespeichert
  await tipp(med.locator('button.info[aria-label="Info zu Ibuprofen 400"]'));
  pruef((await p.locator('.medinfo textarea').inputValue()) === 'gegen Migräne, höchstens 2× pro Woche', 'eigenes „Wofür“ bleibt erhalten');
  await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  pruef(!(await p.locator('.medinfo').count()), 'Esc schließt die Kurzinfo');
  await tipp(med.locator('button.info[aria-label="Info zu Magnesium 300"]'));
  await p.waitForTimeout(300);
  const t2 = await p.locator('.medinfo').innerText();
  pruef(t2.includes('gerade keine Verbindung') && t2.includes('Muskelkrämpfe'), 'ohne Netz: hinterlegte Kurzinfo, klar gekennzeichnet');
  await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  await fertig('5b-spaet');
}

// 6) Nächster Tag: Arzttermin – Report öffnen
{
  const { p, tipp, fertig } = await oeffnen('2026-11-19T09:30:00+01:00', 'Arzttermin: Report zeigen');
  pruef(await p.locator('h2', { hasText: 'Wie geht es dir heute?' }).isVisible(), 'neuer Tag → Befinden wird wieder gefragt');
  await tipp(p.locator('nav.nav button', { hasText: 'Report' }));
  await p.waitForTimeout(600);
  const text = await p.locator('.bericht-seite').innerText();
  fs.writeFileSync('tage/6-report.txt', text);
  pruef(text.includes('Anna Beispiel'), 'Report nennt den Namen');
  pruef(text.includes('Rechtes Knie') && text.includes('Kopf'), 'Report enthält die Beschwerden');
  pruef(!text.includes('Kantinenessen'), 'private Tagebuch-Notiz steht NICHT im Report');
  pruef(text.includes('Auf einen Blick'), 'Report beginnt mit „Auf einen Blick“');
  pruef(/Kopf[\s\S]{0,80}(besser|stärker|etwa gleich|zu wenig)/.test(text), 'Entwicklung je Beschwerde steht drin');
  pruef(/Ibuprofen 400: \d+× an \d+ Tagen/.test(text), 'Medikamente gezählt (z. B. „Ibuprofen 400: 7× an 7 Tagen“)');
  pruef(text.includes('Notierte Auslöser') && text.includes('Stress'), 'Auslöser gezählt');
  pruef(text.includes('Darf ich Ibuprofen und Magnesium zusammen nehmen?') && text.includes('Kann das Knie vom Joggen kommen?'), 'beide Arztfragen stehen im Report');
  // PDF: herunterladen und prüfen, ob die neuen Abschnitte drinstehen
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('.bericht-seite button', { hasText: 'PDF' }).first().click()]);
  const pdf = fs.readFileSync(await download.path()).toString('latin1');
  pruef(pdf.startsWith('%PDF') && pdf.includes('Auf einen Blick') && pdf.includes('Meine Fragen') && pdf.includes('Ibuprofen 400'), 'PDF enthält Kurzfassung, Fragen und Medikamente');
  pruef(!/[←-⇿]/.test(pdf) && !pdf.includes('Entwicklung*'), 'PDF ohne unlesbare Pfeilzeichen');
  // Nach dem Termin: eine Frage abhaken
  await tipp(p.locator('.fragen li', { hasText: 'Joggen' }).locator('button'));
  await p.waitForTimeout(300);
  pruef(!(await p.locator('.bericht-seite').innerText()).includes('Kann das Knie vom Joggen kommen?'), '„✓ besprochen“ nimmt die Frage aus der Liste');
  const h = await p.locator('.bericht-seite').evaluate((e) => e.scrollHeight);
  console.log(`  Report: ${h}px lang (= ${(h / 844).toFixed(1)} Handy-Bildschirme)`);
  await p.locator('.bericht-seite').screenshot({ path: 'tage/6-report.png' }).catch(() => {});
  await tipp(p.locator('.bericht-seite button', { hasText: 'Zurück' }));
  pruef(!(await p.locator('.bericht-seite').count()), 'zurück aus dem Report');
  await fertig();
}

// 7) Ausführlich: neue Stelle über die Dokumentation (Antipp-Reihe statt Schieberegler)
{
  const { p, tipp, fertig } = await oeffnen('2026-11-19T18:00:00+01:00', 'Abends ausführlich: Knie genauer beschreiben', { rest: false });
  pruef(await p.getByRole('button', { name: /Alter Schmerz/ }).isVisible() && await p.getByRole('button', { name: /Neuer Schmerz/ }).isVisible(), 'zwei Wege: Alter Schmerz / Neuer Schmerz');
  await tipp(p.getByRole('button', { name: /Alter Schmerz/ }));
  await tipp(p.locator('.vorige button', { hasText: 'Rechtes Knie' }));
  await tipp(p.locator('button', { hasText: /^Weiter \(1\)/ }));
  pruef(await p.locator('.regler.kompakt').count() > 0, 'Schmerzstärke als kompakte Antipp-Reihe (Umstellung hat gegriffen)');
  await p.screenshot({ path: 'tage/7-doku-stelle.png', fullPage: true });
  await tipp(p.locator('.regler.kompakt .reihe button').nth(4));
  await tipp(p.locator('button', { hasText: 'Weiter →' }).last());
  await tipp(p.locator('button', { hasText: 'Speichern' }));
  pruef((await p.locator('.meldung').innerText()).includes('gespeichert'), 'Dokumentation gespeichert');
  await fertig();
}

// 7b) Neuer Schmerz am selben Knie – aber etwas anderes (eigene Beschwerde)
{
  const { p, tipp, fertig } = await oeffnen('2026-11-19T18:30:00+01:00', 'Neuer Schmerz am Knie: etwas anderes', { rest: false });
  await tipp(p.getByRole('button', { name: /Neuer Schmerz/ }));
  await tipp(p.getByRole('button', { name: /^Rechtes Knie/ }).first());
  await tipp(p.locator('button', { hasText: /^Weiter \(1 Stelle\)/ }));
  pruef(await p.locator('[role=dialog]', { hasText: 'Gehört das zu einer bekannten Beschwerde?' }).isVisible(), 'Rückfrage: gehört das zu „Rechtes Knie“?');
  await p.waitForTimeout(500); await p.screenshot({ path: 'tage/7b-rueckfrage.png' });
  await p.locator('#zf-name').fill('Knie – Sport');
  await tipp(p.locator('button', { hasText: 'Als neue Beschwerde anlegen' }));
  pruef((await p.locator('.stellenkopf h1').innerText()) === 'Knie – Sport', 'Ablauf zeigt den neuen Namen');
  pruef(!(await p.locator('.vorher').count()), 'kein „Letztes Mal“ – es ist ja neu');
  await tipp(p.locator('.regler.kompakt .reihe button').nth(3));
  await tipp(p.locator('button', { hasText: 'Weiter →' }).last());
  await tipp(p.locator('button', { hasText: 'Speichern' }));
  pruef((await p.locator('.meldung').innerText()).includes('gespeichert'), 'gespeichert');
  await fertig();
}

// 7c) Neuer Schmerz am Kopf – gehört aber zur bekannten Beschwerde
{
  const { p, tipp, fertig } = await oeffnen('2026-11-19T18:40:00+01:00', 'Neuer Schmerz am Kopf: gehört dazu', { rest: false });
  await tipp(p.getByRole('button', { name: /Neuer Schmerz/ }));
  await tipp(p.getByRole('button', { name: /^Kopf/ }).first());
  await tipp(p.locator('button', { hasText: /^Weiter \(1 Stelle\)/ }));
  await tipp(p.locator('[role=dialog] button', { hasText: 'Ja, zu „Kopf“' }));
  pruef(await p.locator('.vorher').count() === 1, 'Verlauf vom Kopf wird gezeigt („Letztes Mal“)');
  await tipp(p.locator('.regler.kompakt .reihe button').nth(5));
  await tipp(p.locator('button', { hasText: 'Weiter →' }).last());
  await tipp(p.locator('button', { hasText: 'Speichern' }));
  await fertig();
}

// 7d) „Alter Schmerz“: ✕ = nicht mehr verfolgen, „Nicht mehr verfolgt“ holt zurück
{
  const { p, tipp, fertig } = await oeffnen('2026-11-19T18:50:00+01:00', 'Alter Schmerz: einen nicht mehr verfolgen', { rest: false });
  await tipp(p.getByRole('button', { name: /Alter Schmerz/ }));
  const vorher = await p.locator('.vorige li').count();
  await tipp(p.getByRole('button', { name: 'Knie – Sport nicht mehr verfolgen' }));
  pruef(await p.locator('.vorige li').count() === vorher - 1, '✕ blendet „Knie – Sport“ aus');
  await tipp(p.getByRole('button', { name: /Nicht mehr verfolgt \(1\)/ }));
  await tipp(p.locator('.versteckt .chip', { hasText: 'Knie – Sport' }));
  pruef(await p.locator('.vorige li').count() === vorher, '„Nicht mehr verfolgt“ holt es zurück');
  await fertig();
}

// 7e) Medikament umbenennen (Tippfehler) und ein anderes entfernen
{
  const { p, tipp, fertig } = await oeffnen('2026-11-19T19:00:00+01:00', 'Medikament umbenennen und entfernen');
  const med = p.locator('section', { hasText: 'Medikament genommen' });
  await tipp(med.locator('button.info[aria-label="Info zu Magnesium 300"]'));
  await p.locator('.medinfo textarea').fill('gegen Wadenkrämpfe');
  await tipp(p.locator('.medinfo button', { hasText: 'Namen ändern' }));
  await p.locator('.medinfo .verwalten input').fill('Magnesium 400');
  await tipp(p.locator('.medinfo button', { hasText: 'Speichern' }));
  await p.waitForTimeout(400);
  pruef((await toast(p)).includes('„Magnesium 300“ heißt jetzt „Magnesium 400“'), 'Umbenennen bestätigt');
  pruef((await p.locator('.medinfo h2').innerText()) === 'Magnesium 400', 'Fenster zeigt den neuen Namen');
  pruef((await p.locator('.medinfo textarea').inputValue()) === 'gegen Wadenkrämpfe', 'eigenes „Wofür“ ist mitgewandert');
  await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  pruef(await med.locator('.medname', { hasText: 'Magnesium 400' }).count() === 1 && await med.locator('.medname', { hasText: 'Magnesium 300' }).count() === 0,
    'Knopf heißt jetzt „Magnesium 400“, „Magnesium 300“ ist weg');
  await tipp(med.locator('button.info[aria-label="Info zu Sumatriptan 50"]'));
  await tipp(p.locator('.medinfo button', { hasText: 'Entfernen' }));
  pruef((await p.locator('.medinfo .frage-weg').innerText()).includes('wirklich entfernen'), 'Rückfrage vor dem Entfernen');
  await tipp(p.locator('.medinfo button', { hasText: 'Ja, entfernen' }));
  await p.waitForTimeout(400);
  pruef(await p.locator('.medinfo').count() === 0 && await med.locator('.medname', { hasText: 'Sumatriptan' }).count() === 0, 'Sumatriptan ist aus den Knöpfen verschwunden');
  await p.waitForTimeout(1800);   // Einstellungen (Wofür) werden kurz verzögert gespeichert
  await fertig('7e-medikamente');
}

// 7f) Versehentlich mehrfach getippt: Nachfrage statt vieler Einträge
{
  const { p, tipp, fertig } = await oeffnen('2026-11-19T19:10:00+01:00', 'Medikament mehrfach getippt');
  const med = p.locator('section', { hasText: 'Medikament genommen' });
  const ibu = med.locator('.medname', { hasText: 'Ibuprofen 400' });
  await tipp(ibu);
  pruef((await toast(p)).includes('Ibuprofen 400 eingetragen'), 'erster Tipp trägt ein');
  await tipp(ibu);
  pruef(await p.locator('.anzahl').count() === 1, 'zweiter Tipp kurz danach: Nachfrage statt neuem Eintrag');
  pruef((await p.locator('.anzahl').innerText()).includes('Heute schon 1×'), 'Nachfrage nennt die bisherige Anzahl (1×)');
  await tipp(p.locator('.anzahl button', { hasText: 'Jetzt noch einmal genommen' }));
  pruef((await toast(p)).includes('heute 2×'), '„noch einmal genommen“ zählt auf 2×');
  await tipp(ibu);   // erneut getippt – die Nachfrage liegt danach über dem Knopf, weiteres Tippen trifft ihn nicht mehr
  pruef(await p.locator('.anzahl').count() === 1, 'erneuter Tipp öffnet nur die Nachfrage (kein neuer Eintrag)');
  pruef((await p.locator('.anzahl').innerText()).includes('Heute schon 2×'), 'Nachfrage nennt jetzt 2×');
  await tipp(p.locator('.anzahl button[aria-label="weniger"]'));
  pruef((await p.locator('.anzahl .zaehler strong').innerText()) === '1×', 'Anzahl auf 1× gestellt');
  await tipp(p.locator('.anzahl button', { hasText: 'Übernehmen' }));
  await p.waitForTimeout(300);
  pruef((await med.innerText()).includes('Ibuprofen 400 1×'), 'Übersicht zeigt „Ibuprofen 400 1×“');
  await tipp(med.locator('button.info[aria-label="Info zu Ibuprofen 400"]'));
  pruef((await p.locator('.medinfo .heute-zeile').innerText()).includes('1×'), 'im ⓘ-Fenster: „Heute genommen: 1×“');
  await p.keyboard.press('Escape');
  await fertig('7f-mehrfach');
}

// 8) Mein Bereich: kompakt?
{
  const { p, tipp, fertig } = await oeffnen('2026-11-19T18:10:00+01:00', 'Mein Bereich ansehen');
  await tipp(p.locator('nav.nav button', { hasText: 'Mein Bereich' }));
  await p.waitForTimeout(300);
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  console.log(`  Mein Bereich: ${h}px (= ${(h / 844).toFixed(1)} Bildschirme, vorher 6,8)`);
  pruef(h < 844 * 1.6, 'Mein Bereich passt auf etwa einen Bildschirm');
  await tipp(p.locator('summary', { hasText: 'Ich & Einstellungen' }));
  await tipp(p.locator('summary', { hasText: 'Aussehen & Bedienung' }));
  pruef(await p.locator('button[role=radio]', { hasText: 'Antipp-Reihe' }).first().getAttribute('aria-checked') === 'true', '„Antipp-Reihe“ ist gewählt');
  await fertig('8-mein-bereich');
}

await b.close();
const daten = JSON.parse(fs.readFileSync('sim.json', 'utf-8'));
const heute = daten.filter((e) => (e.ereignis ?? e.eingabe ?? '').startsWith('2026-11-18'));
console.log(`\nAm Server angekommen (18.11.): ${heute.map((e) => e.art).join(', ')}`);
pruef(heute.filter((e) => e.art === 'markierung').length === 1, 'eine Markierung (Auslöser zurückgenommen; „vertippt“ wird seit 22.11. vor dem Speichern korrigiert)');
pruef(heute.filter((e) => e.art === 'medikament' && !e.ersetzt).length === 2 && heute.filter((e) => e.art === 'arztfrage').length === 1, 'Medikamente und Arztfrage am Server angekommen');
const abgehakt = daten.filter((e) => e.art === 'arztfrage' && e.inhalt.erledigt);
pruef(abgehakt.length === 1 && !!abgehakt[0].ersetzt, 'abgehakte Frage als neue Fassung gespeichert (alte bleibt erhalten)');
const sport = daten.find((e) => e.art === 'beschwerde' && e.inhalt.bezeichnung === 'Knie – Sport');
const altesKnie = daten.find((e) => e.art === 'beschwerde' && e.inhalt.bezeichnung === 'Rechtes Knie');
pruef(sport && sport.inhalt.stelle === 'Rechtes Knie', 'neue Beschwerde „Knie – Sport“ an der Stelle „Rechtes Knie“ angelegt');
pruef(daten.some((e) => e.art === 'schmerz' && e.inhalt.beschwerde === sport?.id && e.inhalt.staerke === 4), 'Schmerz 4/10 gehört zu „Knie – Sport“');
pruef(!daten.some((e) => e.art === 'schmerz' && e.inhalt.beschwerde === altesKnie.id && e.inhalt.staerke === 4 && e.ereignis?.startsWith('2026-11-19T17:3')), 'altes Knie bleibt unberührt');
const kopf = daten.find((e) => e.art === 'beschwerde' && e.inhalt.bezeichnung === 'Kopf');
pruef(daten.filter((e) => e.art === 'beschwerde' && e.inhalt.stelle === 'Kopf').length === 1, 'beim Kopf keine doppelte Beschwerde angelegt');
pruef(daten.some((e) => e.art === 'schmerz' && e.inhalt.beschwerde === kopf.id && e.inhalt.staerke === 6), 'Kopf 6/10 im bisherigen Verlauf');
const ersetzt = new Set(daten.filter((e) => e.ersetzt).map((e) => e.ersetzt));
const irrt = new Set(daten.filter((e) => e.art === 'markierung' && e.inhalt.irrtuemlich).map((e) => e.inhalt.ziel));
const medAktuell = daten.filter((e) => e.art === 'medikament' && !ersetzt.has(e.id) && !irrt.has(e.id)).map((e) => e.inhalt.name);
pruef(!medAktuell.includes('Magnesium 300') && medAktuell.includes('Magnesium 400'), 'am Server: Magnesium 300 durch neue Fassungen „Magnesium 400“ ersetzt');
pruef(!medAktuell.some((n) => /sumatriptan/i.test(n)), 'am Server: alle Sumatriptan-Einträge als irrtümlich markiert');
pruef(daten.some((e) => e.art === 'medikament' && e.inhalt.name === 'Magnesium 300'), 'alte Schreibweise bleibt nachvollziehbar gespeichert');
const ibu19 = daten.filter((e) => e.art === 'medikament' && e.inhalt.name === 'Ibuprofen 400' && (e.ereignis ?? '').startsWith('2026-11-19') && !irrt.has(e.id));
pruef(ibu19.length === 1, `am Server: am 19.11. zählt Ibuprofen genau 1× (${ibu19.length})`);
const einst = daten.filter((e) => e.art === 'einstellungen').at(-1).inhalt;
pruef(Object.values(einst.medikamentNotizen ?? {}).includes('gegen Wadenkrämpfe') && !('magnesium 300' in (einst.medikamentNotizen ?? {})), 'eigenes „Wofür“ steht unter dem neuen Namen');
pruef(Object.values(einst.medikamentNotizen ?? {}).includes('gegen Migräne, höchstens 2× pro Woche'), 'eigenes „Wofür“ am Server gespeichert (Einstellungen)');
pruef(einst.eingabeart === 'reihe' && einst.reiheEingefuehrt, 'Umstellung auf Antipp-Reihe am Server gespeichert');
console.log(fehler ? `\n${fehler} FEHLER` : '\nALLE PRÜFUNGEN BESTANDEN');
process.exit(fehler ? 1 : 0); // sicher beenden – sonst blieb der Testserver auf 5177 hängen (23.11.2026)
