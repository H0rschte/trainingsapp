'use strict';
/* Stammdaten: Muskelgruppen, Übungskatalog, Beispielpläne.
   hours = Grund-Erholungszeit in Stunden nach einer „vollen“ Belastung (ca. 5 harte Sätze).
   Übung: type 'kraft' | 'ausdauer' | 'mobility', p = Hauptmuskeln, s = Nebenmuskeln (zählen halb),
   unit 'sek' = Haltezeit statt Wiederholungen, bw = Körpergewicht (kg optional, = Zusatzgewicht),
   load (nur Ausdauer) = wie stark 15 Minuten im Vergleich zu einem harten Kraftsatz belasten. */

const MUSCLES = [
  { id: 'brust',            name: 'Brust',                  hours: 60 },
  { id: 'schultern',        name: 'Schultern',              hours: 48 },
  { id: 'hintere_schulter', name: 'Hintere Schulter',       hours: 48 },
  { id: 'trapez',           name: 'Nacken / Trapez',        hours: 48 },
  { id: 'latissimus',       name: 'Rücken (Latissimus)',    hours: 60 },
  { id: 'unterer_ruecken',  name: 'Unterer Rücken',         hours: 72 },
  { id: 'bizeps',           name: 'Bizeps',                 hours: 48 },
  { id: 'trizeps',          name: 'Trizeps',                hours: 48 },
  { id: 'unterarme',        name: 'Unterarme',              hours: 36 },
  { id: 'bauch',            name: 'Bauch',                  hours: 36 },
  { id: 'seitl_bauch',      name: 'Seitliche Bauchmuskeln', hours: 36 },
  { id: 'gesaess',          name: 'Gesäß',                  hours: 72 },
  { id: 'quadrizeps',       name: 'Oberschenkel vorne',     hours: 72 },
  { id: 'beinbeuger',       name: 'Oberschenkel hinten',    hours: 72 },
  { id: 'adduktoren',       name: 'Adduktoren',             hours: 60 },
  { id: 'waden',            name: 'Waden',                  hours: 48 },
];

const TYPES = { kraft: 'Krafttraining', ausdauer: 'Ausdauer', mobility: 'Mobility / Dehnen' };

const EXERCISES = [
  // Brust
  { id: 'bankdruecken',      name: 'Bankdrücken (Langhantel)',     type: 'kraft', p: ['brust'], s: ['schultern', 'trizeps'] },
  { id: 'kh_bankdruecken',   name: 'Bankdrücken (Kurzhantel)',     type: 'kraft', p: ['brust'], s: ['schultern', 'trizeps'] },
  { id: 'schraegbank',       name: 'Schrägbankdrücken',            type: 'kraft', p: ['brust', 'schultern'], s: ['trizeps'] },
  { id: 'brustpresse',       name: 'Brustpresse (Maschine)',       type: 'kraft', p: ['brust'], s: ['trizeps', 'schultern'] },
  { id: 'butterfly',         name: 'Butterfly / Fliegende',        type: 'kraft', p: ['brust'], s: ['schultern'] },
  { id: 'liegestuetze',      name: 'Liegestütze',                  type: 'kraft', bw: true, p: ['brust'], s: ['trizeps', 'schultern', 'bauch'] },
  { id: 'dips',              name: 'Dips',                         type: 'kraft', bw: true, p: ['trizeps', 'brust'], s: ['schultern'] },
  // Schultern
  { id: 'schulterdruecken',  name: 'Schulterdrücken',              type: 'kraft', p: ['schultern'], s: ['trizeps', 'trapez'] },
  { id: 'seitheben',         name: 'Seitheben',                    type: 'kraft', p: ['schultern'], s: ['trapez'] },
  { id: 'frontheben',        name: 'Frontheben',                   type: 'kraft', p: ['schultern'], s: ['brust'] },
  { id: 'reverse_butterfly', name: 'Reverse Butterfly',            type: 'kraft', p: ['hintere_schulter'], s: ['trapez'] },
  { id: 'face_pulls',        name: 'Face Pulls',                   type: 'kraft', p: ['hintere_schulter', 'trapez'], s: [] },
  { id: 'shrugs',            name: 'Shrugs (Schulterheben)',       type: 'kraft', p: ['trapez'], s: ['unterarme'] },
  // Rücken
  { id: 'klimmzuege',        name: 'Klimmzüge',                    type: 'kraft', bw: true, p: ['latissimus'], s: ['bizeps', 'unterarme', 'hintere_schulter'] },
  { id: 'latziehen',         name: 'Latziehen',                    type: 'kraft', p: ['latissimus'], s: ['bizeps', 'hintere_schulter'] },
  { id: 'lh_rudern',         name: 'Rudern vorgebeugt (Langhantel)', type: 'kraft', p: ['latissimus', 'trapez'], s: ['hintere_schulter', 'bizeps', 'unterer_ruecken'] },
  { id: 'kabelrudern',       name: 'Rudern am Kabel (sitzend)',    type: 'kraft', p: ['latissimus', 'trapez'], s: ['bizeps', 'hintere_schulter'] },
  { id: 'kh_rudern',         name: 'Kurzhantelrudern einarmig',    type: 'kraft', p: ['latissimus'], s: ['bizeps', 'hintere_schulter'] },
  { id: 'kreuzheben',        name: 'Kreuzheben',                   type: 'kraft', p: ['unterer_ruecken', 'gesaess', 'beinbeuger'], s: ['trapez', 'quadrizeps', 'unterarme', 'latissimus'] },
  { id: 'rum_kreuzheben',    name: 'Rumänisches Kreuzheben',       type: 'kraft', p: ['beinbeuger', 'gesaess'], s: ['unterer_ruecken', 'unterarme'] },
  { id: 'rueckenstrecker',   name: 'Rückenstrecker (Hyperextension)', type: 'kraft', bw: true, p: ['unterer_ruecken'], s: ['gesaess', 'beinbeuger'] },
  // Beine
  { id: 'kniebeuge',         name: 'Kniebeuge',                    type: 'kraft', p: ['quadrizeps', 'gesaess'], s: ['adduktoren', 'unterer_ruecken'] },
  { id: 'beinpresse',        name: 'Beinpresse',                   type: 'kraft', p: ['quadrizeps', 'gesaess'], s: ['adduktoren'] },
  { id: 'ausfallschritte',   name: 'Ausfallschritte',              type: 'kraft', p: ['quadrizeps', 'gesaess'], s: ['beinbeuger', 'adduktoren'] },
  { id: 'split_squat',       name: 'Bulgarian Split Squat',        type: 'kraft', p: ['quadrizeps', 'gesaess'], s: ['adduktoren'] },
  { id: 'beinstrecker',      name: 'Beinstrecker (Maschine)',      type: 'kraft', p: ['quadrizeps'], s: [] },
  { id: 'beincurl',          name: 'Beinbeuger (Maschine)',        type: 'kraft', p: ['beinbeuger'], s: ['waden'] },
  { id: 'hip_thrust',        name: 'Hip Thrust',                   type: 'kraft', p: ['gesaess'], s: ['beinbeuger'] },
  { id: 'adduktoren_masch',  name: 'Adduktoren (Maschine)',        type: 'kraft', p: ['adduktoren'], s: [] },
  { id: 'abduktoren_masch',  name: 'Abduktoren (Maschine)',        type: 'kraft', p: ['gesaess'], s: [] },
  { id: 'wadenheben',        name: 'Wadenheben',                   type: 'kraft', p: ['waden'], s: [] },
  { id: 'kb_swing',          name: 'Kettlebell Swing',             type: 'kraft', p: ['gesaess', 'beinbeuger'], s: ['unterer_ruecken', 'schultern', 'unterarme'] },
  // Arme
  { id: 'bizepscurls',       name: 'Bizepscurls',                  type: 'kraft', p: ['bizeps'], s: ['unterarme'] },
  { id: 'hammercurls',       name: 'Hammercurls',                  type: 'kraft', p: ['bizeps', 'unterarme'], s: [] },
  { id: 'trizepsdruecken',   name: 'Trizepsdrücken am Kabel',      type: 'kraft', p: ['trizeps'], s: [] },
  { id: 'french_press',      name: 'French Press / Skullcrusher',  type: 'kraft', p: ['trizeps'], s: [] },
  { id: 'unterarmcurls',     name: 'Unterarmcurls',                type: 'kraft', p: ['unterarme'], s: [] },
  // Rumpf
  { id: 'crunches',          name: 'Crunches',                     type: 'kraft', bw: true, p: ['bauch'], s: [] },
  { id: 'beinheben',         name: 'Beinheben hängend',            type: 'kraft', bw: true, p: ['bauch'], s: ['seitl_bauch', 'unterarme'] },
  { id: 'plank',             name: 'Unterarmstütz (Plank)',        type: 'kraft', bw: true, unit: 'sek', p: ['bauch'], s: ['seitl_bauch', 'schultern'] },
  { id: 'seitstuetz',        name: 'Seitstütz',                    type: 'kraft', bw: true, unit: 'sek', p: ['seitl_bauch'], s: ['bauch'] },
  { id: 'kniebeuge_bw',      name: 'Kniebeuge (Körpergewicht)',    type: 'kraft', bw: true, p: ['quadrizeps', 'gesaess'], s: ['adduktoren', 'beinbeuger'] },
  { id: 'glute_bridge',      name: 'Glute Bridge (Beckenheben)',   type: 'kraft', bw: true, p: ['gesaess'], s: ['beinbeuger', 'unterer_ruecken'] },
  { id: 'tischrudern',       name: 'Tischrudern (Rudern am Tisch)', type: 'kraft', bw: true, p: ['latissimus'], s: ['bizeps', 'hintere_schulter', 'trapez'] },
  { id: 'russian_twist',     name: 'Russian Twist',                type: 'kraft', bw: true, p: ['seitl_bauch'], s: ['bauch'] },
  // Ausdauer
  { id: 'laufen',            name: 'Laufen',                       type: 'ausdauer', load: .6, p: ['quadrizeps', 'waden'], s: ['beinbeuger', 'gesaess'] },
  { id: 'radfahren',         name: 'Radfahren',                    type: 'ausdauer', load: .5, p: ['quadrizeps'], s: ['gesaess', 'waden', 'beinbeuger'] },
  { id: 'rudergeraet',       name: 'Rudergerät',                   type: 'ausdauer', load: .5, p: ['latissimus', 'quadrizeps'], s: ['bizeps', 'unterer_ruecken', 'gesaess', 'beinbeuger'] },
  { id: 'schwimmen',         name: 'Schwimmen',                    type: 'ausdauer', load: .45, p: ['latissimus', 'schultern'], s: ['trizeps', 'brust', 'bauch'] },
  { id: 'crosstrainer',      name: 'Crosstrainer',                 type: 'ausdauer', load: .4, p: ['quadrizeps'], s: ['gesaess', 'waden', 'schultern'] },
  { id: 'wandern',           name: 'Gehen / Wandern',              type: 'ausdauer', load: .25, p: ['waden'], s: ['quadrizeps', 'gesaess'] },
  { id: 'seilspringen',      name: 'Seilspringen',                 type: 'ausdauer', load: .6, p: ['waden'], s: ['quadrizeps', 'schultern'] },
  // Mobility (belastet nicht – wird nur erfasst)
  { id: 'dehnen',            name: 'Dehnen',                       type: 'mobility', p: [], s: [] },
  { id: 'yoga',              name: 'Yoga',                         type: 'mobility', p: [], s: [] },
  { id: 'faszienrolle',      name: 'Faszienrolle',                 type: 'mobility', p: [], s: [] },
  { id: 'mobility_routine',  name: 'Mobility-Routine',             type: 'mobility', p: [], s: [] },
];

/* Beispielpläne (Daten & Sicherung → „Beispielpläne laden“). Wdh. als Text, z.B. „8–10“. */
const EXAMPLE_PLANS = [
  { id: 'bsp-push', name: 'Push (Drücken)', notes: 'Brust, Schultern, Trizeps', items: [
    { exerciseId: 'bankdruecken', sets: 4, reps: '6–8' },
    { exerciseId: 'schraegbank', sets: 3, reps: '8–10' },
    { exerciseId: 'schulterdruecken', sets: 3, reps: '8–10' },
    { exerciseId: 'seitheben', sets: 3, reps: '12–15' },
    { exerciseId: 'trizepsdruecken', sets: 3, reps: '10–12' } ] },
  { id: 'bsp-pull', name: 'Pull (Ziehen)', notes: 'Rücken, hintere Schulter, Bizeps', items: [
    { exerciseId: 'klimmzuege', sets: 4, reps: '6–10' },
    { exerciseId: 'kabelrudern', sets: 3, reps: '8–10' },
    { exerciseId: 'face_pulls', sets: 3, reps: '12–15' },
    { exerciseId: 'bizepscurls', sets: 3, reps: '10–12' },
    { exerciseId: 'hammercurls', sets: 2, reps: '10–12' } ] },
  { id: 'bsp-beine', name: 'Beine', notes: 'Oberschenkel, Gesäß, Waden', items: [
    { exerciseId: 'kniebeuge', sets: 4, reps: '6–8' },
    { exerciseId: 'rum_kreuzheben', sets: 3, reps: '8–10' },
    { exerciseId: 'beinpresse', sets: 3, reps: '10–12' },
    { exerciseId: 'beincurl', sets: 3, reps: '10–12' },
    { exerciseId: 'wadenheben', sets: 4, reps: '12–15' } ] },
  { id: 'bsp-ganzkoerper', name: 'Ganzkörper', notes: 'Für 2–3 Tage pro Woche', items: [
    { exerciseId: 'kniebeuge', sets: 3, reps: '8' },
    { exerciseId: 'bankdruecken', sets: 3, reps: '8' },
    { exerciseId: 'lh_rudern', sets: 3, reps: '8' },
    { exerciseId: 'schulterdruecken', sets: 2, reps: '10' },
    { exerciseId: 'plank', sets: 3, reps: '45' } ] },
  { id: 'abn-ausdauer', name: 'Laufen Mo + Mi (Puls max. 155)', notes: 'Mindestens 6 km pro Lauf. Puls nie über 155 – sonst langsamer laufen oder 1–2 Min. gehen (Tempo ca. 7:00–7:45 min/km, 6 km ≈ 45 Min.). Mo: immer 6 km locker. Mi: Woche 1–2 6 km, danach alle 2 Wochen +1 km bis 10 km. Kommst du bei 6 km dauerhaft unter 155, darf auch Mo auf 7 km.', items: [
    { exerciseId: 'wandern', minutes: 5 },
    { exerciseId: 'laufen', minutes: 45 },
    { exerciseId: 'dehnen', minutes: 5 } ] },
  { id: 'abn-kraft', name: 'Kraft Di + Do zuhause (20–25 Min.)', notes: 'Di und Do, ohne Geräte. Als Zirkel: alle Übungen nacheinander, dann 1–2 Min. Pause, 3 Runden. Zu leicht? Langsamer ausführen oder Wdh. erhöhen. Liegestütze zu schwer? Hände auf Tisch/Bank.', items: [
    { exerciseId: 'kniebeuge_bw', sets: 3, reps: '15–20' },
    { exerciseId: 'liegestuetze', sets: 3, reps: '8–12' },
    { exerciseId: 'tischrudern', sets: 3, reps: '8–12' },
    { exerciseId: 'ausfallschritte', sets: 3, reps: '10 je Bein' },
    { exerciseId: 'glute_bridge', sets: 3, reps: '15' },
    { exerciseId: 'plank', sets: 3, reps: '30–45' } ] },
  { id: 'bsp-cardio', name: 'Ausdauer + Mobility', notes: 'Lockerer Tag', items: [
    { exerciseId: 'laufen', minutes: 30 },
    { exerciseId: 'dehnen', minutes: 10 } ] },
];
