# vorgeschichte.py – erzeugt 3 Wochen ERFUNDENE Testdaten für die Attrappe (keine echten Daten).
# Aufruf: python vorgeschichte.py <datei.json> <letzter-tag JJJJ-MM-TT>
import json, sys, uuid, random
from datetime import datetime, timedelta, timezone

random.seed(7)
datei, bis = sys.argv[1], datetime.fromisoformat(sys.argv[2])
eintraege = []


def iso(d):
    return d.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def neu(art, inhalt, wann):
    e = {'id': str(uuid.uuid4()), 'art': art, 'ereignis': iso(wann), 'eingabe': iso(wann), 'inhalt': inhalt,
         'benutzer_id': 'b-test', 'benutzer': 'test'}
    eintraege.append(e)
    return e


start = bis - timedelta(days=21)
neu('einstellungen', {'eingerichtet': True, 'design': 'H', 'modus': 'hell', 'farbstaerke': 'sanft', 'eingabeart': 'regler',
                      'durchschnitt': True, 'diagramm': 'linie', 'vorlesen': False, 'figur': 'frau', 'schrift': 'normal',
                      'kontrast': False, 'erinnerung': {'aktiv': False, 'uhrzeit': '19:00', 'server': 'https://ntfy.sh', 'kanal': ''},
                      'eigeneSchmerzarten': [], 'eigeneBegleitung': [], 'tagebuchPin': None}, start)
neu('anamnese', {'vorname': 'Anna', 'nachname': 'Beispiel', 'geburtsdatum': '1980-05-04', 'geschlecht': 'weiblich', 'groesseCm': 168,
                 'gewichtKg': 70, 'vorerkrankungen': [], 'diagnosen': [{'id': 'd1', 'text': 'Migräne', 'icd': 'G43.9', 'seit': '2015', 'von': 'Hausarzt'}], 'datenschutzGelesen': True}, start)
kopf = neu('beschwerde', {'bezeichnung': 'Kopf', 'stelle': 'Kopf', 'seite': 'mittig'}, start)['id']
knie = neu('beschwerde', {'bezeichnung': 'Rechtes Knie', 'stelle': 'Rechtes Knie', 'seite': 'rechts'}, start)['id']
ruecken = neu('beschwerde', {'bezeichnung': 'Unterer Rücken', 'stelle': 'Unterer Rücken', 'seite': 'mittig'}, start)['id']

for t in range(21):
    tag = start + timedelta(days=t)
    if random.random() < 0.85:  # an manchen Tagen vergisst man es
        neu('befinden', {'art': 'tag', 'geistig': random.randint(2, 6), 'koerperlich': random.randint(3, 7)}, tag.replace(hour=7, minute=30))
    if t % 3 == 0 or random.random() < 0.3:
        neu('schmerz', {'beschwerde': kopf, 'stelle': 'Kopf', 'genauer': ['Kopf: Stirn'], 'staerke': random.randint(4, 8),
                        'arten': ['pochend']}, tag.replace(hour=14, minute=10))
    if random.random() < 0.6:
        neu('schmerz', {'beschwerde': knie, 'stelle': 'Rechtes Knie', 'genauer': [], 'staerke': random.randint(3, 6),
                        'arten': ['stechend']}, tag.replace(hour=18, minute=45))
    if random.random() < 0.4:
        neu('schmerz', {'beschwerde': ruecken, 'stelle': 'Unterer Rücken', 'genauer': [], 'staerke': random.randint(2, 5)},
            tag.replace(hour=21, minute=0))
    if random.random() < 0.35:
        neu('medikament', {'name': random.choice(['Ibuprofen 400', 'Ibuprofen 400', 'Sumatriptan 50'])}, tag.replace(hour=14, minute=30))
    for m in ['Schlecht geschlafen', 'Stress', 'Wetterwechsel']:
        if random.random() < 0.25:
            neu('ausloeser', {'merkmal': m}, tag.replace(hour=12, minute=0))
    if random.random() < 0.2:
        neu('notiz', {'text': random.choice(['Schlecht geschlafen', 'Viel Bildschirmarbeit', 'Spaziergang tat gut', 'Treppe war schwer'])},
            tag.replace(hour=20, minute=15))

neu('arztfrage', {'text': 'Kann das Knie vom Joggen kommen?'}, bis.replace(hour=20))

with open(datei, 'w', encoding='utf-8') as f:
    json.dump(eintraege, f, ensure_ascii=False)
print(len(eintraege), 'Einträge erzeugt')
