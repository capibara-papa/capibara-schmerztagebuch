<!--
  SicherungKarte.svelte – „Sicherung speichern / laden“ in der eigenständigen Handy-App (22.11.2026).
  • voll: in Mein Bereich → Datensicherung (mit Laden und Erklärung)
  • kurz: als Erinnerung auf „Hallo“, wenn seit 14 Tagen nicht gesichert wurde
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { sicherungSpeichern, sicherungLaden, letzteSicherung, sicherungFaellig } from '../allein/sicherung';
  import { laden } from '../daten/speicher.svelte';

  let { kurz = false }: { kurz?: boolean } = $props();

  let zuletzt: string | null = $state(null);
  let faellig: number | null = $state(null);
  let meldung = $state('');
  let fehler = $state('');
  let laeuft = $state(false);
  let dateiFeld: HTMLInputElement | undefined = $state();

  async function stand() { zuletzt = await letzteSicherung(); faellig = await sicherungFaellig(); }
  onMount(stand);

  const datum = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

  async function speichern() {
    laeuft = true; meldung = fehler = '';
    try {
      const n = await sicherungSpeichern();
      meldung = n === null ? 'Abgebrochen – keine Sicherung gespeichert.' : `✓ Sicherung mit ${n} Einträgen erstellt.`;
      await stand();
    } catch (e) { fehler = 'Die Sicherung hat nicht geklappt: ' + (e as Error).message; }
    laeuft = false;
  }

  async function gewaehlt() {
    const datei = dateiFeld?.files?.[0];
    if (!datei) return;
    laeuft = true; meldung = fehler = '';
    try {
      const r = await sicherungLaden(datei);
      meldung = r.eintraege || r.fotos
        ? `✓ ${r.eintraege} Einträge und ${r.fotos} Fotos übernommen.`
        : 'Alles aus dieser Sicherung ist schon vorhanden – nichts Neues.';
      if (r.eintraege) await laden();
    } catch (e) { fehler = (e as Error).message; }
    if (dateiFeld) dateiFeld.value = '';
    laeuft = false;
  }
</script>

{#if kurz}
  {#if faellig !== null && !meldung}
    <div class="karte erinnerung" role="status">
      <p>⏰ Seit {faellig} Tagen keine Sicherung.<br /><strong>Deine Einträge liegen nur auf diesem Handy.</strong></p>
      <button class="haupt" onclick={speichern} disabled={laeuft}>{laeuft ? 'Einen Moment …' : '💾 Jetzt sichern'}</button>
    </div>
  {:else if meldung || fehler}
    <p class="karte leise" role="status">{meldung || fehler}</p>
  {/if}
{:else}
  <div class="karte block">
    <p><strong>Deine Daten liegen nur auf diesem Handy.</strong><br />
      <small class="leise">{zuletzt ? `Letzte Sicherung: ${datum(zuletzt)}` : 'Noch keine Sicherung.'}</small></p>
    <button class="haupt" onclick={speichern} disabled={laeuft}>💾 Sicherung speichern</button>
    <small class="leise">Es öffnet sich „Teilen“: z. B. an dich selbst mailen, in Google Drive oder „In Dateien speichern“.
      Die Datei ist nicht verschlüsselt – gib sie nur an Menschen, denen du vertraust.</small>
    <button class="zweit" onclick={() => dateiFeld?.click()} disabled={laeuft}>📂 Sicherung laden</button>
    <small class="leise">z. B. auf einem neuen Handy. Vorhandene Einträge bleiben, es kommt nur Fehlendes dazu.</small>
    <input bind:this={dateiFeld} type="file" accept=".json,application/json" onchange={gewaehlt} hidden />
    {#if meldung}<p class="ok" role="status">{meldung}</p>{/if}
    {#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}
  </div>
{/if}

<style>
  .block { display: grid; gap: 10px; justify-items: center; }
  .block p { margin: 0; }
  .block button { width: min(100%, 320px); }
  .erinnerung { display: grid; gap: 10px; justify-items: center; background: color-mix(in srgb, #E8C547 22%, var(--karte)); }
  .erinnerung p { margin: 0; }
  .ok { margin: 0; font-weight: 500; }
  .fehler { margin: 0; color: #B3261E; font-weight: 500; }
</style>
