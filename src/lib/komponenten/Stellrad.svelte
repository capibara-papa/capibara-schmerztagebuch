<!--
  Stellrad.svelte – waagerechtes Stellrad (22.11.2026, Zeitraum für Blutzucker/Blutdruck im Report).
  Wischen: der Wert in der Mitte gilt. Antippen: springt auf diesen Wert. Tastatur: Pfeile links/rechts.
  Ziehen mit Nachlauf (22.11.2026): Finger/Stift → das Gerät scrollt selbst mit Schwung (spart Rechenleistung).
  Maus (PC, Kiosk mit Maus): eigenes Ziehen; nach dem Loslassen läuft das Rad mit abnehmender Geschwindigkeit
  weiter und rastet auf der nächsten Zahl ein. Die Bewegung läuft nur während des Nachlaufs (rund 1 s), danach
  steht alles still. Bei „Bewegung reduzieren“ im Gerät: kein Nachlauf, sofort einrasten.
-->
<script lang="ts">
  import { onMount } from 'svelte';

  interface Props { werte: { wert: number; text: string }[]; wert: number; label: string; schmal?: boolean }
  let { werte, wert = $bindable(), label, schmal = false }: Props = $props();
  // Wert von außen geändert (z. B. −/+): Rad nachführen – aber nicht, wenn der Wert gerade vom Wischen kommt
  let vomWischen: number | null = null;
  $effect(() => { const w = wert; if (w === vomWischen) return; zeigen(w); });

  let band: HTMLDivElement | undefined = $state();
  let uhr: ReturnType<typeof setTimeout> | undefined;

  /** Element mit diesem Wert in die Mitte scrollen */
  function zeigen(w: number, sanft = true) {
    const el = band?.querySelector<HTMLElement>(`[data-wert="${w}"]`);
    if (!el || !band) return;
    band.scrollTo({ left: el.offsetLeft - (band.clientWidth - el.offsetWidth) / 2, behavior: sanft ? 'smooth' : 'auto' });
  }
  // Ausrichten, sobald die Breite feststeht (z. B. wenn der Report erst noch aufgebaut wird)
  onMount(() => {
    zeigen(wert, false);
    const ro = new ResizeObserver(() => zeigen(wert, false));
    if (band) ro.observe(band);
    // Am Computer: normales Mausrad (hoch/runter) dreht das Rad seitwärts
    const rad = (e: WheelEvent) => {
      nutzer = true;
      if (band && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); band.scrollLeft += e.deltaY; }
    };
    band?.addEventListener('wheel', rad, { passive: false });
    return () => { ro.disconnect(); band?.removeEventListener('wheel', rad); cancelAnimationFrame(lauf); };
  });

  // Nur WISCHEN durch den Nutzer ändert den Wert – nicht das Scrollen, das die App selbst auslöst
  let nutzer = false;
  const nutzerAn = () => (nutzer = true);

  /** Nach dem Wischen: welcher Wert steht in der Mitte? */
  function gescrollt() {
    if (!nutzer) return;
    clearTimeout(uhr);
    uhr = setTimeout(() => {
      if (!band) return;
      const mitte = band.scrollLeft + band.clientWidth / 2;
      let bester = werte[0].wert, abstand = Infinity;
      for (const el of band.querySelectorAll<HTMLElement>('[data-wert]')) {
        const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mitte);
        if (d < abstand) { abstand = d; bester = Number(el.dataset.wert); }
      }
      vomWischen = bester;
      wert = bester;
    }, 120);
  }

  /** Auf die Zahl in der Mitte einrasten und sie übernehmen */
  function einrasten() {
    if (!band) return;
    const mitte = band.scrollLeft + band.clientWidth / 2;
    let bester = werte[0].wert, abstand = Infinity;
    for (const el of band.querySelectorAll<HTMLElement>('[data-wert]')) {
      const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mitte);
      if (d < abstand) { abstand = d; bester = Number(el.dataset.wert); }
    }
    band.style.scrollSnapType = '';
    vomWischen = bester; wert = bester; zeigen(bester);
  }

  // ---------- Ziehen mit der Maus, mit Nachlauf ----------
  // Spur: die Mauspunkte der letzten 100 ms → daraus die Geschwindigkeit beim Loslassen (ruhiger als von Punkt zu Punkt)
  let ziehen: { x: number; start: number; startZeit: number; spur: { x: number; t: number }[]; weg: number; id: number; gefangen: boolean } | null = null;
  let klickSperreBis = 0; // direkt nach dem Ziehen keinen „Klick“ auf die Zahl unter der Maus auslösen
  let lauf = 0;          // laufende Nachlauf-Animation (requestAnimationFrame)
  const wenigBewegung = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function runter(e: PointerEvent) {
    nutzer = true;
    if (e.pointerType !== 'mouse' || e.button !== 0 || !band) return; // Finger: das Gerät scrollt selbst
    cancelAnimationFrame(lauf);
    klickSperreBis = 0;
    // Maus erst „einfangen“, wenn wirklich gezogen wird – ein einfacher Klick soll die Zahl erreichen
    ziehen = { x: e.clientX, start: band.scrollLeft, startZeit: performance.now(), spur: [{ x: e.clientX, t: performance.now() }], weg: 0, id: e.pointerId, gefangen: false };
  }
  function bewegen(e: PointerEvent) {
    if (!ziehen || !band) return;
    if (!ziehen.gefangen) {
      if (Math.abs(e.clientX - ziehen.x) <= 5) return; // noch ein Klick, kein Ziehen
      band.setPointerCapture(ziehen.id);
      band.style.scrollSnapType = 'none'; // beim Ziehen nicht ständig einrasten
      ziehen.gefangen = true;
    }
    band.scrollLeft = ziehen.start - (e.clientX - ziehen.x);
    const jetzt = performance.now();
    ziehen.spur.push({ x: e.clientX, t: jetzt });
    while (ziehen.spur.length > 2 && jetzt - ziehen.spur[0].t > 100) ziehen.spur.shift();
    ziehen.weg = Math.max(ziehen.weg, Math.abs(e.clientX - ziehen.x));
  }
  function hoch() {
    if (!ziehen || !band) return;
    // Geschwindigkeit (Pixel je ms) aus der Spur; vor dem Loslassen länger als 150 ms stillgehalten → kein Schwung
    const jetzt = performance.now(), spur = ziehen.spur, a = spur[0], z = spur[spur.length - 1];
    // Kommen Bewegungen gebündelt an (ausgelastetes Gerät), ist die Spur zu kurz → dann über den ganzen Zieh-Vorgang rechnen
    const kurz = z.t - a.t < 12;
    let v = jetzt - z.t > 150 ? 0
      : kurz ? (ziehen.x - z.x) / Math.max(16, z.t - ziehen.startZeit)
      : (a.x - z.x) / (z.t - a.t);
    const gezogen = ziehen.weg > 5;
    ziehen = null;
    if (!gezogen) { band.style.scrollSnapType = ''; return; } // nur geklickt → Klick auf die Zahl gilt
    klickSperreBis = jetzt + 80;
    if (wenigBewegung() || Math.abs(v) < 0.05) { einrasten(); return; }
    // Nachlauf: Geschwindigkeit nimmt gleichmäßig ab (Reibung), dann einrasten
    // Position genau (mit Nachkommastellen) mitführen: der Browser rundet scrollLeft auf ganze Pixel,
    // kleine Schritte gingen sonst verloren. Rand = echte Grenze (0 bzw. ganz rechts).
    let zuletzt = performance.now();
    let pos = band.scrollLeft;
    const rechts = band.scrollWidth - band.clientWidth;
    const schritt = (t: number) => {
      if (!band) return;
      const dt = Math.max(0, Math.min(32, t - zuletzt)); zuletzt = Math.max(zuletzt, t); // erstes Bild kann „vor“ dem Loslassen liegen
      pos = Math.min(rechts, Math.max(0, pos + v * dt));
      band.scrollLeft = pos;
      v *= Math.pow(0.994, dt);
      const amRand = pos <= 0 || pos >= rechts;
      if (Math.abs(v) > 0.03 && !amRand) lauf = requestAnimationFrame(schritt);
      else einrasten();
    };
    lauf = requestAnimationFrame(schritt);
  }

  function waehlen(w: number) {
    if (performance.now() < klickSperreBis) return; // war ein Ziehen, kein Antippen
    cancelAnimationFrame(lauf);
    nutzer = false; vomWischen = null; wert = w; zeigen(w);
  }
  function taste(e: KeyboardEvent) {
    const i = werte.findIndex((x) => x.wert === wert);
    if (e.key === 'ArrowRight' && i < werte.length - 1) { e.preventDefault(); waehlen(werte[i + 1].wert); }
    if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); waehlen(werte[i - 1].wert); }
  }
</script>

<div class="rad" class:schmal role="radiogroup" aria-label={label} tabindex="0" onkeydown={taste}>
  <div class="band" role="presentation" bind:this={band} onscroll={gescrollt} onpointerdown={runter} onpointermove={bewegen}
       onpointerup={hoch} onpointercancel={hoch} ontouchstart={nutzerAn}>
    {#each werte as w (w.wert)}
      <button type="button" data-wert={w.wert} role="radio" aria-checked={w.wert === wert} class:an={w.wert === wert}
              tabindex="-1" onclick={() => waehlen(w.wert)}>{w.text}</button>
    {/each}
  </div>
  <div class="marke" aria-hidden="true"></div>
</div>

<style>
  .rad { position: relative; width: min(100%, 320px); min-width: 0; max-width: 100%; margin: 0 auto; border-radius: 14px; background: var(--hintergrund);
    border: 1.5px solid color-mix(in srgb, var(--leise) 35%, transparent); }
  .rad:focus-visible { outline: 3px solid var(--blau); outline-offset: 2px; }
  .band { display: flex; gap: 4px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; padding: 4px 50%; }
  .band::-webkit-scrollbar { display: none; }
  .band { cursor: grab; -webkit-user-select: none; user-select: none; } /* Finger: Gerät entscheidet seitlich (Rad) oder senkrecht (Seite) */
  .band:active { cursor: grabbing; }
  .band button { flex: 0 0 auto; scroll-snap-align: center; min-height: 44px; min-width: 76px; padding: 0 10px; border: none; border-radius: 10px;
    background: none; color: var(--leise); font: inherit; cursor: pointer; }
  .band button.an { color: var(--text); font-weight: 700; font-size: 1.05rem; }
  .schmal .band button { min-width: 52px; padding: 0 4px; font-size: 1.05rem; }
  .schmal .band button.an { font-size: 1.35rem; }
  /* Markierung der Mitte */
  .marke { position: absolute; top: 4px; bottom: 4px; left: 50%; width: 88px; transform: translateX(-50%); border-radius: 10px; pointer-events: none;
    border: 2px solid var(--akzent); background: color-mix(in srgb, var(--akzent) 14%, transparent); }
  .schmal .marke { width: 60px; }
</style>
