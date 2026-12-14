<!-- Kleine Linienzeichnung für leere Listen (14.12.2026, U7): Ordner mit Blatt, ohne Füllung.
     Farbe kommt über currentColor aus var(--leise); blendet sanft ein (nur opacity). -->
<script lang="ts">
  // titel: Beschreibung für Bildschirmleser; ohne Titel gilt das Bild als reine Verzierung
  let { titel = '' }: { titel?: string } = $props();
</script>

<svg
  class="leerbild"
  width="96"
  height="96"
  viewBox="0 0 96 96"
  fill="none"
  stroke="currentColor"
  stroke-width="1.7"
  stroke-linecap="round"
  stroke-linejoin="round"
  role={titel ? 'img' : undefined}
  aria-label={titel || undefined}
  aria-hidden={titel ? undefined : 'true'}
>
  <!-- Blatt, das hinten aus dem Ordner schaut (mit Eselsohr und Zeilen) -->
  <path d="M40 36 V20 a3 3 0 0 1 3-3 H60 L70 27 V36" />
  <path d="M60 17 V27 H70" />
  <path d="M46 26 H55 M46 31 H64" />
  <!-- Ordner: Rückwand mit Reiter -->
  <path d="M14 34 a4 4 0 0 1 4-4 H33 l5 6 H78 a4 4 0 0 1 4 4 V74 a4 4 0 0 1-4 4 H18 a4 4 0 0 1-4-4 Z" />
  <!-- Ordner: Vorderklappe -->
  <path d="M14 74 L20 46 a4 4 0 0 1 4-3 H84 a3 3 0 0 1 3 3.6 L82 74 a4 4 0 0 1-4 4" />
</svg>

<style>
  /* Mittig als eigener Block, leise Farbe, sanftes Einblenden */
  .leerbild { display: block; margin: 0 auto; color: var(--leise); animation: leerbild-ein 300ms ease-out both; }
  @keyframes leerbild-ein { from { opacity: 0; } to { opacity: 1; } }
  /* Reduzierte Bewegung: greift zusätzlich zur globalen Regel in app.css */
  @media (prefers-reduced-motion: reduce) { .leerbild { animation: none; } }
</style>
