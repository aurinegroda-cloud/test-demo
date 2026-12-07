(() => {
  'use strict';

  // ================= Utilidades =================
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n).toLocaleString('es-ES');
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* modo privado */ } },
  };

  const AVATARS = ['🦊', '🐼', '🐸', '🦁', '🐙', '🦉', '🐯', '🐨', '🐵', '🦄', '🐧', '🐢', '🦖', '🐝', '🐳', '🦩'];
  const LETTERS = ['A', 'B', 'C', 'D'];
  const LETTER_COLORS = ['#ff4d8d', '#3b82f6', '#f59e0b', '#22c55e'];
  const RONDAS = [5, 10, 15, 20];
  const TIEMPOS = [10, 15, 20, 30];

  let CATS = [];
  const CAT = {};

  // ================= Perfil =================
  let profile = store.get('sab.perfil', null);
  if (!profile || !profile.playerId) {
    profile = { name: '', avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)], playerId: uid() };
  }
  let soundOn = store.get('sab.sonido', true);
  let afterProfile = null;

  function renderProfileChip() {
    $('#home-avatar').textContent = profile.avatar;
    $('#home-name').textContent = profile.name || 'Elige tu nombre';
    $('#btn-sound').textContent = soundOn ? '🔊' : '🔇';
  }

  function openProfile(then) {
    afterProfile = then || null;
    $('#in-name').value = profile.name;
    const grid = $('#avatar-grid');
    grid.innerHTML = '';
    for (const a of AVATARS) {
      const b = document.createElement('button');
      b.textContent = a;
      b.className = a === profile.avatar ? 'sel' : '';
      b.onclick = () => {
        profile.avatar = a;
        $$('#avatar-grid button').forEach((x) => x.classList.toggle('sel', x === b));
        sfx.click();
      };
      grid.appendChild(b);
    }
    show('profile');
    setTimeout(() => !profile.name && $('#in-name').focus(), 250);
  }

  function ensureProfile(then) {
    if (profile.name) return then();
    openProfile(then);
  }

  $('#btn-profile-ok').onclick = () => {
    const n = $('#in-name').value.replace(/\s+/g, ' ').trim().slice(0, 16);
    if (!n) return toast('Escribe tu nombre 🙂');
    profile.name = n;
    store.set('sab.perfil', profile);
    renderProfileChip();
    const next = afterProfile;
    afterProfile = null;
    if (next) next();
    else show('home');
  };
  $('#in-name').addEventListener('keydown', (e) => e.key === 'Enter' && $('#btn-profile-ok').click());
  $('#btn-profile').onclick = () => openProfile();
  $('#btn-sound').onclick = () => {
    soundOn = !soundOn;
    store.set('sab.sonido', soundOn);
    renderProfileChip();
    sfx.click();
  };

  // ================= Pantallas / toast =================
  let screen = 'home';
  function show(id) {
    screen = id;
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 's-' + id));
    window.scrollTo(0, 0);
    if (id !== 'question') hideSheet();
    if (id !== 'scan') stopScan();
  }
  $$('[data-go]').forEach((b) => (b.onclick = () => show(b.dataset.go)));

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // ================= Sonido y vibración =================
  let actx;
  function beep(freq, dur, type = 'sine', vol = 0.12, delay = 0) {
    if (!soundOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t0 = actx.currentTime + delay;
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(actx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    } catch { /* sin audio */ }
  }
  const vibrate = (p) => navigator.vibrate && navigator.vibrate(p);
  const sfx = {
    click: () => beep(620, 0.05, 'triangle', 0.08),
    tick: () => beep(1100, 0.03, 'square', 0.04),
    ok: () => { beep(660, 0.12, 'triangle'); beep(990, 0.2, 'triangle', 0.12, 0.11); vibrate(40); },
    bad: () => { beep(180, 0.3, 'sawtooth', 0.08); vibrate([80, 60, 80]); },
    win: () => [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.22, 'triangle', 0.12, i * 0.13)),
    spin(durMs) {
      // Clics de la ruleta que se van espaciando.
      const n = 22;
      for (let i = 0; i < n; i++) {
        const p = i / n;
        const t = (1 - Math.pow(1 - p, 0.45)) * (durMs / 1000) * 0.95;
        beep(900 - i * 15, 0.025, 'square', 0.035, t);
      }
    },
  };

  // ================= Ruleta =================
  let wheelRot = 0;
  function segPoint(deg, r) {
    const rad = (deg * Math.PI) / 180;
    return [r * Math.sin(rad), -r * Math.cos(rad)];
  }
  function renderWheel(segments) {
    const R = 150;
    const n = segments.length;
    const a = 360 / n;
    let html = `<circle r="${R + 8}" fill="#fff"/><circle r="${R + 2}" fill="#1a1340"/>`;
    html += `<g class="rot" style="transform:rotate(${wheelRot}deg)">`;
    segments.forEach((id, i) => {
      const c = CAT[id] || { color: '#888', emoji: '?' };
      const [x1, y1] = segPoint(i * a, R);
      const [x2, y2] = segPoint((i + 1) * a, R);
      html += `<path d="M0,0 L${x1.toFixed(2)},${y1.toFixed(2)} A${R},${R} 0 ${a > 180 ? 1 : 0} 1 ${x2.toFixed(2)},${y2.toFixed(2)} Z" fill="${c.color}" stroke="#1a1340" stroke-width="2"/>`;
      const mid = (i + 0.5) * a;
      html += `<text transform="rotate(${mid}) translate(0,${-R * 0.7})" text-anchor="middle" dominant-baseline="central" font-size="${n > 12 ? 22 : 26}">${c.emoji}</text>`;
    });
    html += `</g>`;
    for (let i = 0; i < 24; i++) {
      const [x, y] = segPoint(i * 15, R + 5);
      html += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="${i % 2 ? '#f4c430' : '#fff'}"/>`;
    }
    html += `<circle r="36" fill="#fff" stroke="#1a1340" stroke-width="4"/><text text-anchor="middle" dominant-baseline="central" font-size="34">🧠</text>`;
    $('#wheel').innerHTML = html;
  }
  function spinWheel(segments, segIndex, durMs) {
    renderWheel(segments);
    const g = $('#wheel .rot');
    const a = 360 / segments.length;
    const jitter = (Math.random() - 0.5) * a * 0.6;
    const want = (((360 - (segIndex + 0.5) * a + jitter) % 360) + 360) % 360;
    const base = wheelRot - (((wheelRot % 360) + 360) % 360);
    let target = base + want;
    while (target < wheelRot + 360 * 4) target += 360;
    g.style.transitionDuration = Math.max(300, durMs) + 'ms';
    // forzar reflow para que la transición arranque
    g.getBoundingClientRect();
    g.style.transform = `rotate(${target}deg)`;
    wheelRot = target;
    sfx.spin(durMs);
  }
  function clientSegments(enabled) {
    // Igual que en el servidor: anatomía ocupa dos porciones.
    const segs = CATS.filter((c) => enabled.includes(c.id)).map((c) => c.id);
    for (const c of CATS) {
      if (!enabled.includes(c.id)) continue;
      for (let i = 1; i < c.peso; i++) {
        const pos = Math.floor(segs.length / 2) + segs.indexOf(c.id);
        segs.splice(pos % (segs.length + 1), 0, c.id);
      }
    }
    return segs;
  }
  function showSpinResult(cat, delayMs) {
    const el = $('#spin-result');
    el.classList.remove('show');
    el.textContent = '';
    clearTimeout(showSpinResult.t);
    showSpinResult.t = setTimeout(() => {
      const c = CAT[cat];
      el.innerHTML = `<span style="color:${c.color}">${c.emoji} ${esc(c.nombre)}</span>`;
      el.classList.add('show');
      beep(784, 0.15, 'triangle', 0.1);
    }, delayMs);
  }

  // ================= Pregunta y temporizador =================
  let timerRAF = null;
  function startTimer(restante, total, onEnd) {
    stopTimer();
    const end = performance.now() + restante;
    const bar = $('#q-timer');
    const secs = $('#q-secs');
    let lastSec = null;
    const loop = () => {
      const left = Math.max(0, end - performance.now());
      bar.style.transform = `scaleX(${left / total})`;
      bar.classList.toggle('hurry', left < 5000);
      const s = Math.ceil(left / 1000);
      if (s !== lastSec) {
        secs.textContent = s;
        if (s <= 5 && s > 0 && lastSec !== null) sfx.tick();
        lastSec = s;
      }
      if (left <= 0) {
        timerRAF = null;
        onEnd && onEnd();
        return;
      }
      timerRAF = requestAnimationFrame(loop);
    };
    loop();
  }
  function stopTimer() {
    if (timerRAF) cancelAnimationFrame(timerRAF);
    timerRAF = null;
  }

  function renderQuestion(d, onPick) {
    const c = CAT[d.cat];
    const scr = $('#s-question');
    scr.style.setProperty('--c', c.color);
    $('#q-cat').textContent = `${c.emoji} ${c.nombre}`;
    $('#q-round').textContent = d.roundLabel || '';
    $('#q-text').textContent = d.texto;
    $('#q-progress').textContent = d.doble ? '⭐ Puntos x2 en esta ronda' : '';
    const box = $('#q-answers');
    box.className = 'answers';
    box.innerHTML = '';
    d.opciones.forEach((op, i) => {
      const b = document.createElement('button');
      b.style.setProperty('--lc', LETTER_COLORS[i]);
      b.innerHTML = `<span class="letter">${LETTERS[i]}</span><span class="txt">${esc(op)}</span><span class="who"></span>`;
      b.onclick = () => {
        if (box.classList.contains('locked')) return;
        box.classList.add('locked');
        b.classList.add('picked');
        sfx.click();
        onPick(i);
      };
      box.appendChild(b);
    });
    hideSheet();
    show('question');
  }

  function markAnswers(correcta, mine) {
    const btns = $$('#q-answers button');
    $('#q-answers').classList.add('locked');
    btns.forEach((b, i) => {
      if (i === correcta) b.classList.add('correct');
      else if (i === mine) b.classList.add('wrong');
      else b.classList.add('dim');
    });
  }

  function showSheet({ ok, title, sub, rankHtml, nextLabel, onNext }) {
    const t = $('#sheet-title');
    t.textContent = title;
    t.className = 'sheet-title ' + (ok ? 'ok' : 'bad');
    $('#sheet-sub').innerHTML = sub || '';
    $('#sheet-rank').innerHTML = rankHtml || '';
    const nb = $('#btn-next');
    nb.hidden = !onNext;
    if (onNext) {
      nb.textContent = nextLabel || 'Siguiente ➜';
      nb.onclick = () => { sfx.click(); onNext(); };
    }
    $('#q-sheet').classList.add('show');
  }
  function hideSheet() {
    $('#q-sheet').classList.remove('show');
  }

  function confetti(n = 60) {
    const colors = ['#ff4d8d', '#f4c430', '#22c55e', '#3b82f6', '#8b5cf6', '#ff8c42'];
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div');
      el.className = 'confetti';
      el.style.left = Math.random() * 100 + 'vw';
      el.style.background = colors[i % colors.length];
      el.style.animationDuration = 1.8 + Math.random() * 1.8 + 's';
      el.style.animationDelay = Math.random() * 0.5 + 's';
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 4500);
    }
  }

  // ================= Multijugador =================
  const socket = io({ transports: ['websocket', 'polling'] });
  let mode = null; // 'multi' | 'practice'
  let room = null;
  let roomCode = sessionStorage.getItem('sab.sala');
  let connectedOnce = false;
  let lastQuestion = null;
  let myPick = null;
  const me = () => profile.playerId;
  const isHost = () => room && room.hostId === me();
  const playerById = (id) => room && room.players.find((p) => p.id === id);

  socket.on('connect', () => {
    if (connectedOnce && mode === 'multi' && roomCode) rejoin(roomCode, true);
    connectedOnce = true;
  });
  socket.on('disconnect', () => mode === 'multi' && toast('Conexión perdida… reconectando'));

  function joinWith(event, extra, failMsg, silent) {
    mode = 'multi';
    socket.emit(event, { ...profile, ...extra }, (res) => {
      if (!res || !res.ok) {
        mode = null;
        roomCode = null;
        sessionStorage.removeItem('sab.sala');
        if (!silent) toast((res && res.error) || failMsg);
        if (screen !== 'home') show('home');
        return;
      }
      roomCode = res.code;
      sessionStorage.setItem('sab.sala', res.code);
    });
  }
  function rejoin(code, silent) {
    joinWith('room:join', { code }, 'La sala ya no existe', silent);
  }
  function joinRoom(code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (code.length !== 5) return toast('El código tiene 5 caracteres');
    ensureProfile(() => joinWith('room:join', { code }, 'No se pudo entrar a la sala'));
  }
  function leaveRoom() {
    socket.emit('room:leave');
    mode = null;
    room = null;
    roomCode = null;
    sessionStorage.removeItem('sab.sala');
    stopTimer();
    show('home');
  }

  socket.on('room:state', (st) => {
    if (mode !== 'multi') return;
    room = st;
    if (st.phase === 'lobby') {
      if (screen !== 'lobby') show('lobby');
      renderLobby();
    } else if (screen === 'lobby' && st.phase === 'over') {
      // entró justo al terminar
    }
    if (screen === 'question' && st.phase === 'question') updateProgress();
  });
  socket.on('room:kicked', () => {
    if (mode !== 'multi') return;
    toast('El anfitrión te sacó de la sala');
    leaveRoom();
  });

  // ----- Lobby -----
  let lobbyQrCode = null;
  function inviteUrl() {
    return `${location.origin}/?sala=${room.code}`;
  }
  function renderLobby() {
    if (!room) return;
    const host = isHost();
    $('#lobby-invite').style.display = room.isPublic ? 'none' : 'flex';
    $('#public-banner').style.display = room.isPublic ? 'flex' : 'none';
    $('#lobby-settings').style.display = room.isPublic ? 'none' : 'flex';
    if (!room.isPublic) {
      $('#lobby-code').textContent = room.code;
      if (lobbyQrCode !== room.code) {
        lobbyQrCode = room.code;
        $('#lobby-qr').src = '/api/qr?data=' + encodeURIComponent(inviteUrl());
      }
    }
    updatePublicText();

    $('#lobby-count').textContent = `${room.players.length}/${room.maxPlayers}`;
    const ul = $('#lobby-players');
    ul.innerHTML = '';
    for (const p of room.players) {
      const li = document.createElement('li');
      li.className = p.connected ? '' : 'off';
      let tags = '';
      if (p.id === room.hostId && !room.isPublic) tags += '<span class="tag host">👑 Anfitrión</span>';
      else if (p.isBot) tags += '<span class="tag">Bot</span>';
      if (p.id === me()) tags += '<span class="tag">Tú</span>';
      if (!p.connected) tags += '<span class="tag">sin conexión</span>';
      const kick = host && p.id !== me() && !room.isPublic ? `<button class="kick" data-kick="${esc(p.id)}" aria-label="Quitar">✕</button>` : '';
      li.innerHTML = `<span class="avatar">${p.avatar}</span><span>${esc(p.name)}</span>${tags}${kick}`;
      ul.appendChild(li);
    }
    $$('[data-kick]').forEach((b) => (b.onclick = () => socket.emit('room:kick', { playerId: b.dataset.kick })));

    // Ajustes
    const s = room.settings;
    const chips = (el, values, cur, key, suffix = '') => {
      el.innerHTML = '';
      for (const v of values) {
        const b = document.createElement('button');
        b.textContent = v + suffix;
        b.className = v === cur ? 'sel' : '';
        b.disabled = !host;
        b.onclick = () => { sfx.click(); socket.emit('room:settings', { ...s, [key]: v }); };
        el.appendChild(b);
      }
    };
    chips($('#set-rondas'), RONDAS, s.rondas, 'rondas');
    chips($('#set-tiempo'), TIEMPOS, s.tiempo, 'tiempo', 's');
    const ct = $('#set-cats');
    ct.innerHTML = '';
    for (const c of CATS) {
      const on = s.categorias.includes(c.id);
      const b = document.createElement('button');
      b.style.setProperty('--c', c.color);
      b.className = on ? '' : 'off';
      b.disabled = !host;
      b.innerHTML = `<span>${c.emoji}</span>${esc(c.nombre)}`;
      b.onclick = () => {
        const cats = on ? s.categorias.filter((x) => x !== c.id) : [...s.categorias, c.id];
        if (cats.length === 0) return toast('Deja al menos una categoría');
        sfx.click();
        socket.emit('room:settings', { ...s, categorias: cats });
      };
      ct.appendChild(b);
    }

    $('#btn-start').style.display = host && !room.isPublic ? 'flex' : 'none';
    $('#btn-bot').style.display = host && !room.isPublic && room.players.length < room.maxPlayers ? 'flex' : 'none';
    $('#lobby-wait').style.display = host || room.isPublic ? 'none' : 'block';
  }
  function updatePublicText() {
    if (!room || !room.isPublic) return;
    const el = $('#public-text');
    if (room.startsAt) {
      const s = Math.max(0, Math.ceil((room.startsAt - Date.now()) / 1000));
      el.textContent = `¡Rivales encontrados! Empieza en ${s}s`;
    } else {
      el.textContent = 'Buscando rivales…';
    }
  }
  setInterval(() => screen === 'lobby' && updatePublicText(), 300);

  $('#btn-start').onclick = () => {
    sfx.click();
    if (room.players.length < 2) toast('Jugando solo… ¡añade un bot o invita amigos!');
    socket.emit('game:start', {}, (r) => r && !r.ok && toast('No se pudo empezar'));
  };
  $('#btn-bot').onclick = () => { sfx.click(); socket.emit('room:addBot'); };
  $('#btn-leave').onclick = () => leaveRoom();
  $('#btn-copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl());
      toast('¡Enlace copiado!');
    } catch {
      toast(`Código: ${room.code}`);
    }
  };
  $('#btn-share').onclick = async () => {
    const data = { title: 'Sabiondo', text: `¡Juguemos a Sabiondo! Únete a mi sala con el código ${room.code}`, url: inviteUrl() };
    if (navigator.share) {
      try { await navigator.share(data); } catch { /* cancelado */ }
    } else {
      $('#btn-copy').click();
    }
  };

  // ----- Ruleta (multi) -----
  socket.on('game:spin', (d) => {
    if (mode !== 'multi') return;
    stopTimer();
    $('#spin-hud').classList.remove('show');
    $('#btn-spin').hidden = true;
    $('#spin-round').textContent = `Ronda ${d.round} de ${d.total}`;
    $('#spin-double').classList.toggle('show', d.doble);
    show('spin');
    const dur = Math.max(300, (d.restante || 4200) - 600);
    spinWheel(d.segments, d.segIndex, dur);
    showSpinResult(d.cat, dur);
  });

  // ----- Pregunta (multi) -----
  socket.on('game:question', (d) => {
    if (mode !== 'multi') return;
    lastQuestion = d;
    myPick = null;
    renderQuestion({ ...d, roundLabel: `${d.round}/${d.total}` }, (i) => {
      myPick = i;
      socket.emit('game:answer', { indice: i });
      updateProgress();
    });
    $('#q-hud').classList.remove('show');
    startTimer(d.restante, d.duracion, () => {
      if (myPick === null) $('#q-answers').classList.add('locked');
    });
    updateProgress();
  });
  socket.on('game:myAnswer', ({ indice }) => {
    myPick = indice;
    const b = $$('#q-answers button')[indice];
    if (b) b.classList.add('picked');
    $('#q-answers').classList.add('locked');
  });
  socket.on('game:answered', () => updateProgress());
  function updateProgress() {
    if (!room || mode !== 'multi' || screen !== 'question') return;
    const active = room.players.filter((p) => p.connected);
    const done = active.filter((p) => p.answered).length;
    const base = myPick !== null ? '✅ Respuesta enviada · ' : '';
    $('#q-progress').textContent = `${base}${done}/${active.length} respondieron`;
  }

  // ----- Resultado de la ronda (multi) -----
  socket.on('game:reveal', (d) => {
    if (mode !== 'multi') return;
    stopTimer();
    const mine = d.resultados.find((r) => r.playerId === me());
    const myIdx = mine ? mine.indice : myPick;
    if (screen !== 'question' && lastQuestion) {
      renderQuestion({ ...lastQuestion, roundLabel: `${d.round}/${d.total}` }, () => {});
    }
    markAnswers(d.correcta, myIdx);
    // Avatares de quién eligió cada opción
    const btns = $$('#q-answers button');
    for (const r of d.resultados) {
      if (r.indice === null || !btns[r.indice]) continue;
      const p = playerById(r.playerId) || d.ranking.find((x) => x.id === r.playerId);
      if (p) btns[r.indice].querySelector('.who').insertAdjacentText('beforeend', p.avatar);
    }
    const aciertos = d.resultados.filter((r) => r.acierto).length;
    const deltas = Object.fromEntries(d.resultados.map((r) => [r.playerId, r.puntos]));
    const ok = mine && mine.acierto;
    let title;
    if (ok) title = `¡Correcto! +${fmt(mine.puntos)}`;
    else if (!mine || mine.indice === null) title = '⏰ ¡Sin respuesta!';
    else title = '¡Incorrecto!';
    let sub = `${aciertos} de ${d.resultados.length} acertaron`;
    if (ok && mine.racha >= 2) sub = `🔥 Racha de ${mine.racha} · ` + sub;
    showSheet({ ok, title, sub, rankHtml: miniRank(d.ranking, deltas) });
    if (ok) { sfx.ok(); confetti(25); } else sfx.bad();
    $('#q-progress').textContent = d.ultima ? 'Calculando resultados finales…' : 'Siguiente ronda en un momento…';
  });

  function miniRank(ranking, deltas) {
    const myPos = ranking.findIndex((p) => p.id === me());
    const rows = ranking.slice(0, 5).map((p, i) => [p, i]);
    if (myPos >= 5) rows.push([ranking[myPos], myPos]);
    return rows
      .map(([p, i]) => {
        const d = deltas[p.id] ? `+${fmt(deltas[p.id])}` : '';
        return `<li class="${p.id === me() ? 'me' : ''}"><span class="pos">${i + 1}</span><span class="avatar">${p.avatar}</span>${esc(p.name)}<span class="pts">${fmt(p.score)}</span><span class="delta">${d}</span></li>`;
      })
      .join('');
  }

  // ----- Fin de partida (multi) -----
  socket.on('game:over', ({ ranking }) => {
    if (mode !== 'multi') return;
    stopTimer();
    renderPodium(ranking);
    const pub = room && room.isPublic;
    $('#btn-again').style.display = isHost() || pub ? 'flex' : 'none';
    $('#over-wait').style.display = isHost() || pub ? 'none' : 'block';
    show('over');
    if (ranking[0] && ranking[0].id === me()) { sfx.win(); confetti(120); } else beep(523, 0.25, 'triangle');
  });
  function renderPodium(ranking) {
    const pod = $('#podium');
    pod.innerHTML = '';
    ranking.slice(0, 3).forEach((p, i) => {
      const el = document.createElement('div');
      el.className = `step p${i + 1}`;
      el.innerHTML = `<span class="avatar">${p.avatar}</span><span class="name">${esc(p.name)}</span><span class="score">${fmt(p.score)} pts</span><div class="block">${['🥇', '🥈', '🥉'][i]}</div>`;
      pod.appendChild(el);
    });
    $('#final-rank').innerHTML = ranking
      .map((p, i) => `<li class="${p.id === me() ? 'me' : ''}"><span>${i + 1}.</span><span class="avatar">${p.avatar}</span>${esc(p.name)} <span class="muted small">· ${p.correctas} ✔</span><span class="pts">${fmt(p.score)}</span></li>`)
      .join('');
  }
  $('#btn-again').onclick = () => {
    sfx.click();
    if (room && room.isPublic) {
      socket.emit('room:leave');
      mode = null;
      quickMatch();
    } else {
      socket.emit('game:lobby');
    }
  };
  $('#btn-over-home').onclick = () => leaveRoom();

  // ================= Botones del inicio =================
  function quickMatch() {
    ensureProfile(() => joinWith('room:quick', {}, 'No se pudo buscar partida'));
  }
  $('#btn-quick').onclick = () => { sfx.click(); quickMatch(); };
  $('#btn-create').onclick = () => {
    sfx.click();
    ensureProfile(() => joinWith('room:create', {}, 'No se pudo crear la sala'));
  };
  $('#btn-join').onclick = () => {
    sfx.click();
    show('join');
    $('#in-code').value = '';
    setTimeout(() => $('#in-code').focus(), 200);
  };
  $('#in-code').addEventListener('input', (e) => (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')));
  $('#in-code').addEventListener('keydown', (e) => e.key === 'Enter' && $('#btn-join-ok').click());
  $('#btn-join-ok').onclick = () => joinRoom($('#in-code').value);
  $('#btn-practice').onclick = () => { sfx.click(); openPracticeMenu(); };

  // ================= Escáner QR =================
  let scanStream = null;
  let scanLoop = null;
  function stopScan() {
    clearInterval(scanLoop);
    scanLoop = null;
    if (scanStream) scanStream.getTracks().forEach((t) => t.stop());
    scanStream = null;
  }
  function codeFromText(txt) {
    try {
      const u = new URL(txt);
      const c = u.searchParams.get('sala');
      if (c) return c;
    } catch { /* no es URL */ }
    const m = String(txt).toUpperCase().match(/\b[A-Z0-9]{5}\b/);
    return m ? m[0] : null;
  }
  $('#btn-scan').onclick = async () => {
    sfx.click();
    show('scan');
    const msg = $('#scan-msg');
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices) {
      msg.innerHTML = 'Tu navegador no puede leer QR desde aquí.<br><b>Abre la cámara de tu teléfono</b> y apunta al QR: se abrirá Sabiondo directamente en la sala. O usa «Tengo un código».';
      return;
    }
    try {
      const det = new window.BarcodeDetector({ formats: ['qr_code'] });
      scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      const v = $('#scan-video');
      v.srcObject = scanStream;
      await v.play();
      msg.textContent = 'Apunta la cámara al código QR del anfitrión.';
      scanLoop = setInterval(async () => {
        try {
          const codes = await det.detect(v);
          if (codes.length) {
            const code = codeFromText(codes[0].rawValue);
            if (code) {
              stopScan();
              sfx.ok();
              joinRoom(code);
            }
          }
        } catch { /* frame no listo */ }
      }, 300);
    } catch {
      msg.innerHTML = 'No se pudo usar la cámara. Revisa los permisos o abre la cámara del teléfono y apunta al QR.';
    }
  };
  $('#btn-scan-back').onclick = () => { stopScan(); show('home'); };

  // ================= Práctica en solitario =================
  let practice = null;
  const bestKey = 'sab.record';

  function openPracticeMenu() {
    if (mode === 'multi') return;
    mode = null;
    const best = store.get(bestKey, 0);
    $('#best-survival').textContent = best ? `🏅 Tu récord: ${fmt(best)} puntos` : '';
    const grid = $('#train-cats');
    grid.innerHTML = '';
    for (const c of CATS) {
      const b = document.createElement('button');
      b.style.setProperty('--c', c.color);
      b.innerHTML = `<span>${c.emoji}</span>${esc(c.nombre)}`;
      b.onclick = () => { sfx.click(); startPractice('train', c.id); };
      grid.appendChild(b);
    }
    show('practice');
  }
  $('#btn-survival').onclick = () => { sfx.click(); startPractice('survival'); };

  function startPractice(kind, cat) {
    mode = 'practice';
    practice = { kind, cat, lives: 3, score: 0, streak: 0, count: 0, correctas: 0, total: 10, seen: store.get('sab.vistas', []) };
    nextPracticeTurn();
  }

  function practiceHud() {
    const p = practice;
    const left = p.kind === 'survival' ? '❤️'.repeat(p.lives) + '🖤'.repeat(3 - p.lives) : `📚 ${Math.min(p.count + 1, p.total)}/${p.total}`;
    const html = `<span>${left}</span><span>${p.streak >= 2 ? '🔥' + p.streak + ' · ' : ''}⭐ ${fmt(p.score)}</span>`;
    $('#spin-hud').innerHTML = html;
    $('#q-hud').innerHTML = html;
    $('#spin-hud').classList.add('show');
    $('#q-hud').classList.add('show');
  }

  async function fetchQuestion(cat) {
    const vistas = practice.seen.slice(-250).join(',');
    const r = await fetch(`/api/pregunta?cat=${encodeURIComponent(cat)}&vistas=${encodeURIComponent(vistas)}`);
    if (!r.ok) throw new Error('red');
    return r.json();
  }

  function nextPracticeTurn() {
    const p = practice;
    practiceHud();
    if (p.kind === 'train') return askPractice(p.cat);
    // Supervivencia: girar la ruleta
    const segs = clientSegments(CATS.map((c) => c.id));
    $('#spin-round').textContent = `Pregunta ${p.count + 1}`;
    $('#spin-double').classList.remove('show');
    $('#spin-result').textContent = '';
    renderWheel(segs);
    show('spin');
    const btn = $('#btn-spin');
    btn.hidden = false;
    btn.onclick = () => {
      btn.hidden = true;
      const idx = Math.floor(Math.random() * segs.length);
      const cat = segs[idx];
      const qp = fetchQuestion(cat).catch(() => null);
      spinWheel(segs, idx, 3200);
      showSpinResult(cat, 3200);
      setTimeout(() => askPractice(cat, qp), 4200);
    };
  }

  async function askPractice(cat, pending) {
    if (mode !== 'practice') return;
    const p = practice;
    const q = await (pending || fetchQuestion(cat).catch(() => null));
    if (!q) {
      toast('Sin conexión con el servidor 😕');
      return show('home');
    }
    if (mode !== 'practice') return;
    p.seen.push(q.id);
    if (p.seen.length > 400) p.seen = p.seen.slice(-400);
    store.set('sab.vistas', p.seen);
    const dur = 20000;
    const t0 = performance.now();
    renderQuestion({ ...q, roundLabel: p.kind === 'train' ? `${p.count + 1}/${p.total}` : `#${p.count + 1}` }, (i) => {
      stopTimer();
      resolvePractice(q, i, Math.max(0, dur - (performance.now() - t0)), dur);
    });
    practiceHud();
    startTimer(dur, dur, () => resolvePractice(q, null, 0, dur));
  }

  function resolvePractice(q, pick, restante, dur) {
    const p = practice;
    if (!p || p.resolving === q.id) return;
    p.resolving = q.id;
    markAnswers(q.correcta, pick);
    const ok = pick === q.correcta;
    let puntos = 0;
    if (ok) {
      p.streak += 1;
      p.correctas += 1;
      puntos = Math.round(500 + 500 * (restante / dur)) + Math.min(250, (p.streak - 1) * 50);
      p.score += puntos;
      sfx.ok();
    } else {
      p.streak = 0;
      if (p.kind === 'survival') p.lives -= 1;
      sfx.bad();
    }
    p.count += 1;
    practiceHud();
    const ended = p.kind === 'survival' ? p.lives <= 0 : p.count >= p.total;
    const correctText = q.opciones[q.correcta];
    showSheet({
      ok,
      title: ok ? `¡Correcto! +${fmt(puntos)}` : pick === null ? '⏰ ¡Se acabó el tiempo!' : '¡Incorrecto!',
      sub: ok ? (p.streak >= 2 ? `🔥 Racha de ${p.streak}` : '¡Sigue así!') : `La respuesta era: <b>${esc(correctText)}</b>`,
      nextLabel: ended ? 'Ver resultado 🏁' : 'Siguiente ➜',
      onNext: () => (ended ? endPractice() : nextPracticeTurn()),
    });
  }

  function endPractice() {
    const p = practice;
    hideSheet();
    let record = false;
    if (p.kind === 'survival') {
      const best = store.get(bestKey, 0);
      if (p.score > best) {
        store.set(bestKey, p.score);
        record = true;
      }
    }
    const great = p.kind === 'train' ? p.correctas >= 8 : record;
    $('#po-emoji').textContent = great ? '🏆' : p.correctas >= 5 ? '🎉' : '💪';
    $('#po-title').textContent = record ? '¡Nuevo récord!' : great ? '¡Sabiondo total!' : '¡Bien jugado!';
    $('#po-score').textContent = fmt(p.score);
    $('#po-detail').textContent = p.kind === 'train' ? `${p.correctas} de ${p.total} correctas en ${CAT[p.cat].nombre}` : `${p.correctas} respuestas correctas`;
    show('practice-over');
    if (great) { sfx.win(); confetti(100); }
    $('#btn-po-again').onclick = () => { sfx.click(); startPractice(p.kind, p.cat); };
  }
  $('#btn-po-home').onclick = () => { mode = null; show('home'); };

  // ================= Arranque =================
  async function boot() {
    renderProfileChip();
    try {
      const r = await fetch('/api/categorias');
      const data = await r.json();
      CATS = data.categorias;
      CATS.forEach((c) => (CAT[c.id] = c));
      $('#home-foot').textContent = `${fmt(data.total)} preguntas · ${CATS.length} categorías · ¡y matemáticas infinitas!`;
    } catch {
      toast('No se pudo conectar con el servidor');
    }
    const params = new URLSearchParams(location.search);
    const sala = params.get('sala');
    if (sala) {
      history.replaceState(null, '', location.pathname);
      joinRoom(sala);
    } else if (roomCode) {
      rejoin(roomCode, true);
    }
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  boot();
})();
