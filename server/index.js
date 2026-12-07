'use strict';
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const { CATEGORIES, getQuestion, totalQuestions } = require('./questions');
const { RoomManager } = require('./rooms');

const PORT = Number(process.env.PORT) || 3000;

function createServer({ timing } = {}) {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: '*' } });
  const manager = new RoomManager(io, timing);

  app.disable('x-powered-by');
  app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: '1h' }));

  app.get('/api/categorias', (req, res) => {
    res.json({ categorias: CATEGORIES, total: totalQuestions() });
  });

  // Pregunta suelta para el modo práctica (incluye la respuesta: no hay rivales).
  app.get('/api/pregunta', (req, res) => {
    const cat = String(req.query.cat || '');
    const vistas = new Set(String(req.query.vistas || '').split(',').filter(Boolean).slice(-300));
    res.json(getQuestion(cat, vistas));
  });

  // QR en SVG para el enlace de invitación.
  app.get('/api/qr', async (req, res) => {
    const data = String(req.query.data || '').slice(0, 300);
    if (!data) return res.status(400).send('Falta data');
    try {
      const svg = await QRCode.toString(data, { type: 'svg', margin: 1, color: { dark: '#1a1340', light: '#ffffff' } });
      res.type('image/svg+xml').set('Cache-Control', 'public, max-age=86400').send(svg);
    } catch (e) {
      res.status(500).send('Error generando QR');
    }
  });

  app.get('/api/estado', (req, res) => res.json({ ok: true, ...manager.stats() }));

  io.on('connection', (socket) => {
    let current = null; // { room, playerId }

    const leaveCurrent = () => {
      if (!current) return;
      current.room.removePlayer(current.playerId);
      current = null;
    };

    const enter = (room, info, cb) => {
      const playerId = String(info.playerId || '').slice(0, 64) || socket.id;
      const err = room.canJoin(playerId);
      if (err) return cb && cb({ ok: false, error: err });
      if (current && current.room !== room) leaveCurrent();
      room.addOrReattach(socket, { ...info, playerId });
      current = { room, playerId };
      cb && cb({ ok: true, code: room.code });
    };

    socket.on('room:create', (info = {}, cb) => {
      const room = manager.create({ isPublic: false });
      enter(room, info, cb);
    });

    socket.on('room:join', (info = {}, cb) => {
      const room = manager.get(info.code);
      if (!room) return cb && cb({ ok: false, error: 'No existe ninguna sala con ese código.' });
      enter(room, info, cb);
    });

    socket.on('room:quick', (info = {}, cb) => {
      const room = manager.findPublicLobby() || manager.create({ isPublic: true });
      enter(room, info, cb);
    });

    socket.on('room:leave', () => leaveCurrent());

    const asHost = (fn) => (data, cb) => {
      if (!current || current.room.hostId !== current.playerId) return cb && cb({ ok: false, error: 'Solo el anfitrión puede hacer eso.' });
      const r = fn(current.room, data || {});
      cb && cb({ ok: r !== false });
    };

    socket.on('room:settings', asHost((room, s) => room.updateSettings(s)));
    socket.on('room:addBot', asHost((room) => room.phase === 'lobby' && room.addBot()));
    socket.on('room:kick', asHost((room, d) => {
      if (d.playerId === current.playerId) return false;
      const target = room.players.get(d.playerId);
      if (!target) return false;
      if (target.socketId) io.to(target.socketId).emit('room:kicked');
      room.removePlayer(d.playerId);
      return true;
    }));
    socket.on('game:start', asHost((room) => room.start()));
    socket.on('game:lobby', asHost((room) => room.backToLobby()));

    socket.on('game:answer', (d = {}, cb) => {
      if (!current) return;
      const ok = current.room.answer(current.playerId, d.indice);
      cb && cb({ ok });
    });

    socket.on('disconnect', () => {
      if (current) current.room.handleDisconnect(current.playerId);
      current = null;
    });
  });

  return { app, server, io, manager };
}

if (require.main === module) {
  const { server } = createServer();
  server.listen(PORT, () => {
    console.log(`🧠 Sabiondo listo en http://localhost:${PORT}  (${totalQuestions()} preguntas en el banco)`);
  });
}

module.exports = { createServer };
