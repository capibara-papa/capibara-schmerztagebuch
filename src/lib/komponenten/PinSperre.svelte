<!--
  PinSperre.svelte – schützt einen Bereich (das Tagebuch) mit einer PIN.
  • Ohne PIN: Inhalt ist offen, unten kann eine PIN festgelegt werden.
  • Mit PIN: Erst nach Eingabe der PIN wird der Inhalt gezeigt. Beim Verlassen des Bereichs
    wird wieder gesperrt (der Zustand „offen“ wird nirgends gespeichert).
  • Gespeichert wird nur ein Prüfwert der PIN (siehe pin.ts), nie die PIN selbst.
  • Nach 5 falschen Versuchen: 30 Sekunden Pause.
  Hinweis: Das ist eine Sperre in der App. Die Einträge liegen weiter unverschlüsselt auf dem eigenen Pi.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { einstellungen, speichern } from '../einstellungen.svelte';
  import { pinPruefwert, neuesSalz } from '../pin';

  interface Props { titel: string; children: Snippet }
  let { titel, children }: Props = $props();

  let offen = $state(false);       // in dieser Sitzung entsperrt?
  let eingabe = $state('');
  let fehler = $state('');
  let versuche = 0;
  let gesperrtBis = $state(0);     // Zeitpunkt, bis zu dem nach Fehlversuchen gewartet wird

  // PIN festlegen / ändern
  let einrichten = $state(false);
  let neu1 = $state(''), neu2 = $state('');
  let hinweis = $state('');

  const hatPin = $derived(!!einstellungen.tagebuchPin);
  const gueltig = (p: string) => /^\d{4,8}$/.test(p);

  /** PIN prüfen und entsperren */
  function oeffnen(ev: Event) {
    ev.preventDefault();
    const p = einstellungen.tagebuchPin;
    if (!p) return;
    if (Date.now() < gesperrtBis) { fehler = `Zu viele Versuche. Bitte ${Math.ceil((gesperrtBis - Date.now()) / 1000)} Sekunden warten.`; return; }
    if (pinPruefwert(eingabe, p.salz) === p.hash) { offen = true; fehler = ''; versuche = 0; }
    else {
      versuche++;
      fehler = 'Die PIN stimmt nicht.';
      if (versuche >= 5) { gesperrtBis = Date.now() + 30_000; versuche = 0; fehler = 'Zu viele Versuche. Bitte 30 Sekunden warten.'; }
    }
    eingabe = '';
  }

  /** Neue PIN speichern */
  function festlegen(ev: Event) {
    ev.preventDefault();
    if (!gueltig(neu1)) { hinweis = 'Die PIN braucht 4 bis 8 Ziffern.'; return; }
    if (neu1 !== neu2) { hinweis = 'Die beiden Eingaben sind verschieden.'; return; }
    const salz = neuesSalz();
    einstellungen.tagebuchPin = { salz, hash: pinPruefwert(neu1, salz) };
    speichern();
    neu1 = neu2 = ''; einrichten = false; offen = true;
    hinweis = '✓ PIN gespeichert. Beim nächsten Öffnen wird danach gefragt.';
  }

  /** PIN wieder entfernen (nur möglich, wenn gerade entsperrt) */
  function entfernen() {
    einstellungen.tagebuchPin = null;
    speichern();
    hinweis = 'PIN entfernt – das Tagebuch ist wieder ohne PIN offen.';
  }
</script>

{#if hatPin && !offen}
  <!-- Gesperrt: nur die PIN-Abfrage, kein Inhalt -->
  <div class="seite">
    <header><h1>{titel}</h1></header>
    <form class="karte sperre" onsubmit={oeffnen}>
      <p class="schloss" aria-hidden="true">🔒</p>
      <label for="pin-eingabe">Bitte PIN eingeben</label>
      <input id="pin-eingabe" type="password" inputmode="numeric" autocomplete="off" maxlength="8" bind:value={eingabe} />
      {#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}
      <button class="haupt breit" type="submit">Öffnen</button>
      <p class="leise klein">PIN vergessen? Sie kann nur direkt auf dem Heimserver zurückgesetzt werden. Die Einträge bleiben dabei erhalten.</p>
    </form>
  </div>
{:else}
  {@render children()}
  <!-- PIN-Verwaltung unter dem Inhalt -->
  <div class="seite verwaltung">
    <div class="karte">
      {#if hinweis}<p class="ok" role="status">{hinweis}</p>{/if}
      {#if einrichten}
        <form onsubmit={festlegen} class="formular">
          <strong>{hatPin ? 'PIN ändern' : 'PIN festlegen'}</strong>
          <label>Neue PIN (4 bis 8 Ziffern)
            <input type="password" inputmode="numeric" autocomplete="off" maxlength="8" bind:value={neu1} /></label>
          <label>PIN wiederholen
            <input type="password" inputmode="numeric" autocomplete="off" maxlength="8" bind:value={neu2} /></label>
          <div class="reihe">
            <button class="haupt" type="submit">PIN speichern</button>
            <button class="zweit" type="button" onclick={() => { einrichten = false; hinweis = ''; }}>Abbrechen</button>
          </div>
        </form>
      {:else if hatPin}
        <strong>🔒 {titel} ist mit einer PIN geschützt</strong>
        <div class="reihe">
          <button class="zweit" onclick={() => (offen = false)}>Jetzt sperren</button>
          <button class="zweit" onclick={() => { einrichten = true; hinweis = ''; }}>PIN ändern</button>
          <button class="zweit" onclick={entfernen}>PIN entfernen</button>
        </div>
      {:else}
        <strong>🔓 {titel} mit einer PIN schützen</strong>
        <p class="leise klein">Dann fragt die App jedes Mal nach der PIN, bevor sie die Einträge zeigt.</p>
        <button class="zweit" onclick={() => { einrichten = true; hinweis = ''; }}>PIN festlegen</button>
      {/if}
    </div>
  </div>
{/if}

<style>
  .sperre { display: grid; gap: 12px; max-width: 420px; margin: 0 auto; text-align: center; }
  .schloss { font-size: 2.6rem; margin: 0; }
  input { min-height: 52px; padding: 0 14px; border-radius: 12px; font-size: 1.4rem; letter-spacing: 0.3em; text-align: center; width: 100%;
    color: var(--text); background: var(--karte); border: 1.5px solid color-mix(in srgb, var(--leise) 50%, transparent); box-sizing: border-box; }
  .verwaltung { padding-top: 0; }
  .verwaltung .karte, .formular { display: grid; gap: 10px; }
  .verwaltung .karte { justify-items: center; text-align: center; }
  .verwaltung .karte > button { min-width: min(100%, 280px); }
  .formular label { display: grid; gap: 4px; }
  .reihe { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
  .fehler { margin: 0; color: #B3402E; }
  .ok { margin: 0; color: var(--text); }
  .klein { font-size: 0.88rem; margin: 0; }
  p { margin: 0; }
</style>
