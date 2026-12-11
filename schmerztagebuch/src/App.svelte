<!--
  App.svelte – Rahmen der Anwendung.
  Zeigt beim ersten Start die Ersteinrichtung, danach die vier Bereiche mit Navigation.
  Übergänge zwischen den Bereichen: sanftes Überblenden (bei „reduzierte Bewegung“ sofort).
-->
<script lang="ts">
  import { fade } from 'svelte/transition';
  import Navigation, { type Bereich } from './lib/komponenten/Navigation.svelte';
  import Ersteinrichtung from './lib/seiten/Ersteinrichtung.svelte';
  import Hallo from './lib/seiten/Hallo.svelte';
  import Werte from './lib/seiten/Werte.svelte';
  import Befunde from './lib/seiten/Befunde.svelte';
  import Dokumentation from './lib/seiten/Dokumentation.svelte';
  import Verlauf from './lib/seiten/Verlauf.svelte';
  import MeinBereich from './lib/seiten/MeinBereich.svelte';
  import Tagebuch from './lib/seiten/Tagebuch.svelte';
  import { einstellungen, farbenAnwenden } from './lib/einstellungen.svelte';
  import Anmeldung from './lib/seiten/Anmeldung.svelte';
  import { sitzung, pruefeSitzung, abmeldeUhrStarten } from './lib/api.svelte';
  import { laden, leeren, speicherStand } from './lib/daten/speicher.svelte';
  import { berichtZustand, berichtSchliessen } from './lib/reportauswahl.svelte';
  import { zuruecktasteEinrichten, hintergrundSperreEinrichten } from './lib/zuruecktaste';
  import { ALLEIN } from './lib/basis';
  import PinSperre from './lib/seiten/PinSperre.svelte';
  import { abmelden } from './lib/api.svelte';

  // Beim Start: Ist man noch angemeldet? Danach die automatische Abmeldung überwachen.
  pruefeSitzung();
  abmeldeUhrStarten();

  // Nach der Anmeldung die Daten vom Pi laden, beim Abmelden aus der Anzeige entfernen
  $effect(() => {
    if (sitzung.stand === 'angemeldet' && !speicherStand.geladen) laden();
    if (sitzung.stand === 'anmelden' && speicherStand.geladen) leeren();
  });

  let bereich: Bereich = $state('start');

  // Farben anwenden, sobald sich Design oder Modus ändern
  $effect(() => {
    void einstellungen.design; void einstellungen.modus; void einstellungen.schrift; void einstellungen.kontrast;
    farbenAnwenden();
  });

  // Auf Systemwechsel hell/dunkel reagieren (bei „Wie Gerät“)
  $effect(() => {
    const m = window.matchMedia('(prefers-color-scheme: dark)');
    const neu = () => farbenAnwenden();
    m.addEventListener('change', neu);
    return () => m.removeEventListener('change', neu);
  });

  // Tipp auf den schon aktiven Punkt der Leiste: Seite neu beginnen (z. B. Doku wieder bei „Was tut weh?“)
  let neuAufbau = $state(0);
  function wechseln(b: Bereich) {
    // Ein offener Report wird geschlossen – die Leiste ist auch dann der Weg zurück
    const warOffen = berichtZustand.offen;
    berichtSchliessen();
    if (b === bereich && !warOffen) neuAufbau++;
    bereich = b;
    window.scrollTo({ top: 0 });
  }

  // Android-App: Zurück-Taste schließt Fenster / geht einen Schritt zurück statt die App zu beenden
  zuruecktasteEinrichten({
    berichtSchliessen: () => { if (!berichtZustand.offen) return false; berichtSchliessen(); return true; },
    zurStartseite: () => { if (bereich === 'start') return false; wechseln('start'); return true; },
  });
  // Handy-App mit eingeschalteter PIN: nach über 1 Minute im Hintergrund wieder sperren
  hintergrundSperreEinrichten(() => sitzung.anmeldung && sitzung.stand === 'angemeldet', () => abmelden());
</script>

{#if sitzung.stand === 'laden'}
  <p class="leise laden">Einen Moment …</p>
{:else if sitzung.stand === 'lesefehler'}
  <!-- Handy-App: Datendatei auf dem Gerät nicht lesbar – nichts überschreiben, erneut versuchen lassen -->
  <div class="karte" role="alert" style="margin:40px 18px;max-width:420px">
    <p>Das Tagebuch auf diesem Handy lässt sich gerade nicht lesen. Deine Daten werden nicht überschrieben.</p>
    <button class="haupt" onclick={() => { sitzung.stand = 'laden'; pruefeSitzung(); }}>Erneut versuchen</button>
  </div>
{:else if sitzung.stand !== 'angemeldet'}
  <!-- Ohne gültige Anmeldung nur die Anmeldung (bzw. beim ersten Start: Konto anlegen); Handy-App: PIN-Feld -->
  {#if ALLEIN}<PinSperre />{:else}<Anmeldung />{/if}
{:else if !speicherStand.geladen}
  <p class="leise laden">Deine Daten werden geladen …</p>
{:else if !einstellungen.eingerichtet}
  <Ersteinrichtung />
{:else}
  <div class="rahmen">
    <!-- Feste Leiste oben (23.11.2026): Gegenstück zur Leiste unten – der Inhalt scrollt dazwischen -->
    <div class="kopfleiste" aria-hidden="true"></div>
    <Navigation aktiv={bereich} {wechseln} />
    <main class="inhalt">
      <!-- Hinweis, solange Einträge noch nicht beim Pi angekommen sind (z. B. ohne WLAN) -->
      {#if speicherStand.offen}
        <p class="leise" style="margin:12px 18px 0;font-size:0.9rem" role="status">
          {speicherStand.offen} {speicherStand.offen === 1 ? 'Eintrag wartet' : 'Einträge warten'} auf die Übertragung zum Heimserver{speicherStand.offline ? ' (gerade keine Verbindung)' : ''}.
        </p>
      {/if}
      {#key `${bereich}-${neuAufbau}`}
        <div in:fade={{ duration: 200 }}>
          {#if bereich === 'start'}
            <Hallo weiter={() => wechseln('doku')} zuWerten={() => wechseln('werte')} />
          {:else if bereich === 'doku'}
            <Dokumentation />
          {:else if bereich === 'werte'}
            <Werte />
          {:else if bereich === 'befunde'}
            <Befunde />
          {:else if bereich === 'tagebuch'}
            <Tagebuch />
          {:else if bereich === 'verlauf'}
            <Verlauf />
          {:else}
            <MeinBereich />
          {/if}
        </div>
      {/key}
    </main>
  </div>
{/if}
