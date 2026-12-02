<!--
  HilfeKnopf.svelte – Knopf „Hilfe & wichtige Nummern“ mit einer ganzseitigen Hilfe-Ansicht.
  • Alle Nummern direkt antippbar (tel:-Link). Stand der Nummern: 15.11.2026 (bundesweit, Deutschland).
  • Ein warmer, zugewandter Text für schwere Tage, Niedergeschlagenheit und dunkle Gedanken.
  • Die App speichert NICHTS darüber, ob oder wann diese Seite geöffnet oder eine Nummer gewählt wurde.
-->
<script lang="ts">
  import { fade } from 'svelte/transition';

  // ecke: kleines Herz mit Text darunter für die rechte obere Ecke (Wunsch 18.11.2026)
  interface Props { text?: string; klein?: boolean; ecke?: boolean }
  let { text = 'Hilfe & wichtige Nummern', klein = false, ecke = false }: Props = $props();

  let offen = $state(false);

  // Nummer zum Anzeigen, Nummer zum Wählen, Name, kurze Beschreibung
  const NOTFALL = [
    { nr: '112', wahl: '112', name: 'Notruf – Rettungsdienst und Feuerwehr', info: 'Bei Lebensgefahr. Rund um die Uhr, kostenlos.' },
    { nr: '110', wahl: '110', name: 'Polizei', info: 'Rund um die Uhr, kostenlos.' },
    { nr: '116 117', wahl: '116117', name: 'Ärztlicher Bereitschaftsdienst', info: 'Wenn die Praxis zu hat und es nicht lebensbedrohlich ist. Rund um die Uhr.' },
  ];
  const ZUHOEREN = [
    { nr: '0800 111 0 111', wahl: '08001110111', name: 'TelefonSeelsorge', info: 'Kostenlos, anonym, rund um die Uhr. Auch als Chat: telefonseelsorge.de' },
    { nr: '0800 111 0 222', wahl: '08001110222', name: 'TelefonSeelsorge', info: 'Zweite Nummer – falls die erste besetzt ist.' },
    { nr: '116 123', wahl: '116123', name: 'TelefonSeelsorge', info: 'Kurze Nummer, ebenfalls kostenlos und rund um die Uhr.' },
    { nr: '030 443 509 821', wahl: '030443509821', name: 'Muslimisches SeelsorgeTelefon (MuTeS)', info: 'Anonym, rund um die Uhr.' },
    { nr: '0800 33 44 533', wahl: '08003344533', name: 'Info-Telefon Depression', info: 'Deutsche Depressionshilfe. Mo, Di, Do 13–17 Uhr · Mi, Fr 8:30–12:30 Uhr.' },
    { nr: '0800 4 70 80 90', wahl: '08004708090', name: 'Silbernetz', info: 'Einfach mal reden – gegen Einsamkeit, für ältere Menschen.' },
  ];
  const WEITERE = [
    { nr: '116 016', wahl: '116016', name: 'Hilfetelefon Gewalt gegen Frauen', info: 'Rund um die Uhr, kostenlos, in vielen Sprachen.' },
    { nr: '0800 123 99 00', wahl: '08001239900', name: 'Hilfetelefon Gewalt an Männern', info: 'Kostenlos.' },
    { nr: '116 111', wahl: '116111', name: 'Nummer gegen Kummer', info: 'Für Kinder und Jugendliche. Mo–Sa 14–20 Uhr.' },
    { nr: '0800 00 22 833', wahl: '08000022833', name: 'Apotheken-Notdienst', info: 'Welche Apotheke hat gerade offen? (Festnetz kostenlos)' },
  ];

  function oeffnen() { offen = true; }
  function schliessen() { offen = false; }
  // Escape schließt die Ansicht
  function taste(e: KeyboardEvent) { if (offen && e.key === 'Escape') schliessen(); }

  /*
    Die Hilfe-Seite direkt an <body> hängen (22.11.2026): Eingebettet im Herz-Knopf lag sie in dessen
    Ebene – die Leiste unten lag dann darüber und verdeckte den Knopf „Zurück“.
  */
  function nachOben(knoten: HTMLElement) {
    document.body.appendChild(knoten);
    return { destroy() { knoten.remove(); } };
  }
</script>

<svelte:window onkeydown={taste} />

{#if ecke}
  <button class="hilfe-ecke" onclick={oeffnen} aria-label="Hilfe und wichtige Nummern">
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
      <path d="M12 20 C5 15 3 11.5 3 8.5 C3 6 5 4 7.5 4 C9.5 4 11 5.2 12 6.8 C13 5.2 14.5 4 16.5 4 C19 4 21 6 21 8.5 C21 11.5 19 15 12 20 Z"
            fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
    </svg>
    <span>Hilfe &amp;<br />Nummern</span>
  </button>
{:else}
<button class="hilfe-knopf" class:klein onclick={oeffnen}>
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d="M12 20 C5 15 3 11.5 3 8.5 C3 6 5 4 7.5 4 C9.5 4 11 5.2 12 6.8 C13 5.2 14.5 4 16.5 4 C19 4 21 6 21 8.5 C21 11.5 19 15 12 20 Z"
          fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
  </svg>
  {text}
</button>
{/if}

{#if offen}
  <div class="hilfe-seite" use:nachOben role="dialog" aria-modal="true" aria-labelledby="hilfe-titel" transition:fade={{ duration: 150 }}>
    <div class="innen">
      <div class="kopf">
        <h1 id="hilfe-titel">Hilfe & wichtige Nummern</h1>
        <button class="zu" onclick={schliessen} aria-label="Schließen">✕</button>
      </div>

      <section class="karte warm">
        <h2>Wenn es gerade dunkel ist</h2>
        <p>Manchmal wird alles zu viel – der Schmerz, die Müdigkeit, die Gedanken, die nicht aufhören wollen.
          Wenn du dich leer, hoffnungslos oder einfach nur erschöpft fühlst, dann ist das <strong>kein Zeichen von Schwäche</strong>.
          Es zeigt, wie lange du schon wie viel trägst.</p>
        <p>Du musst das nicht allein schaffen. Bei der <strong>TelefonSeelsorge</strong> sind Menschen, die dir einfach zuhören –
          kostenlos, anonym, Tag und Nacht. Du musst nichts erklären und nichts beweisen. Du darfst auch anrufen, wenn du
          nicht weißt, was du sagen sollst.</p>
        <p class="wichtig">Wenn du daran denkst, nicht mehr leben zu wollen, oder dich gerade nicht sicher fühlst:
          Bitte ruf sofort die <a href="tel:112">112</a> an oder geh in die nächste Notaufnahme. Du bist es wert, dass jemand für dich da ist.</p>
        <p>Und wenn du magst: Sag einem Menschen, dem du vertraust, wie es dir wirklich geht. Ein einziger Satz reicht –
          <em>„Mir geht es gerade nicht gut.“</em></p>
        <a class="gross" href="tel:08001110111">📞 TelefonSeelsorge anrufen · 0800 111 0 111</a>
      </section>

      {#snippet liste(titel: string, eintraege: typeof NOTFALL)}
        <h2>{titel}</h2>
        <ul>
          {#each eintraege as e}
            <li class="karte">
              <a href="tel:{e.wahl}" aria-label="{e.name} anrufen: {e.nr}"><span class="nr">{e.nr}</span></a>
              <div class="text"><strong>{e.name}</strong><br /><small>{e.info}</small></div>
            </li>
          {/each}
        </ul>
      {/snippet}

      <!-- Alle drei Listen in EINEM Raster (Wunsch 22.11.2026): Nummern links, alle gleich breit;
           Texte rechtsbündig; alle Zeilen gleich breit, aber nur so breit wie nötig -->
      <div class="nummern">
        {@render liste('📱 Im Notfall', NOTFALL)}
        {@render liste('👂 Jemand, der zuhört', ZUHOEREN)}
        {@render liste('❤️ Weitere Hilfe', WEITERE)}
      </div>

      <p class="leise klein-text">Alle Nummern gelten bundesweit in Deutschland (Stand: November 2026). Die App merkt sich nicht,
        ob du diese Seite geöffnet oder jemanden angerufen hast.</p>
      <button class="haupt breit" onclick={schliessen}>Zurück</button>
    </div>
  </div>
{/if}

<style>
  .hilfe-knopf {
    display: inline-flex; justify-content: center; align-items: center; gap: 8px; min-height: 48px; padding: 0 16px; border-radius: 14px; cursor: pointer;
    font: inherit; font-weight: 500; color: var(--text); background: var(--karte);
    border: 1.5px solid color-mix(in srgb, #D97C76 55%, transparent);
  }
  .hilfe-knopf svg { color: #C9605A; }
  /* Eck-Variante: Herz oben, zwei kurze Zeilen darunter – passt in die rechte obere Ecke */
  .hilfe-ecke {
    display: grid; justify-items: center; gap: 1px; width: 62px; min-height: 56px; padding: 5px 2px 4px; border-radius: 14px; cursor: pointer;
    font: inherit; font-size: 0.66rem; line-height: 1.15; font-weight: 500; color: var(--text); background: var(--karte);
    border: 1.5px solid color-mix(in srgb, #D97C76 50%, transparent); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
  }
  .hilfe-ecke svg { color: #C9605A; }
  .hilfe-ecke:active { transform: scale(0.96); }
  .hilfe-knopf.klein { min-height: 44px; font-size: 0.9rem; font-weight: 400; }
  .hilfe-seite { position: fixed; inset: 0; z-index: 50; background: var(--hintergrund); overflow: auto; padding-top: env(safe-area-inset-top); }
  .innen { max-width: 720px; margin: 0 auto; padding: 16px 18px 40px; display: grid; gap: 12px; }
  .kopf { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .kopf h1 { margin: 0; font-size: 1.5rem; }
  .zu { min-width: 48px; min-height: 48px; border-radius: 50%; border: none; background: var(--karte); color: var(--text); font-size: 1.2rem; cursor: pointer; }
  h2 { margin: 8px 0 0; font-size: 1.15rem; }
  .warm { display: grid; gap: 10px; line-height: 1.55; background: color-mix(in srgb, #E3CB78 18%, var(--karte)); }
  .warm h2 { margin: 0; }
  .warm p { margin: 0; }
  .wichtig { font-weight: 500; }
  .wichtig a { color: inherit; font-weight: 700; }
  .gross {
    display: block; text-align: center; padding: 14px; border-radius: 14px; text-decoration: none; font-weight: 600;
    background: var(--akzent); color: var(--auf-akzent);
  }
  /* Ein gemeinsames Raster: Spalte 1 = Nummer (so breit wie die längste), Spalte 2 = Text (höchstens 22em, sonst Umbruch).
     „subgrid“ sorgt dafür, dass alle Zeilen aller drei Listen dieselben Spaltenbreiten haben. */
  .nummern { display: grid; grid-template-columns: max-content fit-content(22em); column-gap: 14px; row-gap: 8px;
    width: fit-content; max-width: 100%; margin: 0 auto; }
  .nummern h2 { grid-column: 1 / -1; }
  ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; grid-column: 1 / -1; grid-template-columns: subgrid; }
  li { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: center; }
  li a { display: block; text-decoration: none; }
  /* Ausnahme von „alles mittig“: Texte hier rechtsbündig (Wunsch 22.11.2026) */
  .nummern .text, .nummern .text * { text-align: right !important; }
  .nummern .text { min-width: 0; }
  .nr {
    display: flex; width: 100%; box-sizing: border-box; align-items: center; justify-content: center; min-height: 48px; padding: 0 12px;
    border-radius: 12px; font-weight: 700; font-size: 1.05rem; color: var(--auf-akzent); background: var(--akzent);
  }
  small { color: var(--leise); }
  .klein-text { font-size: 0.85rem; }
</style>
