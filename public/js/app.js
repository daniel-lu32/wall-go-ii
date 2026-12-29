import * as G from './engine.js';
import { Room, CODE_RE, newCode } from './room.js';
import { Board, miniBoard, tokenMarkup, SCISSORS } from './board.js';

{
  const $ = (id) => document.getElementById(id);
  const COLORS = ['Poppy', 'Cornflower', 'Buttercup'];
  const KIND = { S: 'hare', R: 'hedgehog' };
  const store = {
    get(k, d = null) { try { return localStorage.getItem('hedgerow:' + k) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('hedgerow:' + k, v); } catch { /* private mode */ } },
  };
  const app = { view: null, conn: null, code: null, offset: 0, myTurn: false, touch: false };

  // ---------- small helpers ----------

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  let toastT;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2600);
  }
  const say = (msg) => { $('live').textContent = msg; };
  const myName = () => store.get('name', '');
  addEventListener('pointerdown', (e) => { app.touch = e.pointerType === 'touch'; }, true);

  // ---------- sound (tiny synthesized cues, no files) ----------

  let actx = null;
  let soundOn = store.get('sound', '1') === '1';
  function tone(notes, type = 'sine', gain = 0.05) {
    if (!soundOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      let t = actx.currentTime;
      for (const [f, d] of notes) {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = type;
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(gain, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(actx.destination);
        o.start(t);
        o.stop(t + d + 0.02);
        t += d * 0.6;
      }
    } catch { /* audio unavailable */ }
  }
  const sounds = {
    move: () => tone([[520, 0.08]], 'triangle', 0.04),
    plant: () => tone([[330, 0.09], [494, 0.14]], 'triangle', 0.05),
    turn: () => tone([[660, 0.12], [880, 0.22]], 'sine', 0.05),
    end: () => tone([[523, 0.14], [659, 0.14], [784, 0.3]], 'sine', 0.05),
  };
  function paintSound() {
    $('sound-btn').setAttribute('aria-pressed', soundOn);
    $('sound-btn').setAttribute('aria-label', soundOn ? 'Sound on' : 'Sound off');
  }
  $('sound-btn').onclick = () => { soundOn = !soundOn; store.set('sound', soundOn ? '1' : '0'); paintSound(); sounds.move(); };
  paintSound();

  // ---------- the board ----------

  const board = new Board($('board'), {
    interactive: true,
    onPlace: (kind, cell) => send({ t: 'place', kind, cell }),
    onTurn: (turn) => send({ t: 'turn', ...turn }),
    onChange: () => app.view && (renderStatus(app.view), renderHand(app.view), renderActions()),
    onSay: say,
    onSound: (s) => sounds[s]?.(),
  });

  function send(m) {
    if (!app.conn || !app.conn.send(m)) board.cancelPending();
  }

  // ---------- naming people and seats ----------

  function seatName(v, i) {
    const s = v.seats[i];
    if (v.local) return COLORS[i] + (s.bot ? ' (computer)' : '');
    if (s.bot) return 'Computer';
    return s.name || 'Open seat';
  }
  const isMine = (v, i) => !!v.me && v.me.seats.includes(i) && !v.local;
  function canAct(v) {
    if (!v.game || v.phase !== 'play') return [];
    const p = v.game.turn;
    return v.me && v.me.seats.includes(p) && !v.seats[p].bot ? [p] : [];
  }
  const who = (v, i) => (isMine(v, i) ? 'You' : seatName(v, i));
  const hedgeName = (e) => G.edgeCells(e).map(G.cellName).join('–');

  // ---------- render ----------

  function render(v) {
    const prev = app.view;
    app.view = v;
    $('game').dataset.phase = v.phase;
    board.setGame(v.game, { mine: canAct(v), round: v.round });
    $('board-note').hidden = v.phase !== 'lobby';
    if (v.phase === 'lobby') {
      $('board-note').innerHTML = v.local ? '<b>Choose who plays</b><span>Seats can be people sharing this screen, or the computer.</span>'
        : `<b>${v.seats.some((s) => s.empty) ? 'Waiting for players' : 'Everyone is here'}</b><span>${v.seats.some((s) => s.empty) ? 'Send the invite link to your friends.' : 'Press Start when you are ready.'}</span>`;
    }
    renderHeader(v);
    renderStatus(v);
    renderHand(v);
    renderActions();
    renderLobby(v);
    renderPlayers(v);
    renderResult(v);
    renderLog(v);
    $('end-btn').hidden = v.phase !== 'play' || (!v.local && !v.me?.seats.length);
    const mine = canAct(v).length > 0;
    if (mine && !app.myTurn && !v.local && prev) sounds.turn();
    if (v.phase === 'over' && prev?.phase === 'play') sounds.end();
    app.myTurn = mine;
    document.title = mine && !v.local ? 'Your turn · Hedgerow' : 'Hedgerow';
  }

  function renderHeader(v) {
    $('room-chip').hidden = v.local || !v.code;
    $('room-code').textContent = v.code || '';
  }

  function statusLine(v) {
    const g = v.game;
    if (v.phase === 'lobby') {
      if (v.local) return ['New game on this device', 'Pick 2 or 3 players and who the computer plays.'];
      const open = v.seats.filter((s) => s.empty).length;
      return open ? ['Waiting for players', `${open} open seat${open > 1 ? 's' : ''}. Share the link below.`] : ['Ready when you are', 'Every seat is filled. Start the game.'];
    }
    if (v.phase === 'over') {
      const w = g.end.winners;
      const title = w.length > 1 ? 'Shared win' : isMine(v, w[0]) ? 'You win!' : `${seatName(v, w[0])} wins`;
      return [title, g.end.reason === 'separated' ? 'Every garden is walled off.' : 'Nobody can move, so the game is over.'];
    }
    const p = g.turn, mine = canAct(v).length > 0;
    const name = v.local ? COLORS[p] : seatName(v, p);
    const skipped = g.skipped.length ? ` ${g.skipped.map((q) => who(v, q)).join(' and ')} ${g.skipped.length > 1 ? 'are' : 'is'} stuck, so skipped.` : '';
    if (!mine) {
      const bot = v.seats[p].bot;
      const doing = bot ? 'is thinking' : g.phase === 'place' ? 'is placing a piece' : 'is moving';
      return [v.local ? `${name}'s turn` : `${name}'s turn`, `${v.local ? COLORS[p] : bot ? 'The computer' : name} ${doing}.${skipped}`];
    }
    const title = v.local ? `${name}'s turn` : 'Your turn';
    if (g.phase === 'place') {
      const kinds = G.handOf(g, p);
      const what = kinds.length > 1 ? 'your hare or hedgehog' : `your ${KIND[kinds[0]]}`;
      const armed = board.ui.armed >= 0 ? ' Tap again to confirm.' : '';
      return [title, `Place ${what} on any empty plot.${armed}`];
    }
    const u = board.ui;
    const hints = {
      pick: 'Pick one of your pieces to move.',
      dest: G.movesOf(g, u.sel).some((m) => !m.path) ? 'Choose where it goes. Dashed rings use your shears.' : 'Choose where it goes.',
      cut: 'Both ways in are hedged. Pick the hedge to cut.',
      wall: u.armed >= 0 ? 'Tap the same side again to plant it.' : app.touch ? 'Tap a side of your piece to plant a hedge there.' : 'Plant a hedge on one side of your piece.',
      wait: 'Planting…',
    };
    return [title, (hints[u.mode] || '') + skipped];
  }

  function renderStatus(v) {
    const [title, sub] = statusLine(v);
    $('status-title').textContent = title;
    $('status-sub').textContent = sub;
    const st = $('status');
    st.className = 'status' + (v.game && v.phase !== 'lobby' ? ` p${v.phase === 'over' ? (v.game.end.winners.length === 1 ? v.game.end.winners[0] : 'x') : v.game.turn}` : '');
    st.classList.toggle('mine', canAct(v).length > 0);
    tickClock();
  }

  // In a 3-player setup the hand stays in view for every seated player, so
  // the board does not jump between turns. It is live only on your turn.
  function renderHand(v) {
    const g = v.game, seats = v.me?.seats || [];
    const show = !!g && v.phase === 'play' && g.phase === 'place' && g.n === 3 && seats.length > 0;
    $('hand').hidden = !show;
    if (!show) return;
    const live = canAct(v).length > 0;
    const p = live || v.local ? g.turn : seats[0];
    const kinds = G.handOf(g, p);
    for (const b of $('hand').querySelectorAll('.hand-btn')) {
      const k = b.dataset.kind;
      b.querySelector('svg').innerHTML = tokenMarkup(k, p);
      b.disabled = !live || !kinds.includes(k);
      b.classList.toggle('used', !kinds.includes(k));
      b.setAttribute('aria-pressed', live && board.ui.kind === k);
    }
  }
  for (const b of $('hand').querySelectorAll('.hand-btn')) {
    b.onclick = () => { board.setKind(b.dataset.kind); renderHand(app.view); renderStatus(app.view); };
  }

  function renderActions() {
    const m = board.ui.mode;
    $('actions').hidden = !(m === 'wall' || m === 'cut' || m === 'dest');
    $('undo-btn').textContent = m === 'dest' ? 'Cancel' : 'Undo move';
  }
  $('undo-btn').onclick = () => board.undo();

  function renderLobby(v) {
    const show = v.phase === 'lobby';
    $('lobby').hidden = !show;
    if (!show) return;
    $('invite').hidden = v.local;
    $('timer-field').hidden = v.local;
    if (!v.local) $('invite-link').value = inviteLink(v.code);
    for (const b of $('lobby-mode').querySelectorAll('button')) b.setAttribute('aria-checked', +b.dataset.v === v.mode);
    $('lobby-timer').value = String(v.timer);
    const mySeat = v.me?.seats[0] ?? -1;
    $('seats').innerHTML = v.seats.map((s, i) => {
      let actions = '';
      if (v.local) {
        actions = `<div class="seg mini-seg" role="radiogroup" aria-label="${COLORS[i]} is played by">
          <button type="button" role="radio" aria-checked="${!s.bot}" data-act="human" data-seat="${i}">Person</button>
          <button type="button" role="radio" aria-checked="${s.bot}" data-act="bot" data-seat="${i}">Computer</button></div>`;
      } else if (s.empty) {
        actions = `${mySeat !== i ? `<button class="small secondary" data-act="sit" data-seat="${i}">Sit here</button>` : ''}<button class="small ghost" data-act="bot" data-seat="${i}">Add computer</button>`;
      } else if (s.bot) {
        actions = `<button class="small secondary" data-act="sit" data-seat="${i}">Sit here</button><button class="small ghost" data-act="unbot" data-seat="${i}">Remove</button>`;
      } else if (mySeat === i) {
        actions = `<button class="small ghost" data-act="stand" data-seat="${i}">Leave seat</button>`;
      } else if (!s.online) {
        actions = `<button class="small ghost" data-act="stand" data-seat="${i}">Free seat</button>`;
      }
      const name = v.local ? COLORS[i] : s.empty ? 'Open seat' : s.bot ? 'Computer' : s.name;
      const sub = v.local ? (s.bot ? 'Computer' : 'Person') : `${COLORS[i]}${mySeat === i ? ' · you' : ''}${!s.empty && !s.bot && !s.online ? ' · away' : ''}`;
      return `<li class="seat p${i}${s.empty ? ' empty' : ''}"><svg class="seat-tok" viewBox="-50 -50 100 100" aria-hidden="true">${tokenMarkup('R', i)}</svg>
        <span class="seat-who"><b>${esc(name)}</b><small>${esc(sub)}</small></span><span class="seat-acts">${actions}</span></li>`;
    }).join('');
    $('watchers').textContent = v.watchers.length ? `Watching: ${v.watchers.join(', ')}` : '';
    $('watchers').hidden = !v.watchers.length;
    const ready = v.seats.every((s) => !s.empty);
    $('start-btn').disabled = !ready;
    $('start-btn').textContent = ready ? 'Start game' : 'Waiting for every seat';
  }
  $('seats').onclick = (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const seat = +b.dataset.seat;
    const act = b.dataset.act;
    if (act === 'sit') send({ t: 'sit', seat });
    else if (act === 'stand') send({ t: 'stand', seat });
    else if (act === 'bot') send({ t: 'bot', seat, on: true });
    else if (act === 'unbot' || act === 'human') send({ t: 'bot', seat, on: false });
  };
  $('lobby-mode').onclick = (e) => { const b = e.target.closest('button'); if (b) send({ t: 'mode', mode: +b.dataset.v }); };
  $('lobby-timer').onchange = (e) => send({ t: 'timer', timer: +e.target.value });
  $('start-btn').onclick = () => send({ t: 'start' });

  function renderPlayers(v) {
    const g = v.game;
    const list = $('players');
    list.hidden = !g || v.phase === 'lobby';
    if (list.hidden) return;
    const sc = g.phase === 'over' ? g.end.scores : G.scores(g);
    list.innerHTML = g.order.map((p) => {
      const s = v.seats[p];
      const turn = v.phase === 'play' && g.turn === p;
      const tags = [v.local ? (s.bot ? 'Computer' : 'Person') : COLORS[p]];
      if (isMine(v, p)) tags.push('you');
      if (!v.local && s.bot) tags.push('computer');
      else if (!v.local && !s.online) tags.push('away');
      const shears = g.n === 3 ? `<span class="pl-shears${g.shears[p] ? '' : ' used'}" title="${g.shears[p] ? 'Shears ready' : 'Shears used'}"><svg viewBox="-14 -14 28 28" aria-hidden="true">${SCISSORS}</svg><span class="sr-only">${g.shears[p] ? 'Shears ready' : 'Shears used'}</span></span>` : '';
      const kinds = [...new Set(g.pieces.filter((pc) => pc.p === p).map((pc) => pc.k))];
      return `<li class="player p${p}${turn ? ' turn' : ''}${!v.local && !s.online && !s.bot ? ' away' : ''}">
        <svg class="pl-tok" viewBox="-50 -50 100 100" aria-hidden="true">${tokenMarkup(kinds.includes('R') ? 'R' : 'S', p)}</svg>
        <span class="pl-name"><b>${esc(v.local ? COLORS[p] : seatName(v, p))}</b><small>${esc(tags.join(' · '))}</small></span>
        ${shears}
        <span class="pl-score"><b>${sc[p].total}</b><small>${g.phase === 'over' ? 'plots' : 'secured'}</small></span></li>`;
    }).join('');
  }

  function renderResult(v) {
    const show = v.phase === 'over' && !!v.game;
    $('result').hidden = !show;
    if (!show) return;
    const g = v.game;
    const { sorted } = G.rank(g.end.scores);
    // The status card already names the winner: this card explains the count.
    const [a, b] = sorted;
    let sub = 'Each player scores every walled garden their pieces stand in.';
    if (g.end.reason !== 'separated') sub = 'Nobody could move. A garden shared by rivals counts one plot per piece.';
    else if (g.end.winners.length > 1) sub = 'Level on plots and on largest garden: the win is shared.';
    else if (b && a.total === b.total) sub = 'Level on plots, so the larger single garden wins.';
    $('result-title').textContent = 'Final count';
    $('result-sub').textContent = sub;
    $('result-bars').innerHTML = sorted.map((x) => `<li class="p${x.p}${g.end.winners.includes(x.p) ? ' won' : ''}">
      <span class="bar-name">${esc(v.local ? COLORS[x.p] : who(v, x.p))}</span>
      <span class="bar-track"><span class="bar-fill" style="width:${((x.total / 49) * 100).toFixed(1)}%"></span></span>
      <span class="bar-num"><b>${x.total}</b><small>${x.largest ? `largest ${x.largest}` : 'no area'}</small></span></li>`).join('');
    const seated = v.local || v.me?.seats.length;
    $('rematch-btn').hidden = !seated;
    $('lobby-btn').hidden = !seated;
  }
  $('rematch-btn').onclick = () => send({ t: 'rematch' });
  $('lobby-btn').onclick = () => send({ t: 'lobby' });

  function renderLog(v) {
    const box = $('log-box');
    box.hidden = !v.game || !v.log.length;
    if (box.hidden) return;
    const line = (e) => {
      const n = (p) => esc(who(v, p));
      if (e.type === 'start') return `New game. Order: ${e.order.map(n).join(', ')}.`;
      if (e.type === 'place') return `${n(e.p)} placed a ${KIND[e.k]} on ${G.cellName(e.to)}${e.how === 'timeout' ? ' (time ran out)' : ''}.`;
      if (e.type === 'move') {
        let t = `${n(e.p)} moved a ${KIND[e.k]} ${G.cellName(e.from)}→${G.cellName(e.to)}`;
        if (e.cut >= 0) t += `, cutting ${hedgeName(e.cut)}`;
        return `${t}, hedge ${hedgeName(e.wall)}${e.how === 'timeout' ? ' (time ran out)' : ''}.`;
      }
      if (e.type === 'skip') return `${n(e.p)} ${isMine(v, e.p) ? 'are' : 'is'} stuck: turn skipped.`;
      if (e.type === 'end') return e.reason === 'separated' ? 'Every garden is walled off. Game over.' : 'Nobody can move. Game over.';
      return '';
    };
    $('log').innerHTML = v.log.slice().reverse().map((e) => `<li class="${e.p !== undefined ? 'p' + e.p : ''}">${line(e)}</li>`).join('');
  }

  // ---------- clock ----------

  function tickClock() {
    const v = app.view;
    const on = v && v.phase === 'play' && v.deadline;
    $('clock').hidden = !on;
    if (!on) return;
    const left = Math.max(0, v.deadline - (Date.now() + app.offset));
    const frac = Math.min(1, left / (v.timer * 1000));
    const C = 2 * Math.PI * 19;
    $('clock-arc').style.strokeDasharray = `${C}`;
    $('clock-arc').style.strokeDashoffset = `${C * (1 - frac)}`;
    $('clock-text').textContent = Math.ceil(left / 1000);
    $('clock').classList.toggle('low', left < 10000);
  }
  setInterval(tickClock, 250);

  // ---------- screens and connections ----------

  function showScreen(name) {
    $('home').hidden = name !== 'home';
    $('game').hidden = name !== 'game';
    window.scrollTo(0, 0);
  }

  function closeConn() {
    app.conn?.close();
    app.conn = null;
    app.view = null;
    app.code = null;
    app.myTurn = false;
    document.title = 'Hedgerow';
  }

  const inviteLink = (code) => `${location.origin}${location.pathname}#${code}`;

  function goHome() {
    closeConn();
    if (location.hash) history.pushState('', '', location.pathname + location.search);
    showScreen('home');
    $('room-chip').hidden = true;
  }

  function startLocal(mode) {
    closeConn();
    const room = new Room('LOCAL', { mode, timer: 0, local: true });
    const token = room.hello(null, myName() || 'You');
    room.online = new Set([token]);
    // Start with the computer in every seat but the first; easy to change.
    for (let i = 1; i < mode; i++) room.act(token, { t: 'bot', seat: i, on: true });
    let timer = null;
    const push = () => {
      render(room.view(token));
      clearTimeout(timer);
      const at = room.wake();
      if (at) timer = setTimeout(() => { if (room.tick(Date.now())) push(); }, Math.max(0, at - Date.now()));
    };
    app.conn = {
      kind: 'local',
      send(m) {
        const err = room.act(token, m, Date.now());
        if (err) { toast(err); return false; }
        push();
        return true;
      },
      close() { clearTimeout(timer); },
    };
    showScreen('game');
    push();
  }

  function connectOnline(code, create) {
    closeConn();
    app.code = code;
    showScreen('game');
    board.setGame(null, { round: -1 });
    $('status-title').textContent = 'Joining room ' + code + '…';
    $('status-sub').textContent = '';
    for (const id of ['lobby', 'result', 'players', 'log-box', 'hand', 'actions']) $(id).hidden = true;
    $('board-note').hidden = true;
    $('room-chip').hidden = false;
    $('room-code').textContent = code;
    if (location.protocol === 'file:') return offline();
    const url = `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws/${code}`;
    let ws = null, closed = false, tries = 0, ping = null, everOpened = false;
    const open = () => {
      try { ws = new WebSocket(url); } catch { return offline(); }
      ws.onopen = () => {
        everOpened = true;
        tries = 0;
        ws.send(JSON.stringify({ t: 'hello', token: store.get('token:' + code), name: myName(), create }));
        create = undefined;
        clearInterval(ping);
        ping = setInterval(() => ws.readyState === 1 && ws.send('ping'), 25000);
      };
      ws.onmessage = (e) => {
        if (e.data === 'pong') return;
        let m;
        try { m = JSON.parse(e.data); } catch { return; }
        if (m.t === 'welcome') store.set('token:' + code, m.token);
        else if (m.t === 'state') { app.offset = m.now - Date.now(); render(m); }
        else if (m.t === 'error') {
          if (m.code === 'noroom') { closed = true; ws.close(); return noRoom(code); }
          toast(m.msg);
          board.cancelPending();
        }
      };
      ws.onclose = () => {
        clearInterval(ping);
        if (closed) return;
        if (!everOpened && tries >= 2) return offline();
        if (app.view) { $('status-title').textContent = 'Reconnecting…'; $('status-sub').textContent = 'Lost the connection. Trying again.'; }
        setTimeout(() => { if (!closed) open(); }, Math.min(8000, 600 * 2 ** tries++));
      };
    };
    open();
    app.conn = {
      kind: 'online',
      send(m) {
        if (ws?.readyState !== 1) { toast('Reconnecting, try again in a moment'); return false; }
        ws.send(JSON.stringify(m));
        return true;
      },
      close() { closed = true; clearInterval(ping); ws?.close(); },
    };
  }

  function offline() {
    app.conn?.close();
    $('status-title').textContent = 'Online play needs the game server';
    $('status-sub').innerHTML = 'This copy of Hedgerow is running without its server, so rooms can’t connect. You can still <a href="#" id="go-local">play on this device</a>.';
    $('go-local').onclick = (e) => { e.preventDefault(); goHome(); startLocal(3); };
  }

  function noRoom(code) {
    $('status-title').textContent = `No room called ${code}`;
    $('status-sub').innerHTML = 'It may have closed, or the code has a typo. <a href="#" id="new-room">Start a new room</a> instead.';
    $('new-room').onclick = (e) => { e.preventDefault(); createRoom(3, 90); };
  }

  async function joinRoom(code) {
    if (!myName()) {
      const name = await askName();
      if (!name) return goHome();
    }
    connectOnline(code);
  }

  function createRoom(mode, timer) {
    const code = newCode();
    history.pushState('', '', '#' + code);
    connectOnline(code, { mode, timer });
  }

  function askName() {
    return new Promise((resolve) => {
      const d = $('name-dlg');
      $('dlg-name').value = myName();
      const done = (val) => { d.close(); resolve(val); };
      $('name-form').onsubmit = (e) => {
        e.preventDefault();
        const n = $('dlg-name').value.trim().slice(0, 20);
        if (!n) return;
        store.set('name', n);
        $('name-input').value = n;
        done(n);
      };
      $('name-cancel').onclick = () => done(null);
      d.oncancel = (e) => { e.preventDefault(); done(null); };
      d.showModal();
      $('dlg-name').focus();
    });
  }

  function confirmBox(title, text) {
    return new Promise((resolve) => {
      const d = $('confirm-dlg');
      $('confirm-title').textContent = title;
      $('confirm-text').textContent = text;
      d.returnValue = '';
      d.onclose = () => resolve(d.returnValue === 'yes');
      d.showModal();
    });
  }

  function route() {
    const h = decodeURIComponent(location.hash.slice(1)).trim().toUpperCase();
    if (CODE_RE.test(h)) {
      if (app.code !== h) joinRoom(h);
    } else if (app.conn?.kind === 'online') {
      closeConn();
      showScreen('home');
    }
  }
  addEventListener('hashchange', route);
  addEventListener('popstate', route);

  // ---------- home screen ----------

  $('name-input').value = myName();
  $('name-input').oninput = (e) => store.set('name', e.target.value.trim().slice(0, 20));
  let newMode = +(store.get('mode', '3'));
  const paintMode = () => { for (const b of $('new-mode').querySelectorAll('button')) b.setAttribute('aria-checked', +b.dataset.v === newMode); };
  $('new-mode').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; newMode = +b.dataset.v; store.set('mode', newMode); paintMode(); };
  paintMode();
  $('new-timer').value = store.get('timer', '90');
  $('new-timer').onchange = (e) => store.set('timer', e.target.value);
  $('create-form').onsubmit = (e) => {
    e.preventDefault();
    const n = $('name-input').value.trim();
    if (!n) { $('name-input').focus(); toast('Add your name first'); return; }
    store.set('name', n);
    createRoom(newMode, +$('new-timer').value);
  };
  $('join-form').onsubmit = (e) => {
    e.preventDefault();
    const code = $('join-code').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!CODE_RE.test(code)) { toast('Room codes are 4 to 8 letters and numbers'); return; }
    history.pushState('', '', '#' + code);
    joinRoom(code);
  };
  $('local-2').onclick = () => startLocal(2);
  $('local-3').onclick = () => startLocal(3);
  $('home-link').onclick = (e) => { e.preventDefault(); goHome(); };
  $('leave-btn').onclick = () => goHome();
  $('end-btn').onclick = async () => {
    if (await confirmBox('End this game?', 'Everyone goes back to the seats screen. The game in progress is lost.')) send({ t: 'lobby' });
  };
  const copyInvite = async () => {
    const link = inviteLink(app.code);
    try {
      await navigator.clipboard.writeText(link);
      toast('Invite link copied');
    } catch {
      $('invite-link').select();
      toast('Select the link and copy it');
    }
  };
  $('copy-btn').onclick = copyInvite;
  $('room-chip').onclick = () => app.code && copyInvite();
  $('rules-btn').onclick = () => $('rules-dlg').showModal();
  $('rules-close').onclick = () => $('rules-dlg').close();
  $('rules-dlg').onclick = (e) => { if (e.target === $('rules-dlg')) $('rules-dlg').close(); };

  // Rules, with their little diagrams, on the home page and in the dialog.
  function fillRules(target) {
    target.innerHTML = '';
    target.appendChild($('rules-tpl').content.cloneNode(true));
    const mini = {
      place: (svg) => miniBoard(svg, 7, {
        pieces: [
          { r: 1, c: 1, p: 0, k: 'R' }, { r: 5, c: 5, p: 0, k: 'R' }, { r: 1, c: 5, p: 1, k: 'R' }, { r: 5, c: 1, p: 1, k: 'R' },
          { r: 3, c: 2, p: 0, k: 'S' }, { r: 2, c: 4, p: 1, k: 'S' }, { r: 4, c: 4, p: 1, k: 'S', ghost: true },
        ],
      }),
      S: (svg) => miniBoard(svg, 5, {
        pieces: [{ r: 2, c: 2, p: 0, k: 'S' }],
        hedges: [[2, 3, 2, 4, 1]],
        dots: [[0, 2], [1, 2], [3, 2], [4, 2], [2, 0], [2, 1], [2, 3]].map(([r, c]) => ({ r, c, p: 0 })),
      }),
      R: (svg) => miniBoard(svg, 5, {
        pieces: [{ r: 2, c: 2, p: 1, k: 'R' }, { r: 2, c: 1, p: 2, k: 'S' }],
        hedges: [[2, 2, 1, 2, 0]],
        paths: [[[2, 2], [2, 3], [1, 3]], [[2, 2], [3, 2], [3, 1]], [[2, 2], [3, 2], [3, 3]]],
        dots: [[1, 3], [2, 3], [3, 1], [3, 2], [3, 3]].map(([r, c]) => ({ r, c, p: 1 })),
      }),
      plant: (svg) => miniBoard(svg, 5, {
        pieces: [{ r: 2, c: 2, p: 0, k: 'R' }],
        hedges: [[2, 2, 2, 3, 1], [1, 1, 2, 1, 2]],
        slots: [[2, 2, 1, 2, 0], [2, 2, 2, 1, 0], [2, 2, 3, 2, 0]],
        paths: [[[1, 1], [1, 2], [2, 2]]],
      }),
      end: (svg) => miniBoard(svg, 5, {
        pieces: [{ r: 0, c: 0, p: 0, k: 'S' }, { r: 3, c: 3, p: 1, k: 'R' }, { r: 4, c: 1, p: 1, k: 'S' }],
        hedges: [[0, 2, 0, 3, 0], [1, 2, 1, 3, 1], [1, 0, 2, 0, 0], [1, 1, 2, 1, 1], [1, 2, 2, 2, 0]],
        owned: [
          { p: 0, cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], label: [1, 1] },
          { p: 1, cells: [[0, 3], [0, 4], [1, 3], [1, 4], ...[2, 3, 4].flatMap((r) => [0, 1, 2, 3, 4].map((c) => [r, c]))], label: [2, 2] },
        ],
      }),
    };
    for (const svg of target.querySelectorAll('svg[data-mini]')) mini[svg.dataset.mini](svg);
  }
  fillRules($('rules-home'));
  fillRules($('rules-dlg-body'));

  // A sample game for the home page picture.
  function heroBoard() {
    const at = (n) => G.cellAt(+n[1] - 1, 'ABCDEFG'.indexOf(n[0]));
    const g = G.newGame(3, [0, 1, 2]);
    const place = { 0: ['B2', 'E5'], 1: ['F2', 'C6'], 2: ['D4', 'F6'] };
    g.pieces.forEach((pc) => { pc.c = at(place[pc.p][pc.k === 'S' ? 0 : 1]); });
    const hedges = [
      ['C1', 'D1', 0], ['C2', 'D2', 0], ['C3', 'D3', 2], ['A3', 'A4', 0], ['B3', 'B4', 1], ['C3', 'C4', 0],
      ['E2', 'E3', 1], ['F3', 'F2', 1], ['F4', 'G4', 2], ['D5', 'D6', 2], ['B5', 'C5', 1], ['E6', 'F6', 0],
      ['D4', 'E4', 2], ['E4', 'E5', 0], ['F5', 'F6', 2], ['B6', 'B7', 1], ['C6', 'C7', 1], ['G2', 'G3', 1],
    ];
    for (const [a, b, p] of hedges) g.walls[G.edgeBetween(at(a), at(b))] = p;
    g.cuts = [G.edgeBetween(at('D2'), at('E2'))];
    g.phase = 'move';
    g.turn = 2;
    g.moves = hedges.length;
    g.last = { type: 'move', p: 1, piece: 2, from: at('F4'), to: at('F2'), path: [at('F4'), at('F3'), at('F2')], cut: -1, wall: G.edgeBetween(at('F3'), at('F2')) };
    const hb = new Board($('hero-board'), { interactive: false });
    hb.setGame(g, { round: 1, animate: false });
    hb.plots.forEach((p) => { if (p.classList.contains('own')) p.classList.add('bloom'); });
  }
  heroBoard();

  // ---------- go ----------

  if (CODE_RE.test(decodeURIComponent(location.hash.slice(1)).trim().toUpperCase())) route();
  else showScreen('home');
}
