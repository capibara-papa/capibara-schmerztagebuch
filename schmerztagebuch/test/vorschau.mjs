// vorschau.mjs – Handy-Vorschau auf dem PC (Wunsch 22.11.2026): http://localhost:5300
//
// Zeigt die aktuelle App (Ordner dist) mit ERFUNDENEN Daten in einem iPhone- und einem iPad-Rahmen nebeneinander.
// Nach jedem neuen Bauen („npx vite build“) lädt die Vorschau von selbst neu.
//   • Port 5300: die Seite mit den Geräte-Rahmen
//   • Port 5301: die App selbst (Test-Server attrappe.mjs, nie echte Daten)
// Start: Doppelklick auf test\vorschau.cmd   (oder: node vorschau.mjs im Ordner test)
// Beenden: Fenster schließen bzw. Strg+C.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
process.chdir(HIER);
const RAHMEN_PORT = 5300, APP_PORT = 5301;
const DIST = path.resolve(HIER, '..', 'dist');

// ---------- Beispieldaten: 3 Wochen Vorgeschichte + Blutzucker/Blutdruck + bekannte PZN ----------
execFileSync('python', ['vorgeschichte.py', 'vorschau.json', new Date().toISOString().slice(0, 10)]);
const daten = JSON.parse(fs.readFileSync('vorschau.json', 'utf-8'));
const tag = 86_400_000;
for (let i = 13; i >= 0; i--) {
  const t = new Date(Date.now() - i * tag); t.setHours(7, 30, 0, 0);
  const iso = t.toISOString();
  daten.push({ id: `vorschau-vital-${i}`, art: 'vitalwert', eingabe: iso, ereignis: iso, benutzer_id: 'b-test', benutzer: 'test',
    // Mischung aus grünen, gelben und roten Werten, damit die Farbmarkierung in der Vorschau sichtbar ist
    inhalt: { zucker: [96, 118, 132, 151, 176, 205, 128, 64, 139, 122, 160, 110, 131, 145][i], sys: [118, 126, 134, 142, 128, 151, 136, 124, 164, 129, 138, 121, 133, 147][i],
      dia: [76, 80, 84, 88, 79, 94, 85, 78, 102, 81, 86, 77, 83, 92][i], puls: [64, 72, 58, 81, 104, 69, 75, 66, 112, 70, 63, 77, 68, 74][i] } });
  daten.push({ id: `vorschau-kg-${i}`, art: 'vitalwert', eingabe: iso, ereignis: iso, benutzer_id: 'b-test', benutzer: 'test', inhalt: { gewicht: Math.round((71.8 - i * 0.15) * 10) / 10 } });
  // Insulin: morgens kurz wirksam, abends lang wirksam
  const abends = new Date(t); abends.setHours(21, 0, 0, 0);
  daten.push({ id: `vorschau-ins-k-${i}`, art: 'vitalwert', eingabe: iso, ereignis: iso, benutzer_id: 'b-test', benutzer: 'test', inhalt: { insulin: 6 + (i % 4), sorte: 'kurz wirksam' } });
  daten.push({ id: `vorschau-ins-l-${i}`, art: 'vitalwert', eingabe: abends.toISOString(), ereignis: abends.toISOString(), benutzer_id: 'b-test', benutzer: 'test', inhalt: { insulin: 18, sorte: 'lang wirksam' } });
}
daten.push({ id: 'vorschau-pzn-1', art: 'pzn', eingabe: new Date().toISOString(), benutzer_id: 'b-test', inhalt: { pzn: '04100218', name: 'IBUFLAM akut 400 mg Filmtabletten', staerke: '400 mg' } });
fs.writeFileSync('vorschau.json', JSON.stringify(daten));

// ---------- App-Server ----------
const app = spawn(process.execPath, ['attrappe.mjs', DIST, 'vorschau.json', String(APP_PORT)], { stdio: 'inherit' });
process.on('exit', () => app.kill());
process.on('SIGINT', () => process.exit());

// ---------- Rahmen-Seite ----------
const stand = () => { try { return String(fs.statSync(path.join(DIST, 'index.html')).mtimeMs); } catch { return '0'; } };
const SEITE = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Schmerztagebuch – Handy-Vorschau</title>
<style>
  body { margin: 0; font: 15px system-ui, sans-serif; background: #2b2f2a; color: #eee; }
  header { display: flex; gap: 12px; align-items: center; justify-content: center; flex-wrap: wrap; padding: 10px; }
  header button, header select { font: inherit; padding: 6px 12px; border-radius: 8px; border: 1px solid #777; background: #3a3f39; color: #eee; cursor: pointer; }
  main { display: flex; gap: 36px; justify-content: center; align-items: flex-start; flex-wrap: wrap; padding: 10px 20px 40px; }
  figure { margin: 0; text-align: center; }
  figcaption { margin-bottom: 8px; color: #bbb; }
  .geraet { position: relative; background: #111; border-radius: 54px; padding: 14px; box-shadow: 0 20px 60px rgba(0,0,0,.5), inset 0 0 0 2px #444; }
  .geraet.ipad { border-radius: 36px; padding: 22px; }
  .geraet iframe { display: block; border: 0; border-radius: 42px; background: #fff; transform-origin: 0 0; }
  .geraet.ipad iframe { border-radius: 18px; }
  .insel { position: absolute; top: 24px; left: 50%; transform: translateX(-50%); width: 110px; height: 30px; border-radius: 20px; background: #000; z-index: 2; pointer-events: none; }
  .huelle { overflow: hidden; border-radius: 42px; background: #F4F8EA; }
  /* Statusleiste wie am echten iPhone (22.11.2026): die Seite beginnt darunter – vorher lag der Seitentitel
     unter der Kamera-Aussparung, was es am echten Gerät im Browser so nicht gibt */
  .statusleiste { display: flex; justify-content: space-between; align-items: center; padding: 0 34px; box-sizing: border-box;
    font: 600 15px system-ui, sans-serif; color: #1d1d1f; }
  .ipad .huelle { border-radius: 18px; }
  small { color: #999; }
</style></head><body>
<header>
  <strong>📱 Schmerztagebuch – Vorschau</strong>
  <button onclick="neu()">↻ Neu laden</button>
  <label><input type="checkbox" id="quer" onchange="aufbauen()"> iPad quer</label>
  <small>Erfundene Daten · lädt nach jedem Bauen von selbst neu</small>
</header>
<main id="geraete"></main>
<script>
  const APP = 'http://' + location.hostname + ':${APP_PORT}/';
  function geraet(name, w, h, faktor, klasse) {
    return '<figure><figcaption>' + name + ' (' + w + '×' + h + ')</figcaption><div class="geraet ' + klasse + '">'
      + (klasse === 'iphone' ? '<div class="insel"></div>' : '')
      + '<div class="huelle" style="width:' + w * faktor + 'px;height:' + h * faktor + 'px">'
      + (klasse === 'iphone' ? '<div class="statusleiste" style="height:' + 54 * faktor + 'px"><span>9:41</span><span>▂▄▆ 🔋</span></div>' : '')
      + '<iframe src="' + APP + '" allow="camera" style="width:' + w + 'px;height:' + (klasse === 'iphone' ? h - 54 : h) + 'px;transform:scale(' + faktor + ')"></iframe></div></div></figure>';
  }
  function aufbauen() {
    const quer = document.getElementById('quer').checked;
    document.getElementById('geraete').innerHTML = geraet('iPhone', 393, 852, 0.9, 'iphone')
      + (quer ? geraet('iPad quer', 1180, 820, 0.55, 'ipad') : geraet('iPad hoch', 820, 1180, 0.6, 'ipad'));
  }
  function neu() { for (const f of document.querySelectorAll('iframe')) f.src = f.src; }
  aufbauen();
  // Nach neuem Bauen automatisch neu laden
  let zuletzt = null;
  setInterval(async () => { try { const s = await (await fetch('/stand')).text(); if (zuletzt && s !== zuletzt) neu(); zuletzt = s; } catch {} }, 2000);
</script></body></html>`;

http.createServer((req, res) => {
  if (req.url === '/stand') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end(stand()); }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(SEITE);
}).listen(RAHMEN_PORT, () => console.log(`\nHandy-Vorschau: http://localhost:${RAHMEN_PORT}   (Beenden: Strg+C)\n`));
