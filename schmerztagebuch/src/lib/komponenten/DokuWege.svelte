<!--
  DokuWege.svelte – die zwei großen Startknöpfe der Dokumentation (Wunsch 22.11.2026):
    • „Alter Schmerz“ – bekannte Beschwerde weiterführen (gesperrt, wenn noch keine eingetragen ist)
    • „Neuer Schmerz“ – Stelle an der Figur wählen
  Seit 14.12.2026 eigener Baustein: beide Karten mit gleichem Akzentrand und eigenen Linien-Symbolen
  (Stil wie die Leiste in Navigation.svelte). Was beim Antippen passiert, entscheidet die Seite (alter/neu).
-->
<script lang="ts">
  import { fade } from 'svelte/transition';

  interface Props {
    bekanntText: string;   // Untertitel bei „Alter Schmerz“ (z. B. Anzahl bekannter Beschwerden)
    gesperrt: boolean;     // true = noch keine Beschwerde vorhanden
    alter: () => void;     // Weg „bekannter Schmerz“
    neu: () => void;       // Weg „neuer Schmerz“
  }
  let { bekanntText, gesperrt, alter, neu }: Props = $props();

  // Eigene Linien-Symbole (24 × 24): Verlaufskurve mit Pfeil und Plus im Kreis
  const PFAD_ALT = 'M4 20 H20 M4 20 V4 M7 16 L10.5 11.5 L13.5 14 L19 7.5 M15.5 7.5 H19 V11';
  const PFAD_NEU = 'M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 M12 8 V16 M8 12 H16';
</script>

{#snippet symbol(pfad: string)}
  <svg class="symbol" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path d={pfad} fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
{/snippet}

<div class="wege" in:fade={{ duration: 200 }}>
  <button class="weg" disabled={gesperrt} onclick={alter}>
    {@render symbol(PFAD_ALT)}<b>Alter Schmerz</b><small>{bekanntText}</small>
  </button>
  <button class="weg" onclick={neu}>
    {@render symbol(PFAD_NEU)}<b>Neuer Schmerz</b><small>Stelle an der Figur wählen</small>
  </button>
</div>

<style>
  .wege { display: grid; gap: 12px; width: 100%; max-width: 640px; margin: 0 auto; }
  /* Ab etwas breiteren Bildschirmen nebeneinander */
  @media (min-width: 600px) { .wege { grid-template-columns: 1fr 1fr; } }
  /* Beide Karten gleich: Akzentrand, kurzer Druck-Effekt nur über transform */
  .weg { display: grid; gap: 4px; justify-items: center; padding: 22px 14px; border-radius: 18px; cursor: pointer; font: inherit; color: var(--text);
    background: var(--karte); border: 2px solid color-mix(in srgb, var(--akzent) 70%, transparent); box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06);
    transition: transform 120ms ease; }
  .weg:active:not(:disabled) { transform: scale(0.98); }
  .weg:disabled { opacity: 0.5; cursor: default; }
  /* Symbol in kräftigem Akzentton, damit die dünne Linie gut sichtbar bleibt */
  .symbol { display: block; color: color-mix(in srgb, var(--akzent) 60%, var(--text)); }
  .weg b { font-size: 1.2rem; }
  .weg small { color: var(--leise); }
</style>
