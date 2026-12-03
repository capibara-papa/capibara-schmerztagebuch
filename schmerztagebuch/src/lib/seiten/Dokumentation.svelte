<!--
  Dokumentation.svelte – Beschwerden erfassen in drei Abschnitten:
    1. Stellen wählen   – Figur antippen, mehrere möglich, Doppeltippen vergrößert.
    2. Nacheinander     – je Stelle: (wenn möglich) genauer wählen in der Vergrößerung,
                          dann Schmerzstärke. „Passt so“ überspringt das Genauer-Wählen.
    3. Abschluss        – Übersicht, freiwillige Notiz, Speichern.
  Seit 18.11.2026 zwei Wege vorweg:
    • „Bekannter Schmerz“ – eine vorhandene Beschwerde antippen und im Verlauf weiter eintragen.
    • „Neuer Schmerz“ – Stelle an der Figur wählen. Gibt es an derselben oder einer benachbarten Stelle
      schon eine Beschwerde, fragt die App: Gehört das dazu – oder ist es etwas Neues (eigener Name)?
      So lassen sich z. B. Arthrose und Sportverletzung am selben Knie getrennt führen.
  Sonderregel (Abschnitt 9): 1/10 („Keine Schmerzen“) bei einer BEKANNTEN Beschwerde → einmal nachfragen.
  Ein Wert von 0 löscht niemals eine Beschwerde.
-->
<script lang="ts">
  import { ruht, RUHE_TAGE } from '../daten/ruhend';
  import { fade, scale } from 'svelte/transition';
  import Koerpergrafik from '../komponenten/Koerpergrafik.svelte';
  import Regler from '../komponenten/Regler.svelte';
  import { beschwerden, schmerzEintraege } from '../daten/beispiel';
  import { VORN, HINTEN, ansichtZu } from '../design/koerper';
  import { neu, jetztIso } from '../daten/speicher.svelte';
  import { punkt3dZu } from '../design/kopf3d';
  import Zeitwahl from '../komponenten/Zeitwahl.svelte';
  import FotoAufnahme from '../komponenten/FotoAufnahme.svelte';
  import SchmerzArt from '../komponenten/SchmerzArt.svelte';
  import Begleitung from '../komponenten/Begleitung.svelte';
  import Stellenbild from '../komponenten/Stellenbild.svelte';
  import Kopf3D from '../komponenten/Kopf3D.svelte';
  import type { ZeitWert } from '../daten/zeit';
  import { dokuStart } from '../entwurf.svelte';
  import Start from './Start.svelte';
  import HilfeKnopf from '../komponenten/HilfeKnopf.svelte';
  import { einstellungen } from '../einstellungen.svelte';

  // Abschnitt: 'wahl' | Zahl (Index der Stelle) | 'ende'
  let abschnitt: 'wahl' | number | 'ende' = $state('wahl');

  // ---------- Zwei Wege: bekannter oder neuer Schmerz ----------
  // Ohne bekannte Beschwerden gibt es nur den Weg „neu“.
  // Seit 20.11.2026 ist „start“ die Schnell-Seite (Befinden, Schmerz-Kacheln, Medikamente …)
  // 22.11.2026 abends: „start“ = zuerst nur zwei Knöpfe (Alter / Neuer Schmerz); „rest“ = danach Befinden, Medikament …
  let weg: 'start' | 'verlauf' | 'neu' | 'rest' = $state('start');
  /** Je Stelle: zu welcher Beschwerde gehört der Eintrag? (Kennung oder 'neu' = neue Beschwerde anlegen) */
  let zuordnung: Record<string, string> = $state({});
  /** Name der neuen Beschwerde je Stelle (nur bei zuordnung 'neu') */
  let neuName: Record<string, string> = $state({});
  /** Im Weg „verlauf“ gewählte Beschwerden (Kennungen) */
  let gewaehlteB: string[] = $state([]);
  /** Stelle, für die gerade gefragt wird „Gehört das dazu?“ */
  let zuordnungsFrage: string | null = $state(null);
  let nameEingabe = $state('');

  /** Gleiche oder benachbarte Stelle? („Rechtes Knie“ ↔ „Rechtes Knie: Kniescheibe“) */
  const verwandt = (a: string, b: string) => a === b || a.startsWith(b + ':') || b.startsWith(a + ':');
  /** Bekannte Beschwerden an dieser oder einer benachbarten Stelle */
  const passende = (s: string) => beschwerden.filter((b) => verwandt(b.stelle, s));
  /** Letzter Wert einer Beschwerde (für Kacheln und Rückfrage) */
  const letzterVon = (id: string) => schmerzEintraege.findLast((e) => e.beschwerde === id);
  /** Anzeigename für eine Stelle im Ablauf: Name der Beschwerde, sonst die Stelle */
  const titel = (s: string) => zuordnung[s] === 'neu' ? (neuName[s] || s) : (beschwerden.find((b) => b.id === zuordnung[s])?.bezeichnung ?? s);

  // „Nicht mehr verfolgt“ (✕): ausgeblendet bis zum nächsten Eintrag – dieselbe Einstellung wie früher bei den Kacheln
  const ausgeblendet = (id: string) => {
    const seit = einstellungen.schmerzAusgeblendet?.[id];
    return !!seit && (letzterVon(id)?.ereignis ?? '') <= seit;
  };
  function setzeAusgeblendet(id: string, an: boolean) {
    const liste = { ...(einstellungen.schmerzAusgeblendet ?? {}) };
    if (an) liste[id] = new Date().toISOString(); else delete liste[id];
    einstellungen.schmerzAusgeblendet = liste;
    gewaehlteB = gewaehlteB.filter((x) => x !== id);
  }
  let verstecktOffen = $state(false);
  const datumHeute = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

  // Bekannte Beschwerden, zuletzt benutzte zuerst
  const bekannteListe = $derived([...beschwerden].sort((a, b) =>
    (letzterVon(b.id)?.ereignis ?? '').localeCompare(letzterVon(a.id)?.ereignis ?? '')));
  // 23.11.2026: Beschwerden ohne Wert seit 5 Tagen „ruhen“ – sie stehen unten unter „Länger ohne Eintrag“ (daten/ruhend.ts)
  const sichtbareBekannte = $derived(bekannteListe.filter((b) => !ausgeblendet(b.id) && !ruht(b.id)));
  const ruhendeBekannte = $derived(bekannteListe.filter((b) => !ausgeblendet(b.id) && ruht(b.id)));
  let ruhendOffen = $state(false);
  const versteckteBekannte = $derived(bekannteListe.filter((b) => ausgeblendet(b.id)));

  // Sprung aus der Schnell-Seite übernehmen („Andere Stelle“ oder eine Kachel genauer beschreiben)
  function sprungUebernehmen() {
    // Knopf „🧠 Kopfschmerzen“ (Wunsch 21.11.2026): direkt zur Kopf-Seite mit dem 3D-Gehirn
    if (dokuStart.modus === 'kopf') {
      dokuStart.modus = null; dokuStart.beschwerde = null; meldung = '';
      const istKopf = (s: string) => s === 'Kopf' || s === 'Hinterkopf' || s.startsWith('Kopf: ');
      const kopfB = bekannteListe.filter((b) => istKopf(b.stelle)); // zuletzt benutzte zuerst
      if (kopfB.length === 1) { gewaehlteB = [kopfB[0].id]; weg = 'verlauf'; bekannteWeiter(); }
      else if (kopfB.length > 1) { gewaehlteB = [kopfB[0].id]; weg = 'verlauf'; meldung = 'Welche Kopfschmerzen? Die zuletzt benutzten sind schon gewählt – dann „Weiter“.'; }
      else { weg = 'neu'; auswahl = ['Kopf']; zuordnung = { Kopf: 'neu' }; neuName = { Kopf: 'Kopfschmerzen' }; weiterZu(0); }
      window.scrollTo({ top: 0 });
      return;
    }
    if (dokuStart.modus === 'neu') weg = 'neu';
    if (dokuStart.beschwerde) {
      const b = beschwerden.find((x) => x.id === dokuStart.beschwerde);
      if (b) { gewaehlteB = [b.id]; weg = 'verlauf'; }
    }
    dokuStart.modus = null; dokuStart.beschwerde = null;
    meldung = '';
    window.scrollTo({ top: 0 });
  }

  function bekannteWeiter() {
    const liste = beschwerden.filter((b) => gewaehlteB.includes(b.id));
    if (!liste.length) { meldung = 'Bitte tippe mindestens eine Beschwerde an.'; return; }
    const stellen = liste.map((b) => b.stelle);
    if (new Set(stellen).size < stellen.length) {
      meldung = 'Zwei der gewählten Beschwerden liegen an derselben Stelle – bitte nacheinander eintragen.'; return;
    }
    auswahl = stellen;
    zuordnung = Object.fromEntries(liste.map((b) => [b.stelle, b.id]));
    losMitStellen();
  }

  // ---------- Mehrere Stellen (Wunsch 22.11.2026): „Schmerzt der ganze Bereich gleich – oder jede Stelle anders?“ ----------
  let gemeinsam: boolean | null = $state(null); // null = noch nicht gefragt
  // „Ändern“ aus der Zusammenfassung (Fehler 03.12.2026): nur diese eine Stelle einzeln bewerten, danach zurück
  // zur Zusammenfassung – vorher überschrieb „Ganzer Bereich gleich“ den neuen Wert mit dem der ersten Stelle.
  let zurUebersicht = $state(false);
  let bereichFrage = $state(false);
  /** Vor dem ersten Schritt: bei mehreren Stellen einmal fragen, sonst direkt los */
  function losMitStellen() {
    if (auswahl.length > 1 && gemeinsam === null) { bereichFrage = true; return; }
    weiterZu(0);
  }
  function bereichAntwort(gleich: boolean) {
    gemeinsam = gleich; bereichFrage = false;
    weiterZu(0);
  }
  /** Bei „überall gleich“: Stärke und Art der ersten Stelle für alle übernehmen */
  function aufAlleUebertragen() {
    const erste = auswahl[0];
    for (const s of auswahl.slice(1)) { staerken[s] = staerken[erste]; arten[s] = [...(arten[erste] ?? [])]; }
  }

  /** Weg „neu“: vor dem Weitergehen bei bekannten Stellen nachfragen */
  function neueWeiter() {
    if (!auswahl.length) { meldung = 'Bitte tippe zuerst eine Körperstelle an.'; return; }
    const offen = auswahl.find((s) => !(s in zuordnung) && passende(s).length);
    if (offen) { zuordnungsFrage = offen; nameEingabe = ''; return; }
    for (const s of auswahl) if (!(s in zuordnung)) zuordnung[s] = 'neu';
    losMitStellen();
  }

  /** Antwort auf „Gehört das dazu?“ – danach die nächste offene Stelle oder weiter */
  function zuordnen(s: string, ziel: string) {
    zuordnung[s] = ziel;
    if (ziel === 'neu') neuName[s] = nameEingabe.trim() || `${s} (${passende(s).length + 1})`;
    zuordnungsFrage = null;
    neueWeiter();
  }

  let auswahl: string[] = $state([]);
  // Je Stelle: genauere Unterstellen und Schmerzstärke
  let genauer: Record<string, string[]> = $state({});
  let staerken: Record<string, number | null> = $state({});
  let arten: Record<string, string[]> = $state({}); // Schmerzarten je Stelle (stechend, brennend …)
  let text = $state('');
  let begleit: string[] = $state([]); // Beeinträchtigungen zum ganzen Eintrag (Sehen, Sprechen …)
  let meldung = $state('');
  let nachfrage: string | null = $state(null);
  // Foto-Feld je Stelle auf- und zuklappen (das Angebot steht immer da, der Aufwand nur bei Bedarf)
  let fotoOffen: string | null = $state(null);
  let fotoAnzahl: Record<string, number> = $state({});
  let zeitpunkt: ZeitWert | null = $state(null); // Nachtrag: wann war das? (null = jetzt)
  let zeitFehler = $state('');
  const beantwortet = new Set<string>(); // je Stelle nur einmal nachfragen
  const antwortVon: Record<string, string> = {}; // Antwort auf die Nachfrage bei 1/10 (wird mitgespeichert)

  // Bekannte Beschwerden (Beispieldaten) für die 0/10-Nachfrage
  const bekannt = $derived(new Set(beschwerden.map((b) => b.stelle)));

  /** Hauptzone zu einem Namen (für die Vergrößerung beim Präzisieren) */
  function zoneZu(name: string) {
    return VORN.find((z) => z.name === name) ?? HINTEN.find((z) => z.name === name);
  }

  /** Anzeigename einer Stelle inkl. genauer Wahl */
  const anzeige = (s: string) => (genauer[s]?.length ? genauer[s].join(', ') : s);

  function weiterZu(i: number | 'wahl' | 'ende') {
    meldung = '';
    // Der Regler braucht einen Startwert: null = noch nicht gewählt (undefined führt zu einem Fehler)
    // Erstes Mal bei dieser Stelle: Werte vom letzten Eintrag vorbelegen (frei änderbar), sonst leer
    if (typeof i === 'number' && staerken[auswahl[i]] === undefined) vorbelegen(auswahl[i]);
    abschnitt = i;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** Letzter Schmerzeintrag zu einer Stelle – bei zugeordneter Beschwerde genau zu dieser; neue Beschwerde: keiner */
  const letzter = (s: string) => {
    const z = zuordnung[s];
    if (z === 'neu') return undefined;
    if (z) return letzterVon(z);
    return schmerzEintraege.findLast((e) => e.stelle === s);
  };

  /** Kurzes Datum für „Letztes Mal“ */
  const datum = (iso: string) => new Date(iso).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

  /** Skala, Schmerzarten und genauere Stelle mit den Werten vom letzten Mal belegen */
  function vorbelegen(s: string) {
    const l = letzter(s);
    staerken[s] = l ? l.staerke : null;
    if (l && arten[s] === undefined) arten[s] = [...(l.arten ?? [])];
    if (l && genauer[s] === undefined && l.genauer.length) genauer[s] = [...l.genauer];
  }

  /** „Unverändert“: Werte vom letzten Mal übernehmen und weiter */
  function unveraendert(i: number) {
    const s = auswahl[i];
    // Alte Eingaben zu dieser Stelle verwerfen, dann neu mit den letzten Werten belegen
    delete arten[s]; delete genauer[s];
    vorbelegen(s);
    naechste(i);
  }

  /** Stärke fehlt: deutlich zeigen, wo – zur Zahlenreihe springen und sie kurz aufblinken lassen */
  function staerkeFehlt() {
    meldung = '👆 Bitte oben eine Zahl von 1 bis 10 antippen – wie stark sind die Schmerzen?';
    const reihe = document.querySelector('.schritt .regler') as HTMLElement | null;
    if (reihe) {
      reihe.scrollIntoView({ behavior: 'smooth', block: 'center' });
      reihe.classList.remove('blinken'); void reihe.offsetWidth; reihe.classList.add('blinken');
      setTimeout(() => reihe.classList.remove('blinken'), 1600);
    }
  }

  /** Schritt einer Stelle ist fertig: zur Zusammenfassung (nach „Ändern“ oder „Ganzer Bereich“) oder zur nächsten Stelle */
  function schrittFertig(i: number) {
    if (zurUebersicht) { zurUebersicht = false; weiterZu('ende'); return; }
    if (gemeinsam) { aufAlleUebertragen(); weiterZu('ende'); return; }
    weiterZu(i + 1 < auswahl.length ? i + 1 : 'ende');
  }
  /** „Ändern“ in der Zusammenfassung: genau diese Stelle einzeln bewerten (auch wenn vorher „Ganzer Bereich gleich“) */
  function aendern(i: number) {
    gemeinsam = false; zurUebersicht = true;
    weiterZu(i);
  }

  function naechste(i: number) {
    const s = auswahl[i];
    if (staerken[s] === undefined || staerken[s] === null) { staerkeFehlt(); return; }
    // 1/10 („Keine Schmerzen“) bei bekannter Beschwerde → einmalige Nachfrage, danach weiter
    if (staerken[s] === 1 && zuordnung[s] !== 'neu' && bekannt.has(s) && !beantwortet.has(s)) { nachfrage = s; return; }
    schrittFertig(i);
  }

  /** Stelle auslassen: keine Stärke, wird beim Speichern nicht mitgespeichert */
  function auslassen(i: number) {
    // „Ganzer Bereich gleich“: Überspringen gilt für alle Stellen
    for (const t of gemeinsam && !zurUebersicht ? auswahl : [auswahl[i]]) { staerken[t] = null; arten[t] = []; }
    meldung = '';
    if (gemeinsam) { weiterZu('ende'); return; }
    schrittFertig(i);
  }

  function antworten(antwort: string) {
    if (nachfrage) { beantwortet.add(nachfrage); antwortVon[nachfrage] = antwort; }
    meldung = `Notiert: „${antwort}“. Die Beschwerde und ihr Verlauf bleiben erhalten.`;
    const i = auswahl.indexOf(nachfrage!);
    nachfrage = null;
    schrittFertig(i);
  }

  /** Körperseite aus dem Namen der Stelle („Rechtes Knie“ → rechts) */
  const seiteVon = (s: string) => (s.startsWith('Recht') ? 'rechts' : s.startsWith('Link') ? 'links' : 'mittig');

  function speichern() {
    // Je Stelle einen Schmerzeintrag speichern. Gibt es zur Stelle noch keine Beschwerde,
    // wird sie einmalig angelegt – Beschwerden bleiben dauerhaft bestehen (auch bei 1/10).
    if (zeitFehler) { meldung = zeitFehler; return; }
    const z = zeitpunkt ?? { ereignis: jetztIso() };
    // Übersprungene Stellen (ohne Stärke) werden nicht gespeichert
    const fertig = auswahl.filter((s) => staerken[s] !== null && staerken[s] !== undefined);
    if (!fertig.length) { meldung = 'Alle Stellen wurden übersprungen – es gibt nichts zu speichern. Tippe bei einer Stelle auf „Ändern“.'; return; }
    for (const s of fertig) {
      const zu = zuordnung[s];
      const id = zu && zu !== 'neu' ? zu
        : (zu !== 'neu' && beschwerden.find((x) => x.stelle === s)?.id)
          || neu('beschwerde', { bezeichnung: neuName[s] || s, stelle: s, seite: seiteVon(s) }).id;
      neu('schmerz', {
        beschwerde: id, stelle: s, genauer: genauer[s] ?? [], staerke: staerken[s]!,
        ...(arten[s]?.length ? { arten: arten[s] } : {}),        // Schmerzarten, falls gewählt
        ...punkt3dZu([s, ...(genauer[s] ?? [])]),                // genauer Ort im 3D-Kopf, falls gesetzt
        ...(text.trim() ? { notiz: text.trim() } : {}),          // Notiz nur, wenn geschrieben
        ...(begleit.length ? { begleit } : {}),                  // Beeinträchtigungen, falls angegeben
        ...(antwortVon[s] ? { antwort: antwortVon[s] } : {}),    // Antwort auf die Nachfrage bei 1/10
        ...(z.zeit ? { zeit: z.zeit } : {}),                     // ungefähre Zeitangabe beim Nachtrag
      }, { ereignis: z.ereignis });
    }
    meldung = `✓ ${fertig.length} ${fertig.length === 1 ? 'Eintrag' : 'Einträge'} gespeichert.`;
    auswahl = []; genauer = {}; staerken = {}; arten = {}; text = ''; begleit = []; zeitpunkt = null;
    zuordnung = {}; neuName = {}; gewaehlteB = []; gemeinsam = null; zurUebersicht = false;
    weg = 'rest'; // nach dem Speichern geht es weiter: Befinden, Medikament, Auslöser, Notiz
    abschnitt = 'wahl';
  }
  // Sprung aus der Schnell-Seite einmalig übernehmen (erst hier, wenn alle Zustände angelegt sind)
  sprungUebernehmen();
</script>

<!-- Esc schließt die Rückfrage „Gehört das dazu?“ -->
<svelte:window onkeydown={(e) => { if (e.key === 'Escape') { if (zuordnungsFrage) zuordnungsFrage = null; if (bereichFrage) bereichFrage = false; } }} />

<div class="seite">
  {#if abschnitt === 'wahl' && weg === 'start'}
    <!-- Zuerst nur: Alter oder neuer Schmerz? Danach geht es weiter (Wunsch 22.11.2026) -->
    <header class="doku-kopf">
      <div class="hilfe-ecke-platz"><HilfeKnopf ecke /></div>
      <h1>Was tut weh?</h1>
      <p class="leise">{datumHeute}</p>
    </header>
    {#if meldung}<p class="meldung" role="status">{meldung}</p>{/if}
    <div class="wege" in:fade={{ duration: 200 }}>
      <button class="weg" disabled={!beschwerden.length} onclick={() => { weg = 'verlauf'; meldung = ''; window.scrollTo({ top: 0 }); }}>
        <span class="symbol" aria-hidden="true">📈</span><b>Alter Schmerz</b>
        <small>{beschwerden.length ? `bekannt – Verlauf weiterführen (${sichtbareBekannte.length}${ruhendeBekannte.length ? ` + ${ruhendeBekannte.length} ruhend` : ''})` : 'noch keiner eingetragen'}</small>
      </button>
      <button class="weg neu" onclick={() => { weg = 'neu'; meldung = ''; window.scrollTo({ top: 0 }); }}>
        <span class="symbol" aria-hidden="true">＋</span><b>Neuer Schmerz</b><small>Stelle an der Figur wählen</small>
      </button>
    </div>
    <button class="kopfknopf" onclick={() => { dokuStart.modus = 'kopf'; sprungUebernehmen(); }}>🧠 Kopfschmerzen<small>direkt zu Kopf und Gehirn</small></button>
    <button class="ohne-schmerz" onclick={() => { weg = 'rest'; meldung = ''; window.scrollTo({ top: 0 }); }}>Heute kein Schmerz – weiter →</button>

  {:else if abschnitt === 'wahl' && weg === 'rest'}
    {#if meldung}<p class="meldung" role="status">{meldung}</p>{/if}
    <Start weiter={sprungUebernehmen} ohneSchmerz schmerzEintragen={() => { weg = 'start'; meldung = ''; window.scrollTo({ top: 0 }); }} />

  {:else if abschnitt === 'wahl' && weg === 'verlauf'}
    <header><h1>Bekannter Schmerz</h1><p class="leise">Tippe an, was du neu bewerten möchtest – mehrere sind möglich.</p></header>
    <div class="schritt" in:fade={{ duration: 200 }}>
      <ul class="vorige bekannt">
        {#each sichtbareBekannte as b (b.id)}
          {@const l = letzterVon(b.id)}
          <li class="mit-weg"><button class:an={gewaehlteB.includes(b.id)} aria-pressed={gewaehlteB.includes(b.id)}
                onclick={() => (gewaehlteB = gewaehlteB.includes(b.id) ? gewaehlteB.filter((x) => x !== b.id) : [...gewaehlteB, b.id])}>
            <Stellenbild stelle={b.stelle} klein />
            <span><b>{b.bezeichnung}</b>{#if b.bezeichnung !== b.stelle}<small> · {b.stelle}</small>{/if}<br />
              <small>{l ? `zuletzt ${l.staerke}/10${l.arten?.length ? ' · ' + l.arten.join(', ') : ''} · ${datum(l.ereignis)}` : 'noch kein Wert'}</small></span>
          </button>
          <button class="schmerz-weg" aria-label="{b.bezeichnung} nicht mehr verfolgen" title="Nicht mehr verfolgen" onclick={() => setzeAusgeblendet(b.id, true)}>✕</button></li>
        {/each}
      </ul>
      {#if !sichtbareBekannte.length && ruhendeBekannte.length}
        <p class="leise">In den letzten {RUHE_TAGE} Tagen hast du keinen Schmerz eingetragen.</p>
      {/if}
      {#if ruhendeBekannte.length}
        <!-- Ruhende Beschwerden: weiter antippbar – ein neuer Wert holt sie in die Liste zurück -->
        <button class="mini-link" aria-expanded={ruhendOffen || !sichtbareBekannte.length} onclick={() => (ruhendOffen = !ruhendOffen)}>
          {ruhendOffen || !sichtbareBekannte.length ? '▴' : '▾'} Länger als {RUHE_TAGE} Tage ohne Eintrag ({ruhendeBekannte.length})
        </button>
        {#if ruhendOffen || !sichtbareBekannte.length}
          <ul class="vorige bekannt ruhend">
            {#each ruhendeBekannte as b (b.id)}
              {@const l = letzterVon(b.id)}
              <li class="mit-weg"><button class:an={gewaehlteB.includes(b.id)} aria-pressed={gewaehlteB.includes(b.id)}
                    onclick={() => (gewaehlteB = gewaehlteB.includes(b.id) ? gewaehlteB.filter((x) => x !== b.id) : [...gewaehlteB, b.id])}>
                <Stellenbild stelle={b.stelle} klein />
                <span><b>{b.bezeichnung}</b>{#if b.bezeichnung !== b.stelle}<small> · {b.stelle}</small>{/if}<br />
                  <small>{l ? `zuletzt ${l.staerke}/10 · ${datum(l.ereignis)}` : 'noch kein Wert'}</small></span>
              </button>
              <button class="schmerz-weg" aria-label="{b.bezeichnung} nicht mehr verfolgen" title="Nicht mehr verfolgen" onclick={() => setzeAusgeblendet(b.id, true)}>✕</button></li>
            {/each}
          </ul>
        {/if}
      {/if}
      {#if versteckteBekannte.length}
        <button class="mini-link" aria-expanded={verstecktOffen} onclick={() => (verstecktOffen = !verstecktOffen)}>
          {verstecktOffen ? '▴' : '▾'} Nicht mehr verfolgt ({versteckteBekannte.length})
        </button>
        {#if verstecktOffen}
          <div class="versteckt">
            {#each versteckteBekannte as b (b.id)}<button class="chip" onclick={() => setzeAusgeblendet(b.id, false)}>↩ {b.bezeichnung}</button>{/each}
          </div>
        {/if}
      {/if}
      {#if meldung}<p class="meldung" role="status">{meldung}</p>{/if}
      <div class="unten">
        <button class="zweit" onclick={() => { weg = 'start'; gewaehlteB = []; meldung = ''; }}>← Zurück</button>
        <button class="haupt" onclick={bekannteWeiter}>Weiter{gewaehlteB.length ? ` (${gewaehlteB.length})` : ''} →</button>
      </div>
    </div>

  {:else if abschnitt === 'wahl'}
    <header><h1>Neuer Schmerz</h1><p class="leise">Wo tut es weh?</p></header>
    <div class="raster" in:fade={{ duration: 200 }}>
      <section class="karte"><Koerpergrafik bind:auswahl /></section>
      <section class="rechts">
        <div class="karte">
          <strong>Gewählt</strong>
          {#if auswahl.length === 0}
            <p class="leise">Noch nichts. Tippe auf die Figur – mehrere Stellen sind möglich.</p>
          {:else}
            <ul class="chips">
              {#each auswahl as s (s)}
                <li><span>{s}</span><button aria-label="{s} entfernen" onclick={() => (auswahl = auswahl.filter((x) => x !== s))}>✕</button></li>
              {/each}
            </ul>
          {/if}
        </div>
        {#if meldung}<p class="meldung" role="status">{meldung}</p>{/if}
        <button class="haupt breit" onclick={neueWeiter}>
          Weiter{auswahl.length ? ` (${auswahl.length} ${auswahl.length === 1 ? 'Stelle' : 'Stellen'})` : ''} →
        </button>
        <button class="zweit breit" onclick={() => { weg = 'start'; auswahl = []; meldung = ''; }}>← Zurück</button>
      </section>
    </div>

  {:else if typeof abschnitt === 'number'}
    {@const s = auswahl[abschnitt]}
    {@const zone = zoneZu(s)}
    {#key abschnitt}
      <div class="schritt" in:fade={{ duration: 220 }}>
        <!-- Kopf mit kleinem Bild: Welche Stelle ist gerade dran? -->
        <header class="stellenkopf">
          <div>
            {#if gemeinsam}
              <p class="leise">Alle {auswahl.length} Stellen gleich</p>
              <h1>Ganzer Bereich</h1>
              <p class="leise klein">{auswahl.map(titel).join(' · ')}</p>
              <button class="link" onclick={() => (gemeinsam = false)}>Doch jede Stelle einzeln bewerten</button>
            {:else}
              <p class="leise">Stelle {abschnitt + 1} von {auswahl.length}</p>
              <h1>{titel(s)}</h1>
              {#if titel(s) !== s}<p class="leise">{s}</p>{/if}
            {/if}
          </div>
        </header>
        <div class="raster">
          <!-- Kopf: zusätzlich das drehbare 3D-Modell mit Gehirn -->
          {#if !gemeinsam && (s === 'Kopf' || s === 'Hinterkopf' || s.startsWith('Kopf: '))}
            <section class="karte">
              <strong>Wo genau im Kopf?</strong><span class="leise zusatz">3D-Modell, freiwillig</span>
              <Kopf3D bind:auswahl={() => genauer[s] ?? [], (v) => (genauer[s] = v)} />
            </section>
          {/if}
          {#if !gemeinsam && zone?.zoom}
            <section class="karte">
              <strong>Genauer?</strong><span class="leise zusatz">freiwillig</span>
              <Koerpergrafik bind:auswahl={() => genauer[s] ?? [], (v) => (genauer[s] = v)} start={ansichtZu(zone)} />
              {#if genauer[s]?.length}<p class="leise">Gewählt: {genauer[s].join(', ')}</p>{/if}
            </section>
          {/if}
          <section class="karte">
            {#if letzter(s)}
              {@const l = letzter(s)!}
              <!-- Vergleich mit dem letzten Eintrag -->
              <p class="vorher">Letztes Mal ({datum(l.ereignis)}): <strong>{l.staerke}/10</strong>{l.arten?.length ? ' · ' + l.arten.join(', ') : ''}<br />
                <small>Hat sich etwas verändert? Dann ändere die Werte – sonst „Unverändert“.</small></p>
            {/if}
            <!-- Zeichnung der Stelle direkt neben der Abfrage -->
            <div class="mit-bild">
              <Stellenbild stelle={s} hoehe={220} />
              <div class="abfrage">
                <Regler art="schmerz" frage="Wie stark sind die Schmerzen?" bind:wert={staerken[s]} smileyGroesse={80} />
                <SchmerzArt bind:gewaehlt={() => arten[s] ?? [], (v) => (arten[s] = v)} />
              </div>
            </div>
            <!-- Foto: wird immer angeboten, fällt in Orange auf und landet im Verlauf -->
            <div class="fotozeile">
              <button class="fotoknopf" onclick={() => (fotoOffen = fotoOffen === s ? null : s)} aria-expanded={fotoOffen === s}>
                {#if fotoAnzahl[s]}✓ {fotoAnzahl[s] === 1 ? '1 Foto gespeichert' : fotoAnzahl[s] + ' Fotos gespeichert'} · noch eins?{:else}📷 Foto aufnehmen (freiwillig){/if}
              </button>
            </div>
            {#if fotoOffen === s}
              <div class="fotofeld" transition:fade={{ duration: 150 }}>
                <p class="leise klein">Das Foto wird mit Datum und Stelle gespeichert und erscheint im Verlauf.
                  Du kannst mehrere Fotos nacheinander aufnehmen.</p>
                <!-- Zuordnung mitgeben, damit das Foto im Report zur richtigen Beschwerde zählt -->
                <FotoAufnahme stelle={[s, ...(genauer[s] ?? [])].join(', ')}
                  beschwerde={zuordnung[s] && zuordnung[s] !== 'neu' ? zuordnung[s] : (zuordnung[s] === 'neu' ? '' : beschwerden.find((b) => b.stelle === s)?.id ?? '')}
                  gespeichert={() => (fotoAnzahl[s] = (fotoAnzahl[s] ?? 0) + 1)} />
              </div>
            {/if}
          </section>
        </div>
        {#if meldung}<p class="meldung" role="status">{meldung}</p>{/if}
        <div class="unten">
          <button class="zweit" onclick={() => {
            if (zurUebersicht) { zurUebersicht = false; weiterZu('ende'); return; } // kam von „Ändern“
            if (abschnitt === 0) { zuordnung = {}; neuName = {}; gemeinsam = null; }
            weiterZu(abschnitt === 0 ? 'wahl' : (abschnitt as number) - 1); }}>← Zurück</button>
          <!-- Stelle auslassen, z. B. wenn sie aus Versehen angetippt wurde -->
          {#if letzter(s)}<button class="zweit" onclick={() => unveraendert(abschnitt as number)}>Unverändert</button>{/if}
          <button class="zweit" onclick={() => auslassen(abschnitt as number)}>Überspringen</button>
          <button class="haupt" onclick={() => naechste(abschnitt as number)}>
            {zurUebersicht ? 'Zur Übersicht →' : (abschnitt as number) + 1 < auswahl.length && !gemeinsam ? 'Nächste Stelle →' : 'Weiter →'}
          </button>
        </div>
      </div>
    {/key}

  {:else}
    <header><h1>Zusammenfassung</h1></header>
    <div class="schritt" in:fade={{ duration: 220 }}>
      <ul class="liste">
        {#each auswahl as s, i (s)}
          <li class="karte"><Stellenbild stelle={s} klein /><span>{#if titel(s) !== s}<b>{titel(s)}</b><br />{/if}{anzeige(s)}{#if arten[s]?.length}<br /><small class="leise">{arten[s].join(', ')}</small>{/if}</span>{#if staerken[s] === null || staerken[s] === undefined}<em class="leise">übersprungen</em>{:else}<strong>{staerken[s]}/10</strong>{/if}
            <button class="klein" onclick={() => aendern(i)}>Ändern</button></li>
        {/each}
      </ul>
      <!-- Beeinträchtigungen: gelten für den ganzen Eintrag, nicht für eine einzelne Stelle -->
      <div class="karte"><Begleitung bind:gewaehlt={begleit} stellen={auswahl.flatMap((s) => [s, ...(genauer[s] ?? [])])} /></div>
      <label class="karte freitext">
        <span>Notiz (freiwillig)</span>
        <textarea bind:value={text} rows="3" placeholder="z. B. nach dem Treppensteigen"></textarea>
      </label>
      <div class="karte"><strong>Wann war das?</strong>
        <Zeitwahl bind:wert={zeitpunkt} bind:fehler={zeitFehler} /></div>
      <div class="karte"><strong>Foto (freiwillig)</strong>
        <FotoAufnahme stelle={auswahl.join(', ')} /></div>
      {#if meldung}<p class="meldung" role="status">{meldung}</p>{/if}
      <div class="unten">
        <button class="zweit" onclick={() => weiterZu(gemeinsam ? 0 : auswahl.length - 1)}>← Zurück</button>
        <button class="haupt" onclick={speichern}>Speichern</button>
      </div>
    </div>
  {/if}
</div>

<!-- Neuer Schmerz an einer Stelle, für die es schon eine Beschwerde gibt: dazugehörig oder etwas Neues? -->
{#if zuordnungsFrage}
  {@const s = zuordnungsFrage}
  <div class="schleier" transition:fade={{ duration: 150 }}>
    <div class="dialog karte" role="dialog" aria-modal="true" aria-labelledby="zf-titel" transition:scale={{ start: 0.96, duration: 180 }}>
      <h2 id="zf-titel">{s}: Gehört das zu einer bekannten Beschwerde?</h2>
      <p class="leise">An dieser Stelle gibt es schon einen Verlauf. Gehört der neue Schmerz dazu – oder ist es etwas anderes?</p>
      <div class="antworten">
        {#each passende(s) as b (b.id)}
          {@const l = letzterVon(b.id)}
          <button class="zweit" onclick={() => zuordnen(s, b.id)}>Ja, zu „{b.bezeichnung}“{l ? ` (zuletzt ${l.staerke}/10)` : ''}</button>
        {/each}
      </div>
      <div class="neuname">
        <label for="zf-name">Nein, etwas anderes – Name (freiwillig):</label>
        <input id="zf-name" bind:value={nameEingabe} placeholder="z. B. {s} – Sport"
               onkeydown={(e) => { if (e.key === 'Enter') zuordnen(s, 'neu'); }} />
        <button class="haupt" onclick={() => zuordnen(s, 'neu')}>Als neue Beschwerde anlegen</button>
      </div>
      <button class="link" onclick={() => (zuordnungsFrage = null)}>Abbrechen</button>
    </div>
  </div>
{/if}

<!-- Mehrere Stellen: ganzer Bereich gleich oder jede anders? -->
{#if bereichFrage}
  <div class="schleier" transition:fade={{ duration: 150 }} role="presentation" onclick={(e) => { if (e.target === e.currentTarget) bereichFrage = false; }}>
    <div class="dialog karte" role="dialog" aria-modal="true" aria-labelledby="bf-titel" transition:scale={{ start: 0.96, duration: 180 }}>
      <h2 id="bf-titel">{auswahl.length} Stellen gewählt</h2>
      <p>Schmerzt der ganze Bereich gleich – oder jede Stelle anders?</p>
      <div class="antworten">
        <button class="zweit" onclick={() => bereichAntwort(true)}>Ganzer Bereich gleich<br /><small>einmal Stärke und Art für alle</small></button>
        <button class="zweit" onclick={() => bereichAntwort(false)}>Jede Stelle anders<br /><small>nacheinander eintragen</small></button>
      </div>
      <button class="link" onclick={() => (bereichFrage = false)}>Abbrechen</button>
    </div>
  </div>
{/if}

<!-- Nachfrage bei 1/10 = „Keine Schmerzen“ (Abschnitt 9) – als eingebetteter Dialog -->
{#if nachfrage}
  <div class="schleier" transition:fade={{ duration: 150 }}>
    <div class="dialog karte" role="dialog" aria-modal="true" aria-labelledby="nf-titel" transition:scale={{ start: 0.96, duration: 180 }}>
      <h2 id="nf-titel">{nachfrage}: Keine Schmerzen (1 von 10)</h2>
      <p>Sind die Beschwerden dauerhaft verschwunden oder sind sie aktuell lediglich nicht vorhanden?</p>
      <div class="antworten">
        {#each ['Aktuell keine Schmerzen', 'Beschwerden dauerhaft verschwunden', 'Beschwerden treten zeitweise auf', 'Kann ich nicht beurteilen'] as a}
          <button class="zweit" onclick={() => antworten(a)}>{a}</button>
        {/each}
      </div>
    </div>
  </div>
{/if}

<style>
  /* Startansicht: zwei große Knöpfe (22.11.2026) */
  .doku-kopf { position: relative; display: grid; gap: 2px; justify-items: center; }
  .doku-kopf h1 { margin: 0; padding: 0 66px; }
  .doku-kopf p { margin: 0; }
  .doku-kopf .hilfe-ecke-platz { position: absolute; top: 0; right: 0; }
  .wege { display: grid; gap: 12px; width: 100%; max-width: 640px; margin: 0 auto; }
  @media (min-width: 600px) { .wege { grid-template-columns: 1fr 1fr; } }
  .weg { display: grid; gap: 4px; justify-items: center; padding: 22px 14px; border-radius: 18px; cursor: pointer; font: inherit; color: var(--text);
    background: var(--karte); border: 2px solid color-mix(in srgb, var(--akzent) 70%, transparent); box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06); }
  .weg.neu { border-color: color-mix(in srgb, var(--blau) 55%, transparent); }
  .weg:disabled { opacity: 0.5; cursor: default; }
  .weg .symbol { font-size: 1.8rem; line-height: 1; }
  .weg b { font-size: 1.2rem; }
  .weg small { color: var(--leise); }
  .kopfknopf { display: grid; gap: 2px; justify-items: center; min-height: 52px; width: min(100%, 300px); margin: 0 auto; padding: 8px 16px; border-radius: 16px;
    cursor: pointer; font: inherit; font-weight: 600; color: var(--text);
    background: color-mix(in srgb, #9b7fd1 22%, var(--karte)); border: 1.5px solid color-mix(in srgb, #9b7fd1 55%, transparent); }
  .kopfknopf small { font-weight: 400; font-size: 0.78rem; color: var(--leise); }
  .ohne-schmerz { min-height: 48px; margin: 0 auto; padding: 0 18px; border-radius: 999px; cursor: pointer; font: inherit; color: var(--blau);
    background: transparent; border: 1.5px solid color-mix(in srgb, var(--blau) 45%, transparent); }
  /* Liste „Alter Schmerz“ mit ✕ */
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
  .neuname { display: grid; gap: 6px; margin-top: 12px; padding-top: 12px; border-top: 1px solid color-mix(in srgb, var(--leise) 25%, transparent); }
  .neuname input { min-height: 48px; border-radius: 12px; padding: 0 12px; font: inherit; color: var(--text);
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); }
  .link { background: none; border: none; color: var(--blau); cursor: pointer; font: inherit; min-height: 44px; margin-top: 4px; }

  /* Foto-Angebot: Orange als Gegenfarbe zum Grün der App – fällt auf, ohne zu drängen */
  .fotozeile { display: flex; justify-content: center; margin-top: 10px; }
  .fotoknopf {
    min-height: 44px; padding: 0 14px; border-radius: 12px; cursor: pointer; font: inherit; font-weight: 500;
    color: #B45309; background: transparent; border: 1.5px solid currentColor;
  }
  .fotoknopf:hover { background: color-mix(in srgb, #B45309 10%, transparent); }
  .fotoknopf:active { transform: scale(0.98); }
  :global([data-dunkel='ja']) .fotoknopf { color: #F0A552; }
  .fotofeld { margin-top: 10px; border-top: 1px solid color-mix(in srgb, var(--leise) 25%, transparent); padding-top: 10px; }
  .fotofeld .klein { font-size: 0.85rem; margin: 0 0 8px; }

  .stellenkopf { display: flex; justify-content: center; align-items: center; gap: 14px; }
  .stellenkopf h1 { margin: 0; }
  /* Mittig (Wunsch 20.11.2026): kleine Figur oben in der Mitte, Frage darunter */
  .mit-bild { display: flex; flex-direction: column; align-items: center; gap: 10px; }
  .mit-bild .abfrage { width: 100%; min-width: 0; }
  @media (max-width: 560px) { .mit-bild { gap: 8px; } }
  /* minmax(0, 1fr): Spalten dürfen schmaler werden als ihr breitester Inhalt – sonst wird die Seite am Handy zu breit */
  .raster { display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr); }
  /* Ab Tabletbreite: Figur links, Eingaben rechts */
  @media (min-width: 900px) { .raster { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; } }
  .rechts, .schritt { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); min-width: 0; }
  .unten { flex-wrap: wrap; }
  .chips { list-style: none; padding: 0; margin: 8px 0 0; display: flex; justify-content: center; flex-wrap: wrap; gap: 6px; }
  .chips li { display: flex; justify-content: center; align-items: center; gap: 2px; padding-left: 12px; border-radius: 999px;
    background: color-mix(in srgb, var(--akzent) 25%, transparent); }
  .chips button { min-width: 44px; min-height: 40px; border: none; background: none; color: var(--leise); cursor: pointer; }
  .liste { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
  .liste li { display: flex; justify-content: center; align-items: center; gap: 12px; }
  .liste li span { flex: 1; }
  .klein { min-height: 44px; padding: 0 12px; border-radius: 12px; border: 1px solid var(--blau); color: var(--blau); background: none; cursor: pointer; }
  .unten { display: flex; gap: 10px; justify-content: center; }
  .freitext { display: grid; gap: 6px; }
  .freitext span { color: var(--leise); font-size: 0.9rem; }
  textarea {
    width: 100%; box-sizing: border-box; border-radius: 12px; padding: 10px; font: inherit; color: var(--text);
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent);
  }
  .meldung { margin: 0; font-weight: 600; }
  /* Zahlenreihe blinkt kurz, wenn die Stärke fehlt */
  :global(.regler.blinken) { animation: reiheBlinken .5s ease-in-out 3; border-radius: 12px; }
  @keyframes reiheBlinken { 0%, 100% { box-shadow: 0 0 0 0 transparent; } 50% { box-shadow: 0 0 0 4px #E2A36A; background: color-mix(in srgb, #E2A36A 18%, transparent); } }
  @media (prefers-reduced-motion: reduce) { :global(.regler.blinken) { animation: none; box-shadow: 0 0 0 3px #E2A36A; } }
  .schleier { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.4); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 20; }
  .dialog { max-width: 460px; width: 100%; }
  .dialog h2 { margin-top: 0; }
  .antworten { display: grid; gap: 8px; }
  /* Liste „Bekannter Schmerz“ */
  .vorige { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .vorige button { width: 100%; display: flex; align-items: center; justify-content: center; gap: 10px; text-align: left; min-height: 56px; padding: 6px 10px;
    border-radius: 12px; cursor: pointer; font: inherit; color: var(--text); background: transparent; border: 1.5px solid color-mix(in srgb, var(--leise) 40%, transparent); }
  .vorige button.an { background: color-mix(in srgb, var(--blau) 22%, white); border-color: var(--blau); }
  .vorige small { color: var(--leise); }
  .vorige.bekannt { margin-inline: auto; }
  .vorige.ruhend li > button:first-child { opacity: 0.8; }
  .vorher { margin: 0 0 10px; padding: 8px 12px; border-radius: 10px; background: color-mix(in srgb, var(--blau) 15%, white); color: #2E3A44; }
</style>
