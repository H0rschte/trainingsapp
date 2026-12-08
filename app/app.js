'use strict';
/* Trainingsapp – Oberfläche und Logik. Ansichten: render<Name>() je Bereich, Klicks über data-act (Ereignis-Delegation). */

/* ---------- Helfer ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
const fmtNum = n => (Math.round(n * 10) / 10).toLocaleString('de-DE');
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const H = 3600000, DAY = 24 * H;
const MUSCLE = Object.fromEntries(MUSCLES.map(m => [m.id, m]));
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

function startOfDay(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
function fmtTime(t) { return new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }
function fmtDate(t) { return new Date(t).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }); }
/* „heute 18:00“, „morgen 09:00“, „Sa 14:00“, „12.12. 14:00“ */
function fmtWhen(t) {
  const d = Math.round((startOfDay(t) - startOfDay(Date.now())) / DAY);
  const time = fmtTime(t);
  if (d === 0) return 'heute ' + time;
  if (d === 1) return 'morgen ' + time;
  if (d === -1) return 'gestern ' + time;
  if (d > 1 && d < 7) return WD[new Date(t).getDay()] + ' ' + time;
  return new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + '. ' + time;
}
function fmtHours(h) {
  if (h < 1) return 'unter 1 h';
  if (h < 36) return Math.ceil(h) + ' h';
  const d = Math.floor(h / 24), r = Math.round(h - d * 24);
  return d + ' T' + (r ? ' ' + r + ' h' : '');
}
function fmtAgo(t) {
  const d = Math.round((startOfDay(Date.now()) - startOfDay(t)) / DAY);
  return d <= 0 ? 'heute' : d === 1 ? 'gestern' : 'vor ' + d + ' Tagen';
}
/* datetime-local braucht Ortszeit ohne Zeitzone: 2026-11-26T18:30 */
function toLocalInput(t) {
  const d = new Date(t), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
}

/* ---------- Zustand ---------- */
const S = {
  view: 'uebersicht',
  workouts: [], plans: [], custom: [], deleted: [],
  exMap: new Map(),
  previewH: 0,          // Vorschau-Regler im Schaubild
  pickedMuscle: null,
  summary: null,        // Ruhezeiten des zuletzt gespeicherten Trainings
  editPlan: null,       // Plan im Bearbeiten-Modus
  exFilter: '',
  ovMode: 'erholung',  // Übersicht-Schaubild: erholung | 7 | 30
  histRange: '7',       // Verlauf: heute | 7 | 30 | alle
};
const DRAFT_KEY = 'draft';
let draft = null;
try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) { draft = null; }
const saveDraft = () => draft ? localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)) : localStorage.removeItem(DRAFT_KEY);

async function loadAll() {
  [S.workouts, S.plans, S.custom, S.deleted] = await Promise.all(['workouts', 'plans', 'exercises', 'deleted'].map(n => DB.all(n)));
  S.exMap = new Map([...EXERCISES, ...S.custom].map(e => [e.id, e]));
}
const ex = id => S.exMap.get(id) || { id, name: 'Unbekannte Übung', type: 'kraft', p: [], s: [] };
const stateNow = (at = Date.now()) => Recovery.state(S.workouts, S.exMap, at);
const byDateDesc = (a, b) => new Date(b.date) - new Date(a.date);

/* Löschen mit Vermerk, damit der Abgleich mit dem anderen Gerät das Löschen übernimmt */
async function removeRec(store, id) {
  await DB.del(store, id);
  await DB.put('deleted', { id: store + ':' + id, store, ref: id, deleted: Date.now() });
}

/* Letzte Durchführung einer Übung (für Vorschläge und „Letztes Mal“) */
function lastPerformance(exerciseId, exceptId) {
  const w = [...S.workouts].sort(byDateDesc).find(w => w.id !== exceptId && (w.entries || []).some(e => e.exerciseId === exerciseId));
  if (!w) return null;
  return { workout: w, entry: w.entries.find(e => e.exerciseId === exerciseId) };
}
function setsText(e, x) {
  if (x.type !== 'kraft') return [e.minutes ? fmtNum(num(e.minutes)) + ' Min.' : '', e.km ? fmtNum(num(e.km)) + ' km' : ''].filter(Boolean).join(' · ');
  const u = x.unit === 'sek' ? ' s' : '';
  return (e.sets || []).filter(Recovery.setCounts).map(s => (num(s.kg) ? fmtNum(num(s.kg)) + ' kg × ' : '') + fmtNum(num(s.reps)) + u).join(', ');
}
function muscleText(x) {
  const p = (x.p || []).map(m => MUSCLE[m]?.name).filter(Boolean);
  const s = (x.s || []).map(m => MUSCLE[m]?.name).filter(Boolean);
  if (!p.length) return x.type === 'mobility' ? 'Keine Belastung (Regeneration)' : '';
  return p.join(', ') + (s.length ? ' · Neben: ' + s.join(', ') : '');
}
function workoutStats(w) {
  let sets = 0, vol = 0, min = 0;
  for (const e of w.entries || []) {
    const x = ex(e.exerciseId);
    if (x.type === 'kraft') for (const s of (e.sets || []).filter(Recovery.setCounts)) { sets++; if (x.unit !== 'sek') vol += num(s.kg) * num(s.reps); }
    else min += num(e.minutes);
  }
  return { sets, vol, min };
}

const wStart = w => new Date(w.date).getTime();
const wEnd = w => w.end ? new Date(w.end).getTime() : wStart(w) + (num(w.durationMin) || 60) * 60000;

/* Erholungsempfehlung für ein Training. untilAt = wann alle belasteten Muskeln wieder bereit sind (optional aus dem Gesamtzustand). */
function advice(w, untilAt) {
  const hrs = Object.values(Recovery.hoursOf(w, S.exMap));
  const maxH = hrs.length ? Math.max(...hrs) : 0;
  const end = wEnd(w), dur = Math.round((end - wStart(w)) / 60000);
  const until = untilAt || end + maxH * H;
  const restH = Math.max(0, (until - end) / H);
  const out = [];
  if (restH < 1) out.push('Keine nennenswerte Muskelbelastung – du kannst morgen normal trainieren.');
  else if (restH < 30) out.push(`Leichte Belastung: ca. <b>${fmtHours(restH)}</b> Erholung, bereit <b>${fmtWhen(until)}</b>.`);
  else if (restH < 54) out.push(`Empfohlene Erholung: <b>${fmtHours(restH)}</b> (bis ${fmtWhen(until)}). Bis dahin andere Muskelgruppen oder lockere Ausdauer.`);
  else out.push(`Hohe Belastung: <b>${fmtHours(restH)}</b> Erholung (bis ${fmtWhen(until)}). Morgen am besten Ruhetag oder nur Mobility/Spazieren.`);
  if (dur >= 90) out.push(`Langes Training (${fmtDur(dur)}): auf Schlaf und Essen achten – bei Müdigkeit lieber einen Tag mehr Pause.`);
  const n7 = S.workouts.filter(x => wStart(x) <= wStart(w) && wStart(x) > wStart(w) - 7 * DAY).length;
  if (n7 >= 5) out.push(`${n7} Trainings in 7 Tagen: plane einen kompletten Ruhetag ein.`);
  return { restH, until, html: out.join('<br>') };
}

/* ---------- Navigation ---------- */
function show(view) {
  S.view = view;
  $$('.view').forEach(v => { v.hidden = v.id !== 'view-' + view; });
  $$('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  render();
  window.scrollTo(0, 0);
}
function render() {
  ({ uebersicht: renderOverview, training: renderTraining, plaene: renderPlans, verlauf: renderHistory, uebungen: renderExercises, daten: renderData })[S.view]();
  renderStats();
}
function renderStats() {
  const weekStart = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); })();
  const n = S.workouts.filter(w => new Date(w.date) >= weekStart).length;
  $('#stats').textContent = n ? `${n} ${n === 1 ? 'Training' : 'Trainings'} diese Woche` : '';
  const last = Number(localStorage.getItem('lastBackup') || 0);
  const hint = $('#backup-hint');
  hint.hidden = !(S.workouts.length && Date.now() - last > 7 * DAY);
  hint.textContent = 'Sicherung fällig';
  hint.title = last ? 'Letzte Sicherung: ' + fmtDate(last) : 'Noch keine Sicherung erstellt';
}

/* ---------- Übersicht ---------- */
const STATUS_TEXT = { belastet: 'Belastet', mittel: 'Erholt sich', fast: 'Fast erholt', bereit: 'Bereit', frei: 'Länger nicht trainiert' };
function legend() {
  return `<div class="legend">${['belastet', 'mittel', 'fast', 'bereit', 'frei'].map(s => `<span><i class="dot s-${s}"></i>${STATUS_TEXT[s]}</span>`).join('')}</div>`;
}
function muscleLine(m, s, at) {
  const right = s.rem > .05
    ? `<b>bereit ${fmtWhen(s.readyAt)}</b><span class="muted"> · noch ${fmtHours(s.rem)}</span>`
    : s.last ? `<span class="muted">zuletzt ${fmtAgo(s.last)}</span>` : '<span class="muted">noch nicht trainiert</span>';
  const bar = Math.min(100, Math.round(s.pct * 100));
  return `<button class="mline" data-act="pick-muscle" data-m="${m.id}">
    <i class="dot s-${s.status}"></i><span class="mname">${esc(m.name)}</span>
    <span class="mbar"><span class="s-${s.status}" style="width:${bar}%"></span></span>
    <span class="mright">${right}</span></button>`;
}
/* Muskuläre Belastung der letzten n Tage: effektive Sätze je Muskel (Nebenmuskeln halb, RPE-gewichtet, siehe Recovery.loadOf).
   Einstufung je Woche: hoch ≥ 12, mittel ≥ 6, gering > 0 – für 30 Tage hochgerechnet. Farben über die vorhandenen Status-Klassen. */
const LOAD_TEXT = { belastet: 'Hoch', mittel: 'Mittel', fast: 'Gering', frei: 'Nicht trainiert' };
function loadState(days) {
  const from = startOfDay(Date.now()) - (days - 1) * DAY, wk = days / 7;
  const out = Object.fromEntries(MUSCLES.map(m => [m.id, { sets: 0, n: 0, last: null }]));
  for (const w of S.workouts) {
    const t = wStart(w);
    if (t < from || t > Date.now()) continue;
    for (const [m, v] of Object.entries(Recovery.loadOf(w, S.exMap))) {
      const o = out[m]; if (!o) continue;
      o.sets += v; o.n++; o.last = Math.max(o.last || 0, t);
    }
  }
  for (const o of Object.values(out)) {
    const pw = o.sets / wk;
    o.perWeek = pw;
    o.status = pw >= 12 ? 'belastet' : pw >= 6 ? 'mittel' : pw > 0.05 ? 'fast' : 'frei';
  }
  return out;
}
function loadLegend(days) {
  const f = days / 7, r = v => Math.round(v * f);
  return `<div class="legend">${[['belastet', `ab ${r(12)}`], ['mittel', `${r(6)}–${r(12) - 1}`], ['fast', `unter ${r(6)}`], ['frei', '']]
    .map(([s, t]) => `<span><i class="dot s-${s}"></i>${LOAD_TEXT[s]}${t ? ` <span class="muted">(${t} Sätze)</span>` : ''}</span>`).join('')}</div>`;
}
function loadLine(m, o, max) {
  const bar = max ? Math.round(o.sets / max * 100) : 0;
  const right = o.n ? `<b>${fmtNum(o.sets)} Sätze</b><span class="muted"> · ${o.n}× · zuletzt ${fmtAgo(o.last)}</span>` : '<span class="muted">nicht trainiert</span>';
  return `<button class="mline" data-act="pick-muscle" data-m="${m.id}">
    <i class="dot s-${o.status}"></i><span class="mname">${esc(m.name)}</span>
    <span class="mbar"><span class="s-${o.status}" style="width:${bar}%"></span></span>
    <span class="mright">${right}</span></button>`;
}
function loadDetail(id, L, days) {
  if (!id) return '<p class="muted small">Tippe auf einen Muskel, um Details zu sehen.</p>';
  const m = MUSCLE[id], o = L[id];
  return `<h3>${esc(m.name)} <span class="badge tint s-${o.status}">${LOAD_TEXT[o.status]}</span></h3>
    <p class="small">${o.n ? `Letzte ${days} Tage: <b>${fmtNum(o.sets)} Sätze</b> in ${o.n} ${o.n === 1 ? 'Training' : 'Trainings'} (≈ ${fmtNum(o.perWeek)} pro Woche), zuletzt ${fmtAgo(o.last)}.` : `In den letzten ${days} Tagen nicht trainiert.`}</p>
    <p class="small muted">Sätze = gewichtet nach Anstrengung, Nebenmuskeln halb. Richtwert für Muskelaufbau: etwa 10–20 Sätze pro Woche.</p>`;
}

function renderOverview() {
  const el = $('#view-uebersicht');
  const at = Date.now() + S.previewH * H;
  const st = stateNow(at);
  const list = MUSCLES.map(m => ({ m, s: st[m.id] })).sort((a, b) => b.s.rem - a.s.rem || (b.s.last || 0) - (a.s.last || 0));
  const plans = S.plans.map(p => ({ p, r: Recovery.planReadiness(p, st, S.exMap) }));
  const sum = S.summary;
  const mode = S.ovMode, days = mode === 'erholung' ? 0 : +mode;
  const L = days ? loadState(days) : null;
  const maxSets = L ? Math.max(...Object.values(L).map(o => o.sets)) : 0;

  el.innerHTML = `
    <h1>Übersicht</h1>
    ${sum ? `<div class="panel summary">
      <div class="row"><h3 style="margin:0">Gespeichert: ${esc(sum.title)}</h3><span class="spacer"></span><button class="btn small" data-act="close-summary">Schließen</button></div>
      ${sum.advice ? `<p class="small advice">${sum.advice}</p>` : ''}
      <p class="muted small">So lange brauchen die trainierten Muskeln jetzt Ruhe:</p>
      <div class="chips">${sum.items.map(i => `<span class="chip"><i class="dot s-${i.status}"></i>${esc(MUSCLE[i.m].name)} <b>${fmtWhen(i.readyAt)}</b></span>`).join('') || '<span class="muted small">Keine Belastung (z.B. nur Mobility).</span>'}</div>
    </div>` : ''}
    ${draft ? `<div class="panel live"><div class="row wrap"><span><b>Training läuft:</b> ${esc(draft.title || 'Training')} · ${draft.entries.length} Übungen</span><span class="spacer"></span><button class="btn primary small" data-view="training">Weiter eintragen</button></div></div>` : ''}
    <div class="seg wide ov-mode" role="group" aria-label="Ansicht des Schaubilds">${[['7', '7 Tage'], ['30', '30 Tage'], ['erholung', 'Erholung']].map(([v, l]) => `<button data-act="ov-mode" data-v="${v}" aria-pressed="${mode === v}">${l}</button>`).join('')}</div>
    <div class="panel body-panel">
      <div class="body-wrap" id="body-map"></div>
      <div class="body-side">
        ${days ? `<p class="small" style="margin:0"><b>Muskuläre Belastung der letzten ${days} Tage</b></p>${loadLegend(days)}` : `${legend()}
        <label class="preview">
          <span>Vorschau: <b>${S.previewH ? 'in ' + fmtHours(S.previewH) + ' (' + fmtWhen(at) + ')' : 'jetzt'}</b></span>
          <input type="range" id="preview" min="0" max="120" step="6" value="${S.previewH}" aria-label="Zeitpunkt der Vorschau in Stunden">
        </label>`}
        <div id="muscle-detail" class="muscle-detail">${days ? loadDetail(S.pickedMuscle, L, days) : muscleDetail(S.pickedMuscle, st)}</div>
      </div>
    </div>

    <h2>Was ist heute dran?</h2>
    ${plans.length ? `<div class="list">${plans.sort((a, b) => b.r.ready - a.r.ready).map(({ p, r }) => `
      <div class="item">
        <div class="item-main"><div class="q">${esc(p.name)}</div>
          <div class="small ${r.ready ? 'ok-text' : 'muted'}">${r.ready ? 'Alle Hauptmuskeln erholt' : `${esc(MUSCLE[r.worst.muscle].name)} braucht noch ${fmtHours(r.worst.rem)} (bis ${fmtWhen(r.worst.readyAt)})`}</div></div>
        <div class="item-side"><button class="btn small ${r.ready ? 'primary' : ''}" data-act="start-plan" data-id="${p.id}">Starten</button></div>
      </div>`).join('')}</div>`
      : `<div class="panel empty muted">Noch keine Pläne. <button class="btn small" data-view="plaene">Plan anlegen</button></div>`}

    <h2>Muskeln${days ? ` <span class="muted small">– Belastung ${days} Tage</span>` : ''}</h2>
    <div class="mlist">${days
      ? MUSCLES.map(m => ({ m, o: L[m.id] })).sort((a, b) => b.o.sets - a.o.sets).map(({ m, o }) => loadLine(m, o, maxSets)).join('')
      : list.map(({ m, s }) => muscleLine(m, s, at)).join('')}</div>
  `;
  Body.render($('#body-map'), days ? L : st, { highlight: S.pickedMuscle ? new Set([S.pickedMuscle]) : null, onPick: m => { S.pickedMuscle = S.pickedMuscle === m ? null : m; renderOverview(); } });
  if (days) return;
  $('#preview').oninput = e => {
    S.previewH = +e.target.value;
    const at2 = Date.now() + S.previewH * H, st2 = stateNow(at2);
    Body.paint($('#body-map'), st2, S.pickedMuscle ? new Set([S.pickedMuscle]) : null);
    $('.preview b').textContent = S.previewH ? 'in ' + fmtHours(S.previewH) + ' (' + fmtWhen(at2) + ')' : 'jetzt';
    $('#muscle-detail').innerHTML = muscleDetail(S.pickedMuscle, st2);
  };
  $('#preview').onchange = () => renderOverview();
}
function muscleDetail(id, st) {
  if (!id) return '<p class="muted small">Tippe auf einen Muskel, um Details zu sehen.</p>';
  const m = MUSCLE[id], s = st[id];
  const recent = [...S.workouts].sort(byDateDesc).filter(w => Recovery.loadOf(w, S.exMap)[id]).slice(0, 3);
  const exs = [...S.exMap.values()].filter(x => (x.p || []).includes(id)).slice(0, 6).map(x => x.name);
  return `<h3>${esc(m.name)} <span class="badge tint s-${s.status}">${STATUS_TEXT[s.status]}</span></h3>
    <p class="small">${s.rem > .05 ? `Wieder belastbar <b>${fmtWhen(s.readyAt)}</b> (noch ${fmtHours(s.rem)}).` : 'Kann trainiert werden.'}
      <span class="muted">Grund-Erholungszeit: ${Math.round(s.base)} h.</span></p>
    ${recent.length ? `<p class="small muted">Zuletzt: ${recent.map(w => esc(fmtWhen(new Date(w.date).getTime())) + ' – ' + esc(w.title || 'Training')).join('<br>')}</p>` : ''}
    <p class="small muted">Übungen: ${esc(exs.join(', '))}</p>`;
}

/* ---------- Training eintragen ---------- */
function newDraft(plan) {
  const now = Date.now();
  draft = { id: uid(), editing: false, title: plan ? plan.name : 'Training', planId: plan ? plan.id : null, date: new Date(now).toISOString(), startedAt: now, end: '', notes: '', entries: [] };
  if (plan) for (const it of plan.items || []) draft.entries.push(entryFor(it.exerciseId, it));
  saveDraft();
}
/* Neue Übung im Training: Sätze aus dem Plan bzw. vom letzten Mal als Vorschlag (Platzhalter) */
function entryFor(exerciseId, planItem) {
  const x = ex(exerciseId);
  const last = lastPerformance(exerciseId, draft && draft.id);
  const e = { exerciseId, rpe: last?.entry.rpe || (x.type === 'kraft' ? 8 : x.type === 'ausdauer' ? 6 : null) };
  if (x.type === 'kraft') {
    const lastSets = last ? (last.entry.sets || []).filter(Recovery.setCounts) : [];
    const n = planItem?.sets || lastSets.length || 3;
    const planReps = parseInt((String(planItem?.reps || '').match(/\d+/) || [''])[0]) || '';   // „8–10“ → 8
    e.sets = Array.from({ length: n }, (_, i) => {
      const ls = lastSets[Math.min(i, lastSets.length - 1)];
      return { kg: '', reps: '', pk: ls ? ls.kg : '', pr: planReps || (ls ? ls.reps : ''), done: false };
    });
  } else {
    e.minutes = ''; e.km = '';
    e.pm = planItem?.minutes || last?.entry.minutes || '';
  }
  return e;
}
const RPE_TEXT = {
  kraft: { 5: 'locker', 6: 'leicht – 4+ Wdh. wären noch gegangen', 7: 'mittel – noch 3 Wdh. Reserve', 8: 'schwer – noch 2 Wdh. Reserve', 9: 'sehr schwer – noch 1 Wdh. Reserve', 10: 'Maximum – nichts mehr drin' },
  ausdauer: { 5: 'locker – Unterhaltung problemlos', 6: 'ruhig', 7: 'zügig – nur noch kurze Sätze', 8: 'hart', 9: 'sehr hart', 10: 'Maximum' },
};

function renderTraining() {
  const el = $('#view-training');
  if (!draft) {
    const st = stateNow();
    el.innerHTML = `<h1>Training</h1>
      <div class="panel">
        <h3>Neues Training</h3>
        <p class="muted small">Leer starten und Übungen hinzufügen – oder unten einen Plan wählen. Du kannst auch ein vergangenes Training nachtragen: Datum einfach anpassen.</p>
        <div class="row"><button class="btn primary" data-act="start-empty">Leeres Training starten</button></div>
      </div>
      <h2>Mit Plan starten</h2>
      ${S.plans.length ? `<div class="grid">${S.plans.map(p => {
        const r = Recovery.planReadiness(p, st, S.exMap);
        return `<div class="tile"><h3>${esc(p.name)}</h3>
          <p class="muted">${(p.items || []).length} Übungen${p.notes ? ' · ' + esc(p.notes) : ''}</p>
          <p class="small ${r.ready ? 'ok-text' : 'muted'}">${r.ready ? 'Bereit' : `${esc(MUSCLE[r.worst.muscle].name)}: noch ${fmtHours(r.worst.rem)}`}</p>
          <div class="row"><button class="btn small ${r.ready ? 'primary' : ''}" data-act="start-plan" data-id="${p.id}">Starten</button></div></div>`;
      }).join('')}</div>` : '<div class="panel empty muted">Noch keine Pläne angelegt.</div>'}`;
    return;
  }
  const d = draft;
  el.innerHTML = `
    <h1>${d.editing ? 'Training bearbeiten' : 'Training'} ${!d.editing ? `<span class="badge" id="elapsed"></span>` : ''}</h1>
    <div class="panel">
      <label>Titel<input data-f="title" value="${esc(d.title)}"></label>
      <div class="two">
        <label>Von<input type="datetime-local" data-f="date" value="${toLocalInput(d.date)}"></label>
        <label>Bis <span class="muted">(leer = beim Speichern)</span><input type="datetime-local" data-f="end" value="${d.end ? toLocalInput(d.end) : ''}"></label>
      </div>
      <div class="row wrap" style="margin:0"><button class="btn small" data-act="end-now">Bis = jetzt</button><span class="small muted" id="dur">${durText()}</span></div>
    </div>
    <div class="list" id="entries">${d.entries.map(entryHtml).join('') || '<div class="panel empty muted">Noch keine Übung. Füge die erste hinzu.</div>'}</div>
    <div class="row"><button class="btn" data-act="add-entry">+ Übung hinzufügen</button></div>
    <label>Notizen<textarea data-f="notes" rows="2" placeholder="z.B. Tagesform, Schlaf, Schmerzen">${esc(d.notes)}</textarea></label>
    <div class="savebar">
      <button class="btn primary" data-act="save-workout">Training speichern</button>
      <button class="btn danger" data-act="discard">${d.editing ? 'Abbrechen' : 'Verwerfen'}</button>
    </div>`;
  tickElapsed();
}
function entryHtml(e, i) {
  const x = ex(e.exerciseId);
  const last = lastPerformance(e.exerciseId, draft.id);
  const lastTxt = last ? `Letztes Mal (${fmtAgo(new Date(last.workout.date).getTime())}): ${esc(setsText(last.entry, x))}` : '';
  const head = `<div class="entry-head">
      <div class="item-main"><div class="q">${esc(x.name)}</div>
        <div class="muted small">${esc(muscleText(x))}</div>
        ${lastTxt ? `<div class="muted small">${lastTxt}</div>` : ''}</div>
      <div class="item-side">
        <button class="btn small icon" data-act="entry-up" data-i="${i}" aria-label="Nach oben" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button class="btn small icon" data-act="entry-down" data-i="${i}" aria-label="Nach unten" ${i === draft.entries.length - 1 ? 'disabled' : ''}>↓</button>
        <button class="btn small icon danger" data-act="entry-del" data-i="${i}" aria-label="Übung entfernen">✕</button>
      </div></div>`;
  let body = '';
  if (x.type === 'kraft') {
    const u = x.unit === 'sek' ? 'Sek.' : 'Wdh.';
    body = `<table class="sets"><thead><tr><th>Satz</th><th>${x.bw ? '+kg' : 'kg'}</th><th>${u}</th><th class="sr">Erledigt</th><th class="sr">Entfernen</th></tr></thead><tbody>
      ${(e.sets || []).map((s, j) => `<tr class="${s.done ? 'done' : ''}">
        <td class="n">${j + 1}</td>
        <td><input type="text" inputmode="decimal" data-i="${i}" data-j="${j}" data-k="kg" value="${esc(s.kg)}" placeholder="${esc(s.pk ?? '')}" aria-label="Gewicht Satz ${j + 1}"></td>
        <td><input type="text" inputmode="numeric" data-i="${i}" data-j="${j}" data-k="reps" value="${esc(s.reps)}" placeholder="${esc(s.pr ?? '')}" aria-label="${u} Satz ${j + 1}"></td>
        <td><button class="check ${s.done ? 'on' : ''}" data-act="set-done" data-i="${i}" data-j="${j}" aria-pressed="${s.done}" aria-label="Satz ${j + 1} erledigt">✓</button></td>
        <td><button class="btn small icon ghost" data-act="set-del" data-i="${i}" data-j="${j}" aria-label="Satz ${j + 1} entfernen">✕</button></td>
      </tr>`).join('')}</tbody></table>
      <div class="row"><button class="btn small" data-act="set-add" data-i="${i}">+ Satz</button>
        <span class="muted small">✓ übernimmt die grauen Vorschläge.</span></div>`;
  } else {
    body = `<div class="two">
      <label>Minuten<input type="text" inputmode="decimal" data-i="${i}" data-k="minutes" value="${esc(e.minutes)}" placeholder="${esc(e.pm ?? '')}"></label>
      ${x.type === 'ausdauer' ? `<label>Distanz in km <span class="muted">(optional)</span><input type="text" inputmode="decimal" data-i="${i}" data-k="km" value="${esc(e.km)}"></label>` : ''}
    </div>`;
  }
  const rpe = x.type === 'mobility' ? '' : `<div class="rpe">
      <span class="small"><b>Anstrengung</b> <span class="muted" id="rpe-text-${i}">${e.rpe ? e.rpe + ' – ' + RPE_TEXT[x.type][e.rpe] : 'wählen'}</span></span>
      <div class="seg" role="group" aria-label="Anstrengung 5 bis 10">${[5, 6, 7, 8, 9, 10].map(r => `<button data-act="rpe" data-i="${i}" data-r="${r}" aria-pressed="${e.rpe === r}">${r}</button>`).join('')}</div>
    </div>`;
  return `<div class="item entry">${head}${body}${rpe}</div>`;
}
/* Dauer des Entwurfs in Minuten (Bis leer → bis jetzt) */
function draftMinutes() {
  const s = new Date(draft.date).getTime(), e = draft.end ? new Date(draft.end).getTime() : Date.now();
  return Math.round((e - s) / 60000);
}
function fmtDur(min) { return Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0') + ' h'; }
function durText() {
  if (!draft) return '';
  const m = draftMinutes();
  if (m <= 0) return draft.end ? '⚠ „Bis“ liegt vor „Von“' : '';
  return 'Dauer: ' + fmtDur(m) + (draft.end ? '' : ' (bis jetzt)');
}
function tickElapsed() {
  const dt = $('#dur');
  if (dt) dt.textContent = durText();
  const b = $('#elapsed');
  if (!b || !draft) return;
  if (draft.end) { b.hidden = true; return; }
  const min = Math.max(0, Math.round((Date.now() - new Date(draft.date).getTime()) / 60000));
  b.textContent = min > 0 && min < 600 ? `läuft seit ${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} h` : '';
  b.hidden = !b.textContent;
}
setInterval(tickElapsed, 30000);

function onTrainingInput(ev) {
  const t = ev.target;
  if (!draft) return;
  if (t.dataset.f) {
    if (t.dataset.f === 'date') { if (t.value) draft.date = new Date(t.value).toISOString(); tickElapsed(); }
    else if (t.dataset.f === 'end') { draft.end = t.value ? new Date(t.value).toISOString() : ''; tickElapsed(); }
    else draft[t.dataset.f] = t.value;
  } else if (t.dataset.k) {
    const e = draft.entries[+t.dataset.i];
    if (t.dataset.j !== undefined) e.sets[+t.dataset.j][t.dataset.k] = t.value;
    else e[t.dataset.k] = t.value;
  }
  saveDraft();
}

async function saveWorkout() {
  const d = draft;
  // Platzhalter bei abgehakten, aber leeren Sätzen übernehmen; leere Sätze verwerfen
  const entries = d.entries.map(e => {
    const x = ex(e.exerciseId);
    const out = { exerciseId: e.exerciseId };
    if (x.type !== 'mobility') out.rpe = e.rpe || null;
    if (x.type === 'kraft') {
      out.sets = (e.sets || []).filter(s => s.done || num(s.reps) > 0).map(s => ({ kg: s.kg !== '' ? num(s.kg) : num(s.pk), reps: s.reps !== '' ? num(s.reps) : num(s.pr) }))
        .filter(s => s.reps > 0);
      if (!out.sets.length) return null;
    } else {
      out.minutes = e.minutes !== '' ? num(e.minutes) : num(e.pm);
      if (x.type === 'ausdauer' && e.km !== '') out.km = num(e.km);
      if (!out.minutes) return null;
    }
    return out;
  }).filter(Boolean);
  if (!entries.length) { toast('Noch nichts eingetragen: Sätze abhaken oder Wiederholungen eintragen.'); return; }
  const dur = draftMinutes();
  if (d.end && dur <= 0) { toast('„Bis“ muss nach „Von“ liegen.'); return; }
  if (!d.end && (dur < 1 || dur > 600)) { toast('Bitte eintragen, bis wann du trainiert hast („Bis“).'); $('[data-f="end"]')?.focus(); return; }
  const end = d.end || new Date(new Date(d.date).getTime() + dur * 60000).toISOString();
  const old = d.editing ? S.workouts.find(w => w.id === d.id) : null;
  const w = { id: d.id, date: d.date, end, durationMin: dur, title: d.title.trim() || 'Training', planId: d.planId, notes: d.notes.trim(), entries, created: old?.created || Date.now(), updated: Date.now() };
  await DB.put('workouts', w);
  await loadAll();
  // Ruhezeiten nach diesem Training (Stand: Ende des Trainings bzw. jetzt)
  const at = Math.max(Date.now(), wEnd(w));
  const st = stateNow(at);
  const L = Recovery.loadOf(w, S.exMap);
  const items = Object.keys(L).map(m => ({ m, ...st[m] })).filter(i => i.rem > .05).sort((a, b) => b.readyAt - a.readyAt).map(i => ({ m: i.m, readyAt: i.readyAt, status: i.status }));
  S.summary = { title: w.title, items, advice: advice(w, items.length ? Math.max(wEnd(w), items[0].readyAt) : 0).html };
  draft = null; saveDraft();
  toast('Training gespeichert.');
  show('uebersicht');
}

/* ---------- Übungsauswahl (Fenster) ---------- */
function pickExercise(onPick) {
  const sheet = $('#sheet');
  let q = '', muscle = '';
  sheet.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Übung wählen">
    <div class="sheet-head"><input id="pick-q" type="search" placeholder="Übung suchen …" autocomplete="off"><button class="btn small" data-close>Schließen</button></div>
    <div class="chips scroll" id="pick-m"><button class="chip-btn" aria-pressed="true" data-m="">Alle</button>${MUSCLES.map(m => `<button class="chip-btn" aria-pressed="false" data-m="${m.id}">${esc(m.name)}</button>`).join('')}</div>
    <div class="sheet-body" id="pick-list"></div></div>`;
  sheet.hidden = false;
  document.body.classList.add('noscroll');
  const list = () => {
    const f = fold(q);
    const all = [...S.exMap.values()].filter(x => (!f || fold(x.name).includes(f)) && (!muscle || (x.p || []).includes(muscle) || (x.s || []).includes(muscle)));
    $('#pick-list').innerHTML = Object.keys(TYPES).map(t => {
      const xs = all.filter(x => x.type === t).sort((a, b) => a.name.localeCompare(b.name, 'de'));
      return xs.length ? `<div class="letter">${TYPES[t]}</div>` + xs.map(x => `<button class="pick" data-id="${x.id}"><span class="q">${esc(x.name)}</span><span class="muted small">${esc(muscleText(x))}</span></button>`).join('') : '';
    }).join('') || '<p class="muted center">Nichts gefunden. Eigene Übungen legst du unter „Übungen“ an.</p>';
  };
  const close = () => { sheet.hidden = true; sheet.innerHTML = ''; document.body.classList.remove('noscroll'); };
  sheet.onclick = ev => {
    if (ev.target === sheet || ev.target.closest('[data-close]')) return close();
    const mb = ev.target.closest('[data-m]');
    if (mb) { muscle = mb.dataset.m; $$('#pick-m [data-m]').forEach(b => b.setAttribute('aria-pressed', b === mb)); return list(); }
    const p = ev.target.closest('.pick');
    if (p) { close(); onPick(p.dataset.id); }
  };
  sheet.onkeydown = ev => { if (ev.key === 'Escape') close(); };
  $('#pick-q').oninput = ev => { q = ev.target.value; list(); };
  list();
  if (matchMedia('(pointer: fine)').matches) $('#pick-q').focus();
}

/* ---------- Pläne ---------- */
function renderPlans() {
  const el = $('#view-plaene');
  if (S.editPlan) return renderPlanEditor(el);
  const st = stateNow();
  el.innerHTML = `<h1>Trainingspläne</h1>
    <div class="row"><button class="btn primary" data-act="plan-new">Neuer Plan</button>
      ${S.plans.length ? '' : '<button class="btn" data-act="load-examples">Beispielpläne laden</button>'}</div>
    ${S.plans.length ? `<div class="list">${S.plans.sort((a, b) => a.name.localeCompare(b.name, 'de')).map(p => {
      const r = Recovery.planReadiness(p, st, S.exMap);
      return `<div class="item">
        <div class="item-main">
          <div class="q">${esc(p.name)}</div>
          ${p.notes ? `<div class="muted small">${esc(p.notes)}</div>` : ''}
          <ul class="plain small">${(p.items || []).map(it => { const x = ex(it.exerciseId); return `<li>${esc(x.name)} <span class="muted">${x.type === 'kraft' ? `${it.sets || 3} × ${esc(it.reps || '–')}${x.unit === 'sek' ? ' s' : ''}` : (it.minutes ? it.minutes + ' Min.' : '')}</span></li>`; }).join('')}</ul>
          <div class="tags">${r.muscles.map(m => `<span class="tag"><i class="dot s-${st[m].status}"></i>${esc(MUSCLE[m].name)}</span>`).join('')}</div>
        </div>
        <div class="item-side">
          <button class="btn small ${r.ready ? 'primary' : ''}" data-act="start-plan" data-id="${p.id}">Starten</button>
          <button class="btn small" data-act="plan-edit" data-id="${p.id}">Bearbeiten</button>
          <button class="btn small danger" data-act="plan-del" data-id="${p.id}">Löschen</button>
        </div></div>`;
    }).join('')}</div>` : '<div class="panel empty muted">Noch keine Pläne. Lege einen an oder lade die Beispielpläne (Push, Pull, Beine, Ganzkörper, Ausdauer).</div>'}`;
}
function renderPlanEditor(el) {
  const p = S.editPlan;
  el.innerHTML = `<h1>${S.plans.some(x => x.id === p.id) ? 'Plan bearbeiten' : 'Neuer Plan'}</h1>
    <div class="panel">
      <label>Name<input data-pf="name" value="${esc(p.name)}" placeholder="z.B. Push, Oberkörper A"></label>
      <label style="margin:0">Notiz<input data-pf="notes" value="${esc(p.notes)}" placeholder="optional"></label>
    </div>
    <div class="list">${p.items.map((it, i) => {
      const x = ex(it.exerciseId);
      return `<div class="item">
        <div class="item-main"><div class="q">${esc(x.name)}</div><div class="muted small">${esc(muscleText(x))}</div>
          <div class="row wrap">${x.type === 'kraft'
            ? `<label class="inline small">Sätze <input class="narrow" type="number" inputmode="numeric" min="1" data-pi="${i}" data-pk="sets" value="${esc(it.sets ?? 3)}"></label>
               <label class="inline small">${x.unit === 'sek' ? 'Sek.' : 'Wdh.'} <input class="narrow" data-pi="${i}" data-pk="reps" value="${esc(it.reps ?? '')}" placeholder="8–10"></label>`
            : `<label class="inline small">Minuten <input class="narrow" type="number" inputmode="numeric" data-pi="${i}" data-pk="minutes" value="${esc(it.minutes ?? '')}"></label>`}</div></div>
        <div class="item-side">
          <button class="btn small icon" data-act="pi-up" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Nach oben">↑</button>
          <button class="btn small icon" data-act="pi-down" data-i="${i}" ${i === p.items.length - 1 ? 'disabled' : ''} aria-label="Nach unten">↓</button>
          <button class="btn small icon danger" data-act="pi-del" data-i="${i}" aria-label="Entfernen">✕</button>
        </div></div>`;
    }).join('') || '<div class="panel empty muted">Noch keine Übungen im Plan.</div>'}</div>
    <div class="row"><button class="btn" data-act="pi-add">+ Übung hinzufügen</button></div>
    <div class="savebar"><button class="btn primary" data-act="plan-save">Plan speichern</button><button class="btn" data-act="plan-cancel">Abbrechen</button></div>`;
}

/* ---------- Verlauf ---------- */
const RANGES = [['heute', 'Heute'], ['7', '7 Tage'], ['30', '30 Tage'], ['alle', 'Alle']];
function renderHistory() {
  const el = $('#view-verlauf');
  const r = S.histRange, today = startOfDay(Date.now());
  const from = r === 'heute' ? today : r === '7' ? today - 6 * DAY : r === '30' ? today - 29 * DAY : -Infinity;
  const ws = S.workouts.filter(w => wStart(w) >= from).sort(byDateDesc);
  const mins = w => Math.round((wEnd(w) - wStart(w)) / 60000);
  // Kennzahlen
  let min = 0, sets = 0, vol = 0;
  const load = {};
  for (const w of ws) {
    min += mins(w);
    const s = workoutStats(w); sets += s.sets; vol += s.vol;
    for (const [m, h] of Object.entries(Recovery.hoursOf(w, S.exMap))) load[m] = (load[m] || 0) + h;
  }
  const days = new Set(ws.map(w => startOfDay(wStart(w)))).size;
  const top = Object.entries(load).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const kpi = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`;
  // Balken: Trainingszeit je Tag
  let chart = '';
  if (r === '7' || r === '30') {
    const n = r === '7' ? 7 : 30, per = [];
    for (let k = 0; k < n; k++) {
      const d0 = startOfDay(today - (n - 1 - k) * DAY + 12 * H);   // +12 h: robust bei Zeitumstellung
      per.push({ d0, last: k === n - 1, m: ws.filter(w => startOfDay(wStart(w)) === d0).reduce((a, w) => a + mins(w), 0) });
    }
    const mx = Math.max(60, ...per.map(p => p.m));
    chart = `<div class="daychart${n === 30 ? ' dense' : ''}" role="img" aria-label="Trainingszeit je Tag">${per.map((p, k) => {
      const d = new Date(p.d0);
      const lbl = n === 7 ? WD[d.getDay()] : ((n - 1 - k) % 7 === 0 ? d.getDate() + '.' : '');
      return `<div class="dc" title="${fmtDate(p.d0)}: ${p.m ? fmtDur(p.m) : 'kein Training'}"><span class="dc-bar${p.m ? '' : ' zero'}" style="height:${Math.round(p.m / mx * 100)}%"></span><span class="dc-l">${lbl}</span></div>`;
    }).join('')}</div>`;
  }
  let month = '';
  el.innerHTML = `<h1>Verlauf</h1>
    <div class="seg wide" role="group" aria-label="Zeitraum">${RANGES.map(([v, l]) => `<button data-act="hist-range" data-r="${v}" aria-pressed="${r === v}">${l}</button>`).join('')}</div>
    <div class="kpis">${kpi(ws.length, ws.length === 1 ? 'Training' : 'Trainings')}${kpi(min ? fmtDur(min) : '0 h', 'Trainingszeit')}${r !== 'heute' ? kpi(days, 'Trainingstage') : ''}${kpi(sets, 'Sätze')}${kpi(Math.round(vol).toLocaleString('de-DE'), 'kg bewegt')}</div>
    ${chart}
    ${top.length ? `<p class="small muted">Ruhezeit je Muskel im Zeitraum (Summe): ${top.map(([m, h]) => esc(MUSCLE[m].name) + ' ' + fmtHours(h)).join(' · ')}</p>` : ''}
    ` + (ws.length ? ws.map(w => {
    const t = wStart(w), e = wEnd(w);
    const m = new Date(t).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
    const head = r === 'alle' && m !== month ? `<div class="letter">${(month = m)}</div>` : '';
    const s = workoutStats(w), adv = advice(w);
    const hm = Object.entries(Recovery.hoursOf(w, S.exMap)).sort((a, b) => b[1] - a[1]);
    return head + `<details class="note"${r === 'heute' ? ' open' : ''}>
      <summary><span class="q">${esc(w.title || 'Training')}</span>
        <span class="muted small">${fmtDate(t)}, ${fmtTime(t)}–${fmtTime(e)} (${fmtDur(mins(w))})${s.sets ? ' · ' + s.sets + ' Sätze' : ''}${s.vol ? ' · ' + Math.round(s.vol).toLocaleString('de-DE') + ' kg' : ''}${s.min ? ' · ' + fmtNum(s.min) + ' Min. Ausdauer/Mobility' : ''}${adv.restH >= 1 ? ' · Erholung ' + fmtHours(adv.restH) : ''}</span></summary>
      <ul class="plain">${(w.entries || []).map(en => { const x = ex(en.exerciseId); return `<li><b>${esc(x.name)}</b> <span class="muted">${esc(setsText(en, x))}${en.rpe ? ' · Anstrengung ' + en.rpe : ''}</span></li>`; }).join('')}</ul>
      ${w.notes ? `<p class="small">${esc(w.notes)}</p>` : ''}
      <p class="small advice">${adv.html}</p>
      ${hm.length ? `<p class="small muted">Ruhe je Muskel: ${hm.map(([mm, h]) => esc(MUSCLE[mm].name) + ' ' + fmtHours(h)).join(' · ')}</p>` : ''}
      <div class="row wrap">
        <button class="btn small" data-act="w-edit" data-id="${w.id}">Bearbeiten</button>
        <button class="btn small" data-act="w-plan" data-id="${w.id}">Als Plan speichern</button>
        <button class="btn small danger" data-act="w-del" data-id="${w.id}">Löschen</button>
      </div></details>`;
  }).join('') : `<div class="panel empty muted">${r === 'alle' ? 'Noch keine Trainings eingetragen.' : 'Keine Trainings in diesem Zeitraum.'}</div>`);
}

/* ---------- Übungen ---------- */
function bestOf(id) {
  let best = null, count = 0;
  for (const w of S.workouts) for (const e of w.entries || []) {
    if (e.exerciseId !== id) continue;
    count++;
    for (const s of e.sets || []) {
      const score = num(s.kg) * (1 + num(s.reps) / 30); // geschätztes 1RM (Epley)
      if (!best || score > best.score) best = { kg: num(s.kg), reps: num(s.reps), score };
    }
  }
  return { best, count };
}
function renderExercises() {
  const el = $('#view-uebungen');
  el.innerHTML = `<h1>Übungen</h1>
    <details class="panel" id="ex-new"><summary><b>Eigene Übung anlegen</b></summary>
      <div class="two" style="margin-top:1rem">
        <label>Name<input id="nx-name" placeholder="z.B. Kabelzug-Crossover"></label>
        <label>Art<select id="nx-type">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      </div>
      <p class="small"><b>Hauptmuskeln</b></p><div class="chips" id="nx-p">${MUSCLES.map(m => `<button class="chip-btn" data-m="${m.id}" aria-pressed="false">${esc(m.name)}</button>`).join('')}</div>
      <p class="small"><b>Nebenmuskeln</b> <span class="muted">(zählen halb)</span></p><div class="chips" id="nx-s">${MUSCLES.map(m => `<button class="chip-btn" data-m="${m.id}" aria-pressed="false">${esc(m.name)}</button>`).join('')}</div>
      <div class="row wrap">
        <label class="inline small"><input type="checkbox" id="nx-sek"> Haltezeit in Sekunden statt Wiederholungen</label>
        <label class="inline small"><input type="checkbox" id="nx-bw"> Körpergewicht</label>
      </div>
      <div class="row"><button class="btn primary" data-act="ex-save">Übung speichern</button></div>
    </details>
    <input id="ex-filter" type="search" placeholder="Übung suchen …" value="${esc(S.exFilter)}" style="width:100%;margin-bottom:1rem">
    <div id="ex-list"></div>`;
  $('#ex-filter').oninput = e => { S.exFilter = e.target.value; renderExList(); };
  renderExList();
}
function renderExList() {
  const f = fold(S.exFilter);
  const all = [...S.exMap.values()].filter(x => !f || fold(x.name + ' ' + muscleText(x)).includes(f));
  $('#ex-list').innerHTML = Object.keys(TYPES).map(t => {
    const xs = all.filter(x => x.type === t).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    if (!xs.length) return '';
    return `<div class="letter">${TYPES[t]}</div><div class="list">${xs.map(x => {
      const { best, count } = bestOf(x.id);
      return `<div class="item"><div class="item-main"><div class="q">${esc(x.name)} ${x.id.startsWith('c-') ? '<span class="badge">eigene</span>' : ''}</div>
        <div class="muted small">${esc(muscleText(x))}</div>
        ${count ? `<div class="small">${count}× trainiert${best && best.kg ? ` · Bestwert ${fmtNum(best.kg)} kg × ${fmtNum(best.reps)}` : ''}</div>` : ''}</div>
        ${x.id.startsWith('c-') ? `<div class="item-side"><button class="btn small danger" data-act="ex-del" data-id="${x.id}">Löschen</button></div>` : ''}</div>`;
    }).join('')}</div>`;
  }).join('') || '<p class="muted">Nichts gefunden.</p>';
}

/* ---------- Daten & Sicherung ---------- */
function renderData() {
  const el = $('#view-daten');
  const last = Number(localStorage.getItem('lastBackup') || 0);
  const sp = Recovery.speed();
  el.innerHTML = `<h1>Daten &amp; Sicherung</h1>
    <div class="panel">
      <h3>Sichern und abgleichen</h3>
      <p class="muted small">Die Daten liegen nur in diesem Browser. Sichere regelmäßig in den iCloud-Ordner <code>daten/backups/</code>.
        Zum Abgleich zwischen Handy und PC: auf dem einen Gerät sichern, auf dem anderen einspielen. Beim Einspielen wird <b>zusammengeführt</b>, nicht überschrieben: Neueres gewinnt, Gelöschtes bleibt gelöscht.</p>
      <p class="small">${S.workouts.length} Trainings · ${S.plans.length} Pläne · ${S.custom.length} eigene Übungen · letzte Sicherung: ${last ? fmtDate(last) + ', ' + fmtTime(last) : 'noch nie'}</p>
      <div class="row wrap">
        <button class="btn primary" data-act="export">Sicherung speichern</button>
        <label class="btn">Sicherung einspielen<input type="file" id="import" accept=".json,application/json" hidden></label>
      </div>
    </div>
    <div class="panel">
      <h3>Erholungstempo</h3>
      <p class="muted small">Passt alle Ruhezeiten an. „Langsam“ z.B. bei wenig Schlaf, viel Stress oder nach längerer Pause, „Schnell“ bei sehr gut trainiertem Körper.</p>
      <div class="seg wide" role="group" aria-label="Erholungstempo">
        ${[[0.85, 'Schnell'], [1, 'Normal'], [1.2, 'Langsam']].map(([v, l]) => `<button data-act="speed" data-v="${v}" aria-pressed="${sp === v}">${l}</button>`).join('')}
      </div>
      <p class="muted small" style="margin-top:1rem">So rechnet die App: Jeder Satz belastet die Hauptmuskeln voll und die Nebenmuskeln halb, gewichtet mit der Anstrengung (RPE). 5 harte Sätze ergeben die volle Grund-Erholungszeit des Muskels (Brust 60 h, Beine 72 h, Arme 48 h, Bauch 36 h …), weniger Sätze entsprechend weniger, mehr Sätze bis zum 1,5-Fachen. Ausdauer zählt deutlich schwächer, Mobility gar nicht. Das ist eine Faustregel. Fühlt sich ein Muskel noch müde an, gönn ihm mehr Ruhe.</p>
    </div>
    <div class="panel mobile-block">
      <h3>Farbmodus</h3>
      <div class="seg wide" role="group" aria-label="Farbmodus">
        ${[['light', 'Hell'], ['dark', 'Dunkel'], ['auto', 'Auto']].map(([v, l]) => `<button data-theme-choice="${v}" aria-pressed="${(localStorage.getItem('theme') || 'auto') === v}">${l}</button>`).join('')}
      </div>
    </div>
    <div class="panel">
      <h3>Beispielpläne</h3>
      <p class="muted small">Push, Pull, Beine, Ganzkörper und ein Ausdauertag als Startpunkt. Vorhandene Pläne bleiben erhalten.</p>
      <div class="row"><button class="btn" data-act="load-examples">Beispielpläne laden</button></div>
    </div>
    <div class="panel">
      <h3>Alles löschen</h3>
      <p class="muted small">Entfernt alle Trainings, Pläne und eigenen Übungen aus diesem Browser. Vorher sichern!</p>
      <div class="row"><button class="btn danger" data-act="wipe">Alle Daten löschen</button></div>
    </div>
    <p class="muted small center">Trainingsapp · läuft offline · Daten verlassen dieses Gerät nicht</p>`;
  $('#import').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try { await importData(JSON.parse(await f.text())); } catch (err) { toast('Datei konnte nicht gelesen werden: ' + err.message); }
    e.target.value = '';
  };
}
async function exportData() {
  const data = { app: 'trainingsapp', version: 1, exported: new Date().toISOString(), workouts: S.workouts, plans: S.plans, exercises: S.custom, deleted: S.deleted };
  const name = `trainingsapp-${toLocalInput(Date.now()).slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  // iPhone: Teilen-Menü → „In Dateien sichern“ → iCloud Drive
  if (navigator.canShare && matchMedia('(pointer: coarse)').matches && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); }
    catch (e) { if (e.name === 'AbortError') return; throw e; }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  localStorage.setItem('lastBackup', Date.now());
  toast('Sicherung erstellt: ' + name);
  render();
}
async function importData(data) {
  if (!data || data.app !== 'trainingsapp') throw new Error('keine Trainingsapp-Sicherung');
  const tomb = new Map(S.deleted.map(t => [t.id, t]));
  for (const t of data.deleted || []) {
    if (!tomb.has(t.id) || tomb.get(t.id).deleted < t.deleted) { tomb.set(t.id, t); await DB.put('deleted', t); }
  }
  let changed = 0, removed = 0;
  for (const store of ['workouts', 'plans', 'exercises']) {
    const local = new Map((await DB.all(store)).map(r => [r.id, r]));
    for (const rec of data[store] || []) {
      const t = tomb.get(store + ':' + rec.id);
      if (t && t.deleted >= (rec.updated || 0)) continue;
      const l = local.get(rec.id);
      if (!l || (rec.updated || 0) > (l.updated || 0)) { await DB.put(store, rec); changed++; }
    }
    for (const [id, l] of local) {
      const t = tomb.get(store + ':' + id);
      if (t && t.deleted >= (l.updated || 0)) { await DB.del(store, id); removed++; }
    }
  }
  await loadAll();
  toast(`Eingespielt: ${changed} neu oder aktualisiert${removed ? ', ' + removed + ' gelöscht' : ''}.`);
  render();
}

/* ---------- Klicks ---------- */
document.addEventListener('click', async ev => {
  const nav = ev.target.closest('[data-view]');
  if (nav && !ev.target.closest('#sheet')) return show(nav.dataset.view);
  const themeBtn = ev.target.closest('[data-theme-choice]');
  if (themeBtn) return setTheme(themeBtn.dataset.themeChoice);
  if (ev.target.closest('#backup-hint')) return show('daten');

  const b = ev.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const act = b.dataset.act, i = +b.dataset.i, j = +b.dataset.j, id = b.dataset.id;
  const rerender = () => { saveDraft(); renderTraining(); };

  switch (act) {
    // Übersicht
    case 'pick-muscle': S.pickedMuscle = b.dataset.m; renderOverview(); $('#body-map').scrollIntoView({ behavior: 'smooth', block: 'center' }); break;
    case 'ov-mode': S.ovMode = b.dataset.v; renderOverview(); break;
    case 'close-summary': S.summary = null; renderOverview(); break;

    // Training
    case 'start-empty': newDraft(null); show('training'); break;
    case 'start-plan': {
      if (draft && !confirm('Es läuft schon ein Training. Verwerfen und mit dem Plan neu starten?')) return show('training');
      newDraft(S.plans.find(p => p.id === id)); show('training'); break;
    }
    case 'add-entry': pickExercise(xid => { draft.entries.push(entryFor(xid)); rerender(); $('#entries .entry:last-child')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }); break;
    case 'entry-up': [draft.entries[i - 1], draft.entries[i]] = [draft.entries[i], draft.entries[i - 1]]; rerender(); break;
    case 'entry-down': [draft.entries[i + 1], draft.entries[i]] = [draft.entries[i], draft.entries[i + 1]]; rerender(); break;
    case 'entry-del': if (confirm('Übung aus diesem Training entfernen?')) { draft.entries.splice(i, 1); rerender(); } break;
    case 'set-add': {
      const sets = draft.entries[i].sets, l = sets[sets.length - 1];
      sets.push({ kg: '', reps: '', pk: l ? (l.kg || l.pk) : '', pr: l ? (l.reps || l.pr) : '', done: false });
      rerender(); break;
    }
    case 'set-del': draft.entries[i].sets.splice(j, 1); rerender(); break;
    case 'set-done': {
      const s = draft.entries[i].sets[j];
      s.done = !s.done;
      if (s.done) { if (s.kg === '' && s.pk !== '') s.kg = String(s.pk); if (s.reps === '' && s.pr !== '') s.reps = String(s.pr); }
      // Vorschlag für den nächsten Satz = dieser Satz
      const n = draft.entries[i].sets[j + 1];
      if (s.done && n && !n.done) { n.pk = s.kg; n.pr = s.reps; }
      rerender(); break;
    }
    case 'end-now': { const n = new Date(); n.setSeconds(0, 0); draft.end = n.toISOString(); rerender(); break; }
    case 'hist-range': S.histRange = b.dataset.r; renderHistory(); break;
    case 'rpe': draft.entries[i].rpe = +b.dataset.r; rerender(); break;
    case 'save-workout': await saveWorkout(); break;
    case 'discard':
      if (draft.editing || confirm('Dieses Training verwerfen? Die Eingaben gehen verloren.')) { const back = draft.editing ? 'verlauf' : 'training'; draft = null; saveDraft(); show(back); }
      break;

    // Pläne
    case 'plan-new': S.editPlan = { id: uid(), name: '', notes: '', items: [] }; renderPlans(); break;
    case 'plan-edit': S.editPlan = JSON.parse(JSON.stringify(S.plans.find(p => p.id === id))); renderPlans(); break;
    case 'plan-del': if (confirm('Plan löschen? Bereits eingetragene Trainings bleiben erhalten.')) { await removeRec('plans', id); await loadAll(); renderPlans(); } break;
    case 'pi-add': pickExercise(xid => { const x = ex(xid); S.editPlan.items.push(x.type === 'kraft' ? { exerciseId: xid, sets: 3, reps: x.unit === 'sek' ? '30' : '8–12' } : { exerciseId: xid, minutes: 20 }); renderPlans(); }); break;
    case 'pi-up': { const a = S.editPlan.items; [a[i - 1], a[i]] = [a[i], a[i - 1]]; renderPlans(); break; }
    case 'pi-down': { const a = S.editPlan.items; [a[i + 1], a[i]] = [a[i], a[i + 1]]; renderPlans(); break; }
    case 'pi-del': S.editPlan.items.splice(i, 1); renderPlans(); break;
    case 'plan-save': {
      const p = S.editPlan;
      if (!p.name.trim()) { toast('Bitte einen Namen eingeben.'); $('[data-pf="name"]').focus(); return; }
      const old = S.plans.find(x => x.id === p.id);
      await DB.put('plans', { ...p, name: p.name.trim(), created: old?.created || Date.now(), updated: Date.now() });
      S.editPlan = null; await loadAll(); renderPlans(); toast('Plan gespeichert.'); break;
    }
    case 'plan-cancel': S.editPlan = null; renderPlans(); break;
    case 'load-examples': {
      const have = new Set(S.plans.map(p => p.id));
      const add = EXAMPLE_PLANS.filter(p => !have.has(p.id)).map(p => ({ ...p, created: Date.now(), updated: Date.now() }));
      await DB.putMany('plans', add); await loadAll(); render();
      toast(add.length ? add.length + ' Beispielpläne geladen.' : 'Beispielpläne sind schon da.'); break;
    }

    // Verlauf
    case 'w-edit': {
      if (draft && !confirm('Es läuft gerade ein Training. Verwerfen, um dieses hier zu bearbeiten?')) return;
      const w = S.workouts.find(x => x.id === id);
      draft = { ...JSON.parse(JSON.stringify(w)), editing: true, end: new Date(wEnd(w)).toISOString(), notes: w.notes || '' };
      draft.entries.forEach(e => { (e.sets || []).forEach(s => { s.kg = s.kg ? String(s.kg) : ''; s.reps = String(s.reps); s.done = true; }); if (e.minutes !== undefined) e.minutes = String(e.minutes); if (e.km !== undefined) e.km = String(e.km); else if (ex(e.exerciseId).type !== 'kraft') e.km = ''; });
      saveDraft(); show('training'); break;
    }
    case 'w-plan': {
      const w = S.workouts.find(x => x.id === id);
      S.editPlan = { id: uid(), name: w.title || 'Neuer Plan', notes: '', items: w.entries.map(e => ex(e.exerciseId).type === 'kraft'
        ? { exerciseId: e.exerciseId, sets: (e.sets || []).length || 3, reps: String((e.sets || [])[0]?.reps || '8–12') }
        : { exerciseId: e.exerciseId, minutes: e.minutes || 20 }) };
      show('plaene'); break;
    }
    case 'w-del': if (confirm('Dieses Training löschen?')) { await removeRec('workouts', id); await loadAll(); renderHistory(); renderStats(); toast('Training gelöscht.'); } break;

    // Übungen
    case 'ex-save': {
      const name = $('#nx-name').value.trim();
      const p = $$('#nx-p [aria-pressed="true"]').map(x => x.dataset.m);
      const s = $$('#nx-s [aria-pressed="true"]').map(x => x.dataset.m).filter(m => !p.includes(m));
      const type = $('#nx-type').value;
      if (!name) { toast('Bitte einen Namen eingeben.'); return; }
      if (type !== 'mobility' && !p.length) { toast('Bitte mindestens einen Hauptmuskel wählen.'); return; }
      const x = { id: 'c-' + uid(), name, type, p, s, created: Date.now(), updated: Date.now() };
      if ($('#nx-sek').checked) x.unit = 'sek';
      if ($('#nx-bw').checked) x.bw = true;
      if (type === 'ausdauer') x.load = .5;
      await DB.put('exercises', x); await loadAll(); renderExercises(); toast('Übung angelegt.'); break;
    }
    case 'ex-del': if (confirm('Eigene Übung löschen? In alten Trainings erscheint sie dann als „Unbekannte Übung“.')) { await removeRec('exercises', id); await loadAll(); renderExercises(); } break;

    // Daten
    case 'export': await exportData(); break;
    case 'speed': localStorage.setItem('recoverySpeed', b.dataset.v); renderData(); toast('Erholungstempo: ' + b.textContent); break;
    case 'wipe':
      if (!confirm('Wirklich ALLE Trainings, Pläne und eigenen Übungen in diesem Browser löschen?')) return;
      if (!confirm('Letzte Rückfrage: Das lässt sich nur mit einer Sicherung rückgängig machen. Löschen?')) return;
      for (const n of ['workouts', 'plans', 'exercises', 'deleted']) await DB.clear(n);
      draft = null; saveDraft(); S.summary = null; await loadAll(); render(); toast('Alle Daten gelöscht.'); break;
  }
});
// Auswahl-Chips (eigene Übung) umschalten
document.addEventListener('click', ev => {
  const c = ev.target.closest('#nx-p .chip-btn, #nx-s .chip-btn');
  if (c) c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true');
});
document.addEventListener('input', ev => {
  if (ev.target.closest('#view-training')) onTrainingInput(ev);
  const t = ev.target;
  if (S.editPlan && t.dataset.pf) S.editPlan[t.dataset.pf] = t.value;
  if (S.editPlan && t.dataset.pi !== undefined) {
    const it = S.editPlan.items[+t.dataset.pi];
    it[t.dataset.pk] = t.dataset.pk === 'reps' ? t.value : (num(t.value) || '');
  }
});
// Enter im Satzfeld springt ins nächste Feld (Handy-Tastatur)
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Enter' || !ev.target.matches('.sets input')) return;
  ev.preventDefault();
  const all = $$('.sets input'), k = all.indexOf(ev.target);
  if (all[k + 1]) all[k + 1].focus(); else ev.target.blur();
});

/* ---------- Farbmodus ---------- */
function setTheme(t) {
  if (t === 'auto') { localStorage.removeItem('theme'); document.documentElement.removeAttribute('data-theme'); }
  else { localStorage.setItem('theme', t); document.documentElement.setAttribute('data-theme', t); }
  $$('[data-theme-choice]').forEach(b => b.setAttribute('aria-pressed', b.dataset.themeChoice === (localStorage.getItem('theme') || 'auto')));
}

/* ---------- Start ---------- */
(async function init() {
  setTheme(localStorage.getItem('theme') || 'auto');
  // Als App über https (z.B. GitHub Pages): Offline-Cache und Manifest. Unter file:// nicht möglich – und nicht nötig.
  if (location.protocol === 'https:' || location.hostname === 'localhost') {
    const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.appendChild(l);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  await loadAll();
  // Abnehm-Pläne einmalig je Gerät hinzufügen (nicht erneut, wenn gelöscht)
  // Version 2: Laufen Mo + Mi (mind. 6 km), Kraft Di + Do – vorhandene Fassung wird aktualisiert
  const ABN_V = '2';
  if (localStorage.getItem('abnPlans') !== ABN_V) {
    const gone = new Set(S.deleted.filter(t => t.store === 'plans').map(t => t.ref));
    const add = EXAMPLE_PLANS.filter(p => p.id.startsWith('abn-') && !gone.has(p.id))
      .map(p => ({ ...p, created: S.plans.find(x => x.id === p.id)?.created || Date.now(), updated: Date.now() }));
    if (add.length) { await DB.putMany('plans', add); await loadAll(); }
    localStorage.setItem('abnPlans', ABN_V);
  }
  show(draft ? 'training' : 'uebersicht');
})();
