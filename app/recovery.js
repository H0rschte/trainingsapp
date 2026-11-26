'use strict';
/* Erholungsmodell (Faustregel, kein medizinisches Modell):
   1. Belastung je Muskel = Sätze × Anstrengungsfaktor (RPE). Nebenmuskeln zählen halb.
      Ausdauer: 15 Minuten = „load“ Sätze (siehe data.js), Mobility belastet nicht.
   2. Benötigte Ruhe = Grundzeit des Muskels × Anteil. Bis 5 Sätze: Anteil = 0,2 je Satz (5 harte Sätze bei RPE 8 = volle Grundzeit),
      darüber flacher: + 0,1 je weiterem Satz, höchstens 1,5 (ab 10 Sätzen).
   3. Die Restzeit läuft linear ab. Ein neues Training, bevor der Muskel erholt ist, addiert sich (max. 1,75 × Grundzeit).
   4. Der Faktor „Erholungstempo“ (Daten & Sicherung) verlängert/verkürzt alle Zeiten, z.B. bei wenig Schlaf. */
const Recovery = (() => {
  const RPE_F = { 1: .3, 2: .35, 3: .4, 4: .45, 5: .55, 6: .7, 7: .85, 8: 1, 9: 1.15, 10: 1.3 };
  const H = 3600000;
  const BASE = Object.fromEntries(MUSCLES.map(m => [m.id, m.hours]));
  const RECENT = 10 * 24 * H;   // „bereit“ (grün) nur, wenn der Muskel in den letzten 10 Tagen trainiert wurde

  function speed() {
    const v = parseFloat(localStorage.getItem('recoverySpeed'));
    return v > 0 ? v : 1;
  }

  /* Zählt ein Satz? Ja, wenn abgehakt oder Wiederholungen eingetragen. */
  const setCounts = st => st && (st.done || parseFloat(st.reps) > 0);

  /* Belastung eines Trainings: { muskelId: effektive Sätze } */
  function loadOf(w, exMap) {
    const out = {};
    for (const e of w.entries || []) {
      const ex = exMap.get(e.exerciseId);
      if (!ex) continue;
      let n = 0;
      if (ex.type === 'kraft') n = (e.sets || []).filter(setCounts).length;
      else if (ex.type === 'ausdauer') n = (parseFloat(e.minutes) || 0) / 15 * (ex.load ?? .5);
      if (!n) continue;
      const f = RPE_F[e.rpe] ?? (ex.type === 'kraft' ? RPE_F[7] : RPE_F[5]);
      for (const m of ex.p || []) out[m] = (out[m] || 0) + n * f;
      for (const m of ex.s || []) out[m] = (out[m] || 0) + n * f * .5;
    }
    return out;
  }
  const share = eff => eff <= 0 ? 0 : eff <= 5 ? eff * .2 : Math.min(1.5, 1 + (eff - 5) * .1);
  const startOf = w => new Date(w.date).getTime();
  const endOf = w => startOf(w) + (parseFloat(w.durationMin) || 60) * 60000;

  /* Zusätzliche Ruhe in Stunden, die ein einzelnes Training je Muskel verursacht (ohne Vorbelastung). */
  function hoursOf(w, exMap) {
    const L = loadOf(w, exMap), out = {};
    for (const m in L) out[m] = BASE[m] * share(L[m]) * speed();
    return out;
  }

  /* Zustand aller Muskeln zum Zeitpunkt `at` (ms). */
  function state(workouts, exMap, at = Date.now()) {
    const sp = speed();
    const rem = {}, last = {};
    let t0 = null;
    const list = workouts.filter(w => startOf(w) <= at).sort((a, b) => startOf(a) - startOf(b));
    const decay = t => {
      if (t0 !== null) {
        const dh = Math.max(0, t - t0) / H;
        for (const m in rem) rem[m] = Math.max(0, rem[m] - dh);
      }
      t0 = t;
    };
    for (const w of list) {
      const t = Math.min(endOf(w), at);
      decay(Math.max(t, t0 ?? t));
      const L = loadOf(w, exMap);
      for (const m in L) {
        const base = BASE[m] * sp;
        rem[m] = Math.min((rem[m] || 0) + base * share(L[m]), base * 1.75);
        last[m] = t;
      }
    }
    decay(at);
    const out = {};
    for (const m of MUSCLES) {
      const base = BASE[m.id] * sp;
      const r = rem[m.id] || 0;
      const pct = r / base;
      let status;
      if (r > .05) status = pct >= .67 ? 'belastet' : pct >= .34 ? 'mittel' : 'fast';
      else status = last[m.id] && at - last[m.id] < RECENT ? 'bereit' : 'frei';
      out[m.id] = { rem: r, pct, base, readyAt: at + r * H, last: last[m.id] || null, status };
    }
    return out;
  }

  /* Ist ein Plan „dran“? Blockiert, solange ein Hauptmuskel mehr als ein Drittel Restzeit hat. */
  function planReadiness(plan, st, exMap) {
    const muscles = new Set();
    for (const it of plan.items || []) {
      const ex = exMap.get(it.exerciseId);
      if (ex) (ex.p || []).forEach(m => muscles.add(m));
    }
    let worst = null;
    for (const m of muscles) {
      const s = st[m];
      if (s && s.pct >= .34 && (!worst || s.rem > worst.rem)) worst = { muscle: m, ...s };
    }
    return { ready: !worst, worst, muscles: [...muscles] };
  }

  return { state, loadOf, hoursOf, planReadiness, setCounts, RPE_F, speed };
})();
