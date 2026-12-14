<!--
  Tagebuch.svelte – Gedanken frei aufschreiben, aufgebaut wie ein richtiges Buch.

  Aufbau
  • Titelseite, dann je Tag eine Buchseite (älteste zuerst, wie in einem gebundenen Buch).
  • Am Rechner werden zwei Seiten als Doppelseite gezeigt, am Handy eine einzelne Seite.
  • Blättern: Knöpfe ‹ ›, Pfeiltasten links/rechts oder mit dem Finger wischen.
  • „Inhalt“ listet alle Tage nach Monat – von dort springt man auf die Seite.
  • „Schreiben“ öffnet eine leere Seite; Datum und Uhrzeit setzt die App selbst.

  Daten
  • Gespeichert als Eintrag der Art „notiz“ – nur auf dem eigenen Pi, wie alles andere.
  • Nichts wird gelöscht: „Bearbeiten“ legt eine neue Fassung an, die alte bleibt im Protokoll.
  • Das ganze Tagebuch liegt hinter der PIN-Sperre, falls eine PIN festgelegt ist.
-->
<script lang="ts">
  import { fade } from 'svelte/transition';
  import { alleEintraege, neu, jetztIso, vorNeubeginn, aktuellerNeubeginn, type Roh } from '../daten/speicher.svelte';
  import { datumText, uhrText } from '../daten/zeit';
  import { anamnese } from '../anamnese.svelte';
  import { sitzung } from '../api.svelte';
  import HilfeKnopf from '../komponenten/HilfeKnopf.svelte';
  import PinSperre from '../komponenten/PinSperre.svelte';

  // ---------- Daten ----------

  // Aktuelle Fassungen der Tagebucheinträge, älteste zuerst (Leserichtung im Buch)
  const neubeginnSeit = $derived(aktuellerNeubeginn()?.eingabe); // „Neu anfangen“ blendet ältere Einträge aus
  const ersetzte = $derived(new Set(alleEintraege.filter((e) => e.ersetzt).map((e) => e.ersetzt!)));
  const eintraege = $derived(alleEintraege
    .filter((e) => e.art === 'notiz' && !ersetzte.has(e.id) && !vorNeubeginn(e, neubeginnSeit))
    .sort((a, b) => (a.ereignis ?? a.eingabe).localeCompare(b.ereignis ?? b.eingabe)));

  const zeitVon = (e: Roh) => e.ereignis ?? e.eingabe;

  /** Eine Buchseite: entweder die Titelseite oder ein Tag mit seinen Einträgen */
  type Seite = { art: 'titel' } | { art: 'tag'; tag: string; iso: string; liste: Roh[] };

  const seiten = $derived.by<Seite[]>(() => {
    const s: Seite[] = [{ art: 'titel' }];
    for (const e of eintraege) {
      const tag = datumText(zeitVon(e));
      const letzte = s.at(-1);
      if (letzte?.art === 'tag' && letzte.tag === tag) letzte.liste.push(e);
      else s.push({ art: 'tag', tag, iso: zeitVon(e), liste: [e] });
    }
    return s;
  });

  const name = $derived(`${anamnese.vorname} ${anamnese.nachname}`.trim() || sitzung.vorname || '');

  // ---------- Blättern ----------

  let ansicht: 'buch' | 'schreiben' | 'inhalt' = $state('buch');
  let blatt = $state(0);          // Nummer der linken Seite (0-basiert)
  let breit = $state(false);      // Platz für eine Doppelseite?
  let richtung = $state(1);       // 1 = vorwärts, -1 = zurück (für die Einblendung)
  let zuletztGesetzt = $state(-1);

  // Bildschirmbreite beobachten: ab 900 px zwei Seiten nebeneinander
  $effect(() => {
    const m = window.matchMedia('(min-width: 900px)');
    const setzen = () => (breit = m.matches);
    setzen();
    m.addEventListener('change', setzen);
    return () => m.removeEventListener('change', setzen);
  });

  const proBlatt = $derived(breit ? 2 : 1);
  const letztesBlatt = $derived(Math.max(0, Math.floor((seiten.length - 1) / proBlatt) * proBlatt));

  // Beim Öffnen und nach einem neuen Eintrag auf die letzte Seite aufschlagen;
  // beim Wechsel zwischen einer und zwei Seiten die Seitenzahl im gültigen Bereich halten
  $effect(() => {
    if (seiten.length !== zuletztGesetzt) {
      zuletztGesetzt = seiten.length;
      blatt = letztesBlatt;
    } else if (blatt > letztesBlatt) {
      blatt = letztesBlatt;
    } else if (blatt % proBlatt !== 0) {
      blatt = Math.floor(blatt / proBlatt) * proBlatt;
    }
  });

  const sichtbar = $derived(seiten.slice(blatt, blatt + proBlatt));

  function blaettern(schritt: number) {
    const ziel = blatt + schritt * proBlatt;
    if (ziel < 0 || ziel > letztesBlatt) return;
    richtung = schritt;
    blatt = ziel;
  }

  function zuTag(i: number) {
    richtung = i >= blatt ? 1 : -1;
    blatt = Math.floor(i / proBlatt) * proBlatt;
    ansicht = 'buch';
  }

  function taste(ev: KeyboardEvent) {
    if (ansicht !== 'buch') return;
    if (ev.key === 'ArrowRight') blaettern(1);
    if (ev.key === 'ArrowLeft') blaettern(-1);
  }

  // Wischen mit dem Finger
  let startX = 0;
  function los(ev: PointerEvent) { startX = ev.clientX; }
  function auf(ev: PointerEvent) {
    const dx = ev.clientX - startX;
    if (Math.abs(dx) > 60) blaettern(dx < 0 ? 1 : -1);
  }

  // ---------- Inhaltsverzeichnis ----------

  const monate = $derived.by(() => {
    const g: { titel: string; tage: { i: number; tag: string; anzahl: number }[] }[] = [];
    for (const [i, s] of seiten.entries()) {
      if (s.art !== 'tag') continue;
      const titel = new Date(s.iso).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
      if (g.at(-1)?.titel !== titel) g.push({ titel, tage: [] });
      g.at(-1)!.tage.push({ i, tag: s.tag, anzahl: s.liste.length });
    }
    return g;
  });

  // ---------- Schreiben ----------

  let text = $state('');
  let meldung = $state('');

  // Uhr läuft mit, damit Datum und Uhrzeit auf der leeren Seite stimmen
  let jetzt = $state(new Date().toISOString());
  $effect(() => {
    const t = setInterval(() => (jetzt = new Date().toISOString()), 20_000);
    return () => clearInterval(t);
  });

  function speichern() {
    if (!text.trim()) { meldung = 'Schreib zuerst etwas auf.'; return; }
    neu('notiz', { text: text.trim() }, { ereignis: jetztIso() });
    text = '';
    meldung = '✓ Eingetragen.';
    setTimeout(() => { meldung = ''; ansicht = 'buch'; }, 1200);
  }

  // Bearbeiten: neue Fassung, ursprüngliche Zeit bleibt
  let bearbeitet: string | null = $state(null);
  let neuText = $state('');
  function bearbeiten(e: Roh) { bearbeitet = e.id; neuText = e.inhalt.text; }
  function uebernehmen(e: Roh) {
    if (!neuText.trim() || neuText.trim() === e.inhalt.text) { bearbeitet = null; return; }
    neu('notiz', { text: neuText.trim(), grund: 'bearbeitet' }, { ereignis: zeitVon(e), ersetzt: e.id });
    bearbeitet = null;
  }
</script>

<svelte:window onkeydown={taste} />

<PinSperre titel="Tagebuch">
<div class="seite tagebuch">
  <header class="kopf">
    <!-- 23.11.2026: Hilfe als kleines Herz oben rechts wie auf den anderen Seiten (die Karte unten ist entfernt) -->
    <div class="hilfe-ecke-platz"><HilfeKnopf ecke /></div>
    <h1>Tagebuch</h1>
    <div class="werkzeuge">
      <button class="zweit" onclick={() => (ansicht = ansicht === 'inhalt' ? 'buch' : 'inhalt')} aria-pressed={ansicht === 'inhalt'}>
        ☰ Inhalt
      </button>
      <button class="haupt" onclick={() => (ansicht = 'schreiben')}>✎ Schreiben</button>
    </div>
  </header>

  {#if ansicht === 'schreiben'}
    <!-- Leere Seite zum Schreiben, im gleichen Papier wie das Buch -->
    <div class="buch einzel" transition:fade={{ duration: 150 }}>
      <div class="papier">
        <div class="seitenkopf"><span class="datum">{datumText(jetzt)}</span><span class="uhr">{uhrText(jetzt)} Uhr</span></div>
        <label for="tb-text" class="unsichtbar">Dein Eintrag</label>
        <textarea id="tb-text" bind:value={text} rows="12" placeholder="Was beschäftigt dich heute?"></textarea>
        {#if meldung}<p class="meldung" role="status" transition:fade>{meldung}</p>{/if}
        <div class="knoepfe">
          <button class="zweit" onclick={() => { ansicht = 'buch'; text = ''; }}>Zurück zum Buch</button>
          <button class="haupt" onclick={speichern}>Eintragen</button>
        </div>
      </div>
    </div>

  {:else if ansicht === 'inhalt'}
    <!-- Inhaltsverzeichnis, nach Monaten -->
    <div class="buch einzel" transition:fade={{ duration: 150 }}>
      <div class="papier inhalt">
        <h2 class="kapitel">Inhalt</h2>
        {#if monate.length}
          {#each monate as m (m.titel)}
            <h3>{m.titel}</h3>
            <ul>
              {#each m.tage as t (t.i)}
                <li>
                  <button onclick={() => zuTag(t.i)}>
                    <span class="punkte"><span class="tagname">{t.tag}</span></span>
                    <span class="nr">{t.anzahl === 1 ? '1 Eintrag' : `${t.anzahl} Einträge`} · S. {t.i + 1}</span>
                  </button>
                </li>
              {/each}
            </ul>
          {/each}
        {:else}
          <p class="leer">Noch leer. Mit „✎ Schreiben“ beginnt die erste Seite.</p>
        {/if}
        <div class="knoepfe"><button class="zweit" onclick={() => (ansicht = 'buch')}>Zurück zum Buch</button></div>
      </div>
    </div>

  {:else}
    <!-- Das Buch selbst -->
    <div class="buch" class:einzel={!breit} role="group" aria-label="Tagebuch – zum Blättern wischen oder die Pfeiltasten benutzen"
         onpointerdown={los} onpointerup={auf}>
      {#key blatt}
        <div class="bogen" class:vor={richtung > 0} class:zurueck={richtung < 0}>
          {#each sichtbar as s, i (blatt + i)}
            <div class="papier" class:links={breit && i === 0} class:rechts={breit && i === 1}>
              {#if s.art === 'titel'}
                <!-- Titelseite -->
                <div class="titelseite">
                  <p class="zier">❧</p>
                  <h2>Mein Tagebuch</h2>
                  {#if name}<p class="besitzer">{name}</p>{/if}
                  <p class="umfang">
                    {#if eintraege.length}
                      {eintraege.length === 1 ? '1 Eintrag' : `${eintraege.length} Einträge`}
                      · {datumText(zeitVon(eintraege[0]))} bis {datumText(zeitVon(eintraege.at(-1)!))}
                    {:else}
                      Noch kein Eintrag – die erste Seite wartet.
                    {/if}
                  </p>
                  <p class="zier unten">❧</p>
                </div>
              {:else}
                <!-- Tagesseite -->
                <h2 class="tag">{s.tag}</h2>
                {#each s.liste as e (e.id)}
                  <article class="eintrag">
                    <div class="zeitzeile">{uhrText(zeitVon(e))} Uhr{e.ersetzt ? ' · bearbeitet' : ''}</div>
                    {#if bearbeitet === e.id}
                      <textarea bind:value={neuText} rows="6" aria-label="Eintrag bearbeiten"></textarea>
                      <div class="knoepfe">
                        <button class="zweit" onclick={() => (bearbeitet = null)}>Abbrechen</button>
                        <button class="haupt" onclick={() => uebernehmen(e)}>Übernehmen</button>
                      </div>
                    {:else}
                      <p class="text">{e.inhalt.text}</p>
                      <div class="knoepfe"><button class="klein-knopf" onclick={() => bearbeiten(e)}>Bearbeiten</button></div>
                    {/if}
                  </article>
                {/each}
              {/if}
              <div class="seitenzahl">{blatt + i + 1}</div>
            </div>
          {/each}
          {#if breit && sichtbar.length === 1}
            <!-- Rechte Seite leer lassen, damit die Doppelseite nicht springt -->
            <div class="papier rechts leerseite"><p class="leer">Die nächste Seite schreibst du.</p></div>
          {/if}
        </div>
      {/key}
    </div>

    <!-- Blättern -->
    <div class="blaetterleiste">
      <button class="blatt-knopf" onclick={() => blaettern(-1)} disabled={blatt === 0} aria-label="Eine Seite zurück">‹</button>
      <span class="stand" aria-live="polite">
        {proBlatt === 2 && sichtbar.length === 2 ? `Seiten ${blatt + 1}–${blatt + 2}` : `Seite ${blatt + 1}`} von {seiten.length}
      </span>
      <button class="blatt-knopf" onclick={() => blaettern(1)} disabled={blatt >= letztesBlatt} aria-label="Eine Seite weiter">›</button>
      {#if blatt < letztesBlatt}
        <button class="band" onclick={() => zuTag(seiten.length - 1)}>zum heutigen Stand ›</button>
      {/if}
    </div>
  {/if}

</div>
</PinSperre>

<style>
  /* ---------- Kopf ---------- */
  /* Mittig (Wunsch 19.11.2026): Überschrift oben, Knöpfe darunter in der Mitte */
  .kopf { position: relative; display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; padding: 0 64px; }
  .hilfe-ecke-platz { position: absolute; top: 0; right: 0; }
  .kopf h1 { margin: 0; }
  .werkzeuge { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
  .werkzeuge button { min-height: 48px; font-size: 1rem; }

  /* ---------- Buch ---------- */
  /* Papierfarbe aus dem Farbdesign gemischt, damit es auch im dunklen Design passt */
  .tagebuch {
    --papier: color-mix(in srgb, var(--karte) 88%, #f0e4c8);
    --papier-rand: color-mix(in srgb, var(--text) 16%, transparent);
    --linie: color-mix(in srgb, var(--blau) 22%, transparent);
    --buchfarbe: color-mix(in srgb, var(--text) 72%, #5a4632);
  }
  .buch {
    display: flex; justify-content: center; gap: 0;
    padding: 14px; border-radius: 10px;
    background: linear-gradient(160deg,
      color-mix(in srgb, var(--buchfarbe) 92%, white) 0%,
      var(--buchfarbe) 55%,
      color-mix(in srgb, var(--buchfarbe) 88%, black) 100%);
    box-shadow: 0 2px 4px rgba(0,0,0,0.18), 0 14px 30px rgba(0,0,0,0.18);
    touch-action: pan-y;
  }
  .bogen { display: flex; width: 100%; max-width: 1240px; position: relative; }
  /* Sanftes Umblättern: die neue Seite kommt von der Seite herein */
  .bogen.vor { animation: vor 0.28s ease-out; }
  .bogen.zurueck { animation: zurueck 0.28s ease-out; }
  @keyframes vor { from { opacity: 0.2; transform: translateX(14px); } to { opacity: 1; transform: none; } }
  @keyframes zurueck { from { opacity: 0.2; transform: translateX(-14px); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) {
    .bogen.vor, .bogen.zurueck { animation: none; }
  }

  /* Eine Buchseite */
  .papier {
    /* 23.11.2026 („das Buch größer“): füllt die Höhe bis zur Leiste – Kopf, Blätter-Knöpfe und Leiste abgezogen */
    /* 14.12.2026 (U8): höchstens 60 % der Bildschirmhöhe, sonst so hoch wie der Inhalt; mehr Text scrollt im Blatt */
    flex: 1 1 0; min-width: 0; min-height: min(60vh, 260px); max-height: 60vh; overflow-y: auto; padding: 26px 26px 42px; position: relative;
    background: var(--papier); color: var(--text);
    /* Feine Linien wie auf Schreibpapier */
    background-image: repeating-linear-gradient(to bottom, transparent 0 29px, var(--linie) 29px 30px);
    background-position: 0 56px;
    background-attachment: local; /* Linien wandern beim Scrollen im Blatt mit dem Text */
    font-family: Georgia, 'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', serif;
    line-height: 30px;
  }
  .papier.links { border-radius: 4px 0 0 4px; box-shadow: inset -14px 0 18px -14px rgba(0,0,0,0.3); }
  .papier.rechts { border-radius: 0 4px 4px 0; box-shadow: inset 14px 0 18px -14px rgba(0,0,0,0.3); }
  .einzel .papier { border-radius: 4px; box-shadow: inset 8px 0 14px -12px rgba(0,0,0,0.25); }
  .leerseite { display: grid; place-items: center; }
  .leer { color: var(--leise); font-style: italic; }

  .seitenzahl {
    position: absolute; bottom: 14px; left: 0; right: 0; text-align: center;
    font-size: 0.85rem; color: color-mix(in srgb, var(--text) 55%, transparent); line-height: 1;
  }

  /* ---------- Titelseite ---------- */
  .titelseite { display: grid; place-items: center; text-align: center; height: 100%; align-content: center; gap: 6px; }
  .titelseite h2 { font-size: 1.9rem; font-weight: 500; margin: 6px 0; letter-spacing: 0.02em; }
  .besitzer { margin: 0; font-size: 1.1rem; }
  .umfang { margin: 10px 0 0; color: var(--leise); font-size: 0.95rem; max-width: 24ch; }
  .zier { margin: 0; font-size: 1.4rem; color: color-mix(in srgb, var(--blau) 70%, transparent); }
  .zier.unten { margin-top: 14px; }

  /* ---------- Tagesseite ---------- */
  .tag { margin: 0 0 10px; font-size: 1.2rem; font-weight: 500; line-height: 30px;
         border-bottom: 1px solid var(--papier-rand); }
  .eintrag { margin: 0 0 18px; }
  .zeitzeile { font-size: 0.85rem; color: var(--leise); line-height: 30px; }
  .text { margin: 0; white-space: pre-wrap; line-height: 30px; }

  /* ---------- Inhaltsverzeichnis ---------- */
  .inhalt h2.kapitel { margin: 0 0 10px; font-size: 1.5rem; font-weight: 500; line-height: 30px; }
  .inhalt h3 { margin: 14px 0 2px; font-size: 1.02rem; font-weight: 500; line-height: 30px; color: var(--leise); }
  .inhalt ul { list-style: none; margin: 0; padding: 0; }
  .inhalt li button {
    width: 100%; display: flex; justify-content: center; align-items: baseline; gap: 8px; min-height: 44px; padding: 0;
    background: none; border: none; cursor: pointer; font: inherit; color: var(--text); text-align: left; line-height: 30px;
  }
  .inhalt li button:hover .tagname { color: var(--blau); }
  /* Punktlinie bis zur Seitenzahl, wie im Buch */
  .punkte { flex: 1 1 auto; overflow: hidden; white-space: nowrap; }
  .punkte::after { content: ' ....................................................................................'; color: var(--leise); }
  .nr { flex: 0 0 auto; color: var(--leise); font-size: 0.9rem; }

  /* ---------- Blättern ---------- */
  /* 14.12.2026 (U8): Blätter-Knöpfe bleiben unten sichtbar, mit Abstand über der Handy-Leiste.
     Leistenhöhe aus app.css/Navigation.svelte: 6 px + 56 px Knopf + 6 px Innenabstand + 1 px Rand = 69 px */
  .tagebuch { --leiste-hoehe: 69px; }
  .blaetterleiste { display: flex; align-items: center; justify-content: center; gap: 12px; flex-wrap: wrap;
                    position: sticky; bottom: calc(var(--leiste-hoehe) + env(safe-area-inset-bottom)); z-index: 1;
                    padding: 6px 0; background: transparent; pointer-events: none; }
  /* Kein heller Streifen über dem Buch: die Leiste selbst bleibt durchsichtig, nur Knöpfe und Seitenangabe
     haben eine eigene Fläche in Kartenfarbe (Klicks gehen nur an die Knöpfe, nicht an die leere Leiste) */
  .blaetterleiste > * { pointer-events: auto; }
  .blaetterleiste .blatt-knopf { background: var(--karte); }
  .blaetterleiste .stand { background: var(--karte); border-radius: 999px; padding: 4px 12px;
                           box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12); }
  /* Computer/Tablet quer: Leiste links, unten nichts abzuziehen */
  @media (min-width: 700px) and (orientation: landscape) { .tagebuch { --leiste-hoehe: 0px; } }
  .blatt-knopf {
    min-width: 56px; min-height: 52px; border-radius: 14px; font-size: 1.5rem; line-height: 1; cursor: pointer;
    color: var(--blau); background: transparent; border: 1.5px solid var(--blau);
  }
  .blatt-knopf:disabled { opacity: 0.35; cursor: default; }
  .stand { min-width: 11ch; text-align: center; color: var(--leise); }
  .band {
    min-height: 44px; padding: 0 14px; border: none; border-radius: 0 0 6px 6px; cursor: pointer; font: inherit;
    background: color-mix(in srgb, var(--blau) 30%, white); color: var(--text);
  }

  /* ---------- Schreiben ---------- */
  .seitenkopf { display: flex; justify-content: center; flex-wrap: wrap; align-items: baseline; gap: 10px;
                border-bottom: 1px solid var(--papier-rand); line-height: 30px; }
  .datum { font-size: 1.1rem; }
  .uhr { color: var(--leise); font-size: 0.9rem; }
  textarea {
    width: 100%; box-sizing: border-box; margin-top: 10px; padding: 0 2px; font: inherit; line-height: 30px;
    color: var(--text); background: transparent; border: none; resize: vertical; outline: none;
  }
  textarea::placeholder { color: color-mix(in srgb, var(--leise) 75%, transparent); font-style: italic; }
  .unsichtbar { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .meldung { margin: 6px 0 0; font-weight: 500; }

  /* ---------- Knöpfe auf dem Papier ---------- */
  .knoepfe { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; line-height: normal; margin-top: 8px; }
  .klein-knopf {
    min-height: 44px; padding: 0 12px; border-radius: 12px; cursor: pointer; font: inherit; font-size: 0.9rem;
    border: 1px solid var(--blau); color: var(--blau); background: none;
  }


  /* Am Handy etwas schmaler, damit das Papier nicht zu eng wird */
  @media (max-width: 480px) {
    .buch { padding: 8px; }
    .papier { padding: 18px 16px 38px; }
  }
</style>
