<!--
  Regler.svelte – Auswahl eines Wertes auf einer der beiden Skalen.
  Drei Eingabearten (einstellbar in „Mein Bereich“, gefragt bei der Ersteinrichtung):
    regler    – Schieberegler, direkt mit dem Finger verschiebbar
    scrollrad – waagerecht wischen, der mittlere Wert gilt
    knoepfe   – ein Knopf je Wert, ein Tippen genügt
  Regeln (verbindlich):
    • Keine Vorauswahl: Startwert ist null = „Noch nicht gewählt“ (grau).
    • Links gut (grün), rechts schlecht (rot).
    • Farbe ist nie die einzige Information: Zahl, Bezeichnung und Smiley stehen dabei.
-->
<script lang="ts">
  import Smiley from './Smiley.svelte';
  import Schnellwahl from './Schnellwahl.svelte';
  import { farbe, bezeichnung, stimmung, werteLinksNachRechts, type SkalenArt } from '../design/skalen';
  import { einstellungen, type Eingabeart } from '../einstellungen.svelte';

  interface Props {
    art: SkalenArt;
    frage: string;            // z. B. „Wie geht es dir geistig?“
    wert: number | null;      // gebunden mit bind:wert
    eingabeart?: Eingabeart;  // sonst aus den Einstellungen
    smileyGroesse?: number;
  }
  let { art, frage, wert = $bindable(null), eingabeart, smileyGroesse = 96 }: Props = $props();

  // Werte in Bildschirmreihenfolge (links → rechts)
  const werte = $derived(werteLinksNachRechts(art));
  // Für die Knöpfe: zwei Reihen (oben die guten, unten die schlechten Werte)
  const halbe = $derived(Math.ceil(werte.length / 2));
  const reihen = $derived([werte.slice(0, halbe), werte.slice(halbe)]);
  const modus = $derived(eingabeart ?? einstellungen.eingabeart);
  const aktuelleFarbe = $derived(farbe(art, wert, einstellungen.farbstaerke));

  // Eindeutige ID für Beschriftung (Barrierefreiheit)
  const id = 'regler-' + Math.random().toString(36).slice(2, 8);

  // ---------- Schieberegler ----------
  // Position 0 = ganz links. Ohne Wahl steht der Griff in der Mitte (aber grau).
  const position = $derived(wert === null ? Math.floor(werte.length / 2) : werte.indexOf(wert));
  // Anteil für die farbige Füllung links vom Griff
  const fuellung = $derived(wert === null ? 0 : (position / (werte.length - 1)) * 100);

  function vonPosition(p: number) {
    wert = werte[p];
  }

  // ---------- Scrollrad ----------
  // Wichtig: Ein Wert wird NUR übernommen, wenn der Benutzer selbst wischt oder tippt.
  // Das automatische Zentrieren beim Öffnen wählt nichts aus (keine Vorauswahl!).
  let rad: HTMLDivElement | undefined = $state();
  let radTimer: ReturnType<typeof setTimeout> | undefined;
  let radNutzer = false; // wird erst durch Finger, Maus, Mausrad oder Tastatur wahr

  /** Linker Scrollwert, bei dem Eintrag p genau in der Mitte steht */
  function mitteVon(p: number): number {
    const knopf = rad?.children[p] as HTMLElement | undefined;
    if (!rad || !knopf) return 0;
    return knopf.offsetLeft - (rad.clientWidth - knopf.offsetWidth) / 2;
  }

  /** Welcher Eintrag steht gerade der Mitte am nächsten? */
  function naechsterZurMitte(): number {
    if (!rad) return 0;
    const mitte = rad.scrollLeft + rad.clientWidth / 2;
    let best = 0, abstand = Infinity;
    Array.from(rad.children).forEach((k, p) => {
      const el = k as HTMLElement;
      const a = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mitte);
      if (a < abstand) { abstand = a; best = p; }
    });
    return best;
  }

  function radGescrollt() {
    if (!rad || !radNutzer) return;
    clearTimeout(radTimer);
    // Kurz warten, bis das Einrasten fertig ist
    radTimer = setTimeout(() => vonPosition(naechsterZurMitte()), 90);
  }

  function radTippen(p: number) {
    radNutzer = true;
    vonPosition(p);
    rad?.scrollTo({ left: mitteVon(p), behavior: 'smooth' });
  }

  // Beim ersten Anzeigen das Rad auf die Mitte (bzw. den gewählten Wert) stellen – ohne Auswahl
  $effect(() => {
    if (modus === 'scrollrad' && rad) {
      radNutzer = false;
      rad.scrollLeft = mitteVon(position);
    }
  });
</script>

{#if modus === 'reihe'}
  <!-- Antipp-Reihe: kompakt und mittig – Frage, kleiner Smiley, eine Reihe 1 … 10 (ein Tipp genügt) -->
  <div class="regler kompakt" style="--wertfarbe: {aktuelleFarbe}">
    <div class="kopfzeile">
      <Smiley stimmung={stimmung(art, wert)} farbe={aktuelleFarbe} groesse={34} />
      <p class="frage" id="{id}-frage">{frage}</p>
    </div>
    <Schnellwahl {art} bind:wert />
  </div>
{:else}
<div class="regler" style="--wertfarbe: {aktuelleFarbe}">
  <!-- Eine Zeile: Frage links, daneben Smiley, Zahl und Bezeichnung (aria-live: Screenreader sagt die Änderung an) -->
  <div class="anzeige">
    <p class="frage" id="{id}-frage">{frage}</p>
    <Smiley stimmung={stimmung(art, wert)} farbe={aktuelleFarbe} groesse={smileyGroesse} />
    <div>
      <p class="zahl">{wert ?? '–'}</p>
      <p class="bez" aria-live="polite">{bezeichnung(art, wert)}</p>
    </div>
  </div>

  {#if modus === 'regler'}
    <input
      type="range"
      min="0"
      max={werte.length - 1}
      step="1"
      value={position}
      class:leer={wert === null}
      style="--fuellung: {fuellung}%"
      aria-labelledby="{id}-frage"
      aria-valuetext={wert === null ? 'Noch nicht gewählt' : `${wert} – ${bezeichnung(art, wert)}`}
      oninput={(e) => vonPosition(+(e.currentTarget as HTMLInputElement).value)}
      onclick={(e) => vonPosition(+(e.currentTarget as HTMLInputElement).value)}
    />
    <div class="enden">
      <span>{werte[0]} · {bezeichnung(art, werte[0])}</span>
      <span>{werte[werte.length - 1]} · {bezeichnung(art, werte[werte.length - 1])}</span>
    </div>
  {:else if modus === 'scrollrad'}
    <div class="radrahmen">
      <div class="rad" bind:this={rad} onscroll={radGescrollt}
           onpointerdown={() => (radNutzer = true)} ontouchstart={() => (radNutzer = true)}
           onwheel={() => (radNutzer = true)} onkeydown={() => (radNutzer = true)}
           role="listbox" aria-labelledby="{id}-frage" tabindex="0">
        {#each werte as w, p}
          <button class="radwert" class:gewaehlt={w === wert} role="option" aria-selected={w === wert}
                  onclick={() => radTippen(p)}>
            {w}
          </button>
        {/each}
      </div>
      <div class="radmitte" aria-hidden="true"></div>
    </div>
    <p class="hinweis">Wischen oder antippen – der Wert in der Mitte gilt</p>
  {:else}
    <div class="knoepfe" role="radiogroup" aria-labelledby="{id}-frage" style:--spalten={halbe}>
      {#each reihen as reihe, i}
        {#if i > 0}<hr class="trenner" aria-hidden="true" />{/if}
        <div class="reihe">
          {#each reihe as w}
            <button class="knopf" class:gewaehlt={w === wert} role="radio" aria-checked={w === wert}
                    aria-label="{w} – {bezeichnung(art, w)}" onclick={() => (wert = w)}>
              <Smiley stimmung={stimmung(art, w)} farbe={farbe(art, w, einstellungen.farbstaerke)} groesse={34} />
              <span>{w}</span>
            </button>
          {/each}
        </div>
      {/each}
    </div>
  {/if}
</div>
{/if}

<style>
  .kompakt { align-items: center; gap: 6px; }
  .kopfzeile { display: flex; align-items: center; justify-content: center; gap: 8px; text-align: center; }
  .regler { display: flex; flex-direction: column; gap: 10px; }
  .frage { font-size: 1.05rem; font-weight: 500; margin: 0; }
  .anzeige { display: flex; justify-content: center; align-items: center; gap: 14px; }
  .anzeige .frage { flex: 0 1 auto; min-width: 0; } /* Frage links, Smiley direkt daneben; bricht bei Bedarf um */
  /* Zahl in derselben Farbe wie der Smiley (--wertfarbe; grau, solange nichts gewählt ist) */
  .zahl { font-size: 2.2rem; font-weight: 500; margin: 0; line-height: 1.1; color: var(--wertfarbe); }
  .bez { margin: 0; color: var(--leise); min-height: 1.4em; }

  /* ---- Schieberegler: großer Griff (32 px) für die Fingerbedienung ---- */
  input[type='range'] {
    -webkit-appearance: none; appearance: none; width: 100%; height: 48px;
    background: transparent; cursor: pointer; margin: 0;
  }
  input[type='range']::-webkit-slider-runnable-track {
    height: 10px; border-radius: 999px;
    background: linear-gradient(to right, var(--wertfarbe) var(--fuellung), color-mix(in srgb, var(--leise) 25%, transparent) var(--fuellung));
  }
  input[type='range']::-moz-range-track {
    height: 10px; border-radius: 999px; background: color-mix(in srgb, var(--leise) 25%, transparent);
  }
  input[type='range']::-moz-range-progress { height: 10px; border-radius: 999px; background: var(--wertfarbe); }
  input[type='range']::-webkit-slider-thumb {
    -webkit-appearance: none; width: 32px; height: 32px; border-radius: 50%; margin-top: -11px;
    background: var(--wertfarbe); border: 3px solid var(--karte);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25); transition: background 0.25s ease;
  }
  input[type='range']::-moz-range-thumb {
    width: 28px; height: 28px; border-radius: 50%; background: var(--wertfarbe);
    border: 3px solid var(--karte); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
  }
  /* Ohne Wahl: Griff gestrichelt umrandet, damit klar ist „noch nichts gewählt“ */
  input.leer::-webkit-slider-thumb { border: 3px dashed var(--leise); }
  input.leer::-moz-range-thumb { border: 3px dashed var(--leise); }
  input[type='range']:focus-visible { outline: 3px solid var(--blau); outline-offset: 4px; border-radius: 8px; }
  .enden { display: flex; justify-content: space-between; font-size: 0.85rem; color: var(--leise); }

  /* ---- Scrollrad ---- */
  .radrahmen { position: relative; }
  .rad {
    position: relative; /* Bezugspunkt für die Positionsberechnung der Zahlen */
    display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none;
    padding: 0 calc(50% - 32px); border-radius: 16px;
    background: color-mix(in srgb, var(--leise) 10%, transparent);
  }
  .rad::-webkit-scrollbar { display: none; }
  .radwert {
    flex: 0 0 64px; height: 64px; scroll-snap-align: center; border: none; background: none;
    font-size: 1.5rem; color: var(--leise); cursor: pointer;
  }
  .radwert.gewaehlt { color: var(--text); font-weight: 500; font-size: 1.9rem; }
  .radmitte {
    position: absolute; left: calc(50% - 32px); top: 4px; width: 64px; height: 56px;
    border: 2px solid var(--wertfarbe); border-radius: 14px; pointer-events: none;
  }
  .hinweis { margin: 0; font-size: 0.85rem; color: var(--leise); text-align: center; }

  /* ---- Knöpfe: mindestens 48 px hoch ---- */
  .knoepfe { display: flex; flex-direction: column; gap: 8px; }
  .reihe { display: grid; grid-template-columns: repeat(var(--spalten, 5), minmax(0, 1fr)); gap: 6px; }
  /* Dezenter Trennstrich zwischen oberer und unterer Reihe */
  .trenner { width: 100%; margin: 0; border: 0; border-top: 1px solid color-mix(in srgb, var(--leise) 30%, transparent); }
  .knopf {
    min-height: 64px; border-radius: 14px; border: 2px solid transparent; cursor: pointer;
    background: color-mix(in srgb, var(--leise) 10%, transparent); color: var(--text);
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 1rem;
  }
  .knopf.gewaehlt { border-color: var(--text); background: var(--karte); font-weight: 500; }
</style>
