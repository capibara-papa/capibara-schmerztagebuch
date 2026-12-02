<!--
  HandyEinrichten.svelte – Schritt-für-Schritt: App aufs Handy (Startbildschirm, offline, sicher).
  1. Zertifikat des Pi einmal auf dem Handy installieren (eigene Zertifizierungsstelle, kein Internetdienst)
  2. Die sichere Adresse (https://…:8443) öffnen und anmelden
  3. „Zum Startbildschirm hinzufügen“
  Erkennt selbst, ob die Verbindung schon sicher ist, und zeigt dann nur noch den letzten Schritt.
-->
<script lang="ts">
  import QrBild from './QrBild.svelte';

  const sicher = typeof window !== 'undefined' && window.isSecureContext && location.protocol === 'https:';
  const host = location.hostname;
  const httpAdresse = `http://${host}:8001`;
  const httpsAdresse = `https://${host}:8443`;
  let offen = $state(false);

  // Chrome/Edge bieten „Installieren“ direkt an (Ereignis beforeinstallprompt)
  let installieren: (Event & { prompt: () => Promise<void> }) | null = $state(null);
  let installiert = $state(window.matchMedia('(display-mode: standalone)').matches);
  $effect(() => {
    const merken = (e: Event) => { e.preventDefault(); installieren = e as Event & { prompt: () => Promise<void> }; };
    const fertig = () => { installiert = true; installieren = null; };
    window.addEventListener('beforeinstallprompt', merken);
    window.addEventListener('appinstalled', fertig);
    return () => { window.removeEventListener('beforeinstallprompt', merken); window.removeEventListener('appinstalled', fertig); };
  });
</script>

<div class="karte block">
  <!-- Eigenständige Android-App (22.11.2026): für Menschen OHNE Heimserver, z. B. Angehörige.
       Sie gleicht NICHT mit diesem Heimserver ab – alles bleibt in ihrem Handy. Download auf jedem Gerät,
       damit man die Datei auch vom PC aus weiterschicken kann (Mail, WhatsApp). -->
  <div class="eigenstaendig">
    <strong>📲 Eigenständige Android-App</strong>
    <p class="leise klein">Für jemanden ohne Heimserver: Alles bleibt nur in dessen Handy, eigene PIN möglich (ab Werk aus),
      Report als PDF, Sicherung als Datei. Sie gleicht <strong>nicht</strong> mit diesem Heimserver ab.</p>
    <a class="knopf-app" href="/schmerztagebuch.apk" download>App-Datei herunterladen (ca. 6 MB)</a>
    <p class="leise klein">Datei per Mail oder WhatsApp aufs Android-Handy schicken, dort antippen und
      „Aus dieser Quelle zulassen“ bestätigen.</p>
  </div>
  <div class="zeile">
    <span>
      {#if installiert}✓ Die App ist auf diesem Gerät installiert.
      {:else if sicher}✓ Sichere Verbindung (HTTPS). Du kannst die App jetzt auf den Startbildschirm legen.
      {:else}Diese Verbindung ist noch nicht verschlüsselt. Für die Handy-App einmal das Zertifikat einrichten.{/if}
    </span>
    <button class="zweit" onclick={() => (offen = !offen)} aria-expanded={offen}>{offen ? 'Anleitung schließen' : 'Anleitung'}</button>
  </div>
  {#if installieren}
    <button class="haupt" onclick={() => installieren?.prompt()}>App jetzt installieren</button>
  {/if}
  {#if sicher}
    <!-- Zum Mitnehmen auf ein weiteres Gerät im Heimnetz -->
    <QrBild text={httpsAdresse} beschriftung="Weiteres Gerät: diesen Code abscannen ({httpsAdresse})" />
  {/if}

  {#if offen}
    <ol class="schritte">
      {#if !sicher}
        <li><strong>Zertifikat laden</strong> – am Handy im Heim-WLAN diese Adresse öffnen:<br />
          <a href="{httpAdresse}/ca.crt">{httpAdresse}/ca.crt</a><br />
          <small>Das ist der „Ausweis“ deines Heimservers. Er stammt nur von deinem Heimserver, nicht aus dem Internet.</small>
          <QrBild text="{httpAdresse}/ca.crt" beschriftung="Mit der Handy-Kamera abscannen, dann in Safari bzw. Chrome öffnen" />
          <small>Falls das Handy die Adresse auf „https“ umstellt und nichts lädt, nimm diesen Code:</small>
          <QrBild text="{httpsAdresse}/ca.crt" groesse={140} beschriftung="Gleiche Datei über die sichere Adresse – die Warnung einmal mit „Details anzeigen → Diese Website besuchen“ bestätigen" /></li>
        <li><strong>Zertifikat installieren</strong>
          <ul>
            <li><strong>Android:</strong> Einstellungen → in der Suche „Zertifikat“ eingeben → „CA-Zertifikat“ bzw.
              „Zertifikat installieren“ → Datei „schmerztagebuch-ca.crt“ aus Downloads wählen. Den Warnhinweis bestätigen.</li>
            <li><strong>iPhone:</strong> Einstellungen → Allgemein → „VPN und Geräteverwaltung“ → Profil „Schmerztagebuch Heimnetz“ →
              Installieren. Danach: Einstellungen → Allgemein → Info → ganz unten „Zertifikatsvertrauenseinstellungen“ →
              „Schmerztagebuch Heimnetz“ einschalten.</li>
          </ul></li>
        <li><strong>Sichere Adresse öffnen</strong> und anmelden:<br /><a href={httpsAdresse}>{httpsAdresse}</a>
          <QrBild text={httpsAdresse} beschriftung="Diesen Code abscannen – damit landet die App gleich richtig" /></li>
      {/if}
      <li><strong>Auf den Startbildschirm legen</strong>
        <ul>
          <li><strong>Android (Chrome):</strong> Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.</li>
          <li><strong>iPhone (Safari):</strong> Teilen-Symbol □↑ → „Zum Home-Bildschirm“.</li>
        </ul></li>
      <li><strong>Fertig.</strong> Die App startet wie eine normale App. Ohne WLAN kannst du weiter eintragen,
        solange du angemeldet bist – alles wird automatisch zum Heimserver übertragen, sobald du wieder zu Hause bist.</li>
    </ol>
    <p class="leise klein">Hinweis: Die App funktioniert nur im Heimnetz (oder über eine eigene VPN-Verbindung nach Hause).
      Es wird nichts über fremde Server geleitet.</p>
  {/if}
</div>

<style>
  .eigenstaendig { display: grid; gap: 8px; justify-items: center; padding-bottom: 12px; margin-bottom: 4px;
    border-bottom: 1px solid color-mix(in srgb, var(--leise) 25%, transparent); }
  .eigenstaendig p { margin: 0; }
  .knopf-app { display: flex; align-items: center; justify-content: center; min-height: 52px; border-radius: 14px; text-decoration: none;
    font-weight: 600; background: var(--akzent); color: var(--auf-akzent); }
  .block { display: grid; gap: 10px; }
  .zeile { display: flex; justify-content: center; flex-wrap: wrap; align-items: center; gap: 10px; flex-wrap: wrap; }
  .schritte { margin: 0; padding-left: 1.3em; display: grid; gap: 10px; line-height: 1.5; }
  .schritte ul { padding-left: 1.1em; margin: 4px 0 0; display: grid; gap: 4px; }
  a { color: var(--blau); word-break: break-all; }
  .klein { font-size: 0.85rem; margin: 0; }
</style>
