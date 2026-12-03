<!--
  Ansicht.svelte – zeigt eine anatomische Detailansicht (Ebene 2 oder 3).
  • Formen aus anatomie.ts; für die linke Körperseite wird gespiegelt.
  • Tippen wählt eine Zone, Doppeltippen (oder „genauer“) öffnet die nächste Ebene.
  • Unter der Zeichnung steht eine Liste aller Bereiche („Was ist was?“) – ebenfalls antippbar,
    gut für Screenreader und für alle, die lieber lesen als zielen.
  • Zonen mit einer weiteren Ebene haben einen kleinen Punkt und in der Liste ein „›“.
  • Höchstens 4 Ebenen (02.12.2026, design/ebenen.ts): ob es tiefer geht, entscheidet `kannTiefer`.
    Bei Sehne, Band und Wirbel erscheinen die feinen Stellen als Knöpfe unter dem Bild statt als weitere Ebene –
    der gespeicherte Name ist derselbe wie früher („… – Supraspinatussehne – Sehnenmitte“).
-->
<script lang="ts">
  import { untrack, tick } from 'svelte';
  import { einstellungen } from '../einstellungen.svelte';
  import { ANSICHTEN, type AZone } from '../design/anatomie';
  import { GEWEBE, type Gewebe } from '../design/orthopaedie';
  import { istFeinwahl } from '../design/ebenen';
  import { formenMerken, gemerkteFormen } from '../design/flaechen-speicher';
  import { messen, istGuss } from '../design/flaechen-messen';
  import { vorberechnet, vorratSchluessel } from '../design/flaechen-vorrat';

  interface Props {
    id: string;                                 // Kennung der Ansicht
    spiegeln?: boolean;                         // linke Körperseite
    vorsatz: string;                            // z. B. „Rechtes Knie“ – vor alle Namen
    gewaehlt?: string[];                        // vollständige Namen
    farbe?: (name: string) => string | null;    // z. B. Schmerzfarbe in der Tagesfigur
    tippen?: (name: string) => void;
    tiefer?: (zone: AZone, name: string) => void;
    schweben?: (name: string | null) => void;   // Bereich unter der Maus (oben groß benennen)
    liste?: boolean;                            // Liste „Was ist was?“ anzeigen
    fokus?: string[];                           // passende Teile (Rest blass), siehe FOKUS in orthopaedie.ts
    kannTiefer?: (zone: AZone) => boolean;      // darf diese Stelle noch eine Ebene tiefer öffnen?
  }
  let { id, spiegeln = false, vorsatz, gewaehlt = [], farbe = () => null, tippen, tiefer, schweben, liste = true, fokus,
        kannTiefer = () => true }: Props = $props();
  /** Führt diese Stelle wirklich eine Ebene tiefer? (Feinwahl zählt nicht – die kommt als Knöpfe) */
  const geht = (z: AZone) => !!z.tiefer && !!tiefer && !istFeinwahl(z.tiefer) && kannTiefer(z);
  /** Hat diese Stelle feine Unterteilungen als Knöpfe? */
  const fein = (z: AZone) => !!tippen && istFeinwahl(z.tiefer) && !!ANSICHTEN[z.tiefer!];
  // Stelle, deren Feinwahl-Knöpfe gerade unter dem Bild stehen
  let feinFuer: AZone | null = $state(null);
  const blass = (n: string) => !!fokus?.length && !fokus.includes(n);

  // Eigene Kennung für den Farbverlauf (mehrere Ansichten auf einer Seite stören sich sonst)
  const verlauf = 'v' + Math.random().toString(36).slice(2, 8);

  /** Bereich hervorheben und oben benennen */
  const zeigen = (n: string) => { hervor = n; schweben?.(n); };
  const loslassen = () => { hervor = ''; schweben?.(null); };

  const a = $derived(ANSICHTEN[id]);
  const breite = $derived(a.box[0] * 2 + a.box[2]);
  // Gewebearten dieser Ansicht (für die Farb-Legende); leer bei den Außenansichten
  const gewebeArten = $derived([...new Set([...a.zonen.map((z) => z.gewebe), ...(a.bild ?? []).map((b) => b.gewebe)])].filter((g): g is Gewebe => !!g));
  /** Vollständiger Name, z. B. „Rechtes Knie: Kniescheibe“ bzw. „… – Oberer Rand“ */
  const voll = (z: AZone) => (vorsatz.includes(': ') ? `${vorsatz} – ${z.name}` : `${vorsatz}: ${z.name}`);

  let hervor = $state(''); // Zone unter dem Finger / der Maus

  // Zonen, die nur bei einer bestimmten Figur gelten (z. B. Penis beim Mann), passend zur gewählten Figur
  const zonenSichtbar = $derived(a.zonen.filter((z) => !z.nur || z.nur.includes(einstellungen.figur as 'mann' | 'frau' | 'divers')));

  // ---------- „Aus einem Guss“ (E4, 02.12.2026) ----------
  // Außenansichten (ohne Gewebe-Strukturen): der Umriss ist lückenlos in Flächen aufgeteilt (design/flaechen.ts).
  // Normalerweise beim Bauen vorausberechnet (flaechen-vorrat.ts) – sonst einmal hier gerechnet und gemerkt.
  const guss = $derived(istGuss(a));
  let formen: Record<string, string> | null = $state(null);
  $effect(() => {
    const ansicht = id, gussAn = guss, figur = einstellungen.figur as string, zonen = zonenSichtbar, an = a;
    untrack(() => {
      if (!gussAn) { formen = null; return; }
      const schluessel = 'ansicht|' + vorratSchluessel(ansicht, an, figur);
      const sofort = vorberechnet(ansicht, an, zonen, figur) ?? gemerkteFormen(schluessel);
      formen = sofort;
      if (sofort) return;
      void tick().then(() => {
        const f = messen(an, zonen);
        if (f && id === ansicht) { formenMerken(schluessel, f); formen = f; }
      });
    });
  });
  // Stellen ohne eigene Fläche (Insel, z. B. außerhalb des Umrisses) werden zuletzt gezeichnet → liegen obenauf
  const zonenReihe = $derived(formen ? [...zonenSichtbar.filter((z) => formen![z.name]), ...zonenSichtbar.filter((z) => !formen![z.name])] : zonenSichtbar);

  // Doppeltipp-Erkennung (350 ms, gleiche Zone)
  let letzter = { name: '', zeit: 0 };
  // Siehe Figur.svelte: Finger und Maus melden sich über pointerup, Bildschirmleser über click.
  // Ein click direkt nach einem pointerup wird übersprungen, sonst schaltet die Auswahl zweimal um.
  let zeigerZeit = 0;
  function zeigerTipp(z: AZone) { zeigerZeit = performance.now(); tipp(z); }
  function klickTipp(z: AZone) { if (performance.now() - zeigerZeit < 700) return; tipp(z); }

  function tipp(z: AZone) {
    const n = voll(z), jetzt = performance.now();
    if (fein(z)) feinFuer = z;
    if (geht(z) && letzter.name === n && jetzt - letzter.zeit < 350) {
      tippen?.(n); // ersten Tipp zurücknehmen
      letzter = { name: '', zeit: 0 };
      tiefer!(z, n);
      return;
    }
    letzter = { name: n, zeit: jetzt };
    tippen?.(n);
  }
  function taste(ev: KeyboardEvent, z: AZone) {
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); tippen?.(voll(z)); }
    if ((ev.key === '+' || ev.key === 'z') && geht(z)) { ev.preventDefault(); tiefer!(z, voll(z)); }
    if ((ev.key === '+' || ev.key === 'z') && fein(z)) { ev.preventDefault(); feinFuer = z; }
  }

  // Mittelpunkte der Zonen mit weiterer Ebene – nach dem Zeichnen vom Browser ausgemessen
  let svg: SVGSVGElement | undefined = $state();
  let mitten: Record<string, [number, number]> = $state({});
  $effect(() => {
    void id; void formen; // bei jeder neuen Ansicht (und nach dem Aufteilen) neu messen
    if (!svg) return;
    const m: Record<string, [number, number]> = {};
    svg.querySelectorAll<SVGPathElement>('path[data-tiefer="1"]').forEach((p) => {
      const b = p.getBBox();
      m[p.dataset.name!] = [b.x + b.width / 2, b.y + b.height / 2];
    });
    mitten = m;
  });

  // Sehr kleine Zonen (unter 24 px breit oder hoch) bekommen eine unsichtbare, größere
  // Tippfläche drumherum, damit sie mit dem Finger gut zu treffen sind.
  let klein: string[] = $state([]);
  $effect(() => {
    void id; void formen; // bei jeder neuen Ansicht (und nach dem Aufteilen) neu messen
    if (!svg) return;
    const messen = () => {
      klein = [...svg!.querySelectorAll<SVGPathElement>('path.z')]
        // Guss-Ansichten: alles unter 44 px gilt als klein (Fingerbreite); gezeichnete Ansichten wie bisher 24 px
        .filter((p) => { const b = p.getBoundingClientRect(), g = p.classList.contains('guss') ? 44 : 24; return b.width < g || b.height < g; })
        .map((p) => p.dataset.name!);
    };
    messen();
    // Bei Größenänderung (Drehen des Handys, Fenster) neu messen
    const beobachter = new ResizeObserver(messen);
    beobachter.observe(svg);
    return () => beobachter.disconnect();
  });
  // Zonen, die nur bei einer bestimmten Figur gelten (z. B. Penis beim Mann), passend zur gewählten Figur
  // Liste: passende Teile zuerst (in der Reihenfolge von FOKUS), dann der Rest
  const listeSortiert = $derived(fokus?.length
    ? [...fokus.map((f) => zonenSichtbar.find((z) => z.name === f)).filter((z): z is AZone => !!z), ...zonenSichtbar.filter((z) => !fokus.includes(z.name))]
    : zonenSichtbar);
  // Ab 8 Stellen gilt die Liste als „lang“ → anfangs zugeklappt (die Figur ist der Hauptweg)
  const lang = $derived(listeSortiert.length > 8);
</script>

<figure class="ansicht">
  <svg bind:this={svg} viewBox={a.box.join(' ')} role="group" aria-label="{vorsatz} – {a.titel}" class:guss-bild={!!formen}>
    <defs>
      <!-- Weiche Schattierung wie bei der großen Figur: zu den Rändern hin etwas dunkler -->
      <linearGradient id={verlauf} x1="0" x2="1"><stop offset="0" class="rand" /><stop offset="0.5" class="mitte" /><stop offset="1" class="rand" /></linearGradient>
    </defs>
    <g transform={spiegeln ? `translate(${breite},0) scale(-1,1)` : undefined}>
      {#each a.umriss as u}<path d={u} class="umriss" style:fill="url(#{verlauf})" />{/each}
      <!-- Gezeichnete Strukturen im Hintergrund (Knochen usw.), nicht antippbar -->
      {#each a.bild ?? [] as b}<path d={b.d} class="bild" style:fill={GEWEBE[b.gewebe].farbe} />{/each}
      <!-- Unsichtbare Tippflächen für kleine Zonen (nur Maus/Finger; Tastatur nutzt die Zone selbst).
           Gezeichnete Ansichten: darunter. Guss-Ansichten: OBENAUF, sonst „klauen“ die Nachbarflächen den Tipp (Gate 2). -->
      {#snippet treffer()}
        {#each zonenSichtbar as z (z.name)}
          {#if klein.includes(z.name)}
            <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
            <path d={formen?.[z.name] ?? z.d} class="treffer" class:gross={!!formen} aria-hidden="true" onpointerup={() => zeigerTipp(z)} onclick={() => klickTipp(z)}
                  onpointerenter={() => zeigen(voll(z))} onpointerleave={loslassen} />
          {/if}
        {/each}
      {/snippet}
      {#if !formen}{@render treffer()}{/if}
      {#each zonenReihe as z (z.name)}
        {@const n = voll(z)}
        <path d={formen?.[z.name] ?? z.d} class="z" class:guss={!!formen} class:blass={blass(z.name)} class:g={!!z.gewebe} style:--g={z.gewebe ? GEWEBE[z.gewebe].farbe : undefined} class:an={gewaehlt.includes(n)} class:hervor={hervor === n}
              style:fill={farbe(n) ?? undefined}
              data-name={z.name} data-tiefer={geht(z) || fein(z) ? '1' : undefined}
              role="button" tabindex="0" aria-label={n + (geht(z) ? ', doppelt tippen für mehr Details' : fein(z) ? ', genauere Stellen als Knöpfe darunter' : '')}
              aria-pressed={gewaehlt.includes(n)}
              onpointerup={() => zeigerTipp(z)} onclick={() => klickTipp(z)} onkeydown={(ev) => taste(ev, z)}
              onpointerenter={() => zeigen(n)} onpointerleave={loslassen} />
        {#if (geht(z) || fein(z)) && mitten[z.name]}
          <circle cx={mitten[z.name][0]} cy={mitten[z.name][1]} r={formen ? 2.6 : 3.5} class="mehr" aria-hidden="true" />
        {/if}
      {/each}
      {#if formen}{@render treffer()}{/if}
      <!-- Feine Zeichenlinien (Gesicht, Muskeln, Falten) über den Zonen; nicht antippbar -->
      {#each a.linien ?? [] as l}<path d={l} class="linie" />{/each}
    </g>
    <!-- Beschriftungen nicht spiegeln (sonst wäre die Schrift seitenverkehrt) -->
    {#each a.texte ?? [] as t}
      <text x={spiegeln ? breite - t.x : t.x} y={t.y} text-anchor="middle" class="text">{t.t}</text>
    {/each}
  </svg>

  <!-- Feinwahl (statt einer weiteren Ebene): genaue Stellen an Sehne, Band oder Wirbel als Knöpfe -->
  {#if feinFuer && ANSICHTEN[feinFuer.tiefer!]}
    {@const basis = voll(feinFuer)}
    <div class="feinwahl" role="group" aria-label="Genauer bei {feinFuer.name}">
      <p class="feinkopf"><span>Genauer bei <strong>{feinFuer.name}</strong></span>
        <button class="zu" aria-label="Feinwahl schließen" onclick={() => (feinFuer = null)}>✕</button></p>
      <div class="feinknoepfe">
        {#each ANSICHTEN[feinFuer.tiefer!].zonen as fz (fz.name)}
          {@const fn = `${basis} – ${fz.name}`}
          <button class:an={gewaehlt.includes(fn)} aria-pressed={gewaehlt.includes(fn)} onclick={() => tippen?.(fn)}>{fz.name}</button>
        {/each}
      </div>
    </div>
  {/if}

  <!-- Legende: welche Farbe ist welches Gewebe? -->
  {#if gewebeArten.length}
    <p class="legende">{#each gewebeArten as g}<span><i style:background={GEWEBE[g].farbe}></i>{GEWEBE[g].wort}</span>{/each}</p>
  {/if}

  {#if liste}
    <!-- Liste „Was ist was?“: bei großen Bereichen (viele Stellen) zum Aufklappen (Wunsch 22.11.2026), sonst gleich offen -->
    <figcaption>
      <details class="wasistwas" open={!lang || !!fokus?.length}>
      <summary class="kopf">Was ist was? <small>{listeSortiert.length} Stellen{lang ? ' – antippen zum Aufklappen' : ''}</small></summary>
      <ul>
        {#each listeSortiert as z, i (z.name)}
          {@const n = voll(z)}
          {#if fokus?.length && i === fokus.filter((f) => zonenSichtbar.some((x) => x.name === f)).length && i > 0}
            <li class="trenner">Weitere Stellen in dieser Ansicht:</li>
          {/if}
          <li class:blass-li={blass(z.name)}>
            <button class:an={gewaehlt.includes(n)} class:hervor={hervor === n} aria-pressed={gewaehlt.includes(n)}
                    onclick={() => tippen?.(n)}
                    onpointerenter={() => zeigen(n)} onpointerleave={loslassen}
                    onfocus={() => zeigen(n)} onblur={loslassen}>{z.name}</button>
            {#if geht(z)}
              <button class="genauer" aria-label="{z.name} genauer ansehen" onclick={() => tiefer!(z, n)}>genauer ›</button>
            {:else if fein(z)}
              <button class="genauer" aria-label="{z.name}: genauere Stellen zeigen" onclick={() => (feinFuer = z)}>genauer ›</button>
            {/if}
          </li>
        {/each}
      </ul>
      </details>
    </figcaption>
  {/if}
</figure>

<style>
  /* Unsichtbare Tippfläche: nur der breite, durchsichtige Rand reagiert auf Tippen */
  .treffer { fill: none; stroke: transparent; stroke-width: 22px; vector-effect: non-scaling-stroke;
             pointer-events: stroke; cursor: pointer; }
  .treffer.gross { stroke-width: 30px; } /* ±15 px um die Fläche → mit kleinen Flächen etwa Fingerbreite */
  .ansicht { margin: 0; display: grid; gap: 10px; }
  svg { width: 100%; height: auto; max-height: 60vh; touch-action: manipulation; }
  .linie { fill: none; stroke: color-mix(in srgb, var(--leise) 65%, transparent); stroke-width: 1.2;
           stroke-linecap: round; pointer-events: none; }
  /* Körperton: aus den Design-Farben (hell/dunkel/Kontrast passen automatisch), leicht warm getönt */
  .rand { stop-color: color-mix(in srgb, var(--leise) 24%, color-mix(in srgb, var(--akzent) 7%, var(--karte))); }
  .mitte { stop-color: color-mix(in srgb, var(--akzent) 4%, var(--karte)); }
  .umriss { stroke: color-mix(in srgb, var(--leise) 70%, transparent); stroke-width: 1.5; pointer-events: none;
            filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.12)); }
  /* leicht durchscheinend, damit die Schattierung des Umrisses sichtbar bleibt */
  .z { fill: color-mix(in srgb, var(--leise) 13%, transparent); stroke: color-mix(in srgb, var(--leise) 75%, transparent);
       stroke-width: 1.2; cursor: pointer; transition: fill 0.15s ease; }
  /* Orthopädische Ansichten: jede Struktur in ihrer Gewebefarbe */
  .bild { stroke: #8d8d84; stroke-width: 1; opacity: 0.55; pointer-events: none; }
  .z.g { fill: var(--g); stroke: #5f5f58; }
  .z.g.hervor { fill: color-mix(in srgb, var(--blau) 45%, var(--g)); }
  .z.g.an { fill: var(--akzent); }
  .legende { margin: 0; display: flex; justify-content: center; flex-wrap: wrap; gap: 4px 14px; font-size: 0.82rem; color: var(--leise); }
  .legende span { display: inline-flex; justify-content: center; align-items: center; gap: 5px; }
  .legende i { width: 14px; height: 14px; border-radius: 4px; border: 1px solid #5f5f58; display: inline-block; }
  .z.hervor { fill: color-mix(in srgb, var(--blau) 30%, var(--karte)); }
  .z.an { fill: var(--akzent); stroke: var(--text); stroke-width: 1.6; }
  .z:focus { outline: none; } /* Antippen/Klicken: kein schwarzer Browser-Kasten; Tastatur s. u. */
  .z:focus-visible { outline: none; stroke: var(--blau); stroke-width: 3; }
  /* „Aus einem Guss“: der Körper bleibt eine Fläche, die Bereiche trennt nur eine feine helle Naht.
     Angetippt/gewählt hebt sich der ganze Bereich farbig hervor (doppelte Kontur statt teurer Leucht-Filter). */
  .z.guss { fill: transparent; stroke: color-mix(in srgb, var(--leise) 48%, transparent); stroke-width: 1.4;
            stroke-linejoin: round; }
  /* K2 (03.12.2026): In Guss-Ansichten sind Zeichenlinien (Schlüsselbein, Muskelbögen, Falten) nur Bleistift –
     heller und dünner als die Nähte. So sieht man sofort, wo eine antippbare Fläche endet. */
  .guss-bild .linie { stroke: color-mix(in srgb, var(--leise) 30%, transparent); stroke-width: 0.8; }
  .z.guss.hervor { fill: color-mix(in srgb, var(--blau) 22%, transparent); }
  .z.guss.an { fill: color-mix(in srgb, var(--akzent) 78%, transparent); stroke: var(--karte); stroke-width: 2.2;
               filter: none; }
  .z.guss.an.hervor { fill: color-mix(in srgb, var(--akzent) 90%, var(--blau)); }
  .z.guss:focus-visible { stroke: var(--blau); stroke-width: 3.5; }
  .mehr { fill: var(--text); opacity: 0.55; pointer-events: none; }
  /* In den Guss-Ansichten zurückhaltender: kleiner, blasser Punkt für „hier geht es genauer“ */
  .guss-bild .mehr { opacity: 0.28; }
  .text { fill: var(--leise); font-size: 13px; }
  .kopf { margin: 0 0 6px; font-weight: 500; }
  .wasistwas > summary { list-style: none; cursor: pointer; min-height: 44px; display: grid; align-content: center; justify-items: center; gap: 1px; }
  .wasistwas > summary::-webkit-details-marker { display: none; }
  .wasistwas > summary small { font-weight: 400; font-size: 0.8rem; color: var(--leise); }
  .wasistwas > summary::after { content: '▾'; color: var(--leise); font-size: 0.8rem; }
  .wasistwas[open] > summary::after { content: '▴'; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; justify-content: center; flex-wrap: wrap; gap: 6px; }
  li { display: flex; justify-content: center; }
  li button {
    min-height: 44px; padding: 0 12px; border-radius: 999px; cursor: pointer; font-size: 0.88rem; color: var(--text);
    border: 1px solid color-mix(in srgb, var(--leise) 35%, transparent); background: transparent;
  }
  /* Überfahrener Bereich: Name und Zeichnung färben sich gemeinsam */
  li button.hervor { background: color-mix(in srgb, var(--blau) 30%, var(--karte)); border-color: var(--blau); }
  li button.an { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); }
  li button.an.hervor { background: color-mix(in srgb, var(--blau) 35%, var(--akzent)); }
  li button.genauer { margin-left: -4px; color: var(--blau); border-color: var(--blau); }
  /* Fokus: nicht passende Teile blass (bleiben antippbar) */
  .z.blass { opacity: 0.3; }
  li.blass-li { opacity: 0.6; }
  /* Feinwahl-Knöpfe unter dem Bild */
  .feinwahl { display: grid; gap: 8px; justify-items: center; padding: 10px; border-radius: 14px;
              background: color-mix(in srgb, var(--akzent) 10%, var(--karte)); border: 1px solid color-mix(in srgb, var(--akzent) 45%, transparent); }
  .feinkopf { margin: 0; display: flex; align-items: center; justify-content: center; gap: 4px; }
  .feinkopf span { text-align: center; }
  .feinkopf .zu { min-width: 44px; min-height: 44px; border: none; background: none; cursor: pointer; color: var(--leise); font-size: 1rem; }
  .feinknoepfe { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
  .feinknoepfe button { min-height: 44px; padding: 0 14px; border-radius: 999px; cursor: pointer; font-size: 0.9rem; color: var(--text);
                       border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); background: var(--karte); }
  .feinknoepfe button.an { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); }
  li.trenner { width: 100%; font-size: 0.8rem; color: var(--leise); margin-top: 4px; }
</style>
