<!--
  Navigation.svelte – die Hauptbereiche und der Report für den Arzt.
  Handy: Leiste unten (gut mit dem Daumen erreichbar).
  Tablet und Computer: schmale Leiste links.
  Die Umschaltung macht nur CSS (siehe app.css, Klasse .nav).
-->
<script lang="ts" module>
  // Die vier Bereiche – als Typ auch für App.svelte nutzbar
  export type Bereich = 'start' | 'doku' | 'werte' | 'befunde' | 'tagebuch' | 'verlauf' | 'mein';
  /** Zusätzlicher Knopf in der Leiste, der keine Seite öffnet, sondern den Report zeigt */
  export type Leistenpunkt = Bereich | 'report';
</script>

<script lang="ts">
  import { einstellungen } from '../einstellungen.svelte';
  import Export from './Export.svelte';
  import { berichtZustand } from '../reportauswahl.svelte';
  import { onMount, tick } from 'svelte';
  interface Props {
    aktiv: Bereich;
    wechseln: (b: Bereich) => void;
  }
  let { aktiv, wechseln }: Props = $props();

  // Einfache, einheitliche Linien-Symbole (eigene Zeichnung, keine fremden Dateien)
  const PUNKTE: { id: Bereich; text: string; pfad: string }[] = [
    { id: 'start', text: 'Hallo', pfad: 'M4 11 L12 4 L20 11 V20 H14 V14 H10 V20 H4 Z' },
    { id: 'doku', text: 'Doku', pfad: 'M6 3 H15 L19 7 V21 H6 Z M9 12 H16 M9 16 H16 M9 8 H12' },
    // 22.11.2026: eigener Bereich „Diabetes & Blutdruck“ – Tropfen mit Herzschlag-Linie
    { id: 'werte', text: 'Werte', pfad: 'M12 3 C12 3 5.5 10.5 5.5 14.5 A6.5 6.5 0 0 0 18.5 14.5 C18.5 10.5 12 3 12 3 Z M8.5 15 H10.3 L11.3 12.8 L12.8 16.6 L13.8 15 H15.5' },
    // 23.11.2026: Befunde – Blatt mit Zeilen in einem Scan-Rahmen (Ecken)
    { id: 'befunde', text: 'Befunde', pfad: 'M8 5 H14 L17 8 V19 H8 Z M10 11 H15 M10 14 H15 M10 17 H13 M3 7 V4 H6 M18 4 H21 V7 M21 17 V20 H18 M6 20 H3 V17' },
    { id: 'tagebuch', text: 'Tagebuch', pfad: 'M12 6.5 C10 5 7 4.5 4 5 V19 C7 18.5 10 19 12 20.5 C14 19 17 18.5 20 19 V5 C17 4.5 14 5 12 6.5 Z M12 6.5 V20.5' },
    { id: 'verlauf', text: 'Verlauf', pfad: 'M4 20 V4 M4 20 H20 M7 15 L11 10 L14 13 L19 7' },
    { id: 'mein', text: 'Mein Bereich', pfad: 'M12 12 A4 4 0 1 0 12 4 A4 4 0 1 0 12 12 M4 21 C4 16 8 14 12 14 C16 14 20 16 20 21' },
  ];
  // Symbol für den Report: Klemmbrett mit Zeilen
  const REPORT = 'M9 4 H15 V7 H9 Z M9 5.5 H6 V21 H18 V5.5 H15 M9 11 H15 M9 15 H15 M9 18 H13';

  // „Mein Bereich“: Gesicht passend zur gewählten Figur (Frau mit langen Haaren, Mann mit kurzen),
  // bei „Divers“ das neutrale Symbol ohne Gesicht
  const KOPF_KOERPER = 'M12 12 A4 4 0 1 0 12 4 A4 4 0 1 0 12 12 M4 21 C4 16 8 14 12 14 C16 14 20 16 20 21';
  const GESICHT = ' M10.6 7.7 L10.6 7.8 M13.4 7.7 L13.4 7.8 M10.7 9.6 Q12 10.5 13.3 9.6';
  const meinPfad = $derived(
    einstellungen.figur === 'frau' ? KOPF_KOERPER + GESICHT + ' M8 8 C7.6 3 16.4 3 16 8 C16 10.6 16.6 12.4 18 13.4 M8 8 C8 10.6 7.4 12.4 6 13.4'
    : einstellungen.figur === 'mann' ? KOPF_KOERPER + GESICHT + ' M8.3 7 C8.8 4.3 15.2 4.3 15.7 7'
    : KOPF_KOERPER);

  // ---------- Gleitende Pille (14.12.2026) ----------
  // Ein eigenes Element hinter den Knöpfen gleitet zum aktiven Knopf (auch zum Report-Knopf aus Export.svelte).
  // Bewegt wird nur per transform; Breite/Höhe werden ohne Übergang gesetzt (keine Breiten-Animation).
  let navEl: HTMLElement | undefined = $state();
  let pilleEl: HTMLElement | undefined = $state();

  // Misst den aktiven Knopf relativ zur Leiste und setzt die Pille darauf
  function pilleSetzen() {
    if (!navEl || !pilleEl) return;
    const knopf = navEl.querySelector<HTMLElement>('button.aktiv');
    if (!knopf) { pilleEl.style.opacity = '0'; return; }
    pilleEl.style.width = knopf.offsetWidth + 'px';
    pilleEl.style.height = knopf.offsetHeight + 'px';
    pilleEl.style.transform = `translate(${knopf.offsetLeft}px, ${knopf.offsetTop}px)`;
    pilleEl.style.opacity = '1';
  }

  // Bei Seitenwechsel, Report auf/zu und ein-/ausgeblendeten Menüpunkten neu messen (nach dem Zeichnen)
  $effect(() => {
    void aktiv; void berichtZustand.offen; void einstellungen.werteBereich; void einstellungen.befundeBereich;
    tick().then(pilleSetzen);
  });

  onMount(() => {
    // Größenänderung der Leiste oder eines Knopfs (Drehen, Schriftgröße) → neu messen
    const beobachter = new ResizeObserver(() => pilleSetzen());
    beobachter.observe(navEl!);
    navEl!.querySelectorAll('button').forEach((k) => beobachter.observe(k));
    // Nach dem Laden der Schriften stimmen die Maße erst sicher
    document.fonts?.ready.then(pilleSetzen);
    return () => beobachter.disconnect();
  });
</script>

<nav class="nav" aria-label="Hauptbereiche" bind:this={navEl}>
  <!-- Gleitende Markierung des aktiven Punkts (rein optisch) -->
  <span class="pille" aria-hidden="true" bind:this={pilleEl}></span>
  {#each PUNKTE.filter((x) => (x.id !== 'werte' || einstellungen.werteBereich !== false) && (x.id !== 'befunde' || einstellungen.befundeBereich !== false)) as p}
    <!-- Solange der Report offen ist, ist dort der Report-Knopf hervorgehoben -->
    <button class:aktiv={aktiv === p.id && !berichtZustand.offen} class:mein={p.id === 'mein'} aria-current={aktiv === p.id ? 'page' : undefined}
            aria-label={p.id === 'mein' ? p.text : undefined} onclick={() => wechseln(p.id)}>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d={p.id === 'mein' ? meinPfad : p.pfad} fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      {#if p.id === 'mein'}
        <!-- Lange und kurze Beschriftung in einer gemeinsamen Hülle; CSS zeigt je nach Breite genau eine -->
        <span class="beschriftung"><span class="lang">{p.text}</span><span class="kurz" aria-hidden="true">Ich</span></span>
      {:else}
        <span>{p.text}</span>
      {/if}
    </button>
  {/each}
  <!-- Report für den Arzt: öffnet den Bericht, wechselt aber nicht den Bereich.
       Der Knopf steht direkt in der Leiste, damit er genauso sitzt wie die anderen Punkte. -->
  <Export leiste pfad={REPORT} />
</nav>

<style>
  button {
    flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
    min-height: 56px; border: none; background: none; color: var(--leise); cursor: pointer;
    font-size: 0.75rem; border-radius: 14px; padding: 6px 4px;
  }
  button.aktiv { color: var(--text); font-weight: 500; }
  /* Schmale Handys: fünf Bereiche passen mit etwas kleinerer Schrift */
  @media (max-width: 480px) { button { font-size: 0.66rem; padding: 6px 1px; } }
  /* 23.11.2026 (8 Punkte mit „Befunde“): alle gleich breit – sonst bekam „Hallo“ nur 26 px.
     Wörter nie mitten drin trennen („Befund-e“); „Mein Bereich“ darf am Leerzeichen zweizeilig werden.
     Auf sehr schmalen Handys (≤ 360 px) etwas kleinere Schrift. */
  button { min-width: 0; flex-basis: 0; }
  button span { overflow-wrap: normal; word-break: keep-all; line-height: 1.1; text-align: center; letter-spacing: -0.01em; }
  @media (max-width: 360px) { button { font-size: 0.56rem; } }
  button:focus-visible { outline: 3px solid var(--blau); outline-offset: 2px; }

  /* ---------- Gleitende Pille (14.12.2026) ---------- */
  /* Liegt hinter den Knöpfen; Farbe wie der frühere Aktiv-Hintergrund */
  .pille {
    position: absolute; left: 0; top: 0; width: 0; height: 0; z-index: 0; pointer-events: none; opacity: 0;
    border-radius: 14px; background: color-mix(in srgb, var(--akzent) 22%, transparent);
    transition: transform 220ms cubic-bezier(.2, .8, .2, 1), opacity 220ms ease;
  }
  /* Knöpfe (auch der Report-Knopf aus Export.svelte) über der Pille */
  .nav > :global(button) { position: relative; z-index: 1; }
  /* Den alten Aktiv-Hintergrund abschalten – sonst stünde er doppelt unter der Pille.
     !important nötig, weil Export.svelte `.leiste.aktiv` mit eigenem Hintergrund setzt und unangetastet bleiben soll. */
  .nav :global(button.aktiv) { background: transparent !important; }
  /* Aktives Symbol 2 px angehoben */
  .nav :global(button svg) { transition: transform 220ms cubic-bezier(.2, .8, .2, 1); }
  .nav :global(button.aktiv svg) { transform: translateY(-2px); }
  /* „Mein Bereich“ immer einzeilig, alle Knöpfe gleich breit: kleinere Schrift, kein Umbruch;
     wo auch das nicht passt (unter 440 px), steht kurz „Ich“ (Name für Vorleser bleibt „Mein Bereich“) */
  button.mein span { white-space: nowrap; letter-spacing: -0.02em; }
  button.mein .kurz { display: none; }
  /* Schrift wächst mit der Bildschirmbreite mit, damit der Text in den gleich breiten Knopf passt */
  button.mein .lang { font-size: clamp(0.5rem, calc(2.13vw - 1.3px), 0.75rem); }
  @media (max-width: 439px) {
    button.mein .lang { display: none; }
    button.mein .kurz { display: inline; }
  }
  /* Reduzierte Bewegung: Pille und Symbol springen ohne Übergang */
  @media (prefers-reduced-motion: reduce) {
    .pille, .nav :global(button svg) { transition: none !important; }
  }
</style>
