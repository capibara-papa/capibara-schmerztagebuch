<!--
  Stellenbild.svelte – kleines Bild der Figur, auf dem die gewählte Schmerzstelle markiert ist.
  Damit sieht man bei mehreren Stellen auf einen Blick, nach welcher gerade gefragt wird.
  • Genauere Angaben („Kopf: Wange rechts“) werden auf der Hauptzone („Kopf“) markiert.
  • Stellen der Rückseite tragen den Hinweis „hinten“.
  • Genaue Stellen werden nur in ihrem Bereich markiert (siehe feinort.ts).
  Nur Zeichnung – nicht antippbar.
-->
<script lang="ts">
  import { umriss, haare, KOPF_FORM, OHREN, VORN, HINTEN } from '../design/koerper';
  import { einstellungen } from '../einstellungen.svelte';
  import { feinLage } from '../design/feinort';

  interface Props { stelle: string; klein?: boolean; hoehe?: number } // hoehe: Bildhöhe in Pixeln
  let { stelle, klein = false, hoehe = 120 }: Props = $props();

  const figur = $derived(einstellungen.figur ?? 'mann');
  // Hauptzone zur Stelle suchen (Teil vor dem Doppelpunkt), zuerst vorn, dann hinten
  const basis = $derived(stelle.split(':')[0].trim());
  const vorn = $derived(VORN.find((z) => z.name === basis || z.name === stelle));
  const hinten = $derived(vorn ? undefined : HINTEN.find((z) => z.name === basis || z.name === stelle));
  const zone = $derived(vorn ?? hinten);
  // Genaue Stelle (z. B. „Kopf: Wange rechts“): nur diesen Bereich markieren
  const fein = $derived(feinLage(stelle));
  const h = $derived(haare(figur));
</script>

<figure class="stellenbild" class:klein aria-hidden="true">
  <svg viewBox="26 0 148 440" height={klein ? 56 : hoehe}>
    <!-- Haare hinter dem Körper (nur Figur „Frau“) -->
    {#if h}<path d={h.hinter} class="haar" />{/if}
    <path d={umriss(figur)} class="koerper" />
    {#each OHREN as o}<ellipse cx={o.cx} cy={o.cy} rx={o.rx} ry={o.ry} class="koerper" />{/each}
    <path d={KOPF_FORM} class="koerper" />
    {#if fein}
      <!-- Markierung nur der genauen Stelle -->
      <ellipse cx={fein.x} cy={fein.y} rx={Math.max(fein.rx, 5)} ry={Math.max(fein.ry, 5)} class="markiert" />
    {:else if zone}
      <!-- Markierung der ganzen Zone -->
      <rect x={zone.x} y={zone.y} width={zone.w} height={zone.h} rx={Math.min(zone.w, zone.h) / 2.5} class="markiert" />
    {/if}
  </svg>
  {#if !klein}<figcaption>{(fein ? fein.hinten : hinten) ? 'hinten' : zone ? 'vorn' : ''}</figcaption>{/if}
</figure>

<style>
  .stellenbild { margin: 0; display: grid; justify-items: center; flex-shrink: 0; }
  .koerper { fill: color-mix(in srgb, var(--leise) 14%, var(--karte)); stroke: color-mix(in srgb, var(--leise) 70%, transparent); stroke-width: 2; }
  .haar { fill: color-mix(in srgb, var(--leise) 35%, var(--karte)); }
  .markiert { fill: var(--akzent); stroke: var(--text); stroke-width: 2; }
  figcaption { font-size: 0.7rem; color: var(--leise); }
</style>
