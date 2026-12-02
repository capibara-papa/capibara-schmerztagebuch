// sprueche.ts – „Gedanke des Tages“ für die Begrüßung auf der Startseite.
// Themen: Gesundheit, Geduld mit dem eigenen Körper, seelisches Wohl.
// Bewusst nur eigene, freundliche Sätze und allgemein bekannte Sprichwörter (keine Zitate mit
// unsicherer Herkunft, keine fremden urheberrechtlich geschützten Texte).
// Jeden Tag kommt ein anderer Spruch – an einem Tag aber immer derselbe (auf allen Geräten gleich).

export interface Spruch { text: string; quelle?: string }

export const SPRUECHE: Spruch[] = [
  { text: 'Du musst heute nicht alles schaffen. Ein guter Schritt reicht.' },
  { text: 'In der Ruhe liegt die Kraft.', quelle: 'Sprichwort' },
  { text: 'Dein Körper arbeitet jeden Tag für dich – sei freundlich zu ihm.' },
  { text: 'Lachen ist die beste Medizin.', quelle: 'Sprichwort' },
  { text: 'Pausen sind kein Stillstand. Sie sind Teil des Weges.' },
  { text: 'Gut Ding will Weile haben.', quelle: 'Sprichwort' },
  { text: 'Ein schlechter Tag ist nur ein Tag – kein ganzes Leben.' },
  { text: 'Trink ein Glas Wasser und atme dreimal tief durch. Das zählt schon.' },
  { text: 'Geteiltes Leid ist halbes Leid.', quelle: 'Sprichwort' },
  { text: 'Du bist mehr als deine Schmerzen.' },
  { text: 'Was du heute aufschreibst, hilft dir morgen beim Arzt.' },
  { text: 'Langsam kommt man auch ans Ziel.', quelle: 'Sprichwort' },
  { text: 'Gönn dir heute etwas, das dir guttut – und sei es nur fünf Minuten Sonne.' },
  { text: 'Geteilte Freude ist doppelte Freude.', quelle: 'Sprichwort' },
  { text: 'Auch kleine Fortschritte sind Fortschritte.' },
  { text: 'Die Zeit heilt viele Wunden.', quelle: 'nach einem Sprichwort' },
  { text: 'Hör auf deinen Körper – er flüstert, bevor er schreit.' },
  { text: 'Nach Regen kommt Sonnenschein.', quelle: 'Sprichwort' },
  { text: 'Es ist in Ordnung, um Hilfe zu bitten.' },
  { text: 'Ein Spaziergang an der frischen Luft ist oft mehr wert als man denkt.' },
  { text: 'Wer rastet, der rostet – wer sich überfordert, aber auch.', quelle: 'nach einem Sprichwort' },
  { text: 'Schlaf ist die Werkstatt, in der dein Körper repariert.' },
  { text: 'Freundlichkeit beginnt bei dir selbst.' },
  { text: 'Morgenstund hat Gold im Mund – und der Nachmittag hat auch seine Chancen.', quelle: 'nach einem Sprichwort' },
  { text: 'Du hast schon viele schwere Tage geschafft. Auch dieser geht vorbei.' },
  { text: 'Ein Lächeln kostet nichts und hilft oft beiden Seiten.' },
  { text: 'Kleine Gewohnheiten, jeden Tag ein bisschen – daraus wird Großes.' },
  { text: 'Es gibt nichts Gutes, außer man tut es.', quelle: 'Erich Kästner' },
  { text: 'Atme ein, atme aus. Dieser Moment gehört dir.' },
  { text: 'Vergleiche dich nicht mit anderen – nur mit dir von gestern.' },
  { text: 'Gesundheit ist nicht alles, aber ohne Gesundheit ist alles nichts.', quelle: 'Arthur Schopenhauer (sinngemäß)' },
  { text: 'Iss heute etwas, das dir schmeckt und guttut.' },
  { text: 'Grenzen setzen ist auch Selbstfürsorge.' },
  { text: 'Wer schreibt, der bleibt – dein Tagebuch erinnert sich für dich.', quelle: 'nach einem Sprichwort' },
  { text: 'Bewegung ist gut – aber Ruhe zur rechten Zeit ist genauso gut.' },
  { text: 'Du darfst stolz auf dich sein, dass du auf dich achtest.' },
  { text: 'Aller Anfang ist schwer.', quelle: 'Sprichwort' },
  { text: 'Jeder Tag ist eine neue Gelegenheit, gut zu dir zu sein.' },
  { text: 'Ein gutes Gespräch kann wie Medizin wirken.' },
  { text: 'Übung macht den Meister – auch beim Entspannen.', quelle: 'nach einem Sprichwort' },
  { text: 'Nicht jeder Tag ist gut, aber in jedem Tag steckt etwas Gutes.' },
  { text: 'Dein Wert hängt nicht davon ab, wie viel du heute leistest.' },
  { text: 'Eine warme Tasse Tee, ein ruhiger Moment – manchmal ist das genug.' },
  { text: 'Kopf hoch – morgen ist ein neuer Tag.', quelle: 'Volksmund' },
  { text: 'Wer seine Schmerzen kennt, kann besser über sie sprechen.' },
  { text: 'Dankbarkeit macht den Blick weit – was war heute schön?' },
  { text: 'Auch Sonnenblumen drehen sich nach dem Licht.' },
  { text: 'Hoffnung ist wie ein kleines Licht – es reicht oft für den nächsten Schritt.' },
  { text: 'Du bist nicht allein. Viele Menschen gehen ähnliche Wege.' },
  { text: 'Erst die Arbeit, dann das Vergnügen – heute darf es auch umgekehrt sein.', quelle: 'nach einem Sprichwort' },
  { text: 'Was dich bewegt, darf hier stehen. Ohne Bewertung.' },
  { text: 'Ein Schritt zurück ist manchmal Anlauf.' },
  { text: 'Musik kann die Stimmung heben – such dir heute dein Lieblingslied.' },
  { text: 'Wo ein Wille ist, ist auch ein Weg.', quelle: 'Sprichwort' },
  { text: 'Schmerz ist echt – deine Stärke aber auch.' },
  { text: 'Sei geduldig mit dir, so wie du es mit einem guten Freund wärst.' },
  { text: 'Lass los, was du heute nicht ändern kannst.' },
  { text: 'Frische Luft, ein Glas Wasser, ein freundliches Wort – drei kleine Helfer.' },
  { text: 'Jeder Eintrag ist ein Stück Klarheit für dich.' },
  { text: 'Gut, dass es dich gibt.' },
];

/** Tag des Jahres (1–366), lokal */
function tagImJahr(d: Date): number {
  const anfang = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - anfang.getTime()) / 86_400_000);
}

/** Spruch für ein Datum (Standard: heute) – an einem Tag immer derselbe */
export function spruchDesTages(d: Date = new Date()): Spruch {
  // Jahr mit einrechnen, damit derselbe Kalendertag nicht jedes Jahr denselben Spruch zeigt
  const i = (tagImJahr(d) + d.getFullYear() * 7) % SPRUECHE.length;
  return SPRUECHE[i];
}

/** Begrüßung passend zur Tageszeit */
export function gruss(d: Date = new Date()): string {
  const h = d.getHours();
  if (h >= 5 && h < 11) return 'Guten Morgen';
  if (h >= 11 && h < 14) return 'Schönen Mittag';
  if (h >= 14 && h < 18) return 'Schönen Nachmittag';
  if (h >= 18 && h < 23) return 'Guten Abend';
  return 'Hallo, du Nachteule';
}
