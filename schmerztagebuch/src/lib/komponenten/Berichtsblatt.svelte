<!--
  Berichtsblatt.svelte – das eigentliche Blatt „Report für den Arzt“ (Bildschirm und Ausdruck).
  Zeigt nur an: Alle Werte rechnet Export.svelte und gibt sie als BerichtDaten mit – dieselben, aus denen
  auch das PDF entsteht (bericht-pdf.ts). Nur am Bildschirm: Fragen abhaken, Fotos einzeln an-/abwählen.
  Aus Export.svelte ausgelagert (08.12.2026), Aussehen unverändert.
-->
<script lang="ts">
  import { arztfrageAbhaken, type Roh } from '../daten/speicher.svelte';
  import { TREND_TEXT, komma } from '../daten/kurzfassung';
  import { datumText, uhrText, zeitText } from '../daten/zeit';
  import { WARNZEICHEN, BEREICH_VON } from './Begleitung.svelte';
  import { SKALEN, haeufigText, kennzahlen, fotoText, HINWEIS_WIRKUNG, HINWEIS_MUSTER, HINWEIS_KALENDER, type BerichtDaten } from '../bericht-pdf';
  import { monatsTitel } from '../bericht-auswertung';
  import Monatskalender from './Monatskalender.svelte';
  import type { VitalTeil } from '../vital-teile';
  import Verlaufskurve from './Verlaufskurve.svelte';
  import { auswahl } from '../reportauswahl.svelte';
  import { fotoUrl } from '../daten/fotos';

  let { d, vitalBildschirm, fotosImBericht, fotoDabei, fotoUmschalten }: {
    /** alle Werte des Berichts (wie fürs PDF) */
    d: BerichtDaten;
    /** Diabetes & Blutdruck in Bildschirm-Form (mit Pfeilen) */
    vitalBildschirm: VitalTeil[];
    /** alle Fotos, die zu Zeitraum und Auswahl passen (Auswahl-Tafel) */
    fotosImBericht: Roh[];
    fotoDabei: (id: string) => boolean;
    fotoUmschalten: (id: string) => void;
  } = $props();

  const zeitVon = (e: Roh) => e.ereignis ?? e.eingabe;
</script>

<article class="bericht">
  <header>
    <h1>Schmerztagebuch – Report für den Arzt</h1>
    <p>{#if d.name}<strong>{d.name}</strong>{/if}{#if d.anamnese.geburtsdatum} · geb. {new Date(d.anamnese.geburtsdatum).toLocaleDateString('de-DE')}{/if}<br />
      Zeitraum: {d.zeitraumText}
      · erstellt am {datumText(new Date().toISOString())}, {uhrText(new Date().toISOString())} Uhr</p>
    <p class="hinweis">Skala jeweils 1 = am besten (sehr gut / keine Schmerzen) bis 10 = am schlechtesten. Selbst erfasste Angaben,
      keine ärztliche Bewertung. Korrigierte Einträge erscheinen in der aktuellen Fassung, als irrtümlich markierte sind nicht enthalten.</p>
  </header>

  <!-- Auf einen Blick: das Wichtigste in 30 Sekunden -->
  {#if d.zeigen.kurz}
    <section class="blick">
      <h2>Auf einen Blick</h2>
      <p>Einträge an <strong>{d.tageMitEintrag}</strong> Tagen im Zeitraum.{#if d.befinden.length}{' '}
        Befinden im Schnitt: geistig <strong>{d.befSchnitt('geistig')}</strong>, körperlich <strong>{d.befSchnitt('koerperlich')}</strong>.{/if}</p>
      {#if d.trendZeilen.length}
        <table>
          <thead><tr><th>Beschwerde</th><th>Ø letzte 14 Tage</th><th>Ø 14 Tage davor</th><th>Entwicklung</th><th>Tage mit Stärke ≥ 7</th><th>Tage mit Eintrag</th></tr></thead>
          <tbody>
            {#each d.trendZeilen as z}
              <tr><td><strong>{z.bezeichnung}</strong></td><td>{komma(z.jetzt)}</td><td>{komma(z.vorher)}</td>
                <td class="trend {z.trend}">{TREND_TEXT[z.trend]}</td><td>{z.starkeTage}</td><td>{z.tageMitEintrag}</td></tr>
            {/each}
          </tbody>
        </table>
      {/if}
      {#if d.zeigen.medikamente && d.medZahlen.length}<p><strong>Medikamente:</strong> {d.medZahlen.map(haeufigText).join(' · ')}</p>{/if}
      {#if d.zeigen.ausloeser && d.auslZahlen.length}<p><strong>Notierte Auslöser:</strong> {d.auslZahlen.map(haeufigText).join(' · ')}</p>{/if}
      <p class="hinweis">Entwicklung: Vergleich der Durchschnitte, ab 0,75 Punkten Unterschied „besser“ bzw. „stärker“. Reine Zählung, keine Bewertung.</p>
    </section>
  {/if}

  <!-- Legende der Skalen: was bedeutet welche Zahl? -->
  <section class="skalen">
    <h2>Legende: Skalen</h2>
    {#each SKALEN as { titel, stufen } (titel)}
      <h3>{titel}</h3>
      <ol class="skala">
        {#each stufen as st}<li><span class="kaestchen" style:background={st.farbe}>{st.wert}</span><small>{st.text}</small></li>{/each}
      </ol>
    {/each}
  </section>

  <!-- Fragen, die sich unter der Woche angesammelt haben; nach dem Termin abhaken -->
  {#if d.zeigen.fragen && d.offeneFragen.length}
    <section class="fragen">
      <h2>Meine Fragen für diesen Termin</h2>
      <ol>
        {#each d.offeneFragen as f (f.id)}
          <li><span>{f.text}</span>
            <button class="abhaken" onclick={() => arztfrageAbhaken(f)} title="Beim Termin besprochen – aus der Liste nehmen">✓ besprochen</button></li>
        {/each}
      </ol>
    </section>
  {/if}

  {#if d.vital}
    <section class="vitalbericht">
      <h2>Diabetes & Blutdruck (letzte {d.vital.tage} Tage)</h2>
      {#each vitalBildschirm as teil (teil.titel)}
        <h3>{teil.titel}</h3>
        {#if teil.text}<p>{teil.text}</p>{/if}
        <table>
          <thead><tr>{#each teil.kopf as k}<th>{k}</th>{/each}</tr></thead>
          <tbody>{#each teil.zeilen as z}<tr>{#each z as zelle}<td>{zelle}</td>{/each}</tr>{/each}</tbody>
        </table>
      {/each}
      <p class="hinweis">Tendenz aus den letzten 10 Messungen (Ausgleichsgerade). Reine Rechnung, keine Bewertung.</p>
    </section>
  {/if}

  {#if d.anamnese.diagnosen.length || d.anamnese.vorerkrankungen.length}
    <section>
      <h2>Bekannte Diagnosen und Vorerkrankungen (eigene Angaben)</h2>
      <ul>
        {#each d.anamnese.diagnosen as x}<li>{x.text}{x.icd ? ` (${x.icd})` : ''}{x.seit ? `, seit ${x.seit}` : ''}{x.von ? ` – ${x.von}` : ''}</li>{/each}
        {#each d.anamnese.vorerkrankungen as x}<li>{x.text}{x.seit ? `, seit ${x.seit}` : ''}</li>{/each}
      </ul>
    </section>
  {/if}

  <!-- Übersicht: alles Wichtige auf einen Blick -->
  {#if d.zeigen.uebersicht}
  <section>
    <h2>Übersicht der Beschwerden</h2>
    {#if d.proBeschwerde.length}
      <table>
        <thead><tr><th>Beschwerde / Stelle</th><th>Einträge</th><th>Ø Stärke</th><th>niedrigster – höchster</th><th>zuletzt</th><th>Schmerzart (häufigste)</th></tr></thead>
        <tbody>
          {#each d.proBeschwerde as x (x.b.id)}
            <tr><td><strong>{x.b.bezeichnung}</strong></td><td>{x.k?.anzahl}</td><td>{x.k?.schnitt}</td><td>{x.k?.min} – {x.k?.max}</td>
              <td>{x.liste.at(-1)?.inhalt.staerke} ({datumText(zeitVon(x.liste.at(-1)!))})</td><td>{x.arten}</td></tr>
          {/each}
        </tbody>
      </table>
    {:else}<p>Keine Schmerzeinträge im Zeitraum.</p>{/if}
  </section>
  {/if}

  {#if d.zeigen.kurven}
    <section>
      <h2>Verlauf</h2>
      <p>Die eingetragenen Werte in zeitlicher Folge. Oben = stärker, unten = schwächer.</p>
      <Verlaufskurve reihen={d.kurvenSchmerz} von={d.kurveVon} titel="Schmerzstärke je Beschwerde" />
      {#if d.zeigen.befinden}
        <Verlaufskurve reihen={d.kurvenBefinden} von={d.kurveVon} titel="Befinden (geistig und körperlich)" hoehe={180} />
      {/if}
      <!-- Monatskalender: stärkster Schmerz je Tag (höchstens 6 Monate) -->
      {#if d.auswertung.kalender.length}
        <h3>Schmerz je Tag (Monatskalender)</h3>
        <div class="kalender">
          {#each d.auswertung.kalender as m (m.jahr * 12 + m.monat0)}
            <Monatskalender tage={m.tage} titel={monatsTitel(m.jahr, m.monat0)} jahr={m.jahr} monat0={m.monat0} />
          {/each}
        </div>
        <p class="hinweis">{HINWEIS_KALENDER}</p>
      {/if}
    </section>
  {/if}

  {#if d.zeigen.begleit && d.begleitZahlen.length}
    <section>
      <h2>Beeinträchtigungen im Zeitraum</h2>
      <p>Eigene Angaben neben dem Schmerz, nach Häufigkeit. Mit ⚠ sind Angaben gekennzeichnet,
        die in der App als mögliche Warnzeichen hinterlegt sind – sie sagen nichts darüber aus, was tatsächlich vorlag.</p>
      <table>
        <thead><tr><th>Beeinträchtigung</th><th>Bereich</th><th>wie oft</th><th>zuletzt am</th></tr></thead>
        <tbody>
          {#each d.begleitZahlen as [name, z] (name)}
            <tr><td>{WARNZEICHEN.includes(name) ? '⚠ ' : ''}{name}</td><td>{BEREICH_VON(name)}</td>
              <td>{z.anzahl}×</td><td>{datumText(z.zuletzt)}</td></tr>
          {/each}
        </tbody>
      </table>
    </section>
  {/if}

  <!-- Schmerz vor und nach Medikamenten: nur Zählung, keine Bewertung -->
  {#if d.zeigen.medikamente && d.auswertung.wirkung.length}
    <section class="wirkung">
      <h2>Schmerz vor und nach Medikamenten</h2>
      <table>
        <thead><tr><th>Medikament</th><th>Einnahmen mit Wert vorher und nachher</th><th>Ø vorher</th><th>Ø nachher</th><th>danach niedriger / gleich / höher</th></tr></thead>
        <tbody>
          {#each d.auswertung.wirkung as w (w.name)}
            <tr><td><strong>{w.name}</strong></td><td>{w.paare}</td><td>{komma(w.vorher)}</td><td>{komma(w.nachher)}</td>
              <td>{w.niedriger} / {w.gleich} / {w.hoeher}</td></tr>
          {/each}
        </tbody>
      </table>
      <p class="hinweis">{HINWEIS_WIRKUNG}</p>
    </section>
  {/if}

  <!-- Auslöser: Tage mit und ohne Merkmal – Zusammenhang, kein Beweis -->
  {#if d.zeigen.ausloeser && d.auswertung.muster.length}
    <section class="muster">
      <h2>Auslöser: Tage mit und ohne</h2>
      <table>
        <thead><tr><th>Auslöser</th><th>Tage mit</th><th>Ø stärkster Schmerz an Tagen mit</th><th>Tage ohne</th><th>Ø stärkster Schmerz an Tagen ohne</th></tr></thead>
        <tbody>
          {#each d.auswertung.muster as m (m.merkmal)}
            <tr><td><strong>{m.merkmal}</strong></td><td>{m.mitTage}</td><td>{komma(m.mitSchnitt)}</td><td>{m.ohneTage}</td><td>{komma(m.ohneSchnitt)}</td></tr>
          {/each}
        </tbody>
      </table>
      <p class="hinweis">{HINWEIS_MUSTER}</p>
    </section>
  {/if}

  {#if d.zeigen.befinden}
  <section>
    <h2>Befinden</h2>
    {#if d.befinden.length}
      {@const g = kennzahlen(d.befinden.map((e) => e.inhalt.geistig))}
      {@const k = kennzahlen(d.befinden.map((e) => e.inhalt.koerperlich))}
      <p>{d.befinden.length} Einträge · geistig Ø {g?.schnitt} (beste {g?.min}, schlechteste {g?.max}) ·
        körperlich Ø {k?.schnitt} (beste {k?.min}, schlechteste {k?.max})</p>
      <table>
        <thead><tr><th>Datum / Zeit</th><th>Art</th><th>Geistig</th><th>Körperlich</th><th>Gewicht</th></tr></thead>
        <tbody>
          {#each d.befinden as e (e.id)}
            <tr><td>{zeitText(zeitVon(e), e.inhalt.zeit)}</td><td>{e.inhalt.art === 'tag' ? 'Tagesabfrage' : 'zwischendurch'}</td>
              <td>{e.inhalt.geistig}</td><td>{e.inhalt.koerperlich}</td><td>{e.inhalt.gewicht ?? ''}</td></tr>
          {/each}
        </tbody>
      </table>
    {:else}<p>Keine Einträge im Zeitraum.</p>{/if}
  </section>
  {/if}

  {#if d.zeigen.fotos}
  <section>
    <h2>Fotos</h2>
    {#if fotosImBericht.length}
      <p>{d.fotos.length} {d.fotos.length === 1 ? 'Foto' : 'Fotos'} im Zeitraum.</p>
      <!-- Nur auf dem Bildschirm: einzeln an- und abwählen -->
      <p class="fotowahl">
        {d.fotos.length} von {fotosImBericht.length} ausgewählt
        <button onclick={() => (auswahl.ohneFotos = [])}>alle</button>
        <button onclick={() => (auswahl.ohneFotos = fotosImBericht.map((f) => f.id))}>keines</button>
      </p>
      <div class="fotos">
        {#each fotosImBericht as f (f.id)}
          <figure class:aus={!fotoDabei(f.id)}>
            <!-- Ausschnitt bevorzugen: der zeigt genau die Stelle -->
            <button class="fotoschalter" aria-pressed={fotoDabei(f.id)} onclick={() => fotoUmschalten(f.id)}>
              {fotoDabei(f.id) ? '✓ im Bericht' : '○ nicht im Bericht'}
            </button>
            <img src={fotoUrl(f.inhalt.ausschnitt || f.inhalt.original)} alt={'Foto: ' + (f.inhalt.stelle ?? 'Stelle')} loading="lazy" />
            <figcaption>{fotoText(f)}</figcaption>
          </figure>
        {/each}
      </div>
    {:else}<p>Keine Fotos im Zeitraum.</p>{/if}
  </section>
  {/if}

  {#if d.zeigen.einzeln}
  <section>
    <h2>Schmerzen je Beschwerde – alle Einträge</h2>
    {#each d.proBeschwerde as x (x.b.id)}
      <h3>{x.b.bezeichnung}</h3>
      <p>{x.k?.anzahl} Einträge · Ø {x.k?.schnitt} · niedrigster {x.k?.min} · höchster {x.k?.max} · zuletzt {x.liste.at(-1)?.inhalt.staerke}</p>
      <table>
        <thead><tr><th>Datum / Zeit</th><th>Stelle</th><th>Stärke</th><th>Beeinträchtigungen</th><th>Notiz</th></tr></thead>
        <tbody>
          {#each x.liste as s (s.id)}
            <tr><td>{zeitText(zeitVon(s), s.inhalt.zeit)}</td><td>{s.inhalt.genauer?.length ? s.inhalt.genauer.join(', ') : s.inhalt.stelle}</td>
              <td>{s.inhalt.staerke}</td><td>{(s.inhalt.begleit ?? []).join(', ')}</td>
              <td>{[(s.inhalt.arten ?? []).join(', '), s.inhalt.notiz, s.inhalt.antwort].filter(Boolean).join(' · ')}</td></tr>
          {/each}
        </tbody>
      </table>
    {:else}<p>Keine Schmerzeinträge im Zeitraum.</p>{/each}
  </section>
  {/if}
  <footer>Persönliche Tagebuch-Notizen sind in diesem Report nicht enthalten. Erstellt mit dem privaten Schmerztagebuch. Alle Einträge sind mit Datum, Uhrzeit und Prüfsumme gespeichert.</footer>
</article>

<style>
  .bericht { max-width: 800px; margin: 0 auto; padding: 20px; font-size: 11pt; line-height: 1.4; }
  .bericht h1 { font-size: 18pt; margin: 0 0 6px; }
  .bericht h2 { font-size: 13pt; margin: 18px 0 6px; border-bottom: 1px solid #999; }
  .bericht h3 { font-size: 11.5pt; margin: 12px 0 4px; }
  /* Foto-Tafel: so breit wie möglich, bricht von selbst um, beim Drucken nie mittendrin getrennt */
  .fotos { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
  .fotos figure { margin: 0; break-inside: avoid; }
  .fotos img { width: 100%; height: auto; border: 1px solid #bbb; border-radius: 4px; }
  .fotos figcaption { font-size: 8.5pt; color: #333; margin-top: 3px; line-height: 1.25; }
  /* Einzelauswahl: nur am Bildschirm sichtbar */
  .fotowahl { display: flex; justify-content: center; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 9pt; color: #444; }
  .fotowahl button, .fotoschalter {
    border: 1px solid #9bb0c4; border-radius: 999px; background: #fff; color: #1f3d5c;
    font-size: 8.5pt; padding: 3px 10px; min-height: 28px; cursor: pointer;
  }
  .fotoschalter { width: 100%; margin: 0 0 5px; }
  .fotos figure.aus img { opacity: 0.35; filter: grayscale(1); }
  .fotos figure.aus figcaption { color: #999; text-decoration: line-through; }
  @media print {
    .fotowahl, .fotoschalter { display: none; }
    .fotos figure.aus { display: none; }
  }
  .hinweis { font-size: 9pt; color: #444; }
  /* Auf einen Blick: leicht hinterlegt, damit es beim Durchblättern sofort ins Auge fällt */
  .blick { background: #f3f7ec; border: 1px solid #cddcb8; border-radius: 6px; padding: 4px 12px 8px; }
  .blick h2 { border-bottom-color: #9bb37a; }
  .trend.schlechter, .trend.besser { font-weight: 700; }
  .fragen ol { margin: 4px 0; padding-left: 22px; }
  .fragen li { margin: 4px 0; }
  .fragen li span { margin-right: 8px; }
  .abhaken { border: 1px solid #9bb0c4; border-radius: 999px; background: #fff; color: #1f3d5c; font-size: 8.5pt; padding: 3px 12px; min-height: 40px; cursor: pointer; }
  @media print { .abhaken { display: none; } .blick { background: none; } }
  table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
  th, td { border: 1px solid #bbb; padding: 3px 6px; text-align: left; vertical-align: top; }
  th { background: #eee; }
  tr { break-inside: avoid; }
  /* Wirkung/Muster (14.12.2026): Wörter nicht mitten drin abbrechen (Seite erlaubt sonst Umbruch überall),
     nur echte Silbentrennung; notfalls seitlich wischen statt über den Rand ragen */
  .wirkung th, .wirkung td, .muster th, .muster td { word-break: normal; overflow-wrap: normal; hyphens: auto; }
  @media screen { .wirkung, .muster { overflow-x: auto; } }
  footer { margin-top: 20px; font-size: 8.5pt; color: #555; }
  @media print {
    .bericht { max-width: none; padding: 0; }
  }
  /* Legende der Skalen (22.11.2026) */
  .skala { list-style: none; padding: 0 !important; margin: 4px 0 10px; display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 3px; }
  .skala li { display: grid; gap: 2px; justify-items: center; align-content: start; } /* Platz nicht aufs Kästchen verteilen */
  .skala .kaestchen { display: flex; align-items: center; justify-content: center; width: 100%; height: 26px; box-sizing: border-box; border-radius: 4px; font-weight: 700; color: #1d2a12;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .skala small { font-size: 7.5pt; line-height: 1.15; color: #333; }
  /* Diabetes & Blutdruck im Report (22.11.2026) */
  .vitalbericht table { width: 100%; }
  /* Monatskalender (14.12.2026): nebeneinander, auf dem weißen Blatt immer dunkle Schrift; Farben auch im Ausdruck */
  .kalender { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); align-items: start; gap: 14px; margin: 6px 0;
    --text: #111; --leise: #555; }
  .kalender :global(.tag) { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .kalender :global(.monat) { break-inside: avoid; }
  @media print { .kalender :global(.frage), .kalender :global(.erklaerung) { display: none; } }
</style>
