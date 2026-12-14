<!--
  Hallo.svelte – die erste Seite (Wunsch 20.11.2026): nur eine warme Begrüßung.
  Alles zum Eintragen steht unter „Doku“. Hier: Gruß mit Namen, Datum, eine kleine Anerkennung,
  der Spruch des Tages und ein Knopf zur Doku. Hilfe & Nummern als Herz oben rechts.
-->
<script lang="ts">
  import HilfeKnopf from '../komponenten/HilfeKnopf.svelte';
  import SicherungKarte from '../komponenten/SicherungKarte.svelte';
  import WirkungFrage from '../komponenten/WirkungFrage.svelte';
  import { ALLEIN } from '../basis';
  import { anamnese } from '../anamnese.svelte';
  import { befindlichkeiten, schmerzEintraege } from '../daten/beispiel';
  import { spruchDesTages, gruss } from '../sprueche';
  import { einstellungen } from '../einstellungen.svelte';

  // zuWerten (22.11.2026): Knopf „Werte“ direkt neben „Zur Doku“ (Blutzucker, Blutdruck, Insulin …)
  interface Props { weiter: () => void; zuWerten?: () => void }
  let { weiter, zuWerten }: Props = $props();

  const jetzt = new Date();
  const spruch = spruchDesTages(jetzt);
  const vorname = $derived(anamnese.vorname.trim());
  const datumHeute = jetzt.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  const istHeute = (iso?: string) => !!iso && new Date(iso).toDateString() === new Date().toDateString();

  // Heute schon etwas eingetragen?
  const heuteSchon = $derived([...befindlichkeiten, ...schmerzEintraege].some((e) => istHeute(e.ereignis)));

  // An wie vielen der letzten 7 Kalendertage (einschließlich heute) wurde etwas eingetragen? Anerkennung, kein Druck.
  const tageDieseWoche = $derived.by(() => {
    const anfang = new Date(); anfang.setHours(0, 0, 0, 0); anfang.setDate(anfang.getDate() - 6);
    const morgen = new Date(); morgen.setHours(24, 0, 0, 0);
    const tage = new Set<string>();
    for (const e of [...befindlichkeiten, ...schmerzEintraege]) {
      const t = Date.parse(e.ereignis);
      if (t >= anfang.getTime() && t < morgen.getTime()) tage.add(new Date(t).toDateString());
    }
    return tage.size;
  });

  /** Ein freundlicher Satz passend zur Tageszeit und dazu, ob heute schon etwas notiert ist */
  const zuspruch = $derived.by(() => {
    const h = jetzt.getHours();
    if (h >= 23 || h < 5) return 'Schön, dass du da bist. Gönn dir bald etwas Ruhe.';
    if (heuteSchon) return 'Du hast heute schon auf dich geachtet – das ist gut so.';
    if (h < 11) return 'Schön, dass du da bist. Starte sanft in deinen Tag.';
    if (h < 17) return 'Schön, dass du da bist. Nimm dir einen Moment nur für dich.';
    return 'Schön, dass du da bist. Lass den Tag in Ruhe ausklingen.';
  });
</script>

<div class="seite hallo">
  <div class="hilfe-ecke-platz"><HilfeKnopf ecke /></div>

  <section class="karte begruessung">
    <p class="sonne" aria-hidden="true">{jetzt.getHours() >= 5 && jetzt.getHours() < 17 ? '☀️' : '🌙'}</p>
    <h1>{gruss(jetzt)}{vorname ? `, ${vorname}` : ''}!</h1>
    <p class="datum">{datumHeute}</p>
    <p class="zuspruch">{zuspruch}</p>
    {#if tageDieseWoche >= 2}<p class="lob">Diese Woche an {tageDieseWoche} Tagen auf dich geachtet 💚</p>{/if}
  </section>

  <blockquote class="spruch">
    <span class="titel">Gedanke für heute</span>
    <span class="anf" aria-hidden="true">„</span>{spruch.text}<span class="anf" aria-hidden="true">“</span>
    {#if spruch.quelle}<cite>– {spruch.quelle}</cite>{/if}
  </blockquote>

  <!-- Rückfrage nach einer Einnahme (Paket D): „Wie ist der Schmerz jetzt?“ -->
  <WirkungFrage {weiter} />

  <!-- U1 (14.12.2026): EIN Hauptknopf „Zur Doku“ über die volle Breite, „Werte“ als Zweitknopf darunter -->
  <div class="knoepfe">
    <button class="haupt los" onclick={weiter}>✎ Zur Doku</button>
    {#if zuWerten && einstellungen.werteBereich !== false}
      <button class="zweit los werte" onclick={zuWerten} aria-label="Werte: Blutzucker, Blutdruck, Insulin"><span aria-hidden="true">💧❤️💉</span> Werte</button>
    {/if}
  </div>
  <p class="leise klein">Eintragen, wie es dir geht – oder Blutzucker, Blutdruck und Insulin.</p>
  <!-- Handy-App: Erinnerung an die Sicherung, wenn seit 14 Tagen keine gemacht wurde -->
  {#if ALLEIN}<SicherungKarte kurz />{/if}
</div>

<style>
  .hallo { max-width: 600px; text-align: center; align-items: center; position: relative; gap: 16px; }
  .hilfe-ecke-platz { position: absolute; top: 12px; right: 14px; z-index: 1; }
  @media (min-width: 700px) { .hilfe-ecke-platz { top: 24px; right: 28px; } }
  .begruessung { width: 100%; display: grid; gap: 6px; justify-items: center; padding: 28px 18px 22px; margin-top: 52px; }
  /* Begrüßung gleitet beim Öffnen 8 px hoch und blendet ein; Sonne dreht sich einmal leicht und bleibt so */
  .begruessung { animation: hochgleiten 250ms ease-out both; }
  @keyframes hochgleiten { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  .sonne { margin: 0; font-size: 2.4rem; line-height: 1; display: inline-block; animation: sonnendreh 1.2s ease-out forwards; }
  @keyframes sonnendreh { from { transform: rotate(0deg); } to { transform: rotate(20deg); } }
  @media (prefers-reduced-motion: reduce) {
    .begruessung { animation: none; }
    .sonne { animation: none; transform: rotate(20deg); }
  }
  h1 { margin: 0; font-size: 1.8rem; }
  @media (max-width: 480px) { h1 { font-size: 1.5rem; } }
  .datum { margin: 0; color: var(--leise); }
  .zuspruch { margin: 6px 0 0; font-size: 1.05rem; line-height: 1.45; max-width: 30em; }
  .lob { margin: 0; color: var(--leise); font-size: 0.92rem; }
  .spruch {
    width: 100%; box-sizing: border-box; margin: 0; padding: 16px 20px; border-radius: 16px; font-style: italic; line-height: 1.5;
    font-size: 1.05rem; background: color-mix(in srgb, var(--akzent) 18%, transparent);
  }
  .spruch .titel { display: block; font-style: normal; font-size: 0.8rem; color: var(--leise); margin-bottom: 4px; letter-spacing: 0.03em; }
  .spruch .anf { color: var(--leise); font-weight: 700; font-style: normal; }
  .spruch cite { display: block; font-size: 0.85rem; color: var(--leise); margin-top: 4px; font-style: normal; }
  .los { min-height: 56px; min-width: min(100%, 280px); font-size: 1.1rem; border-radius: 16px; }
  .klein { margin: 0; font-size: 0.88rem; }
  .knoepfe { display: flex; flex-direction: column; gap: 10px; width: 100%; }
  .knoepfe .los { width: 100%; min-width: 0; height: 56px; white-space: nowrap; }
  /* Zweitknopf „Werte“: Rand in Akzentfarbe, Hintergrund wie eine Karte */
  .knoepfe .werte { border: 1.5px solid var(--akzent); background: var(--karte); color: var(--text); }
</style>
