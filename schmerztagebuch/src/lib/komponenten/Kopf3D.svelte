<!--
  Kopf3D.svelte – drehbares 3D-Modell von Kopf und Gehirn für Kopfschmerzen.
  • Mit dem Finger (oder der Maus) ziehen = drehen (mit sanftem Nachlauf); Knöpfe fahren feste Blickrichtungen an.
  • Antippen einer Stelle am Gehirn setzt den Schmerzpunkt; die Stelle wird wie jede andere
    Körperstelle in die Auswahl übernommen und mit genauem Ort gespeichert (siehe kopf3d.ts).
  • Gemalt wird mit der Grafikkarte (three.js, kopf3d-szene.ts, wird erst bei Sichtbarkeit geladen).
    Geht das nicht (kein WebGL2, Laden scheitert, Grafik verloren, kein Bild nach 3 s), malt still der
    bisherige 2D-Maler weiter – gleiche Lage, gleiche Treffer. Alles im Gerät, kein Internet.
  • Legende: Pastell-Farbpunkt mit dunklem Rand + dunkler Text (gut lesbar, auch im Dunkel-/Kontrastmodus).
  Reine Zeichnung zum Zeigen einer Stelle – keine Diagnose, keine Bewertung.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { szene, trifft, stellenName, bildpunkt, punkte3d, REGIONEN, type Bildflaeche, type Flaeche, type V3 } from '../design/kopf3d';
  import type { Kopf3DSzene } from '../design/kopf3d-szene';
  import { bewegung, testhakenSetzen, type Lage } from '../design/kopf3d-bewegung';

  interface Props { auswahl: string[] }
  let { auswahl = $bindable([]) }: Props = $props();

  let drehung = $state(-0.6);   // um die Hochachse (0 = Blick aufs Gesicht)
  let neigung = $state(0.15);   // nach vorn/hinten gekippt
  let groesse = $state(360);
  let flaeche: HTMLCanvasElement | undefined = $state();   // 2D-Fläche (oben; Markierungen bzw. ganzer Rückfall-Maler)
  let glFlaeche: HTMLCanvasElement | undefined = $state(); // WebGL-Fläche (darunter)
  let modus: 'laden' | 'gl' | '2d' = $state('laden');     // beim Laden malt der 2D-Maler, damit nie etwas leer ist
  let dunkel = $state(false), kontrast = $state(false);
  let hinweis = $state('Ziehen zum Drehen · Antippen setzt den Punkt');
  let schwebt = $state(''); // Hirnbereich unter der Maus (wird hervorgehoben und benannt)

  // Bewegung (Ziehen, Nachlauf, Fahrt zu Blickrichtungen) steckt in kopf3d-bewegung.ts
  const lage: Lage = { lesen: () => ({ drehung, neigung }), setzen: (d, n) => { drehung = d; neigung = n; } };
  const bew = bewegung(lage);

  // Blickrichtungen zum Anspringen
  const SICHTEN: [string, number, number][] = [
    ['Vorn', 0, 0], ['Rechts', -Math.PI / 2, 0], ['Links', Math.PI / 2, 0],
    ['Hinten', Math.PI, 0], ['Oben', 0, Math.PI / 2.2], ['Schräg', -0.6, 0.15],
  ];

  // Gesetzte Punkte dieses Modells (Name → Ort), für die Markierungen auf dem Bild
  const meine = $derived(auswahl.filter((n) => punkte3d[n]));

  let bild: Bildflaeche[] = [];
  let szene3d: Kopf3DSzene | null = null, glPx = 0, glWunsch = 0;

  /** 2D-Fläche auf Größe bringen und leeren */
  function vorbereiten(): CanvasRenderingContext2D | null {
    const c = flaeche?.getContext('2d');
    if (!flaeche || !c) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(groesse * dpr);
    // Größe nur bei Änderung setzen (Setzen leert und legt den Speicher neu an), sonst nur leeren
    if (flaeche.width !== w || flaeche.height !== w) { flaeche.width = w; flaeche.height = w; }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, w);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return c;
  }

  /** Gesetzte Punkte als rote Markierung (nur, wenn sie gerade vorn liegen) */
  function marken(c: CanvasRenderingContext2D) {
    for (const n of meine) {
      const p = bildpunkt(punkte3d[n], drehung, neigung, groesse);
      if (!p.vorn) continue;
      c.beginPath(); c.arc(p.x, p.y, 8, 0, 2 * Math.PI);
      c.fillStyle = '#D8513C'; c.strokeStyle = '#3B3A36'; c.lineWidth = 2;
      c.fill(); c.stroke();
    }
  }

  /** Bisheriger 2D-Maler (Rückfall und Ladezeit) */
  function flach() {
    const c = vorbereiten();
    if (!c) return;
    bild = szene(drehung, neigung, groesse);
    for (const b of bild) {
      c.beginPath();
      c.moveTo(b.punkte[0][0], b.punkte[0][1]);
      for (let i = 1; i < b.punkte.length; i++) c.lineTo(b.punkte[i][0], b.punkte[i][1]);
      c.closePath();
      c.fillStyle = b.farbe; c.strokeStyle = b.rand; c.lineWidth = 0.6;
      c.fill(); c.stroke();
      // Überfahrener Bereich: heller Schleier darüber
      if (schwebt && b.quelle?.region === schwebt) { c.fillStyle = 'rgba(107,151,190,0.40)'; c.fill(); }
    }
    marken(c);
  }

  /** Ein WebGL-Bild malen (höchstens eins je Bildwechsel) + Markierungen obendrauf */
  function glMalen() {
    glWunsch = 0;
    if (!szene3d) return;
    if (glPx !== groesse) { szene3d.groesse(groesse); glPx = groesse; }
    szene3d.thema({ dunkel, kontrast });
    szene3d.zeichnen(drehung, neigung, schwebt);
    const c = vorbereiten();
    if (c) marken(c);
  }

  /** Modell neu zeichnen – nur, wenn sich etwas geändert hat (Svelte ruft das bei Änderungen auf) */
  function malen() {
    void [drehung, neigung, schwebt, groesse, meine, dunkel, kontrast]; // Abhängigkeiten
    if (modus === 'gl') { glWunsch ||= requestAnimationFrame(glMalen); return; }
    flach();
  }
  $effect(malen);

  // ---------- WebGL laden (erst wenn sichtbar) und still auf 2D zurückfallen ----------
  let abgebaut = false, zeituhr = 0;
  let modul: typeof import('../design/kopf3d-szene') | null = null;

  /** Rückfall auf den 2D-Maler: Szene freigeben, 2D malt alles */
  function rueckfall() {
    clearTimeout(zeituhr);
    glFlaeche?.removeEventListener('webglcontextlost', rueckfall);
    if (glWunsch) { cancelAnimationFrame(glWunsch); glWunsch = 0; }
    const s = szene3d; szene3d = null;
    s?.freigeben();
    if (!abgebaut) modus = '2d';
  }

  async function starten() {
    zeituhr = window.setTimeout(rueckfall, 3000); // kein erstes Bild nach 3 s → 2D
    try {
      modul = await import('../design/kopf3d-szene'); // eigener Programmteil mit three.js
      if (abgebaut || modus === '2d' || !glFlaeche) return void rueckfall();
      szene3d = modul.erstellen(glFlaeche);          // wirft ohne WebGL2
      glFlaeche.addEventListener('webglcontextlost', rueckfall);
      requestAnimationFrame(() => {
        if (!szene3d) return;
        if (import.meta.env.VITE_TEST === '1' && (window as any).__kopf3dKeinBild) return; // Testschalter: Zeitlimit prüfen
        glMalen();
        clearTimeout(zeituhr);
        modus = 'gl';
      });
    } catch { rueckfall(); }
  }

  $effect(() => {
    abgebaut = false; // (neu) aufgebaut
    // Thema (hell/dunkel/Kontrast) aus den Merkmalen am Wurzelelement, wie die übrige Oberfläche
    const wurzel = document.documentElement;
    const lesen = () => { dunkel = wurzel.dataset.dunkel === 'ja'; kontrast = wurzel.dataset.kontrast === 'ja'; };
    lesen();
    const beob = new MutationObserver(lesen);
    beob.observe(wurzel, { attributes: true, attributeFilter: ['data-dunkel', 'data-kontrast'] });
    // Laden erst, wenn das Modell sichtbar wird
    const sicht = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { sicht.disconnect(); starten(); } });
    const f = untrack(() => flaeche); // nicht von flaeche abhängig machen (sonst Abbau/Neuaufbau)
    if (f) sicht.observe(f);
    const wach = () => bew.wecken();
    document.addEventListener('visibilitychange', wach);
    return () => {
      abgebaut = true; // Abbau: alles freigeben; kommt der Programmteil später, wird nichts mehr angehängt
      beob.disconnect(); sicht.disconnect(); document.removeEventListener('visibilitychange', wach);
      bew.stopp(); rueckfall();
    };
  });

  // ---------- Ziehen und Antippen ----------
  function runter(ev: PointerEvent) {
    if (!bew.runter(ev.clientX, ev.clientY, ev.pointerId)) return; // weiterer Finger: ignorieren
    try { (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId); } catch { /* Zeiger schon weg */ }
  }
  /** Modellfläche unter dem Bildpunkt (vorderste zuerst) – WebGL-Strahl oder 2D-Flächen */
  function flaecheAn(ev: PointerEvent): Flaeche | null {
    if (!flaeche) return null;
    const r = flaeche.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * groesse, y = ((ev.clientY - r.top) / r.height) * groesse;
    if (modus === 'gl' && szene3d) return szene3d.treffer(x, y);
    for (let i = bild.length - 1; i >= 0; i--) if (bild[i].quelle && trifft(bild[i], x, y)) return bild[i].quelle;
    return null;
  }

  function bewegen(ev: PointerEvent) {
    // Ohne Ziehen: nur anzeigen, welcher Bereich gerade unter der Maus liegt
    if (!bew.zieht) { if (ev.pointerType !== 'touch') schwebt = flaecheAn(ev)?.region ?? ''; return; }
    if (!bew.istZeiger(ev.pointerId)) return; // nur der erste Finger dreht
    bew.ziehen(ev.clientX, ev.clientY);
  }
  function hoch(ev: PointerEvent) {
    if (!bew.istZeiger(ev.pointerId)) return;
    if (!bew.hoch()) return; // war ein Drehvorgang (Nachlauf läuft)
    const f = flaecheAn(ev);
    if (f) setzen(stellenName(f), f.mitte);
    else hinweis = 'Daneben – bitte direkt auf das Gehirn tippen.';
  }

  /** Punkt setzen oder wieder entfernen */
  function setzen(name: string, ort: V3) {
    if (auswahl.includes(name)) {
      auswahl = auswahl.filter((x) => x !== name);
      hinweis = `${name.split('– ')[1]} wieder entfernt.`;
      return;
    }
    punkte3d[name] = ort;
    auswahl = [...auswahl, name];
    hinweis = `✓ ${name.split('– ')[1]} eingetragen.`;
  }

  /** Breite messen, damit das Modell auf jedem Gerät passt */
  function messen(el: HTMLDivElement) {
    const b = new ResizeObserver(() => (groesse = Math.max(240, Math.min(el.clientWidth, 460))));
    b.observe(el);
    return { destroy: () => b.disconnect() };
  }

  // ---------- Testhaken: nur in Test-Bauten (VITE_TEST=1), im normalen Bau entfernt Vite ihn ganz ----------
  if (import.meta.env.VITE_TEST === '1') testhakenSetzen({
    modus: () => modus, groesse: () => groesse, lage, springen: bew.springen,
    szene: () => szene3d, glFlaeche: () => glFlaeche, lebend: () => modul?.lebendeSzenen() ?? 0, rueckfall,
  });
</script>

<div class="k3d" use:messen>
  <div class="sichten" role="group" aria-label="Blickrichtung">
    {#each SICHTEN as [t, d, n]}
      <button onclick={() => bew.ansehen(d, n)}>{t}</button>
    {/each}
  </div>

  <!-- Bühne: WebGL-Bild unten, darüber die durchsichtige 2D-Fläche (Markierungen, Zeiger, Rückfall-Maler) -->
  <div class="buehne" style:width="{groesse}px" style:height="{groesse}px">
    {#if modus !== '2d'}<canvas class="k3d-gl" bind:this={glFlaeche} aria-hidden="true"></canvas>{/if}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <canvas class="k3d-2d" bind:this={flaeche} style:width="{groesse}px" style:height="{groesse}px"
            onpointerdown={runter} onpointermove={bewegen} onpointerup={hoch} onpointercancel={(ev) => bew.abbrechen(ev.pointerId)} onlostpointercapture={(ev) => bew.abbrechen(ev.pointerId)} onpointerleave={() => (schwebt = '')}
            aria-label="Drehbares Modell von Kopf und Gehirn. Punkte lassen sich auch in der Liste unten setzen."
    ></canvas>
  </div>

  <p class="hinweis" aria-live="polite">{schwebt || hinweis}</p>

  <!-- Legende: welche Farbe ist welcher Bereich? -->
  <p class="legende">
    {#each Object.entries(REGIONEN) as [name, farbe]}<span><i style:background={farbe}></i>{name}</span>{/each}
  </p>

  <!-- Gesetzte Punkte: auch ohne Tippen auf dem Bild wieder löschbar -->
  {#if meine.length}
    <ul class="gesetzt">
      {#each meine as n (n)}
        <li><span class="punkt"></span>{n.split('– ')[1]}
          <button aria-label="{n} entfernen" onclick={() => (auswahl = auswahl.filter((x) => x !== n))}>✕</button></li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .k3d { display: grid; gap: 8px; justify-items: center; }
  .buehne { position: relative; border-radius: 16px; overflow: hidden; background: color-mix(in srgb, var(--leise) 7%, var(--karte)); }
  canvas { display: block; touch-action: none; cursor: grab; }
  .k3d-gl { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .k3d-2d { position: relative; }
  canvas:active { cursor: grabbing; }
  .sichten { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .sichten button {
    min-height: 40px; padding: 0 12px; border-radius: 999px; cursor: pointer; font-size: 0.88rem; color: var(--text);
    border: 1px solid color-mix(in srgb, var(--leise) 35%, transparent); background: transparent;
  }
  .sichten button:hover { border-color: var(--blau); color: var(--blau); }
  .hinweis { margin: 0; text-align: center; color: var(--leise); font-size: 0.9rem; min-height: 1.3em; }
  /* Legende: dunkler Text; Farbpunkt mit dunklem Rand aus der Textfarbe (sichtbar auf hellem und dunklem Hintergrund) */
  .legende { margin: 0; display: flex; flex-wrap: wrap; gap: 4px 12px; justify-content: center; font-size: 0.82rem; color: var(--text); }
  .legende span { display: inline-flex; justify-content: center; align-items: center; gap: 5px; }
  .legende i { width: 13px; height: 13px; border-radius: 4px; border: 1.5px solid color-mix(in srgb, var(--text) 80%, transparent); display: inline-block; }
  .gesetzt { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; width: 100%; }
  .gesetzt li { display: flex; justify-content: center; align-items: center; gap: 8px; }
  .punkt { width: 13px; height: 13px; border-radius: 50%; background: #D8513C; border: 1px solid #3B3A36; flex-shrink: 0; }
  .gesetzt button { min-height: 36px; min-width: 36px; border-radius: 10px; cursor: pointer; color: var(--text);
    border: 1px solid color-mix(in srgb, var(--leise) 35%, transparent); background: transparent; margin-left: auto; }
</style>
