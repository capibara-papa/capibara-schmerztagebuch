<!--
  Figur.svelte – die ganze menschliche Figur (Ebene 1) mit Zonen.
  Wird von der Körpergrafik (Auswahl) und der Tagesfigur (Anzeige) benutzt.
  • Weiche Silhouette + Kopf; die Zonen werden auf den Umriss zugeschnitten.
  • 02.12.2026 „aus einem Guss“: Das Aufleuchten hat stark gerundete Ecken – am Körper geschnitten wird z. B. das
    Knie ein ovaler Fleck statt eines Querstreifens. Die unsichtbaren Trefferflächen bleiben die großzügigen
    Rechtecke (gut zu treffen; die Tagesfigur rechnet damit).
  • Doppeltippen wird hier erkannt (zwei Tipper auf dieselbe Zone innerhalb von 350 ms)
    und öffnet die anatomische Detailansicht (siehe Ansicht.svelte).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { umriss, linien, haare, KOPF_FORM, OHREN, OHR_LINIEN, VORN, HINTEN, type Zone, type Figurtyp } from '../design/koerper';
  import { einstellungen } from '../einstellungen.svelte';

  interface Props {
    seite: 'vorn' | 'hinten';
    farbe?: (name: string) => string | null;       // eigene Füllfarbe je Zone (z. B. Schmerzfarbe)
    gewaehlt?: string[];                           // hervorgehobene Zonen
    tippen?: (name: string) => void;               // einfacher Tipp
    doppel?: (zone: Zone) => void;                 // Doppeltipp
    stimmung?: number | null;                      // Gesichtsausdruck vorn (-1 … +1)
    kopfFarbe?: string | null;
    rahmen?: [number, number, number, number];     // Bildausschnitt
    extra?: Snippet;                               // Zusatzzeichnung (z. B. Beschriftungen)
    schweben?: (name: string | null) => void;      // Bereich unter der Maus (zum Benennen)
    beschreibung: string;                          // für Screenreader
    figur?: Figurtyp;                              // Frau oder Mann; sonst aus den Einstellungen
  }
  let { seite, farbe = () => null, gewaehlt = [], tippen, doppel, schweben, stimmung = null,
        kopfFarbe = null, rahmen = [0, 0, 200, 440], extra, beschreibung, figur }: Props = $props();

  const clipId = 'k' + Math.random().toString(36).slice(2, 8);
  const zonen = $derived(seite === 'vorn' ? VORN : HINTEN);
  // Gewählte Figur (Frau/Mann): Umriss und feine Linien
  const typ = $derived(figur ?? einstellungen.figur ?? 'mann');
  const koerper = $derived(umriss(typ));
  const striche = $derived(linien(typ, seite));
  const haar = $derived(haare(typ)); // nur bei „Frau“, sonst null

  // Welche Stelle gerade berührt wird – die Farbschicht hebt sie hervor,
  // weil der Mauszeiger jetzt auf der Trefferschicht darüber liegt
  let beruehrt: string | null = $state(null);
  // Tastatur-Fokus (nur bei sichtbarem Fokus, nicht beim Tippen): eigener, nicht zugeschnittener Rahmen (Gate 2)
  let tastatur: string | null = $state(null);

  // Finger und Maus melden sich über pointerup, Bildschirmleser über click.
  // Nach einem pointerup wird ein unmittelbar folgender click übersprungen (sonst doppelt).
  let zeigerZeit = 0;
  function zeigerTipp(q: Zone) { zeigerZeit = performance.now(); tipp(q); }
  function klickTipp(q: Zone) { if (performance.now() - zeigerZeit < 700) return; tipp(q); }

  // ---------- Tippen / Doppeltippen ----------
  let letzter = { name: '', zeit: 0 };
  function tipp(q: Zone) {
    const jetzt = performance.now();
    if (letzter.name === q.name && jetzt - letzter.zeit < 350 && q.zoom && doppel) {
      tippen?.(q.name);            // ersten Tipp rückgängig machen (Auswahl wie vorher)
      letzter = { name: '', zeit: 0 };
      doppel(q);
      return;
    }
    letzter = { name: q.name, zeit: jetzt };
    tippen?.(q.name);
  }
  function taste(ev: KeyboardEvent, q: Zone) {
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); tippen?.(q.name); }
    if ((ev.key === '+' || ev.key === 'z') && q.zoom && doppel) { ev.preventDefault(); doppel(q); } // Tastatur: + vergrößert
  }

  // Mund: je nach Stimmung leicht nach oben oder unten gebogen
  const mundY = $derived(53 + (stimmung ?? 0.3) * 4.5);
</script>

<svg viewBox={rahmen.join(' ')} role="group" aria-label={beschreibung} class="figur">
  <defs>
    <!-- Weiche Schattierung: zu den Rändern hin etwas dunkler (wirkt plastischer) -->
    <linearGradient id="{clipId}g" x1="0" x2="1"><stop offset="0" class="rand" /><stop offset="0.5" class="mitte" /><stop offset="1" class="rand" /></linearGradient>
    <clipPath id={clipId}><path d={koerper} /><path d={KOPF_FORM} />{#each OHREN as o}<ellipse cx={o.cx} cy={o.cy} rx={o.rx} ry={o.ry} />{/each}</clipPath>
  </defs>
  <!-- Haare hinter Kopf und Körper (sichtbar über dem Kopf und neben dem Hals) -->
  {#if haar}<path d={haar.hinter} class="haar" />{/if}
  <!-- Grundfläche -->
  <path d={koerper} class="grund" style:fill="url(#{clipId}g)" />{#each OHREN as o}<ellipse cx={o.cx} cy={o.cy} rx={o.rx} ry={o.ry} class="grund" />{/each}<path d={KOPF_FORM} class="grund" style:fill={kopfFarbe ?? `url(#${clipId}g)`} />
  <!-- Farbe der Zonen: auf den Umriss zugeschnitten, damit nichts über den Körper hinausmalt.
       Angetippt wird hier nichts – das macht die Trefferschicht ganz unten. -->
  <g clip-path="url(#{clipId})" class="farbschicht">
    {#each zonen as q (q.name)}
      <rect x={q.x} y={q.y} width={q.w} height={q.h} rx={Math.min(q.w, q.h) * 0.45} class="z"
            class:an={gewaehlt.includes(q.name)} class:beruehrt={beruehrt === q.name}
            style:fill={farbe(q.name) ?? undefined} />
    {/each}
  </g>
  <!-- Umriss obenauf, damit er klar bleibt -->
  <path d={koerper} class="umriss" /><path d={KOPF_FORM} class="umriss" />
  <!-- Ohren: nur der äußere Rand und die Ohrmuschel -->
  {#each OHR_LINIEN as l}<path d={l} class="umriss" />{/each}
  <!-- Feine Linien (Schlüsselbeine, Brust, Knie bzw. Wirbelsäule …), nicht antippbar -->
  {#each striche as l}<path d={l} class="linie" />{/each}
  <!-- Haare obenauf: vorn nur eine Scheitellinie, hinten halb durchsichtig über dem Hinterkopf -->
  {#each haar?.ueber?.[seite] ?? [] as h}<path d={h} class={seite === 'hinten' ? 'haar oben' : 'haarlinie'} />{/each}
  <!-- Kurze Haare vorn (Figur „Mann“) -->
  {#if haar?.kappe && seite === 'vorn'}<path d={haar.kappe} class="haar" />{/if}
  <!-- Tastatur-Fokus: deutlich sichtbarer Rahmen, bewusst NICHT auf den Körper zugeschnitten -->
  {#each zonen.filter((q) => q.name === tastatur) as q (q.name)}
    <rect x={q.x + 1} y={q.y + 1} width={q.w - 2} height={q.h - 2} rx={Math.min(q.w, q.h) * 0.45} class="fokusrahmen" aria-hidden="true" />
  {/each}
  <!-- Trefferflächen: NICHT zugeschnitten und unsichtbar. Dadurch ist auch ein schmaler
       Unterarm mit dem Finger sicher zu treffen – es zählt das ganze Feld der Stelle. -->
  <g class="treffer">
    {#each zonen as q (q.name)}
      <rect x={q.x} y={q.y} width={q.w} height={q.h}
            role="button" tabindex="0" aria-label={q.name + (q.zoom ? ', doppelt tippen für mehr Details' : '')}
            aria-pressed={gewaehlt.includes(q.name)}
            onpointerup={() => zeigerTipp(q)} onclick={() => klickTipp(q)} onkeydown={(ev) => taste(ev, q)}
            onpointerenter={() => { beruehrt = q.name; schweben?.(q.name); }}
            onpointerleave={() => { beruehrt = null; schweben?.(null); }}
            onfocus={(ev) => { beruehrt = q.name; schweben?.(q.name); if ((ev.currentTarget as Element).matches(':focus-visible')) tastatur = q.name; }}
            onblur={() => { beruehrt = null; tastatur = null; schweben?.(null); }} />
    {/each}
  </g>
  {#if seite === 'vorn'}
    <!-- Einfaches Gesicht zur Orientierung (nicht antippbar) -->
    <g class="gesicht" aria-hidden="true">
      <path d="M87,29.5 Q91.5,27.5 96,29.5 M104,29.5 Q108.5,27.5 113,29.5" fill="none" stroke-width="1.3" stroke-linecap="round" />
      <path d="M88.5,35 Q92,32.6 95.5,35 Q92,36.8 88.5,35Z M104.5,35 Q108,32.6 111.5,35 Q108,36.8 104.5,35Z" stroke-width="0.8" />
      <path d="M100,35 L98.6,45 Q100,46.4 101.8,45.4" fill="none" stroke-width="1.1" stroke-linecap="round" />
      <path d="M92.5 52 Q100 {mundY} 107.5 52" fill="none" stroke-width="1.7" stroke-linecap="round" />
    </g>
  {/if}
  {#if extra}{@render extra()}{/if}
</svg>

<style>
  .haar { fill: color-mix(in srgb, var(--leise) 38%, var(--karte)); stroke: color-mix(in srgb, var(--leise) 75%, transparent); stroke-width: 1; pointer-events: none; }
  .haar.oben { fill-opacity: 0.6; }
  .haarlinie { fill: none; stroke: color-mix(in srgb, var(--leise) 80%, transparent); stroke-width: 1.1; stroke-linecap: round; pointer-events: none; }
  .linie { fill: none; stroke: color-mix(in srgb, var(--leise) 70%, transparent); stroke-width: 1; stroke-linecap: round; pointer-events: none; }
  .figur { width: 100%; height: auto; max-height: 70vh; touch-action: manipulation; display: block; }
  .rand { stop-color: color-mix(in srgb, var(--leise) 26%, var(--karte)); }
  .mitte { stop-color: color-mix(in srgb, var(--leise) 6%, var(--karte)); }
  .grund { fill: color-mix(in srgb, var(--leise) 12%, var(--karte)); }
  .umriss { fill: none; stroke: color-mix(in srgb, var(--leise) 75%, transparent); stroke-width: 1.3; pointer-events: none; }
  .farbschicht { pointer-events: none; }
  .z {
    /* kein Raster über dem Körper: die Zonen zeigen sich erst beim Berühren oder Auswählen */
    fill: transparent; stroke: transparent; stroke-width: 0.8;
    transition: fill 0.2s ease;
  }
  .z.beruehrt { fill: color-mix(in srgb, var(--akzent) 26%, transparent); stroke: var(--blau); stroke-width: 1.4; } /* auch Tastatur-Fokus */
  /* gewählt: weich gefüllt, ohne harte Kante */
  /* 14.12.2026: dazu eine zweite, halbdurchsichtige Akzent-Kontur als weicher Schein (statt teurem drop-shadow) */
  .z.an { fill: color-mix(in srgb, var(--akzent) 85%, transparent); stroke: color-mix(in srgb, var(--akzent) 35%, transparent); stroke-width: 3.5; }
  /* Unsichtbare Trefferflächen über der Zeichnung */
  .treffer rect { fill: transparent; stroke: transparent; stroke-width: 0.8; cursor: pointer; }
  /* Fokus (Tastatur): kein Rahmen um das große Trefferfeld – die Stelle selbst leuchtet auf (beruehrt) */
  .treffer rect:focus, .treffer rect:focus-visible { outline: none; stroke: transparent; }
  .fokusrahmen { fill: none; stroke: var(--blau); stroke-width: 2.5; stroke-dasharray: 5 3; pointer-events: none; }
  .gesicht { pointer-events: none; fill: #3B3A36; stroke: #3B3A36; opacity: 0.7; }
</style>
