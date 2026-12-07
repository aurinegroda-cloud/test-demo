'use strict';
const fs = require('fs');
const path = require('path');

// Categorías del juego. `peso` controla cuántas porciones ocupa en la ruleta
// (anatomía aparece el doble de veces).
const CATEGORIES = [
  { id: 'cultura', nombre: 'Cultura general', emoji: '🧠', color: '#7c5cff', peso: 1 },
  { id: 'historia', nombre: 'Historia', emoji: '🏛️', color: '#e0a526', peso: 1 },
  { id: 'anatomia', nombre: 'Anatomía', emoji: '🫀', color: '#ff4d6d', peso: 2 },
  { id: 'matematicas', nombre: 'Matemáticas', emoji: '➗', color: '#2ec4b6', peso: 1 },
  { id: 'lengua', nombre: 'Lengua', emoji: '📖', color: '#ff8c42', peso: 1 },
  { id: 'arte', nombre: 'Arte', emoji: '🎨', color: '#d65db1', peso: 1 },
  { id: 'deportes', nombre: 'Deportes', emoji: '⚽', color: '#3fa34d', peso: 1 },
  { id: 'economia', nombre: 'Economía', emoji: '💰', color: '#c9a227', peso: 1 },
  { id: 'biologia', nombre: 'Biología', emoji: '🧬', color: '#4caf50', peso: 1 },
  { id: 'geografia', nombre: 'Geografía', emoji: '🌍', color: '#1e88e5', peso: 1 },
  { id: 'tv', nombre: 'TV', emoji: '📺', color: '#8e44ad', peso: 1 },
  { id: 'cine', nombre: 'Cine', emoji: '🎬', color: '#e63946', peso: 1 },
  { id: 'curiosidades', nombre: 'Curiosidades', emoji: '💡', color: '#f4c430', peso: 1 },
];
const CATEGORY_IDS = CATEGORIES.map((c) => c.id);

// Carga del banco: cada archivo es una lista de [pregunta, correcta, mal1, mal2, mal3].
const BANK = {};
const DATA_DIR = path.join(__dirname, '..', 'data', 'preguntas');
for (const cat of CATEGORY_IDS) {
  const file = path.join(DATA_DIR, `${cat}.json`);
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  BANK[cat] = rows.map((r, i) => ({ id: `${cat}-${i}`, cat, texto: r[0], correcta: r[1], incorrectas: r.slice(2) }));
}

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const fmt = (n) => n.toLocaleString('es-ES');

// Genera 3 distractores numéricos plausibles y distintos de la respuesta.
function numericDistractors(answer, spread) {
  const out = new Set();
  const offsets = shuffle([-3, -2, -1, 1, 2, 3, 10, -10, 5, -5]);
  let k = 0;
  while (out.size < 3 && k < 40) {
    const off = offsets[k % offsets.length] * Math.max(1, Math.round(spread * (1 + Math.floor(k / offsets.length))));
    const v = answer + off;
    if (v !== answer && v >= 0) out.add(v);
    k++;
  }
  let extra = answer + 7;
  while (out.size < 3) out.add(extra++);
  return [...out];
}

// Preguntas de matemáticas generadas al vuelo (cálculo mental).
const MATH_GENERATORS = [
  () => {
    const a = rand(12, 99), b = rand(12, 99);
    return { texto: `¿Cuánto es ${a} + ${b}?`, r: a + b, s: 1 };
  },
  () => {
    const a = rand(50, 199), b = rand(11, a - 1);
    return { texto: `¿Cuánto es ${a} − ${b}?`, r: a - b, s: 1 };
  },
  () => {
    const a = rand(3, 12), b = rand(6, 15);
    return { texto: `¿Cuánto es ${a} × ${b}?`, r: a * b, s: a };
  },
  () => {
    const b = rand(3, 12), r = rand(4, 15);
    return { texto: `¿Cuánto es ${b * r} ÷ ${b}?`, r, s: 1 };
  },
  () => {
    const n = rand(4, 20);
    return { texto: `¿Cuánto es ${n}² (al cuadrado)?`, r: n * n, s: n > 10 ? 2 : 1 };
  },
  () => {
    const n = rand(4, 25);
    return { texto: `¿Cuál es la raíz cuadrada de ${n * n}?`, r: n, s: 1 };
  },
  () => {
    const e = rand(3, 10);
    return { texto: `¿Cuánto es 2 elevado a ${e}?`, r: 2 ** e, s: 2 ** (e - 3) };
  },
  () => {
    const pct = pick([10, 20, 25, 50, 75, 5, 15]);
    const base = pick([40, 60, 80, 120, 200, 240, 300, 400, 500, 800]);
    const r = (base * pct) / 100;
    if (!Number.isInteger(r)) return null;
    return { texto: `¿Cuánto es el ${pct} % de ${base}?`, r, s: Math.max(1, Math.round(r / 10)) };
  },
  () => {
    const x = rand(2, 12), a = rand(2, 9), b = rand(1, 20);
    return { texto: `Si ${a}x + ${b} = ${a * x + b}, ¿cuánto vale x?`, r: x, s: 1 };
  },
  () => {
    const a = rand(2, 9), b = rand(2, 9), c = rand(2, 9);
    return { texto: `¿Cuánto es ${a} + ${b} × ${c}?`, r: a + b * c, s: 1, extra: [(a + b) * c] };
  },
  () => {
    const start = rand(1, 20), step = rand(3, 9);
    const seq = [0, 1, 2, 3].map((i) => start + i * step);
    return { texto: `¿Qué número sigue? ${seq.join(', ')}, …`, r: start + 4 * step, s: 1 };
  },
  () => {
    const start = rand(1, 4), ratio = pick([2, 3]);
    const seq = [0, 1, 2, 3].map((i) => start * ratio ** i);
    return { texto: `¿Qué número sigue? ${seq.join(', ')}, …`, r: start * ratio ** 4, s: ratio * start, extra: [seq[3] + (seq[3] - seq[2])] };
  },
  () => {
    const l = rand(3, 15), w = rand(3, 15);
    return { texto: `¿Cuál es el área de un rectángulo de ${l} × ${w} cm (en cm²)?`, r: l * w, s: 2, extra: [2 * (l + w)] };
  },
];

function generateMath() {
  let q = null;
  while (!q) q = pick(MATH_GENERATORS)();
  const wrong = new Set((q.extra || []).filter((v) => v !== q.r && v >= 0));
  for (const d of numericDistractors(q.r, q.s)) {
    if (wrong.size >= 3) break;
    wrong.add(d);
  }
  return {
    id: `mat-gen-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    cat: 'matematicas',
    texto: q.texto,
    correcta: fmt(q.r),
    incorrectas: [...wrong].slice(0, 3).map(fmt),
  };
}

/**
 * Devuelve una pregunta lista para mostrar: opciones mezcladas e índice correcto.
 * `used` es un Set de ids ya usados (para no repetir en la misma partida).
 */
function getQuestion(cat, used = new Set()) {
  if (!BANK[cat]) cat = pick(CATEGORY_IDS);
  let base;
  if (cat === 'matematicas' && Math.random() < 0.5) {
    base = generateMath();
  } else {
    let pool = BANK[cat].filter((q) => !used.has(q.id));
    if (pool.length === 0) {
      // Se agotó la categoría: se reinicia sólo esa categoría.
      for (const q of BANK[cat]) used.delete(q.id);
      pool = BANK[cat];
    }
    base = pick(pool);
  }
  used.add(base.id);
  const opciones = shuffle([base.correcta, ...base.incorrectas]);
  return {
    id: base.id,
    cat: base.cat,
    texto: base.texto,
    opciones,
    correcta: opciones.indexOf(base.correcta),
  };
}

/** Porciones de la ruleta para un conjunto de categorías habilitadas. */
function wheelSegments(enabled) {
  const segs = [];
  const cats = CATEGORIES.filter((c) => enabled.includes(c.id));
  // Repartimos las porciones extra (peso > 1) separadas entre sí.
  for (const c of cats) segs.push(c.id);
  for (const c of cats) {
    for (let i = 1; i < c.peso; i++) {
      const pos = Math.floor(segs.length / 2) + segs.indexOf(c.id);
      segs.splice(pos % (segs.length + 1), 0, c.id);
    }
  }
  return segs;
}

function totalQuestions() {
  return CATEGORY_IDS.reduce((n, c) => n + BANK[c].length, 0);
}

module.exports = {
  CATEGORIES,
  CATEGORY_IDS,
  BANK,
  getQuestion,
  generateMath,
  wheelSegments,
  totalQuestions,
  shuffle,
};
