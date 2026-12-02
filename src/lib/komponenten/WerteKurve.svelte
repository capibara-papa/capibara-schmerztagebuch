<!--
  WerteKurve.svelte – Diagramm für echte Messwerte (22.11.2026, Verlauf: Blutzucker, Blutdruck, Insulin).
  Anders als die 1–10-Kurven: die Achse passt sich den Werten an (mg/dl, mmHg, Einheiten).
  • art „linie“: je Reihe eine Linie mit Punkten (Blutzucker; Blutdruck oben/unten + Puls)
  • art „saeulen“: je Tag eine Säule, nach Reihen gestapelt (Insulin je Sorte, Einheiten pro Tag)
  Nur Darstellung der eigenen Werte – keine Bewertung, keine Zielbereiche.
-->
<script lang="ts">
  export interface WReihe { name: string; farbe: string; punkte: { zeit: number; wert: number }[]; gestrichelt?: boolean }
  interface Props { titel: string; einheit: string; reihen: WReihe[]; vonMs: number; bisMs: number; art?: 'linie' | 'saeulen' }
  let { titel, einheit, reihen, vonMs, bisMs, art = 'linie' }: Props = $props();

  const B = 640, H = 230, x0 = 46, x1 = B - 12, y0 = 14, y1 = H - 28;
  const TAG = 86_400_000;
  const tagVon = (ms: number) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };

  // Säulen: Einheiten je Tag und Reihe aufsummieren
  const tage = $derived.by(() => {
    if (art !== 'saeulen') return [] as { tag: number; teile: { farbe: string; name: string; wert: number }[]; summe: number }[];
    const je = new Map<number, Map<string, number>>();
    for (const r of reihen) for (const p of r.punkte) {
      const t = tagVon(p.zeit), m = je.get(t) ?? new Map();
      m.set(r.name, (m.get(r.name) ?? 0) + p.wert); je.set(t, m);
    }
    return [...je].sort((a, b) => a[0] - b[0]).map(([tag, m]) => {
      const teile = reihen.filter((r) => m.has(r.name)).map((r) => ({ farbe: r.farbe, name: r.name, wert: m.get(r.name)! }));
      return { tag, teile, summe: teile.reduce((a, t) => a + t.wert, 0) };
    });
  });

  const alle = $derived(art === 'saeulen' ? tage.map((t) => t.summe) : reihen.flatMap((r) => r.punkte.map((p) => p.wert)));
  const leer = $derived(!alle.length);

  // Werteachse: „schöne“ Schritte, ein wenig Luft über und unter den Werten
  const achse = $derived.by(() => {
    if (!alle.length) return { min: 0, max: 1, striche: [] as number[] };
    let lo = art === 'saeulen' ? 0 : Math.min(...alle), hi = Math.max(...alle);
    if (hi === lo) { hi += 5; lo = Math.max(0, lo - 5); }
    const roh = (hi - lo) / 4;
    const mag = 10 ** Math.floor(Math.log10(roh));
    const schritt = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= roh) ?? 10 * mag;
    const min = art === 'saeulen' ? 0 : Math.floor(lo / schritt) * schritt - (lo % schritt === 0 ? schritt : 0);
    const max = Math.ceil(hi / schritt) * schritt + (hi % schritt === 0 ? schritt : 0);
    const striche: number[] = [];
    for (let v = Math.max(0, min); v <= max + 1e-9; v += schritt) striche.push(Math.round(v * 10) / 10);
    return { min: Math.max(0, min), max, striche };
  });
  const X = (ms: number) => x0 + ((ms - vonMs) / Math.max(1, bisMs - vonMs)) * (x1 - x0);
  const Y = (w: number) => y1 - ((w - achse.min) / Math.max(1e-9, achse.max - achse.min)) * (y1 - y0);
  const datum = (ms: number) => new Date(ms).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  const komma = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

  // Zeitachse: Anfang, Mitte, Ende
  const zeitStriche = $derived([vonMs, (vonMs + bisMs) / 2, bisMs]);
  const saeulenBreite = $derived(Math.max(3, Math.min(22, ((x1 - x0) / Math.max(1, (bisMs - vonMs) / TAG)) * 0.6)));

  // Kurzfassung unter dem Diagramm: letzter Wert je Reihe
  const zuletzt = $derived(reihen.filter((r) => r.punkte.length).map((r) => ({ ...r, letzter: r.punkte[r.punkte.length - 1] })));
  let gewaehlt: { text: string; x: number; y: number } | null = $state(null);
</script>

<figure class="wkurve">
  <figcaption><strong>{titel}</strong> <span class="leise">({einheit})</span></figcaption>
  {#if leer}
    <p class="leise">Keine Werte im gewählten Zeitraum.</p>
  {:else}
    <svg viewBox="0 0 {B} {H}" role="img" aria-label="{titel}: {art === 'saeulen' ? `${tage.length} Tage` : reihen.map((r) => `${r.name} ${r.punkte.length} Werte`).join(', ')}">
      {#each achse.striche as s}
        <line x1={x0} x2={x1} y1={Y(s)} y2={Y(s)} class="raster" />
        <text x={x0 - 6} y={Y(s) + 4} text-anchor="end" class="schrift">{komma(s)}</text>
      {/each}
      {#each zeitStriche as t, i}
        <text x={X(t)} y={H - 8} text-anchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} class="schrift">{i === 2 ? 'heute' : datum(t)}</text>
      {/each}
      {#if art === 'saeulen'}
        {#each tage as t (t.tag)}
          {@const xm = Math.min(Math.max(X(t.tag + TAG / 2), x0 + saeulenBreite / 2), x1 - saeulenBreite / 2)} <!-- Tagesmitte, aber nie über den Rand -->
          {#each t.teile as teil, i}
            {@const unten = t.teile.slice(0, i).reduce((a, x) => a + x.wert, 0)}
            {@const info = `${datum(t.tag)}: ${komma(teil.wert)} ${einheit} ${teil.name}`}
            <rect x={xm - saeulenBreite / 2} width={saeulenBreite} y={Y(unten + teil.wert)} height={Math.max(1, Y(unten) - Y(unten + teil.wert))}
                  fill={teil.farbe} rx="2" role="button" tabindex="0" aria-label={info}
                  onclick={() => (gewaehlt = { text: info, x: xm, y: Y(unten + teil.wert) })}
                  onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (gewaehlt = { text: info, x: xm, y: Y(unten + teil.wert) })} />
          {/each}
        {/each}
      {:else}
        {#each reihen as r (r.name)}
          {#if r.punkte.length > 1}
            <path d={r.punkte.map((p, i) => `${i ? 'L' : 'M'}${X(p.zeit).toFixed(1)} ${Y(p.wert).toFixed(1)}`).join(' ')} fill="none" stroke={r.farbe}
                  stroke-width="2.2" stroke-linejoin="round" stroke-dasharray={r.gestrichelt ? '6 5' : undefined} />
          {/if}
          {#each r.punkte as p}
            <!-- große, unsichtbare Tippfläche + sichtbarer Punkt -->
            {@const info = `${new Date(p.zeit).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}: ${r.name} ${komma(p.wert)}`}
            <circle cx={X(p.zeit)} cy={Y(p.wert)} r="12" fill="transparent" class="tipp" role="button" tabindex="0" aria-label={info}
                    onclick={() => (gewaehlt = { text: info, x: X(p.zeit), y: Y(p.wert) })}
                    onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (gewaehlt = { text: info, x: X(p.zeit), y: Y(p.wert) })} />
            <circle cx={X(p.zeit)} cy={Y(p.wert)} r="3.6" fill={r.farbe} class="punkt" />
          {/each}
        {/each}
      {/if}
      {#if gewaehlt}
        <text x={Math.min(Math.max(gewaehlt.x, x0 + 90), x1 - 90)} y={Math.max(gewaehlt.y - 12, y0 + 10)} text-anchor="middle" class="blase">{gewaehlt.text}</text>
      {/if}
    </svg>
    <p class="legende">
      {#each zuletzt as r (r.name)}
        <span><i style:background={r.farbe} class:strich={r.gestrichelt}></i>{r.name}{#if art === 'linie'}: zuletzt <b>{komma(r.letzter.wert)}</b>{/if}</span>
      {/each}
    </p>
  {/if}
</figure>

<style>
  .wkurve { margin: 0; display: grid; gap: 6px; background: var(--karte); border-radius: 16px; padding: 14px; }
  figcaption { text-align: center; }
  svg { width: 100%; height: auto; overflow: visible; }
  .raster { stroke: color-mix(in srgb, var(--leise) 22%, transparent); stroke-width: 1; }
  .schrift { fill: var(--leise); font-size: 12px; }
  .punkt { stroke: var(--karte); stroke-width: 1.4; pointer-events: none; }
  .tipp { cursor: pointer; }
  rect { cursor: pointer; }
  .blase { fill: var(--text); font-size: 13px; font-weight: 600; paint-order: stroke; stroke: var(--karte); stroke-width: 4px; }
  .legende { margin: 0; display: flex; flex-wrap: wrap; gap: 4px 14px; justify-content: center; font-size: 0.88rem; }
  .legende span { display: inline-flex; align-items: center; gap: 6px; }
  .legende i { width: 14px; height: 4px; border-radius: 2px; display: inline-block; }
  .legende i.strich { background-image: linear-gradient(90deg, transparent 50%, var(--karte) 50%); background-size: 6px 4px; }
</style>
