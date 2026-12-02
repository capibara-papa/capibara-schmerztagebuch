<!--
  Zuruecksetzen.svelte – „Zurücksetzen“ in Mein Bereich (Wunsch 20.11.2026).
  Ablauf: Was soll zurückgesetzt werden? → genaue Erklärung (was passiert, was bleibt, wie man es zurückholt)
          → „Verstanden“ ankreuzen → falls eine PIN festgelegt ist: PIN eingeben
          → ZWEITE Abfrage „Bist du ganz sicher?“ (Wunsch 23.11.2026) → ausführen.
  Gelöscht wird nichts: Das Schmerztagebuch hängt nur neue Einträge an (nachvollziehbar, siehe speicher.svelte.ts).
-->
<script lang="ts">
  import { einstellungen, zuruecksetzen, farbenAnwenden, speichern } from '../einstellungen.svelte';
  import { pinPruefwert } from '../pin';
  import { neuAnfangen, neubeginnAufheben, aktuellerNeubeginn } from '../daten/speicher.svelte';
  import { ALLEIN } from '../basis';

  type Art = 'einstellungen' | 'neu' | 'aufheben';
  let art: Art | null = $state(null);
  let verstanden = $state(false);
  let pin = $state('');
  let fehler = $state('');
  let fertig = $state('');
  let nochmal = $state(false); // zweite Sicherheitsabfrage sichtbar
  let versuche = 0;
  let gesperrtBis = 0;

  const hatPin = $derived(!!einstellungen.tagebuchPin);
  const neubeginn = $derived(aktuellerNeubeginn());
  const datum = (iso: string) => new Date(iso).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  function waehlen(a: Art) { art = a; verstanden = false; pin = ''; fehler = ''; fertig = ''; nochmal = false; }
  function abbrechen() { art = null; verstanden = false; pin = ''; fehler = ''; nochmal = false; }

  function ausfuehren() {
    fehler = '';
    if (!verstanden) { fehler = 'Bitte zuerst ankreuzen, dass du verstanden hast, was passiert.'; return; }
    const p = einstellungen.tagebuchPin;
    if (p) {
      if (Date.now() < gesperrtBis) { fehler = 'Zu viele Versuche. Bitte 30 Sekunden warten.'; return; }
      if (pinPruefwert(pin, p.salz) !== p.hash) {
        pin = '';
        if (++versuche >= 5) { gesperrtBis = Date.now() + 30_000; versuche = 0; fehler = 'Zu viele Versuche. Bitte 30 Sekunden warten.'; }
        else fehler = 'Die PIN stimmt nicht.';
        return;
      }
    }
    // Zweite Abfrage: erst beim zweiten, ausdrücklichen „Ja, wirklich …“ wird ausgeführt
    if (!nochmal) { nochmal = true; return; }
    nochmal = false;
    if (art === 'einstellungen') {
      // PIN und eigene Medikament-Notizen sind keine „Einstellungen“ – die bleiben
      const behalten = { tagebuchPin: einstellungen.tagebuchPin, medikamentNotizen: einstellungen.medikamentNotizen };
      zuruecksetzen();
      Object.assign(einstellungen, behalten);
      speichern();
      farbenAnwenden(); // danach startet die Ersteinrichtung
    } else if (art === 'neu') {
      neuAnfangen();
      fertig = '✓ Neu angefangen. Deine bisherigen Einträge sind ausgeblendet – hier kannst du das jederzeit aufheben.';
    } else if (art === 'aufheben') {
      neubeginnAufheben();
      fertig = '✓ Aufgehoben. Deine früheren Einträge sind wieder da.';
    }
    art = null; verstanden = false; pin = '';
  }
</script>

<div class="karte zr">
  {#if !art}
    <p class="leise">Hier kannst du die App zurücksetzen. Du bekommst vorher genau erklärt, was passiert – und musst zustimmen.</p>
    <div class="wahl">
      <button class="zweit" onclick={() => waehlen('einstellungen')}>⚙️ Einstellungen zurücksetzen</button>
      <button class="zweit warn" onclick={() => waehlen('neu')}>🔄 Tagebuch neu anfangen</button>
      {#if neubeginn}
        <button class="zweit" onclick={() => waehlen('aufheben')}>↩ Neuanfang vom {datum(neubeginn.eingabe)} aufheben</button>
      {/if}
    </div>
    {#if fertig}<p class="ok" role="status">{fertig}</p>{/if}
  {:else}
    <div class="erklaerung" role="region" aria-label="Was passiert beim Zurücksetzen?">
      {#if art === 'einstellungen'}
        <h3>⚙️ Einstellungen zurücksetzen</h3>
        <p><strong>Das passiert:</strong> Aussehen (Farben, Schrift, hell/dunkel), Bedienung (Figur, Eingabeart),
          Erinnerung und ausgeblendete Schmerz-Kacheln gehen auf den Anfangszustand zurück.
          Danach startet die Ersteinrichtung, in der du alles neu wählst.</p>
        <p><strong>Das bleibt:</strong> alle Einträge, deine persönlichen Angaben, die Tagebuch-PIN und deine Notizen zu Medikamenten.</p>
        <p><strong>Zurückholen:</strong> Die alten Einstellungen bleiben {ALLEIN ? 'im Handy' : 'auf dem Server'} nachvollziehbar gespeichert,
          einen Knopf zum Zurückholen gibt es aber nicht – du stellst sie einfach neu ein.</p>
      {:else if art === 'neu'}
        <h3>🔄 Tagebuch neu anfangen</h3>
        <p><strong>Das passiert:</strong> Alle bisherigen Einträge werden ausgeblendet – Befinden, Schmerzen und Beschwerden,
          Medikamente, Auslöser, Arztfragen, Tagebuch-Texte und Fotos. Doku, Verlauf, Tagebuch und Report beginnen leer.</p>
        <p><strong>Das bleibt:</strong> deine persönlichen Angaben (Mein Bereich → Meine Person), alle Einstellungen und die PIN.</p>
        <p><strong>Wichtig:</strong> Es wird <strong>nichts gelöscht</strong>. {ALLEIN
          ? 'Die Einträge bleiben im Handy und in deinen Sicherungen erhalten.'
          : 'Die Einträge bleiben auf dem Server und in der nächtlichen Sicherung erhalten und sind unter „Nachvollziehbarkeit“ weiter vermerkt.'}
          Du kannst den Neuanfang <strong>hier jederzeit aufheben</strong>, dann ist alles wieder da.</p>
      {:else}
        <h3>↩ Neuanfang aufheben</h3>
        <p><strong>Das passiert:</strong> Alle Einträge von vor dem {neubeginn ? datum(neubeginn.eingabe) : ''} werden wieder angezeigt –
          zusammen mit allem, was du seitdem eingetragen hast.</p>
      {/if}

      <label class="haken"><input type="checkbox" bind:checked={verstanden} /> Ich habe verstanden, was passiert.</label>
      {#if hatPin}
        <label class="pin">Zur Sicherheit: deine Tagebuch-PIN
          <input type="password" inputmode="numeric" autocomplete="off" maxlength="8" bind:value={pin}
                 onkeydown={(e) => e.key === 'Enter' && ausfuehren()} />
        </label>
      {/if}
      {#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}
      {#if !nochmal}
        <div class="wahl">
          <button class="zweit" onclick={abbrechen}>Abbrechen</button>
          <button class="haupt" class:warn-voll={art === 'neu'} disabled={!verstanden || (hatPin && pin.length < 4)} onclick={ausfuehren}>
            {art === 'einstellungen' ? 'Einstellungen zurücksetzen' : art === 'neu' ? 'Jetzt neu anfangen' : 'Aufheben'}
          </button>
        </div>
      {:else}
        <!-- Zweite Abfrage (23.11.2026) -->
        <div class="nochmal" role="alertdialog" aria-labelledby="zr-nochmal">
          <p id="zr-nochmal"><strong>Bist du ganz sicher?</strong><br />
            {art === 'einstellungen' ? 'Alle Einstellungen gehen auf den Anfang zurück.'
              : art === 'neu' ? 'Alle bisherigen Einträge verschwinden aus der Anzeige.' : 'Alle früheren Einträge werden wieder angezeigt.'}</p>
          <div class="wahl">
            <button class="zweit" onclick={abbrechen}>Nein, abbrechen</button>
            <button class="haupt" class:warn-voll={art !== 'aufheben'} onclick={ausfuehren}>
              {art === 'einstellungen' ? 'Ja, wirklich zurücksetzen' : art === 'neu' ? 'Ja, wirklich neu anfangen' : 'Ja, aufheben'}
            </button>
          </div>
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .zr { display: grid; gap: 12px; justify-items: center; text-align: center; }
  .zr p { margin: 0; }
  .wahl { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
  .warn { color: #B3261E; border-color: color-mix(in srgb, #B3261E 45%, transparent); }
  .warn-voll { background: #B3261E; border-color: #B3261E; color: #fff; }
  .erklaerung { display: grid; gap: 10px; justify-items: center; max-width: 34em; }
  .erklaerung h3 { margin: 0; }
  .erklaerung p { line-height: 1.45; }
  .haken { display: flex; gap: 10px; align-items: center; justify-content: center; font-weight: 500; cursor: pointer; min-height: 44px; }
  .haken input { width: 22px; height: 22px; }
  .pin { display: grid; gap: 6px; justify-items: center; }
  .pin input { min-height: 48px; width: 12em; border-radius: 12px; font-size: 1.3rem; letter-spacing: 0.3em; text-align: center;
    color: var(--text); background: var(--karte); border: 1.5px solid color-mix(in srgb, var(--leise) 50%, transparent); }
  .fehler { color: #B3261E; }
  .nochmal { display: grid; gap: 10px; justify-items: center; padding: 12px 14px; border-radius: 14px;
    border: 2px solid #B3261E; background: color-mix(in srgb, #B3261E 8%, var(--karte)); }
  .ok { color: var(--text); font-weight: 500; }
</style>
