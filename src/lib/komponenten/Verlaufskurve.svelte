<!--
  Verlaufskurve.svelte – zeigt Werte über die Zeit als Linien (1 unten = am besten, 10 oben).
  Die Koordinaten kommen aus lib/diagramm.ts, damit die Kurve im PDF genauso aussieht.
  Rein zum Anschauen: keine Bewertung, nur die eigenen Eintragungen in zeitlicher Folge.
-->
<script lang="ts">
  import { diagramm, type Reihe } from '../diagramm';

  interface Props {
    reihen: Reihe[];
    von?: number;
    bis?: number;
    hoehe?: number;
    titel?: string;
  }
  let { reihen, von, bis, hoehe = 220, titel = '' }: Props = $props();

  const breite = 640;   // feste Zeichenbreite; das SVG passt sich über viewBox an
  const bild = $derived(diagramm(reihen.filter((r) => r.punkte.length), breite, hoehe, { von, bis }));
  const leer = $derived(!reihen.some((r) => r.punkte.length));

  /** Linienzug als SVG-Pfad */
  function pfad(punkte: { x: number; y: number }[]): string {
    return punkte.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  }
</script>

<figure class="kurve">
  {#if titel}<figcaption class="titel">{titel}</figcaption>{/if}
  {#if leer}
    <p class="leise">Keine Werte im gewählten Zeitraum.</p>
  {:else}
    <svg viewBox="0 0 {breite} {hoehe}" role="img"
         aria-label="{titel || 'Verlauf'}: {reihen.filter((r) => r.punkte.length).map((r) => `${r.name} mit ${r.punkte.length} Werten`).join(', ')}">
      <!-- Hilfslinien und Beschriftung der Werteachse -->
      {#each bild.yStriche as y}
        <line x1={bild.x0} y1={y.pos} x2={bild.x1} y2={y.pos} class="raster" />
        <text x={bild.x0 - 6} y={y.pos + 4} class="beschriftung" text-anchor="end">{y.text}</text>
      {/each}
      <!-- Zeitachse -->
      {#each bild.xStriche as x, i}
        <line x1={x.pos} y1={bild.y1} x2={x.pos} y2={bild.y1 + 4} class="raster" />
        <text x={x.pos} y={bild.y1 + 15} class="beschriftung"
              text-anchor={i === 0 ? 'start' : i === bild.xStriche.length - 1 ? 'end' : 'middle'}>{x.text}</text>
      {/each}
      <line x1={bild.x0} y1={bild.y1} x2={bild.x1} y2={bild.y1} class="achse" />
      <!-- Linien je Beschwerde -->
      {#each bild.linien as l}
        <path d={pfad(l.punkte)} fill="none" stroke={l.farbe} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
        {#each l.punkte as p}<circle cx={p.x} cy={p.y} r="3" fill={l.farbe} />{/each}
      {/each}
    </svg>
    <ul class="zeichen">
      {#each bild.linien as l}
        <li><span class="punkt" style:background={l.farbe}></span>{l.name}</li>
      {/each}
    </ul>
    <p class="leise klein">Oben = stärker (10), unten = schwächer (1). Jeder Punkt ist ein Eintrag.</p>
  {/if}
</figure>

<style>
  .kurve { margin: 0; display: grid; gap: 6px; }
  .titel { font-weight: 500; }
  svg { width: 100%; height: auto; display: block; }
  .raster { stroke: color-mix(in srgb, var(--leise) 35%, transparent); stroke-width: 1; }
  .achse { stroke: color-mix(in srgb, var(--text) 45%, transparent); stroke-width: 1.2; }
  .beschriftung { font-size: 11px; fill: var(--leise); }
  .zeichen { list-style: none; display: flex; justify-content: center; flex-wrap: wrap; gap: 4px 14px; margin: 0; padding: 0; font-size: 0.9rem; }
  .zeichen li { display: flex; justify-content: center; align-items: center; gap: 6px; }
  .punkt { width: 12px; height: 12px; border-radius: 3px; display: inline-block; }
  .klein { font-size: 0.82rem; margin: 0; }
  @media print { svg { max-width: 17cm; } }
</style>
