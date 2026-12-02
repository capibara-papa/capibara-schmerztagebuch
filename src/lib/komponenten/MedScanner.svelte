<!--
  MedScanner.svelte – Medikamentenpackung mit der Kamera scannen (Wunsch 22.11.2026).

  • Liest den viereckigen securPharm-Code (DataMatrix) oder den alten PZN-Strichcode (Code 39).
    Das Entschlüsseln macht die Bibliothek ZXing direkt im Browser (nichts geht dafür ins Netz).
  • Live-Kamera braucht eine sichere Verbindung (HTTPS). Über http gibt es einen Knopf zur sicheren Adresse
    und – immer – den Weg „Foto aufnehmen“ (die Handy-Kamera-App, klappt auch ohne HTTPS).
  • Aus dem Code: PZN, Charge, Verfallsdatum (packungscode.ts).
  • Bekannte PZN (eigene Liste) → sofort „Medikament genommen“ eintragen, ohne Rückfrage.
  • Unbekannte PZN → der Server sucht den Namen (medizinfuchs.de / aponeo.de, nur die PZN geht ins Netz),
    die App zeigt ihn, ein Tipp auf „Übernehmen“ speichert ihn in der eigenen Liste und trägt die Einnahme ein.
-->
<script lang="ts">
  import { onDestroy, tick } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import { BrowserMultiFormatReader, MultiFormatReader, BinaryBitmap, HybridBinarizer, HTMLCanvasElementLuminanceSource,
    DecodeHintType, BarcodeFormat } from '@zxing/library';
  import { packungscodeLesen, abgelaufen, type Packungscode } from '../scanner/packungscode';
  import { pznListe, neu } from '../daten/speicher.svelte';
  import { api } from '../api.svelte';

  export interface ScanErgebnis { name: string; staerke?: string; code: Packungscode }
  interface Props { gefunden: (r: ScanErgebnis) => void; schliessen: () => void }
  let { gefunden, schliessen }: Props = $props();

  interface PznAntwort { pzn: string; gefunden: boolean; name?: string; staerke?: string; quelle?: string; suchseite: string }

  type Zustand = 'start' | 'kamera' | 'suche' | 'vorschlag' | 'unbekannt';
  let zustand: Zustand = $state('start');
  let hinweis = $state('');
  let code: Packungscode | null = $state(null);
  let antwort: PznAntwort | null = $state(null);
  let eigenerName = $state('');           // nur, wenn auch im Netz nichts gefunden wurde
  let video: HTMLVideoElement | undefined = $state();

  // Nur die beiden Code-Arten, die auf Arzneimittelpackungen stehen → schneller und weniger Fehlerkennungen
  const hinweise = new Map<DecodeHintType, unknown>([
    [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.DATA_MATRIX, BarcodeFormat.CODE_39]],
    [DecodeHintType.TRY_HARDER, true],
  ]);
  const leser = new BrowserMultiFormatReader(hinweise, 250);   // nur für Fotos
  const bildLeser = new MultiFormatReader();                      // für die Live-Kamera (eigene Schleife)
  bildLeser.setHints(hinweise);
  let strom: MediaStream | null = null;
  let schleife: ReturnType<typeof setInterval> | undefined;
  const leinwand = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let runde = 0;

  /** Live-Kamera möglich? (iPhone/iPad: nur über https) */
  const kameraMoeglich = typeof window !== 'undefined' && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
  /** Gleiche Seite über https (Schmerztagebuch: http 8001 → https 8443) */
  const sichereAdresse = typeof window !== 'undefined' && location.protocol === 'http:' && location.port === '8001'
    ? `https://${location.hostname}:8443${location.pathname}` : '';

  /*
    Live-Kamera: eigene Schleife statt der fertigen der Bibliothek (die erkannte DataMatrix-Codes im Test nicht
    zuverlässig). Alle 200 ms ein Bild: abwechselnd das ganze Bild und der vergrößerte Zielrahmen (Mitte),
    denn kleine viereckige Codes erkennt ZXing besser, wenn sie einen größeren Teil des Bildes füllen.
  */
  function bildPruefen() {
    if (!video || !leinwand || video.readyState < 2 || !video.videoWidth) return;
    const ganz = runde++ % 2 === 0;
    const anteil = ganz ? 1 : 0.6;
    const sw = video.videoWidth * anteil, sh = video.videoHeight * anteil;
    const sx = (video.videoWidth - sw) / 2, sy = (video.videoHeight - sh) / 2;
    const breite = Math.min(960, sw);
    leinwand.width = breite; leinwand.height = Math.round((breite * sh) / sw);
    leinwand.getContext('2d', { willReadFrequently: true })!.drawImage(video, sx, sy, sw, sh, 0, 0, leinwand.width, leinwand.height);
    try {
      const r = bildLeser.decode(new BinaryBitmap(new HybridBinarizer(new HTMLCanvasElementLuminanceSource(leinwand))));
      erkannt(r.getText());
    } catch { /* in diesem Bild kein Code – weiter */ }
  }

  async function kameraStarten() {
    hinweis = ''; zustand = 'kamera';
    await tick(); // warten, bis das <video> im Bild ist
    try {
      strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      video!.srcObject = strom;
      await video!.play();
      schleife = setInterval(bildPruefen, 200);
    } catch (e) {
      zustand = 'start';
      hinweis = (e as Error).name === 'NotAllowedError'
        ? 'Die Kamera wurde nicht erlaubt. Du kannst stattdessen ein Foto aufnehmen.'
        : 'Die Kamera ließ sich nicht starten. Du kannst stattdessen ein Foto aufnehmen.';
    }
  }

  function kameraStoppen() {
    clearInterval(schleife); schleife = undefined;
    strom?.getTracks().forEach((t) => t.stop()); strom = null;  // Kamera-Lämpchen aus
    try { leser.reset(); } catch { /* egal */ }
  }
  onDestroy(kameraStoppen);

  /** Foto (Kamera-App oder Bild) entschlüsseln */
  async function fotoGewaehlt(ev: Event) {
    const datei = (ev.currentTarget as HTMLInputElement).files?.[0];
    (ev.currentTarget as HTMLInputElement).value = '';
    if (!datei) return;
    hinweis = 'Foto wird gelesen …';
    const url = URL.createObjectURL(datei);
    try {
      const r = await leser.decodeFromImageUrl(url);
      erkannt(r.getText());
    } catch {
      hinweis = 'Auf dem Foto war kein Code zu erkennen. Bitte näher heran, scharf und ohne Spiegelung noch einmal.';
    } finally { URL.revokeObjectURL(url); }
  }

  /** Ein Code wurde gelesen */
  async function erkannt(text: string) {
    const c = packungscodeLesen(text);
    if (!c) { hinweis = 'Das ist kein Medikamenten-Code. Bitte den viereckigen Code oder den Strichcode mit „PZN“ ins Bild halten.'; return; }
    kameraStoppen();
    code = c;
    // 1) Schon in der eigenen Liste? → sofort eintragen
    const bekannt = pznListe.find((p) => p.pzn === c.pzn);
    if (bekannt) { gefunden({ name: bekannt.name, staerke: bekannt.staerke, code: c }); schliessen(); return; }
    // 2) Im Netz nachschlagen (nur die PZN)
    zustand = 'suche'; hinweis = '';
    try {
      antwort = await api<PznAntwort>(`pzn?nr=${c.pzn}`);
    } catch {
      antwort = { pzn: c.pzn, gefunden: false, suchseite: `https://www.medizinfuchs.de/?params%5Bsearch%5D=${c.pzn}` };
    }
    zustand = antwort.gefunden ? 'vorschlag' : 'unbekannt';
  }

  /** „Übernehmen“: Name in die eigene Liste und Einnahme eintragen */
  function uebernehmen(name: string, staerke?: string) {
    if (!code || !name.trim()) return;
    neu('pzn', { pzn: code.pzn, name: name.trim(), ...(staerke ? { staerke } : {}) });
    gefunden({ name: name.trim(), staerke, code });
    schliessen();
  }

  function abbrechen() { kameraStoppen(); schliessen(); }
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') abbrechen(); }} />

<div class="schleier" transition:fade={{ duration: 150 }} role="presentation" onclick={(e) => { if (e.target === e.currentTarget) abbrechen(); }}>
  <div class="karte fenster" role="dialog" aria-modal="true" aria-labelledby="sc-titel" transition:scale={{ start: 0.96, duration: 160 }}>
    <h2 id="sc-titel">📷 Packung scannen</h2>

    {#if zustand === 'start' || zustand === 'kamera'}
      {#if zustand === 'kamera'}
        <div class="sucher">
          <!-- svelte-ignore a11y_media_has_caption -->
          <video bind:this={video} playsinline muted></video>
          <div class="rahmen" aria-hidden="true"></div>
        </div>
        <p class="leise klein">Den viereckigen Code auf der Packung in den Rahmen halten – er wird von selbst erkannt.</p>
      {:else}
        <p class="leise">Halte die Packung vor die Kamera. Erkannt wird der kleine viereckige Code (securPharm) oder der Strichcode mit „PZN“.</p>
        {#if kameraMoeglich}
          <button class="haupt breit" onclick={kameraStarten}>📷 Kamera starten</button>
        {:else if sichereAdresse}
          <p class="klein">Die Live-Kamera geht nur über die sichere Adresse.</p>
          <a class="knopf haupt breit" href={sichereAdresse}>🔒 Sichere Adresse öffnen</a>
        {/if}
      {/if}
      <!-- Weg ohne Live-Kamera: Foto mit der Kamera-App (klappt auch über http) -->
      <label class="knopf zweit breit foto">
        📸 Foto aufnehmen
        <input type="file" accept="image/*" capture="environment" onchange={fotoGewaehlt} />
      </label>
    {:else if zustand === 'suche'}
      <p>PZN {code?.pzn} gefunden – Name wird gesucht …</p>
    {:else if zustand === 'vorschlag' && antwort}
      <p class="leise klein">PZN {antwort.pzn}</p>
      <p class="name">{antwort.name}</p>
      {#if antwort.staerke}<p class="leise">Stärke: {antwort.staerke}</p>{/if}
      <button class="haupt breit" onclick={() => uebernehmen(antwort!.name!, antwort!.staerke)}>✓ Übernehmen</button>
      <a class="klein" href={antwort.quelle ?? antwort.suchseite} target="_blank" rel="noopener noreferrer">Auf der Suchseite ansehen ↗</a>
    {:else if zustand === 'unbekannt' && antwort}
      <p>PZN <strong>{antwort.pzn}</strong> wurde im Netz nicht gefunden.</p>
      <a class="knopf zweit breit" href={antwort.suchseite} target="_blank" rel="noopener noreferrer">🔎 Suchseite mit der PZN öffnen ↗</a>
      <p class="leise klein">Nur falls dort auch nichts steht: Name einmal selbst eintragen – danach kennt die App ihn.</p>
      <input bind:value={eigenerName} placeholder="Name des Medikaments" aria-label="Name des Medikaments" />
      <button class="haupt breit" disabled={!eigenerName.trim()} onclick={() => uebernehmen(eigenerName)}>Übernehmen</button>
    {/if}

    {#if code && (code.charge || code.verfall)}
      <p class="leise klein">{#if code.charge}Charge {code.charge}{/if}{#if code.charge && code.verfall}{' · '}{/if}{#if code.verfall}verwendbar bis {code.verfall}{/if}</p>
      {#if abgelaufen(code)}<p class="warnung" role="alert">⚠ Das Verfallsdatum ist überschritten.</p>{/if}
    {/if}
    {#if hinweis}<p class="hinweis" role="status">{hinweis}</p>{/if}
    <button class="zweit" onclick={abbrechen}>Abbrechen</button>
  </div>
</div>

<style>
  .schleier { position: fixed; inset: 0; z-index: 45; background: rgba(0, 0, 0, 0.45); display: flex; align-items: center; justify-content: center; padding: 16px; }
  .fenster { width: 100%; max-width: 440px; max-height: calc(100vh - 32px); overflow: auto; display: grid; gap: 10px; justify-items: center; text-align: center; }
  .fenster h2, .fenster p { margin: 0; }
  .breit { width: 100%; }
  .sucher { position: relative; width: 100%; aspect-ratio: 4 / 3; border-radius: 14px; overflow: hidden; background: #000; }
  .sucher video { width: 100%; height: 100%; object-fit: cover; }
  /* Zielrahmen in der Mitte */
  .rahmen { position: absolute; inset: 22% 28%; border: 3px solid rgba(255, 255, 255, 0.9); border-radius: 12px; box-shadow: 0 0 0 999px rgba(0, 0, 0, 0.25); }
  .knopf { display: flex; align-items: center; justify-content: center; min-height: 48px; border-radius: 12px; text-decoration: none; font-weight: 500; cursor: pointer; box-sizing: border-box; }
  .knopf.haupt { background: var(--akzent); color: var(--auf-akzent); }
  .knopf.zweit { border: 1.5px solid var(--blau); color: var(--blau); }
  .foto input { display: none; }
  .name { font-size: 1.15rem; font-weight: 600; }
  .klein { font-size: 0.85rem; }
  .hinweis { color: var(--text); background: color-mix(in srgb, var(--blau) 12%, transparent); padding: 8px 12px; border-radius: 10px; }
  .warnung { color: #B3261E; font-weight: 600; }
  input { width: 100%; min-height: 46px; border-radius: 12px; padding: 0 12px; font: inherit; color: var(--text); box-sizing: border-box;
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); }
</style>
