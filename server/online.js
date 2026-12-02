// Online match for 2 to 6 players. The server picks the questions, checks answers and decides who was first.
const { WebSocketServer } = require('ws');
const crypto = require('crypto');
const { WORDS, match, gradesOf } = require('./game');

const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function scramble(word) {
  const letters = word.toUpperCase().replace(/[^A-Z]/g, '').split('');
  let s;
  do s = shuffle(letters).join(''); while (s === letters.join(''));
  return s;
}

module.exports = function online(server, userFor, options = {}) {
  const SECONDS = options.seconds || 30, PAUSE = options.pause || 3500, COUNT = options.count || 10;
  const MAX = 6;
  const rooms = new Map();
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1000 });
  const send = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
  const all = (room, msg) => room.players.forEach(p => send(p, msg));
  const scores = room => room.players.map(p => ({ name: p.user, score: p.score, team: p.team }));
  // team points are kept on the room, so they stay when a teammate drops out
  const points = room => room.teams ? [...room.points] : null;
  const size = (room, team) => room.players.filter(p => p.team === team).length;
  const smaller = room => size(room, 1) < size(room, 0) ? 1 : 0;
  // teams must be the same size: 1 vs 1, 2 vs 2 or 3 vs 3
  const ready = room => room.players.length >= 2 && (!room.teams || size(room, 0) === size(room, 1));

  function close(room, reason) {
    clearTimeout(room.timer);
    rooms.delete(room.code);
    room.players.forEach(p => { p.room = null; if (reason) send(p, { type: 'ended', reason }); });
  }
  function ask(room) {
    if (room.i >= room.questions.length) { all(room, { type: 'over', players: scores(room), teams: points(room) }); return close(room); }
    const w = room.questions[room.i], shuffled = room.i % 2 === 0;
    room.open = true;
    all(room, { type: 'question', n: room.i + 1, of: room.questions.length, kind: shuffled ? 'letters' : 'meaning', text: shuffled ? scramble(w.en) : w.ar, seconds: SECONDS, players: scores(room), teams: points(room) });
    room.timer = setTimeout(() => resolve(room, null), SECONDS * 1000);
  }
  function resolve(room, winner) {
    if (!room.open) return;
    room.open = false;
    clearTimeout(room.timer);
    if (winner) winner.score++;
    if (winner && room.teams) room.points[winner.team]++;
    const w = room.questions[room.i++];
    all(room, { type: 'result', winner: winner ? winner.user : null, team: winner ? winner.team : null, en: w.en, ar: w.ar, players: scores(room), teams: points(room) });
    room.timer = setTimeout(() => ask(room), PAUSE);
  }
  function leave(ws) {
    const room = ws.room;
    if (!room) return;
    room.players = room.players.filter(p => p !== ws);
    ws.room = null;
    if (!room.players.length) return close(room);
    if (!room.started) return waiting(room);
    // a match goes on while at least two players are left
    if (room.players.length < 2) return close(room, 'The other player left.');
    if (room.teams && (!size(room, 0) || !size(room, 1))) return close(room, 'The other team left.');
    all(room, { type: 'left', name: ws.user, players: scores(room), teams: points(room) });
  }
  // the waiting room: everyone sees who is in; the first player in the list can start
  function waiting(room) {
    const players = room.players.map(p => p.user);
    room.players.forEach((p, i) => send(p, { type: 'room', code: room.code, players, host: i === 0, max: MAX,
      teams: room.teams ? room.players.map(x => x.team) : null, you: i, ready: ready(room) }));
  }

  server.on('upgrade', async (req, socket, head) => {
    try {
      let from = '';
      try { from = new URL(req.headers.origin).host; } catch (e) {}
      const user = req.url === '/online' && from === req.headers.host ? await userFor(req) : null;
      if (!user || !user.full_game || !user.online) { socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return; }
      wss.handleUpgrade(req, socket, head, ws => { ws.user = user.name; ws.req = req; wss.emit('connection', ws); });
    } catch (e) { socket.destroy(); }
  });

  // a ping keeps a quiet connection open and finds phones that dropped without saying goodbye
  const beat = setInterval(() => wss.clients.forEach(ws => {
    if (ws.alive === false) return ws.terminate();
    ws.alive = false;
    ws.ping();
  }), options.beat || 20000);
  server.on('close', () => clearInterval(beat));

  wss.on('connection', ws => {
    ws.alive = true;
    ws.on('pong', () => ws.alive = true);
    let recent = 0;
    const limit = setInterval(() => recent = 0, 1000);
    ws.on('close', () => { clearInterval(limit); leave(ws); });
    ws.on('error', () => {});
    ws.on('message', async raw => {
      if (++recent > 8) return;
      let m;
      try { m = JSON.parse(raw); } catch (e) { return; }
      if (!m || typeof m !== 'object') return;
      // access can be turned off by the admin at any time
      let user = null;
      try { user = await userFor(ws.req); }
      catch (e) { console.error(e.message); return send(ws, { type: 'error', text: 'Server problem. Try again.' }); }
      // the player may have gone while we were checking
      if (ws.readyState !== 1) return;
      if (!user || !user.online || !user.full_game) { leave(ws); ws.close(); return; }
      if (m.type === 'create' && !ws.room) {
        let code;
        do code = String(crypto.randomInt(100000, 1000000)); while (rooms.has(code));
        // a room plays one grade: the one the owner picked, if the owner has it
        const mine = gradesOf(user), grade = mine.includes(String(m.grade)) ? String(m.grade) : mine[mine.length - 1];
        const room = { code, grade, players: [ws], teams: false, points: [0, 0], started: false, i: 0, open: false, questions: shuffle(WORDS.filter(w => w.g === grade)).slice(0, COUNT) };
        room.timer = setTimeout(() => close(room, 'Nobody started the game. Make a new room.'), 10 * 60 * 1000);
        ws.score = 0; ws.team = 0; ws.room = room; rooms.set(code, room);
        waiting(room);
      } else if (m.type === 'join' && !ws.room) {
        const room = rooms.get(String(m.code));
        if (!room || room.started) return send(ws, { type: 'error', text: 'No open room has that code.' });
        if (room.players.length >= MAX) return send(ws, { type: 'error', text: 'That room is full.' });
        if (!gradesOf(user).includes(room.grade)) return send(ws, { type: 'error', text: 'This room plays a grade you do not own.' });
        if (room.players.some(p => p.user === ws.user)) return send(ws, { type: 'error', text: 'Each player needs their own account.' });
        ws.score = 0; ws.team = smaller(room); ws.room = room; room.players.push(ws);
        waiting(room);
      } else if (m.type === 'mode' && ws.room && !ws.room.started && ws.room.players[0] === ws) {
        ws.room.teams = m.teams === true;
        ws.room.players.forEach((p, i) => p.team = i % 2);
        waiting(ws.room);
      } else if (m.type === 'team' && ws.room && !ws.room.started && ws.room.teams && (m.team === 0 || m.team === 1)) {
        ws.team = m.team;
        waiting(ws.room);
      } else if (m.type === 'start' && ws.room && !ws.room.started && ws.room.players[0] === ws && ready(ws.room)) {
        clearTimeout(ws.room.timer);
        ws.room.started = true;
        ask(ws.room);
      } else if (m.type === 'answer' && ws.room && ws.room.open && m.n === ws.room.i + 1) {
        const w = match(String(m.text).slice(0, 60));
        if (w && w.en === ws.room.questions[ws.room.i].en) resolve(ws.room, ws);
        else send(ws, { type: 'wrong' });
      }
    });
  });

  return {
    kick(name, reason) {
      wss.clients.forEach(ws => {
        if (ws.user !== name) return;
        send(ws, { type: 'ended', reason });
        leave(ws);
        ws.close();
      });
    }
  };
};
