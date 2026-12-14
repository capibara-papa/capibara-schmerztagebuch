<!--
  WirkungFrage.svelte – Rückfrage auf der Startseite (Paket D, 14.12.2026):
  60–240 min nach einer Einnahme ohne neuen Schmerzwert fragt eine Karte „Wie ist der Schmerz jetzt?“.
  Die Rechnung steckt in daten/wirkung.ts; hier nur Anzeige, Sprung in die Doku und Ausblenden.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { offeneWirkungsFrage } from '../daten/wirkung';
  import { medikamente, schmerzEintraege, beschwerden } from '../daten/speicher.svelte';
  import { uhrText } from '../daten/zeit';
  import { dokuStart } from '../entwurf.svelte';

  // weiter = derselbe Seitenwechsel zur Doku wie beim Knopf „Zur Doku“
  interface Props { weiter: () => void }
  let { weiter }: Props = $props();

  // Im Gerät gemerkt wird NUR die Einnahmezeit der ausgeblendeten Frage – keine Namen, keine Texte
  const SCHLUESSEL = 'stb-wirkung-weg';
  const leseWeg = () => { try { return localStorage.getItem(SCHLUESSEL); } catch { return null; } };

  let jetzt = $state(Date.now());
  let weg = $state(leseWeg());

  // Einmal pro Minute neu prüfen (Fenster 60–240 min wandert mit der Zeit); Intervall beim Verlassen löschen
  onMount(() => {
    const takt = setInterval(() => { jetzt = Date.now(); }, 60_000);
    return () => clearInterval(takt);
  });

  const frage = $derived.by(() => {
    const f = offeneWirkungsFrage(medikamente, schmerzEintraege, jetzt);
    return f && f.medZeit !== weg ? f : null;
  });

  // „Jetzt eintragen“: gibt es die Beschwerde noch → direkt in ihren Verlauf, sonst zur Doku-Startseite
  function eintragen() {
    const id = frage?.beschwerde;
    const vorhanden = !!id && beschwerden.some((b) => b.id === id);
    dokuStart.modus = vorhanden ? 'verlauf' : null;
    dokuStart.beschwerde = vorhanden ? id! : null;
    weiter();
  }

  // „✕“: ausblenden und die Einnahmezeit merken, damit sie auch nach dem Neuladen weg bleibt
  function ausblenden() {
    // Zeit vorher festhalten: nach „weg = …“ ist frage sofort null
    const zeit = frage?.medZeit;
    if (!zeit) return;
    weg = zeit;
    try { localStorage.setItem(SCHLUESSEL, zeit); } catch { /* ohne Speicher nur bis zum Neuladen */ }
  }
</script>

{#if frage}
  <section class="karte wirkung" aria-labelledby="wirkung-titel">
    <button class="schliessen" aria-label="Frage ausblenden" onclick={ausblenden}>✕</button>
    <h2 id="wirkung-titel">Wie ist der Schmerz jetzt?</h2>
    <p class="satz">Du hast um {uhrText(frage.medZeit)} {frage.name} eingetragen.</p>
    <button class="haupt jetzt" onclick={eintragen}>Jetzt eintragen</button>
  </section>
{/if}

<style>
  /* Einblenden: nur Deckkraft und Verschiebung (schont den Pi) */
  .wirkung { position: relative; width: 100%; box-sizing: border-box; display: grid; gap: 8px; justify-items: center;
    padding: 18px 18px 16px; animation: auftauchen 250ms ease-out both; }
  @keyframes auftauchen { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  h2 { margin: 0; font-size: 1.15rem; padding: 0 36px; }
  .satz { margin: 0; line-height: 1.45; }
  .jetzt { width: 100%; max-width: 320px; }
  .schliessen { position: absolute; top: 6px; right: 6px; width: 44px; height: 44px; border: none; background: transparent;
    color: var(--leise); font-size: 1.1rem; border-radius: 12px; cursor: pointer; }
  @media (prefers-reduced-motion: reduce) { .wirkung { animation: none; } }
</style>
