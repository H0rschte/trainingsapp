'use strict';
/* Muskel-Schaubild als SVG (Vorder- und Rückansicht). Gezeichnet wird jeweils die linke Bildhälfte,
   die rechte entsteht durch Spiegeln. Jede Fläche trägt data-m="<muskelId>" (siehe MUSCLES in data.js).
   Koordinatensystem je Figur: 200 × 400. */
const Body = (() => {
  // Wiederverwendete Formen (Arme sind vorne und hinten gleich geschnitten)
  const UPPER_ARM = 'M50,107 Q45,120 45,134 Q46,146 52,150 Q60,140 62,125 Q63,108 63,96 Q55,100 50,107 Z';
  const DELTOID = 'M73,70 Q58,68 51,80 Q47,92 50,104 Q56,96 64,90 Q72,82 73,70 Z';
  const FOREARM = 'M45,153 Q39,172 37,196 L46,198 Q54,178 57,152 Q51,156 45,153 Z';

  // Reihenfolge = Zeichenreihenfolge (später gezeichnete Flächen liegen oben)
  const FRONT = [
    ['bizeps', UPPER_ARM],
    ['schultern', DELTOID],
    ['trapez', 'M92,55 Q84,62 74,68 L90,70 Q92,63 92,55 Z'],
    ['brust', 'M98,72 L76,72 Q68,78 65,92 Q66,108 78,113 Q90,116 98,110 Z'],
    ['unterarme', FOREARM],
    ['seitl_bauch', 'M86,118 Q76,117 67,112 Q65,124 67,136 Q68,162 71,186 Q79,192 87,188 Q84,152 86,118 Z'],
    ['bauch', 'M98,117 L90,118 Q87,152 89,188 Q93,194 98,195 Z'],
    ['quadrizeps', 'M71,198 Q62,232 66,268 Q71,290 82,293 Q92,289 93,266 Q95,236 92,208 Q83,199 71,198 Z'],
    ['adduktoren', 'M94,207 Q99,214 99,232 Q98,248 95,257 Q96,232 94,207 Z'],
    ['waden', 'M72,311 Q65,336 69,366 L79,371 Q86,341 88,313 Q80,306 72,311 Z'],
  ];
  const FRONT_NEUTRAL = [
    'M71,188 Q80,195 98,197 L98,206 Q95,205 93,207 Q83,198 71,198 Z',   // Hüfte
    'M41,199 Q35,204 36,214 Q40,222 45,220 Q48,212 46,200 Z',           // Hand
    'M73,296 Q71,302 73,308 Q80,311 87,308 Q89,302 87,296 Q80,293 73,296 Z', // Knie
    'M70,373 Q66,380 70,384 L84,384 Q86,378 80,372 Z',                   // Fuß
  ];
  const BACK = [
    ['latissimus', 'M70,76 Q63,90 62,106 Q66,132 76,156 Q86,163 97,165 L97,130 Q92,112 89,94 Q82,81 70,76 Z'],
    ['trapez', 'M98,50 L92,54 Q84,62 70,70 Q84,76 90,92 Q94,110 98,126 Z'],
    ['trizeps', UPPER_ARM],
    ['hintere_schulter', DELTOID],
    ['unterarme', FOREARM],
    ['unterer_ruecken', 'M97,168 Q86,166 77,160 Q74,178 76,193 Q86,197 97,197 Z'],
    ['gesaess', 'M97,199 Q86,198 76,195 Q66,205 66,222 Q70,240 84,243 Q96,241 98,228 Z'],
    ['beinbeuger', 'M67,242 Q63,266 67,292 Q75,297 84,296 Q93,290 94,266 Q95,252 96,242 Q88,248 67,242 Z'],
    ['waden', 'M71,307 Q62,326 66,346 Q71,366 79,371 Q88,350 88,326 Q86,311 80,305 Z'],
  ];
  const BACK_NEUTRAL = [
    'M41,199 Q35,204 36,214 Q40,222 45,220 Q48,212 46,200 Z',
    'M70,298 Q69,302 71,304 Q80,306 88,303 Q89,300 87,298 Q78,299 70,298 Z',
    'M70,373 Q66,380 70,384 L84,384 Q86,378 80,372 Z',
  ];
  const NAME = Object.fromEntries(MUSCLES.map(m => [m.id, m.name]));

  function figure(parts, neutral, label, withNeck) {
    const half = parts.map(([m, d]) => `<path class="m" data-m="${m}" d="${d}"><title>${NAME[m]}</title></path>`).join('')
      + neutral.map(d => `<path class="n" d="${d}"/>`).join('');
    return `<figure class="body-fig">
      <svg viewBox="30 0 140 392" role="img" aria-label="Muskelgruppen – ${label}">
        <ellipse class="n" cx="100" cy="27" rx="15" ry="19"/>
        ${withNeck ? '<path class="n" d="M93,44 h14 l2,14 Q100,60 91,58 z"/>' : ''}
        <g>${half}</g>
        <g transform="translate(200,0) scale(-1,1)">${half}</g>
      </svg>
      <figcaption>${label}</figcaption>
    </figure>`;
  }

  /* Zeichnet beide Ansichten in `el` und färbt sie nach `st` (Ergebnis von Recovery.state).
     highlight (optional): Set von Muskel-IDs, die hervorgehoben werden. */
  function render(el, st, { highlight, onPick } = {}) {
    el.innerHTML = figure(FRONT, FRONT_NEUTRAL, 'Vorne', true) + figure(BACK, BACK_NEUTRAL, 'Hinten', false);
    paint(el, st, highlight);
    if (onPick) {
      el.onclick = ev => {
        const p = ev.target.closest('[data-m]');
        if (p) onPick(p.dataset.m);
      };
    }
  }
  function paint(el, st, highlight) {
    el.querySelectorAll('[data-m]').forEach(p => {
      const s = st && st[p.dataset.m];
      p.setAttribute('class', 'm s-' + (s ? s.status : 'frei') + (highlight && highlight.has(p.dataset.m) ? ' sel' : ''));
    });
  }
  return { render, paint };
})();
