<!--
  Konto.svelte – Konto-Bereich in „Mein Bereich“.
  • zeigt, wer angemeldet ist, und meldet ab
  • Passwort ändern (bisheriges zur Bestätigung; andere Geräte werden dabei abgemeldet)
  • weitere Benutzer für dasselbe Tagebuch (z. B. Betreuungsperson) – nur die betroffene Person darf das
  Benutzer werden nie gelöscht; jede Änderung landet im Protokoll.
-->
<script lang="ts">
  import { sitzung, api, abmelden } from '../api.svelte';
  import AnmeldeSchalter from './AnmeldeSchalter.svelte';

  type Eintrag = { id: string; name: string; rolle: string; aktiv: boolean; angelegt_am: string };
  let benutzer: Eintrag[] = $state([]);
  let offen: '' | 'passwort' | 'benutzer' = $state('');
  let meldung = $state('');
  let fehler = $state('');

  // Formularfelder
  let alt = $state(''), neu1 = $state(''), neu2 = $state('');
  let bName = $state(''), bPasswort = $state(''), bRolle = $state<'betreuung' | 'betroffen'>('betreuung');

  const ROLLE: Record<string, string> = { betroffen: 'Betroffene Person', betreuung: 'Betreuung' };

  async function laden() {
    try { benutzer = await api<Eintrag[]>('benutzer'); } catch { /* Anzeige bleibt leer */ }
  }
  $effect(() => { laden(); });

  async function passwortSpeichern(ev: SubmitEvent) {
    ev.preventDefault();
    fehler = meldung = '';
    if (neu1 !== neu2) { fehler = 'Die beiden neuen Passwörter sind nicht gleich.'; return; }
    try {
      await api('passwort', { alt, neu: neu1 });
      alt = neu1 = neu2 = '';
      offen = '';
      meldung = 'Passwort geändert. Andere Geräte wurden abgemeldet.';
    } catch (e) { fehler = (e as Error).message; }
  }

  async function benutzerSpeichern(ev: SubmitEvent) {
    ev.preventDefault();
    fehler = meldung = '';
    try {
      await api('benutzer', { name: bName.trim(), passwort: bPasswort, rolle: bRolle });
      meldung = `Benutzer „${bName.trim()}“ angelegt.`;
      bName = bPasswort = '';
      offen = '';
      laden();
    } catch (e) { fehler = (e as Error).message; }
  }

  const datum = (iso: string) => new Date(iso).toLocaleDateString('de-DE');
</script>

<section class="karte konto">
  <div class="zeile">
    <span>{sitzung.anmeldung ? 'Angemeldet als' : 'Benutzer:'} <strong>{sitzung.benutzer?.name}</strong>
      <span class="leise">({ROLLE[sitzung.benutzer?.rolle ?? ''] ?? ''})</span></span>
    <!-- Abmelden nur, wenn die Anmeldung eingeschaltet ist (sonst öffnet sich die App sofort wieder) -->
    {#if sitzung.anmeldung}<button class="zweit" onclick={() => abmelden()}>Abmelden</button>{/if}
  </div>
  {#if sitzung.anmeldung}
    <p class="leise klein">Automatische Abmeldung nach {sitzung.minuten} Minuten ohne Bedienung.</p>
  {/if}
  <AnmeldeSchalter />

  {#if meldung}<p class="ok" role="status">{meldung}</p>{/if}
  {#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}

  <div class="knoepfe">
    <button class="zweit" onclick={() => (offen = offen === 'passwort' ? '' : 'passwort')}>Passwort ändern</button>
    {#if sitzung.benutzer?.rolle === 'betroffen'}
      <button class="zweit" onclick={() => (offen = offen === 'benutzer' ? '' : 'benutzer')}>Weiteren Benutzer anlegen</button>
    {/if}
  </div>

  {#if offen === 'passwort'}
    <form onsubmit={passwortSpeichern}>
      <label>Bisheriges Passwort <input type="password" bind:value={alt} autocomplete="current-password" required /></label>
      <label>Neues Passwort (mind. 8 Zeichen) <input type="password" bind:value={neu1} autocomplete="new-password" minlength="8" required /></label>
      <label>Neues Passwort wiederholen <input type="password" bind:value={neu2} autocomplete="new-password" minlength="8" required /></label>
      <button class="haupt" type="submit">Speichern</button>
    </form>
  {:else if offen === 'benutzer'}
    <form onsubmit={benutzerSpeichern}>
      <label>Benutzername <input bind:value={bName} autocomplete="off" autocapitalize="none" minlength="2" maxlength="40" required /></label>
      <label>Startpasswort (mind. 8 Zeichen) <input type="password" bind:value={bPasswort} autocomplete="new-password" minlength="8" required /></label>
      <label>Rolle
        <select bind:value={bRolle}>
          <option value="betreuung">Betreuung (trägt für dich ein)</option>
          <option value="betroffen">Betroffene Person</option>
        </select>
      </label>
      <button class="haupt" type="submit">Anlegen</button>
    </form>
  {/if}

  {#if benutzer.length > 1}
    <ul>
      {#each benutzer as b (b.id)}
        <li><strong>{b.name}</strong> <span class="leise">· {ROLLE[b.rolle]} · seit {datum(b.angelegt_am)}{b.aktiv ? '' : ' · deaktiviert'}</span></li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .konto { display: flex; flex-direction: column; gap: 10px; }
  .zeile { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 12px; flex-wrap: wrap; color: var(--text); }
  .knoepfe { display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; }
  .klein { font-size: 0.9rem; margin: 0; }
  p { margin: 0; }
  form { display: flex; flex-direction: column; gap: 10px; max-width: 420px; }
  label { display: flex; flex-direction: column; gap: 4px; color: var(--text); font-size: 0.95rem; }
  input, select {
    min-height: 46px; padding: 0 12px; border-radius: 12px; font-size: 1rem; color: var(--text);
    background: var(--hintergrund); border: 1.5px solid color-mix(in srgb, var(--leise) 45%, transparent);
  }
  ul { margin: 0; padding-left: 18px; color: var(--text); }
  .ok { color: var(--text); background: color-mix(in srgb, var(--akzent) 25%, transparent); padding: 8px 12px; border-radius: 10px; }
  .fehler { color: #B3261E; font-weight: 500; }
  :global([data-dunkel='ja']) .fehler { color: #F2B8B5; }
</style>
