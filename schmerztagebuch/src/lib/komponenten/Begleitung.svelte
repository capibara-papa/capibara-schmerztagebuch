<!--
  Begleitung.svelte – Beeinträchtigungen und Begleiterscheinungen zum Eintrag.
  • Nach Bereichen geordnet: Sehen, Sprechen, Gefühl und Kraft, Hören, Gleichgewicht, Empfindlichkeit, Weiteres.
  • „＋ Eigenes“: selbst Genanntes wird gemerkt und steht ab dann immer mit in der Liste.
  • Einige Angaben sind bekannte Warnzeichen (z. B. plötzliche Sprachstörung, einseitige Lähmung,
    halbseitiger Sehverlust, schlagartig heftigster Kopfschmerz). Werden sie angetippt, erscheint ein
    ruhiger, deutlicher Hinweis auf den Notruf – die Eingabe bleibt davon unberührt.
  • Freiwillig; ohne Auswahl wird nichts angenommen. Die App bewertet nichts und stellt keine Diagnose.
-->
<script lang="ts" module>
  /** Ein Bereich mit seinen Angaben; warn = bekanntes Warnzeichen */
  export interface Gruppe { titel: string; eintraege: { text: string; warn?: boolean }[] }

  export const BEREICHE: Gruppe[] = [
    { titel: 'Sehen', eintraege: [
      { text: 'Verschwommen' }, { text: 'Doppelbilder' }, { text: 'Lichtblitze / Flimmern' },
      { text: 'Blinder Fleck / Gesichtsfeld fehlt', warn: true }, { text: 'Auf einem Auge schlechter', warn: true },
      { text: 'Augen tränen' }, { text: 'Lid hängt', warn: true } ] },
    { titel: 'Sprechen und Verstehen', eintraege: [
      { text: 'Worte fallen schwer', warn: true }, { text: 'Undeutliche Sprache', warn: true },
      { text: 'Sprache wird nicht verstanden', warn: true }, { text: 'Gedanken schwer zu ordnen' },
      { text: 'Verwirrt / nicht ansprechbar', warn: true } ] },
    { titel: 'Gefühl und Kraft', eintraege: [
      { text: 'Taubheitsgefühl' }, { text: 'Kribbeln / Ameisenlaufen' },
      { text: 'Arm oder Bein einseitig schwach', warn: true }, { text: 'Mundwinkel hängt', warn: true },
      { text: 'Gesicht einseitig taub', warn: true }, { text: 'Zittern' }, { text: 'Muskelkrämpfe' } ] },
    { titel: 'Hören', eintraege: [
      { text: 'Ohrgeräusche / Tinnitus' }, { text: 'Hören gedämpft' }, { text: 'Druck auf den Ohren' } ] },
    { titel: 'Gleichgewicht und Magen', eintraege: [
      { text: 'Schwindel' }, { text: 'Unsicher beim Gehen' }, { text: 'Übelkeit' }, { text: 'Erbrechen' },
      { text: 'Ohnmacht / Umkippen', warn: true } ] },
    { titel: 'Empfindlichkeit', eintraege: [
      { text: 'Licht blendet' }, { text: 'Geräusche zu laut' }, { text: 'Gerüche unangenehm' }, { text: 'Berührung schmerzt' } ] },
    // seit 22.11.2026: Bereiche passend zu Bauch, Brust, Rücken und Gelenken
    { titel: 'Magen und Darm', eintraege: [
      { text: 'Durchfall' }, { text: 'Verstopfung' }, { text: 'Blähungen / Völlegefühl' }, { text: 'Sodbrennen / saures Aufstoßen' },
      { text: 'Blut im Stuhl / schwarzer Stuhl', warn: true }, { text: 'Bluterbrechen', warn: true }, { text: 'Bauch bretthart', warn: true } ] },
    { titel: 'Harnwege', eintraege: [
      { text: 'Brennen beim Wasserlassen' }, { text: 'Häufiger Harndrang' }, { text: 'Blut im Urin', warn: true }, { text: 'Schmerz in der Flanke' } ] },
    { titel: 'Herz, Kreislauf und Atmung', eintraege: [
      { text: 'Herzrasen / Herzstolpern' }, { text: 'Kurzatmig bei Belastung' }, { text: 'Kalter Schweiß', warn: true },
      { text: 'Druck/Enge ausstrahlend in Arm, Kiefer oder Rücken', warn: true }, { text: 'Beine geschwollen' } ] },
    { titel: 'Rücken und Nerven', eintraege: [
      { text: 'Ausstrahlung ins Bein' }, { text: 'Ausstrahlung in den Arm' }, { text: 'Taub im Gesäß / Reithosenbereich', warn: true },
      { text: 'Blase oder Darm nicht mehr kontrollierbar', warn: true } ] },
    { titel: 'Gelenke und Muskeln', eintraege: [
      { text: 'Schwellung' }, { text: 'Rötung / Überwärmung' }, { text: 'Steif am Morgen' }, { text: 'Bewegung eingeschränkt' },
      { text: 'Knacken / Blockieren' }, { text: 'Belastung nicht möglich' } ] },
    { titel: 'Weiteres', eintraege: [
      { text: 'Schlagartig heftigster Schmerz', warn: true }, { text: 'Nacken steif mit Fieber', warn: true },
      { text: 'Fieber' }, { text: 'Müdigkeit / Erschöpfung' }, { text: 'Konzentration schwer' },
      { text: 'Schlaf gestört' }, { text: 'Appetit verändert' }, { text: 'Atmen fällt schwer', warn: true } ] },
  ];

  /**
   * Welche Bereiche passen zu den gewählten Stellen? (22.11.2026: „passt Schwindel zum Bauch?“)
   * Passende stehen oben, alle übrigen bleiben unter „Weitere Beeinträchtigungen“ erreichbar – nichts wird versteckt.
   * „Weiteres“ (Fieber, Müdigkeit …) passt immer. Ohne erkennbare Stelle: alles wie bisher.
   */
  export function passendeBereiche(stellen: string[]): string[] {
    const t = stellen.join(' ').toLowerCase();
    const p = new Set<string>(['Weiteres']);
    const hat = (...w: string[]) => w.some((x) => t.includes(x));
    if (hat('kopf', 'stirn', 'schläfe', 'auge', 'ohr', 'kiefer', 'gesicht', 'nase', 'mund', 'zähne', 'scheitel', 'nacken', 'hals', 'schädel')) {
      for (const g of ['Sehen', 'Sprechen und Verstehen', 'Gefühl und Kraft', 'Hören', 'Gleichgewicht und Magen', 'Empfindlichkeit']) p.add(g);
    }
    if (hat('bauch', 'nabel', 'magen', 'leiste', 'genital', 'penis', 'hoden', 'vulva', 'scham', 'unterleib', 'flanke')) {
      for (const g of ['Magen und Darm', 'Harnwege', 'Gleichgewicht und Magen', 'Herz, Kreislauf und Atmung']) p.add(g);
    }
    if (hat('brust', 'rippe', 'herz', 'thorax')) {
      for (const g of ['Herz, Kreislauf und Atmung', 'Gleichgewicht und Magen', 'Magen und Darm']) p.add(g);
    }
    if (hat('rücken', 'lws', 'bws', 'hws', 'wirbel', 'kreuz', 'iliosakral', 'steiß', 'gesäß', 'schulterblatt')) {
      for (const g of ['Rücken und Nerven', 'Gefühl und Kraft', 'Harnwege']) p.add(g);
    }
    if (hat('knie', 'hüfte', 'schulter', 'ellenbogen', 'hand', 'finger', 'fuß', 'zehe', 'sprunggelenk', 'arm', 'bein', 'wade', 'oberschenkel', 'unterschenkel', 'gelenk', 'daumen')) {
      for (const g of ['Gelenke und Muskeln', 'Gefühl und Kraft']) p.add(g);
    }
    return p.size === 1 ? BEREICHE.map((g) => g.titel) : BEREICHE.map((g) => g.titel).filter((x) => p.has(x));
  }

  /** Zu welchem Bereich gehört eine Angabe? (für die Tabelle im Report) */
  export const BEREICH_VON = (name: string) => BEREICHE.find((g) => g.eintraege.some((e) => e.text === name))?.titel ?? 'Eigenes';

  /** Alle Angaben, die als Warnzeichen gelten */
  export const WARNZEICHEN = BEREICHE.flatMap((g) => g.eintraege.filter((e) => e.warn).map((e) => e.text));
</script>

<script lang="ts">
  import { einstellungen, speichern } from '../einstellungen.svelte';
  import HilfeKnopf from './HilfeKnopf.svelte';

  // stellen (22.11.2026): gewählte Körperstellen → passende Bereiche oben, der Rest aufklappbar
  interface Props { gewaehlt?: string[]; stellen?: string[] }
  let { gewaehlt = $bindable([]), stellen = [] }: Props = $props();
  const passend = $derived(passendeBereiche(stellen));
  const obenGruppen = $derived(BEREICHE.filter((g) => passend.includes(g.titel)));
  const weitereGruppen = $derived(BEREICHE.filter((g) => !passend.includes(g.titel)));
  // „Weitere“ offen halten, wenn dort schon etwas gewählt ist
  const weitereGewaehlt = $derived(weitereGruppen.some((g) => g.eintraege.some((e) => gewaehlt.includes(e.text))));

  let eingabeOffen = $state(false);
  let neu = $state('');
  let hinweis = $state('');

  // Selbst genannte Angaben (ohne die, die es schon fest gibt)
  const fest = BEREICHE.flatMap((g) => g.eintraege.map((e) => e.text));
  const eigene = $derived((einstellungen.eigeneBegleitung ?? []).filter((a) => !fest.includes(a)));

  // Sind Warnzeichen ausgewählt? Dann den Notruf-Hinweis zeigen
  const warnungen = $derived(gewaehlt.filter((g) => WARNZEICHEN.includes(g)));

  function umschalten(a: string) {
    gewaehlt = gewaehlt.includes(a) ? gewaehlt.filter((x) => x !== a) : [...gewaehlt, a];
  }

  /** Eigene Angabe aufnehmen: merken und gleich auswählen */
  function hinzufuegen(ev: SubmitEvent) {
    ev.preventDefault();
    const roh = neu.trim().replace(/\s+/g, ' ');
    if (roh.length < 2 || roh.length > 40) { hinweis = 'Bitte 2 bis 40 Zeichen.'; return; }
    const wort = roh[0].toUpperCase() + roh.slice(1);
    const vorhanden = [...fest, ...eigene].find((a) => a.toLowerCase() === wort.toLowerCase());
    if (!vorhanden) {
      einstellungen.eigeneBegleitung = [...(einstellungen.eigeneBegleitung ?? []), wort];
      speichern();
    }
    const name = vorhanden ?? wort;
    if (!gewaehlt.includes(name)) gewaehlt = [...gewaehlt, name];
    neu = ''; hinweis = ''; eingabeOffen = false;
  }
</script>

<div class="begleitung">
  <strong>Gab es Beeinträchtigungen?</strong>
  <span class="leise zusatz">freiwillig, mehrere möglich</span>
  <p class="leise klein">Alles, was neben dem Schmerz aufgefallen ist. Oben steht, was zur gewählten Stelle passt.</p>

  {#snippet gruppe(g: Gruppe)}
    <div class="gruppe">
      <span class="gruppentitel">{g.titel}</span>
      <div class="chips" role="group" aria-label={g.titel}>
        {#each g.eintraege as e (e.text)}
          <button type="button" class:gewaehlt={gewaehlt.includes(e.text)} aria-pressed={gewaehlt.includes(e.text)}
                  onclick={() => umschalten(e.text)}>{e.text}</button>
        {/each}
      </div>
    </div>
  {/snippet}

  {#each obenGruppen as g (g.titel)}{@render gruppe(g)}{/each}
  {#if weitereGruppen.length}
    <details class="weitere" open={weitereGewaehlt}>
      <summary>Weitere Beeinträchtigungen <small>({weitereGruppen.map((g) => g.titel).join(', ')})</small></summary>
      {#each weitereGruppen as g (g.titel)}{@render gruppe(g)}{/each}
    </details>
  {/if}

  <!-- Selbst genannte Angaben und das Feld, um neue aufzunehmen -->
  <div class="gruppe">
    <span class="gruppentitel">Eigenes</span>
    <div class="chips" role="group" aria-label="Eigene Angaben">
      {#each eigene as a (a)}
        <button type="button" class:gewaehlt={gewaehlt.includes(a)} aria-pressed={gewaehlt.includes(a)} onclick={() => umschalten(a)}>{a}</button>
      {/each}
      {#if !eingabeOffen}
        <button type="button" class="eigene" onclick={() => (eingabeOffen = true)}>＋ Eigenes</button>
      {/if}
    </div>
  </div>
  {#if eingabeOffen}
    <form class="neu" onsubmit={hinzufuegen}>
      <input type="text" bind:value={neu} maxlength="40" placeholder="z. B. Hände kalt" aria-label="Eigene Beeinträchtigung" />
      <button type="button" class="zweit" onclick={() => { eingabeOffen = false; neu = ''; hinweis = ''; }}>Abbrechen</button>
      <button type="submit" class="haupt">Hinzufügen</button>
    </form>
    {#if hinweis}<p class="fehler" role="alert">{hinweis}</p>{/if}
  {/if}

  <!-- Warnzeichen: ruhiger, deutlicher Hinweis auf den Notruf -->
  {#if warnungen.length}
    <div class="warnung" role="status">
      <strong>Das sollte jemand jetzt anschauen</strong>
      <p>Du hast etwas eingetragen, das ein Warnzeichen sein kann: <em>{warnungen.join(', ')}</em>.
        Wenn das heute neu aufgetreten ist oder plötzlich kam, warte bitte nicht ab – <strong>wähle die 112</strong>
        oder lass jemanden anrufen. Lieber einmal zu oft als einmal zu spät.</p>
      <p class="leise klein">Dein Eintrag bleibt erhalten, du kannst ihn danach in Ruhe zu Ende ausfüllen.</p>
      <HilfeKnopf klein text="Notruf und wichtige Nummern" />
    </div>
  {/if}
</div>

<style>
  .begleitung { display: grid; gap: 10px; }
  .gruppe { display: grid; gap: 5px; }
  .gruppentitel { font-size: 0.85rem; color: var(--leise); font-weight: 500; }
  .chips { display: flex; justify-content: center; flex-wrap: wrap; gap: 6px; }
  .chips button {
    min-height: 44px; padding: 0 14px; border-radius: 999px; cursor: pointer; font: inherit; font-size: 0.9rem; color: var(--text);
    border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); background: var(--karte);
  }
  .chips button.gewaehlt { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); font-weight: 500; }
  .chips button.eigene { color: var(--blau); border-style: dashed; }
  .neu { display: flex; justify-content: center; gap: 6px; flex-wrap: wrap; }
  .neu input { flex: 1 1 180px; min-height: 44px; border-radius: 12px; padding: 0 10px; font: inherit; color: var(--text);
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); }
  .fehler { margin: 0; color: #B3261E; font-size: 0.9rem; }
  /* Warnhinweis: deutlich sichtbar, aber ruhig – kein Schreck-Rot */
  .warnung { display: grid; gap: 8px; padding: 14px; border-radius: 14px;
    background: color-mix(in srgb, #E8A33D 16%, var(--karte)); border: 2px solid #D08A2A; }
  .warnung p { margin: 0; }
  .klein { font-size: 0.85rem; }
  .weitere { width: 100%; }
  .weitere > summary { cursor: pointer; list-style: none; min-height: 44px; display: grid; align-content: center; justify-items: center; font-weight: 600; }
  .weitere > summary::-webkit-details-marker { display: none; }
  .weitere > summary small { font-weight: 400; color: var(--leise); font-size: 0.8rem; }
</style>
