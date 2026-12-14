<!--
  Koerpergrafik.svelte – Körperstellen durch Antippen auswählen, in bis zu fünf Ebenen
  (ab Ebene 3 orthopädisch: Knochen, Gelenke, Sehnen – siehe orthopaedie.ts).
  Oben ein Direktwahl-Feld: „schulter re“ springt sofort in die rechte Schulter (suche.ts).
  Die ersten drei Ebenen:
    Ebene 1: ganze Figur (vorn / hinten)
    Ebene 2: anatomische Region (z. B. Knie vorn und hinten)
    Ebene 3: Detail (z. B. Kniescheibe, einzelne Wirbel, Fingerglieder)
  • Einfach tippen = Stelle an-/abwählen (mehrere möglich, über alle Ebenen hinweg).
  • Doppelt tippen oder „genauer ›“ = eine Ebene tiefer; „Zurück“ = eine Ebene höher.
  • Brotkrumen-Zeile zeigt, wo man ist (z. B. „Körper › Rechtes Knie › Kniescheibe“).
  • Der angetippte Bereich wird groß angezeigt und auf Wunsch vorgelesen (Sprachausgabe des Geräts).
  • Mit `start` beginnt die Grafik direkt in einer Region (Präzisieren in der Dokumentation).
-->
<script lang="ts" module>
  /** Eine geöffnete Ebene: welche Ansicht, gespiegelt?, Namensvorsatz */
  export interface Ebene { id: string; spiegeln: boolean; vorsatz: string; fokus?: string[] }
</script>

<script lang="ts">
  import { FOKUS } from '../design/orthopaedie';
  import Figur from './Figur.svelte';
  import Ansicht from './Ansicht.svelte';
  import { ANSICHTEN } from '../design/anatomie';
  import { ansichtZu, type Zone } from '../design/koerper';
  import { suchen, type Treffer } from '../design/suche';
  import { darfTiefer, istFeinwahl } from '../design/ebenen';
  import { einstellungen } from '../einstellungen.svelte';
  // untrack: Start-Ebene bewusst nur einmal übernehmen
  import { untrack } from 'svelte';

  interface Props {
    auswahl: string[];        // gebunden mit bind:auswahl
    start?: Ebene | null;     // direkt in dieser Region beginnen
  }
  let { auswahl = $bindable([]), start = null }: Props = $props();

  let seite: 'vorn' | 'hinten' = $state('vorn');
  // Stapel der geöffneten Ebenen (leer = ganze Figur); Start einmalig übernehmen
  const anfang = untrack(() => start);
  let stapel: Ebene[] = $state(anfang ? [anfang] : []);
  let zuletzt = $state('');
  let schwebt: string | null = $state(null); // Bereich unter der Maus (nur benennen, nichts auswählen)

  const oben = $derived(stapel.at(-1) ?? null);

  /** Name groß anzeigen und ggf. vorlesen */
  function ansagen(text: string) {
    zuletzt = text;
    if (einstellungen.vorlesen && 'speechSynthesis' in window) {
      speechSynthesis.cancel();
      const a = new SpeechSynthesisUtterance(text);
      a.lang = 'de-DE';
      speechSynthesis.speak(a);
    }
  }

  function tippen(name: string) {
    const war = auswahl.includes(name);
    auswahl = war ? auswahl.filter((x) => x !== name) : [...auswahl, name];
    ansagen(war ? `${name} abgewählt` : name);
  }

  /** Ebene 1 → 2 */
  function regionOeffnen(q: Zone) {
    const e = ansichtZu(q);
    if (!e) return;
    stapel = [e];
    ansagen(`${e.vorsatz} – ${ANSICHTEN[e.id].titel}`);
  }

  /** Darf diese Stelle eine Ebene tiefer öffnen? (höchstens 4 Ebenen, kein Kreis – design/ebenen.ts) */
  const kannTiefer = (z: { tiefer?: string }) => darfTiefer(stapel.map((e) => e.id), z.tiefer);

  /** Ebene 2 → 3 → 4 (nicht tiefer) */
  function tiefer(z: { tiefer?: string; name?: string }, name: string) {
    if (!z.tiefer || !oben || !kannTiefer(z)) return;
    const fokus = FOKUS[`${z.tiefer}|${z.name}`];
    stapel = [...stapel, { id: z.tiefer, spiegeln: oben.spiegeln, vorsatz: name, ...(fokus ? { fokus } : {}) }];
    ansagen(name);
  }

  // ---------- Direktwahl: Stelle eintippen und sofort dorthin springen ----------
  let frage = $state('');
  const treffer = $derived(suchen(frage));

  /** Zum Treffer springen: die passenden Ebenen öffnen */
  function springen(t: Treffer) {
    // Feinwahl-Ansichten (Sehne, Band, Wirbel) sind keine Ebene – dort erscheinen die Stellen als Knöpfe
    stapel = t.stapel.filter((e) => !istFeinwahl(e.id));
    frage = '';
    ansagen(t.name ?? t.text.split(' › ').at(-1)!);
  }

  function zurueck() {
    // In der Dokumentation nicht über die Start-Region hinaus zurück
    stapel = stapel.slice(0, Math.max(anfang ? 1 : 0, stapel.length - 1));
    zuletzt = '';
  }

  /** Brotkrumen: „Körper › Rechtes Knie › Kniescheibe“ */
  const krumen = $derived(['Körper', ...stapel.map((e, i) => (i === 0 ? e.vorsatz : e.vorsatz.split(/: | – /).at(-1)!))]);
</script>

<div class="kg">
  {#if !anfang}
    <!-- Direktwahl-Feld: z. B. „schulter re“ eintippen und einen Treffer antippen -->
    <div class="suche">
      <label for="kg-suche">Direkt zu einer Stelle</label>
      <input id="kg-suche" type="search" autocomplete="off" placeholder="z. B. Schulter re, Knie li, Bizepssehne"
             bind:value={frage} onkeydown={(ev) => ev.key === 'Enter' && treffer[0] && springen(treffer[0])} />
      {#if treffer.length}
        <ul>
          {#each treffer as t (t.text)}
            <li><button onclick={() => springen(t)}>{t.text}</button></li>
          {/each}
        </ul>
      {:else if frage.trim().length >= 2}
        <p class="nichts">Nichts gefunden – versuche ein anderes Wort oder tippe auf die Figur.</p>
      {/if}
    </div>
  {/if}
  <div class="kopfzeile">
    {#if stapel.length > (anfang ? 1 : 0)}
      <button class="zurueck" onclick={zurueck}>← Zurück</button>
    {:else if !anfang}
      <div class="umschalter" role="tablist" aria-label="Ansicht">
        <button role="tab" aria-selected={seite === 'vorn'} class:aktiv={seite === 'vorn'} onclick={() => (seite = 'vorn')}>Vorn</button>
        <button role="tab" aria-selected={seite === 'hinten'} class:aktiv={seite === 'hinten'} onclick={() => (seite = 'hinten')}>Hinten</button>
      </div>
    {/if}
    {#if stapel.length}<p class="krumen" aria-label="Du bist hier">{krumen.join(' › ')}</p>{/if}
  </div>

  <!-- Großer Name des zuletzt angetippten Bereichs (Screenreader sagt ihn ebenfalls an) -->
  <p class="name" aria-live="polite">{schwebt || zuletzt || (oben ? ANSICHTEN[oben.id].titel : 'Tippe auf die Stelle, die weh tut')}</p>

  {#if oben}
    {#key oben.id + oben.vorsatz}
      <Ansicht id={oben.id} spiegeln={oben.spiegeln} vorsatz={oben.vorsatz} fokus={oben.fokus} gewaehlt={auswahl} {tippen} {tiefer} {kannTiefer}
               schweben={(n) => (schwebt = n && n.split(/: | – /).at(-1)!)} />
    {/key}
    <p class="tipp">Antippen: auswählen · Doppelt tippen oder „genauer ›“: noch genauer</p>
  {:else}
    <Figur {seite} gewaehlt={auswahl} {tippen} doppel={regionOeffnen} schweben={(n) => (schwebt = n)}
           beschreibung={seite === 'vorn' ? 'Vorderansicht' : 'Rückansicht'} />
    <p class="tipp">Einmal tippen: auswählen · Doppelt tippen: genauer ansehen</p>
    <p class="tipp klein">{seite === 'vorn' ? 'Vorn: rechte Körperseite links im Bild' : 'Hinten: linke Körperseite links im Bild'}</p>
  {/if}
</div>

<style>
  .kg { display: flex; flex-direction: column; gap: 8px; }
  /* Direktwahl-Feld */
  .suche { display: grid; gap: 6px; }
  .suche label { font-weight: 500; text-align: center; }
  .suche input { min-height: 48px; padding: 0 14px; border-radius: 12px; font: inherit; color: var(--text);
    background: color-mix(in srgb, var(--blau) 10%, white); border: 1.5px solid var(--blau); }
  .suche ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  .suche li button { width: 100%; min-height: 44px; padding: 6px 12px; text-align: left; border-radius: 10px; cursor: pointer;
    font: inherit; color: var(--text); background: transparent; border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); }
  .suche li button:hover { border-color: var(--blau); background: color-mix(in srgb, var(--blau) 12%, transparent); }
  .nichts { margin: 0; color: var(--leise); font-size: 0.9rem; }
  .kopfzeile { min-height: 44px; display: flex; justify-content: center; align-items: center; gap: 12px; flex-wrap: wrap; }
  .umschalter { display: flex; gap: 6px; justify-content: center; }
  .umschalter button, .zurueck {
    min-height: 44px; padding: 0 16px; border-radius: 999px; cursor: pointer; font-size: 0.95rem; color: var(--text);
    border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); background: transparent;
  }
  .umschalter button.aktiv { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); }
  .zurueck { color: var(--blau); border-color: var(--blau); }
  .krumen { margin: 0; color: var(--leise); font-size: 0.9rem; }
  .name { font-size: 1.3rem; font-weight: 500; margin: 0; min-height: 1.6em; text-align: center; }
  .tipp { margin: 0; text-align: center; color: var(--leise); font-size: 0.9rem; }
  .klein { font-size: 0.8rem; }
  /* Getippte Stelle pulsiert kurz (Figur und Detailansichten): nur transform, um die eigene Mitte der Stelle.
     Bei „weniger Bewegung“ schaltet app.css die Animation global ab. */
  .kg :global(svg .z.an) { transform-box: fill-box; transform-origin: center; animation: kg-stellen-puls 180ms ease-out; }
  @keyframes kg-stellen-puls { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.06); } }
</style>
