<!--
  Verlauf.svelte – Auswertung deiner Einträge (mit Korrektur und „irrtümlich“ in der Eintragsliste).
  Befinden geistig und körperlich werden GETRENNT gezeigt, Schmerzen je Beschwerde.
  Zeitfilter wie in der Beschreibung (Abschnitt 12).
  Keine medizinischen Schlussfolgerungen – nur Werte, Datum und (abschaltbar) Durchschnitt.
-->
<script lang="ts">
  import { ruht, RUHE_TAGE } from '../daten/ruhend';
  import Diagramm from '../komponenten/Diagramm.svelte';
  import Eintragsliste from '../komponenten/Eintragsliste.svelte';
  import FotoGalerie from '../komponenten/FotoGalerie.svelte';
  import WerteKurve, { type WReihe } from '../komponenten/WerteKurve.svelte';
  import Monatskalender from '../komponenten/Monatskalender.svelte';
  import MusterKarte from '../komponenten/MusterKarte.svelte';
  import { vitalwerte, ausloeser } from '../daten/speicher.svelte';
  import { musterZeilen } from '../daten/muster';
  import { monatsTage, monateZwischen } from '../daten/monat';
  import { befindlichkeiten, beschwerden, schmerzEintraege } from '../daten/beispiel';
  import { einstellungen, speichern } from '../einstellungen.svelte';

  const TAG = 86_400_000;
  const FILTER = [
    { id: 'heute', text: 'Heute', tage: 1 }, { id: '7', text: '7 Tage', tage: 7 },
    { id: '30', text: '30 Tage', tage: 30 }, { id: '90', text: '3 Monate', tage: 90 },
    { id: '180', text: '6 Monate', tage: 180 }, { id: '365', text: '1 Jahr', tage: 365 },
  ];
  let filter = $state('30');

  // Zeitraum: von Mitternacht vor n Tagen bis jetzt
  const bisMs = Date.now();
  const vonMs = $derived.by(() => {
    const tage = FILTER.find((f) => f.id === filter)?.tage ?? 30;
    const d = new Date(); d.setHours(0, 0, 0, 0);
    return d.getTime() - (tage - 1) * TAG;
  });

  // Beschwerden ohne Wert seit 5 Tagen ruhen (daten/ruhend.ts) – ausgeblendet, auf Knopfdruck sichtbar
  let ruhendeZeigen = $state(false);
  const aktiveBeschwerden = $derived(beschwerden.filter((b) => ruhendeZeigen || !ruht(b.id)));
  const ruhendeZahl = $derived(beschwerden.filter((b) => ruht(b.id)).length);
  const geistig = $derived(befindlichkeiten.map((b) => ({ id: b.id, zeit: b.ereignis, wert: b.geistig })));
  const koerperlich = $derived(befindlichkeiten.map((b) => ({ id: b.id, zeit: b.ereignis, wert: b.koerperlich })));

  // ---------- Monatskalender (1–3 Monate je Zeitraum) und Muster (14.12.2026) ----------
  const imFenster = (iso: string) => { const t = Date.parse(iso); return t >= vonMs && t <= bisMs; };
  const monate = $derived(monateZwischen(vonMs, bisMs, 3).map((m) => ({
    ...m, titel: new Date(m.jahr, m.monat0, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }),
    tage: monatsTage(schmerzEintraege, m.jahr, m.monat0),
  })));
  // Muster nur aus dem gewählten Zeitraum
  const muster = $derived(musterZeilen(ausloeser.filter((a) => imFenster(a.ereignis)), schmerzEintraege.filter((e) => imFenster(e.ereignis))));

  // ---------- Diabetes & Blutdruck (22.11.2026): je ein eigenes Diagramm ----------
  const imZeitraum = $derived(vitalwerte.filter((v) => { const t = Date.parse(v.ereignis); return t >= vonMs && t <= bisMs; }));
  const reihe = (name: string, farbe: string, feld: 'zucker' | 'sys' | 'dia' | 'puls', gestrichelt = false): WReihe =>
    ({ name, farbe, gestrichelt, punkte: imZeitraum.filter((v) => v[feld] !== undefined).map((v) => ({ zeit: Date.parse(v.ereignis), wert: v[feld]! })) });
  const zuckerReihen = $derived([reihe('Blutzucker', '#C2410C', 'zucker')]);
  const druckReihen = $derived([reihe('oben', '#B91C1C', 'sys'), reihe('unten', '#2F6FB0', 'dia'), reihe('Puls', '#6B7280', 'puls', true)]);
  const SORTEN_FARBE: Record<string, string> = { 'kurz wirksam': '#0E7490', 'lang wirksam': '#6D28D9', 'Mischinsulin': '#854D0E' };
  const insulinReihen = $derived.by(() => {
    const sorten = [...new Set(imZeitraum.filter((v) => v.insulin !== undefined).map((v) => v.sorte ?? 'ohne Sorte'))];
    return sorten.map((s): WReihe => ({ name: s, farbe: SORTEN_FARBE[s] ?? '#374151',
      punkte: imZeitraum.filter((v) => v.insulin !== undefined && (v.sorte ?? 'ohne Sorte') === s).map((v) => ({ zeit: Date.parse(v.ereignis), wert: v.insulin! })) }));
  });
  const hatWerte = $derived(vitalwerte.some((v) => v.zucker !== undefined || v.sys !== undefined || v.insulin !== undefined));

  function umschalten<K extends 'durchschnitt' | 'diagramm'>(k: K, w: (typeof einstellungen)[K]) {
    einstellungen[k] = w; speichern();
  }
</script>

<div class="seite">
  <header><h1>Verlauf</h1></header>

  <div class="leiste zeitraum" role="group" aria-label="Zeitraum">
    {#each FILTER as f}
      <button class="chip" class:aktiv={filter === f.id} aria-pressed={filter === f.id} onclick={() => (filter = f.id)}>{f.text}</button>
    {/each}
  </div>
  <div class="leiste">
    <button class="chip" class:aktiv={einstellungen.diagramm === 'linie'} onclick={() => umschalten('diagramm', 'linie')}>Linie</button>
    <button class="chip" class:aktiv={einstellungen.diagramm === 'punkte'} onclick={() => umschalten('diagramm', 'punkte')}>Nur Punkte</button>
    <button class="chip" class:aktiv={einstellungen.durchschnitt} aria-pressed={einstellungen.durchschnitt}
            onclick={() => umschalten('durchschnitt', !einstellungen.durchschnitt)}>Durchschnitt {einstellungen.durchschnitt ? 'an' : 'aus'}</button>
  </div>

  <h2>Befinden</h2>
  <div class="raster">
    <Diagramm titel="Geistiges Befinden" art="befinden" punkte={geistig} {vonMs} {bisMs} lebendig />
    <Diagramm titel="Körperliches Befinden" art="befinden" punkte={koerperlich} {vonMs} {bisMs} lebendig />
  </div>

  <h2>Schmerzen je Beschwerde</h2>
  <div class="raster">
    {#each aktiveBeschwerden as b}
      <Diagramm titel={b.stelle && b.stelle !== b.bezeichnung ? `${b.bezeichnung} · ${b.stelle}` : b.bezeichnung} art="schmerz"
                punkte={schmerzEintraege.filter((e) => e.beschwerde === b.id).map((e) => ({ id: e.id, zeit: e.ereignis, wert: e.staerke }))}
                {vonMs} {bisMs} lebendig />
    {:else}
      <p class="leise">{beschwerden.length ? `In den letzten ${RUHE_TAGE} Tagen kein Schmerz eingetragen.` : 'Noch keine Beschwerden eingetragen.'}</p>
    {/each}
  </div>
  {#if ruhendeZahl}
    <!-- 23.11.2026: über 5 Tage ohne Wert → ausgeblendet (nicht gelöscht), auf Wunsch wieder zeigen -->
    <button class="chip ruhend-knopf" aria-pressed={ruhendeZeigen} onclick={() => (ruhendeZeigen = !ruhendeZeigen)}>
      {ruhendeZeigen ? `Ruhende ausblenden` : `${ruhendeZahl} ruhende Beschwerde${ruhendeZahl === 1 ? '' : 'n'} zeigen (über ${RUHE_TAGE} Tage ohne Wert)`}
    </button>
  {/if}
  {#if schmerzEintraege.length}
    <h2>Monatsübersicht</h2>
    <div class="monate">
      {#each monate as m (m.jahr * 12 + m.monat0)}
        <Monatskalender tage={m.tage} titel={m.titel} jahr={m.jahr} monat0={m.monat0} />
      {/each}
    </div>
  {/if}
  <MusterKarte zeilen={muster} />
  {#if hatWerte}
    <h2>Diabetes & Blutdruck</h2>
    <div class="raster">
      <!-- Reihenfolge wie auf der Seite „Werte“: Blutzucker & Insulin, dann Blutdruck & Puls -->
      <WerteKurve titel="Blutzucker" einheit="mg/dl" reihen={zuckerReihen} {vonMs} {bisMs} />
      <WerteKurve titel="Insulin je Tag" einheit="Einheiten" reihen={insulinReihen} {vonMs} {bisMs} art="saeulen" />
      <WerteKurve titel="Blutdruck und Puls" einheit="mmHg · Puls Schläge/min" reihen={druckReihen} {vonMs} {bisMs} />
    </div>
  {/if}

  <Eintragsliste {vonMs} />
  <FotoGalerie />
  <p class="prototyp">Durchschnitte sind Zusammenfassungen, keine Bewertung.</p>
</div>

<style>
  .leiste { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; }
  /* Zeitraum-Knöpfe in EINER Zeile, am Handy seitlich wischbar; passen sie, stehen sie mittig (Rand-Trick statt center) */
  .zeitraum { flex-wrap: nowrap; overflow-x: auto; justify-content: flex-start; scrollbar-width: none; padding-bottom: 2px; }
  .zeitraum .chip { flex: none; white-space: nowrap; }
  .zeitraum .chip:first-child { margin-left: auto; }
  .zeitraum .chip:last-child { margin-right: auto; }
  /* Raster mit gleich breiten Spalten, Monate oben bündig */
  .monate { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); align-items: start; gap: 16px; }
  .ruhend-knopf { justify-self: center; margin: 4px auto 0; display: block; }
  .chip {
    min-height: 44px; padding: 0 14px; border-radius: 999px; cursor: pointer; font-size: 0.9rem; color: var(--text);
    border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); background: var(--karte);
  }
  .chip.aktiv { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); font-weight: 500; }
  .raster { display: grid; gap: 12px; }
  @media (min-width: 1100px) { .raster { grid-template-columns: 1fr 1fr; } }
  .prototyp { font-size: 0.8rem; color: var(--leise); text-align: center; }
</style>
