// Added only by the server: login, prices, locked features and online play.
(() => {
  const A = window.ACCESS;
  const FREE = ['Teacher', 'Learn', 'Flashcards', 'Unscramble', 'Match', 'List', 'Prices', 'Login'];
  const el = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const post = async (url, body) => {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
      return await r.json();
    } catch (e) { return { error: 'No connection. Check the internet and try again.' }; }
  };
  Object.assign(TITLES, { Prices: ['النسخة برو ⭐', 'Pro version ⭐'], Login: ['تسجيل الدخول', 'Log in'], Online: ['اللعب أونلاين', 'Play online'] });
  // the server answers in English; this shows the same message in Arabic
  const SERVER_AR = {
    'This room plays a grade you do not own.': 'هذه الغرفة تلعب بصف لم تشتره.',
    'Accounts are not open yet. You can play the free demo.': 'الحسابات لم تفتح بعد. يمكنك لعب النسخة المجانية.',
    'Too many tries. Wait 10 minutes.': 'محاولات كثيرة. انتظر 10 دقائق.',
    'The name or password is wrong.': 'الاسم أو كلمة السر غير صحيحة.',
    'This account is locked. Ask the owner.': 'هذا الحساب مقفل. تواصل مع صاحب اللعبة.',
    'This account is used on another device. Ask the owner to reset it.': 'هذا الحساب مستخدم على جهاز آخر. اطلب من صاحب اللعبة إعادة ضبطه.',
    'Your account was locked. Ask the owner.': 'تم قفل حسابك. تواصل مع صاحب اللعبة.',
    'Your account was changed. Reload the game.': 'تغيّر حسابك. أعد تحميل اللعبة.',
    'Server problem. Try again.': 'مشكلة في الخادم. حاول مجدداً.',
    'The other player left.': 'خرج اللاعب الآخر.',
    'Nobody started the game. Make a new room.': 'لم تبدأ اللعبة. أنشئ غرفة جديدة.',
    'That room is full.': 'الغرفة ممتلئة.',
    'The other team left.': 'خرج الفريق الآخر.',
    'No open room has that code.': 'لا توجد غرفة مفتوحة بهذا الرمز.',
    'Each player needs their own account.': 'كل لاعب يحتاج إلى حسابه الخاص.',
    'No connection. Check the internet and try again.': 'لا يوجد اتصال. تأكد من الإنترنت وحاول مجدداً.'
  };
  const told = text => lang === 'ar' && Object.hasOwn(SERVER_AR, text) ? SERVER_AR[text] : text;
  let socket = null;

  const baseRender = render;
  render = function () {
    if (socket) { const s = socket; socket = null; s.onclose = null; s.close(); }
    const locked = (!A.full && mode && !FREE.includes(mode)) || (mode === 'Online' && !A.online);
    if (locked) mode = 'Prices';
    if (mode === 'Prices' || mode === 'Login' || mode === 'Online') {
      baseShell();
      ({ Prices: prices, Login: login, Online: lobby })[mode]();
      return nag();
    }
    baseRender();
    if (!mode) addHomeButtons();
    if (mode === 'Match' && !A.full) demoMatch();
    nag();
  };
  // draws the top bar for the new screens
  function baseShell() {
    const wanted = mode;
    mode = null;
    baseRender();
    mode = wanted;
    document.body.dataset.place = wanted === 'Online' ? 'match' : 'learn';
    el('top').innerHTML = `<div class="top"><button id="back">${T('رجوع', 'Back')}</button><h2>${T(...TITLES[wanted])}</h2></div>`;
    el('back').onclick = () => go(null);
  }
  const slogan = () => T('اشترك واستعمله واضمن فوزك 🏆', 'Subscribe, use it and secure your win 🏆');
  const proBadge = () => `<span class="badge">🔒 ${T('برو', 'PRO')}</span>`;
  function button(menu, cls, icon, title, text, onclick) {
    const b = document.createElement('button');
    b.className = cls;
    b.innerHTML = `<span class="ico" aria-hidden="true">${icon}</span><span class="txt"><b>${title}</b><small>${text}</small></span>`;
    b.onclick = onclick;
    menu.append(b);
  }
  function addHomeButtons() {
    const menu = document.querySelector('.menu');
    if (!A.full) menu.querySelectorAll('[data-m]').forEach(b => { if (!FREE.includes(b.dataset.m)) b.querySelector('small').innerHTML = proBadge(); });
    if (!A.full) {
      button(menu, 'pro', '👑', T('احصل على برو', 'Get Pro'), `<strong>${slogan()}</strong><br>` + T(`عندك ${WORDS.length} كلمات فقط من ${A.total}`, `You only have ${WORDS.length} of ${A.total} words`), () => go('Prices'));
      menu.prepend(menu.lastChild);
    }
    button(menu, 'c3', '🌍', T('العب أونلاين', 'Play online'), A.online ? T('حتى 6 لاعبين برمز غرفة', 'Up to 6 players with a room code') : proBadge(), () => go(A.online ? 'Online' : 'Prices'));
    if (A.user) button(menu, '', '👋', T('تسجيل الخروج', 'Log out'), T('أنت: ', 'Signed in as ') + `<bdi>${esc(A.user)}</bdi>`, async () => { const r = await post('/api/logout'); if (!r.error) location.reload(); });
    else button(menu, '', '🔑', T('تسجيل الدخول', 'Log in'), T('اشتريت؟ ادخل من هنا', 'Already paid? Start here'), () => go('Login'));
  }
  // demo: one Easy match against the computer; the rest shows the prices
  function demoMatch() {
    document.querySelectorAll('#game button').forEach(b => {
      if (b.dataset.l === 'Easy') return;
      b.textContent += ' 🔒';
      b.onclick = () => go('Prices');
    });
  }
  // ---- demo reminders: a bar on game screens, and a popup after a game ----
  let played = false;
  function nag() {
    el('probar')?.remove();
    el('propop')?.remove();
    if (A.full || mode === 'Prices' || mode === 'Login') return;
    if (!mode) {
      if (played) { played = false; popup(); }
      return;
    }
    played = true;
    const bar = document.createElement('button');
    bar.id = 'probar';
    bar.innerHTML = `<b>👑 ${slogan()}</b><br><small>` + T(`${WORDS.length} من ${A.total} كلمة فقط · احصل على برو`, `Only ${WORDS.length} of ${A.total} words · Get Pro`) + '</small>';
    bar.onclick = () => go('Prices');
    document.body.append(bar);
  }
  function popup() {
    if (A.full || el('propop')) return;
    const box = document.createElement('dialog');
    box.id = 'propop';
    box.innerHTML = `<div class="crown" aria-hidden="true">👑</div><h2>${slogan()}</h2>
      <p>${T(`هذه ${WORDS.length} كلمات فقط! مع برو تحصل على كل الـ ${A.total} كلمة وكل الألعاب.`, `That was only ${WORDS.length} words! Pro gives you all ${A.total} words and every game.`)}</p>
      <button class="go" id="buy">${T('أريد برو ⭐', 'I want Pro ⭐')}</button><button id="later">${T('لاحقاً', 'Later')}</button>`;
    document.body.append(box);
    box.querySelector('#later').onclick = () => box.remove();
    box.querySelector('#buy').onclick = () => { box.remove(); played = false; go('Prices'); };
    box.addEventListener('close', () => box.remove());
    box.showModal();
  }
  if (!A.full) {
    // a finished round shows a "play again" button: that is the moment to show the popup
    let ended = false;
    new MutationObserver(() => {
      const now = !!el('again');
      if (now && !ended) setTimeout(() => { if (el('again')) popup(); }, 1200);
      ended = now;
    }).observe(el('game'), { childList: true, subtree: true });
  }
  function prices() {
    const row = (name, price, tag) => `<div class="plan${tag ? ' best' : ''}">${tag ? `<span class="badge">${tag}</span>` : ''}<b>${name}</b><span>${price}</span></div>`;
    show(`<div class="card"><div class="big">${T('افتح كل شيء 🚀', 'Unlock everything 🚀')}</div><p><b>${slogan()}</b></p>
      <p>${T(`✅ كل الـ ${A.total} كلمة<br>✅ كل الألعاب والمستويات<br>✅ الجرس وفريق ضد فريق`, `✅ All ${A.total} words<br>✅ Every game and level<br>✅ Buzzer and team vs team`)}</p>
      ${row(T('برو + أونلاين', 'Pro + Online'), T('150 ليرة، أو 1 برونز و50 ليرة', '150 <bdi>ليرة</bdi>, or 1 bronze and 50 <bdi>ليرة</bdi>'))}
      ${row(T('برو', 'Pro'), T('100 ليرة أو 1 برونز', '100 <bdi>ليرة</bdi> or 1 bronze'))}
      ${row(T('إضافة الأونلاين (تحتاج برو)', 'Online add-on (needs Pro)'), T('75 ليرة أو 1 برونز', '75 <bdi>ليرة</bdi> or 1 bronze'))}
      <h2>${T('للفرق 👥', 'For teams 👥')}</h2>
      ${row(T('اشتراك الفريق: من 4 إلى 6 حسابات برو', 'Team plan: 4 to 6 Pro accounts'), T('300 ليرة أو 3 برونز', '300 <bdi>ليرة</bdi> or 3 bronze'), T('الأوفر للفريق 🔥', 'Best for teams 🔥'))}
      ${row(T('الأونلاين لكل الفريق (إضافة على اشتراك الفريق)', 'Online for the whole team (added to the team plan)'), T('100 ليرة إضافية', '100 <bdi>ليرة</bdi> extra'))}</div>
      <p>${T('ادفع لصاحب اللعبة في المدرسة، فيعطيك اسماً وكلمة سر. لا يوجد دفع داخل التطبيق.', 'Pay the owner in person at school. You will get a nickname and password. There is no payment inside the app.')}</p>
      ${A.user ? `<p>${T('بعد الدفع أعد تحميل الصفحة.', 'After paying, reload the page.')}</p><button class="go" id="re">${T('إعادة التحميل', 'Reload')}</button>` : `<button class="go" id="in">${T('عندي حساب', 'I have an account')}</button>`}`);
    if (A.user) el('re').onclick = () => location.reload(); else el('in').onclick = () => go('Login');
  }
  function login() {
    show(`<form id="login"><input id="name" aria-label="${T('اسم الحساب', 'Nickname')}" placeholder="${T('اسم الحساب', 'Nickname')}" autocomplete="username" autocapitalize="off"><input id="pass" type="password" aria-label="${T('كلمة السر', 'Password')}" placeholder="${T('كلمة السر', 'Password')}" autocomplete="current-password"><button class="go" id="enterbtn">${T('دخول', 'Log in')}</button><button type="button" id="peek">${T('👁️ أظهر كلمة السر', '👁️ Show password')}</button></form>
      <p id="msg" role="status"></p><p>${T('حسابك يعمل على جهاز ومتصفح واحد. سجّل الدخول على جهازك أنت فقط.', 'Your account works on one device and browser. Log in only on your own device.')}</p>`);
    el('peek').onclick = () => {
      const hidden = el('pass').type === 'password';
      el('pass').type = hidden ? 'text' : 'password';
      el('peek').textContent = hidden ? T('🙈 أخفِ كلمة السر', '🙈 Hide password') : T('👁️ أظهر كلمة السر', '👁️ Show password');
    };
    el('login').onsubmit = async e => {
      e.preventDefault();
      el('msg').textContent = T('جارٍ الاتصال. قد تستغرق المرة الأولى دقيقة.', 'Connecting. The first time can take about a minute.');
      const send = el('enterbtn');
      send.disabled = true;
      const r = await post('/api/login', { name: el('name').value, password: el('pass').value });
      send.disabled = false;
      if (r.ok) location.reload(); else if (el('msg')) el('msg').textContent = told(r.error || 'Server problem. Try again.');
    };
  }
  function lobby() {
    let n = 0;
    const note = text => { if (el('note')) el('note').textContent = text; };
    const tell = m => { if (socket && socket.readyState === 1) socket.send(JSON.stringify(m)); };
    const TEAMS = [['🔵', 'الفريق الأزرق', 'Blue team'], ['🔴', 'الفريق الأحمر', 'Red team']];
    const teamName = i => `${TEAMS[i][0]} ${T(TEAMS[i][1], TEAMS[i][2])}`;
    // teams is [blue points, red points], or null when everyone plays alone
    const board = (players, teams) => teams
      ? `<div class="score teams">${teams.map((points, i) => `<span><b>${teamName(i)}: ${Number(points)}</b><small>${players.filter(p => p.team === i).map(p => `<bdi>${esc(p.name)}</bdi>: ${Number(p.score)}`).join('<br>')}</small></span>`).join('')}</div>`
      : `<div class="score">${players.map(p => `<span>${esc(p.name)}: ${Number(p.score)}</span>`).join('')}</div>`;
    // the waiting room: one list of players, or one list for each team
    const person = (m, p, i) => `<p>${i ? '👤' : '👑'} <bdi>${esc(p)}</bdi></p>`;
    const roster = m => {
      const header = (title, count) => `<header><h2>${title}</h2><b dir="ltr">${count}</b></header>`;
      if (!m.teams) return `<div class="group">${header(T('اللاعبون', 'Players'), `${m.players.length}/${Number(m.max)}`)}${m.players.map((p, i) => person(m, p, i)).join('')}</div>`;
      return TEAMS.map((x, t) => `<div class="group">${header(teamName(t), m.teams.filter(v => v === t).length)}${m.players.map((p, i) => m.teams[i] === t ? person(m, p, i) : '').join('')}
        ${m.teams[m.you] === t ? '' : `<button class="join" data-team="${t}">${T('انتقل إلى هذا الفريق', 'Move to this team')}</button>`}</div>`).join('');
    };
    show(`<div class="card"><p>${T('واحد ينشئ غرفة، والبقية يكتبون رمزها. من 2 إلى 6 لاعبين.', 'One player makes a room. The others type its code. 2 to 6 players.')}</p><button class="go" id="make" disabled>${T('أنشئ غرفة', 'Make a room')}</button></div>
      <form id="join"><input id="code" aria-label="${T('رمز الغرفة', 'Room code')}" placeholder="${T('رمز الغرفة', 'Room code')}" inputmode="numeric" maxlength="6"><button class="go" id="jb" disabled>${T('ادخل الغرفة', 'Join room')}</button></form><p id="note" role="status">${T('جارٍ الاتصال…', 'Connecting…')}</p>`);
    el('make').onclick = () => tell({ type: 'create', grade: typeof curGrade === 'string' ? curGrade : '' });
    el('join').onsubmit = e => { e.preventDefault(); tell({ type: 'join', code: el('code').value.trim() }); };
    const ws = socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/online');
    ws.onopen = () => { el('make').disabled = el('jb').disabled = false; note(''); };
    const ended = text => {
      clearInterval(timer);
      show(`<div class="card"><p>${esc(told(text))}</p></div><button class="go" id="again">${T('ارجع للأونلاين', 'Back to online')}</button>`);
      el('again').onclick = () => go('Online');
    };
    ws.onclose = () => { if (socket === ws) { socket = null; if (!el('again')) ended(T('انقطع الاتصال. تأكد من الإنترنت ومن حسابك.', 'The connection closed. Check your internet and account.')); } };
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.type === 'room') {
        show(`<div class="card"><p>${T('أعطِ أصحابك هذا الرمز', 'Give your friends this code')}</p><div class="big">${esc(m.code)}</div></div><button class="go" id="copy">${T('📋 انسخ الرمز', 'Copy the code')}</button>
          ${m.host ? `<div class="modes"><button data-mode="0" aria-pressed="${!m.teams}">${T('👤 كل لاعب لنفسه', 'Everyone alone')}</button><button data-mode="1" aria-pressed="${!!m.teams}">${T('👥 فريقين', 'Two teams')}</button></div>` : ''}
          ${roster(m)}
          ${m.host ? `<button class="go" id="startgame" ${m.ready ? '' : 'disabled'}>${T('▶️ ابدأ اللعبة', 'Start the game')}</button>` : ''}
          <p id="note" role="status">${m.players.length < 2 ? T('بانتظار أصحابك…', 'Waiting for your friends…') : !m.ready ? T('يجب أن يتساوى الفريقان، مثلاً 3 ضد 3.', 'Both teams need the same number of players, like 3 vs 3.') : m.host ? T('ابدأ عندما يدخل الجميع.', 'Start when everyone is in.') : T('بانتظار صاحب الغرفة ليبدأ…', 'Waiting for the room owner to start…')}</p>`);
        document.querySelectorAll('[data-mode]').forEach(x => x.onclick = () => tell({ type: 'mode', teams: x.dataset.mode === '1' }));
        document.querySelectorAll('[data-team]').forEach(x => x.onclick = () => tell({ type: 'team', team: Number(x.dataset.team) }));
        el('copy').onclick = async () => {
          try { await navigator.clipboard.writeText(String(m.code)); el('copy').textContent = T('✅ تم النسخ', '✅ Copied'); }
          catch (e) { el('copy').textContent = T('انسخ الرمز يدوياً', 'Copy it by hand'); }
        };
        if (m.host) el('startgame').onclick = () => tell({ type: 'start' });
      }
      else if (m.type === 'left') {
        const scoreboard = document.querySelector('#game .score');
        if (scoreboard) scoreboard.outerHTML = board(m.players, m.teams);
        if (el('msg')) el('msg').textContent = T('خرج لاعب: ', 'A player left: ') + m.name;
      }
      else if (m.type === 'error') note(told(m.text));
      else if (m.type === 'question') {
        n = m.n;
        show(`${board(m.players, m.teams)}<p class="dim">${T('سؤال', 'Question')} ${Number(m.n)} ${T('من', 'of')} ${Number(m.of)}</p><div class="card">${m.kind === 'letters' ? tiles(esc(m.text)) : `<div class="ar">${esc(m.text)}</div>`}<div id="time"></div></div>
          <form id="f"><input id="a" aria-label="${T('إجابتك', 'Your answer')}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${T('اكتب إجابتك بالإنكليزية', 'Type your answer')}"><button class="go">${T('أرسل', 'Send')}</button></form><p id="msg" role="status"></p>`);
        el('f').onsubmit = ev => { ev.preventDefault(); if (el('a').value.trim()) tell({ type: 'answer', n, text: el('a').value }); el('a').value = ''; };
        el('a').focus();
        countdown(m.seconds, () => {});
      } else if (m.type === 'wrong') { sfx('bad'); if (el('msg')) el('msg').textContent = T('غير صحيحة. حاول مجدداً.', 'Not right. Try again.'); }
      else if (m.type === 'result') {
        clearInterval(timer);
        const mine = m.winner === A.user;
        // in a team game a teammate's point is good news too
        const me = m.players.find(p => p.name === A.user), ours = !!(m.teams && m.winner && me && m.team === me.team);
        sfx(mine || ours ? 'ok' : 'bad');
        const who = `<bdi>${esc(m.winner || '')}</bdi>`;
        const line = !m.winner ? T('انتهى الوقت', 'Time is up') : mine ? T('النقطة لك! 🎯', 'Your point!') : ours ? T('نقطة لفريقك! 🎯 ', 'Point for your team! ') + who
          : T('سبقك ', '') + who + T('', ' got it first');
        show(`${board(m.players, m.teams)}<div class="card"><p>${line}</p><div class="big">${esc(m.en)}</div><div class="ar">${esc(m.ar)}</div></div>`);
        say(m.en);
      } else if (m.type === 'over') {
        const ranked = [...m.players].sort((x, y) => y.score - x.score);
        const winners = ranked.filter(p => p.score === ranked[0].score);
        let top = winners.length > 1 ? T('تعادل!', 'Draw!') : T('الفائز: ', '') + ranked[0].name + T(' 🏆', ' wins!');
        if (m.teams) top = m.teams[0] === m.teams[1] ? T('تعادل!', 'Draw!') : T('الفائز: ', '') + teamName(m.teams[0] > m.teams[1] ? 0 : 1) + T(' 🏆', ' wins!');
        socket = null; ws.close(); sfx('win');
        show(`${board(ranked, m.teams)}<div class="card"><div class="big">${esc(top)}</div></div><button class="go" id="again">${T('العب مجدداً', 'Play again')}</button>`);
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
      if (now.user !== A.user || now.full !== A.full || now.online !== A.online || String(now.grades) !== String(A.grades)) location.reload();
    } catch (e) {}
  }
  document.head.insertAdjacentHTML('beforeend', `<style>
.menu .pro{background:linear-gradient(120deg,#fff0b8,#ffc93c,#ff9f43);color:#1d1a2b;animation:glow 1.8s ease-in-out infinite alternate}
@keyframes glow{to{box-shadow:0 5px 0 #8d6420,0 0 24px #ffc93c}}
#probar{position:fixed;inset-inline:8px;bottom:8px;max-width:504px;margin:auto;z-index:5;background:linear-gradient(120deg,#ffd76a,#ff9f43);color:#1d1a2b;box-shadow:0 6px 18px #000a;font-size:.85rem;line-height:1.35;padding:6px 8px;min-height:0}
body:has(#probar) main{padding-bottom:110px}
#propop{max-width:min(360px,calc(100vw - 32px));border:0;border-radius:22px;padding:22px 18px;text-align:center;background:#fff7e0;color:#1d1a2b;box-shadow:0 20px 60px #000c}
#propop::backdrop{background:#000a}#propop .crown{font-size:3.4rem}#propop button{display:block;width:100%;margin:8px 0}#propop #later{background:#0001;color:#1d1a2b;box-shadow:none}
.modes{display:flex;gap:8px;margin-top:14px}.modes button{flex:1}.modes [aria-pressed="true"]{outline:3px solid #ffd76a}.modes [aria-pressed="false"]{opacity:.65}
.group .join{width:100%;margin-top:6px}
.score.teams span{min-width:130px}.score.teams small{display:block;margin-top:4px;font-weight:400;line-height:1.5}
.plan{display:flex;flex-direction:column;align-items:center;gap:2px;border:2px solid #b99f6e;border-radius:14px;padding:10px;margin:10px 0}
.plan.best{border-color:#e08a1e;background:#ffedb8}.plan b{font-size:1.15rem}
@media (prefers-reduced-motion:reduce){.menu .pro{animation:none}}
</style>`);
  setInterval(checkAccess, 60000);
  document.addEventListener('visibilitychange', checkAccess);
  render();
})();
