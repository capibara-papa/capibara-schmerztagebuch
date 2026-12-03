// anatomie.ts – anatomisch geformte Detailansichten (Ebene 2 und 3): Sammelstelle.
// Ebene 1 = ganze Figur (koerper.ts). Doppeltippen öffnet hier die Region (Ebene 2),
// Zonen mit `tiefer` lassen sich ein weiteres Mal vergrößern (Ebene 3).
//
// Gezeichnet wird jeweils die RECHTE Körperseite; für links wird gespiegelt.
// Vorderansicht: rechte Körperseite der Person = links im Bild.
// Es sind reine Ortsangaben (wo tut es weh?) – keine Diagnosen.
//
// Aufbau jeder Ansicht:
//   umriss – erkennbare Silhouette des Körperteils (gefüllt, nicht antippbar)
//   zonen  – antippbare Bereiche, liegen innerhalb der Silhouette
//   linien – feine Andeutungen (Gesicht, Muskeln, Gelenkfalten), nur Zeichnung
//
// Die Zeichnungen liegen je Körperregion in ansichten/<region>.ts (außen und in der Tiefe),
// die Zeichenhelfer in form.ts, die Typen in typen.ts, die Wege in die Tiefe in wege.ts.
// Diese Datei setzt das Verzeichnis ANSICHTEN zusammen und reicht die Namen weiter.

import type { Ansicht } from './typen';
import { erweitern } from './wege';
import { knie, kniescheibe } from './ansichten/knie';
import { ruecken, hws, bws, lws } from './ansichten/ruecken';
import { kopf } from './ansichten/kopf';
import { hals } from './ansichten/hals';
import { schulter } from './ansichten/schulter';
import { ellenbogen } from './ansichten/arm';
import { hand, finger, daumen } from './ansichten/hand';
import { fuss, grosszehe } from './ansichten/fuss';
import { rumpf } from './ansichten/rumpf';
import { huefte } from './ansichten/huefte';
import { unterschenkel } from './ansichten/unterschenkel';

export type { AZone, Ansicht } from './typen';
export { G } from './form';

// ---------- Verzeichnis aller Ansichten ----------
export const ANSICHTEN: Record<string, Ansicht> = {
  knie, kniescheibe, ruecken, hws, bws, lws, kopf, hals, schulter, ellenbogen, hand, finger, daumen,
  fuss, grosszehe, rumpf, huefte, unterschenkel,
};

// ---------- Orthopädische Tiefenansichten (Ebene 3 bis 5) eintragen ----------
erweitern(ANSICHTEN);
