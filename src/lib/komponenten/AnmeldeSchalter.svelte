<!--
  AnmeldeSchalter.svelte – „Anmeldung mit Passwort“ ein- oder ausschalten (Mein Bereich → Konto).
  • Aus (Standard): Die App öffnet sich ohne Passwort. Bequem – aber jeder im Heimnetz,
    der die Adresse kennt, kann dann das Tagebuch öffnen.
  • An: Vor dem Öffnen Name und Passwort; automatische Abmeldung nach einiger Zeit ohne Bedienung.
  Zum Umschalten muss das eigene Passwort bestätigt werden. Jede Änderung steht im Protokoll.
-->
<script lang="ts">
  import { sitzung, api } from '../api.svelte';

  let ziel: boolean | null = $state(null);   // gewünschter neuer Zustand (null = Formular zu)
  let passwort = $state('');
  let meldung = $state('');
  let fehler = $state('');
  let laeuft = $state(false);

  async function bestaetigen(ev: SubmitEvent) {
    ev.preventDefault();
    if (ziel === null) return;
    laeuft = true; fehler = meldung = '';
    try {
      await api('anmeldung', { pflicht: ziel, passwort });
      sitzung.anmeldung = ziel;
      meldung = ziel ? '✓ Anmeldung eingeschaltet. Ab jetzt fragt die App nach Name und Passwort.'
                     : '✓ Anmeldung ausgeschaltet. Die App öffnet sich jetzt ohne Passwort.';
      ziel = null; passwort = '';
    } catch (e) { fehler = (e as Error).message; }
    laeuft = false;
  }
</script>

<div class="schalter-block">
  <div class="zeile">
    <span><strong>Anmeldung mit Passwort</strong><br />
      <small class="leise">{sitzung.anmeldung ? 'Eingeschaltet – die App fragt nach Name und Passwort.' : 'Ausgeschaltet – die App öffnet sich ohne Passwort.'}</small></span>
    {#if sitzung.benutzer?.rolle === 'betroffen'}
      <div class="optionen" role="radiogroup" aria-label="Anmeldung mit Passwort">
        <button role="radio" aria-checked={sitzung.anmeldung} class:gewaehlt={sitzung.anmeldung}
                onclick={() => { if (!sitzung.anmeldung) { ziel = true; meldung = ''; } }}>An</button>
        <button role="radio" aria-checked={!sitzung.anmeldung} class:gewaehlt={!sitzung.anmeldung}
                onclick={() => { if (sitzung.anmeldung) { ziel = false; meldung = ''; } }}>Aus</button>
      </div>
    {/if}
  </div>
  {#if !sitzung.anmeldung && ziel === null}
    <p class="leise klein">Hinweis: Ohne Anmeldung kann jeder im Heimnetz, der die Adresse kennt, dein Tagebuch öffnen.</p>
  {/if}

  {#if ziel !== null}
    <form onsubmit={bestaetigen}>
      <p class="klein">{ziel ? 'Zum Einschalten' : 'Zum Ausschalten'} bitte dein Passwort bestätigen.</p>
      <label>Passwort <input type="password" bind:value={passwort} autocomplete="current-password" required /></label>
      <div class="knoepfe">
        <button type="button" class="zweit" onclick={() => { ziel = null; passwort = ''; fehler = ''; }}>Abbrechen</button>
        <button type="submit" class="haupt" disabled={laeuft}>{laeuft ? 'Prüfe …' : ziel ? 'Einschalten' : 'Ausschalten'}</button>
      </div>
    </form>
  {/if}
  {#if meldung}<p class="ok" role="status">{meldung}</p>{/if}
  {#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}
</div>

<style>
  .schalter-block { display: grid; gap: 8px; margin: 10px 0; padding-top: 10px;
    border-top: 1px solid color-mix(in srgb, var(--leise) 25%, transparent); }
  .zeile { display: flex; justify-content: center; flex-wrap: wrap; align-items: center; gap: 10px; flex-wrap: wrap; }
  .optionen { display: flex; justify-content: center; gap: 6px; }
  .optionen button {
    min-height: 44px; padding: 0 14px; border-radius: 12px; cursor: pointer; font-size: 0.95rem; color: var(--text);
    border: 1.5px solid color-mix(in srgb, var(--leise) 40%, transparent); background: transparent;
  }
  .optionen button.gewaehlt { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); font-weight: 500; }
  form { display: grid; gap: 8px; }
  label { display: grid; gap: 4px; color: var(--leise); font-size: 0.9rem; }
  input { min-height: 44px; border-radius: 12px; padding: 0 10px; font: inherit; color: var(--text);
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); }
  .knoepfe { display: flex; gap: 8px; justify-content: center; }
  .klein { font-size: 0.85rem; margin: 0; }
  .ok { margin: 0; font-weight: 500; }
  .fehler { margin: 0; color: #B3261E; font-weight: 500; }
  :global([data-dunkel='ja']) .fehler { color: #F2B8B5; }
</style>
