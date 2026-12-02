<!--
  Kopf3D.svelte – drehbares 3D-Modell von Kopf und Gehirn für Kopfschmerzen.
  • Mit dem Finger (oder der Maus) ziehen = drehen; Knöpfe für feste Blickrichtungen.
  • Antippen einer Stelle am Gehirn setzt den Schmerzpunkt; die Stelle wird wie jede andere
    Körperstelle in die Auswahl übernommen und mit genauem Ort gespeichert (siehe kopf3d.ts).
  • Alles wird im Gerät gerechnet und gezeichnet – keine fremde Bibliothek, kein Internet.
  Reine Zeichnung zum Zeigen einer Stelle – keine Diagnose, keine Bewertung.
-->
<script lang="ts">
  import { szene, trifft, stellenName, bildpunkt, punkte3d, REGIONEN, type Bildflaeche, type V3 } from '../design/kopf3d';

  interface Props { auswahl: string[] }
  let { auswahl = $bindable([]) }: Props = $props();

  let drehung = $state(-0.6);   // um die Hochachse (0 = Blick aufs Gesicht)
  let neigung = $state(0.15);   // nach vorn/hinten gekippt
  let groesse = $state(360);
  let flaeche: HTMLCanvasElement | undefined = $state();
  let hinweis = $state('Ziehen zum Drehen · Antippen setzt den Punkt');
  let schwebt = $state(''); // Hirnbereich unter der Maus (wird hervorgehoben und benannt)

  // Blickrichtungen zum Anspringen
  const SICHTEN: [string, number, number][] = [
    ['Vorn', 0, 0], ['Rechts', -Math.PI / 2, 0], ['Links', Math.PI / 2, 0],
    ['Hinten', Math.PI, 0], ['Oben', 0, Math.PI / 2.2], ['Schräg', -0.6, 0.15],
  ];

  // Gesetzte Punkte dieses Modells (Name → Ort), für die Markierungen auf dem Bild
  const meine = $derived(auswahl.filter((n) => punkte3d[n]));

  let bild: Bildflaeche[] = [];

  /** Modell neu zeichnen */
  function malen() {
    if (!flaeche) return;
    const c = flaeche.getContext('2d');
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    flaeche.width = groesse * dpr; flaeche.height = groesse * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, groesse, groesse);
    bild = szene(drehung, neigung, groesse);
    for (const b of bild) {
      c.beginPath();
      c.moveTo(b.punkte[0][0], b.punkte[0][1]);
      for (let i = 1; i < b.punkte.length; i++) c.lineTo(b.punkte[i][0], b.punkte[i][1]);
      c.closePath();
      c.fillStyle = b.farbe; c.strokeStyle = b.rand; c.lineWidth = 0.6;
      c.fill(); c.stroke();
      // Überfahrener Bereich: heller Schleier darüber
      if (schwebt && b.quelle?.region === schwebt) { c.fillStyle = 'rgba(107,151,190,0.40)'; c.fill(); }
    }
    // Gesetzte Punkte als Markierung (nur, wenn sie gerade vorn liegen)
    for (const n of meine) {
      const p = bildpunkt(punkte3d[n], drehung, neigung, groesse);
      if (!p.vorn) continue;
      c.beginPath(); c.arc(p.x, p.y, 8, 0, 2 * Math.PI);
      c.fillStyle = '#D8513C'; c.strokeStyle = '#3B3A36'; c.lineWidth = 2;
      c.fill(); c.stroke();
    }
  }
  $effect(malen);

  // ---------- Ziehen und Antippen ----------
  let zieht = false, startX = 0, startY = 0, startD = 0, startN = 0, bewegt = 0;

  function runter(ev: PointerEvent) {
    zieht = true; bewegt = 0;
    startX = ev.clientX; startY = ev.clientY; startD = drehung; startN = neigung;
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
  }
  /** Welcher Bereich liegt unter dem Zeiger? (vorderste Fläche zuerst) */
  function bereichBei(ev: PointerEvent): string {
    if (!flaeche) return '';
    const r = flaeche.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * groesse, y = ((ev.clientY - r.top) / r.height) * groesse;
    for (let i = bild.length - 1; i >= 0; i--) if (bild[i].quelle && trifft(bild[i], x, y)) return bild[i].quelle!.region;
    return '';
  }

  function bewegen(ev: PointerEvent) {
    // Ohne Ziehen: nur anzeigen, welcher Bereich gerade unter der Maus liegt
    if (!zieht) { if (ev.pointerType !== 'touch') schwebt = bereichBei(ev); return; }
    const dx = ev.clientX - startX, dy = ev.clientY - startY;
    bewegt = Math.max(bewegt, Math.hypot(dx, dy));
    drehung = startD + dx / 110;
    neigung = Math.max(-1.3, Math.min(1.45, startN + dy / 150)); // nicht überschlagen
  }
  function hoch(ev: PointerEvent) {
    if (!zieht) return;
    zieht = false;
    if (bewegt > 6) return; // war ein Dreh-, kein Tippvorgang
    const r = flaeche!.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * groesse, y = ((ev.clientY - r.top) / r.height) * groesse;
    // Vorderste Fläche an dieser Stelle: von vorn nach hinten suchen
    for (let i = bild.length - 1; i >= 0; i--) {
      const b = bild[i];
      if (!b.quelle || !trifft(b, x, y)) continue;
      setzen(stellenName(b.quelle), b.quelle.mitte);
      return;
    }
    hinweis = 'Daneben – bitte direkt auf das Gehirn tippen.';
  }

  /** Punkt setzen oder wieder entfernen */
  function setzen(name: string, ort: V3) {
    if (auswahl.includes(name)) {
      auswahl = auswahl.filter((x) => x !== name);
      hinweis = `${name.split('– ')[1]} wieder entfernt.`;
      return;
    }
    punkte3d[name] = ort;
    auswahl = [...auswahl, name];
    hinweis = `✓ ${name.split('– ')[1]} eingetragen.`;
  }

  /** Breite messen, damit das Modell auf jedem Gerät passt */
  function messen(el: HTMLDivElement) {
    const b = new ResizeObserver(() => (groesse = Math.max(240, Math.min(el.clientWidth, 460))));
    b.observe(el);
    return { destroy: () => b.disconnect() };
  }
</script>

<div class="k3d" use:messen>
  <div class="sichten" role="group" aria-label="Blickrichtung">
    {#each SICHTEN as [t, d, n]}
      <button onclick={() => { drehung = d; neigung = n; }}>{t}</button>
    {/each}
  </div>

  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <canvas bind:this={flaeche} style:width="{groesse}px" style:height="{groesse}px"
          onpointerdown={runter} onpointermove={bewegen} onpointerup={hoch} onpointercancel={() => (zieht = false)} onpointerleave={() => (schwebt = '')}
          aria-label="Drehbares Modell von Kopf und Gehirn. Punkte lassen sich auch in der Liste unten setzen."
  ></canvas>

  <p class="hinweis" aria-live="polite">{schwebt || hinweis}</p>

  <!-- Legende: welche Farbe ist welcher Bereich? -->
  <p class="legende">
    {#each Object.entries(REGIONEN) as [name, farbe]}<span><i style:background={farbe}></i>{name}</span>{/each}
  </p>

  <!-- Gesetzte Punkte: auch ohne Tippen auf dem Bild wieder löschbar -->
  {#if meine.length}
    <ul class="gesetzt">
      {#each meine as n (n)}
        <li><span class="punkt"></span>{n.split('– ')[1]}
          <button aria-label="{n} entfernen" onclick={() => (auswahl = auswahl.filter((x) => x !== n))}>✕</button></li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .k3d { display: grid; gap: 8px; justify-items: center; }
  canvas { touch-action: none; cursor: grab; border-radius: 16px; background: color-mix(in srgb, var(--leise) 7%, var(--karte)); }
  canvas:active { cursor: grabbing; }
  .sichten { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .sichten button {
    min-height: 40px; padding: 0 12px; border-radius: 999px; cursor: pointer; font-size: 0.88rem; color: var(--text);
    border: 1px solid color-mix(in srgb, var(--leise) 35%, transparent); background: transparent;
  }
  .sichten button:hover { border-color: var(--blau); color: var(--blau); }
  .hinweis { margin: 0; text-align: center; color: var(--leise); font-size: 0.9rem; min-height: 1.3em; }
  .legende { margin: 0; display: flex; flex-wrap: wrap; gap: 4px 12px; justify-content: center; font-size: 0.82rem; color: var(--leise); }
  .legende span { display: inline-flex; justify-content: center; align-items: center; gap: 5px; }
  .legende i { width: 13px; height: 13px; border-radius: 4px; border: 1px solid #5f5f58; display: inline-block; }
  .gesetzt { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; width: 100%; }
  .gesetzt li { display: flex; justify-content: center; align-items: center; gap: 8px; }
  .punkt { width: 13px; height: 13px; border-radius: 50%; background: #D8513C; border: 1px solid #3B3A36; flex-shrink: 0; }
  .gesetzt button { min-height: 36px; min-width: 36px; border-radius: 10px; cursor: pointer; color: var(--text);
    border: 1px solid color-mix(in srgb, var(--leise) 35%, transparent); background: transparent; margin-left: auto; }
</style>
