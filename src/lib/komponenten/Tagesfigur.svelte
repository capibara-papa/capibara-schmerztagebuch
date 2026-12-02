<!--
  Tagesfigur.svelte – große Figur, die den heutigen Stand zeigt (Entwurf 4 „Beschriftet“).
  • Schmerzstellen in ihrer Farbe, Linien zu Name und Wert.
  • Kopf zeigt das geistige Befinden (Farbe und Gesicht), oben stehen beide Befindlichkeitswerte.
  • Antippen einer Beschriftung oder Stelle öffnet die anatomische Detailansicht der Region,
    genau eingetragene Stellen sind dort farbig.
  • Reine Anzeige: keine Bewertung, keine Schlussfolgerung.
-->
<script lang="ts">
  import Figur from './Figur.svelte';
  import Ansicht from './Ansicht.svelte';
  import { ort, VORN, HINTEN, ansichtZu } from '../design/koerper';
  import { ANSICHTEN } from '../design/anatomie';
  import { farbe, stimmung } from '../design/skalen';
  import { einstellungen } from '../einstellungen.svelte';
  import { heute } from '../entwurf.svelte';
  import { feinLage } from '../design/feinort';

  let ebene: { id: string; spiegeln: boolean; vorsatz: string } | null = $state(null);

  // Alle heutigen Schmerzstellen mit Lage auf der Figur
  const stellen = $derived(Object.entries(heute.schmerzen).map(([name, wert]) => ({ name, wert, lage: ort(name) })));

  const schmerzFarbe = (w: number) => farbe('schmerz', w, einstellungen.farbstaerke);

  /** Füllfarbe einer Zone der ganzen Figur: genau diese Stelle oder eine feinere darin */
  function zonenFarbe(name: string): string | null {
    if (heute.schmerzen[name] !== undefined) return schmerzFarbe(heute.schmerzen[name]);
    const l = ort(name);
    // Genaue Stellen werden einzeln markiert (siehe unten) – die ganze Zone nur, wenn die genaue Lage unbekannt ist
    const fein = stellen.find((s) => s.name.includes(': ') && !feinLage(s.name) && s.lage && l && s.lage.x === l.x && s.lage.y === l.y);
    return fein ? schmerzFarbe(fein.wert) : null;
  }

  // Beschriftungen links und rechts verteilen, ohne dass sie sich überlappen
  const beschriftungen = $derived.by(() => {
    type E = { name: string; wert: number; x: number; y: number; hinten: boolean; ly: number; links: boolean };
    const liste: E[] = stellen.filter((s) => s.lage).map((s) => {
      const f = feinLage(s.name); // genaue Stelle → Linie genau dorthin
      const x = f?.x ?? s.lage!.x, y = f?.y ?? s.lage!.y;
      return { name: s.name, wert: s.wert, x, y, hinten: f ? f.hinten : s.lage!.hinten, ly: y, links: x < 100 };
    });
    for (const seite of [liste.filter((e) => e.links), liste.filter((e) => !e.links)]) {
      seite.sort((a, b) => a.y - b.y);
      for (let i = 1; i < seite.length; i++) seite[i].ly = Math.max(seite[i].ly, seite[i - 1].ly + 30); // Mindestabstand
    }
    return liste;
  });

  /** Region zur Stelle öffnen */
  function oeffnen(name: string) {
    const haupt = name.includes(': ') ? name.split(': ')[0] : name;
    // Hauptzone suchen: direkt, mit „(hinten)“ oder über den Ort auf der Figur
    const l = ort(name);
    const zone = [...VORN, ...HINTEN].find((z) => z.name === haupt || z.name === `${haupt} (hinten)`)
      ?? (l ? (l.hinten ? HINTEN : VORN).find((z) => l.x === z.x + z.w / 2 && l.y === z.y + z.h / 2) : undefined);
    ebene = zone ? ansichtZu(zone) : null;
  }

  /** Farbe in der Detailansicht: nur genau eingetragene Stellen */
  const detailFarbe = (n: string) => (heute.schmerzen[n] !== undefined ? schmerzFarbe(heute.schmerzen[n]) : null);

  const kopf = $derived(heute.geistig === null ? null : farbe('befinden', heute.geistig, einstellungen.farbstaerke));
</script>

<div class="tf">
  <div class="kopfzeile">
    {#if ebene}
      <button class="zurueck" onclick={() => (ebene = null)}>← Ganze Figur</button>
      <strong>{ebene.vorsatz} – {ANSICHTEN[ebene.id].titel}</strong>
    {:else}
      <span>Geistig <strong>{heute.geistig ?? '–'}</strong>/10</span>
      <span>Körperlich <strong>{heute.koerperlich ?? '–'}</strong>/10</span>
    {/if}
  </div>

  {#if ebene}
    <Ansicht id={ebene.id} spiegeln={ebene.spiegeln} vorsatz={ebene.vorsatz} farbe={detailFarbe} liste={false} />
    <ul class="werte">
      {#each stellen.filter((s) => s.name.startsWith(ebene!.vorsatz)) as s (s.name)}
        <li><span class="punkt" style:background={schmerzFarbe(s.wert)}></span>{s.name}: <strong>{s.wert}/10</strong></li>
      {:else}
        <li class="leise">Heute nichts genauer eingetragen – nur „{ebene.vorsatz}“ allgemein.</li>
      {/each}
    </ul>
  {:else}
    <Figur seite="vorn" farbe={zonenFarbe} kopfFarbe={kopf}
           stimmung={heute.geistig === null ? null : stimmung('befinden', heute.geistig)}
           rahmen={[-82, 0, 364, 440]} tippen={oeffnen}
           beschreibung="Tagesfigur: heutige Schmerzstellen und Befinden">
      {#snippet extra()}
        <!-- Genaue Stellen: nur diesen Bereich einfärben -->
        {#each stellen as s (s.name)}
          {@const f = feinLage(s.name)}
          {#if f}<ellipse cx={f.x} cy={f.y} rx={f.rx} ry={f.ry} class="fein" style:fill={schmerzFarbe(s.wert)} />{/if}
        {/each}
        {#each beschriftungen as e (e.name)}
          {@const lx = e.links ? -8 : 208}
          <g class="beschriftung" role="button" tabindex="0" aria-label="{e.name} {e.wert} von 10, antippen für Details"
             onclick={() => oeffnen(e.name)}
             onkeydown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && oeffnen(e.name)}>
            <line x1={e.x} y1={e.y} x2={lx} y2={e.ly} />
            <circle cx={e.x} cy={e.y} r="3.5" class="markierung" style:fill={schmerzFarbe(e.wert)} />
            <text x={e.links ? lx - 4 : lx + 4} y={e.ly - 2} text-anchor={e.links ? 'end' : 'start'}>{e.name.split(/: | – /).at(-1)}{e.hinten ? ' (hinten)' : ''}</text>
            <text x={e.links ? lx - 4 : lx + 4} y={e.ly + 13} text-anchor={e.links ? 'end' : 'start'} class="wert">{e.wert}/10</text>
          </g>
        {/each}
      {/snippet}
    </Figur>
  {/if}
  <p class="tipp">{ebene ? 'Zurück mit „Ganze Figur“' : 'Antippen für Details'}</p>
</div>

<style>
  .tf { display: flex; flex-direction: column; gap: 8px; }
  .kopfzeile { display: flex; justify-content: center; gap: 18px; align-items: center; flex-wrap: wrap; min-height: 44px; }
  .zurueck {
    min-height: 44px; padding: 0 16px; border-radius: 999px; cursor: pointer; font-size: 0.95rem;
    color: var(--blau); border: 1px solid var(--blau); background: transparent;
  }
  .beschriftung { cursor: pointer; }
  .beschriftung line { stroke: color-mix(in srgb, var(--leise) 80%, transparent); stroke-width: 1; }
  .beschriftung text { fill: var(--text); font-size: 11px; }
  .beschriftung:focus-visible { outline: none; }
  .beschriftung:focus-visible text { fill: var(--blau); }
  .markierung { stroke: #3B3A36; stroke-width: 1; }
  .fein { stroke: #3B3A36; stroke-width: 1; opacity: 0.9; pointer-events: none; }
  .wert { font-weight: 600; fill: var(--text); font-size: 12px; }
  .werte { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  .werte li { display: flex; justify-content: center; align-items: center; gap: 8px; }
  .punkt { width: 14px; height: 14px; border-radius: 50%; border: 1px solid rgba(0, 0, 0, 0.3); flex-shrink: 0; }
  .tipp { margin: 0; text-align: center; color: var(--leise); font-size: 0.85rem; }
</style>
