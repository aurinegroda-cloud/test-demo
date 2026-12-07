'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { io: ioc } = require('socket.io-client');
const { createServer } = require('../server/index');

const FAST = { spin: 50, reveal: 50, publicCountdown: 200, publicBotAfter: 150, lobbyDrop: 100, emptyRoomTtl: 100 };

function setup() {
  return new Promise((resolve) => {
    const srv = createServer({ timing: FAST });
    srv.server.listen(0, () => {
      const url = `http://localhost:${srv.server.address().port}`;
      resolve({ ...srv, url });
    });
  });
}
const client = (url) => ioc(url, { transports: ['websocket'], forceNew: true });
const emit = (s, ev, data) => new Promise((r) => s.emit(ev, data, r));
const once = (s, ev) => new Promise((r) => s.once(ev, r));

test('sala privada: crear, unirse por código y jugar una partida completa', async () => {
  const { server, io, url, manager } = await setup();
  const a = client(url);
  const b = client(url);
  try {
    const ra = await emit(a, 'room:create', { name: 'Ana', avatar: '🦊', playerId: 'p-ana' });
    assert.ok(ra.ok);
    assert.match(ra.code, /^[A-Z0-9]{5}$/);

    const bad = await emit(b, 'room:join', { code: 'ZZZZZ', name: 'Beto', playerId: 'p-beto' });
    assert.strictEqual(bad.ok, false);

    const rb = await emit(b, 'room:join', { code: ra.code.toLowerCase(), name: 'Beto', avatar: '🐼', playerId: 'p-beto' });
    assert.ok(rb.ok);

    // Solo el anfitrión cambia ajustes
    const notHost = await emit(b, 'room:settings', { rondas: 5 });
    assert.strictEqual(notHost.ok, false);
    await emit(a, 'room:settings', { rondas: 5, tiempo: 10, categorias: ['anatomia', 'historia'] });
    const room = manager.get(ra.code);
    assert.strictEqual(room.settings.rondas, 5);
    assert.deepStrictEqual(room.settings.categorias, ['anatomia', 'historia']);

    // Ambos responden: A siempre la opción 0, B la 1
    const reveals = [];
    for (const [s, idx] of [[a, 0], [b, 1]]) {
      s.on('game:question', (q) => {
        assert.strictEqual(q.correcta, undefined, 'la respuesta no debe viajar al cliente');
        assert.ok(['anatomia', 'historia'].includes(q.cat));
        setTimeout(() => s.emit('game:answer', { indice: idx }), 10);
      });
    }
    a.on('game:reveal', (r) => reveals.push(r));
    const over = once(a, 'game:over');
    const started = await emit(a, 'game:start', {});
    assert.ok(started.ok);
    const { ranking } = await over;

    assert.strictEqual(reveals.length, 5);
    assert.strictEqual(ranking.length, 2);
    // Puntuación coherente con los aciertos
    for (const p of ranking) {
      const pid = p.id;
      const total = reveals.reduce((n, r) => n + r.resultados.find((x) => x.playerId === pid).puntos, 0);
      assert.strictEqual(p.score, total);
    }
    // Volver al lobby resetea puntos
    await emit(a, 'game:lobby', {});
    assert.strictEqual(room.phase, 'lobby');
    assert.ok([...room.players.values()].every((p) => p.score === 0));
  } finally {
    a.close();
    b.close();
    io.close();
    server.close();
  }
});

test('partida rápida: empareja jugadores en la misma sala pública y arranca sola', async () => {
  const { server, io, url } = await setup();
  const a = client(url);
  const b = client(url);
  try {
    const ra = await emit(a, 'room:quick', { name: 'Uno', playerId: 'q1' });
    const rb = await emit(b, 'room:quick', { name: 'Dos', playerId: 'q2' });
    assert.ok(ra.ok && rb.ok);
    assert.strictEqual(ra.code, rb.code);
    const spin = await once(a, 'game:spin');
    assert.strictEqual(spin.round, 1);
  } finally {
    a.close();
    b.close();
    io.close();
    server.close();
  }
});

test('partida rápida en solitario: entra un bot y la partida empieza', async () => {
  const { server, io, url, manager } = await setup();
  const a = client(url);
  try {
    const ra = await emit(a, 'room:quick', { name: 'Sola', playerId: 's1' });
    await once(a, 'game:spin');
    const room = manager.get(ra.code);
    assert.ok([...room.players.values()].some((p) => p.isBot));
  } finally {
    a.close();
    io.close();
    server.close();
  }
});

test('reconexión: el jugador conserva su lugar y puntos', async () => {
  const { server, io, url, manager } = await setup();
  const a = client(url);
  try {
    const ra = await emit(a, 'room:create', { name: 'Ana', playerId: 'r1' });
    const room = manager.get(ra.code);
    room.players.get('r1').score = 1234;
    a.disconnect();
    await new Promise((r) => setTimeout(r, 20));
    a.connect();
    const again = await emit(a, 'room:join', { code: ra.code, name: 'Ana', playerId: 'r1' });
    assert.ok(again.ok);
    assert.strictEqual(room.players.size, 1);
    assert.strictEqual(room.players.get('r1').score, 1234);
    assert.strictEqual(room.hostId, 'r1');
  } finally {
    a.close();
    io.close();
    server.close();
  }
});
