<!--
  FotoAufnahme.svelte – Foto aufnehmen oder auswählen, Ausschnitt wählen, speichern.
  Ablauf: 1. Kamera/Datei → 2. Rahmen verschieben und Größe wählen (oder ganzes Foto) → 3. Speichern.
  • Das ORIGINAL wird unverändert gespeichert; der Ausschnitt ist eine zusätzliche Datei.
  • Beide bekommen auf dem Pi einen Prüfwert (SHA-256) – Veränderungen wären erkennbar.
  • Gespeichert wird ein Eintrag der Art „foto“ mit Zeit, Stelle und freiwilliger Beschreibung.
-->
<script lang="ts">
  import { fade } from 'svelte/transition';
  import { fotoHochladen, ausschnittErzeugen } from '../daten/fotos';
  import { neu, jetztIso } from '../daten/speicher.svelte';

  interface Props { stelle?: string; beschwerde?: string; gespeichert?: () => void }
  let { stelle = '', beschwerde = '', gespeichert }: Props = $props();

  let eingabe: HTMLInputElement | undefined = $state();   // Kamera
  let galerie: HTMLInputElement | undefined = $state();   // vorhandenes Bild
  let datei: File | null = $state(null);
  let adresse = $state('');               // Vorschau-Adresse (blob:) des gewählten Bildes
  let bild: HTMLImageElement | null = $state(null);
  let flaeche: HTMLDivElement | null = $state(null);
  let mitAusschnitt = $state(true);
  // Rahmen in Bruchteilen des Bildes (0–1); Größe als Anteil der kürzeren Bildseite
  let rx = $state(0.25), ry = $state(0.25), groesse = $state(0.5);
  let seitenverhaeltnis = $state(1);       // Breite / Höhe des Bildes
  let beschreibung = $state('');
  let meldung = $state('');
  let laeuft = $state(false);

  // Rahmenmaße als Bruchteile (quadratisch in echten Pixeln)
  const rb = $derived(seitenverhaeltnis >= 1 ? groesse / seitenverhaeltnis : groesse);
  const rh = $derived(seitenverhaeltnis >= 1 ? groesse : groesse * seitenverhaeltnis);

  function gewaehlt(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) { meldung = 'Bitte ein JPEG-, PNG- oder WebP-Bild wählen.'; return; }
    if (adresse) URL.revokeObjectURL(adresse);
    datei = f; adresse = URL.createObjectURL(f); meldung = '';
    rx = 0.25; ry = 0.25; groesse = 0.5; mitAusschnitt = true;
  }
  function geladen() {
    if (!bild) return;
    seitenverhaeltnis = bild.naturalWidth / bild.naturalHeight;
    begrenzen();
  }
  /** Rahmen im Bild halten */
  function begrenzen() {
    rx = Math.min(Math.max(0, rx), 1 - rb);
    ry = Math.min(Math.max(0, ry), 1 - rh);
  }
  $effect(() => { void groesse; begrenzen(); });

  // Rahmen mit Finger oder Maus verschieben
  let start: { x: number; y: number; rx: number; ry: number } | null = null;
  function runter(e: PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    start = { x: e.clientX, y: e.clientY, rx, ry };
  }
  function bewegen(e: PointerEvent) {
    if (!start || !flaeche) return;
    const r = flaeche.getBoundingClientRect();
    rx = start.rx + (e.clientX - start.x) / r.width;
    ry = start.ry + (e.clientY - start.y) / r.height;
    begrenzen();
  }
  function hoch() { start = null; }
  // Mit Pfeiltasten verschieben (Bedienung ohne Maus)
  function taste(e: KeyboardEvent) {
    const s = 0.02;
    if (e.key === 'ArrowLeft') rx -= s; else if (e.key === 'ArrowRight') rx += s;
    else if (e.key === 'ArrowUp') ry -= s; else if (e.key === 'ArrowDown') ry += s; else return;
    e.preventDefault(); begrenzen();
  }

  async function speichern() {
    if (!datei || !bild) return;
    laeuft = true; meldung = 'Wird gespeichert …';
    try {
      const original = await fotoHochladen(datei);                 // 1. Original unverändert
      let ausschnitt: string | undefined;
      if (mitAusschnitt) {                                          // 2. Ausschnitt als eigene Datei
        const blob = await ausschnittErzeugen(bild, { x: rx, y: ry, b: rb, h: rh });
        ausschnitt = (await fotoHochladen(blob)).sha;
      }
      neu('foto', {                                                 // 3. Eintrag mit Zeit und Stelle
        original: original.sha, typ: original.typ, groesse: original.groesse,
        ...(ausschnitt ? { ausschnitt, rahmen: { x: +rx.toFixed(4), y: +ry.toFixed(4), b: +rb.toFixed(4), h: +rh.toFixed(4) } } : {}),
        ...(stelle ? { stelle } : {}), ...(beschwerde ? { beschwerde } : {}),
        ...(beschreibung.trim() ? { beschreibung: beschreibung.trim() } : {}),
        dateiname: datei.name.slice(0, 120),
      }, { ereignis: jetztIso() });
      meldung = '✓ Foto gespeichert (Original bleibt unverändert erhalten).';
      abbrechen(false);
      gespeichert?.();
    } catch (e) {
      meldung = (e as Error).message;
    }
    laeuft = false;
  }

  function abbrechen(meldungLoeschen = true) {
    if (adresse) URL.revokeObjectURL(adresse);
    datei = null; adresse = ''; beschreibung = '';
    if (meldungLoeschen) meldung = '';
    if (eingabe) eingabe.value = '';
    if (galerie) galerie.value = '';
  }
</script>

<div class="foto-aufnahme">
  <input bind:this={eingabe} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" class="versteckt"
         onchange={gewaehlt} aria-hidden="true" tabindex="-1" />
  <input bind:this={galerie} type="file" accept="image/jpeg,image/png,image/webp" class="versteckt"
         onchange={gewaehlt} aria-hidden="true" tabindex="-1" />
  {#if !datei}
    <div class="knoepfe">
      <button class="zweit" onclick={() => eingabe?.click()}>📷 Foto aufnehmen</button>
      <button class="zweit" onclick={() => galerie?.click()}>🖼 Aus der Galerie</button>
    </div>
  {:else}
    <div class="bearbeiten" in:fade>
      <p class="leise">{mitAusschnitt ? 'Rahmen auf die wichtige Stelle schieben, Größe unten einstellen.' : 'Das ganze Foto wird gespeichert.'}</p>
      <div class="flaeche" bind:this={flaeche}>
        <img bind:this={bild} src={adresse} alt="Gewähltes Foto" onload={geladen} draggable="false" />
        {#if mitAusschnitt}
          <div class="rahmen" role="slider" tabindex="0" aria-label="Ausschnitt verschieben (Pfeiltasten)"
               aria-valuenow={Math.round(rx * 100)} aria-valuemin={0} aria-valuemax={100}
               style="left:{rx * 100}%;top:{ry * 100}%;width:{rb * 100}%;height:{rh * 100}%"
               onpointerdown={runter} onpointermove={bewegen} onpointerup={hoch} onpointercancel={hoch} onkeydown={taste}></div>
        {/if}
      </div>
      {#if mitAusschnitt}
        <label class="feld">Größe des Ausschnitts
          <input type="range" min="0.15" max="1" step="0.01" bind:value={groesse} />
        </label>
      {/if}
      <div class="knoepfe">
        <button class="chip" class:aktiv={mitAusschnitt} onclick={() => (mitAusschnitt = true)}>Ausschnitt</button>
        <button class="chip" class:aktiv={!mitAusschnitt} onclick={() => (mitAusschnitt = false)}>Ganzes Foto</button>
      </div>
      <label class="feld">Beschreibung (freiwillig)
        <input type="text" bind:value={beschreibung} maxlength="300" placeholder="z. B. Schwellung nach dem Aufstehen" />
      </label>
      <div class="unten">
        <button class="zweit" onclick={() => abbrechen()} disabled={laeuft}>Abbrechen</button>
        <button class="haupt" onclick={speichern} disabled={laeuft}>{laeuft ? 'Speichert …' : 'Foto speichern'}</button>
      </div>
    </div>
  {/if}
  {#if meldung}<p class="meldung" role="status">{meldung}</p>{/if}
</div>

<style>
  .foto-aufnahme { display: grid; gap: 10px; }
  .versteckt { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
  .bearbeiten { display: grid; gap: 10px; }
  .flaeche { position: relative; width: 100%; max-width: 520px; justify-self: center; touch-action: none; user-select: none; }
  .flaeche img { display: block; width: 100%; height: auto; border-radius: 10px; }
  .rahmen {
    position: absolute; box-sizing: border-box; border: 3px solid #fff; border-radius: 8px; cursor: move;
    box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.45); outline: 1px solid rgba(0, 0, 0, 0.5);
  }
  .rahmen:focus-visible { outline: 3px solid var(--blau); }
  .flaeche { overflow: hidden; border-radius: 10px; }
  .feld { display: grid; gap: 4px; color: var(--leise); font-size: 0.9rem; }
  .feld input[type='text'] {
    min-height: 44px; border-radius: 12px; padding: 0 10px; font: inherit; color: var(--text);
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent);
  }
  .feld input[type='range'] { width: 100%; min-height: 36px; }
  .knoepfe { display: flex; justify-content: center; gap: 6px; }
  .chip { min-height: 44px; padding: 0 14px; border-radius: 999px; cursor: pointer; font: inherit; color: var(--text);
    border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); background: var(--karte); }
  .chip.aktiv { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); }
  .unten { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
  .meldung { margin: 0; font-weight: 500; }
</style>
