<!--
  PinKonto.svelte – „Konto“ in der eigenständigen Handy-App: PIN-Sperre (22.11.2026).
  Wunsch: PIN standardmäßig AUS, nur selbst einschalten.
  • Aus: Die App öffnet sich sofort.
  • An: Beim Öffnen (und wenn die App länger als 1 Minute im Hintergrund war) fragt sie nach der PIN.
  Die PIN wird nur als Prüfwert im Handy gespeichert (allein/lokalerServer.ts) – sie geht nirgendwohin.
-->
<script lang="ts">
  import { sitzung, api, abmelden } from '../api.svelte';

  let modus: '' | 'an' | 'aus' | 'aendern' = $state('');
  let pin1 = $state(''), pin2 = $state(''), alt = $state('');
  let meldung = $state(''), fehler = $state('');
  let laeuft = $state(false);

  function zu() { modus = ''; pin1 = pin2 = alt = ''; fehler = ''; }

  async function absenden(ev: SubmitEvent) {
    ev.preventDefault();
    fehler = meldung = '';
    if ((modus === 'an' || modus === 'aendern') && pin1 !== pin2) { fehler = 'Die beiden PINs sind nicht gleich.'; return; }
    laeuft = true;
    try {
      if (modus === 'an') {
        await api('anmeldung', { pflicht: true, passwort: pin1 });
        sitzung.anmeldung = true;
        meldung = '✓ PIN-Sperre ist an. Merke dir die PIN gut.';
      } else if (modus === 'aus') {
        await api('anmeldung', { pflicht: false, passwort: alt });
        sitzung.anmeldung = false;
        meldung = '✓ PIN-Sperre ist aus. Die App öffnet sich jetzt ohne PIN.';
      } else if (modus === 'aendern') {
        await api('passwort', { alt, neu: pin1 });
        meldung = '✓ Neue PIN gespeichert.';
      }
      zu();
    } catch (e) { fehler = (e as Error).message; }
    laeuft = false;
  }
</script>

<section class="karte konto">
  <p><strong>PIN-Sperre: {sitzung.anmeldung ? 'An' : 'Aus'}</strong><br />
    <small class="leise">{sitzung.anmeldung
      ? 'Beim Öffnen fragt die App nach deiner PIN – auch nach mehr als 1 Minute im Hintergrund.'
      : 'Die App öffnet sich ohne PIN. Wer dein Handy entsperrt in der Hand hat, kann das Tagebuch lesen.'}</small></p>

  {#if meldung}<p class="ok" role="status">{meldung}</p>{/if}

  {#if modus === ''}
    <div class="knoepfe">
      {#if sitzung.anmeldung}
        <button class="zweit" onclick={() => abmelden()}>🔒 Jetzt sperren</button>
        <button class="zweit" onclick={() => { modus = 'aendern'; meldung = ''; }}>PIN ändern</button>
        <button class="zweit" onclick={() => { modus = 'aus'; meldung = ''; }}>PIN-Sperre ausschalten</button>
      {:else}
        <button class="haupt" onclick={() => { modus = 'an'; meldung = ''; }}>PIN-Sperre einschalten</button>
      {/if}
    </div>
  {:else}
    <form onsubmit={absenden}>
      {#if modus === 'aus' || modus === 'aendern'}
        <label>{modus === 'aus' ? 'Deine PIN zur Bestätigung' : 'Bisherige PIN'}
          <input type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="current-password" bind:value={alt} required /></label>
      {/if}
      {#if modus === 'an' || modus === 'aendern'}
        <label>{modus === 'an' ? 'Neue PIN' : 'Neue PIN'} (4 bis 8 Ziffern)
          <input type="password" inputmode="numeric" pattern={'[0-9]{4,8}'} minlength="4" maxlength="8" autocomplete="new-password" bind:value={pin1} required /></label>
        <label>PIN wiederholen
          <input type="password" inputmode="numeric" pattern={'[0-9]{4,8}'} minlength="4" maxlength="8" autocomplete="new-password" bind:value={pin2} required /></label>
        <small class="leise">Wichtig: Eine vergessene PIN lässt sich nicht zurückholen. Dann hilft nur, die App-Daten zu löschen
          und eine Sicherung zu laden. Schreib sie dir am besten an einem sicheren Ort auf.</small>
      {/if}
      {#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}
      <div class="knoepfe">
        <button type="button" class="zweit" onclick={zu}>Abbrechen</button>
        <button type="submit" class="haupt" disabled={laeuft}>{laeuft ? 'Einen Moment …' : 'Speichern'}</button>
      </div>
    </form>
  {/if}
</section>

<style>
  .konto { display: grid; gap: 10px; }
  p { margin: 0; }
  .knoepfe { display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; }
  form { display: grid; gap: 10px; justify-items: center; }
  label { display: grid; gap: 4px; color: var(--text); font-size: 0.95rem; width: min(100%, 320px); }
  input {
    min-height: 50px; padding: 0 12px; border-radius: 12px; font-size: 1.3rem; letter-spacing: 6px; color: var(--text);
    background: var(--hintergrund); border: 1.5px solid color-mix(in srgb, var(--leise) 45%, transparent);
  }
  .ok { color: var(--text); background: color-mix(in srgb, var(--akzent) 25%, transparent); padding: 8px 12px; border-radius: 10px; }
  .fehler { color: #B3261E; font-weight: 500; }
  :global([data-dunkel='ja']) .fehler { color: #F2B8B5; }
</style>
