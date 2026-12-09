<!--
  MedikamentKarte.svelte – Karte „💊 Medikament genommen“ auf der Doku-Seite (Start.svelte):
  ein Tipp trägt die Einnahme ein, Packung scannen, Nachfrage bei erneutem Tipp (wie oft wirklich?),
  ⓘ-Kurzinfo (Netz + hinterlegt) mit eigenem „Wofür“, Umbenennen und Entfernen.
  Die Rückmeldung mit „Rückgängig“ zeigt die Seite selbst – dafür kommt melden() herein.
  Aus Start.svelte ausgelagert (09.12.2026), Aussehen und Verhalten unverändert.
-->
<script lang="ts">
  import { fade, slide } from 'svelte/transition';
  import { einstellungen } from '../einstellungen.svelte';
  import { medikamente, aktuelleFassungen, dokumente, pznListe, neu, jetztIso, alsIrrtuemlichMarkieren } from '../daten/speicher.svelte';
  import { haeufigkeitNach } from '../daten/haeufig';
  import { medInfo, medSchluessel } from '../medikamente-info';
  import { api } from '../api.svelte';
  import { istHeute, wannKurz as wann } from '../daten/zeit';
  import MedScanner, { type ScanErgebnis } from './MedScanner.svelte';
  import { abgelaufen } from '../scanner/packungscode';

  interface Props {
    /** Rückmeldung unten mit „Rückgängig“ (ids = neu angelegte Einträge, die dann als irrtümlich markiert werden) */
    melden: (text: string, ids: string[], zurueck?: () => void) => void;
  }
  let { melden }: Props = $props();

  // Packung scannen (22.11.2026): ein Scan trägt die Einnahme mit Uhrzeit ein
  let scannerOffen = $state(false);
  function scanGefunden(r: ScanErgebnis) {
    const zusatz = r.code.verfall
      ? (abgelaufen(r.code) ? ` · ⚠ Verfallsdatum überschritten (${r.code.verfall})` : ` · verwendbar bis ${r.code.verfall}`) : '';
    medikamentNehmen(r.name, { pzn: r.code.pzn, charge: r.code.charge, verfall: r.code.verfall }, zusatz);
  }
  // Knöpfe: die zuletzt/häufig benutzten Namen (max. 6), so wie sie eingegeben wurden
  // Wunsch 24.11.2026: Eingescannte Medikamente (Befunde → Medikamentenschachtel, eigene Packungsliste) auch anbieten,
  // wenn sie noch nie als genommen eingetragen wurden – hinter den häufig genommenen, je höchstens 6.
  const gescannt = $derived.by(() => {
    const je = new Map<string, { name: string; pzn?: string }>();
    for (const d of dokumente) if (d.kategorie === 'medikament' && d.titel.trim()) je.set(medSchluessel(d.titel), { name: d.titel.trim(), pzn: d.pzn });
    for (const p of pznListe) if (p.name.trim() && !je.has(medSchluessel(p.name))) je.set(medSchluessel(p.name), { name: p.name.trim(), pzn: p.pzn });
    return [...je.values()];
  });
  const medKnoepfe = $derived.by(() => {
    const genommen = haeufigkeitNach(medikamente.map((m) => ({ name: m.name, zeit: m.ereignis }))).slice(0, 6)
      .map((m) => ({ name: m.name, pzn: undefined as string | undefined, neu: false }));
    const schon = new Set(medikamente.map((m) => medSchluessel(m.name)));
    return [...genommen, ...gescannt.filter((g) => !schon.has(medSchluessel(g.name))).slice(0, 6).map((g) => ({ ...g, neu: true }))];
  });
  const medHeute = $derived(medikamente.filter((m) => istHeute(m.ereignis)));
  let medNeu = $state('');
  let medFeldOffen = $state(false);
  /** Heutige Einnahmen eines Medikaments (Groß/klein egal), älteste zuerst */
  const heuteVon = (name: string) => medikamente.filter((m) => istHeute(m.ereignis) && medSchluessel(m.name) === medSchluessel(name));
  /** Heute genommen – je Medikament zusammengefasst: „Ibuprofen 400 2× (zuletzt 21:03)“ */
  const medHeuteKurz = $derived.by(() => {
    const je = new Map<string, { name: string; anzahl: number; zuletzt: string }>();
    for (const m of medHeute) {
      const k = medSchluessel(m.name), x = je.get(k);
      if (x) { x.anzahl++; x.zuletzt = m.ereignis; } else je.set(k, { name: m.name, anzahl: 1, zuletzt: m.ereignis });
    }
    return [...je.values()];
  });

  // Wunsch 18.11.2026: versehentliches Mehrfach-Tippen abfangen – erneuter Tipp kurz danach fragt nach der echten Anzahl
  const NACHFRAGE_MINUTEN = 15;
  let anzahlFrage: string | null = $state(null);   // Name des Medikaments, für das gerade gefragt wird
  let anzahlWahl = $state(1);

  /** Einnahme eintragen; „extra“ = Angaben aus dem Packungs-Scan (PZN, Charge, Verfall) */
  function medikamentNehmen(name: string, extra: { pzn?: string; charge?: string; verfall?: string } = {}, zusatz = '') {
    const n = name.trim();
    if (!n) return;
    const letzte = heuteVon(n).at(-1);
    if (letzte && Date.now() - Date.parse(letzte.ereignis) < NACHFRAGE_MINUTEN * 60_000) { anzahlFragen(n); return; }
    const sauber = Object.fromEntries(Object.entries(extra).filter(([, v]) => v));
    const e = neu('medikament', { name: n, ...sauber }, { ereignis: jetztIso() });
    melden(`✓ ${n} eingetragen${zusatz}`, [e.id]);
    medNeu = ''; medFeldOffen = false;
  }

  function anzahlFragen(name: string) {
    anzahlFrage = name;
    anzahlWahl = Math.max(1, heuteVon(name).length);
    medNeu = ''; medFeldOffen = false;
  }

  /** Heute wirklich n-mal genommen: zu viele als irrtümlich markieren (die jüngsten), fehlende jetzt dazu */
  function anzahlUebernehmen(name: string, n: number) {
    const liste = heuteVon(name);
    if (n < liste.length) for (const m of liste.slice(n)) alsIrrtuemlichMarkieren(m.id, 'Anzahl korrigiert (mehrfach getippt)');
    for (let i = liste.length; i < n; i++) neu('medikament', { name }, { ereignis: jetztIso() });
    melden(`✓ ${name}: heute ${n}× genommen`, []);
    anzahlFrage = null;
  }

  function nochEinmal(name: string) {
    const e = neu('medikament', { name }, { ereignis: jetztIso() });
    melden(`✓ ${name} noch einmal eingetragen (heute ${heuteVon(name).length}×)`, [e.id]);
    anzahlFrage = null;
  }

  // ---------- ❓ und ⓘ beim Medikament ----------
  let medHilfeOffen = $state(false);
  let infoFuer: string | null = $state(null);     // Name, dessen ⓘ gerade offen ist
  const info = $derived(infoFuer ? medInfo(infoFuer) : null);   // hinterlegte Kurzinfo (Ersatz ohne Netz)

  // Kurzinfo aus dem Netz (Wikipedia, abgerufen vom eigenen Server – siehe server/medinfo.go)
  interface NetzInfo { gefunden: boolean; titel?: string; adresse?: string; wofuer?: string; nebenwirkungen?: string; wann_nicht?: string; abgerufen?: string; quelle?: string }
  let netz: NetzInfo | null = $state(null);
  let netzStand: 'laden' | 'da' | 'fehler' | 'nichts' = $state('laden');
  $effect(() => {
    const name = infoFuer;
    if (!name) return;
    netz = null; netzStand = 'laden';
    let abgebrochen = false;
    const wirkstoff = medInfo(name)?.wirkstoff ?? '';
    api<NetzInfo>(`medinfo?name=${encodeURIComponent(name)}&wirkstoff=${encodeURIComponent(wirkstoff)}`)
      .then((d) => { if (abgebrochen) return; netz = d; netzStand = d.gefunden ? 'da' : 'nichts'; })
      .catch(() => { if (!abgebrochen) netzStand = 'fehler'; });
    return () => { abgebrochen = true; };
  });
  /** Ein Feld: zuerst aus dem Netz, sonst aus der hinterlegten Kurzinfo (dann gekennzeichnet) */
  const feld = (netzText: string | undefined, lokal: string | undefined) =>
    netzText ? { text: netzText, ersatz: false } : lokal ? { text: lokal, ersatz: true } : null;
  const datumKurz = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('de-DE') : '');
  /** Eigenes „Wofür“ lesen/schreiben (wird mit den Einstellungen gespeichert, auf allen Geräten gleich) */
  const eigenesWofuer = (name: string) => einstellungen.medikamentNotizen?.[medSchluessel(name)] ?? '';
  function wofuerSetzen(name: string, text: string) {
    const alle = { ...(einstellungen.medikamentNotizen ?? {}) };
    if (text.trim()) alle[medSchluessel(name)] = text; else delete alle[medSchluessel(name)];
    einstellungen.medikamentNotizen = alle;
  }
  function infoTaste(e: KeyboardEvent) { if (e.key === 'Escape') { infoFuer = null; anzahlFrage = null; } }

  // ---------- Medikament umbenennen / entfernen (Wunsch 18.11.2026) ----------
  // Nichts wird gelöscht: Umbenennen = neue Fassung jedes Eintrags (ersetzt), Entfernen = als irrtümlich markieren.
  let verwalten: '' | 'name' | 'weg' = $state('');
  let neuerName = $state('');
  /** Alle aktuellen Einträge dieses Medikaments (Groß/klein und Leerzeichen egal) */
  const eintraegeVon = (name: string) => aktuelleFassungen()
    .filter((e) => e.art === 'medikament' && medSchluessel(String(e.inhalt?.name ?? '')) === medSchluessel(name));
  $effect(() => { void infoFuer; verwalten = ''; neuerName = infoFuer ?? ''; });

  function medUmbenennen(alt: string) {
    const name = neuerName.trim();
    if (!name || name === alt) { verwalten = ''; return; }
    const liste = eintraegeVon(alt);
    for (const e of liste) neu('medikament', { ...e.inhalt, name }, { ereignis: e.ereignis ?? e.eingabe, ersetzt: e.id });
    // eigenes „Wofür“ wandert mit (falls unter dem neuen Namen noch keins steht)
    const notizen = { ...(einstellungen.medikamentNotizen ?? {}) };
    const altK = medSchluessel(alt), neuK = medSchluessel(name);
    if (notizen[altK] && !notizen[neuK]) notizen[neuK] = notizen[altK];
    if (altK !== neuK) delete notizen[altK];
    einstellungen.medikamentNotizen = notizen;
    melden(`✓ „${alt}“ heißt jetzt „${name}“ (${liste.length} ${liste.length === 1 ? 'Eintrag' : 'Einträge'})`, []);
    verwalten = '';
    infoFuer = name;
  }

  function medEntfernen(name: string) {
    const liste = eintraegeVon(name);
    for (const e of liste) alsIrrtuemlichMarkieren(e.id, 'Medikament entfernt');
    const notizen = { ...(einstellungen.medikamentNotizen ?? {}) };
    delete notizen[medSchluessel(name)];
    einstellungen.medikamentNotizen = notizen;
    melden(`🗑 „${name}“ entfernt (${liste.length} ${liste.length === 1 ? 'Eintrag' : 'Einträge'})`, []);
    infoFuer = null;
  }
</script>

<section class="karte block">
  <div class="titelzeile">
    <h2>💊 Medikament genommen</h2>
    <button class="frage" aria-expanded={medHilfeOffen} aria-label="Wofür ist das?" onclick={() => (medHilfeOffen = !medHilfeOffen)}>?</button>
  </div>
  {#if medHilfeOffen}
    <p class="erklaerung" transition:slide={{ duration: 150 }}>
      Hier hältst du fest, wann du ein Medikament genommen hast – ein Tipp auf den Namen genügt.
      Im Report für den Arzt steht dann, wie oft und an wie vielen Tagen. Das hilft z. B. zu sehen,
      ob Schmerzmittel zu oft nötig sind. Das rote ⓘ zeigt eine Kurzinfo und dein eigenes „Wofür“.
    </p>
  {/if}
  <button class="scanknopf" onclick={() => (scannerOffen = true)}>📷 Packung scannen<small>Code auf der Schachtel – trägt die Einnahme ein</small></button>
  {#if medKnoepfe.length}
    <div class="chips">
      {#each medKnoepfe as m (m.name)}
        <!-- Eine Pille: links der Name (Tipp = eingenommen), rechts darin das rote ⓘ (Tipp = Kurzinfo) -->
        <span class="medgruppe">
          <button class="medname" title={m.neu ? 'Eingescannt – noch nie als genommen eingetragen' : undefined}
                  onclick={() => medikamentNehmen(m.name, m.pzn ? { pzn: m.pzn } : {})}>{#if m.neu}<span aria-hidden="true">📦 </span>{/if}{m.name}</button>
          <button class="info" aria-label="Info zu {m.name}" onclick={() => (infoFuer = m.name)}>i</button>
        </span>
      {/each}
      <button class="chip neu" aria-expanded={medFeldOffen} onclick={() => (medFeldOffen = !medFeldOffen)}>＋ anderes</button>
    </div>
  {/if}
  {#if medFeldOffen || !medKnoepfe.length}
    <div class="eingabe" transition:slide={{ duration: 150 }}>
      <input bind:value={medNeu} placeholder="z. B. Ibuprofen 400" aria-label="Medikament mit Menge"
             onkeydown={(e) => { if (e.key === 'Enter') medikamentNehmen(medNeu); }} />
      <button class="haupt" disabled={!medNeu.trim()} onclick={() => medikamentNehmen(medNeu)}>Eintragen</button>
    </div>
    {#if !medKnoepfe.length}<p class="leise klein">Beim nächsten Mal steht es hier als Knopf – dann reicht ein Tipp.</p>{/if}
  {/if}
  {#if medHeuteKurz.length}<p class="leise klein">Heute: {medHeuteKurz.map((m) => `${m.name} ${m.anzahl}× (zuletzt ${wann(m.zuletzt).replace('heute ', '')})`).join(' · ')}</p>{/if}
</section>

<svelte:window onkeydown={infoTaste} />

<!-- ⓘ Kurzinfo zum Medikament: wofür, Nebenwirkungen, wann nicht – plus eigenes „Wofür“ -->
{#if infoFuer}
  <div class="schleier" transition:fade={{ duration: 150 }} onclick={(e) => { if (e.target === e.currentTarget) infoFuer = null; }} role="presentation">
    <div class="medinfo karte" role="dialog" aria-modal="true" aria-labelledby="mi-titel">
      <div class="mi-kopf">
        <h2 id="mi-titel">{infoFuer}</h2>
        <button class="zu" aria-label="Schließen" onclick={() => (infoFuer = null)}>✕</button>
      </div>
      <label class="eigen">
        <span>Wofür nehme ich es? <small class="leise">(eigene Notiz, z. B. was die Ärztin gesagt hat)</small></span>
        <textarea rows="2" value={eigenesWofuer(infoFuer)} placeholder="z. B. gegen Migräne, höchstens 2× pro Woche"
                  oninput={(e) => wofuerSetzen(infoFuer!, (e.currentTarget as HTMLTextAreaElement).value)}></textarea>
      </label>
      {#if netzStand === 'laden'}
        <p class="leise laedt" role="status">Kurzinfo wird aus dem Netz geholt …</p>
      {:else}
        {@const wofuer = feld(netz?.wofuer, info?.wofuer)}
        {@const neben = feld(netz?.nebenwirkungen, info?.nebenwirkungen)}
        {@const nicht = feld(netz?.wann_nicht, info?.wannNicht)}
        {#if netzStand === 'da'}
          <p class="wirkstoff">Kurzinfo: <strong>{netz?.titel}</strong> <small class="leise">(aus der Wikipedia)</small></p>
        {:else if info}
          <p class="wirkstoff">Kurzinfo: <strong>{info.wirkstoff}</strong>
            <small class="leise">({netzStand === 'fehler' ? 'gerade keine Verbindung – hinterlegte Kurzinfo' : 'im Netz nichts gefunden – hinterlegte Kurzinfo'})</small></p>
        {/if}
        {#if wofuer || neben || nicht}
          <dl>
            {#if wofuer}<dt>Wofür</dt><dd>{wofuer.text}{#if wofuer.ersatz && netzStand === 'da'} <small class="ersatz">(hinterlegte Kurzinfo)</small>{/if}</dd>{/if}
            {#if neben}<dt>Nebenwirkungen</dt><dd>{neben.text}{#if neben.ersatz && netzStand === 'da'} <small class="ersatz">(hinterlegte Kurzinfo)</small>{/if}</dd>{/if}
            {#if nicht}<dt>Wann nicht</dt><dd>{nicht.text}{#if nicht.ersatz && netzStand === 'da'} <small class="ersatz">(hinterlegte Kurzinfo)</small>{/if}</dd>{/if}
            {#if info?.hinweis}<dt>Gut zu wissen</dt><dd>{info.hinweis}</dd>{/if}
          </dl>
        {:else}
          <p class="leise">{netzStand === 'fehler' ? 'Gerade keine Verbindung zum Netz, und' : 'Im Netz nichts gefunden, und'} zu diesem Mittel ist keine Kurzinfo hinterlegt. Alles Wichtige steht im Beipackzettel.</p>
        {/if}
        {#if netzStand === 'da' && netz?.adresse}
          <p class="quelle">Quelle: <a href={netz.adresse} target="_blank" rel="noopener noreferrer">Wikipedia – „{netz.titel}“</a>,
            abgerufen am {datumKurz(netz.abgerufen)} · Lizenz CC BY-SA 4.0 · Texte gekürzt</p>
        {/if}
      {/if}
      <p class="warnung">Nur eine Kurzinfo – sie ersetzt nicht den Beipackzettel, die Ärztin oder die Apotheke.
        Im Zweifel und bei Beschwerden bitte dort nachfragen.</p>
      <!-- Umbenennen (z. B. Tippfehler) und Entfernen -->
      <div class="verwalten">
        {#if heuteVon(infoFuer).length}
          <div class="heute-zeile"><span>Heute genommen: <strong>{heuteVon(infoFuer).length}×</strong></span>
            <button class="mini" onclick={() => { const n = infoFuer!; infoFuer = null; anzahlFragen(n); }}>Anzahl korrigieren</button></div>
        {/if}
        {#if verwalten === 'name'}
          <label class="eigen"><span>Richtiger Name (gilt für alle bisherigen Einträge)</span>
            <input bind:value={neuerName} aria-label="Neuer Name des Medikaments"
                   onkeydown={(e) => { if (e.key === 'Enter') medUmbenennen(infoFuer!); }} /></label>
          <div class="zwei">
            <button class="haupt" disabled={!neuerName.trim()} onclick={() => medUmbenennen(infoFuer!)}>Speichern</button>
            <button class="zweit" onclick={() => (verwalten = '')}>Abbrechen</button>
          </div>
        {:else if verwalten === 'weg'}
          {@const n = eintraegeVon(infoFuer).length}
          <p class="frage-weg">„{infoFuer}“ wirklich entfernen? {n} {n === 1 ? 'Eintrag wird' : 'Einträge werden'} als irrtümlich markiert –
            sie zählen nicht mehr im Report, bleiben aber nachvollziehbar gespeichert.</p>
          <div class="zwei">
            <button class="haupt rot" onclick={() => medEntfernen(infoFuer!)}>Ja, entfernen</button>
            <button class="zweit" onclick={() => (verwalten = '')}>Abbrechen</button>
          </div>
        {:else}
          <div class="zwei">
            <button class="mini" onclick={() => (verwalten = 'name')}>✏️ Namen ändern</button>
            <button class="mini weg" onclick={() => (verwalten = 'weg')}>🗑 Entfernen</button>
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}

{#if scannerOffen}<MedScanner gefunden={scanGefunden} schliessen={() => (scannerOffen = false)} />{/if}

<!-- Nachfrage bei erneutem Tipp: wie oft heute wirklich genommen? -->
{#if anzahlFrage}
  {@const bisher = heuteVon(anzahlFrage)}
  <div class="schleier" transition:fade={{ duration: 150 }} onclick={(e) => { if (e.target === e.currentTarget) anzahlFrage = null; }} role="presentation">
    <div class="medinfo karte anzahl" role="dialog" aria-modal="true" aria-labelledby="af-titel">
      <h2 id="af-titel">💊 {anzahlFrage}</h2>
      <p>Heute schon <strong>{bisher.length}×</strong> eingetragen{#if bisher.length} (zuletzt {wann(bisher.at(-1)?.ereignis).replace('heute ', '')}){/if}.</p>
      <button class="haupt breit" onclick={() => nochEinmal(anzahlFrage!)}>➕ Jetzt noch einmal genommen</button>
      <p class="leise klein">Oder: Wie oft hast du es heute wirklich genommen?</p>
      <div class="zaehler">
        <button class="rund" aria-label="weniger" disabled={anzahlWahl <= 0} onclick={() => (anzahlWahl = Math.max(0, anzahlWahl - 1))}>−</button>
        <strong aria-live="polite">{anzahlWahl}×</strong>
        <button class="rund" aria-label="mehr" disabled={anzahlWahl >= 12} onclick={() => (anzahlWahl = Math.min(12, anzahlWahl + 1))}>+</button>
      </div>
      <div class="zwei">
        <button class="zweit" onclick={() => anzahlUebernehmen(anzahlFrage!, anzahlWahl)}>Übernehmen</button>
        <button class="mini" onclick={() => (anzahlFrage = null)}>Abbrechen</button>
      </div>
      {#if anzahlWahl < bisher.length}<p class="leise klein">{bisher.length - anzahlWahl} zu viel – {bisher.length - anzahlWahl === 1 ? 'wird' : 'werden'} als irrtümlich markiert (bleibt nachvollziehbar).</p>{/if}
    </div>
  </div>
{/if}

<style>
  /* Wie in Start.svelte (Svelte-Stile gelten nur je Baustein – diese Regeln stehen dort auch) */
  .block { display: grid; gap: 10px; justify-items: center; padding: 14px; }
  .block h2 { margin: 0; font-size: 1.05rem; font-weight: 600; }
  .block button:disabled { opacity: 0.5; cursor: default; }
  .mini {
    min-height: 40px; padding: 0 12px; border-radius: 999px; cursor: pointer; font: inherit; font-size: 0.88rem; color: var(--text);
    background: transparent; border: 1.5px solid color-mix(in srgb, var(--leise) 40%, transparent);
  }
  .eingabe input {
    width: 100%; min-width: 0; border-radius: 12px; padding: 10px; font: inherit; color: var(--text);
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent);
  }
  .zwei { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: 100%; }
  .zwei button { padding: 0 10px; }
  .eingabe { display: flex; gap: 8px; width: 100%; }
  .eingabe input { flex: 1; min-height: 48px; }
  .eingabe .haupt { padding: 0 14px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .chip {
    min-height: 40px; padding: 0 12px; border-radius: 999px; cursor: pointer; font: inherit; font-size: 0.88rem; color: var(--text);
    background: var(--hintergrund); border: 1.5px solid color-mix(in srgb, var(--leise) 30%, transparent);
  }
  .chip.neu { color: var(--blau); border-style: dashed; }
  .chip:active { transform: scale(0.96); }
  .klein { font-size: 0.82rem; margin: 0; }

  /* Packung scannen (22.11.2026) */
  .scanknopf {
    display: grid; gap: 2px; justify-items: center; min-height: 52px; width: min(100%, 300px); padding: 8px 16px; border-radius: 16px; cursor: pointer;
    font: inherit; font-weight: 600; color: var(--blau); background: color-mix(in srgb, var(--blau) 10%, var(--karte));
    border: 1.5px solid color-mix(in srgb, var(--blau) 50%, transparent);
  }
  .scanknopf small { font-weight: 400; font-size: 0.78rem; color: var(--leise); }
  /* ❓ neben der Überschrift und rotes ⓘ am Medikament */
  .titelzeile { display: flex; align-items: center; justify-content: center; gap: 8px; }
  .frage {
    width: 28px; height: 28px; min-width: 28px; border-radius: 50%; padding: 0; cursor: pointer; font: inherit; font-weight: 700; font-size: 0.9rem;
    color: var(--blau); background: transparent; border: 1.5px solid var(--blau);
    position: relative; /* größere Trefferfläche als der sichtbare Kreis */
  }
  .frage::after { content: ''; position: absolute; inset: -8px; }
  .erklaerung { margin: 0; font-size: 0.88rem; line-height: 1.45; color: var(--text); background: color-mix(in srgb, var(--blau) 12%, transparent);
    padding: 8px 12px; border-radius: 12px; }
  .medgruppe {
    display: inline-flex; justify-content: center; align-items: center; min-height: 40px; border-radius: 999px; padding-right: 6px;
    background: var(--hintergrund); border: 1.5px solid color-mix(in srgb, var(--leise) 30%, transparent);
  }
  .medname {
    min-height: 40px; padding: 0 8px 0 12px; border: none; background: none; border-radius: 999px 0 0 999px; cursor: pointer;
    font: inherit; font-size: 0.88rem; color: var(--text);
  }
  .medname:active { transform: scale(0.96); }
  .info {
    width: 24px; height: 24px; min-width: 24px; border-radius: 50%; padding: 0; cursor: pointer; border: none;
    background: #C62828; color: #fff; font-family: Georgia, 'Times New Roman', serif; font-style: italic; font-weight: 700; font-size: 0.85rem; line-height: 1;
    /* größere Trefferfläche als der sichtbare Kreis */
    position: relative;
  }
  .info::after { content: ''; position: absolute; inset: -8px -6px; }
  .schleier { position: fixed; inset: 0; z-index: 40; background: rgba(0, 0, 0, 0.4); display: flex; align-items: center; justify-content: center; padding: 16px; }
  .medinfo { max-width: 480px; width: 100%; max-height: calc(100vh - 32px); overflow: auto; text-align: left; display: grid; gap: 10px; }
  .mi-kopf { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .mi-kopf h2 { margin: 0; }
  .zu { min-width: 44px; min-height: 44px; border-radius: 50%; border: none; background: var(--hintergrund); color: var(--text); font-size: 1.1rem; cursor: pointer; }
  .eigen { display: grid; gap: 4px; }
  .eigen textarea { width: 100%; border-radius: 12px; padding: 8px 10px; font: inherit; color: var(--text); resize: vertical;
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); }
  .wirkstoff { margin: 4px 0 0; }
  dl { margin: 0; display: grid; gap: 2px; }
  dt { font-weight: 600; font-size: 0.9rem; margin-top: 6px; }
  dd { margin: 0; font-size: 0.92rem; line-height: 1.45; white-space: pre-line; }
  .ersatz { color: var(--leise); }
  .laedt { margin: 4px 0; }
  .quelle { margin: 0; font-size: 0.78rem; color: var(--leise); }
  .quelle a { color: var(--blau); }
  .verwalten { display: grid; gap: 8px; border-top: 1px solid color-mix(in srgb, var(--leise) 25%, transparent); padding-top: 10px; }
  .verwalten input { min-height: 44px; border-radius: 10px; padding: 0 10px; font: inherit; color: var(--text);
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); }
  .mini.weg { color: #B3261E; border-color: color-mix(in srgb, #B3261E 45%, transparent); }
  .haupt.rot { background: #C62828; color: #fff; }
  .frage-weg { margin: 0; font-size: .9rem; }
  .heute-zeile { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 8px; }
  .anzahl { text-align: center; justify-items: center; }
  .anzahl p { margin: 0; }
  .zaehler { display: flex; align-items: center; justify-content: center; gap: 18px; font-size: 1.6rem; }
  .rund { width: 52px; height: 52px; border-radius: 50%; border: 2px solid var(--akzent); background: var(--karte); color: var(--text);
          font-size: 1.6rem; cursor: pointer; line-height: 1; }
  .rund:disabled { opacity: .35; cursor: default; }
  .warnung { margin: 4px 0 0; font-size: 0.82rem; padding: 8px 10px; border-radius: 10px;
    background: color-mix(in srgb, #C62828 10%, transparent); color: var(--text); }
</style>
