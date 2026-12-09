<!--
  BekannteWahl.svelte – Doku, Weg „Alter Schmerz“: Liste der bekannten Beschwerden zum Antippen (mehrere möglich),
  darunter „Länger als 5 Tage ohne Eintrag“ (ruhend) und „Nicht mehr verfolgt“ (✕, wieder zurückholbar).
  Die Listen und das Weiter/Zurück kommen aus Dokumentation.svelte. Kein Hüll-Element: header und
  .schritt bleiben direkte Kinder von .seite (app.css: „.seite > header“).
  Aus Dokumentation.svelte ausgelagert (09.12.2026), Aussehen und Verhalten unverändert.
-->
<script lang="ts">
  import { fade } from 'svelte/transition';
  import { RUHE_TAGE } from '../daten/ruhend';
  import { datumZeitKurz } from '../daten/zeit';
  import type { Beschwerde, SchmerzEintrag } from '../daten/beispiel';
  import Stellenbild from './Stellenbild.svelte';

  interface Props {
    /** Beschwerden mit Eintrag in den letzten Tagen (zuletzt benutzte zuerst) */
    sichtbare: Beschwerde[];
    /** länger ohne Eintrag („ruhend“) */
    ruhende: Beschwerde[];
    /** mit ✕ „nicht mehr verfolgt“ */
    versteckte: Beschwerde[];
    /** angetippte Beschwerden (Kennungen) – wird hier umgeschaltet */
    gewaehlteB: string[];
    /** Hinweis der Doku (z. B. „Bitte tippe mindestens eine Beschwerde an.“) */
    meldung: string;
    letzterVon: (id: string) => SchmerzEintrag | undefined;
    /** ✕ (an = true) bzw. ↩ zurückholen (an = false) */
    ausblenden: (id: string, an: boolean) => void;
    zurueck: () => void;
    weiter: () => void;
  }
  let { sichtbare, ruhende, versteckte, gewaehlteB = $bindable(), meldung, letzterVon, ausblenden, zurueck, weiter }: Props = $props();

  let ruhendOffen = $state(false);
  let verstecktOffen = $state(false);
</script>

<header><h1>Bekannter Schmerz</h1><p class="leise">Tippe an, was du neu bewerten möchtest – mehrere sind möglich.</p></header>
<div class="schritt" in:fade={{ duration: 200 }}>
  <ul class="vorige bekannt">
    {#each sichtbare as b (b.id)}
      {@const l = letzterVon(b.id)}
      <li class="mit-weg"><button class:an={gewaehlteB.includes(b.id)} aria-pressed={gewaehlteB.includes(b.id)}
            onclick={() => (gewaehlteB = gewaehlteB.includes(b.id) ? gewaehlteB.filter((x) => x !== b.id) : [...gewaehlteB, b.id])}>
        <Stellenbild stelle={b.stelle} klein />
        <span><b>{b.bezeichnung}</b>{#if b.bezeichnung !== b.stelle}<small> · {b.stelle}</small>{/if}<br />
          <small>{l ? `zuletzt ${l.staerke}/10${l.arten?.length ? ' · ' + l.arten.join(', ') : ''} · ${datumZeitKurz(l.ereignis)}` : 'noch kein Wert'}</small></span>
      </button>
      <button class="schmerz-weg" aria-label="{b.bezeichnung} nicht mehr verfolgen" title="Nicht mehr verfolgen" onclick={() => ausblenden(b.id, true)}>✕</button></li>
    {/each}
  </ul>
  {#if !sichtbare.length && ruhende.length}
    <p class="leise">In den letzten {RUHE_TAGE} Tagen hast du keinen Schmerz eingetragen.</p>
  {/if}
  {#if ruhende.length}
    <!-- Ruhende Beschwerden: weiter antippbar – ein neuer Wert holt sie in die Liste zurück -->
    <button class="mini-link" aria-expanded={ruhendOffen || !sichtbare.length} onclick={() => (ruhendOffen = !ruhendOffen)}>
      {ruhendOffen || !sichtbare.length ? '▴' : '▾'} Länger als {RUHE_TAGE} Tage ohne Eintrag ({ruhende.length})
    </button>
    {#if ruhendOffen || !sichtbare.length}
      <ul class="vorige bekannt ruhend">
        {#each ruhende as b (b.id)}
          {@const l = letzterVon(b.id)}
          <li class="mit-weg"><button class:an={gewaehlteB.includes(b.id)} aria-pressed={gewaehlteB.includes(b.id)}
                onclick={() => (gewaehlteB = gewaehlteB.includes(b.id) ? gewaehlteB.filter((x) => x !== b.id) : [...gewaehlteB, b.id])}>
            <Stellenbild stelle={b.stelle} klein />
            <span><b>{b.bezeichnung}</b>{#if b.bezeichnung !== b.stelle}<small> · {b.stelle}</small>{/if}<br />
              <small>{l ? `zuletzt ${l.staerke}/10 · ${datumZeitKurz(l.ereignis)}` : 'noch kein Wert'}</small></span>
          </button>
          <button class="schmerz-weg" aria-label="{b.bezeichnung} nicht mehr verfolgen" title="Nicht mehr verfolgen" onclick={() => ausblenden(b.id, true)}>✕</button></li>
        {/each}
      </ul>
    {/if}
  {/if}
  {#if versteckte.length}
    <button class="mini-link" aria-expanded={verstecktOffen} onclick={() => (verstecktOffen = !verstecktOffen)}>
      {verstecktOffen ? '▴' : '▾'} Nicht mehr verfolgt ({versteckte.length})
    </button>
    {#if verstecktOffen}
      <div class="versteckt">
        {#each versteckte as b (b.id)}<button class="chip" onclick={() => ausblenden(b.id, false)}>↩ {b.bezeichnung}</button>{/each}
      </div>
    {/if}
  {/if}
  {#if meldung}<p class="meldung" role="status">{meldung}</p>{/if}
  <div class="unten">
    <button class="zweit" onclick={zurueck}>← Zurück</button>
    <button class="haupt" onclick={weiter}>Weiter{gewaehlteB.length ? ` (${gewaehlteB.length})` : ''} →</button>
  </div>
</div>

<style>
  /* Wie in Dokumentation.svelte (Svelte-Stile gelten nur je Baustein) */
  .schritt { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); min-width: 0; }
  .unten { flex-wrap: wrap; }
  .unten { display: flex; gap: 10px; justify-content: center; }
  .meldung { margin: 0; font-weight: 600; }
  .mit-weg { position: relative; }
  .mit-weg > button:first-child { padding-right: 42px; }
  /* „.vorige button“ gilt sonst auch fürs ✕ (breit, mit Rahmen) – hier ausdrücklich klein und ohne Rahmen */
  .vorige li .schmerz-weg { position: absolute; top: 4px; right: 4px; width: 36px; height: 36px; min-height: 0; padding: 0; display: grid; place-items: center;
    border: none; background: none; box-shadow: none; cursor: pointer; color: var(--leise); border-radius: 50%; font: inherit; }
  .vorige li .schmerz-weg:hover, .vorige li .schmerz-weg:focus-visible { color: #c0392b; background: color-mix(in srgb, var(--leise) 12%, transparent); }
  .mini-link { margin: 8px auto 0; min-height: 40px; padding: 0 14px; border-radius: 999px; cursor: pointer; font: inherit; font-size: 0.9rem;
    color: var(--text); background: transparent; border: 1.5px solid color-mix(in srgb, var(--leise) 40%, transparent); }
  .versteckt { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-top: 8px; }
  .chip { min-height: 40px; padding: 0 14px; border-radius: 999px; cursor: pointer; font: inherit; color: var(--text);
    background: var(--hintergrund); border: 1.5px solid color-mix(in srgb, var(--leise) 30%, transparent); }
  .bekannt { max-width: 640px; width: 100%; margin: 0 auto; }
  /* Liste „Bekannter Schmerz“ */
  .vorige { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .vorige button { width: 100%; display: flex; align-items: center; justify-content: center; gap: 10px; text-align: left; min-height: 56px; padding: 6px 10px;
    border-radius: 12px; cursor: pointer; font: inherit; color: var(--text); background: transparent; border: 1.5px solid color-mix(in srgb, var(--leise) 40%, transparent); }
  .vorige button.an { background: color-mix(in srgb, var(--blau) 22%, white); border-color: var(--blau); }
  .vorige small { color: var(--leise); }
  .vorige.bekannt { margin-inline: auto; }
  .vorige.ruhend li > button:first-child { opacity: 0.8; }
</style>
