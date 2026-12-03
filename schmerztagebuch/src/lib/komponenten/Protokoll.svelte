<!--
  Protokoll.svelte – „Was ist wann passiert?“ und Datenprüfung.
  • Änderungsprotokoll: die letzten 500 Aktionen (Anmeldung, neue Einträge, Korrekturen, Markierungen …).
  • Datenprüfung: der Pi rechnet die Prüfsumme jedes Eintrags nach und prüft die Datenbankdatei.
  Nur Anzeige – hier lässt sich nichts ändern.
-->
<script lang="ts">
  import { api } from '../api.svelte';
  import { datumText, uhrText } from '../daten/zeit';

  interface Zeile { nr: number; wann: string; wer: string; geraet: string; aktion: string; ziel: string; details: string }
  interface Pruefung { datei: string; eintraege: number; abweichend: string[]; ok: boolean }

  let offen = $state(false);
  let liste: Zeile[] = $state([]);
  let pruefung: Pruefung | null = $state(null);
  let fehlerText = $state('');
  let laeuft = $state(false);

  const ARTEN: Record<string, string> = {
    befinden: 'Befinden', schmerz: 'Schmerz', beschwerde: 'Beschwerde', anamnese: 'Persönliche Angaben',
    einstellungen: 'Einstellungen', markierung: 'Markierung', notiz: 'Tagebuch', foto: 'Foto',
    medikament: 'Medikament', ausloeser: 'Auslöser', arztfrage: 'Frage an den Arzt',
  };
  /** Aktion in verständliche Worte fassen, z. B. „eintrag:schmerz“ → „Neuer Eintrag: Schmerz“ */
  function aktionText(a: string): string {
    const [was, art] = a.split(':');
    const n = art ? ARTEN[art] ?? art : '';
    if (was === 'eintrag') return `Neuer Eintrag: ${n}`;
    if (was === 'korrektur') return `Korrektur: ${n}`;
    if (was === 'markiert') return 'Als irrtümlich markiert';
    return a.replace(/_/g, ' ');
  }

  async function umschalten() {
    offen = !offen;
    if (!offen) return;
    fehlerText = '';
    try { liste = await api<Zeile[]>('protokoll'); } catch (e) { fehlerText = (e as Error).message; }
  }

  async function pruefen() {
    laeuft = true; pruefung = null;
    try { pruefung = await api<Pruefung>('pruefung'); } catch (e) { fehlerText = (e as Error).message; }
    laeuft = false;
  }
</script>

<div class="karte block">
  <p class="info">Alles wird mit Datum festgehalten. Nichts wird gelöscht – Korrekturen sind neue Fassungen.</p>
  <div class="knoepfe">
    <button class="zweit" onclick={umschalten} aria-expanded={offen}>{offen ? 'Protokoll schließen' : 'Änderungsprotokoll ansehen'}</button>
    <button class="zweit" onclick={pruefen} disabled={laeuft}>{laeuft ? 'Prüfe …' : 'Daten prüfen'}</button>
  </div>
  {#if pruefung}
    <p class="ergebnis" class:gut={pruefung.ok} role="status">
      {#if pruefung.ok}✓ Alle {pruefung.eintraege} Einträge sind vollständig und unverändert.
      {:else}⚠ Auffälligkeit gefunden: Datei „{pruefung.datei}“, {pruefung.abweichend.length} Einträge weichen ab. Bitte die Sicherung verwenden.{/if}
    </p>
  {/if}
  {#if fehlerText}<p class="ergebnis" role="alert">{fehlerText}</p>{/if}
  {#if offen}
    <ol class="liste">
      {#each liste as z (z.nr)}
        <li><span class="wann">{datumText(z.wann)}, {uhrText(z.wann)}</span>
          <span>{aktionText(z.aktion)}{z.wer ? ` · ${z.wer}` : ''}{z.geraet ? ` · ${z.geraet}` : ''}</span></li>
      {:else}
        <li class="leise">Noch keine Einträge im Protokoll.</li>
      {/each}
    </ol>
  {/if}
</div>

<style>
  .block { display: grid; gap: 10px; }
  .info { margin: 0; }
  .knoepfe { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
  .ergebnis { margin: 0; font-weight: 500; }
  .ergebnis.gut { color: var(--akzent); }
  .liste { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; max-height: 420px; overflow: auto; font-size: 0.9rem; }
  .liste li { display: grid; grid-template-columns: 9.5em 1fr; gap: 8px; padding: 6px 0;
    border-bottom: 1px solid color-mix(in srgb, var(--leise) 20%, transparent); }
  .wann { color: var(--leise); }
</style>
