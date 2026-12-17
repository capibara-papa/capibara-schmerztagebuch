<!--
  MeinBereich.svelte – persönliche Einstellungen.
  Alles aus der Ersteinrichtung ist hier jederzeit änderbar.
  Außerdem: Konto, Hilfe, Protokoll, Erinnerung, Export (PDF/CSV), Handy-App und Datensicherung.
-->
<script lang="ts">
  import { DESIGNS } from '../design/themes';
  import { einstellungen, speichern, farbenAnwenden, zuruecksetzen, istDunkel } from '../einstellungen.svelte';
  import { anamnese } from '../anamnese.svelte';
  import Anamnese from './Anamnese.svelte';
  import Konto from '../komponenten/Konto.svelte';
  import Protokoll from '../komponenten/Protokoll.svelte';
  import HilfeKnopf from '../komponenten/HilfeKnopf.svelte';
  import Eingabebeispiele from '../komponenten/Eingabebeispiele.svelte';
  import Erinnerung from '../komponenten/Erinnerung.svelte';
  import Export from '../komponenten/Export.svelte';
  import HandyEinrichten from '../komponenten/HandyEinrichten.svelte';
  import Zuruecksetzen from '../komponenten/Zuruecksetzen.svelte';
  // Eigenständige Handy-App (22.11.2026): eigene Bausteine statt Heimserver-Funktionen
  import { ALLEIN } from '../basis';
  import PinKonto from '../komponenten/PinKonto.svelte';
  import ErinnerungHandy from '../komponenten/ErinnerungHandy.svelte';
  import SicherungKarte from '../komponenten/SicherungKarte.svelte';

  /** Wunsch 20.11.2026: Wird ein Thema geöffnet, gehen die anderen zu (zusätzlich zu name=…, für ältere Browser) */
  function nurEinesOffen(ev: Event) {
    const d = ev.currentTarget as HTMLDetailsElement;
    if (!d.open) return;
    // gilt für die Themen (name="meinbereich") und die Teile in „Ich & Einstellungen“ (name="ich")
    const name = d.getAttribute('name');
    for (const x of document.querySelectorAll<HTMLDetailsElement>(`details[name="${name}"]`)) if (x !== d) x.open = false;
    // Das geöffnete Thema oben ins Bild holen (sonst springt es, wenn ein langes Thema darüber zugeht)
    requestAnimationFrame(() => d.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }
  import { farbe, type Farbstaerke } from '../design/skalen';

  // Farbverlauf 1 → 10 als Vorschau im Knopf „Reglerfarben“
  const verlauf = (s: Farbstaerke) =>
    `linear-gradient(90deg, ${Array.from({ length: 10 }, (_, i) => farbe('schmerz', i + 1, s)).join(', ')})`;
  const FARBSTAERKEN: [Farbstaerke, string, string][] = [
    ['sanft', 'Sanft', 'gedeckte, ruhige Farben'], ['kraeftig', 'Kräftig', 'leuchtende, klare Farben'],
  ];

  let angabenOffen = $state(false); // Bearbeiten der persönlichen Angaben

  // Jede Änderung sofort speichern und Farben neu setzen
  function setzen<K extends keyof typeof einstellungen>(k: K, w: (typeof einstellungen)[K]) {
    einstellungen[k] = w;
    speichern();
    farbenAnwenden();
  }
</script>

{#snippet wahl(titel: string, schluessel: 'modus' | 'farbstaerke' | 'eingabeart' | 'diagramm' | 'figur' | 'schrift', optionen: [string, string][])}
  <div class="karte zeile">
    <span class="titel">{titel}</span>
    <div class="optionen" role="radiogroup" aria-label={titel}>
      {#each optionen as [wert, text]}
        <button class:gewaehlt={einstellungen[schluessel] === wert} role="radio" aria-checked={einstellungen[schluessel] === wert}
                onclick={() => setzen(schluessel, wert as never)}>{text}</button>
      {/each}
    </div>
  </div>
{/snippet}

<div class="seite">
  <header><h1>Mein Bereich</h1><p class="leise unter">Tippe auf ein Thema, um es zu öffnen.</p></header>

  <!-- 23.11.2026: Meine Person, Konto, Aussehen, Bedienung, Verlauf und Zurücksetzen in EINEM Feld (Wunsch),
       darin eigene Aufklapp-Teile – immer nur einer offen -->
  <details class="gruppe" name="meinbereich" ontoggle={nurEinesOffen}>
    <summary><span aria-hidden="true">👤</span> Ich & Einstellungen</summary>
    <div class="gruppe-inhalt">
      <details class="teil" name="ich" ontoggle={nurEinesOffen}>
        <summary><span aria-hidden="true">👤</span> Meine Person</summary>
        <div class="teil-inhalt">
    {#if angabenOffen}
      <Anamnese imBereich weiter={() => (angabenOffen = false)} />
    {:else}
      <div class="karte zeile">
        <span>{anamnese.vorname || anamnese.nachname ? `${anamnese.vorname} ${anamnese.nachname}`.trim() : 'Noch keine Angaben'}
          {#if anamnese.diagnosen.length || anamnese.vorerkrankungen.length}
            <br /><small class="leise">{anamnese.vorerkrankungen.length} Vorerkrankungen · {anamnese.diagnosen.length} Diagnosen</small>
          {/if}</span>
        <div class="optionen"><button onclick={() => (angabenOffen = true)}>Ansehen und bearbeiten</button></div>
      </div>
    {/if}
        </div>
      </details>
      <details class="teil" name="ich" ontoggle={nurEinesOffen}>
        <summary><span aria-hidden="true">🔑</span> {ALLEIN ? 'PIN-Sperre' : 'Konto'}</summary>
        <div class="teil-inhalt">
    {#if ALLEIN}<PinKonto />{:else}<Konto />{/if}
        </div>
      </details>
      <details class="teil" name="ich" ontoggle={nurEinesOffen}>
        <summary><span aria-hidden="true">🎨</span> Aussehen & Bedienung</summary>
        <div class="teil-inhalt">
    <h3 class="zwischentitel">Aussehen</h3>
    <div class="karte">
      <span class="titel">Farbdesign</span>
      <div class="designs">
        {#each DESIGNS as d}
          {@const s = istDunkel() ? d.dunkel : d.hell}
          <button class="design" class:gewaehlt={einstellungen.design === d.id} aria-pressed={einstellungen.design === d.id}
                  style="background:{s.hintergrund};color:{s.text}" onclick={() => setzen('design', d.id)}>
            <i style="background:{s.akzent}" aria-hidden="true"></i>{d.id.length === 1 ? `${d.id} · ${d.name}` : d.name}
          </button>
        {/each}
      </div>
    </div>
    {@render wahl('Hell oder dunkel', 'modus', [['system', 'Wie Gerät'], ['hell', 'Hell'], ['dunkel', 'Dunkel']])}
    {@render wahl('Schriftgröße', 'schrift', [['normal', 'Normal'], ['gross', 'Groß'], ['sehrgross', 'Sehr groß']])}
    <div class="karte zeile">
      <span class="titel">Hoher Kontrast</span>
      <div class="optionen">
        <button class:gewaehlt={einstellungen.kontrast} onclick={() => setzen('kontrast', true)}>An</button>
        <button class:gewaehlt={!einstellungen.kontrast} onclick={() => setzen('kontrast', false)}>Aus</button>
      </div>
    </div>
    <!-- Reglerfarben: im Knopf sieht man den Farbverlauf von 1 (gut) bis 10 (schlecht) -->
    <div class="karte zeile">
      <span class="titel">Reglerfarben</span>
      <div class="optionen" role="radiogroup" aria-label="Reglerfarben">
        {#each FARBSTAERKEN as [w, t, info]}
          <button class="farbknopf" class:gewaehlt={einstellungen.farbstaerke === w} role="radio" aria-checked={einstellungen.farbstaerke === w}
                  onclick={() => setzen('farbstaerke', w)}>
            <span>{t}</span>
            <span class="verlauf" style="background:{verlauf(w)}" aria-hidden="true"></span>
            <span class="enden" aria-hidden="true"><i>1 gut</i><i>10 schlecht</i></span>
            <small>{info}</small>
          </button>
        {/each}
      </div>
    </div>
    <h3 class="zwischentitel">Bedienung</h3>
    {@render wahl('Figur', 'figur', [['frau', 'Frau'], ['mann', 'Mann'], ['divers', 'Divers']])}
    {@render wahl('Werte einstellen mit (gilt für alle Skalen)', 'eingabeart', [['reihe', 'Antipp-Reihe (schnell)'], ['regler', 'Schieberegler'], ['scrollrad', 'Scrollrad'], ['knoepfe', 'Knöpfe']])}
    <div class="karte">
      <span class="titel">So sehen die Eingabearten aus</span>
      <Eingabebeispiele gewaehlt={einstellungen.eingabeart} waehlen={(a) => setzen('eingabeart', a)} />
    </div>
    <div class="karte zeile">
      <span class="titel">Körperbereich beim Antippen vorlesen</span>
      <div class="optionen">
        <button class:gewaehlt={einstellungen.vorlesen} onclick={() => setzen('vorlesen', true)}>An</button>
        <button class:gewaehlt={!einstellungen.vorlesen} onclick={() => setzen('vorlesen', false)}>Aus</button>
      </div>
    </div>
    <div class="karte zeile">
      <span class="titel">Bereich „Werte“ (Diabetes & Blutdruck) in der Leiste</span>
      <div class="optionen">
        <button class:gewaehlt={einstellungen.werteBereich !== false} onclick={() => setzen('werteBereich', true)}>An</button>
        <button class:gewaehlt={einstellungen.werteBereich === false} onclick={() => setzen('werteBereich', false)}>Aus</button>
      </div>
    </div>
    <div class="karte zeile">
      <span class="titel">Bereich „Befunde“ (Dokumente scannen) in der Leiste</span>
      <div class="optionen">
        <button class:gewaehlt={einstellungen.befundeBereich !== false} onclick={() => setzen('befundeBereich', true)}>An</button>
        <button class:gewaehlt={einstellungen.befundeBereich === false} onclick={() => setzen('befundeBereich', false)}>Aus</button>
      </div>
    </div>
    <h3 class="zwischentitel">Verlauf</h3>
    {@render wahl('Diagramm', 'diagramm', [['linie', 'Linie'], ['punkte', 'Nur Punkte']])}
    <div class="karte zeile">
      <span class="titel">Durchschnitt anzeigen</span>
      <div class="optionen">
        <button class:gewaehlt={einstellungen.durchschnitt} onclick={() => setzen('durchschnitt', true)}>An</button>
        <button class:gewaehlt={!einstellungen.durchschnitt} onclick={() => setzen('durchschnitt', false)}>Aus</button>
      </div>
    </div>
        </div>
      </details>
      <details class="teil" name="ich" ontoggle={nurEinesOffen}>
        <summary><span aria-hidden="true">🔄</span> Zurücksetzen</summary>
        <div class="teil-inhalt">
      <Zuruecksetzen />
      <button class="zweit" onclick={() => { zuruecksetzen(); farbenAnwenden(); }}>Nur die Ersteinrichtung erneut zeigen</button>
        </div>
      </details>
    </div>
  </details>

  <details class="gruppe" name="meinbereich" ontoggle={nurEinesOffen}>
    <summary><span aria-hidden="true">❤️</span> Hilfe</summary>
    <div class="gruppe-inhalt">
    <div class="karte zeile"><span>Wichtige Telefonnummern und Unterstützung für schwere Tage</span><HilfeKnopf /></div>
    </div>
  </details>

  <!-- Protokoll gibt es nur auf dem Heimserver -->
  {#if !ALLEIN}
  <details class="gruppe" name="meinbereich" ontoggle={nurEinesOffen}>
    <summary><span aria-hidden="true">🧾</span> Nachvollziehbarkeit</summary>
    <div class="gruppe-inhalt">
    <Protokoll />
    </div>
  </details>
  {/if}

  <details class="gruppe" name="meinbereich" ontoggle={nurEinesOffen}>
    <summary><span aria-hidden="true">🔒</span> Datenschutz</summary>
    <div class="gruppe-inhalt">
    <div class="karte">
      {#if ALLEIN}
      <p class="info">Deine Angaben bleiben nur auf diesem Handy – es gibt keinen Server und kein Konto im Internet.
        Ins Internet geht nur, was du selbst anstößt: die Nummer einer gescannten Packung (für den Medikamentnamen) und der
        Name eines Medikaments (für die Kurzinfo aus der Wikipedia) – nie deine Einträge. Dateien verlassen das Handy nur,
        wenn du sie selbst teilst (Report, Sicherung). Die App stellt keine Diagnosen. Alle Angaben sind freiwillig.</p>
      {:else}
      <p class="info">Deine Angaben bleiben auf deinem eigenen Heimserver im Heimnetz. Sie werden nicht an fremde
        Dienste, Werbung oder Auswertungen weitergegeben. Die App stellt keine Diagnosen und zieht keine Schlüsse aus deinen
        Angaben. Änderungen werden mit Datum festgehalten, damit nachvollziehbar bleibt, was wann eingetragen wurde.
        Alle Angaben sind freiwillig.</p>
      {/if}
    </div>
    </div>
  </details>

  <details class="gruppe" name="meinbereich" ontoggle={nurEinesOffen}>
    <summary><span aria-hidden="true">⏰</span> Erinnerung</summary>
    <div class="gruppe-inhalt">
    {#if ALLEIN}<ErinnerungHandy />{:else}<Erinnerung />{/if}
    </div>
  </details>

  <details class="gruppe" name="meinbereich" ontoggle={nurEinesOffen}>
    <summary><span aria-hidden="true">📄</span> Export</summary>
    <div class="gruppe-inhalt">
    <Export />
    </div>
  </details>

  {#if !ALLEIN}
  <details class="gruppe" name="meinbereich" ontoggle={nurEinesOffen}>
    <summary><span aria-hidden="true">📱</span> Handy-App</summary>
    <div class="gruppe-inhalt">
    <HandyEinrichten />
    </div>
  </details>
  {/if}

  <details class="gruppe" name="meinbereich" ontoggle={nurEinesOffen}>
    <summary><span aria-hidden="true">💾</span> Datensicherung</summary>
    <div class="gruppe-inhalt">
    {#if ALLEIN}<SicherungKarte />{:else}
    <p class="karte leise">Der Heimserver sichert jede Nacht um 3:40 Uhr automatisch alle Einträge, Fotos und Zertifikate.
      14 Sicherungen werden aufbewahrt – zusätzlich auf dem USB-Stick „FAMILIESICH“, wenn er eingesteckt ist.</p>
    {/if}
    </div>
  </details>
</div>

<style>
  /* Aufklappbare Themen: zuerst nur eine kompakte Liste, Inhalt erst bei Bedarf */
  .unter { margin: 2px 0 0; font-size: 0.9rem; }
  .gruppe { background: var(--karte); border-radius: 16px; box-shadow: 0 1px 2px rgba(0,0,0,0.04), 0 4px 14px rgba(0,0,0,0.04); }
  .gruppe summary {
    list-style: none; cursor: pointer; min-height: 52px; display: flex; align-items: center; justify-content: center; gap: 8px;
    font-weight: 600; padding: 0 16px; border-radius: 16px;
  }
  /* 14.12.2026 (U7): Themen-Zeile als Raster – Emoji links, Text mittig, Pfeil rechts */
  .gruppe > summary { display: grid; grid-template-columns: 32px 1fr 24px; }
  .gruppe summary::-webkit-details-marker { display: none; }
  /* Pfeil dreht beim Aufklappen um 90° (nur transform, Reduzierte Bewegung greift global in app.css) */
  .gruppe > summary::after, .teil > summary::after {
    content: '▸'; color: var(--leise); justify-self: center; transition: transform 180ms ease;
  }
  .gruppe[open] > summary::after, .teil[open] > summary::after { transform: rotate(90deg); }
  .gruppe[open] summary { border-bottom: 1px solid color-mix(in srgb, var(--leise) 18%, transparent); border-radius: 16px 16px 0 0; }
  .gruppe summary:focus-visible { outline: 3px solid var(--blau); outline-offset: 2px; }
  .gruppe-inhalt { display: grid; gap: 10px; padding: 12px; grid-template-columns: minmax(0, 1fr); }
  .gruppe { min-width: 0; scroll-margin-top: 12px; }
  /* Teile innerhalb von „Ich & Einstellungen“ (23.11.2026) */
  .teil { border-radius: 14px; background: color-mix(in srgb, var(--hintergrund) 55%, var(--karte)); min-width: 0; scroll-margin-top: 12px; }
  .teil > summary { list-style: none; cursor: pointer; min-height: 50px; display: grid; grid-template-columns: 32px 1fr 24px; align-items: center; justify-content: center; gap: 8px;
    font-weight: 600; padding: 0 14px; border-radius: 14px; }
  .teil > summary::-webkit-details-marker { display: none; }
  .teil > summary:focus-visible { outline: 3px solid var(--blau); outline-offset: 2px; }
  .teil-inhalt { display: grid; gap: 10px; padding: 4px 10px 12px; grid-template-columns: minmax(0, 1fr); }
  .zwischentitel { margin: 8px 0 0; font-size: 1rem; text-align: center; color: var(--leise); }
  /* Innerhalb einer Gruppe brauchen Karten keinen eigenen Schatten */
  .gruppe-inhalt :global(.karte) { text-align: center; box-shadow: none; background: color-mix(in srgb, var(--hintergrund) 60%, var(--karte)); }
  @media (min-width: 900px) { .gruppe { max-width: 820px; width: 100%; margin: 0 auto; } }
  .zeile { display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 8px; text-align: center; }
  .titel { font-weight: 500; }
  .info { margin: 0; }
  .optionen { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; }
  .optionen button {
    min-height: 44px; padding: 0 14px; border-radius: 12px; cursor: pointer; font-size: 0.95rem; color: var(--text);
    border: 1.5px solid color-mix(in srgb, var(--leise) 40%, transparent); background: transparent;
  }
  .optionen button.gewaehlt { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); font-weight: 500; }
  .optionen button.farbknopf { display: grid; gap: 4px; padding: 8px 12px; min-width: 160px; text-align: left; }
  .verlauf { display: block; height: 12px; border-radius: 6px; }
  .enden { display: flex; justify-content: space-between; font-size: 0.7rem; opacity: 0.85; }
  .enden i { font-style: normal; }
  .farbknopf small { font-size: 0.75rem; opacity: 0.85; font-weight: 400; }
  .designs { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; margin-top: 10px; }
  .design {
    display: flex; justify-content: center; align-items: center; gap: 10px; min-height: 52px; padding: 8px 12px; border-radius: 14px; cursor: pointer;
    border: 2px solid transparent; text-align: left; font-size: 0.9rem; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  }
  .design i { width: 18px; height: 18px; border-radius: 50%; flex-shrink: 0; }
  .design.gewaehlt { border-color: currentColor; font-weight: 500; }
</style>
