<!--
  QrBild.svelte – zeigt eine Adresse als QR-Code zum Abscannen mit dem Handy.
  Der Code wird im Gerät selbst erzeugt (lib/qr.ts), nichts geht ins Internet.
  Schwarz auf Weiß, auch im dunklen Design – sonst erkennen die Kameras den Code schlecht.
-->
<script lang="ts">
  import { qrFeld, qrPfad } from '../qr';

  interface Props {
    text: string;            // Inhalt, meist eine Adresse
    groesse?: number;        // Kantenlänge in Bildpunkten
    beschriftung?: string;   // Zeile unter dem Code
  }
  let { text, groesse = 168, beschriftung = '' }: Props = $props();

  // Bei zu langem Text lieber nichts zeigen als etwas Falsches
  const feld = $derived.by(() => {
    try { return qrFeld(text); } catch { return null; }
  });
  const rand = 4;   // heller Rand, von der Norm vorgeschrieben
</script>

{#if feld}
  <figure class="qr" style:width="{groesse}px">
    <svg viewBox="{-rand} {-rand} {feld.length + 2 * rand} {feld.length + 2 * rand}"
         width={groesse} height={groesse} role="img" aria-label={beschriftung || `QR-Code für ${text}`}>
      <rect x={-rand} y={-rand} width={feld.length + 2 * rand} height={feld.length + 2 * rand} fill="#ffffff" />
      <path d={qrPfad(feld)} fill="#000000" />
    </svg>
    {#if beschriftung}<figcaption>{beschriftung}</figcaption>{/if}
  </figure>
{/if}

<style>
  .qr { margin: 8px 0; display: grid; gap: 6px; justify-items: center; }
  .qr svg { display: block; border-radius: 6px; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18); }
  figcaption { font-size: 0.82rem; color: var(--leise); text-align: center; line-height: 1.3; }
  @media print { .qr { break-inside: avoid; } }
</style>
