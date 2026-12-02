// medikamente-info.ts – Kurzinfos zu gängigen Schmerzmitteln (seit 18.11. auch Etoricoxib/Arcoxia) für das ⓘ bei „Medikament genommen“ (18.11.2026).
//
// WICHTIG:
//  • Nur allgemeine, knappe Angaben. Sie ersetzen NICHT den Beipackzettel, die Ärztin oder die Apotheke.
//    Das steht in der App bei jeder Kurzinfo dabei.
//  • Bitte von einer Fachperson (Apotheke) gegenlesen lassen, bevor man sich darauf verlässt.
//  • Alles liegt in der App selbst – kein Medikamentenname wird ins Internet geschickt.
//  • Erkannt wird über den Wirkstoff oder bekannte Handelsnamen im eingegebenen Text („Ibuprofen 400“, „Novalgin“ …).

export interface MedInfo {
  wirkstoff: string;
  muster: RegExp;
  wofuer: string;
  nebenwirkungen: string;
  wannNicht: string;
  hinweis?: string;
}

/** Gilt für alle Mittel gegen Kopfschmerzen (Übergebrauch macht mehr Kopfschmerzen) */
const KOPFSCHMERZ_REGEL = 'Gegen Kopfschmerzen höchstens an 10 Tagen im Monat einnehmen – sonst können die Kopfschmerzen durch die Mittel selbst zunehmen.';

export const MED_INFOS: MedInfo[] = [
  {
    wirkstoff: 'Ibuprofen',
    muster: /\b(ibuprofen|ibu|nurofen)\b/i,
    wofuer: 'Schmerzen (z. B. Kopf-, Zahn-, Regel-, Gelenkschmerzen), Fieber und Entzündungen.',
    nebenwirkungen: 'Magenbeschwerden, Übelkeit, Sodbrennen. Selten Magengeschwür oder -blutung. Kann Nieren und Blutdruck belasten.',
    wannNicht: 'Bei Magen-/Darmgeschwür oder -blutung, schwerer Herz-, Leber- oder Nierenschwäche, im letzten Schwangerschaftsdrittel, bei Asthma/Allergie auf solche Schmerzmittel. Vorsicht zusammen mit Blutverdünnern.',
    hinweis: 'Ohne ärztlichen Rat nur wenige Tage am Stück. ' + KOPFSCHMERZ_REGEL,
  },
  {
    wirkstoff: 'Paracetamol',
    muster: /\b(paracetamol|ben-u-ron|benuron)\b/i,
    wofuer: 'Leichte bis mittlere Schmerzen und Fieber. Wirkt kaum gegen Entzündungen.',
    nebenwirkungen: 'Bei richtiger Dosis selten. Zu viel davon kann die Leber schwer schädigen.',
    wannNicht: 'Bei schweren Leberschäden oder regelmäßigem starkem Alkoholkonsum. Höchstmenge pro Tag nicht überschreiten und nicht gleichzeitig mit anderen Mitteln nehmen, die auch Paracetamol enthalten (z. B. Grippemittel).',
    hinweis: KOPFSCHMERZ_REGEL,
  },
  {
    wirkstoff: 'Acetylsalicylsäure (ASS)',
    muster: /\b(ass|aspirin|acetylsalicyl\w*)\b/i,
    wofuer: 'Schmerzen und Fieber. Niedrig dosiert (z. B. 100 mg) zur Blutverdünnung – dann nur nach ärztlicher Anweisung.',
    nebenwirkungen: 'Magenbeschwerden, erhöhte Blutungsneigung (z. B. Nasenbluten, blaue Flecken).',
    wannNicht: 'Bei Magen-/Darmgeschwür, Blutungsneigung, im letzten Schwangerschaftsdrittel, bei Asthma auf Schmerzmittel. Nicht für Kinder und Jugendliche mit fieberhaften Infekten. Vor Operationen ärztlich klären.',
    hinweis: KOPFSCHMERZ_REGEL,
  },
  {
    wirkstoff: 'Diclofenac',
    muster: /\b(diclofenac|voltaren)\b/i,
    wofuer: 'Schmerzen und Entzündungen, z. B. an Gelenken, Muskeln, Rücken. Auch als Gel zum Einreiben.',
    nebenwirkungen: 'Als Tablette: Magen-Darm-Beschwerden; bei längerer Einnahme höheres Risiko für Herz und Kreislauf. Als Gel deutlich weniger Nebenwirkungen (selten Hautreizung).',
    wannNicht: 'Tabletten nicht bei Herzkrankheit, nach Herzinfarkt oder Schlaganfall, bei Magen-/Darmgeschwür, schwerer Nieren- oder Leberschwäche, im letzten Schwangerschaftsdrittel.',
  },
  {
    wirkstoff: 'Naproxen',
    muster: /\b(naproxen|aleve)\b/i,
    wofuer: 'Schmerzen und Entzündungen, z. B. Regel-, Gelenk-, Rückenschmerzen. Wirkt länger als Ibuprofen.',
    nebenwirkungen: 'Magenbeschwerden, Übelkeit. Selten Magengeschwür oder -blutung. Kann Nieren und Blutdruck belasten.',
    wannNicht: 'Wie bei Ibuprofen: Magen-/Darmgeschwür, schwere Herz-, Leber- oder Nierenschwäche, letztes Schwangerschaftsdrittel, Vorsicht mit Blutverdünnern.',
    hinweis: KOPFSCHMERZ_REGEL,
  },
  {
    wirkstoff: 'Etoricoxib',
    muster: /\b(etoricoxib|arcoxia)\b/i,
    wofuer: 'Schmerzen und Entzündungen bei Arthrose, rheumatoider Arthritis, Morbus Bechterew und akuter Gicht. Nur auf Rezept.',
    nebenwirkungen: 'Erhöhter Blutdruck, Wassereinlagerungen (z. B. geschwollene Knöchel), Magen-Darm-Beschwerden, Schwindel. Höheres Risiko für Herz und Kreislauf.',
    wannNicht: 'Bei Herzschwäche, Herzkrankheit, nach Herzinfarkt oder Schlaganfall, bei nicht gut eingestelltem Bluthochdruck, aktivem Magen-/Darmgeschwür, schwerer Leber- oder Nierenschwäche, in Schwangerschaft und Stillzeit.',
    hinweis: 'Den Blutdruck regelmäßig kontrollieren (lassen). Möglichst niedrig dosiert und nur so lange wie nötig.',
  },
  {
    wirkstoff: 'Metamizol',
    muster: /\b(metamizol|novalgin|novaminsulfon)\b/i,
    wofuer: 'Starke Schmerzen, Krampf- und Kolikschmerzen, hohes Fieber. Nur auf Rezept.',
    nebenwirkungen: 'Blutdruckabfall. Selten, aber gefährlich: starker Abfall der weißen Blutkörperchen. Bei Fieber, Halsschmerzen oder wunden Stellen im Mund sofort ärztlich melden.',
    wannNicht: 'Bei Störungen der Blutbildung oder bekannter Unverträglichkeit, im letzten Schwangerschaftsdrittel und in der Stillzeit.',
  },
  {
    wirkstoff: 'Sumatriptan',
    muster: /\b(sumatriptan|imigran)\b/i,
    wofuer: 'Akute Migräneattacke. Nicht zur Vorbeugung.',
    nebenwirkungen: 'Engegefühl in Brust oder Hals, Wärme- oder Kribbelgefühl, Müdigkeit, Schwindel.',
    wannNicht: 'Bei Herzkrankheit, nach Herzinfarkt oder Schlaganfall, bei nicht behandeltem Bluthochdruck. Nicht am selben Tag mit anderen Triptanen oder Ergotamin.',
    hinweis: KOPFSCHMERZ_REGEL,
  },
  {
    wirkstoff: 'Magnesium',
    muster: /\bmagnesium\b/i,
    wofuer: 'Muskelkrämpfe, Magnesiummangel; manchmal zur Vorbeugung von Migräne empfohlen.',
    nebenwirkungen: 'Bei höherer Menge weicher Stuhl oder Durchfall.',
    wannNicht: 'Bei schwerer Nierenschwäche. Zu manchen Medikamenten (z. B. bestimmte Antibiotika) Abstand halten – in der Apotheke nachfragen.',
  },
];

/** Kurzinfo zu einem eingegebenen Medikament (oder null, wenn keine hinterlegt ist) */
export function medInfo(name: string): MedInfo | null {
  return MED_INFOS.find((m) => m.muster.test(name)) ?? null;
}

/** Schlüssel für das eigene „Wofür nehme ich es?“ – Groß/klein und Leerzeichen egal */
export const medSchluessel = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');
