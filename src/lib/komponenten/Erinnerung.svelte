<!--
  Erinnerung.svelte – tägliche Erinnerung per ntfy einstellen.
  • Der Pi schickt zur gewählten Uhrzeit eine kurze Nachricht – nur wenn die Tagesabfrage noch fehlt.
  • Die Nachricht enthält KEINE Gesundheitsdaten („Magst du kurz eintragen, wie es dir heute geht?“).
  • Der Kanalname wirkt wie ein Passwort: Wer ihn kennt, kann die Erinnerungen mitlesen – also nicht weitergeben.
  Die Einstellung wird wie alle Einstellungen als neue Fassung auf dem Pi gespeichert.
-->
<script lang="ts">
  import { einstellungen, speichern } from '../einstellungen.svelte';
  import { api } from '../api.svelte';
  import { uuid } from '../uuid';
  import QrBild from './QrBild.svelte';

  let meldung = $state('');
  let laeuft = $state(false);

  // Adresse zum Abonnieren: dieselbe, die die ntfy-App beim Antippen oeffnet
  const aboAdresse = $derived(
    (einstellungen.erinnerung.server || 'https://ntfy.sh').replace(/\/+$/, '') + '/' + einstellungen.erinnerung.kanal,
  );

  function geaendert() { speichern(); }
  function kanalErzeugen() {
    einstellungen.erinnerung.kanal = 'stb-' + uuid().replace(/-/g, '').slice(0, 16);
    speichern();
  }
  async function testen() {
    laeuft = true; meldung = '';
    try {
      await api('erinnerung/test', { ...einstellungen.erinnerung });
      meldung = '✓ Probe gesendet – schau in die ntfy-App.';
    } catch (err) { meldung = (err as Error).message; }
    laeuft = false;
  }
</script>

<div class="karte block">
  <div class="zeile">
    <span class="titel">Tägliche Erinnerung (ntfy)</span>
    <div class="optionen">
      <button class:gewaehlt={einstellungen.erinnerung.aktiv} onclick={() => { einstellungen.erinnerung.aktiv = true; geaendert(); }}>An</button>
      <button class:gewaehlt={!einstellungen.erinnerung.aktiv} onclick={() => { einstellungen.erinnerung.aktiv = false; geaendert(); }}>Aus</button>
    </div>
  </div>
  <p class="leise klein">Erinnert nur, wenn du an dem Tag noch nichts eingetragen hast. Die Nachricht enthält keine Gesundheitsdaten.</p>
  {#if einstellungen.erinnerung.aktiv}
    <div class="felder">
      <label>Uhrzeit<input type="time" bind:value={einstellungen.erinnerung.uhrzeit} onchange={geaendert} /></label>
      <label>ntfy-Server<input type="url" bind:value={einstellungen.erinnerung.server} onchange={geaendert} placeholder="https://ntfy.sh" /></label>
      <label>Kanal (geheim halten)
        <span class="mit-knopf"><input type="text" bind:value={einstellungen.erinnerung.kanal} onchange={geaendert} maxlength="64" placeholder="z. B. stb-…" />
          <button class="zweit" onclick={kanalErzeugen}>Neu erzeugen</button></span></label>
    </div>
    <ol class="leise klein schritte">
      <li>App „ntfy“ aufs Handy laden (Play Store / App Store, kostenlos).</li>
      <li>Den Code unten mit der Handy-Kamera abscannen und öffnen – ntfy fragt dann nur noch,
        ob du den Kanal abonnieren willst. (Ohne Code: in ntfy auf „+“ tippen und den Namen von oben eintragen.)</li>
      <li>Hier auf „Probe senden“ tippen – die Nachricht sollte sofort auf dem Handy erscheinen.</li>
    </ol>
    {#if einstellungen.erinnerung.kanal}
      <QrBild text={aboAdresse} beschriftung="Kanal abonnieren – abscannen und öffnen. Diesen Code niemandem zeigen: wer ihn hat, liest die Erinnerungen mit." />
    {/if}
    <div class="zeile">
      <button class="haupt" onclick={testen} disabled={laeuft || !einstellungen.erinnerung.kanal}>{laeuft ? 'Sende …' : 'Probe senden'}</button>
      {#if meldung}<span role="status">{meldung}</span>{/if}
    </div>
  {/if}
</div>

<style>
  .block { display: grid; gap: 10px; }
  .zeile { display: flex; justify-content: center; flex-wrap: wrap; align-items: center; gap: 10px; flex-wrap: wrap; }
  .titel { font-weight: 500; }
  .klein { font-size: 0.85rem; margin: 0; }
  .optionen { display: flex; gap: 6px; justify-content: center; }
  .optionen button {
    min-height: 44px; padding: 0 14px; border-radius: 12px; cursor: pointer; font-size: 0.95rem; color: var(--text);
    border: 1.5px solid color-mix(in srgb, var(--leise) 40%, transparent); background: transparent;
  }
  .optionen button.gewaehlt { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); font-weight: 500; }
  .felder { display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); }
  label { display: grid; gap: 4px; align-content: start; color: var(--leise); font-size: 0.9rem; }
  input { min-height: 44px; border-radius: 12px; padding: 0 10px; font: inherit; color: var(--text); min-width: 0;
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); }
  .mit-knopf { display: flex; justify-content: center; gap: 6px; flex-wrap: wrap; min-width: 0; }
  .mit-knopf input { flex: 1 1 140px; }
  .mit-knopf button { flex: 0 0 auto; }
  .schritte { display: grid; gap: 6px; }
</style>
