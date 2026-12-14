<!--
  Befunde.svelte – Bereich „Befunde“ (Wunsch 23.11.2026): Dokumente oder Medikamentenschachteln scannen,
  nach Kategorien ordnen, wiederfinden.
  • „📄 Dokument scannen“: eine oder mehrere Seiten fotografieren (oder aus der Galerie), Kategorie wählen,
    Datum, freiwillig Titel, „von wem“ und Notiz. Die Fotos werden UNVERÄNDERT gespeichert (Prüfwert-Name).
  • „💊 Medikamentenschachtel“: Packungscode scannen (vorhandener Scanner) → Name, PZN, Charge, Verfall;
    freiwillig ein Foto der Schachtel dazu.
  • Liste: Filter nach Kategorie, Suche. Antippen zeigt die Seiten groß.
  • Nichts wird gelöscht: „Ändern“ legt eine neue Fassung an (ersetzt), „irrtümlich“ blendet aus.
  Speicherort: Heimserver (Browser) bzw. nur im Handy (eigenständige App) – wie alle Einträge.
-->
<script lang="ts">
  import { fade } from 'svelte/transition';
  import HilfeKnopf from '../komponenten/HilfeKnopf.svelte';
  import LeerBild from '../komponenten/LeerBild.svelte';
  import MedScanner, { type ScanErgebnis } from '../komponenten/MedScanner.svelte';
  import { dokumente, neu, alsIrrtuemlichMarkieren, type Dokument } from '../daten/speicher.svelte';
  import { fotoHochladen, fotoUrl } from '../daten/fotos';
  import { KATEGORIEN, kategorie, eigeneKategorien, titelVorschlag } from '../daten/befunde';

  const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const datumText = (iso: string) => { const d = new Date(iso + 'T12:00:00'); return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('de-DE'); };

  // ---------- Liste ----------
  let filter = $state('alle');
  let suche = $state('');
  const genutzt = $derived([...new Set(dokumente.map((d) => d.kategorie))]
    .sort((a, b) => (KATEGORIEN.findIndex((k) => k.id === a) + 99 * +!KATEGORIEN.some((k) => k.id === a))
      - (KATEGORIEN.findIndex((k) => k.id === b) + 99 * +!KATEGORIEN.some((k) => k.id === b))));
  const sichtbar = $derived(dokumente.filter((d) => (filter === 'alle' || d.kategorie === filter)
    && (!suche.trim() || [d.titel, d.von, d.notiz, kategorie(d.kategorie).name, d.pzn].join(' ').toLowerCase().includes(suche.trim().toLowerCase()))));

  // ---------- Erfassen / Ändern ----------
  type Seite = { datei?: File; vorschau: string; sha?: string };
  let formular: null | { ersetzt?: string } = $state(null);
  let seiten: Seite[] = $state([]);
  let kat = $state('befund');
  let eigeneKat = $state('');
  let datum = $state(heute());
  let titel = $state('');
  let von = $state('');
  let notiz = $state('');
  let med: { pzn?: string; charge?: string; verfall?: string } = $state({});
  let meldung = $state('');
  let fehler = $state('');
  let laeuft = $state('');
  let kamera: HTMLInputElement | undefined = $state();
  let galerie: HTMLInputElement | undefined = $state();
  let scannerOffen = $state(false);

  function neuesFormular(k = 'befund') {
    seiten = []; kat = k; eigeneKat = ''; datum = heute(); titel = ''; von = ''; notiz = ''; med = {};
    fehler = ''; meldung = ''; formular = {};
    requestAnimationFrame(() => document.querySelector('.erfassen')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }
  function aendern(d: Dokument) {
    offen = null;
    seiten = d.seiten.map((sha) => ({ sha, vorschau: fotoUrl(sha) }));
    const fest = KATEGORIEN.some((k) => k.id === d.kategorie);
    kat = fest ? d.kategorie : 'eigen'; eigeneKat = fest ? '' : d.kategorie;
    datum = d.datum; titel = d.titel; von = d.von ?? ''; notiz = d.notiz ?? '';
    med = { pzn: d.pzn, charge: d.charge, verfall: d.verfall };
    fehler = ''; meldung = ''; formular = { ersetzt: d.id };
    requestAnimationFrame(() => document.querySelector('.erfassen')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }
  function abbrechen() { for (const s of seiten) if (s.datei) URL.revokeObjectURL(s.vorschau); seiten = []; formular = null; fehler = ''; }

  function dateienGewaehlt(e: Event) {
    const liste = [...((e.currentTarget as HTMLInputElement).files ?? [])];
    for (const f of liste) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) { fehler = 'Bitte Fotos (JPEG, PNG oder WebP) wählen.'; continue; }
      if (seiten.length >= 30) { fehler = 'Höchstens 30 Seiten je Dokument.'; break; }
      seiten.push({ datei: f, vorschau: URL.createObjectURL(f) });
    }
    (e.currentTarget as HTMLInputElement).value = '';
  }
  function seiteWeg(i: number) { const s = seiten[i]; if (s.datei) URL.revokeObjectURL(s.vorschau); seiten.splice(i, 1); }
  function seiteHoch(i: number) { if (i > 0) [seiten[i - 1], seiten[i]] = [seiten[i], seiten[i - 1]]; }

  const katWert = $derived(kat === 'eigen' ? eigeneKat.trim() : kat);

  async function speichern() {
    fehler = '';
    if (!katWert) { fehler = 'Bitte eine Kategorie wählen oder eine eigene eingeben.'; return; }
    if (!seiten.length && kat !== 'medikament') { fehler = 'Bitte mindestens eine Seite fotografieren.'; return; }
    try {
      const shas: string[] = [];
      for (const [i, s] of seiten.entries()) {
        laeuft = `Seite ${i + 1} von ${seiten.length} wird gespeichert …`;
        shas.push(s.sha ?? (await fotoHochladen(s.datei!)).sha);
      }
      const inhalt = { titel: titel.trim() || titelVorschlag(katWert, datum), kategorie: katWert, datum, seiten: shas,
        ...(von.trim() ? { von: von.trim() } : {}), ...(notiz.trim() ? { notiz: notiz.trim() } : {}),
        ...(med.pzn ? { pzn: med.pzn } : {}), ...(med.charge ? { charge: med.charge } : {}), ...(med.verfall ? { verfall: med.verfall } : {}) };
      neu('dokument', inhalt, { ereignis: datum + 'T12:00:00Z', ersetzt: formular?.ersetzt });
      meldung = `✓ „${inhalt.titel}“ gespeichert.`;
      abbrechen();
      filter = 'alle';
    } catch (e) { fehler = (e as Error).message; }
    laeuft = '';
  }

  // Medikamentenschachtel: Packungscode → Formular vorausgefüllt
  function scanGefunden(r: ScanErgebnis) {
    scannerOffen = false;
    neuesFormular('medikament');
    titel = r.name;
    med = { pzn: r.code.pzn, charge: r.code.charge, verfall: r.code.verfall };
  }

  // ---------- Ansicht eines Befunds ----------
  let offen: Dokument | null = $state(null);
  let irrtumFrage = $state(false);
  let grund = $state('');
  function irrtuemlich() {
    if (!offen) return;
    alsIrrtuemlichMarkieren(offen.id, grund.trim() || 'irrtümlich gespeichert');
    meldung = `„${offen.titel}“ ist ausgeblendet (nicht gelöscht).`;
    offen = null; irrtumFrage = false; grund = '';
  }
  function taste(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    if (offen) { offen = null; irrtumFrage = false; } else if (scannerOffen) scannerOffen = false;
  }
</script>

<svelte:window onkeydown={taste} />

<div class="seite befunde">
  <header class="kopf">
    <div class="hilfe-ecke-platz"><HilfeKnopf ecke /></div>
    <h1>Befunde</h1>
    <p class="leise">Arztbriefe, Laborwerte, Röntgenbilder oder Medikamente – scannen und geordnet aufheben.</p>
  </header>

  {#if !formular}
    <div class="knoepfe">
      <button class="haupt gross" onclick={() => neuesFormular()}><span aria-hidden="true">📄</span> Dokument scannen</button>
      <button class="haupt gross med" onclick={() => (scannerOffen = true)}><span aria-hidden="true">💊</span> Medikamentenschachtel</button>
    </div>
  {/if}
  {#if meldung}<p class="karte ok" role="status">{meldung}</p>{/if}

  <!-- Erfassen / Ändern -->
  {#if formular}
    <section class="karte erfassen" in:fade={{ duration: 150 }} aria-labelledby="erf-titel">
      <h2 id="erf-titel">{formular.ersetzt ? '✏️ Befund ändern' : kat === 'medikament' ? '💊 Medikament' : '📄 Dokument scannen'}</h2>

      {#if med.pzn}
        <p class="medcode">PZN {med.pzn}{#if med.charge}{' · '}Charge {med.charge}{/if}{#if med.verfall}{' · '}verwendbar bis {med.verfall}{/if}</p>
      {/if}

      <!-- Seiten -->
      <div class="seiten" aria-label="Seiten">
        {#each seiten as s, i (s.vorschau)}
          <figure class="seite-klein">
            <img src={s.vorschau} alt="Seite {i + 1}" />
            <div class="seite-knoepfe">
              {#if i > 0}<button class="mini" onclick={() => seiteHoch(i)} aria-label="Seite {i + 1} nach vorn">◀</button>{/if}
              <button class="mini weg" onclick={() => seiteWeg(i)} aria-label="Seite {i + 1} entfernen">✕</button>
            </div>
            <figcaption>Seite {i + 1}</figcaption>
          </figure>
        {/each}
      </div>
      <div class="knoepfe">
        <button class="zweit" onclick={() => kamera?.click()}>📷 {seiten.length ? 'Weitere Seite fotografieren' : kat === 'medikament' ? 'Foto der Schachtel (freiwillig)' : 'Seite fotografieren'}</button>
        <button class="zweit" onclick={() => galerie?.click()}>🖼 Aus Galerie</button>
      </div>
      <input bind:this={kamera} type="file" accept="image/*" capture="environment" onchange={dateienGewaehlt} hidden />
      <input bind:this={galerie} type="file" accept="image/jpeg,image/png,image/webp" multiple onchange={dateienGewaehlt} hidden />
      <small class="leise">Tipp: Dokument flach auf einen dunklen Untergrund legen, gutes Licht, von oben fotografieren.</small>

      <!-- Kategorie -->
      <fieldset class="kategorien">
        <legend>Kategorie</legend>
        <div class="chips" role="radiogroup" aria-label="Kategorie">
          {#each KATEGORIEN as k (k.id)}
            <button role="radio" aria-checked={kat === k.id} class:an={kat === k.id} onclick={() => (kat = k.id)}>{k.zeichen} {k.name}</button>
          {/each}
          {#each eigeneKategorien() as k (k)}
            <button role="radio" aria-checked={kat === 'eigen' && eigeneKat === k} class:an={kat === 'eigen' && eigeneKat === k}
                    onclick={() => { kat = 'eigen'; eigeneKat = k; }}>🏷️ {k}</button>
          {/each}
          <button role="radio" aria-checked={kat === 'eigen' && !eigeneKategorien().includes(eigeneKat)}
                  class:an={kat === 'eigen' && !eigeneKategorien().includes(eigeneKat)} onclick={() => { kat = 'eigen'; eigeneKat = ''; }}>＋ Eigene</button>
        </div>
        {#if kat === 'eigen' && !eigeneKategorien().includes(eigeneKat)}
          <label class="feld">Name der eigenen Kategorie
            <input bind:value={eigeneKat} maxlength="40" placeholder="z. B. Zahnarzt, Physiotherapie" /></label>
        {/if}
      </fieldset>

      <div class="felder">
        <label class="feld">Datum des Dokuments <input type="date" bind:value={datum} max={heute()} /></label>
        <label class="feld">Titel (freiwillig)
          <input bind:value={titel} maxlength="100" placeholder={titelVorschlag(katWert || 'sonstiges', datum)} /></label>
        <label class="feld">Von wem (freiwillig)
          <input bind:value={von} maxlength="100" placeholder="z. B. Dr. Muster, Radiologie Mitte" /></label>
        <label class="feld">Notiz (freiwillig)
          <textarea bind:value={notiz} rows="2" maxlength="1000" placeholder="z. B. Knie rechts, Kontrolle in 3 Monaten"></textarea></label>
      </div>

      {#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}
      {#if laeuft}<p class="leise" role="status">{laeuft}</p>{/if}
      <div class="knoepfe">
        <button class="zweit" onclick={abbrechen} disabled={!!laeuft}>Abbrechen</button>
        <button class="haupt" onclick={speichern} disabled={!!laeuft}>{formular.ersetzt ? 'Änderung speichern' : 'Speichern'}</button>
      </div>
    </section>
  {/if}

  <!-- Liste -->
  {#if dokumente.length}
    <div class="filter" role="group" aria-label="Nach Kategorie filtern">
      <button class="chip" class:an={filter === 'alle'} aria-pressed={filter === 'alle'} onclick={() => (filter = 'alle')}>Alle ({dokumente.length})</button>
      {#each genutzt as k (k)}
        {@const kk = kategorie(k)}
        <button class="chip" class:an={filter === k} aria-pressed={filter === k} onclick={() => (filter = k)}>
          {kk.zeichen} {kk.name} ({dokumente.filter((d) => d.kategorie === k).length})</button>
      {/each}
    </div>
    {#if dokumente.length > 5}
      <input class="suche" type="search" bind:value={suche} placeholder="🔍 Suchen (Titel, Arzt, Notiz …)" aria-label="Befunde durchsuchen" />
    {/if}
    <ul class="liste">
      {#each sichtbar as d (d.id)}
        {@const kk = kategorie(d.kategorie)}
        <li>
          <button class="eintrag" onclick={() => { offen = d; irrtumFrage = false; }}>
            {#if d.seiten.length}
              <img class="daumen" src={fotoUrl(d.seiten[0])} alt="" loading="lazy" />
            {:else}<span class="daumen zeichen" aria-hidden="true">{kk.zeichen}</span>{/if}
            <span class="text">
              <b>{d.titel}</b>
              <small>{kk.zeichen} {kk.name} · {datumText(d.datum)}{#if d.seiten.length > 1}{' · '}{d.seiten.length} Seiten{/if}</small>
              {#if d.von}<small class="leise">{d.von}</small>{/if}
            </span>
          </button>
        </li>
      {:else}
        <li class="leise">Nichts gefunden.</li>
      {/each}
    </ul>
  {:else if !formular}
    <!-- 14.12.2026 (U7): kleine Zeichnung über dem Hinweis, mittig -->
    <LeerBild titel="Leerer Ordner" />
    <p class="leise leer">Noch keine Befunde. Tippe oben auf „Dokument scannen“.</p>
  {/if}
</div>

{#if scannerOffen}<MedScanner gefunden={scanGefunden} schliessen={() => (scannerOffen = false)} />{/if}

<!-- Ansicht: Seiten groß -->
{#if offen}
  {@const kk = kategorie(offen.kategorie)}
  <div class="schleier ansicht" transition:fade={{ duration: 150 }} role="dialog" aria-modal="true" aria-labelledby="bf-titel">
    <div class="ansicht-innen">
      <header class="ansicht-kopf">
        <h2 id="bf-titel">{offen.titel}</h2>
        <button class="zu" onclick={() => (offen = null)} aria-label="Schließen">✕</button>
      </header>
      <p class="leise">{kk.zeichen} {kk.name} · {datumText(offen.datum)}{#if offen.von}{' · '}{offen.von}{/if}{#if offen.korrigiert}{' · '}geändert{/if}</p>
      {#if offen.pzn}<p class="medcode">PZN {offen.pzn}{#if offen.charge}{' · '}Charge {offen.charge}{/if}{#if offen.verfall}{' · '}verwendbar bis {offen.verfall}{/if}</p>{/if}
      {#if offen.notiz}<p class="notiz">{offen.notiz}</p>{/if}
      {#each offen.seiten as sha, i (sha + i)}
        <figure class="seite-gross">
          <img src={fotoUrl(sha)} alt="{offen.titel}, Seite {i + 1}" />
          {#if offen.seiten.length > 1}<figcaption class="leise">Seite {i + 1} von {offen.seiten.length}</figcaption>{/if}
        </figure>
      {/each}
      <div class="knoepfe">
        <button class="zweit" onclick={() => aendern(offen!)}>✏️ Ändern</button>
        <button class="zweit warn" onclick={() => (irrtumFrage = !irrtumFrage)}>Irrtümlich gespeichert</button>
        <button class="haupt" onclick={() => (offen = null)}>Schließen</button>
      </div>
      {#if irrtumFrage}
        <div class="irrtum">
          <p>Der Befund wird ausgeblendet. <strong>Gelöscht wird nichts</strong> – er bleibt nachvollziehbar gespeichert.</p>
          <label class="feld">Grund (freiwillig) <input bind:value={grund} maxlength="200" placeholder="z. B. doppelt, falsches Dokument" /></label>
          <button class="haupt warn-voll" onclick={irrtuemlich}>Ausblenden</button>
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  /* Hilfe-Knopf in der Kopfzeile wie auf „Werte“ */
  .kopf { position: relative; padding: 0 64px; }
  .hilfe-ecke-platz { position: absolute; top: 0; right: 0; }
  .kopf h1 { margin: 0; }
  .kopf p { margin: 4px 0 0; }
  .knoepfe { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
  .gross { flex: 1 1 200px; min-height: 64px; font-size: 1.1rem; }
  .med { background: color-mix(in srgb, var(--akzent) 70%, #fff); }
  .ok { text-align: center; font-weight: 500; margin: 0; }
  .erfassen { display: grid; gap: 12px; justify-items: center; scroll-margin-top: 12px; }
  .erfassen h2 { margin: 0; }
  .medcode { margin: 0; font-weight: 500; }
  .seiten { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
  .seite-klein { margin: 0; width: 96px; display: grid; gap: 4px; justify-items: center; position: relative; }
  .seite-klein img { width: 96px; height: 128px; object-fit: cover; border-radius: 8px; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.15); background: #fff; }
  .seite-klein figcaption { font-size: 0.8rem; color: var(--leise); }
  .seite-knoepfe { position: absolute; top: 4px; right: 4px; display: flex; gap: 4px; }
  .mini { width: 32px; height: 32px; border-radius: 50%; border: none; cursor: pointer; background: rgba(0, 0, 0, 0.55); color: #fff; font-size: 0.85rem; }
  .kategorien { border: none; padding: 0; margin: 0; display: grid; gap: 8px; justify-items: center; width: 100%; }
  .kategorien legend { font-weight: 600; margin-bottom: 6px; }
  .chips, .filter { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .chips button, .chip {
    min-height: 44px; padding: 0 12px; border-radius: 22px; cursor: pointer; font: inherit; font-size: 0.92rem; color: var(--text);
    background: var(--karte); border: 1.5px solid color-mix(in srgb, var(--leise) 35%, transparent);
  }
  .chips button.an, .chip.an { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); font-weight: 600; }
  .felder { display: grid; gap: 10px; width: min(100%, 460px); }
  .feld { display: grid; gap: 4px; color: var(--leise); font-size: 0.9rem; width: 100%; }
  .feld input, .feld textarea, .suche {
    min-height: 46px; border-radius: 12px; padding: 8px 12px; font: inherit; font-size: 1rem; color: var(--text); box-sizing: border-box; width: 100%;
    background: var(--hintergrund); border: 1.5px solid color-mix(in srgb, var(--leise) 40%, transparent);
  }
  .suche { width: min(100%, 460px); margin: 0 auto; display: block; background: var(--karte); }
  .fehler { color: #B3261E; font-weight: 500; margin: 0; }
  .liste { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; width: 100%; max-width: 640px; margin-inline: auto; }
  .eintrag {
    width: 100%; display: flex; align-items: center; gap: 12px; padding: 10px; border-radius: 14px; cursor: pointer; font: inherit; color: var(--text);
    background: var(--karte); border: 1px solid color-mix(in srgb, var(--leise) 18%, transparent); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  }
  .daumen { width: 54px; height: 70px; object-fit: cover; border-radius: 8px; flex: none; background: var(--hintergrund); }
  .daumen.zeichen { display: grid; place-items: center; font-size: 1.8rem; }
  .eintrag .text { display: grid; gap: 2px; flex: 1; min-width: 0; }
  .eintrag small { font-size: 0.85rem; }
  .leer { text-align: center; }
  /* Ansicht */
  .ansicht { position: fixed; inset: 0; z-index: 60; background: var(--hintergrund); overflow: auto; padding-top: env(safe-area-inset-top); }
  .ansicht-innen { max-width: 820px; margin: 0 auto; padding: 14px 14px 120px; display: grid; gap: 10px; justify-items: center; }
  .ansicht-kopf { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; position: relative; padding: 0 52px; box-sizing: border-box; }
  .ansicht-kopf h2 { margin: 0; }
  .zu { position: absolute; right: 0; min-width: 48px; min-height: 48px; border-radius: 50%; border: none; background: var(--karte); color: var(--text); font-size: 1.2rem; cursor: pointer; }
  .ansicht p { margin: 0; }
  .notiz { white-space: pre-wrap; }
  .seite-gross { margin: 0; width: 100%; display: grid; gap: 4px; justify-items: center; }
  .seite-gross img { width: 100%; height: auto; border-radius: 10px; background: #fff; box-shadow: 0 1px 6px rgba(0, 0, 0, 0.15); }
  .warn { color: #B3261E; border-color: color-mix(in srgb, #B3261E 45%, transparent); }
  .warn-voll { background: #B3261E; border-color: #B3261E; color: #fff; }
  .irrtum { display: grid; gap: 8px; justify-items: center; width: min(100%, 460px); padding: 12px; border-radius: 14px; border: 2px solid #B3261E; }
</style>
