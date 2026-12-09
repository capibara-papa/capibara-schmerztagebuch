<!--
  Start.svelte – „Dein Tag“: freundliche Begrüßung und alles für die schnelle Notiz unterwegs.
  Ziel (Wunsch 18.11.2026): in wenigen Sekunden eintragen – auf dem Klo, im Bus, in der Warteschlange.
  Aufbau (alles mittig, kompakt, Wichtigstes oben):
    1. Begrüßung mit Namen, Datum und Gedanke des Tages
    2. Befinden: zwei Reihen 1 … 10 (Seele, Körper) – zwei Tipps, dann wird automatisch gespeichert
       (mit „Rückgängig“). Gewicht und Nachtragen nur bei Bedarf aufklappen.
    3. Schmerzen: bekannte Beschwerden als Kacheln – Kachel tippen, Stärke tippen, fertig.
       Neue Stelle → Dokumentation (Körperfigur).
    4. Medikament genommen: bekannte Medikamente als Knöpfe (ein Tipp).
    5. Was war heute los? Mögliche Auslöser als Kacheln (Tipp = festhalten, nochmal = zurücknehmen).
    6. Kurz notieren: ein Satz, auch per Diktat – ins Tagebuch oder als Frage an den Arzt (erscheint im Report).
    7. „Heute ist alles gut“, Tagesfigur (aufklappbar), Hilfe.
  Regeln wie bisher: keine Vorauswahl, fehlende Werte werden nie gespeichert, nichts wird gelöscht
  („Rückgängig“ markiert den Eintrag als irrtümlich – er bleibt nachvollziehbar erhalten).
-->
<script lang="ts">
  import { fade, slide } from 'svelte/transition';
  import Schnellwahl from '../komponenten/Schnellwahl.svelte';
  import Smiley from '../komponenten/Smiley.svelte';
  import { farbe, stimmung } from '../design/skalen';
  import { einstellungen } from '../einstellungen.svelte';
  import { befindlichkeiten, beschwerden, schmerzEintraege } from '../daten/beispiel';
  import { ausloeser, arztfragen, arztfrageAbhaken } from '../daten/speicher.svelte';
  import { entwurf, dokuStart } from '../entwurf.svelte';
  import { neu, jetztIso, alsIrrtuemlichMarkieren } from '../daten/speicher.svelte';
  import { gewichte, anamnese } from '../anamnese.svelte';
  import Tagesfigur from '../komponenten/Tagesfigur.svelte';
  import GewichtRad from '../komponenten/GewichtRad.svelte';
  import Zeitwahl from '../komponenten/Zeitwahl.svelte';
  import HilfeKnopf from '../komponenten/HilfeKnopf.svelte';
  import AllesGut from '../komponenten/AllesGut.svelte';
  import { istHeute, wannKurz as wann, type ZeitWert } from '../daten/zeit';
  import MedikamentKarte from '../komponenten/MedikamentKarte.svelte';

  // Seit 20.11.2026 steckt diese Schnell-Seite in der „Doku“ (die erste Seite „Hallo“ begrüßt nur).
  // ohneSchmerz (22.11.2026): Die Doku fragt zuerst „Alter / Neuer Schmerz“ – hier dann nur noch der Rest
  interface Props { weiter: () => void; bekannte?: () => void; ohneSchmerz?: boolean; schmerzEintragen?: () => void }
  let { weiter, bekannte, ohneSchmerz = false, schmerzEintragen }: Props = $props();

  // ---------- Begrüßung ----------
  const jetzt = new Date();
  const datumHeute = jetzt.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });



  // ---------- Rückmeldung mit „Rückgängig“ ----------
  let meldung: { text: string; ids: string[]; zurueck?: () => void } | null = $state(null);
  let meldungUhr: ReturnType<typeof setTimeout> | undefined;
  function melden(text: string, ids: string[], zurueck?: () => void) {
    clearTimeout(meldungUhr);
    meldung = { text, ids, zurueck };
    meldungUhr = setTimeout(() => (meldung = null), 6000);
  }
  function rueckgaengig() {
    if (!meldung) return;
    meldung.zurueck?.();
    for (const id of meldung.ids) alsIrrtuemlichMarkieren(id, 'Direkt nach dem Eintragen rückgängig gemacht');
    clearTimeout(meldungUhr);
    meldung = { text: '↩ Rückgängig gemacht', ids: [] };
    meldungUhr = setTimeout(() => (meldung = null), 2500);
  }

  // ---------- Befinden ----------
  const heuteBefinden = $derived(befindlichkeiten.filter((b) => istHeute(b.ereignis)).at(-1));
  const tagEingetragen = $derived(befindlichkeiten.some((b) => b.art === 'tag' && istHeute(b.ereignis)));
  let nochmal = $state(false);          // „Wie geht es dir jetzt?“ obwohl heute schon eingetragen
  let gewichtOffen = $state(false);
  let zeitOffen = $state(false);
  let gewichtHeute: number | null = $state(null);
  let zeitpunkt: ZeitWert | null = $state(null);
  let zeitFehler = $state('');
  let hinweis = $state('');
  let schwer = $state(false);           // nach dem Speichern eines sehr schlechten Werts Hilfe-Hinweis stehen lassen
  const letztesGewicht = $derived(gewichte.at(-1)?.kg ?? anamnese.gewichtKg ?? null);
  const befindenZeigen = $derived(!tagEingetragen || nochmal);
  // Mit aufgeklapptem Gewicht/Nachtrag wird nicht automatisch gespeichert, sondern per Knopf
  const mitExtras = $derived(gewichtOffen || zeitOffen);
  const schwererMoment = $derived((entwurf.geistig ?? 0) >= 9 || schwer);

  function befindenGetippt() {
    hinweis = '';
    if (!mitExtras && entwurf.geistig !== null && entwurf.koerperlich !== null) befindenSpeichern();
  }

  function befindenSpeichern() {
    if (entwurf.geistig === null || entwurf.koerperlich === null) { hinweis = 'Bitte tippe beide Reihen an – Seele und Körper.'; return; }
    if (zeitFehler) { hinweis = zeitFehler; return; }
    const z = zeitpunkt ?? { ereignis: jetztIso() };
    const e = neu('befinden', {
      art: tagEingetragen ? 'jetzt' : 'tag', geistig: entwurf.geistig, koerperlich: entwurf.koerperlich,
      ...(gewichtHeute !== null ? { gewicht: gewichtHeute } : {}), // Gewicht nur, wenn angegeben
      ...(z.zeit ? { zeit: z.zeit } : {}),                         // ungefähre Zeitangabe beim Nachtrag
    }, { ereignis: z.ereignis });
    melden(`✓ Gespeichert: Seele ${entwurf.geistig}, Körper ${entwurf.koerperlich}`, [e.id]);
    schwer = entwurf.geistig >= 9;
    entwurf.geistig = null; entwurf.koerperlich = null; entwurf.art = 'tag';
    gewichtHeute = null; zeitpunkt = null; gewichtOffen = false; zeitOffen = false; nochmal = false;
  }

  // ---------- Schmerzen: bekannte Beschwerden mit einem Tipp ----------
  const letzte = $derived(beschwerden.map((b) => {
    const e = schmerzEintraege.filter((x) => x.beschwerde === b.id).at(-1);
    return { ...b, letzter: e };
  }).sort((a, b) => (b.letzter?.ereignis ?? '').localeCompare(a.letzter?.ereignis ?? '')));
  let offeneBeschwerde: string | null = $state(null);
  let staerke: number | null = $state(null);
  let nachfrage = $state(false); // 1/10 bei bekannter Beschwerde: einmal kurz nachfragen
  const offen = $derived(letzte.find((x) => x.id === offeneBeschwerde));

  // Wunsch 19.11.2026: kleines ✕ an der Kachel, wenn ein Schmerz nicht weiter verfolgt werden soll.
  // Es wird nichts gelöscht – die Kachel verschwindet nur von der Startseite. Kommt ein neuer Eintrag dazu, ist sie wieder da.
  const ausgeblendet = (b: { id: string; letzter?: { ereignis: string } }) => {
    const seit = einstellungen.schmerzAusgeblendet?.[b.id];
    return !!seit && (b.letzter?.ereignis ?? '') <= seit;
  };
  const sichtbar = $derived(letzte.filter((b) => !ausgeblendet(b)));
  const versteckt = $derived(letzte.filter(ausgeblendet));
  let verstecktOffen = $state(false);

  function setzeAusgeblendet(id: string, an: boolean) {
    const liste = { ...(einstellungen.schmerzAusgeblendet ?? {}) };
    if (an) liste[id] = jetztIso(); else delete liste[id];
    einstellungen.schmerzAusgeblendet = liste;
  }
  function nichtVerfolgen(id: string, name: string) {
    setzeAusgeblendet(id, true);
    if (offeneBeschwerde === id) { offeneBeschwerde = null; staerke = null; nachfrage = false; }
    melden(`„${name}“ wird nicht mehr angezeigt`, [], () => setzeAusgeblendet(id, false));
  }
  function wiederVerfolgen(id: string, name: string) {
    setzeAusgeblendet(id, false);
    if (versteckt.length === 0) verstecktOffen = false;
    melden(`„${name}“ ist wieder da`, [], () => setzeAusgeblendet(id, true));
  }

  function beschwerdeAntippen(id: string) {
    offeneBeschwerde = offeneBeschwerde === id ? null : id;
    staerke = null; nachfrage = false;
  }

  function staerkeGetippt(w: number) {
    if (w === 1) { nachfrage = true; return; } // „Keine Schmerzen“ – dauerhaft weg oder gerade nicht?
    nachfrage = false;
    schmerzSpeichern(w);
  }

  function schmerzSpeichern(w: number, antwort?: string) {
    const b = offen;
    if (!b) return;
    const e = neu('schmerz', {
      beschwerde: b.id, stelle: b.stelle, genauer: b.letzter?.genauer ?? [], staerke: w,
      ...(antwort ? { antwort } : {}),
    }, { ereignis: jetztIso() });
    melden(`✓ ${b.bezeichnung}: ${w}/10 gespeichert`, [e.id]);
    offeneBeschwerde = null; staerke = null; nachfrage = false;
  }

  /** Zur Dokumentation: neue Stelle an der Figur oder eine bekannte Beschwerde genauer beschreiben */
  function zurNeuenStelle() { dokuStart.modus = 'neu'; dokuStart.beschwerde = null; weiter(); }
  /** Eigener Knopf für Kopfschmerzen: direkt zur Kopf-Seite mit dem 3D-Gehirn */
  function kopfschmerzen() { dokuStart.modus = 'kopf'; dokuStart.beschwerde = null; weiter(); }
  function genauerBeschreiben(id: string) { dokuStart.beschwerde = id; dokuStart.modus = null; weiter(); }

  // ---------- Kurz notieren ----------
  let notiz = $state('');
  function notizSpeichern() {
    const t = notiz.trim();
    if (!t) return;
    const e = neu('notiz', { text: t }, { ereignis: jetztIso() });
    melden('✓ Notiz im Tagebuch gespeichert', [e.id]);
    notiz = '';
  }

  // ---------- Was war heute los? (mögliche Auslöser – nur festhalten, nie bewerten) ----------
  const AUSLOESER_STANDARD = ['Schlecht geschlafen', 'Stress', 'Wetterwechsel', 'Viel Bildschirm', 'Wenig getrunken',
    'Wenig Bewegung', 'Viel Bewegung', 'Kaffee', 'Alkohol', 'Schweres Essen'];
  const ausloeserKnoepfe = $derived.by(() => {
    const liste = [...AUSLOESER_STANDARD];
    if (anamnese.geschlecht === 'weiblich' || einstellungen.figur === 'frau') liste.splice(4, 0, 'Periode');
    // Selbst eingetragene Auslöser kommen dazu (ohne Doppelte, Groß/klein egal)
    for (const a of ausloeser) if (!liste.some((x) => x.toLowerCase() === a.merkmal.toLowerCase())) liste.push(a.merkmal);
    return liste;
  });
  const heuteAusloeser = $derived(ausloeser.filter((a) => istHeute(a.ereignis)));
  const istHeuteGewaehlt = (m: string) => heuteAusloeser.some((a) => a.merkmal.toLowerCase() === m.toLowerCase());
  let ausloeserNeu = $state('');
  let ausloeserFeldOffen = $state(false);
  function ausloeserUmschalten(m: string) {
    const merkmal = m.trim();
    if (!merkmal) return;
    const vorhanden = heuteAusloeser.filter((a) => a.merkmal.toLowerCase() === merkmal.toLowerCase());
    if (vorhanden.length) {
      // Nochmal getippt: für heute zurücknehmen (bleibt als „irrtümlich“ nachvollziehbar)
      for (const a of vorhanden) alsIrrtuemlichMarkieren(a.id, 'Auslöser wieder abgewählt');
      melden(`○ ${merkmal} zurückgenommen`, []);
    } else {
      const e = neu('ausloeser', { merkmal }, { ereignis: jetztIso() });
      melden(`✓ ${merkmal} für heute notiert`, [e.id]);
    }
    ausloeserNeu = ''; ausloeserFeldOffen = false;
  }

  // ---------- Fragen an den Arzt ----------
  const offeneFragen = $derived(arztfragen.filter((f) => !f.erledigt));
  let fragenOffen = $state(false);
  function frageSpeichern() {
    const t = notiz.trim();
    if (!t) return;
    const e = neu('arztfrage', { text: t }, { ereignis: jetztIso() });
    melden('✓ Arztfrage gemerkt (steht im Report)', [e.id]);
    notiz = '';
  }

  // ---------- Tagesfigur ----------
  let figurOffen = $state(false);
  const heuteSchmerzen = $derived(schmerzEintraege.filter((s) => istHeute(s.ereignis)).length);

</script>

<div class="start">
  <!-- 1. Kopf der Doku – die warme Begrüßung steht auf der Seite „Hallo“ -->
  <header class="gruss">
    <!-- Hilfe & wichtige Nummern: Herz in der rechten oberen Ecke, bleibt innerhalb der Spalte -->
    <div class="hilfe-ecke-platz"><HilfeKnopf ecke /></div>
    <h1>Doku</h1>
    <p class="datum">{datumHeute}</p>
  </header>
  {#if ohneSchmerz && schmerzEintragen}
    <button class="zurueck-schmerz" onclick={schmerzEintragen}>🩹 Schmerz eintragen</button>
  {/if}

  <!-- 2. Befinden -->
  <section class="karte block">
    {#if befindenZeigen}
      <h2>{tagEingetragen ? 'Wie geht es dir jetzt?' : 'Wie geht es dir heute?'}</h2>
      <Schnellwahl art="befinden" titel="🧠 Seele & Kopf" bind:wert={entwurf.geistig} gewaehlt={befindenGetippt} />
      <Schnellwahl art="befinden" titel="💪 Körper" bind:wert={entwurf.koerperlich} gewaehlt={befindenGetippt} />
      <div class="extras">
        <button class="mini" class:an={gewichtOffen} aria-expanded={gewichtOffen} onclick={() => (gewichtOffen = !gewichtOffen)}>⚖ Gewicht</button>
        <button class="mini" class:an={zeitOffen} aria-expanded={zeitOffen} onclick={() => (zeitOffen = !zeitOffen)}>🕑 Nachtragen</button>
        {#if nochmal}<button class="mini" onclick={() => { nochmal = false; entwurf.geistig = null; entwurf.koerperlich = null; }}>Abbrechen</button>{/if}
      </div>
      {#if gewichtOffen}<div class="breite" transition:slide={{ duration: 180 }}><GewichtRad bind:wert={gewichtHeute} zuletzt={letztesGewicht} /></div>{/if}
      {#if zeitOffen}<div class="breite" transition:slide={{ duration: 180 }}><Zeitwahl bind:wert={zeitpunkt} bind:fehler={zeitFehler} /></div>{/if}
      {#if mitExtras}<button class="haupt breit" onclick={befindenSpeichern}>Speichern</button>{/if}
      {#if hinweis}<p class="hinweis" role="alert">{hinweis}</p>{/if}
    {:else}
      <!-- Heute schon eingetragen: nur eine Zeile, Neu-Einschätzen jederzeit möglich -->
      <div class="erledigt">
        <span>Heute: Seele <strong>{heuteBefinden?.geistig}</strong> · Körper <strong>{heuteBefinden?.koerperlich}</strong>
          <small class="leise">({wann(heuteBefinden?.ereignis)})</small></span>
        <button class="mini" onclick={() => (nochmal = true)}>Jetzt neu einschätzen</button>
      </div>
    {/if}
    {#if schwererMoment}
      <div class="sanft" transition:fade>
        <p>Das klingt nach einem sehr schweren Moment. Du musst das nicht allein tragen – es gibt Menschen, die dir zuhören, auch jetzt.</p>
        <HilfeKnopf klein />
      </div>
    {/if}
  </section>

  {#if !ohneSchmerz}
  <!-- 3. Schmerzen -->
  <section class="karte block">
    <h2>Was tut weh?</h2>
    <button class="kopfknopf" onclick={kopfschmerzen}>🧠 Kopfschmerzen<small>direkt zu Kopf und Gehirn</small></button>
    {#if letzte.length}
      <div class="kacheln">
        {#each sichtbar as b (b.id)}
          {@const w = b.letzter?.staerke ?? null}
          <div class="kachel-huelle">
            <button class="kachel" class:offen={offeneBeschwerde === b.id} aria-expanded={offeneBeschwerde === b.id}
                    onclick={() => beschwerdeAntippen(b.id)}>
              <Smiley stimmung={stimmung('schmerz', w)} farbe={farbe('schmerz', w, einstellungen.farbstaerke)} groesse={30} />
              <span class="name">{b.bezeichnung}</span>
              <small>{w ? `${w}/10 · ${wann(b.letzter?.ereignis)}` : 'noch kein Wert'}</small>
            </button>
            <button class="kachel-weg" aria-label={`${b.bezeichnung} nicht mehr verfolgen`} title="Nicht mehr verfolgen"
                    onclick={() => nichtVerfolgen(b.id, b.bezeichnung)}>✕</button>
          </div>
        {/each}
        <button class="kachel neu" onclick={zurNeuenStelle}><span class="plus">＋</span><span class="name">Andere Stelle</span><small>an der Figur wählen</small></button>
      </div>
      {#if bekannte && sichtbar.length}
        <button class="mini" onclick={bekannte}>📈 Mehrere genauer beschreiben (Art, Notiz …)</button>
      {/if}
      {#if versteckt.length}
        <button class="mini versteckt-knopf" aria-expanded={verstecktOffen} onclick={() => (verstecktOffen = !verstecktOffen)}>
          {verstecktOffen ? '▴' : '▾'} Nicht mehr verfolgt ({versteckt.length})
        </button>
        {#if verstecktOffen}
          <div class="versteckt" transition:slide={{ duration: 150 }}>
            {#each versteckt as b (b.id)}
              <button class="chip" onclick={() => wiederVerfolgen(b.id, b.bezeichnung)}>↩ {b.bezeichnung}</button>
            {/each}
            <p class="leise klein">Antippen holt die Kachel zurück. Alle Einträge bleiben im Tagebuch und im Bericht erhalten.</p>
          </div>
        {/if}
      {/if}
      {#if offen}
        <div class="staerke" transition:slide={{ duration: 180 }}>
          <strong>{offen.bezeichnung}: Wie stark gerade?</strong>
          <Schnellwahl art="schmerz" bind:wert={staerke} gewaehlt={staerkeGetippt} />
          {#if nachfrage}
            <p class="leise klein">Keine Schmerzen – schön! Ist es dauerhaft weg oder gerade nur nicht da?</p>
            <div class="antworten">
              {#each ['Aktuell keine Schmerzen', 'Beschwerden dauerhaft verschwunden', 'Beschwerden treten zeitweise auf', 'Kann ich nicht beurteilen'] as a}
                <button class="mini" onclick={() => schmerzSpeichern(1, a)}>{a}</button>
              {/each}
            </div>
          {/if}
          <button class="link" onclick={() => genauerBeschreiben(offen.id)}>Genauer beschreiben (Stelle, Art, Foto) →</button>
        </div>
      {/if}
    {:else}
      <p class="leise klein">Tippe an der Körperfigur an, wo es weh tut. Danach steht die Stelle hier als Kachel – beim nächsten Mal reichen dann zwei Tipps.</p>
      <button class="haupt breit" onclick={zurNeuenStelle}>Stelle an der Figur wählen →</button>
    {/if}
  </section>

  {/if}

  <!-- 4. Medikament genommen (eigener Baustein) -->
  <MedikamentKarte {melden} />

  <!-- 5. Was war heute los? -->
  <section class="karte block">
    <h2>Was war heute los?</h2>
    <div class="chips">
      {#each ausloeserKnoepfe as m (m)}
        <button class="chip" class:an={istHeuteGewaehlt(m)} aria-pressed={istHeuteGewaehlt(m)} onclick={() => ausloeserUmschalten(m)}>
          {istHeuteGewaehlt(m) ? '✓ ' : ''}{m}</button>
      {/each}
      <button class="chip neu" aria-expanded={ausloeserFeldOffen} onclick={() => (ausloeserFeldOffen = !ausloeserFeldOffen)}>＋ eigenes</button>
    </div>
    {#if ausloeserFeldOffen}
      <div class="eingabe" transition:slide={{ duration: 150 }}>
        <input bind:value={ausloeserNeu} placeholder="z. B. Lange Autofahrt" aria-label="Eigener Auslöser"
               onkeydown={(e) => { if (e.key === 'Enter') ausloeserUmschalten(ausloeserNeu); }} />
        <button class="haupt" disabled={!ausloeserNeu.trim()} onclick={() => ausloeserUmschalten(ausloeserNeu)}>Notieren</button>
      </div>
    {/if}
    <p class="leise klein">Nur zum Festhalten – im Report siehst du später, wie oft was vorkam.</p>
  </section>

  <!-- 6. Kurz notieren (Tagebuch) oder als Frage an den Arzt -->
  <section class="karte block">
    <h2>Kurz notieren</h2>
    <textarea class="notizfeld" bind:value={notiz} rows="2" placeholder="z. B. Kopfweh nach dem Kaffee"
              aria-label="Kurze Notiz oder Frage an den Arzt"
              onkeydown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) notizSpeichern(); }}></textarea>
    <div class="zwei">
      <button class="haupt" disabled={!notiz.trim()} onclick={notizSpeichern}>📓 Ins Tagebuch</button>
      <button class="zweit" disabled={!notiz.trim()} onclick={frageSpeichern}>❓ Arztfrage</button>
    </div>
    <p class="leise klein">🎤 Mit dem Mikrofon der Handy-Tastatur kannst du auch diktieren. Tagebuch bleibt privat, Arztfragen stehen im Report.</p>
    {#if offeneFragen.length}
      <button class="aufklapp" aria-expanded={fragenOffen} onclick={() => (fragenOffen = !fragenOffen)}>
        {fragenOffen ? '▾' : '▸'} {offeneFragen.length} {offeneFragen.length === 1 ? 'Frage' : 'Fragen'} für den Arzt gesammelt
      </button>
      {#if fragenOffen}
        <ul class="fragenliste" transition:slide={{ duration: 150 }}>
          {#each offeneFragen as f (f.id)}
            <li><span>{f.text}</span><button class="mini" onclick={() => arztfrageAbhaken(f)} title="Beim Termin besprochen">✓ besprochen</button></li>
          {/each}
        </ul>
      {/if}
    {/if}
  </section>

  <!-- 5. Guter Tag, Tagesfigur, Hilfe -->
  <AllesGut {weiter} tagErledigt={tagEingetragen} />

  {#if heuteBefinden || heuteSchmerzen}
    <button class="aufklapp" aria-expanded={figurOffen} onclick={() => (figurOffen = !figurOffen)}>
      {figurOffen ? '▾' : '▸'} Mein Tag als Figur
    </button>
    {#if figurOffen}<section class="karte tagesfigur" transition:slide={{ duration: 200 }}><Tagesfigur /></section>{/if}
  {/if}

</div>

<!-- Rückmeldung nach dem Speichern – unten über der Leiste, mit „Rückgängig“ -->
{#if meldung}
  <div class="toast" role="status" transition:fade={{ duration: 150 }}>
    <span>{meldung.text}</span>
    {#if meldung.ids.length || meldung.zurueck}<button onclick={rueckgaengig}>Rückgängig</button>{/if}
  </div>
{/if}

<style>
  /* Schmal und mittig: alles auf einen Blick, auch am Handy */
  .start { display: flex; flex-direction: column; gap: 12px; max-width: 600px; width: 100%; margin: 0 auto; text-align: center; }
  .start h2 { margin: 0; font-size: 1.05rem; font-weight: 600; }
  .block { display: grid; gap: 10px; justify-items: center; padding: 14px; }
  .breite { width: 100%; }

  .gruss { display: grid; gap: 2px; justify-items: center; margin: 0; position: relative; min-height: 58px; }
  .hilfe-ecke-platz { position: absolute; top: 0; right: 0; }
  /* Nur die Überschrift hält Abstand zum Herz (links genauso viel, damit sie mittig bleibt) */
  .gruss h1 { padding: 0 66px; }
  @media (max-width: 480px) { .gruss h1 { font-size: 1.4rem; } }
  .gruss h1 { font-size: 1.6rem; }
  .datum { margin: 0; color: var(--leise); font-size: 0.9rem; }

  .extras { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; }
  .mini {
    min-height: 40px; padding: 0 12px; border-radius: 999px; cursor: pointer; font: inherit; font-size: 0.88rem; color: var(--text);
    background: transparent; border: 1.5px solid color-mix(in srgb, var(--leise) 40%, transparent);
  }
  .mini.an { background: color-mix(in srgb, var(--akzent) 30%, transparent); border-color: var(--akzent); }
  .erledigt { display: flex; gap: 8px 12px; align-items: center; justify-content: center; flex-wrap: wrap; }
  .hinweis { color: #B3261E; margin: 0; font-weight: 500; }
  :global([data-dunkel='ja']) .hinweis { color: #F2B8B5; }
  .sanft { display: grid; gap: 8px; justify-items: center; padding: 10px; border-radius: 12px;
    background: color-mix(in srgb, #E3CB78 18%, var(--karte)); }
  .sanft p { margin: 0; }

  /* Beschwerde-Kacheln: klein, mittig, so viele nebeneinander wie passen */
  .kacheln { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; width: 100%; }
  .kachel {
    flex: 0 1 132px; min-height: 92px; display: grid; justify-items: center; align-content: center; gap: 2px; padding: 8px 6px;
    border-radius: 14px; cursor: pointer; font: inherit; color: var(--text); background: var(--hintergrund);
    border: 1.5px solid color-mix(in srgb, var(--leise) 25%, transparent);
  }
  .kachel.offen { border-color: var(--akzent); background: color-mix(in srgb, var(--akzent) 18%, var(--karte)); }
  .kachel .name { font-weight: 600; font-size: 0.9rem; line-height: 1.2; }
  .kachel small { font-size: 0.75rem; color: var(--leise); }
  .kachel.neu { color: var(--blau); border-style: dashed; }
  .zurueck-schmerz { min-height: 44px; margin: 0 auto; padding: 0 16px; border-radius: 999px; cursor: pointer; font: inherit; color: var(--text);
    background: transparent; border: 1.5px solid color-mix(in srgb, var(--leise) 40%, transparent); }
  /* Eigener Kopfschmerz-Knopf (Wunsch 21.11.2026) */
  .kopfknopf {
    display: grid; gap: 2px; justify-items: center; min-height: 56px; width: min(100%, 300px); padding: 8px 16px; border-radius: 16px; cursor: pointer;
    font: inherit; font-weight: 600; font-size: 1.05rem; color: var(--text);
    background: color-mix(in srgb, #9b7fd1 22%, var(--karte)); border: 1.5px solid color-mix(in srgb, #9b7fd1 55%, transparent);
  }
  .kopfknopf small { font-weight: 400; font-size: 0.78rem; color: var(--leise); }
  .kopfknopf:active { transform: scale(0.97); }
  .kachel-huelle { position: relative; flex: 0 1 132px; display: grid; }
  .kachel-huelle .kachel { width: 100%; }
  /* kleines ✕ oben rechts – sichtbar klein, aber mit größerer Tippfläche */
  .kachel-weg {
    position: absolute; top: 0; right: 0; width: 34px; height: 34px; padding: 0; border: none; background: none; cursor: pointer;
    display: grid; place-items: center; font: inherit; font-size: 0.8rem; line-height: 1; color: var(--leise);
  }
  .kachel-weg::before {
    content: ''; position: absolute; inset: 7px; border-radius: 50%;
    background: color-mix(in srgb, var(--leise) 14%, transparent);
  }
  .kachel-weg:hover, .kachel-weg:focus-visible { color: #c0392b; }
  .versteckt-knopf { margin-top: 10px; }
  .versteckt { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-top: 8px; }
  .versteckt p { width: 100%; margin: 4px 0 0; text-align: center; }
  .plus { font-size: 1.4rem; line-height: 1; }
  .staerke { display: grid; gap: 8px; justify-items: center; width: 100%; padding-top: 4px; }
  .antworten { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .link { background: none; border: none; color: var(--blau); cursor: pointer; font: inherit; font-size: 0.88rem; min-height: 40px; }

  .notizfeld, .eingabe input {
    width: 100%; min-width: 0; border-radius: 12px; padding: 10px; font: inherit; color: var(--text);
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent);
  }
  .notizfeld { resize: vertical; }
  .zwei { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: 100%; }
  .zwei button { padding: 0 10px; }
  .block button:disabled { opacity: 0.5; cursor: default; }
  .eingabe { display: flex; gap: 8px; width: 100%; }
  .eingabe input { flex: 1; min-height: 48px; }
  .eingabe .haupt { padding: 0 14px; }

  /* Knöpfe für Medikamente und Auslöser: klein, mittig, umbrechend */
  .chips { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .chip {
    min-height: 40px; padding: 0 12px; border-radius: 999px; cursor: pointer; font: inherit; font-size: 0.88rem; color: var(--text);
    background: var(--hintergrund); border: 1.5px solid color-mix(in srgb, var(--leise) 30%, transparent);
  }
  .chip.an { background: color-mix(in srgb, var(--akzent) 45%, var(--karte)); border-color: var(--akzent); font-weight: 600; }
  .chip.neu { color: var(--blau); border-style: dashed; }
  .chip:active { transform: scale(0.96); }
  .fragenliste { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; width: 100%; text-align: left; }
  .fragenliste li { display: flex; gap: 8px; align-items: center; justify-content: center; flex-wrap: wrap; padding: 6px 8px;
    border-radius: 10px; background: var(--hintergrund); }
  .klein { font-size: 0.82rem; margin: 0; }

  .aufklapp { background: none; border: none; color: var(--blau); cursor: pointer; font: inherit; min-height: 44px; justify-self: center; }
  .tagesfigur { width: 100%; }

  /* Rückmeldung: unten mittig, über der Handy-Leiste */
  .toast {
    position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(86px + env(safe-area-inset-bottom)); z-index: 30;
    width: max-content; max-width: calc(100vw - 32px); box-sizing: border-box; /* sonst nur halbe Breite (links: 50 %) */
    display: flex; gap: 12px; align-items: center; padding: 10px 14px 10px 18px; border-radius: 14px;
    background: #2E3A23; color: #fff; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
    width: max-content; max-width: min(520px, calc(100vw - 32px)); /* nicht zusammenquetschen */
  }
  .toast button { flex: 0 0 auto; white-space: nowrap; background: none; border: 1.5px solid #cfe6a8; color: #e6f5cc; border-radius: 10px; min-height: 38px; padding: 0 12px; cursor: pointer; font: inherit; font-weight: 600; }
  @media (min-width: 700px) and (orientation: landscape) { .toast { bottom: 24px; margin-left: 52px; } }
</style>
