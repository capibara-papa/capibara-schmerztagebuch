// pdfbild.mjs – zeichnet die ersten Seiten eines PDFs als Bild (nur zum Ansehen in Tests; pdf.js, Apache-2.0)
// Aufruf: node pdfbild.mjs <datei.pdf> <ausgabe-vorsilbe> [seiten=2]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [datei, aus, seitenText = '2'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage({ viewport: { width: 900, height: 1200 } });
await p.setContent('<html><body style="margin:0;background:#fff"><canvas id="c"></canvas></body></html>');
await p.addScriptTag({ type: 'module', content: `
  import * as pdfjs from 'data:text/javascript;base64,${fs.readFileSync('node_modules/pdfjs-dist/build/pdf.min.mjs').toString('base64')}';
  pdfjs.GlobalWorkerOptions.workerSrc = 'data:text/javascript;base64,${fs.readFileSync('node_modules/pdfjs-dist/build/pdf.worker.min.mjs').toString('base64')}';
  window.zeichnen = async (b64, nr) => {
    const daten = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const doc = await pdfjs.getDocument({ data: daten }).promise;
    const seite = await doc.getPage(nr);
    const vp = seite.getViewport({ scale: 1.5 });
    const c = document.getElementById('c'); c.width = vp.width; c.height = vp.height;
    await seite.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    return doc.numPages;
  };` });
await p.waitForFunction(() => typeof window.zeichnen === 'function');
const b64 = fs.readFileSync(datei).toString('base64');
for (let nr = 1; nr <= Number(seitenText); nr++) {
  const anzahl = await p.evaluate(([d, n]) => window.zeichnen(d, n), [b64, nr]);
  await p.locator('#c').screenshot({ path: `${aus}-${nr}.png` });
  if (nr >= anzahl) break;
}
await b.close();
