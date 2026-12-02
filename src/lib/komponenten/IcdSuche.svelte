<!--
  IcdSuche.svelte – ICD-10-GM-Code oder Begriff eintippen, passende Einträge erscheinen.
  • Der Katalog (BfArM, ICD-10-GM) liegt auf dem Pi und wird erst beim ersten Tippen geladen.
  • Es wird NICHTS ins Internet geschickt – gesucht wird nur in der lokalen Datei.
  • Die App bewertet die Codes nicht; sie übernimmt nur Code und amtliche Bezeichnung.
-->
<script lang="ts" module>
  import { BASIS } from '../basis'; // Android-App: Katalog vom Heimserver
  // Katalog nur einmal laden und für alle Suchfelder merken
  let katalog: Promise<{ version: string; kodes: [string, string][] }> | null = null;
  function laden() {
    katalog ??= fetch(BASIS + '/icd/icd10gm2026.json').then((r) => {
      if (!r.ok) throw new Error('ICD-Katalog nicht gefunden');
      return r.json();
    });
    return katalog;
  }
</script>

<script lang="ts">
  interface Props {
    code: string;                                  // gebunden: ICD-Code
    titel?: string;                                // gebunden: amtliche Bezeichnung
    gewaehlt?: (code: string, titel: string) => void;
  }
  let { code = $bindable(''), titel = $bindable(''), gewaehlt }: Props = $props();

  let treffer: [string, string][] = $state([]);
  let fehler = $state('');
  let version = $state('');
  let offen = $state(false);
  const id = 'icd-' + Math.random().toString(36).slice(2, 7);

  /** Normalisieren: Groß-/Kleinschreibung und Umlaute egal */
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  async function suchen() {
    titel = '';
    const q = code.trim();
    if (q.length < 2) { treffer = []; return; }
    try {
      const k = await laden();
      version = k.version;
      const n = norm(q), codeArtig = /^[a-z]\d/i.test(q);
      // Code-Anfang zuerst, dann Wortsuche im Titel; höchstens 8 Treffer
      const liste = codeArtig
        ? k.kodes.filter(([c]) => c.toLowerCase().startsWith(q.toLowerCase()))
        : k.kodes.filter(([, t]) => norm(t).includes(n));
      treffer = liste.slice(0, 8);
      offen = true;
      fehler = '';
    } catch {
      fehler = 'Der ICD-Katalog ist gerade nicht erreichbar. Du kannst den Code trotzdem von Hand eintragen.';
    }
  }

  function nehmen([c, t]: [string, string]) {
    code = c; titel = t; offen = false; treffer = [];
    gewaehlt?.(c, t);
  }
</script>

<div class="icd">
  <label for={id}>ICD-Code oder Begriff (freiwillig)</label>
  <input {id} bind:value={code} oninput={suchen} onfocus={() => (offen = treffer.length > 0)}
         placeholder="z. B. M54.5 oder Kreuzschmerz" autocomplete="off" autocapitalize="characters"
         role="combobox" aria-expanded={offen} aria-controls="{id}-liste" aria-autocomplete="list" />
  {#if titel}<p class="titel">{code} – {titel}</p>{/if}
  {#if fehler}<p class="fehler">{fehler}</p>{/if}
  {#if offen && treffer.length}
    <ul id="{id}-liste" role="listbox" class="liste">
      {#each treffer as t (t[0])}
        <li role="option" aria-selected="false">
          <button onclick={() => nehmen(t)}><strong>{t[0]}</strong> {t[1]}</button>
        </li>
      {/each}
    </ul>
  {/if}
  {#if version}<p class="quelle">Quelle: {version}, BfArM</p>{/if}
</div>

<style>
  .icd { display: grid; gap: 4px; position: relative; }
  label { font-size: 0.95rem; color: var(--leise); }
  input {
    min-height: 48px; border-radius: 12px; padding: 0 12px; font: inherit; color: var(--text); width: 100%; box-sizing: border-box;
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent);
  }
  .titel { margin: 2px 0 0; font-weight: 500; }
  .fehler { margin: 0; color: var(--leise); font-size: 0.85rem; }
  .quelle { margin: 0; color: var(--leise); font-size: 0.75rem; }
  .liste { list-style: none; margin: 0; padding: 4px; border-radius: 12px; background: var(--karte);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12); max-height: 320px; overflow: auto; }
  .liste button { width: 100%; text-align: left; min-height: 44px; padding: 8px 10px; border: none; border-radius: 10px;
    background: none; color: var(--text); cursor: pointer; font-size: 0.95rem; }
  .liste button:hover, .liste button:focus-visible { background: color-mix(in srgb, var(--akzent) 20%, transparent); }
</style>
