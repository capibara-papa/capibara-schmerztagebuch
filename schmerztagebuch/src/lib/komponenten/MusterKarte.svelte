<!--
  MusterKarte.svelte – zeigt, wie stark der Schmerz an Tagen MIT einem Auslöser-Merkmal war,
  verglichen mit Tagen OHNE (Zahlen kommen fertig aus daten/muster.ts).
  Nur Anzeige: kein Urteil, keine Ursache. Ohne Zeilen wird nichts angezeigt.
-->
<script lang="ts">
  import type { MusterZeile } from '../daten/muster';

  let { zeilen }: { zeilen: MusterZeile[] } = $props();

  let musterHilfeOffen = $state(false);
  // Zahl mit deutschem Komma
  const komma = (x: number) => x.toFixed(1).replace('.', ',');
  const tage = (n: number) => `${n} Tag${n === 1 ? '' : 'en'}`;
</script>

{#if zeilen.length}
  <section class="karte muster" aria-label="Muster: Auslöser und Schmerz">
    <div class="titelzeile">
      <h3>Muster: Auslöser und Schmerz</h3>
      <button class="frage" aria-expanded={musterHilfeOffen} aria-label="Was zeigt diese Karte?"
              onclick={() => (musterHilfeOffen = !musterHilfeOffen)}>?</button>
    </div>
    {#if musterHilfeOffen}
      <p class="erklaerung">
        Für jedes Merkmal (z. B. „Schlecht geschlafen“) wird verglichen: Wie stark war der stärkste Schmerz an Tagen
        mit diesem Merkmal – und wie stark an Tagen ohne? Es erscheint erst, wenn es mindestens 5 Tage mit und
        5 Tage ohne gibt. Ganz oben steht der größte Unterschied.
      </p>
    {/if}
    <ul class="zeilen">
      {#each zeilen as z (z.merkmal)}
        <li>
          <strong>{z.merkmal}</strong>
          <span>mit: Ø <b>{komma(z.mitSchnitt)}</b> <small class="leise">({tage(z.mitTage)})</small></span>
          <span>ohne: Ø <b>{komma(z.ohneSchnitt)}</b> <small class="leise">({tage(z.ohneTage)})</small></span>
        </li>
      {/each}
    </ul>
    <p class="hinweis leise">Zusammenhang, kein Beweis. Tage ohne Schmerzeintrag zählen nicht mit.</p>
  </section>
{/if}

<style>
  .muster { display: grid; justify-items: center; gap: 8px; text-align: center; }
  .titelzeile { display: flex; align-items: center; justify-content: center; gap: 8px; }
  h3 { margin: 0; font-size: 1rem; }
  .frage {
    width: 28px; height: 28px; min-width: 28px; border-radius: 50%; padding: 0; cursor: pointer; font: inherit; font-weight: 700; font-size: 0.9rem;
    color: var(--blau); background: transparent; border: 1.5px solid var(--blau);
    position: relative; /* größere Trefferfläche als der sichtbare Kreis */
  }
  .frage::after { content: ''; position: absolute; inset: -8px; }
  .erklaerung { margin: 0; font-size: 0.88rem; line-height: 1.45; color: var(--text); background: color-mix(in srgb, var(--blau) 12%, transparent);
    padding: 8px 12px; border-radius: 12px; }
  .zeilen { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; width: 100%; }
  /* Je Merkmal eine Zeile; am Handy bricht sie mittig um */
  .zeilen li { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 14px; padding: 6px 10px; border-radius: 10px;
    background: color-mix(in srgb, var(--leise) 8%, transparent); }
  .hinweis { margin: 0; font-size: 0.82rem; }
</style>
