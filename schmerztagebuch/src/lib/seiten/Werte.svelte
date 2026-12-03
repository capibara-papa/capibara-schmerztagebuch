<!--
  Werte.svelte – eigener Bereich „Diabetes & Blutdruck“ (Wunsch 22.11.2026: eigenes Symbol in der Leiste).
  Untereinander, jeder Teil mit eigenem „Speichern“ und eigener Liste der letzten 10:
    1. Blutzucker (mg/dl)                 – Stellrad, Tendenz-Pfeil
    2. Blutdruck oben/unten (+ Puls)      – Stellräder, Tendenz-Pfeil
    3. Insulin (Einheiten + Sorte)        – Stellrad
    4. Notfall-Medikament                 – ein Tipp = genommen, mit Uhrzeit
  Eingabe ohne Tippen: Stellrad + −/+; Startwert = zuletzt gemessener Wert.
  Alles wird als Eintrag „vitalwert“ gespeichert und vom Server nach 365 Tagen gelöscht (aufbewahrung.go).
-->
<script lang="ts">
  import { untrack, onMount, tick } from 'svelte';
  import { werteZiel } from '../entwurf.svelte';
  import { fade } from 'svelte/transition';
  import ZahlRad from '../komponenten/ZahlRad.svelte';
  import HilfeKnopf from '../komponenten/HilfeKnopf.svelte';
  import { vitalwerte, neu, jetztIso, alsIrrtuemlichMarkieren, type Vitalwert } from '../daten/speicher.svelte';
  import { tendenz, SCHWELLE, PFEIL } from '../daten/vital';
  import { gewichte, anamnese } from '../anamnese.svelte';
  import { blutzucker, blutdruck, puls as pulsBewertung, gewicht as gewichtBewertung, schlechtere, STUFEN_FARBE, type Bewertung } from '../daten/richtwerte';
  import BmiBalken from '../komponenten/BmiBalken.svelte';

  const datum = (iso: string) => new Date(iso).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const TEXT = { steigend: 'steigend', gleich: 'gleichbleibend', fallend: 'fallend' } as const;

  // Je Teil: nur die passenden Einträge (ältere Einträge können Zucker und Blutdruck gemeinsam enthalten)
  const zuckerListe = $derived(vitalwerte.filter((v) => v.zucker !== undefined));
  const druckListe = $derived(vitalwerte.filter((v) => v.sys !== undefined));
  // Blutzucker & Insulin gehören zusammen (Wunsch 22.11.2026) – gemeinsame Liste
  const zuckerInsulinListe = $derived(vitalwerte.filter((v) => v.zucker !== undefined || v.insulin !== undefined));
  const notfallListe = $derived(vitalwerte.filter((v) => v.notfall));
  const gewichtListe = $derived(vitalwerte.filter((v) => v.gewicht !== undefined));
  const letzte10 = (l: Vitalwert[]) => l.slice(-10).reverse();

  const tZucker = $derived(tendenz(zuckerListe.map((v) => v.zucker!), SCHWELLE.zucker));
  const tDruck = $derived(tendenz(druckListe.map((v) => v.sys!), SCHWELLE.blutdruck));

  // Startwerte (einmalig beim Öffnen): zuletzt gemessen, sonst übliche Werte
  const SORTEN = ['kurz wirksam', 'lang wirksam', 'Mischinsulin'];
  const anfang = untrack(() => {
    const z = vitalwerte.filter((v) => v.zucker !== undefined).at(-1);
    const d = vitalwerte.filter((v) => v.sys !== undefined);
    const i = vitalwerte.filter((v) => v.insulin !== undefined).at(-1);
    return { zucker: z?.zucker ?? 120, sys: d.at(-1)?.sys ?? 130, dia: d.at(-1)?.dia ?? 80, mitPuls: true, // Puls gehört zum Blutdruck (Wunsch 22.11.2026) – standardmäßig dabei
      puls: d.findLast((v) => v.puls !== undefined)?.puls ?? 70, kg: gewichte.at(-1)?.kg ?? anamnese.gewichtKg ?? 75, einheiten: 0, sorte: i?.sorte ?? SORTEN[0] }; // Insulin startet bei 0 = kein Insulin
  });
  let zucker = $state(anfang.zucker);
  let sys = $state(anfang.sys);
  let dia = $state(anfang.dia);
  let mitPuls = $state(anfang.mitPuls);
  let puls = $state(anfang.puls);
  let einheiten = $state(anfang.einheiten);
  let kg = $state(Math.round(anfang.kg * 10) / 10); // Gewicht: startet beim zuletzt gewogenen Wert
  let sorte = $state(anfang.sorte);
  // Insulin-Rad hat eine 0 (Wunsch 22.11.2026): 0 = kein Insulin. Startet immer bei 0,
  // damit nicht aus Versehen bei jeder Messung Insulin mitgespeichert wird.
  const mitInsulin = $derived(einheiten > 0);

  // Notfall-Medikamente: übliche Vorschläge + alles, was schon einmal eingetragen wurde
  const VORSCHLAEGE = ['Traubenzucker', 'Glukagon', 'Nitrospray'];
  const notfallNamen = $derived([...new Set([...notfallListe.map((v) => v.notfall!).reverse(), ...VORSCHLAEGE])]);
  let eigenesOffen = $state(false);
  let eigenes = $state('');

  // Rückmeldung mit „Rückgängig“
  let meldung: { text: string; id: string } | null = $state(null);
  let uhr: ReturnType<typeof setTimeout> | undefined;
  function melden(text: string, id: string) {
    clearTimeout(uhr); meldung = { text, id };
    uhr = setTimeout(() => (meldung = null), 6000);
  }
  function rueckgaengig() {
    if (!meldung) return;
    alsIrrtuemlichMarkieren(meldung.id, 'Direkt nach dem Eintragen rückgängig gemacht');
    meldung = null;
  }

  function speichern(inhalt: Record<string, unknown>, text: string) {
    const e = neu('vitalwert', inhalt, { ereignis: jetztIso() });
    melden(`✓ ${text} gespeichert`, e.id);
  }
  const insulinText = () => `Insulin ${String(einheiten).replace('.', ',')} IE (${sorte})`;
  /** Blutzucker speichern – mit Insulin, wenn der Haken gesetzt ist */
  const zuckerSpeichern = () => speichern({ zucker, ...(mitInsulin ? { insulin: einheiten, sorte } : {}) },
    `Blutzucker ${zucker} mg/dl${mitInsulin ? ` · ${insulinText()}` : ''}`);
  function druckSpeichern() {
    if (dia >= sys) { melden('Der obere Wert muss größer sein als der untere – bitte prüfen.', ''); return; }
    speichern({ sys, dia, ...(mitPuls ? { puls } : {}) }, `Blutdruck ${sys}/${dia}${mitPuls ? ` · Puls ${puls}` : ''}`);
  }
  /** Nur Insulin (ohne Messung) */
  const insulinSpeichern = () => speichern({ insulin: einheiten, sorte }, insulinText());
  const gewichtSpeichern = () => speichern({ gewicht: kg }, `Gewicht ${String(kg).replace('.', ',')} kg`);

  // ---------- Farben (grobe Orientierung, siehe daten/richtwerte.ts) ----------
  const farbeVon = (b: Bewertung | null) => (b ? STUFEN_FARBE[b.stufe] : 'transparent');
  /**
   * Bewertung einer Listenzeile – je Liste nur IHR Wert (ältere Einträge enthalten Zucker und Blutdruck gemeinsam):
   * Blutzucker; Blutdruck mit Puls (die schlechtere zählt); Gewicht über BMI.
   */
  function zeilenBewertung(v: Vitalwert, teil: 'zucker' | 'druck' | 'gewicht'): Bewertung | null {
    if (teil === 'zucker') return v.zucker !== undefined ? blutzucker(v.zucker) : null;
    if (teil === 'druck') return v.sys !== undefined && v.dia !== undefined
      ? schlechtere(blutdruck(v.sys, v.dia), v.puls !== undefined ? pulsBewertung(v.puls) : null) : null;
    return v.gewicht !== undefined ? gewichtBewertung(v.gewicht) : null;
  }
  // Live: was bedeutet der gerade eingestellte Wert?
  const jetztZucker = $derived(blutzucker(zucker));
  const jetztDruck = $derived(blutdruck(sys, dia));
  const jetztPuls = $derived(pulsBewertung(puls));
  const jetztGewicht = $derived(gewichtBewertung(kg));

  function notfallNehmen(name: string) {
    const n = name.trim();
    if (!n) return;
    speichern({ notfall: n }, `Notfall-Medikament „${n}“`);
    eigenes = ''; eigenesOffen = false;
  }
  function irrtum(id: string) {
    if (confirm('Diesen Eintrag als irrtümlich markieren? Er zählt dann nicht mehr.')) alsIrrtuemlichMarkieren(id, 'vertippt');
  }

  // Sprung von „Hallo“ (Knopf Blutdruck / Insulin): Teil ins Bild holen und kurz aufleuchten lassen
  let leuchten: string | null = $state(null);
  onMount(async () => {
    const t = werteZiel.teil; werteZiel.teil = null;
    if (!t) return;
    await tick();
    // nach dem Seitenwechsel (App scrollt nach oben) – dann zum Teil
    setTimeout(() => {
      document.getElementById(`teil-${t}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      leuchten = t; setTimeout(() => (leuchten = null), 1600);
    }, 60);
  });

  // Listen „Letzte Werte“: am Handy anfangs zu (Seite bleibt kurz), am breiten Bildschirm offen
  const breit = typeof matchMedia !== 'undefined' && matchMedia('(min-width: 700px)').matches;
</script>

<div class="seite werte">
  <header class="kopf">
    <div class="hilfe-ecke-platz"><HilfeKnopf ecke /></div>
    <h1>Diabetes & Blutdruck</h1>
    <p class="leise">Einstellen am Rad oder mit − / +, dann Speichern. Datum und Uhrzeit kommen automatisch.</p>
  </header>

  <!-- 1. Blutzucker & Insulin (gehören zusammen, wie Blutdruck & Puls) -->
  <section class="karte teil" id="teil-zucker" class:leuchten={leuchten === 'zucker' || leuchten === 'insulin'} aria-labelledby="t-zucker">
    <h2 id="t-zucker">🩸 Blutzucker & 💉 Insulin</h2>
    <ZahlRad bind:wert={zucker} min={20} max={600} einheit="mg/dl" label="Blutzucker" />
    <p class="ampel" style:--ampel={farbeVon(jetztZucker)}><i></i>{jetztZucker.text}</p>
    <div class="insulin">
      <ZahlRad bind:wert={einheiten} min={0} max={100} schritt={0.5} einheit={mitInsulin ? 'IE' : 'kein Insulin'} label="💉 Insulin" />
      {#if mitInsulin}
        <div class="chips" role="radiogroup" aria-label="Insulin-Sorte">
          {#each SORTEN as so}<button class="chip" class:an={sorte === so} role="radio" aria-checked={sorte === so} onclick={() => (sorte = so)}>{so}</button>{/each}
        </div>
      {:else}
        <p class="leise klein">Auf 0 = kein Insulin. Am Rad oder mit + die gespritzten Einheiten einstellen.</p>
      {/if}
    </div>
    <button class="haupt speichern" onclick={zuckerSpeichern}>{mitInsulin ? 'Blutzucker + Insulin speichern' : 'Blutzucker speichern'}</button>
    {#if mitInsulin}<button class="zweit nur" onclick={insulinSpeichern}>Nur Insulin speichern (ohne Messung)</button>{/if}
    {#if tZucker}<p class="tendenz">Tendenz Blutzucker <b>{PFEIL[tZucker]}</b> {TEXT[tZucker]} <small>(letzte 10)</small></p>{/if}
    {#if zuckerInsulinListe.length}
      {@const neu = zuckerInsulinListe.at(-1)!}
      <details class="werteliste" open={breit}>
        <summary>Letzte Werte ({Math.min(10, zuckerInsulinListe.length)})
          <small>zuletzt {#if neu.zucker !== undefined}{neu.zucker} mg/dl{:else}💉 {String(neu.insulin).replace('.', ',')} IE{/if}</small></summary>
      <ul class="liste">
        {#each letzte10(zuckerInsulinListe) as v (v.id)}
          {@const bw = zeilenBewertung(v, 'zucker')}
          <li class:ampelzeile={!!bw} style:--ampel={farbeVon(bw)} title={bw?.text}><span class="inhalt"><span class="wann">{datum(v.ereignis)}</span>
            <span>{#if v.zucker !== undefined}<b>{v.zucker}</b> mg/dl{/if}{#if v.zucker !== undefined && v.insulin !== undefined}{' · '}{/if}{#if v.insulin !== undefined}💉 <b>{String(v.insulin).replace('.', ',')}</b> IE{v.sorte ? ` ${v.sorte}` : ''}{/if}</span></span>
            <button class="weg" aria-label="Eintrag vom {datum(v.ereignis)} als irrtümlich markieren" onclick={() => irrtum(v.id)}>✕</button></li>
        {/each}
      </ul>
      </details>
    {:else}<p class="leise klein">Noch keine Messung.</p>{/if}
  </section>

  <!-- 2. Blutdruck & Puls -->
  <section class="karte teil" id="teil-druck" class:leuchten={leuchten === 'druck'} aria-labelledby="t-druck">
    <h2 id="t-druck">❤️ Blutdruck & Puls</h2>
    <ZahlRad bind:wert={sys} min={60} max={260} einheit="mmHg" label="Oberer Wert" />
    <ZahlRad bind:wert={dia} min={30} max={160} einheit="mmHg" label="Unterer Wert" />
    <p class="ampel" style:--ampel={farbeVon(jetztDruck)}><i></i>Blutdruck {jetztDruck.text}</p>
    <!-- Puls gehört zum Blutdruck: immer sichtbar, wird mitgespeichert (abschaltbar, falls nicht gemessen) -->
    <div class="puls" class:aus={!mitPuls}>
      <ZahlRad bind:wert={puls} min={30} max={220} einheit="Schläge/min" label="Puls" />
      {#if mitPuls}<p class="ampel" style:--ampel={farbeVon(jetztPuls)}><i></i>Puls {jetztPuls.text}</p>{/if}
    </div>
    <label class="ohne"><input type="checkbox" checked={!mitPuls} onchange={(e) => (mitPuls = !e.currentTarget.checked)} /> ohne Puls speichern</label>
    <button class="haupt speichern" onclick={druckSpeichern}>Blutdruck speichern</button>
    {#if tDruck}<p class="tendenz">Tendenz <b>{PFEIL[tDruck]}</b> {TEXT[tDruck]} <small>(letzte 10, oberer Wert)</small></p>{/if}
    {#if druckListe.length}
      {@const neu = druckListe.at(-1)!}
      <details class="werteliste" open={breit}>
        <summary>Letzte Werte ({Math.min(10, druckListe.length)})
          <small>zuletzt {neu.sys}/{neu.dia} mmHg{#if neu.puls !== undefined}{' · '}Puls {neu.puls}{/if}</small></summary>
      <ul class="liste">
        {#each letzte10(druckListe) as v (v.id)}
          {@const bw = zeilenBewertung(v, 'druck')}
          <li class:ampelzeile={!!bw} style:--ampel={farbeVon(bw)} title={bw?.text}><span class="inhalt"><span class="wann">{datum(v.ereignis)}</span><span><b>{v.sys}/{v.dia}</b> mmHg{#if v.puls !== undefined}{' · '}Puls <b>{v.puls}</b>{/if}</span></span>
            <button class="weg" aria-label="Blutdruck vom {datum(v.ereignis)} als irrtümlich markieren" onclick={() => irrtum(v.id)}>✕</button></li>
        {/each}
      </ul>
      </details>
    {:else}<p class="leise klein">Noch keine Messung.</p>{/if}
  </section>

  <!-- 3. Gewicht (22.11.2026) – Rad startet beim zuletzt gewogenen Wert -->
  <section class="karte teil" id="teil-gewicht" aria-labelledby="t-gewicht">
    <h2 id="t-gewicht">⚖️ Gewicht</h2>
    <ZahlRad bind:wert={kg} min={30} max={200} schritt={0.1} einheit="kg" label="Gewicht" />
    {#if jetztGewicht}
      <p class="ampel" style:--ampel={farbeVon(jetztGewicht)}><i></i>{jetztGewicht.text}</p>
      <!-- Dünner BMI-Balken: gelb → grün → rot, Dreieck = eigener Wert (ohne Erklärtext, Wunsch 22.11.2026) -->
      <BmiBalken bmi={jetztGewicht.bmi} />
    {:else}
      <p class="leise klein">Für die Farbe (BMI) bitte die Größe unter Mein Bereich → Meine Person eintragen.</p>
    {/if}
    <button class="haupt speichern" onclick={gewichtSpeichern}>Gewicht speichern</button>
    {#if gewichtListe.length}
      {@const neu = gewichtListe.at(-1)!}
      <details class="werteliste" open={breit}>
        <summary>Letzte Werte ({Math.min(10, gewichtListe.length)})
          <small>zuletzt {String(neu.gewicht).replace('.', ',')} kg</small></summary>
      <ul class="liste">
        {#each letzte10(gewichtListe) as v (v.id)}
          {@const bw = zeilenBewertung(v, 'gewicht')}
          <li class:ampelzeile={!!bw} style:--ampel={farbeVon(bw)} title={bw?.text}>
            <span class="inhalt"><span class="wann">{datum(v.ereignis)}</span><span><b>{String(v.gewicht).replace('.', ',')}</b> kg</span></span>
            <button class="weg" aria-label="Gewicht vom {datum(v.ereignis)} als irrtümlich markieren" onclick={() => irrtum(v.id)}>✕</button></li>
        {/each}
      </ul>
      </details>
    {/if}
  </section>

  <!-- 4. Notfall-Medikament -->
  <section class="karte teil notfall" id="teil-notfall" class:leuchten={leuchten === 'notfall'} aria-labelledby="t-notfall">
    <h2 id="t-notfall">🚨 Notfall-Medikament</h2>
    <p class="leise klein">Ein Tipp trägt es mit Uhrzeit ein.</p>
    <div class="chips">
      {#each notfallNamen as n (n)}<button class="chip gross" onclick={() => notfallNehmen(n)}>{n}</button>{/each}
      <button class="chip neu" aria-expanded={eigenesOffen} onclick={() => (eigenesOffen = !eigenesOffen)}>＋ anderes</button>
    </div>
    {#if eigenesOffen}
      <div class="eigenes">
        <input bind:value={eigenes} placeholder="Name des Notfall-Medikaments" aria-label="Name des Notfall-Medikaments"
               onkeydown={(e) => e.key === 'Enter' && notfallNehmen(eigenes)} />
        <button class="haupt" disabled={!eigenes.trim()} onclick={() => notfallNehmen(eigenes)}>Eintragen</button>
      </div>
    {/if}
    {#if notfallListe.length}
      <details class="werteliste" open={breit}>
        <summary>Zuletzt genommen ({Math.min(10, notfallListe.length)})
          <small>{notfallListe.at(-1)!.notfall}, {datum(notfallListe.at(-1)!.ereignis)}</small></summary>
      <ul class="liste">
        {#each letzte10(notfallListe) as v (v.id)}
          <li><span class="inhalt"><span class="wann">{datum(v.ereignis)}</span><span><b>{v.notfall}</b></span></span>
            <button class="weg" aria-label="Notfall-Medikament vom {datum(v.ereignis)} als irrtümlich markieren" onclick={() => irrtum(v.id)}>✕</button></li>
        {/each}
      </ul>
      </details>
    {/if}
    <p class="leise klein">Im Notfall: 112 – das Herz oben rechts zeigt alle wichtigen Nummern.</p>
  </section>

  <p class="hinweis">Farben: grün = im üblichen Bereich, gelb/orange = etwas daneben, rot = deutlich daneben – eine grobe Orientierung
    nach allgemeinen Richtwerten (Alter und Größe aus „Meine Person“), keine Diagnose. Deine persönlichen Zielwerte bespricht dein Arzt.</p>
  <p class="hinweis">Werte werden 365 Tage gespeichert und danach automatisch gelöscht.</p>
</div>

{#if meldung}
  <div class="toast" role="status" transition:fade={{ duration: 150 }}>
    <span>{meldung.text}</span>
    {#if meldung.id}<button onclick={rueckgaengig}>Rückgängig</button>{/if}
  </div>
{/if}

<style>
  .werte { max-width: 600px; gap: 12px; text-align: center; }
  .kopf { position: relative; display: grid; gap: 2px; justify-items: center; }
  .kopf h1 { margin: 0; padding: 0 66px; }
  .kopf p { margin: 0; font-size: 0.9rem; padding: 0 66px; } /* Abstand zum Herz oben rechts */
  @media (max-width: 480px) { .kopf p { padding: 0; margin-top: 4px; } }
  .hilfe-ecke-platz { position: absolute; top: 0; right: 0; }
  /* minmax(0, 1fr): die Spalte darf nie breiter werden als die Karte (sonst dehnt sich das Stellrad auf volle Länge) */
  .teil { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; justify-items: center; padding: 14px; }
  .teil { scroll-margin-top: 12px; transition: box-shadow 0.4s; }
  .teil.leuchten { box-shadow: 0 0 0 4px var(--akzent); }
  .teil h2 { margin: 0; font-size: 1.15rem; }
  .teil p { margin: 0; }
  .speichern { min-height: 52px; width: min(100%, 300px); font-size: 1.05rem; }
  .tendenz { font-size: 1rem; }
  .tendenz b { font-size: 1.3rem; }
  .tendenz small { color: var(--leise); }
  .klein { font-size: 0.85rem; }
  .puls { width: 100%; display: grid; justify-items: center; }
  .puls.aus { opacity: 0.35; }
  .ohne { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 40px; font-size: 0.9rem; color: var(--leise); cursor: pointer; }
  .ohne input { width: 20px; height: 20px; }
  .insulin { width: 100%; display: grid; gap: 8px; justify-items: center; padding-top: 6px; border-top: 1px dashed color-mix(in srgb, var(--leise) 30%, transparent); }
  .nur { min-height: 44px; width: min(100%, 300px); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .chip { min-height: 44px; padding: 0 14px; border-radius: 999px; cursor: pointer; font: inherit; color: var(--text);
    background: var(--hintergrund); border: 1.5px solid color-mix(in srgb, var(--leise) 30%, transparent); }
  .chip.an { background: color-mix(in srgb, var(--akzent) 45%, var(--karte)); border-color: var(--akzent); font-weight: 600; }
  .chip.gross { min-height: 52px; font-weight: 600; }
  .chip.neu { color: var(--blau); border-style: dashed; }
  .notfall { border: 2px solid color-mix(in srgb, #C62828 35%, transparent); }
  .eigenes { display: flex; gap: 8px; width: 100%; flex-wrap: wrap; justify-content: center; }
  .eigenes input { flex: 1 1 200px; min-height: 48px; border-radius: 12px; padding: 0 12px; font: inherit; color: var(--text);
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); }
  /* Letzte Werte: aufklappbar; offen = kleines Scroll-Fenster (ca. 4 Einträge), damit die Seite kurz bleibt */
  .werteliste { width: 100%; border-radius: 12px; background: color-mix(in srgb, var(--hintergrund) 50%, var(--karte)); }
  .werteliste summary { list-style: none; cursor: pointer; min-height: 48px; display: grid; align-content: center; justify-items: center; gap: 1px;
    font-weight: 600; padding: 4px 8px; }
  .werteliste summary::-webkit-details-marker { display: none; }
  .werteliste summary::after { content: '▾'; color: var(--leise); font-size: 0.8rem; }
  .werteliste[open] summary::after { content: '▴'; }
  .werteliste summary small { font-weight: 400; color: var(--leise); font-size: 0.85rem; }
  .werteliste summary:focus-visible { outline: 3px solid var(--blau); outline-offset: 2px; }
  .werteliste .liste { max-height: 232px; overflow-y: auto; overscroll-behavior: contain; padding: 0 4px 6px; box-sizing: border-box;
    scroll-snap-type: y proximity; }
  .werteliste .liste li { scroll-snap-align: start; }
  /* Farbmarkierung (leicht): Punkt + Wort unter dem Rad, Streifen links an der Listenzeile */
  .ampel { display: inline-flex; align-items: center; gap: 6px; font-size: 0.88rem; font-weight: 600; color: color-mix(in srgb, var(--ampel) 75%, var(--text)); }
  .ampel i { width: 10px; height: 10px; border-radius: 50%; background: var(--ampel); display: inline-block; }
  .liste li.ampelzeile { box-shadow: inset 4px 0 0 var(--ampel); background: color-mix(in srgb, var(--ampel) 9%, var(--karte)); }
  /* Liste: Datum über dem Wert, ✕ rechts */
  .liste { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; width: 100%; }
  .liste li { display: grid; grid-template-columns: 36px 1fr 36px; align-items: center; padding: 4px; border-radius: 10px;
    background: color-mix(in srgb, var(--hintergrund) 70%, var(--karte)); }
  .inhalt { grid-column: 2; display: grid; gap: 1px; justify-items: center; }
  .wann { color: var(--leise); font-size: 0.82rem; }
  .weg { width: 36px; height: 36px; border: none; background: none; color: var(--leise); cursor: pointer; border-radius: 50%; }
  .weg:hover, .weg:focus-visible { color: #B3261E; }
  .hinweis { margin: 0; font-size: 0.85rem; color: var(--leise); }
  .toast {
    position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(86px + env(safe-area-inset-bottom)); z-index: 30;
    width: max-content; max-width: calc(100vw - 32px); box-sizing: border-box; /* sonst nur halbe Breite (links: 50 %) */
    display: flex; gap: 12px; align-items: center; padding: 10px 14px 10px 18px; border-radius: 14px; max-width: calc(100vw - 32px);
    background: #2E3A23; color: #fff; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
  }
  .toast span { min-width: 0; }
  .toast button { flex: 0 0 auto; white-space: nowrap; background: none; border: 1.5px solid #cfe6a8; color: #e6f5cc; border-radius: 10px; min-height: 38px; padding: 0 12px; cursor: pointer; font: inherit; font-weight: 600; }
  @media (min-width: 700px) and (orientation: landscape) { .toast { bottom: 24px; margin-left: 52px; } }
</style>
