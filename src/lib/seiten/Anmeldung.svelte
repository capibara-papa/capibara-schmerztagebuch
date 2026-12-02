<!--
  Anmeldung.svelte – Anmelden bzw. beim allerersten Start das eigene Konto anlegen.
  • Konto anlegen: Vorname (für die Ansprache), Benutzername, Passwort (zweimal zur Kontrolle).
  • Passwörter gehen nur verschlüsselt gespeichert auf den Pi, nie an fremde Dienste.
  • Die Felder sind so gekennzeichnet, dass ein Passwort-Manager sie ausfüllen kann.
-->
<script lang="ts">
  import { fade } from 'svelte/transition';
  import { sitzung, anmelden, kontoAnlegen, pruefeSitzung } from '../api.svelte';

  let vorname = $state('');
  let name = $state('');
  let passwort = $state('');
  let passwort2 = $state('');
  let fehler = $state('');
  let arbeitet = $state(false);

  // Neues Konto nur, wenn es auf dem Pi noch keines gibt
  const neu = $derived(!sitzung.eingerichtet);

  async function absenden(ev: SubmitEvent) {
    ev.preventDefault();
    fehler = '';
    if (neu && passwort !== passwort2) { fehler = 'Die beiden Passwörter sind nicht gleich.'; return; }
    arbeitet = true;
    try {
      if (neu) await kontoAnlegen(vorname.trim(), name.trim(), passwort);
      else await anmelden(name.trim(), passwort);
      passwort = passwort2 = '';
    } catch (e) {
      fehler = (e as Error).message;
    } finally {
      arbeitet = false;
    }
  }
</script>

<main class="anmeldung" in:fade={{ duration: 200 }}>
  {#if sitzung.stand === 'offline'}
    <section class="karte">
      <h1>Keine Verbindung</h1>
      <p class="leise">Der Heimserver ist gerade nicht erreichbar. Bist du im Heim-WLAN?</p>
      <button class="haupt breit" onclick={pruefeSitzung}>Erneut versuchen</button>
    </section>
  {:else}
    <form class="karte" onsubmit={absenden}>
      <h1>{neu ? 'Willkommen im Schmerztagebuch' : 'Anmelden'}</h1>
      {#if neu}
        <p class="leise">Lege dein eigenes Konto an. Die Angaben bleiben auf dem Heimserver in deinem Heimnetz.</p>
      {/if}
      {#if sitzung.hinweis}<p class="hinweis" role="status">{sitzung.hinweis}</p>{/if}

      {#if neu}
        <label>Vorname (so spricht dich die App an)
          <input bind:value={vorname} autocomplete="given-name" required maxlength="40" />
        </label>
      {/if}
      <label>Benutzername
        <input bind:value={name} autocomplete="username" autocapitalize="none" required minlength="2" maxlength="40" />
      </label>
      <label>Passwort {#if neu}<span class="leise">(mindestens 8 Zeichen)</span>{/if}
        <input type="password" bind:value={passwort} autocomplete={neu ? 'new-password' : 'current-password'} required minlength={neu ? 8 : 1} />
      </label>
      {#if neu}
        <label>Passwort wiederholen
          <input type="password" bind:value={passwort2} autocomplete="new-password" required minlength="8" />
        </label>
      {/if}

      {#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}
      <button class="haupt breit" type="submit" disabled={arbeitet}>
        {arbeitet ? 'Einen Moment …' : neu ? 'Konto anlegen' : 'Anmelden'}
      </button>
    </form>
  {/if}
</main>

<style>
  .anmeldung { min-height: 100vh; display: grid; place-items: center; padding: 20px; box-sizing: border-box; }
  .karte { width: 100%; max-width: 420px; display: flex; flex-direction: column; gap: 14px; }
  h1 { margin: 0; font-size: 1.5rem; font-weight: 500; color: var(--text); }
  p { margin: 0; }
  label { display: flex; flex-direction: column; gap: 6px; color: var(--text); font-size: 0.95rem; }
  input {
    min-height: 48px; padding: 0 14px; border-radius: 12px; font-size: 1.05rem; color: var(--text);
    background: var(--hintergrund); border: 1.5px solid color-mix(in srgb, var(--leise) 45%, transparent);
  }
  input:focus-visible { outline: 3px solid var(--blau); outline-offset: 1px; }
  .fehler { color: #B3261E; font-weight: 500; }
  :global([data-dunkel='ja']) .fehler { color: #F2B8B5; }
  .hinweis { color: var(--text); background: color-mix(in srgb, var(--blau) 15%, transparent); padding: 10px 12px; border-radius: 10px; }
  button:disabled { opacity: 0.6; }
</style>
