'use strict';
const { CATEGORY_IDS, getQuestion, wheelSegments } = require('./questions');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS_PRIVATE = 12;
const MAX_PLAYERS_PUBLIC = 8;
// Tiempos (ms). Se pueden ajustar al crear el RoomManager (útil en tests).
const DEFAULT_TIMING = {
  spin: 4200,
  reveal: 6000,
  publicCountdown: 10000,
  publicBotAfter: 12000,
  lobbyDrop: 20000,
  emptyRoomTtl: 60000,
};

const AVATARS = ['🦊', '🐼', '🐸', '🦁', '🐙', '🦉', '🐯', '🐨', '🐵', '🦄', '🐧', '🐢', '🦖', '🐝', '🐳', '🦩'];
const BOT_NAMES = ['Robo-Darwin', 'Cyber-Frida', 'Bit-Cervantes', 'Mecha-Curie', 'Neuro-Bolívar', 'Chip-Hipócrates'];

const DEFAULT_SETTINGS = () => ({ rondas: 10, tiempo: 20, categorias: [...CATEGORY_IDS] });

function cleanName(name) {
  const n = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return n || 'Jugador';
}
function cleanAvatar(a) {
  return AVATARS.includes(a) ? a : AVATARS[Math.floor(Math.random() * AVATARS.length)];
}

class Room {
  constructor(manager, code, { isPublic = false } = {}) {
    this.manager = manager;
    this.io = manager.io;
    this.code = code;
    this.channel = `sala:${code}`;
    this.isPublic = isPublic;
    this.players = new Map();
    this.hostId = null;
    this.settings = DEFAULT_SETTINGS();
    this.phase = 'lobby';
    this.round = 0;
    this.used = new Set();
    this.current = null; // { pregunta, inicio, fin, respuestas: Map }
    this.spin = null;
    this.timer = null;
    this.startsAt = null;
    this.startTimer = null;
    this.botTimer = null;
    this.emptyTimer = null;
    this.botTimers = [];
    this.lastResults = null;
    this.createdAt = Date.now();
  }

  get maxPlayers() {
    return this.isPublic ? MAX_PLAYERS_PUBLIC : MAX_PLAYERS_PRIVATE;
  }

  connectedHumans() {
    return [...this.players.values()].filter((p) => !p.isBot && p.connected);
  }

  // ---------- Estado público ----------
  publicState() {
    return {
      code: this.code,
      isPublic: this.isPublic,
      hostId: this.hostId,
      phase: this.phase,
      settings: this.settings,
      segments: wheelSegments(this.settings.categorias),
      round: this.round,
      startsAt: this.startsAt,
      maxPlayers: this.maxPlayers,
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        score: p.score,
        streak: p.streak,
        correctas: p.correctas,
        connected: p.connected,
        isBot: p.isBot,
        answered: !!(this.current && this.current.respuestas.has(p.id)),
      })),
    };
  }

  broadcastState() {
    this.io.to(this.channel).emit('room:state', this.publicState());
  }

  ranking() {
    return [...this.players.values()]
      .map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, score: p.score, correctas: p.correctas, isBot: p.isBot }))
      .sort((a, b) => b.score - a.score);
  }

  // ---------- Jugadores ----------
  canJoin(playerId) {
    if (this.players.has(playerId)) return null;
    if (this.players.size >= this.maxPlayers) return 'La sala está llena.';
    return null;
  }

  addOrReattach(socket, { playerId, name, avatar }) {
    clearTimeout(this.emptyTimer);
    this.emptyTimer = null;
    let p = this.players.get(playerId);
    if (p) {
      p.socketId = socket.id;
      p.connected = true;
      clearTimeout(p.dropTimer);
      if (name) p.name = cleanName(name);
      if (avatar) p.avatar = cleanAvatar(avatar);
    } else {
      p = {
        id: playerId,
        name: this.uniqueName(cleanName(name)),
        avatar: cleanAvatar(avatar),
        score: 0,
        streak: 0,
        correctas: 0,
        connected: true,
        isBot: false,
        socketId: socket.id,
      };
      this.players.set(playerId, p);
    }
    if (!this.hostId || !this.players.get(this.hostId)?.connected) this.hostId = playerId;
    socket.join(this.channel);
    this.broadcastState();
    this.sendCurrentPhase(socket, p);
    this.checkPublicAutostart();
    return p;
  }

  uniqueName(name) {
    const names = new Set([...this.players.values()].map((p) => p.name.toLowerCase()));
    if (!names.has(name.toLowerCase())) return name;
    for (let i = 2; i < 100; i++) {
      const n = `${name.slice(0, 13)} ${i}`;
      if (!names.has(n.toLowerCase())) return n;
    }
    return name;
  }

  // Para quien entra o se reconecta en mitad de una partida.
  sendCurrentPhase(socket, p) {
    if (this.phase === 'spin' && this.spin) {
      socket.emit('game:spin', { ...this.spin, restante: Math.max(0, this.spin.fin - Date.now()) });
    } else if (this.phase === 'question' && this.current) {
      socket.emit('game:question', this.questionPayload());
      const mine = this.current.respuestas.get(p.id);
      if (mine) socket.emit('game:myAnswer', { indice: mine.indice });
    } else if (this.phase === 'reveal' && this.lastResults) {
      socket.emit('game:reveal', this.lastResults);
    } else if (this.phase === 'over') {
      socket.emit('game:over', { ranking: this.ranking() });
    }
  }

  handleDisconnect(playerId) {
    const p = this.players.get(playerId);
    if (!p) return;
    p.connected = false;
    if (this.phase === 'lobby') {
      // En el lobby, si no vuelve pronto, se le quita de la sala.
      p.dropTimer = setTimeout(() => this.removePlayer(playerId), this.manager.timing.lobbyDrop);
    }
    this.afterPlayerChange();
  }

  removePlayer(playerId) {
    const p = this.players.get(playerId);
    if (!p) return;
    clearTimeout(p.dropTimer);
    this.players.delete(playerId);
    if (p.socketId) {
      const s = this.io.sockets.sockets.get(p.socketId);
      if (s) s.leave(this.channel);
    }
    this.afterPlayerChange();
  }

  afterPlayerChange() {
    if (this.hostId && !this.players.get(this.hostId)?.connected) {
      const next = this.connectedHumans()[0];
      this.hostId = next ? next.id : null;
    }
    if (this.connectedHumans().length === 0) {
      clearTimeout(this.emptyTimer);
      this.emptyTimer = setTimeout(() => this.manager.destroy(this.code), this.manager.timing.emptyRoomTtl);
    }
    this.checkPublicAutostart();
    if (this.phase === 'question') this.maybeEarlyReveal();
    this.broadcastState();
  }

  addBot() {
    if (this.players.size >= this.maxPlayers) return false;
    const used = new Set([...this.players.values()].map((p) => p.name));
    const name = BOT_NAMES.find((n) => !used.has(n)) || `Bot ${this.players.size + 1}`;
    const id = `bot-${Math.random().toString(36).slice(2, 9)}`;
    this.players.set(id, {
      id,
      name,
      avatar: '🤖',
      score: 0,
      streak: 0,
      correctas: 0,
      connected: true,
      isBot: true,
      precision: 0.45 + Math.random() * 0.3,
    });
    this.broadcastState();
    this.checkPublicAutostart();
    return true;
  }

  // ---------- Ajustes (anfitrión) ----------
  updateSettings(s) {
    if (this.phase !== 'lobby' || this.isPublic) return;
    const rondas = [5, 10, 15, 20].includes(Number(s.rondas)) ? Number(s.rondas) : this.settings.rondas;
    const tiempo = [10, 15, 20, 30].includes(Number(s.tiempo)) ? Number(s.tiempo) : this.settings.tiempo;
    let categorias = Array.isArray(s.categorias) ? s.categorias.filter((c) => CATEGORY_IDS.includes(c)) : this.settings.categorias;
    if (categorias.length === 0) categorias = this.settings.categorias;
    this.settings = { rondas, tiempo, categorias: [...new Set(categorias)] };
    this.broadcastState();
  }

  // ---------- Partida rápida pública ----------
  checkPublicAutostart() {
    if (!this.isPublic || this.phase !== 'lobby') return;
    const count = this.players.size;
    const humans = this.connectedHumans().length;
    if (humans === 0) {
      this.cancelCountdown();
      return;
    }
    if (count >= 2) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
      if (!this.startTimer) {
        this.startsAt = Date.now() + this.manager.timing.publicCountdown;
        this.startTimer = setTimeout(() => {
          this.startTimer = null;
          this.start();
        }, this.manager.timing.publicCountdown);
        this.broadcastState();
      }
    } else {
      this.cancelCountdown();
      if (!this.botTimer) {
        // Si nadie más aparece, se suma un bot para que siempre se pueda jugar.
        this.botTimer = setTimeout(() => {
          this.botTimer = null;
          if (this.phase === 'lobby' && this.players.size < 2) this.addBot();
        }, this.manager.timing.publicBotAfter);
      }
    }
  }

  cancelCountdown() {
    if (this.startTimer) {
      clearTimeout(this.startTimer);
      this.startTimer = null;
      this.startsAt = null;
      this.broadcastState();
    }
  }

  // ---------- Flujo de juego ----------
  start() {
    if (this.phase !== 'lobby' && this.phase !== 'over') return false;
    if (this.players.size < 1) return false;
    this.cancelCountdown();
    clearTimeout(this.botTimer);
    this.botTimer = null;
    this.startsAt = null;
    for (const p of this.players.values()) {
      p.score = 0;
      p.streak = 0;
      p.correctas = 0;
    }
    this.round = 0;
    this.used = new Set();
    this.lastResults = null;
    this.nextRound();
    return true;
  }

  nextRound() {
    clearTimeout(this.timer);
    this.round += 1;
    if (this.round > this.settings.rondas) return this.finish();
    const segments = wheelSegments(this.settings.categorias);
    const segIndex = Math.floor(Math.random() * segments.length);
    const cat = segments[segIndex];
    const pregunta = getQuestion(cat, this.used);
    this.phase = 'spin';
    this.current = { pregunta, respuestas: new Map(), inicio: 0, fin: 0 };
    this.spin = {
      round: this.round,
      total: this.settings.rondas,
      segments,
      segIndex,
      cat,
      doble: this.round === this.settings.rondas,
      fin: Date.now() + this.manager.timing.spin,
    };
    this.broadcastState();
    this.io.to(this.channel).emit('game:spin', { ...this.spin, restante: this.manager.timing.spin });
    this.timer = setTimeout(() => this.askQuestion(), this.manager.timing.spin);
  }

  questionPayload() {
    const q = this.current.pregunta;
    return {
      round: this.round,
      total: this.settings.rondas,
      cat: q.cat,
      texto: q.texto,
      opciones: q.opciones,
      duracion: this.settings.tiempo * 1000,
      restante: Math.max(0, this.current.fin - Date.now()),
      doble: this.round === this.settings.rondas,
    };
  }

  askQuestion() {
    this.phase = 'question';
    const dur = this.settings.tiempo * 1000;
    this.current.inicio = Date.now();
    this.current.fin = this.current.inicio + dur;
    this.broadcastState();
    this.io.to(this.channel).emit('game:question', this.questionPayload());
    this.scheduleBots(dur);
    this.timer = setTimeout(() => this.reveal(), dur + 300);
  }

  scheduleBots(dur) {
    this.botTimers.forEach(clearTimeout);
    this.botTimers = [];
    for (const p of this.players.values()) {
      if (!p.isBot) continue;
      const delay = dur * (0.2 + Math.random() * 0.6);
      this.botTimers.push(
        setTimeout(() => {
          if (this.phase !== 'question') return;
          const q = this.current.pregunta;
          const ok = Math.random() < p.precision;
          const wrong = [0, 1, 2, 3].filter((i) => i !== q.correcta);
          this.answer(p.id, ok ? q.correcta : wrong[Math.floor(Math.random() * wrong.length)]);
        }, delay)
      );
    }
  }

  answer(playerId, indice) {
    if (this.phase !== 'question' || !this.current) return false;
    const p = this.players.get(playerId);
    if (!p) return false;
    if (this.current.respuestas.has(playerId)) return false;
    const i = Number(indice);
    if (!Number.isInteger(i) || i < 0 || i > 3) return false;
    const now = Date.now();
    if (now > this.current.fin + 500) return false;
    this.current.respuestas.set(playerId, { indice: i, t: now });
    this.io.to(this.channel).emit('game:answered', {
      playerId,
      count: this.current.respuestas.size,
      total: [...this.players.values()].filter((x) => x.connected).length,
    });
    this.maybeEarlyReveal();
    return true;
  }

  maybeEarlyReveal() {
    if (this.phase !== 'question') return;
    const active = [...this.players.values()].filter((p) => p.connected);
    if (active.length > 0 && active.every((p) => this.current.respuestas.has(p.id))) {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.reveal(), 700);
    }
  }

  reveal() {
    if (this.phase !== 'question') return;
    clearTimeout(this.timer);
    this.botTimers.forEach(clearTimeout);
    this.phase = 'reveal';
    const q = this.current.pregunta;
    const dur = this.settings.tiempo * 1000;
    const doble = this.round === this.settings.rondas;
    const resultados = [];
    for (const p of this.players.values()) {
      const r = this.current.respuestas.get(p.id);
      let puntos = 0;
      let acierto = false;
      if (r && r.indice === q.correcta) {
        acierto = true;
        const restante = Math.max(0, this.current.fin - r.t);
        p.streak += 1;
        p.correctas += 1;
        puntos = Math.round(500 + 500 * (restante / dur));
        puntos += Math.min(250, (p.streak - 1) * 50); // bonus por racha
        if (doble) puntos *= 2;
        p.score += puntos;
      } else {
        p.streak = 0;
      }
      resultados.push({ playerId: p.id, indice: r ? r.indice : null, acierto, puntos, racha: p.streak });
    }
    this.lastResults = {
      round: this.round,
      total: this.settings.rondas,
      correcta: q.correcta,
      cat: q.cat,
      resultados,
      ranking: this.ranking(),
      ultima: this.round >= this.settings.rondas,
    };
    this.broadcastState();
    this.io.to(this.channel).emit('game:reveal', this.lastResults);
    this.timer = setTimeout(() => this.nextRound(), this.manager.timing.reveal);
  }

  finish() {
    clearTimeout(this.timer);
    this.phase = 'over';
    this.current = null;
    this.spin = null;
    this.broadcastState();
    this.io.to(this.channel).emit('game:over', { ranking: this.ranking() });
    if (this.isPublic) {
      // Las salas públicas se cierran para nuevos jugadores y se destruyen al rato.
      clearTimeout(this.emptyTimer);
      this.emptyTimer = setTimeout(() => this.manager.destroy(this.code), 5 * 60000);
    }
  }

  backToLobby() {
    if (this.phase !== 'over') return;
    clearTimeout(this.emptyTimer);
    this.phase = 'lobby';
    this.round = 0;
    for (const p of this.players.values()) {
      p.score = 0;
      p.streak = 0;
      p.correctas = 0;
    }
    this.broadcastState();
    this.checkPublicAutostart();
  }

  destroy() {
    clearTimeout(this.timer);
    clearTimeout(this.startTimer);
    clearTimeout(this.botTimer);
    clearTimeout(this.emptyTimer);
    this.botTimers.forEach(clearTimeout);
    for (const p of this.players.values()) clearTimeout(p.dropTimer);
  }
}

class RoomManager {
  constructor(io, timing = {}) {
    this.io = io;
    this.timing = { ...DEFAULT_TIMING, ...timing };
    this.rooms = new Map();
  }

  newCode() {
    for (;;) {
      let c = '';
      for (let i = 0; i < 5; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      if (!this.rooms.has(c)) return c;
    }
  }

  create(opts) {
    const code = this.newCode();
    const room = new Room(this, code, opts);
    this.rooms.set(code, room);
    return room;
  }

  get(code) {
    return this.rooms.get(String(code || '').toUpperCase().trim());
  }

  findPublicLobby() {
    for (const r of this.rooms.values()) {
      if (r.isPublic && r.phase === 'lobby' && r.players.size < r.maxPlayers && r.connectedHumans().length > 0) return r;
    }
    return null;
  }

  destroy(code) {
    const r = this.rooms.get(code);
    if (!r) return;
    if (r.connectedHumans().length > 0 && r.phase !== 'over') return;
    r.destroy();
    this.rooms.delete(code);
  }

  stats() {
    let jugadores = 0;
    for (const r of this.rooms.values()) jugadores += r.connectedHumans().length;
    return { salas: this.rooms.size, jugadores };
  }
}

module.exports = { Room, RoomManager, AVATARS, cleanName };
