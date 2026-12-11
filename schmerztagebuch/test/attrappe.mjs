// attrappe.mjs – Test-Server für die Oberfläche (nur auf dem PC, NIE echte Daten).
// Ersetzt attrappe.py: Der Python-Server brach unter Windows gelegentlich Verbindungen ab.
// Liefert die gebaute App aus (Ordner dist) und spielt die Schnittstelle /api des echten Servers nach:
//   GET  /api/ich    → angemeldeter Testbenutzer
//   GET  /api/daten  → alle gespeicherten Einträge
//   POST /api/daten  → {eintraege:[…]} speichern, Antwort {ergebnis:{id:"gespeichert"}}
// Einträge werden in einer JSON-Datei gemerkt, damit man mehrere „Tage“ durchspielen kann.
// Aufruf: node attrappe.mjs <dist-ordner> [<datendatei>] [<port>]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const [DIST_ROH, DATEI, PORT = '5199'] = process.argv.slice(2);
const DIST = path.resolve(DIST_ROH);
const BENUTZER = { id: 'b-test', name: 'test', rolle: 'betroffen', person_id: 'p-test' };
const DATEN = DATEI && fs.existsSync(DATEI) ? JSON.parse(fs.readFileSync(DATEI, 'utf-8')) : [];
const TYPEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

// Dieselbe Liste wie im echten Server (server/daten.go) – sonst fiele ein Tippfehler im Test nicht auf
const ERLAUBTE_ARTEN = new Set(['befinden', 'schmerz', 'beschwerde', 'anamnese', 'einstellungen', 'markierung', 'notiz', 'foto',
  'medikament', 'ausloeser', 'arztfrage', 'pzn', 'vitalwert', 'dokument']);
// Fotos (seit 23.11.2026 für Befunde): nur im Arbeitsspeicher, Name = SHA-256 wie beim echten Server
const FOTOS = new Map();
const json = (res, d, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(d)); };

http.createServer((req, res) => {
  const pfad = decodeURIComponent(req.url.split('?')[0]);
  if (pfad.startsWith('/api/ich')) return json(res, { benutzer: BENUTZER, vorname: 'Test', abmelden_minuten: 60, anmeldung: false });
  if (pfad.startsWith('/api/daten') && req.method === 'GET') return json(res, DATEN);
  if (pfad === '/api/foto' && req.method === 'POST') {
    const teile = [];
    req.on('data', (t) => teile.push(t));
    req.on('end', () => {
      const daten = Buffer.concat(teile), typ = req.headers['content-type'] ?? '';
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(typ)) return json(res, { fehler: 'Nur JPEG, PNG oder WebP.' }, 400);
      const sha = crypto.createHash('sha256').update(daten).digest('hex');
      FOTOS.set(sha, { typ, daten });
      json(res, { sha, typ, groesse: daten.length });
    });
    return;
  }
  if (pfad.startsWith('/api/foto/') && req.method === 'GET') {
    const f = FOTOS.get(pfad.slice('/api/foto/'.length));
    if (!f) return json(res, { fehler: 'nicht gefunden' }, 404);
    res.writeHead(200, { 'Content-Type': f.typ, 'Content-Length': f.daten.length }); return res.end(f.daten);
  }
  if (pfad.startsWith('/api/daten') && req.method === 'POST') {
    let roh = '';
    req.on('data', (t) => (roh += t));
    req.on('end', () => {
      const ergebnis = {};
      try {
        // Gleiche Grenzen wie server/daten.go + datenbank.go: höchstens 500 Einträge und 2 MB je Anfrage
        const liste = JSON.parse(roh).eintraege ?? [];
        if (Buffer.byteLength(roh) > 2 << 20 || !liste.length || liste.length > 500) return json(res, { fehler: 'Ungültige Anfrage.' }, 400);
        const bekannt = new Set(DATEN.map((e) => e.id));
        for (const e of liste) {
          if (bekannt.has(e.id)) { ergebnis[e.id] = 'bereits vorhanden'; continue; }
          if (!ERLAUBTE_ARTEN.has(e.art)) { ergebnis[e.id] = 'unbekannte Art'; continue; }
          // wie der echte Server: eine Korrektur muss einen vorhandenen Eintrag derselben Art ersetzen
          if (e.ersetzt && !DATEN.some((x) => x.id === e.ersetzt && x.art === e.art)) { ergebnis[e.id] = 'zu korrigierender Eintrag nicht gefunden'; continue; }
          // wie server/fotos.go: ein Befund darf nur auf hochgeladene Fotos verweisen
          if (e.art === 'dokument' && (e.inhalt?.seiten ?? []).some((x) => !FOTOS.has(x))) { ergebnis[e.id] = 'Seite nicht gefunden – bitte erneut hochladen'; continue; }
          DATEN.push({ ...e, benutzer_id: BENUTZER.id, benutzer: BENUTZER.name });
          ergebnis[e.id] = 'gespeichert';
        }
        if (DATEI) fs.writeFileSync(DATEI, JSON.stringify(DATEN));
      } catch (f) { return json(res, { fehler: String(f) }, 400); }
      json(res, { ergebnis });
    });
    return;
  }
  // Kurzinfo „aus dem Netz“ nachgespielt (der echte Server fragt die Wikipedia):
  //   Ibuprofen → gefunden, aber ohne „Wann nicht“ · Magnesium → keine Verbindung · sonst nicht gefunden
  // PZN-Suche wie server/pzn.go – feste Testantworten, kein Netz
  if (pfad.startsWith('/api/pzn')) {
    const nr = new URL(req.url, 'http://x').searchParams.get('nr') ?? '';
    const bekannt = { '04100218': ['IBUFLAM akut 400 mg Filmtabletten', '400 mg'], '01126111': ['PARACETAMOL ratiopharm 500 mg Tabletten', '500 mg'] }[nr];
    const suchseite = 'https://www.medizinfuchs.de/?params%5Bsearch%5D=' + nr;
    return json(res, bekannt ? { pzn: nr, gefunden: true, name: bekannt[0], staerke: bekannt[1], quelle: suchseite, suchseite } : { pzn: nr, gefunden: false, suchseite });
  }
  if (pfad.startsWith('/api/medinfo')) {
    const name = new URL(req.url, 'http://x').searchParams.get('name') ?? '';
    if (/ibuprofen/i.test(name)) return json(res, { gefunden: true, titel: 'Ibuprofen', adresse: 'https://de.wikipedia.org/wiki/Ibuprofen',
      wofuer: 'TEST-NETZ: Schmerztherapie bei Zahn- und Kopfschmerzen.', nebenwirkungen: 'TEST-NETZ: Sodbrennen, Übelkeit.',
      abgerufen: '2026-11-18T10:00:00Z', quelle: 'Wikipedia' });
    if (/magnesium/i.test(name)) return json(res, { fehler: 'Wikipedia gerade nicht erreichbar.' }, 502);
    return json(res, { gefunden: false });
  }
  if (pfad.startsWith('/api/')) return json(res, {});
  // Statische Dateien; unbekannte Pfade → index.html (wie der echte Server)
  let datei = path.resolve(DIST, '.' + pfad);
  if (!datei.startsWith(DIST)) datei = path.join(DIST, 'index.html'); // nichts außerhalb von dist ausliefern
  if (!fs.existsSync(datei) || !fs.statSync(datei).isFile()) datei = path.join(DIST, 'index.html');
  const inhalt = fs.readFileSync(datei);
  res.writeHead(200, { 'Content-Type': TYPEN[path.extname(datei)] ?? 'application/octet-stream', 'Content-Length': inhalt.length, 'Cache-Control': 'no-store' });
  res.end(inhalt);
}).listen(Number(PORT), '127.0.0.1');
