<!--
  Eintragsliste.svelte – alle Befindlichkeits- und Schmerzeinträge im gewählten Zeitraum, neueste zuerst.
  • Korrigieren: Es entsteht eine NEUE Fassung mit Grund. Die alte bleibt gespeichert und einsehbar.
  • Irrtümlich: Der Eintrag wird mit Grund markiert, nicht gelöscht, und zählt nicht mehr in den Diagrammen.
  • „Auch alte Fassungen zeigen“: ersetzte und irrtümliche Einträge erscheinen ausgegraut mit Hinweis.
-->
<script lang="ts">
  import { fade, scale } from 'svelte/transition';
  import Regler from './Regler.svelte';
  import { alleEintraege, neu, alsIrrtuemlichMarkieren, vorNeubeginn, aktuellerNeubeginn, type Roh } from '../daten/speicher.svelte';
  import { sitzung } from '../api.svelte';
  import { zeitText, nachgetragen, datumText, uhrText, feldAusIso, isoAusFeld } from '../daten/zeit';

  interface Props { vonMs: number }
  let { vonMs }: Props = $props();

  let alteZeigen = $state(false);
  let anzahl = $state(30); // erst 30 zeigen, dann „Weitere anzeigen“

  const zeitVon = (e: Roh) => e.ereignis ?? e.eingabe;
  const neubeginnSeit = $derived(aktuellerNeubeginn()?.eingabe);
  // Wer ersetzt wen? Was ist als irrtümlich markiert?
  const nachfolger = $derived(new Map(alleEintraege.filter((e) => e.ersetzt).map((e) => [e.ersetzt!, e])));
  const markiert = $derived(new Map(alleEintraege
    .filter((e) => e.art === 'markierung' && e.inhalt?.irrtuemlich).map((e) => [e.inhalt.ziel as string, e])));

  const liste = $derived(alleEintraege
    .filter((e) => (e.art === 'befinden' || e.art === 'schmerz') && Date.parse(zeitVon(e)) >= vonMs && !vorNeubeginn(e, neubeginnSeit))
    .filter((e) => alteZeigen || (!nachfolger.has(e.id) && !markiert.has(e.id)))
    .sort((a, b) => zeitVon(b).localeCompare(zeitVon(a))));

  function titel(e: Roh): string {
    if (e.art === 'befinden') return e.inhalt.art === 'tag' ? 'Tagesabfrage' : 'Befinden';
    return e.inhalt.genauer?.length ? e.inhalt.genauer.join(', ') : e.inhalt.stelle;
  }
  function werte(e: Roh): string {
    if (e.art === 'befinden')
      return `geistig ${e.inhalt.geistig}/10 · körperlich ${e.inhalt.koerperlich}/10${typeof e.inhalt.gewicht === 'number' ? ` · ${e.inhalt.gewicht} kg` : ''}`;
    return `${e.inhalt.staerke}/10${e.inhalt.arten?.length ? ' · ' + e.inhalt.arten.join(', ') : ''}` +
      (e.inhalt.begleit?.length ? ` · ${e.inhalt.begleit.join(', ')}` : '');
  }

  // ---------- Dialog: Korrigieren oder als irrtümlich markieren ----------
  let bearbeiten: Roh | null = $state(null);
  let modus: 'korrektur' | 'irrtum' = $state('korrektur');
  let k = $state({ geistig: null as number | null, koerperlich: null as number | null, staerke: null as number | null, notiz: '', zeit: '' });
  let grund = $state('');
  let fehlerText = $state('');

  function oeffnen(e: Roh, m: 'korrektur' | 'irrtum') {
    bearbeiten = e; modus = m; grund = ''; fehlerText = '';
    k = { geistig: e.inhalt.geistig ?? null, koerperlich: e.inhalt.koerperlich ?? null, staerke: e.inhalt.staerke ?? null,
          notiz: e.inhalt.notiz ?? '', zeit: feldAusIso(zeitVon(e)) };
  }

  function bestaetigen() {
    const e = bearbeiten!;
    if (grund.trim().length < 3) { fehlerText = 'Bitte gib kurz einen Grund an.'; return; }
    if (modus === 'irrtum') { alsIrrtuemlichMarkieren(e.id, grund.trim()); bearbeiten = null; return; }
    if (!k.zeit) { fehlerText = 'Bitte Datum und Uhrzeit angeben.'; return; }
    // Unveränderte Zeit → die ursprüngliche (sekundengenaue) Ereigniszeit behalten
    const zeitGeaendert = k.zeit !== feldAusIso(zeitVon(e));
    const ereignis = zeitGeaendert ? isoAusFeld(k.zeit) : zeitVon(e);
    if (Date.parse(ereignis) > Date.now() + 60_000) { fehlerText = 'Einträge in der Zukunft sind nicht möglich.'; return; }
    const inhalt = { ...e.inhalt, grund: grund.trim() };
    if (e.art === 'befinden') {
      if (k.geistig === null || k.koerperlich === null) { fehlerText = 'Bitte beide Werte wählen.'; return; }
      inhalt.geistig = k.geistig; inhalt.koerperlich = k.koerperlich;
    } else {
      if (k.staerke === null) { fehlerText = 'Bitte die Schmerzstärke wählen.'; return; }
      inhalt.staerke = k.staerke;
      if (k.notiz.trim()) inhalt.notiz = k.notiz.trim(); else delete inhalt.notiz;
    }
    if (zeitGeaendert) delete inhalt.zeit; // neue genaue Zeit ersetzt eine ungefähre Angabe
    neu(e.art, inhalt, { ereignis, ersetzt: e.id });
    bearbeiten = null;
  }
</script>

<!-- Esc schließt das Korrektur-Fenster (Rundumtest 20.11.2026) -->
<svelte:window onkeydown={(e) => { if (e.key === 'Escape' && bearbeiten) bearbeiten = null; }} />

<!-- Zum Aufklappen (Wunsch 22.11.2026): sonst wird die Verlaufsseite sehr lang -->
<details class="eintraege">
  <summary><span>📋 Einträge ({liste.length})</span><small>antippen zum Aufklappen</small></summary>
  <div class="kopf">
    <label class="schalter"><input type="checkbox" bind:checked={alteZeigen} /> Auch alte Fassungen zeigen</label>
  </div>
  {#if !liste.length}
    <p class="leise">Im gewählten Zeitraum gibt es noch keine Einträge.</p>
  {/if}
  <ul>
    {#each liste.slice(0, anzahl) as e (e.id)}
      {@const alt = nachfolger.get(e.id)}
      {@const irr = markiert.get(e.id)}
      <li class="karte" class:grau={alt || irr}>
        <div class="zeile"><strong>{titel(e)}</strong><span class="wert">{werte(e)}</span></div>
        <div class="leise klein">
          {zeitText(zeitVon(e), e.inhalt.zeit)}
          {#if nachgetragen(zeitVon(e), e.eingabe)} · nachgetragen am {datumText(e.eingabe)}, {uhrText(e.eingabe)} Uhr{/if}
          {#if e.benutzer && e.benutzer_id !== sitzung.benutzer?.id} · von {e.benutzer}{/if}
        </div>
        {#if e.inhalt.notiz}<p class="notiz">„{e.inhalt.notiz}“</p>{/if}
        {#if e.ersetzt}<p class="hinweis">✎ Korrigiert{e.inhalt.grund ? ` – Grund: ${e.inhalt.grund}` : ''}</p>{/if}
        {#if alt}<p class="hinweis">Alte Fassung – ersetzt am {datumText(alt.eingabe)}, {uhrText(alt.eingabe)} Uhr</p>{/if}
        {#if irr}<p class="hinweis">Als irrtümlich markiert{irr.inhalt.grund ? ` – ${irr.inhalt.grund}` : ''}</p>{/if}
        {#if !alt && !irr}
          <div class="knoepfe">
            <button class="klein-knopf" onclick={() => oeffnen(e, 'korrektur')}>Korrigieren</button>
            <button class="klein-knopf" onclick={() => oeffnen(e, 'irrtum')}>Irrtümlich</button>
          </div>
        {/if}
      </li>
    {/each}
  </ul>
  {#if liste.length > anzahl}
    <button class="zweit breit" onclick={() => (anzahl += 30)}>Weitere anzeigen</button>
  {/if}
</details>

{#if bearbeiten}
  <div class="schleier" transition:fade={{ duration: 150 }} role="presentation" onclick={(e) => { if (e.target === e.currentTarget) bearbeiten = null; }}>
    <div class="dialog karte" role="dialog" aria-modal="true" aria-labelledby="ed-titel" transition:scale={{ start: 0.96, duration: 180 }}>
      <h2 id="ed-titel">{modus === 'korrektur' ? 'Eintrag korrigieren' : 'Als irrtümlich markieren'}</h2>
      <p class="leise">{titel(bearbeiten)} · {zeitText(zeitVon(bearbeiten), bearbeiten.inhalt.zeit)}</p>
      {#if modus === 'korrektur'}
        {#if bearbeiten.art === 'befinden'}
          <Regler art="befinden" frage="Geistig" bind:wert={k.geistig} smileyGroesse={56} />
          <Regler art="befinden" frage="Körperlich" bind:wert={k.koerperlich} smileyGroesse={56} />
        {:else}
          <Regler art="schmerz" frage="Schmerzstärke" bind:wert={k.staerke} smileyGroesse={56} />
          <label class="feld">Notiz<textarea bind:value={k.notiz} rows="2"></textarea></label>
        {/if}
        <label class="feld">Zeitpunkt<input type="datetime-local" bind:value={k.zeit} /></label>
        <p class="leise klein">Die bisherige Fassung bleibt gespeichert und ist im Verlauf einsehbar.</p>
      {:else}
        <p>Der Eintrag wird nicht gelöscht. Er wird ausgegraut und zählt nicht mehr in den Diagrammen.</p>
      {/if}
      <label class="feld">Grund (Pflicht)<input type="text" bind:value={grund} maxlength="200" placeholder="z. B. falschen Wert getippt" /></label>
      {#if fehlerText}<p class="fehler" role="alert">{fehlerText}</p>{/if}
      <div class="unten">
        <button class="zweit" onclick={() => (bearbeiten = null)}>Abbrechen</button>
        <button class="haupt" onclick={bestaetigen}>Speichern</button>
      </div>
    </div>
  </div>
{/if}

<style>
  details.eintraege { background: var(--karte); border-radius: 16px; padding: 0 12px; }
  details.eintraege[open] { padding-bottom: 12px; }
  details.eintraege summary { list-style: none; cursor: pointer; min-height: 56px; display: grid; align-content: center; justify-items: center; gap: 1px;
    font-weight: 600; font-size: 1.05rem; }
  details.eintraege summary::-webkit-details-marker { display: none; }
  details.eintraege summary small { font-weight: 400; font-size: 0.78rem; color: var(--leise); }
  details.eintraege[open] summary small { display: none; }
  details.eintraege summary:focus-visible { outline: 3px solid var(--blau); outline-offset: 2px; border-radius: 12px; }
  .kopf { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 10px; flex-wrap: wrap; }
  .schalter { display: flex; justify-content: center; align-items: center; gap: 8px; min-height: 44px; color: var(--leise); font-size: 0.9rem; cursor: pointer; }
  .schalter input { width: 22px; height: 22px; }
  ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
  li { display: grid; gap: 4px; }
  li.grau { opacity: 0.55; }
  .zeile { display: flex; justify-content: center; flex-wrap: wrap; gap: 10px; flex-wrap: wrap; }
  .wert { font-weight: 500; }
  .klein { font-size: 0.85rem; }
  .notiz { margin: 2px 0 0; font-style: italic; }
  .hinweis { margin: 0; font-size: 0.85rem; color: var(--leise); }
  .knoepfe { display: flex; justify-content: center; gap: 8px; margin-top: 4px; }
  .klein-knopf { min-height: 44px; padding: 0 14px; border-radius: 12px; border: 1px solid var(--blau); color: var(--blau); background: none; cursor: pointer; font: inherit; font-size: 0.9rem; }
  .schleier { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.4); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 20; }
  .dialog { max-width: 520px; width: 100%; max-height: 90vh; overflow: auto; display: grid; gap: 10px; }
  .dialog h2 { margin: 0; }
  .feld { display: grid; gap: 4px; color: var(--leise); font-size: 0.9rem; }
  .feld input, .feld textarea {
    min-height: 44px; border-radius: 12px; padding: 8px 10px; font: inherit; color: var(--text); box-sizing: border-box; width: 100%;
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent);
  }
  .fehler { margin: 0; color: #B3261E; font-weight: 500; }
  :global([data-dunkel='ja']) .fehler { color: #F2B8B5; }
  .unten { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
</style>
