<!--
  Diagramm.svelte – einfacher Verlauf einer Skala über die Zeit.
  • Linie oder nur Punkte (Einstellung „Diagramm“, Standard Linie).
  • Durchschnitt als gestrichelte Linie, klar beschriftet (abschaltbar, Standard an).
  • Jeder Punkt ist antippbar und zeigt den Originaleintrag.
  • Keine Trendlinien, keine Bewertung, fehlende Tage werden NICHT aufgefüllt.
  • Achse (Wunsch 23.11.2026): unten gut (1), oben schlecht (10) – steigt der Schmerz, steigt die Linie.
    So auch in den Report-Kurven (diagramm.ts).
-->
<script lang="ts">
  import { farbe, bereich, bezeichnung, type SkalenArt } from '../design/skalen';
  import { einstellungen } from '../einstellungen.svelte';

  interface Punkt { id: string; zeit: string; wert: number; }
  interface Props {
    titel: string;
    art: SkalenArt;
    punkte: Punkt[];
    vonMs: number; // Beginn des Zeitraums
    bisMs: number; // Ende des Zeitraums
  }
  let { titel, art, punkte, vonMs, bisMs }: Props = $props();

  // Zeichenfläche in SVG-Einheiten
  const B = 640, H = 220, L = 34, R = 12, O = 14, U = 28;
  const { min, max } = $derived(bereich(art));

  // Nur Punkte im Zeitraum, nach Zeit sortiert
  const sichtbar = $derived(
    punkte.filter((p) => { const t = Date.parse(p.zeit); return t >= vonMs && t <= bisMs; })
          .sort((a, b) => Date.parse(a.zeit) - Date.parse(b.zeit))
  );

  // Unten = gut: die 1 steht unten, die 10 oben
  const y = (w: number) => {
    const anteil = (w - min) / (max - min);
    return H - U - anteil * (H - O - U);
  };
  const x = (iso: string) => L + ((Date.parse(iso) - vonMs) / Math.max(1, bisMs - vonMs)) * (B - L - R);

  const linie = $derived(sichtbar.map((p, i) => `${i ? 'L' : 'M'}${x(p.zeit).toFixed(1)} ${y(p.wert).toFixed(1)}`).join(' '));
  // Rechnerischer Durchschnitt der sichtbaren Werte
  const schnitt = $derived(sichtbar.length ? sichtbar.reduce((s, p) => s + p.wert, 0) / sichtbar.length : null);

  let gewaehlt: Punkt | null = $state(null);
  const datum = (iso: string) => new Date(iso).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const achse = [1, 5, 10]; // beide Skalen gleich
</script>

<figure class="karte diagramm">
  <figcaption><strong>{titel}</strong>
    {#if einstellungen.durchschnitt && schnitt !== null}
      <span class="leise"> · Durchschnitt: {schnitt.toFixed(1).replace('.', ',')}</span>
    {/if}
  </figcaption>

  {#if sichtbar.length === 0}
    <p class="leise">Keine Einträge in diesem Zeitraum.</p>
  {:else}
    <svg viewBox="0 0 {B} {H}" role="img" aria-label="{titel}, {sichtbar.length} Einträge">
      <!-- Hilfslinien und Achsenbeschriftung -->
      {#each achse as w}
        <line x1={L} x2={B - R} y1={y(w)} y2={y(w)} class="gitter" />
        <text x={L - 8} y={y(w) + 4} text-anchor="end" class="achse">{w}</text>
      {/each}
      <text x={L} y={H - 6} class="achse">{new Date(vonMs).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}</text>
      <text x={B - R} y={H - 6} text-anchor="end" class="achse">heute</text>

      {#if einstellungen.durchschnitt && schnitt !== null}
        <line x1={L} x2={B - R} y1={y(schnitt)} y2={y(schnitt)} class="schnitt" />
      {/if}
      {#if einstellungen.diagramm === 'linie'}
        <path d={linie} class="verlauf" />
      {/if}
      {#each sichtbar as p (p.id)}
        <!-- Unsichtbarer größerer Kreis = große Tippfläche -->
        <circle cx={x(p.zeit)} cy={y(p.wert)} r="14" fill="transparent" role="button" tabindex="0"
                aria-label="{datum(p.zeit)}: {p.wert} – {bezeichnung(art, p.wert)}"
                onclick={() => (gewaehlt = p)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (gewaehlt = p)} class="tipp" />
        <circle cx={x(p.zeit)} cy={y(p.wert)} r={gewaehlt?.id === p.id ? 7 : 5}
                fill={farbe(art, p.wert, einstellungen.farbstaerke)} class="punkt" />
      {/each}
    </svg>
  {/if}

  {#if gewaehlt}
    <div class="eintrag" role="status">
      <span><strong>{gewaehlt.wert}</strong> – {bezeichnung(art, gewaehlt.wert)}</span>
      <span class="leise">Ereignis: {datum(gewaehlt.zeit)} · Eingabe: {datum(gewaehlt.zeit)}</span>
      <button class="klein" onclick={() => (gewaehlt = null)} aria-label="Eintrag schließen">✕</button>
    </div>
  {/if}
</figure>

<style>
  .diagramm { margin: 0; display: grid; gap: 8px; }
  figcaption { text-align: center; }
  svg { width: 100%; height: auto; overflow: visible; }
  .gitter { stroke: color-mix(in srgb, var(--leise) 25%, transparent); stroke-width: 1; }
  .achse { fill: var(--leise); font-size: 12px; }
  .schnitt { stroke: var(--blau); stroke-width: 1.5; stroke-dasharray: 6 5; }
  .verlauf { fill: none; stroke: color-mix(in srgb, var(--text) 45%, transparent); stroke-width: 1.8; stroke-linejoin: round; }
  .punkt { stroke: var(--karte); stroke-width: 1.5; pointer-events: none; transition: r 0.15s ease; }
  .tipp { cursor: pointer; }
  .tipp:focus-visible { outline: none; stroke: var(--blau); stroke-width: 3; }
  .eintrag { display: flex; justify-content: center; gap: 12px; align-items: center; flex-wrap: wrap; padding: 10px 12px; border-radius: 12px; background: var(--hintergrund); }
  .klein { margin-left: auto; min-width: 44px; min-height: 44px; border: none; background: none; color: var(--leise); cursor: pointer; }
</style>
