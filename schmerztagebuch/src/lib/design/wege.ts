// wege.ts – Wege in die Tiefe: welche Außenstelle führt in welche Tiefenansicht (TIEFER),
// welche Teile einer Tiefenansicht passen zur angetippten Fläche (FOKUS), und das Zusammensetzen
// aller Tiefenansichten in das Verzeichnis (erweitern). Die Zeichnungen liegen in ansichten/.

import type { Ansicht } from './typen';
import { schulter_vorn_tief, schulter_hinten_tief, rotatoren, ac_gelenk, schluesselbein, oberarmkopf, gelenkpfanne, bizepssehne } from './ansichten/schulter';
import { sehne_abschnitte, band_abschnitte, wirbel_segment } from './ansichten/allgemein';
import { knie_tief, meniskus } from './ansichten/knie';
import { huefte_tief } from './ansichten/huefte';
import { isg, ruecken_tief } from './ansichten/ruecken';
import { ellenbogen_tief } from './ansichten/arm';
import { handgelenk_tief } from './ansichten/hand';
import { sprunggelenk_tief, zehe, vorfuss_tief } from './ansichten/fuss';
import { kiefergelenk, kopf_tief, hinterkopf_tief } from './ansichten/kopf';
import { brustkorb_tief, brust_tief, bauchwand_tief, leiste_tief } from './ansichten/rumpf';
import { hals_tief } from './ansichten/hals';
import { unterschenkel_tief } from './ansichten/unterschenkel';

/** Alle Tiefenansichten (Reihenfolge wie bisher – bestimmt die Reihenfolge im Verzeichnis) */
const NEU: Record<string, Ansicht> = {
  schulter_vorn_tief, schulter_hinten_tief, rotatoren, sehne_abschnitte, ac_gelenk, schluesselbein, oberarmkopf, gelenkpfanne, bizepssehne,
  knie_tief, meniskus, band_abschnitte, wirbel_segment, huefte_tief, isg, ellenbogen_tief, handgelenk_tief, sprunggelenk_tief, kiefergelenk,
  brustkorb_tief, brust_tief, bauchwand_tief, leiste_tief,
  hals_tief, ruecken_tief, unterschenkel_tief, kopf_tief, zehe, vorfuss_tief, hinterkopf_tief,
};

/**
 * Verknüpfungen: Welche Stelle einer vorhandenen Außenansicht führt in welche Tiefenansicht?
 * (Ansicht → Name der Stelle → Kennung der tieferen Ansicht)
 */
const TIEFER: Record<string, Record<string, string>> = {
  schulter: {
    'Schulter-Nacken-Übergang': 'schulter_vorn_tief', 'Schlüsselbein': 'schluesselbein',
    'Schultereckgelenk (AC-Gelenk)': 'ac_gelenk', 'Schulterhöhe außen (Deltamuskel)': 'schulter_vorn_tief',
    'Schulter vorn': 'schulter_vorn_tief', 'Bizepssehne / Oberarm vorn': 'bizepssehne', 'Achsel': 'schulter_vorn_tief',
    'Brustmuskel oben': 'schulter_vorn_tief',
    'Nacken-Schulter (oben hinten)': 'schulter_hinten_tief', 'Schulter hinten': 'schulter_hinten_tief',
    'Schulterblatt oben': 'schulter_hinten_tief', 'Schulterblatt innerer Rand': 'schulter_hinten_tief',
    'Schulterblatt Mitte und unten': 'schulter_hinten_tief',
  },
  // '*' = alle Stellen dieser Ansicht, die noch keine tiefere Ansicht haben
  knie: { '*': 'knie_tief' },
  huefte: { '*': 'huefte_tief' },
  hals: { '*': 'hals_tief' },
  // Brust und Bauch: je nach Stelle in die passende Tiefenansicht
  rumpf: {
    'Brust rechts': 'brust_tief', 'Brust links': 'brust_tief',
    'Brustbein': 'brustkorb_tief', 'Rippenbogen rechts': 'brustkorb_tief', 'Rippenbogen links': 'brustkorb_tief',
    'Leiste rechts': 'leiste_tief', 'Leiste links': 'leiste_tief',
    'Schambein': 'leiste_tief', 'Genitalbereich': 'leiste_tief',
    // Genitalien (18.11.2026): keine Tiefenansicht – leer heißt „nicht genauer“
    'Penis': '', 'Hoden rechts': '', 'Hoden links': '', 'Vulva / Schamlippen': '',
    '*': 'bauchwand_tief',   // alle Bauchfelder
  },
  hws: { '*': 'wirbel_segment' }, bws: { '*': 'wirbel_segment' }, lws: { '*': 'wirbel_segment' },
  ruecken: { 'Iliosakralgelenk links': 'isg', 'Iliosakralgelenk rechts': 'isg', '*': 'ruecken_tief' },
  kopf: {
    'Kiefergelenk rechts': 'kiefergelenk', 'Kiefergelenk links': 'kiefergelenk',
    // 21.11.2026: „Hinterkopf unten“ führte wie der Nackenansatz in den Hals – jetzt eigene Ansicht von hinten
    'Schädelbasis / Nackenansatz': 'hals_tief', 'Hinterkopf unten': 'hinterkopf_tief',
    'Hinter dem Ohr links': 'hinterkopf_tief', 'Hinter dem Ohr rechts': 'hinterkopf_tief',
    '*': 'kopf_tief',
  },
  ellenbogen: {
    'Ellenbeuge': 'ellenbogen_tief', 'Ellenbogen außen': 'ellenbogen_tief', 'Ellenbogen innen': 'ellenbogen_tief',
    'Ellenbogenspitze': 'ellenbogen_tief', 'Oberarm hinten (Trizeps)': 'ellenbogen_tief',
    'Oberarm vorn (Bizeps)': 'ellenbogen_tief', 'Unterarm Beugeseite': 'ellenbogen_tief',
    'Unterarm Streckseite': 'ellenbogen_tief',
  },
  hand: {
    'Handgelenk Mitte': 'handgelenk_tief', 'Handgelenk Daumenseite': 'handgelenk_tief', 'Handgelenk Kleinfingerseite': 'handgelenk_tief',
    'Handrücken': 'handgelenk_tief', 'Handfläche Mitte': 'handgelenk_tief', 'Daumenballen': 'handgelenk_tief', 'Kleinfingerballen': 'handgelenk_tief',
  },
  fuss: {
    'Sprunggelenk vorn': 'sprunggelenk_tief', 'Innenknöchel': 'sprunggelenk_tief', 'Außenknöchel': 'sprunggelenk_tief',
    'Achillessehne / Ferse hinten': 'sprunggelenk_tief', 'Fußrücken': 'sprunggelenk_tief', 'Ferse unten': 'sprunggelenk_tief',
    'Fußgewölbe (Innenseite)': 'sprunggelenk_tief', 'Fußaußenrand': 'sprunggelenk_tief', 'Sohle Mitte': 'sprunggelenk_tief',
    'Großzehengrundgelenk (Ballen innen)': 'vorfuss_tief', 'Mittelfußköpfchen (Vorfuß oben)': 'vorfuss_tief',
    'Großzehenballen': 'vorfuss_tief', 'Vorfußballen': 'vorfuss_tief',
    '2. Zehe': 'zehe', '3. Zehe': 'zehe', '4. Zehe': 'zehe', '5. Zehe': 'zehe',
    'Großzehe unten': 'grosszehe', '2. Zehe unten': 'zehe', '3. Zehe unten': 'zehe',
    '4. Zehe unten': 'zehe', '5. Zehe unten': 'zehe',
  },
  unterschenkel: { 'Achillessehne': 'sehne_abschnitte', '*': 'unterschenkel_tief' },
};

/**
 * Fokus (Wunsch 21.11.2026: „ich komme zur gleichen Stelle“): Mehrere Flächen teilen sich eine Tiefenansicht.
 * Hier steht je „Tiefenansicht|angetippte Fläche“, welche Teile dazu passen – die werden hervorgehoben und
 * in der Liste zuerst gezeigt, der Rest wird blass (bleibt aber antippbar).
 */
export const FOKUS: Record<string, string[]> = {
  'kopf_tief|Scheitel': ['Scheitelbein', 'Schädelnaht (Kranznaht)'],
  'kopf_tief|Stirn': ['Stirnbein', 'Stirnhöhle', 'Nervenaustritt über dem Auge (Stirnnerv)'],
  'kopf_tief|Schläfe rechts': ['Schläfenmuskel', 'Jochbein (Wangenknochen)'],
  'kopf_tief|Schläfe links': ['Schläfenmuskel', 'Jochbein (Wangenknochen)'],
  'kopf_tief|Augenbereich rechts': ['Nervenaustritt über dem Auge (Stirnnerv)', 'Nervenaustritt unter dem Auge', 'Stirnhöhle'],
  'kopf_tief|Augenbereich links': ['Nervenaustritt über dem Auge (Stirnnerv)', 'Nervenaustritt unter dem Auge', 'Stirnhöhle'],
  'kopf_tief|Nase / Nebenhöhlen': ['Stirnhöhle', 'Kieferhöhle', 'Nervenaustritt unter dem Auge'],
  'kopf_tief|Wange rechts': ['Jochbein (Wangenknochen)', 'Kieferhöhle', 'Kaumuskel (Masseter)', 'Nervenaustritt unter dem Auge'],
  'kopf_tief|Wange links': ['Jochbein (Wangenknochen)', 'Kieferhöhle', 'Kaumuskel (Masseter)', 'Nervenaustritt unter dem Auge'],
  'kopf_tief|Ohr rechts': ['Ohr', 'Kiefergelenk'],
  'kopf_tief|Ohr links': ['Ohr', 'Kiefergelenk'],
  'kopf_tief|Mund / Zähne': ['Unterkiefer', 'Kaumuskel (Masseter)', 'Kieferhöhle'],
  'kopf_tief|Unterkiefer / Kinn': ['Unterkiefer', 'Nervenaustritt am Kinn', 'Kaumuskel (Masseter)'],
  'kopf_tief|Hinterkopf oben': ['Scheitelbein', 'Hinterhauptbein', 'Schädelnaht (Kranznaht)'],
  'hinterkopf_tief|Hinter dem Ohr links': ['Warzenfortsatz links', 'Kleiner Hinterhauptnerv links', 'Nackenmuskel-Ansatz links'],
  'hinterkopf_tief|Hinter dem Ohr rechts': ['Warzenfortsatz rechts', 'Kleiner Hinterhauptnerv rechts', 'Nackenmuskel-Ansatz rechts'],
};

/** Trägt die Tiefenansichten und ihre Verknüpfungen in das Verzeichnis aller Ansichten ein */
export function erweitern(alle: Record<string, Ansicht>): void {
  Object.assign(alle, NEU);
  for (const [ansicht, stellen] of Object.entries(TIEFER)) {
    for (const z of alle[ansicht]?.zonen ?? []) {
      const ziel = stellen[z.name] ?? stellen['*'];
      if (ziel && !z.tiefer) z.tiefer = ziel;
    }
  }
}
