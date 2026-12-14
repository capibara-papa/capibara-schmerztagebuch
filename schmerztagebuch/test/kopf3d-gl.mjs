// kopf3d-gl.mjs – 3D-Kopf mit WebGL (Paket B1+B2, 14.12.2026): deckungsgleich mit dem 2D-Maler,
// gleiche Treffer, Markierung am richtigen Ort, stille Rückfälle, kein wachsender Grafikspeicher, Bilder je Thema;
// B2: Bild nicht leer, Kopfhülle ohne Gitterlinien, Farben passen zur Legende, Legenden-Kontrast, Erstell-/Zeichenzeit.
// Baut selbst einen Test-Bau mit VITE_TEST=1 (Testhaken window.__kopf3d) in einen Temp-Ordner – nie in dist.
// Eigener Testserver (Port 5255), nur erfundene Daten. CSP wie server/main.go (sicherheitsKoepfe) per Route nachgebildet,
// weil auf dem PC kein Go installiert ist. Aufruf (im Ordner test): node kopf3d-gl.mjs [bau-ordner]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';
import sharp from 'sharp';

// ---------- Farb-Helfer (B2) ----------
/** Bildpunkt (Mittel 3×3) aus einem sharp-Rohbild { data, info } */
const pixel = (r, x, y) => {
  const s = [0, 0, 0]; let z = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const i = ((Math.round(y) + dy) * r.info.width + Math.round(x) + dx) * r.info.channels;
    if (i >= 0 && i < r.data.length) { s[0] += r.data[i]; s[1] += r.data[i + 1]; s[2] += r.data[i + 2]; z++; }
  }
  return s.map((v) => v / z);
};
/** sRGB (0–255) → CIE-Lab (D65) */
function lab([r, g, b]) {
  const f = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  const [R, G, B] = [f(r), f(g), f(b)];
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * h(Y) - 16, 500 * (h(X) - h(Y)), 200 * (h(Y) - h(Z))];
}
/** Farbabstand ΔE (CIE76): ab ~2 sichtbar, ab ~10 deutlich verschieden */
const deltaE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Im Browser: kleinster Kontrast der Legendenpunkte (Rand oder Füllung, das Bessere) gegen ihren Hintergrund */
function kontrastVon() {
  const farbe = (s) => {
    let m = s.match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/);
    if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] === undefined ? 1 : +m[4]];
    m = s.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
    return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
  };
  const hinter = (el) => { for (let e = el; e; e = e.parentElement) { const c = farbe(getComputedStyle(e).backgroundColor); if (c[3] > 0.5) return c; } return [255, 255, 255, 1]; };
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const verh = (a, b) => { const [h, d] = [lum(a), lum(b)].sort((x, y) => y - x); return (h + 0.05) / (d + 0.05); };
  let min = Infinity;
  for (const i of document.querySelectorAll('.legende i')) {
    const bg = hinter(i.parentElement), st = getComputedStyle(i), r = farbe(st.borderTopColor), f = farbe(st.backgroundColor);
    const rand = [0, 1, 2].map((k) => r[k] * r[3] + bg[k] * (1 - r[3])); // Rand über dem Hintergrund
    min = Math.min(min, Math.max(verh(rand, bg), verh(f, bg)));
  }
  return { min };
}

// ---------- Feinnetz nie außerhalb der Grob-Form (rein in Node, ohne Browser) ----------
/**
 * Lädt kopf3d.ts/kopf3d-netz.ts direkt (Node entfernt die Typen selbst; Importe ohne Endung bekommen „.ts“)
 * und prüft je Eckpunkt von Großhirn, Kleinhirn und Hirnstamm: Abstand zur Körpermitte ≤ Abstand der
 * KOERPER-Form in derselben Richtung (+1e-6). Sonst träfe ein Tippen auf den sichtbaren Rand ins Leere.
 */
async function feinInnen() {
  const { registerHooks } = await import('node:module');
  registerHooks({ resolve: (s, k, weiter) => weiter(/^\.\.?\/.*kopf3d[\w-]*$/.test(s) ? s + '.ts' : s, k) });
  const { hirnTeile, feinModell } = await import('../src/lib/design/kopf3d-netz.ts');
  const pos = feinModell().hirn.position, aus = [];
  const einheit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
  let start = 0;
  for (const [name, { k, nu, nv }] of ['Großhirn', 'Kleinhirn', 'Hirnstamm'].map((n, i) => [n, hirnTeile()[i]])) {
    const c = k.mittelpunkt, achse = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((d, i) => Math.abs(k.form(d, Math.acos(d[1]), Math.atan2(d[0], d[2]))[i] - c[i]) || 1);
    let schlecht = 0, maxUeber = -Infinity;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const v = start + i * (nv + 1) + j, q = [0, 1, 2].map((x) => pos[v * 3 + x] - c[x]), r = Math.hypot(...q), u = q.map((x) => x / r);
      // Richtung d suchen, deren Formpunkt auf u liegt (Start: Gitterrichtung mit ihren Winkeln)
      let t = (Math.PI * i) / nu, f = (2 * Math.PI * j) / nv, d = [Math.sin(t) * Math.sin(f), Math.cos(t), Math.sin(t) * Math.cos(f)], R = 0;
      for (let n = 0; n < 60; n++) {
        const p = k.form(d, t, f), w0 = p.map((x, a) => x - c[a]); R = Math.hypot(...w0); const w = w0.map((x) => x / R);
        if (1 - (w[0] * u[0] + w[1] * u[1] + w[2] * u[2]) < 1e-13) break;
        const a = einheit(u.map((x, m) => x / achse[m])), b = einheit(w.map((x, m) => x / achse[m]));
        d = einheit(d.map((x, m) => x + a[m] - b[m])); t = Math.acos(Math.max(-1, Math.min(1, d[1]))); f = Math.atan2(d[0], d[2]);
      }
      maxUeber = Math.max(maxUeber, r - R);
      if (r > R + 1e-6) schlecht++;
    }
    aus.push({ name, schlecht, anz: (nu + 1) * (nv + 1), maxUeber });
    start += (nu + 1) * (nv + 1);
  }
  return aus;
}

const PORT = 5255, URL = `http://127.0.0.1:${PORT}/`;
const CSP = "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'";
const DATEI = path.join(os.tmpdir(), 'kopf3d-gl.json');
let BAU = process.argv[2];
const eigenerBau = !BAU; // nur einen selbst angelegten Test-Bau am Ende wieder löschen
if (!BAU) {
  BAU = path.join(os.tmpdir(), 'kopf3d-gl-bau');
  console.log('Test-Bau (VITE_TEST=1) …');
  execSync(`npx vite build --outDir "${BAU}" --emptyOutDir`, { cwd: '..', env: { ...process.env, VITE_TEST: '1' }, stdio: 'ignore' });
}
fs.mkdirSync('bilder', { recursive: true });

let server = null;
/** Testserver mit leerem, eingerichtetem Konto starten (modus/kontrast fürs Thema) */
async function starten(modus = 'hell', kontrast = false) {
  if (server) { server.kill(); await new Promise((r) => setTimeout(r, 300)); }
  fs.writeFileSync(DATEI, JSON.stringify([{ id: 'e1', art: 'einstellungen', eingabe: '2026-11-01T08:00:00.000Z', benutzer_id: 'b-test',
    inhalt: { eingerichtet: true, design: 'H', modus, kontrast, eingabeart: 'reihe', reiheEingefuehrt: true, figur: 'frau' } }]));
  server = spawn(process.execPath, ['attrappe.mjs', BAU, DATEI, String(PORT)], { stdio: 'ignore' });
  for (;;) { try { if ((await fetch(URL + 'api/ich')).ok) return; } catch {} await new Promise((r) => setTimeout(r, 200)); }
}

const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
const warte = (p, ms) => p.waitForTimeout(ms);
const zweiBilder = (p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

/** Neue Seite mit CSP-Kopf (wie der echte Server); vorbereiten = Init-Skript/Route vor dem Laden */
async function seite(vorbereiten) {
  const ctx = await b.newContext({ viewport: { width: 1100, height: 1000 } });
  const p = await ctx.newPage();
  p.fehler = []; p.csp = [];
  p.on('pageerror', (e) => p.fehler.push(e.message));
  p.on('console', (m) => { if (/Content Security Policy|Too many active WebGL/i.test(m.text())) p.csp.push(m.text()); });
  await p.route('**/*', async (r) => {
    const antwort = await r.fetch();
    await r.fulfill({ response: antwort, headers: { ...antwort.headers(), 'content-security-policy': CSP } });
  });
  if (vorbereiten) await vorbereiten(p);
  return p;
}
/** Zur Kopf-Seite mit dem 3D-Modell (Doku → 🧠 Kopfschmerzen) */
async function zumKopf(p, erstesMal = true) {
  if (erstesMal) { await p.goto(URL); await p.locator('nav.nav').waitFor(); }
  await p.locator('nav.nav button', { hasText: 'Doku' }).click(); await warte(p, 300);
  await p.getByRole('button', { name: /Kopfschmerzen/ }).click();
  await p.locator('.buehne').waitFor(); await p.locator('.buehne').scrollIntoViewIfNeeded();
}
/** Warten, bis der Modus feststeht (nicht mehr „laden“) */
async function modusAb(p, ms = 6000) {
  await p.waitForFunction(() => window.__kopf3d && window.__kopf3d.modus() !== 'laden', null, { timeout: ms }).catch(() => {});
  return p.evaluate(() => window.__kopf3d?.modus());
}

console.log('\nFeinnetz innerhalb der Grob-Form');
for (const e of await feinInnen())
  pruef(e.schlecht === 0, `${e.name}: ${e.anz - e.schlecht}/${e.anz} Eckpunkte innerhalb (größter Abstand zur Grob-Form ${e.maxUeber.toExponential(1)})`);

await starten();

// ---------- 1. WebGL läuft, Treffer gleich wie beim 2D-Maler ----------
console.log('\nWebGL und Treffer');
let p = await seite();
await zumKopf(p);
pruef((await modusAb(p)) === 'gl', 'Modus „gl“ (WebGL2 mit SwiftShader)');
const SICHTEN = [['Vorn', 0, 0], ['Rechts', -Math.PI / 2, 0], ['Oben', 0, Math.PI / 2.2], ['Schräg', -0.6, 0.15]];
for (const [name, d, n] of SICHTEN) {
  await p.evaluate(([d, n]) => window.__kopf3d.ansicht(d, n), [d, n]); await zweiBilder(p);
  const e = await p.evaluate(() => {
    const k = window.__kopf3d, g = k.groesse(), gleich = (a, b) => (a && b ? a.mitte.join() === b.mitte.join() : a === b);
    let innen = 0, innenOk = 0, alle = 0, alleOk = 0;
    for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) {
      const x = g * (0.12 + (0.76 * i) / 14), y = g * (0.08 + (0.84 * j) / 14);
      const z = k.treffer2d(x, y), gl = k.treffer(x, y);
      const ok = gl ? (z && gl.mitte.join() === z.mitte.join()) : !z;
      alle++; if (ok) alleOk++;
      // „innen“ = alle vier Nachbarn (±1,5 px) treffen dieselbe Fläche – also nicht an einer Kante
      if (z && [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].every(([a, c]) => gleich(k.treffer2d(x + a, y + c), z))) { innen++; if (ok) innenOk++; }
    }
    return { innen, innenOk, alle, alleOk };
  });
  pruef(e.innen >= 10 && e.innenOk === e.innen && e.alleOk / e.alle >= 0.97,
    `${name}: innen ${e.innenOk}/${e.innen}, gesamt ${e.alleOk}/${e.alle} (${((100 * e.alleOk) / e.alle).toFixed(1)} %)`);
}

// ---------- 1a. Greifen während Nachlauf, Abbruch, zweiter Finger ----------
console.log('\nZiehen und Nachlauf');
{
  const z = await p.evaluate(async () => {
    const k = window.__kopf3d, c = document.querySelector('canvas.k3d-2d'), r = c.getBoundingClientRect();
    const mx = r.left + r.width / 2, my = r.top + r.height / 2;
    // Zeiger-Ereignis künstlich auslösen (blubbert wie ein echtes)
    const ev = (art, x, id = 1) => c.dispatchEvent(new PointerEvent(art, { clientX: x, clientY: my, pointerId: id, pointerType: 'mouse', bubbles: true, isPrimary: id === 1 }));
    const bild = () => new Promise((a) => requestAnimationFrame(() => a()));
    const ms = (t) => new Promise((a) => setTimeout(a, t));
    const d = () => k.lage().drehung;
    k.ansicht(0, 0);
    // a) Schwung geben und loslassen → Nachlauf läuft
    ev('pointerdown', mx); ev('pointermove', mx + 20); ev('pointermove', mx + 40); ev('pointerup', mx + 40);
    await bild(); await bild();
    const lief = d() !== 40 / 110;
    // b) Im Nachlauf greifen und im selben Bild ziehen: Drehung = Greiflage + Ziehweg (kein Aufaddieren)
    ev('pointerdown', mx); const d0 = d(); ev('pointermove', mx + 11);
    await ms(200);
    const d1 = d(), soll = d0 + 11 / 110;
    ev('pointerup', mx + 11); // Finger stand > 80 ms → kein Nachlauf
    await ms(300);
    const d2 = d();
    // c) Abbruch (pointercancel) mit Schwung: auch nach „Seite wieder sichtbar“ kein Geister-Nachlauf
    ev('pointerdown', mx); ev('pointermove', mx + 20); ev('pointermove', mx + 40); ev('pointercancel', mx + 40);
    const d3 = d(); document.dispatchEvent(new Event('visibilitychange')); await ms(300);
    const d4 = d();
    // d) Zweiter Finger wird ignoriert
    ev('pointerdown', mx, 1); const d5 = d(); ev('pointerdown', mx + 50, 2); ev('pointermove', mx + 90, 2); await bild();
    const d6 = d(); ev('pointercancel', mx, 1);
    return { lief, d0, d1, soll, d2, d3, d4, d5, d6 };
  });
  pruef(z.lief, 'Nachlauf nach Schwung läuft');
  pruef(Math.abs(z.d1 - z.soll) < 1e-9, `Greifen im Nachlauf: Drehung folgt nur dem Finger (Abweichung ${Math.abs(z.d1 - z.soll).toExponential(1)})`);
  pruef(z.d2 === z.d1, 'nach Loslassen ohne Schwung bleibt die Drehung stehen (kein Zittern/Weiterdrehen)');
  pruef(z.d4 === z.d3, 'nach Abbruch (pointercancel) kein späterer Nachlauf');
  pruef(z.d6 === z.d5, 'zweiter Finger dreht nicht mit');
  await p.evaluate(() => window.__kopf3d.ansicht(-0.6, 0.15));
}

// ---------- 1b. Bild, Farben, Leistung (B2) ----------
console.log('\nBild und Farben');
const REG = await p.evaluate(() => [...document.querySelectorAll('.legende span')].map((s) => [s.textContent.trim(), getComputedStyle(s.querySelector('i')).backgroundColor]));
const proben = {}; // Bereich → Lab-Werte aus dem gerenderten Bild
for (const [name, d, n] of [['Schräg', -0.6, 0.15], ['Rechts', -Math.PI / 2, 0], ['Hinten', Math.PI, 0], ['Vorn', 0, 0]]) {
  await p.evaluate(([d, n]) => window.__kopf3d.ansicht(d, n), [d, n]); await zweiBilder(p);
  const png = await p.locator('.buehne').screenshot();
  if (name === 'Rechts') fs.writeFileSync('bilder/kopf3d-gl-rechts.png', png);
  // Bildpunkte mitten in einem Bereich (±4 px gleicher Bereich, WebGL-Treffer = 2D-Treffer)
  const punkte = await p.evaluate(() => {
    const k = window.__kopf3d, g = k.groesse(), aus = [];
    const bereich = (x, y) => { const t = k.treffer2d(x, y); return t ? t.name.split('– ')[1].split(/ (rechts|links|Mitte)/)[0] : null; };
    for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) {
      const x = g * (0.1 + (0.8 * i) / 39), y = g * (0.1 + (0.8 * j) / 39), b = bereich(x, y);
      if (b && [[-4, -4], [4, -4], [-4, 4], [4, 4]].every(([a, c]) => bereich(x + a, y + c) === b)) aus.push({ x, y, b });
    }
    return aus;
  });
  const roh = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const q of punkte) (proben[q.b] ??= []).push(lab(pixel(roh, q.x, q.y)));
  if (name === 'Hinten') {
    // Hülle unter dem Kleinhirn, links vom Hirnstamm: ein Drahtgitter gäbe dort viele scharfe Kanten
    const g = roh.info.width; let kanten = 0, alle = 0;
    for (let y = Math.round(g * 0.8); y < g * 0.88; y++) for (let x = Math.round(g * 0.32); x < g * 0.42; x++) {
      const h = (a, b) => pixel(roh, a, b).reduce((s, v) => s + v, 0);
      const lap = 4 * h(x, y) - h(x - 2, y) - h(x + 2, y) - h(x, y - 2) - h(x, y + 2);
      alle++; if (Math.abs(lap) > 24) kanten++;
    }
    pruef(kanten / alle < 0.02, `Kopfhülle glatt, keine Gitterlinien (${((100 * kanten) / alle).toFixed(1)} % Kantenpunkte)`);
  }
}
// Mittelwert je Bereich (Median je Kanal), mit der Legendenfarbe vergleichen
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const gemalt = Object.fromEntries(Object.entries(proben).map(([b, l]) => [b, [0, 1, 2].map((k) => median(l.map((x) => x[k])))]));
for (const [name, farbe] of REG) {
  const soll = lab(farbe.match(/\d+/g).slice(0, 3).map(Number)), ist = gemalt[name];
  const de = ist ? deltaE(ist, soll) : Infinity;
  pruef(de <= 20, `${name}: gemalt ↔ Legende ΔE ${de.toFixed(1)} (${proben[name]?.length ?? 0} Proben; Lab gemalt ${ist?.map((v) => v.toFixed(0)).join('/')}, Legende ${soll.map((v) => v.toFixed(0)).join('/')})`);
}
const dSK = deltaE(gemalt['Schläfenlappen'], gemalt['Kleinhirn']);
pruef(dSK >= 15, `Schläfenlappen und Kleinhirn im Bild unterscheidbar (ΔE ${dSK.toFixed(1)})`);

// Bild nicht leer, Kopfhülle als glatte Hülle (keine Gitterlinien)
await p.evaluate(() => window.__kopf3d.ansicht(-0.6, 0.15)); await zweiBilder(p);
const hellPng = await p.locator('.buehne').screenshot();
fs.writeFileSync('bilder/kopf3d-gl-hell.png', hellPng);
const bildGl = hellPng.toString('base64');
{
  const r = await sharp(hellPng).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const bg = pixel(r, 3, 3);
  let voll = 0;
  for (let y = 0; y < r.info.height; y += 2) for (let x = 0; x < r.info.width; x += 2) {
    const c = pixel(r, x, y); if (Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]) > 45) voll++;
  }
  const anteil = voll / ((r.info.width / 2) * (r.info.height / 2));
  pruef(anteil > 0.15, `Bild nicht leer (${(anteil * 100).toFixed(0)} % gefüllt)`);
}
const tempo = await p.evaluate(() => ({ netz: window.__kopf3d.info().netzMs, bild: window.__kopf3d.zeichenzeit(20) }));
pruef(tempo.netz < 150, `Feinnetze erstellt in ${tempo.netz.toFixed(0)} ms (Ziel < 150); Zeichnen ${tempo.bild.toFixed(1)} ms je Bild (SwiftShader = ohne Grafikkarte)`);
const kHell = await p.evaluate(kontrastVon);
pruef(kHell.min >= 3, `Legende hell: Punkt mit Rand gegen Hintergrund ≥ 3:1 (kleinster Wert ${kHell.min.toFixed(2)}:1)`);

// Deckung des Bildes: Gehirn-Umriss WebGL gegen 2D (gleiche Ansicht, Bildschirmfoto)

// ---------- 2. Markierung und gespeicherter Punkt ----------
console.log('\nMarkierung');
const ziel = await p.evaluate(() => {
  const k = window.__kopf3d, g = k.groesse();
  for (let j = 0; j < 30; j++) for (let i = 0; i < 30; i++) {
    const x = g * (0.3 + i * 0.013), y = g * (0.3 + j * 0.013), z = k.treffer2d(x, y);
    if (z && [[-3, -3], [3, -3], [-3, 3], [3, 3]].every(([a, c]) => k.treffer2d(x + a, y + c)?.mitte.join() === z.mitte.join())) return { x, y, ...z };
  }
});
const box = await p.locator('canvas.k3d-2d').boundingBox();
await p.mouse.click(box.x + ziel.x, box.y + ziel.y); await zweiBilder(p); await warte(p, 100);
const mark = await p.evaluate((name) => {
  const k = window.__kopf3d, c = document.querySelector('canvas.k3d-2d'), s = c.width / k.groesse();
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let sx = 0, sy = 0, anz = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] === 0xd8 && d[i + 1] === 0x51 && d[i + 2] === 0x3c) { sx += (i / 4) % c.width; sy += Math.floor(i / 4 / c.width); anz++; }
  return { soll: k.bildpunktVon(name), ist: anz ? { x: (sx / anz + 0.5) / s, y: (sy / anz + 0.5) / s } : null, punkt: k.punkt(name) };
}, ziel.name);
pruef(mark.ist && Math.hypot(mark.ist.x - mark.soll.x, mark.ist.y - mark.soll.y) <= 1,
  `Markierung ≤ 1 px am Bildpunkt (Abstand ${mark.ist ? Math.hypot(mark.ist.x - mark.soll.x, mark.ist.y - mark.soll.y).toFixed(2) : '–'} px)`);
pruef(mark.punkt && mark.punkt.join() === ziel.mitte.join(), `gespeicherter Punkt = Flächenmitte wie beim 2D-Weg (${ziel.name})`);
await p.evaluate(() => window.__kopf3d.ansicht(-0.6, 0.15));
// Kopfhülle/Markierung weg für den Vergleich: Punkt wieder entfernen, Hülle aus (ihr Randlicht ist kräftiger als im 2D-Maler)
await p.getByRole('button', { name: `${ziel.name} entfernen` }).click(); await zweiBilder(p);
await p.evaluate(() => window.__kopf3d.huelle(false)); await zweiBilder(p);
const glMaske = (await p.locator('.buehne').screenshot()).toString('base64');
await p.evaluate(() => window.__kopf3d.rueckfall()); await zweiBilder(p);
pruef((await p.evaluate(() => window.__kopf3d.modus())) === '2d', 'Rückfall per Testhaken → 2D');
const zdMaske = (await p.locator('.buehne').screenshot()).toString('base64');
const deck = await p.evaluate(async ([a, c]) => {
  // Bild über <img> laden (data: ist in der CSP für Bilder erlaubt, fetch nicht)
  const lade = async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode();
    const cv = new OffscreenCanvas(i.width, i.height), x = cv.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height).data; };
  const A = await lade(a), B = await lade(c), w = Math.round(Math.sqrt(A.length / 4));
  // Hintergrund am linken Rand in der Mitte (die Ecke oben links liegt außerhalb der runden Bühne)
  const o = (Math.round(w / 2) * w + 4) * 4, bg = [A[o], A[o + 1], A[o + 2]];
  const voll = (D, i) => Math.abs(D[i] - bg[0]) + Math.abs(D[i + 1] - bg[1]) + Math.abs(D[i + 2] - bg[2]) > 45;
  // Maske „gefüllt“, dann um 2 px abtragen: dünne Linien (Kopfhülle des 2D-Malers) fallen weg, Flächen bleiben
  const maske = (D) => {
    const m = new Uint8Array(D.length / 4), e = new Uint8Array(m.length);
    for (let i = 0; i < m.length; i++) m[i] = voll(D, i * 4) ? 1 : 0;
    for (let y = 2; y < w - 2; y++) for (let x = 2; x < w - 2; x++) {
      let ja = 1;
      for (let dy = -2; dy <= 2 && ja; dy++) for (let dx = -2; dx <= 2; dx++) if (!m[(y + dy) * w + x + dx]) { ja = 0; break; }
      e[y * w + x] = ja;
    }
    return e;
  };
  const MA = maske(A), MB = maske(B);
  let und = 0, oder = 0;
  for (let i = 0; i < MA.length; i++) { if (MA[i] && MB[i]) und++; if (MA[i] || MB[i]) oder++; }
  return und / oder;
}, [glMaske, zdMaske]);
pruef(deck >= 0.97, `Umriss WebGL deckt sich mit 2D (Überdeckung ${(deck * 100).toFixed(1)} %)`);
pruef(!p.fehler.length, 'keine Skriptfehler' + (p.fehler.length ? ': ' + p.fehler.join(' | ') : ''));
pruef(!p.csp.length, 'keine CSP-Verstöße' + (p.csp.length ? ': ' + p.csp.join(' | ') : ''));
await p.context().close();

// ---------- 3. Stille Rückfälle ----------
console.log('\nRückfälle');
const faelle = [
  ['WebGL2 abgeschaltet', (q) => q.addInitScript(() => { const alt = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, ...r) { return t === 'webgl2' ? null : alt.call(this, t, ...r); }; })],
  ['Programmteil lädt nicht', (q) => q.route('**/kopf3d-szene-*.js', (r) => r.abort())],
  ['Grafik verloren', null],
  ['kein erstes Bild nach 3 s', (q) => q.addInitScript(() => { window.__kopf3dKeinBild = true; })],
];
for (const [name, vor] of faelle) {
  p = await seite(vor);
  await zumKopf(p);
  if (name === 'Grafik verloren') {
    await modusAb(p);
    await p.evaluate(() => document.querySelector('canvas.k3d-gl').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await warte(p, 300);
  }
  if (name.startsWith('kein erstes')) { await warte(p, 1500); pruef((await p.evaluate(() => window.__kopf3d.modus())) === 'laden', '  nach 1,5 s noch „laden“ (2D malt solange)'); }
  const m = await modusAb(p, 5000);
  // Funktion bleibt: Tippen setzt weiter einen Punkt
  const z = await p.evaluate(() => { const k = window.__kopf3d, g = k.groesse(); return k.treffer2d(g * 0.5, g * 0.35) ? { x: g * 0.5, y: g * 0.35 } : null; });
  const bb = await p.locator('canvas.k3d-2d').boundingBox();
  await p.mouse.click(bb.x + z.x, bb.y + z.y); await warte(p, 200);
  const gesetzt = await p.locator('.gesetzt li').count();
  pruef(m === '2d' && gesetzt === 1 && !p.fehler.length, `${name} → „${m}“, Punkt gesetzt: ${gesetzt === 1 ? 'ja' : 'nein'}${p.fehler.length ? ', Fehler: ' + p.fehler.join(' | ') : ''}`);
  await p.context().close();
}

// ---------- 4. Zehnmal öffnen und schließen: kein wachsender Grafikspeicher ----------
console.log('\nÖffnen/Schließen');
p = await seite();
const zahlen = [];
for (let i = 0; i < 10; i++) {
  await zumKopf(p, i === 0);
  await modusAb(p);
  zahlen.push(await p.evaluate(() => ({ m: window.__kopf3d.modus(), info: window.__kopf3d.info(), lebend: window.__kopf3d.lebend() })));
  await p.locator('nav.nav button', { hasText: 'Hallo' }).first().click(); await warte(p, 300);
}
const lebendDanach = await p.evaluate(() => window.__kopf3d.lebend());
pruef(zahlen.every((z) => z.m === 'gl' && z.lebend === 1 && z.info.geometrien === zahlen[0].info.geometrien),
  `10× offen: immer gl, 1 Szene, Geometrien ${[...new Set(zahlen.map((z) => z.info?.geometrien))].join('/')}; danach ${lebendDanach} Szenen`);
pruef(lebendDanach === 0 && !p.csp.length, 'nach dem Schließen alles freigegeben, keine Warnung „zu viele WebGL-Kontexte“');
await p.context().close();

// ---------- 5. Bilder je Thema ----------
console.log('\nThemen');
for (const [modus, kontrast, datei] of [['dunkel', false, 'dunkel'], ['hell', true, 'kontrast']]) {
  await starten(modus, kontrast);
  p = await seite();
  await zumKopf(p);
  const m = await modusAb(p);
  await p.locator('.buehne').screenshot({ path: `bilder/kopf3d-gl-${datei}.png` });
  pruef(m === 'gl' && !p.fehler.length, `Bild ${datei}: bilder/kopf3d-gl-${datei}.png`);
  const k = await p.evaluate(kontrastVon);
  pruef(k.min >= 3, `Legende ${datei}: Punkt mit Rand gegen Hintergrund ≥ 3:1 (kleinster Wert ${k.min.toFixed(2)}:1)`);
  await p.context().close();
}

await b.close(); server.kill();
// Aufräumen: Daten-Datei und selbst angelegten Test-Bau löschen (Server erst beenden, sonst sind Dateien gesperrt)
await new Promise((r) => setTimeout(r, 300));
fs.rmSync(DATEI, { force: true });
if (eigenerBau) fs.rmSync(BAU, { recursive: true, force: true });
console.log(fehler ? `\n${fehler} FEHLER` : '\nALLE PRÜFUNGEN BESTANDEN');
process.exit(fehler ? 1 : 0);
