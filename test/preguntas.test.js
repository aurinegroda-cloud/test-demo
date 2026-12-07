'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { BANK, CATEGORY_IDS, getQuestion, generateMath, wheelSegments } = require('../server/questions');

test('todas las categorías tienen preguntas válidas', () => {
  for (const cat of CATEGORY_IDS) {
    assert.ok(BANK[cat].length >= 25, `${cat} tiene pocas preguntas`);
    for (const q of BANK[cat]) {
      assert.ok(q.texto.length > 5, `${q.id} sin texto`);
      assert.strictEqual(q.incorrectas.length, 3, `${q.id} debe tener 3 incorrectas`);
      const all = [q.correcta, ...q.incorrectas].map((s) => s.trim().toLowerCase());
      assert.strictEqual(new Set(all).size, 4, `${q.id} tiene opciones repetidas: ${all}`);
    }
  }
});

test('no hay preguntas duplicadas', () => {
  const seen = new Map();
  for (const cat of CATEGORY_IDS) {
    for (const q of BANK[cat]) {
      const key = q.texto + '|' + q.correcta;
      assert.ok(!seen.has(key), `Duplicada: ${q.id} y ${seen.get(key)}`);
      seen.set(key, q.id);
    }
  }
});

test('anatomía es la categoría más grande', () => {
  const max = Math.max(...CATEGORY_IDS.map((c) => BANK[c].length));
  assert.strictEqual(BANK.anatomia.length, max);
});

test('getQuestion mezcla opciones y marca bien la correcta', () => {
  for (const cat of CATEGORY_IDS) {
    for (let i = 0; i < 30; i++) {
      const q = getQuestion(cat, new Set());
      assert.strictEqual(q.opciones.length, 4);
      assert.ok(q.correcta >= 0 && q.correcta < 4);
      if (!q.id.startsWith('mat-gen')) {
        const base = BANK[cat].find((b) => b.id === q.id);
        assert.strictEqual(q.opciones[q.correcta], base.correcta);
      }
    }
  }
});

test('getQuestion no repite hasta agotar la categoría', () => {
  const used = new Set();
  const ids = new Set();
  for (let i = 0; i < BANK.historia.length; i++) ids.add(getQuestion('historia', used).id);
  assert.strictEqual(ids.size, BANK.historia.length);
});

test('las matemáticas generadas tienen 4 opciones distintas', () => {
  for (let i = 0; i < 2000; i++) {
    const q = generateMath();
    const all = [q.correcta, ...q.incorrectas];
    assert.strictEqual(all.length, 4, q.texto);
    assert.strictEqual(new Set(all).size, 4, `${q.texto} -> ${all}`);
  }
});

test('la ruleta da doble porción a anatomía', () => {
  const segs = wheelSegments(CATEGORY_IDS);
  assert.strictEqual(segs.length, CATEGORY_IDS.length + 1);
  assert.strictEqual(segs.filter((s) => s === 'anatomia').length, 2);
  assert.deepStrictEqual(wheelSegments(['arte']), ['arte']);
});
