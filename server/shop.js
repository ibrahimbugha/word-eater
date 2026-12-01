// Added only by the server: login, prices, locked features and online play.
(() => {
  const A = window.ACCESS;
  const FREE = ['Learn', 'Flashcards', 'Unscramble', 'Match', 'List', 'Prices', 'Login'];
  const el = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const post = async (url, body) => {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
      return await r.json();
    } catch (e) { return { error: 'No connection. Check the internet and try again.' }; }
  };
  Object.assign(TITLES, { Prices: 'Prices', Login: 'Log in', Online: 'Play online' });
  let socket = null;

  const baseRender = render;
  render = function () {
    if (socket) { const s = socket; socket = null; s.onclose = null; s.close(); }
    const locked = (!A.full && mode && !FREE.includes(mode)) || (mode === 'Online' && !A.online);
    if (locked) mode = 'Prices';
    if (mode === 'Prices' || mode === 'Login' || mode === 'Online') {
      baseShell();
      return ({ Prices: prices, Login: login, Online: lobby })[mode]();
    }
    baseRender();
    if (!mode) addHomeButtons();
    if (mode === 'Match' && !A.full) demoMatch();
  };
  // draws the top bar for the new screens
  function baseShell() {
    const wanted = mode;
    mode = null;
    baseRender();
    mode = wanted;
    document.body.dataset.place = wanted === 'Online' ? 'match' : 'learn';
    el('top').innerHTML = `<div class="top"><button id="back">Back</button><h2>${TITLES[wanted]}</h2></div>`;
    el('back').onclick = () => go(null);
  }
  function button(menu, title, text, onclick) {
    const b = document.createElement('button');
    b.innerHTML = `<b>${title}</b><small>${text}</small>`;
    b.onclick = onclick;
    menu.append(b);
  }
  function addHomeButtons() {
    const menu = document.querySelector('.menu');
    if (!A.full) menu.querySelectorAll('[data-m]').forEach(b => { if (!FREE.includes(b.dataset.m)) b.querySelector('small').textContent = 'Locked. Part of the full game'; });
    button(menu, 'Play online', A.online ? 'Play a friend with a room code' : 'Locked', () => go(A.online ? 'Online' : 'Prices'));
    if (!A.full) button(menu, 'Get the full game', `You have the free demo: ${WORDS.length} words`, () => go('Prices'));
    if (A.user) button(menu, 'Log out', 'Signed in as ' + esc(A.user), async () => { const r = await post('/api/logout'); if (!r.error) location.reload(); });
    else button(menu, 'Log in', 'Already paid? Start here', () => go('Login'));
  }
  // demo: one Easy match against the computer; the rest shows the prices
  function demoMatch() {
    document.querySelectorAll('#game button').forEach(b => {
      if (b.dataset.l === 'Easy') return;
      b.textContent += ' (locked)';
      b.onclick = () => go('Prices');
    });
  }
  function prices() {
    show(`<div class="card"><div class="big">Unlock everything</div>
      <p><b>Full game</b><br>100 <bdi>ليرة</bdi> or 1 bronze</p>
      <p><b>Online add-on</b> (needs the full game)<br>75 <bdi>ليرة</bdi> or 1 bronze</p>
      <p><b>Both together</b><br>150 <bdi>ليرة</bdi>, or 1 bronze and 50 <bdi>ليرة</bdi></p></div>
      <p>Pay the owner in person at school. You will get a nickname and password. There is no payment inside the app.</p>
      ${A.user ? '<p>After paying, reload the page.</p><button class="go" id="re">Reload</button>' : '<button class="go" id="in">I have an account</button>'}`);
    if (A.user) el('re').onclick = () => location.reload(); else el('in').onclick = () => go('Login');
  }
  function login() {
    show(`<form id="login"><input id="name" aria-label="Nickname" placeholder="Nickname" autocomplete="username" autocapitalize="off"><input id="pass" type="password" aria-label="Password" placeholder="Password" autocomplete="current-password"><button class="go">Log in</button></form>
      <p id="msg" role="status"></p><p>Your account works on one device and browser. Log in only on your own device.</p>`);
    el('login').onsubmit = async e => {
      e.preventDefault();
      el('msg').textContent = 'Connecting. The first time can take about a minute.';
      const r = await post('/api/login', { name: el('name').value, password: el('pass').value });
      if (r.ok) location.reload(); else if (el('msg')) el('msg').textContent = r.error || 'Try again.';
    };
  }
  function lobby() {
    let n = 0;
    const note = text => { if (el('note')) el('note').textContent = text; };
    const tell = m => { if (socket && socket.readyState === 1) socket.send(JSON.stringify(m)); };
    const board = players => `<div class="score">${players.map(p => `<span>${esc(p.name)}: ${Number(p.score)}</span>`).join('')}</div>`;
    show(`<div class="card"><p>One friend makes a room. The other types its code.</p><button class="go" id="make" disabled>Make a room</button></div>
      <form id="join"><input id="code" aria-label="Room code" placeholder="Room code" inputmode="numeric" maxlength="6"><button class="go" id="jb" disabled>Join room</button></form><p id="note" role="status">Connecting…</p>`);
    el('make').onclick = () => tell({ type: 'create' });
    el('join').onsubmit = e => { e.preventDefault(); tell({ type: 'join', code: el('code').value.trim() }); };
    const ws = socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/online');
    ws.onopen = () => { el('make').disabled = el('jb').disabled = false; note(''); };
    const ended = text => {
      clearInterval(timer);
      show(`<div class="card"><p>${esc(text)}</p></div><button class="go" id="again">Back to online</button>`);
      el('again').onclick = () => go('Online');
    };
    ws.onclose = () => { if (socket === ws) { socket = null; if (!el('again')) ended('The connection closed. Check your internet and account.'); } };
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.type === 'room') show(`<div class="card"><p>Tell your friend this code</p><div class="big">${esc(m.code)}</div></div><p id="note" role="status">Waiting for your friend…</p>`);
      else if (m.type === 'error') note(m.text);
      else if (m.type === 'question') {
        n = m.n;
        show(`${board(m.players)}<p class="dim">Question ${Number(m.n)} of ${Number(m.of)}</p><div class="card">${m.kind === 'letters' ? tiles(esc(m.text)) : `<div class="ar">${esc(m.text)}</div>`}<div id="time"></div></div>
          <form id="f"><input id="a" aria-label="Your answer" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type your answer"><button class="go">Send</button></form><p id="msg" role="status"></p>`);
        el('f').onsubmit = ev => { ev.preventDefault(); if (el('a').value.trim()) tell({ type: 'answer', n, text: el('a').value }); el('a').value = ''; };
        el('a').focus();
        countdown(m.seconds, () => {});
      } else if (m.type === 'wrong') { sfx('bad'); if (el('msg')) el('msg').textContent = 'Not right. Try again.'; }
      else if (m.type === 'result') {
        clearInterval(timer);
        const mine = m.winner === A.user;
        sfx(mine ? 'ok' : 'bad');
        show(`${board(m.players)}<div class="card"><p>${m.winner ? (mine ? 'Your point!' : esc(m.winner) + ' got it first') : 'Time is up'}</p><div class="big">${esc(m.en)}</div><div class="ar">${esc(m.ar)}</div></div>`);
        say(m.en);
      } else if (m.type === 'over') {
        const [x, y] = m.players, top = x.score === y.score ? 'Draw!' : (x.score > y.score ? x : y).name + ' wins!';
        socket = null; ws.close(); sfx('win');
        show(`${board(m.players)}<div class="card"><div class="big">${esc(top)}</div></div><button class="go" id="again">Play again</button>`);
        el('again').onclick = () => go('Online');
      } else if (m.type === 'ended') { socket = null; ws.close(); ended(m.reason); }
    };
  }
  // if the owner locks or changes this account, an open page picks it up
  async function checkAccess() {
    if (!A.user || document.hidden) return;
    try {
      const r = await fetch('/api/me', { cache: 'no-store' });
      if (!r.ok) return;
      const now = await r.json();
      if (now.user !== A.user || now.full !== A.full || now.online !== A.online) location.reload();
    } catch (e) {}
  }
  setInterval(checkAccess, 60000);
  document.addEventListener('visibilitychange', checkAccess);
  render();
})();
