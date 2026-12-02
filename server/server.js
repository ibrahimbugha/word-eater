const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const makeDb = require('./db');
const { ROOT, pageFor } = require('./game');
const online = require('./online');

function createApp(env, options = {}) {
  const db = makeDb(env);
  // without a database nobody can create an account, so no paid account can ever be lost
  const demoOnly = env.DEMO_ONLY === '1' && !env.DATABASE_URL;
  const ADMIN = demoOnly ? '' : env.ADMIN_PASSWORD || '';
  if (ADMIN.length < 12) console.warn('ADMIN_PASSWORD is missing or shorter than 12 characters: the admin screen is off.');
  const secure = env.NODE_ENV === 'production' ? '; Secure' : '';
  const sha = s => crypto.createHash('sha256').update(s).digest('hex');
  const token = () => crypto.randomBytes(32).toString('hex');
  const scrypt = (pass, salt) => new Promise((ok, no) => crypto.scrypt(pass, salt, 32, (e, k) => e ? no(e) : ok(k)));
  const hash = async pass => { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + (await scrypt(pass, salt)).toString('hex'); };
  const verify = async (pass, stored) => { const [salt, key] = stored.split(':'); return crypto.timingSafeEqual(Buffer.from(key, 'hex'), await scrypt(pass, salt)); };
  const same = (a, b) => crypto.timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));

  // wrong passwords: 8 tries, then wait 10 minutes. Counted per visitor, so one person cannot block
  // someone else's login; a higher total per name still stops guessing from many addresses.
  const fails = new Map();
  const over = (key, max) => { const f = fails.get(key); return !!f && f.n >= max && Date.now() < f.until; };
  // the last address in the list is the one added by the host, so a visitor cannot fake it
  const visitor = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim();
  const blocked = (req, name) => over(name + ' ' + visitor(req), 8) || over(name, 60);
  const failed = (req, name) => { count(name + ' ' + visitor(req)); count(name); };
  const count = key => {
    if (fails.size > 5000) fails.clear();
    const f = fails.get(key);
    fails.set(key, f && Date.now() < f.until ? { n: f.n + 1, until: f.until } : { n: 1, until: Date.now() + 600000 });
  };

  const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(c => c.trim().split('=')).filter(p => p.length === 2));
  // Lax keeps players signed in when they open the game from a link in a chat app
  const cookie = (name, value, age) => `${name}=${value}; Path=/; HttpOnly; SameSite=${name === 'admin' ? 'Strict' : 'Lax'}; Max-Age=${age}${secure}`;
  const userFor = async req => {
    const c = cookies(req);
    if (!c.session || !c.device) return null;
    const u = await db.bySession(sha(c.session));
    return u && u.active && u.device === sha(c.device) ? u : null;
  };
  const GRADES = ['7', '8', '9'];
  // accounts made before grades existed bought the only list there was, Grade 9
  const gradesOf = u => !u || !u.full_game ? [] : (String(u.grades || '').split(',').filter(g => GRADES.includes(g)).sort().length ? String(u.grades).split(',').filter(g => GRADES.includes(g)).sort() : ['9']);
  const accessOf = u => ({ user: u ? u.name : null, full: gradesOf(u).length > 0, grades: gradesOf(u), online: !!(u && gradesOf(u).length && u.online) });
  const adminSessions = new Map();
  const isAdmin = req => adminSessions.get(sha(cookies(req).admin || '')) > Date.now();

  const send = (res, status, body, type = 'application/json', headers = {}) => {
    res.writeHead(status, { 'Content-Type': type + (/json|html|javascript/.test(type) ? '; charset=utf-8' : ''), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', ...headers });
    res.end(type === 'application/json' ? JSON.stringify(body) : body);
  };
  const readJson = req => new Promise((ok, no) => {
    if (!(req.headers['content-type'] || '').startsWith('application/json')) return no(new Error('bad request'));
    let text = '';
    req.on('data', d => { text += d; if (text.length > 4000) { no(new Error('too big')); req.destroy(); } });
    req.on('end', () => { try { ok(JSON.parse(text) || {}); } catch (e) { no(new Error('bad request')); } });
  });
  const NAME = /^[a-z0-9_-]{3,20}$/;
  const TYPES = { '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

  async function api(req, res, url) {
    const body = await readJson(req);
    if (demoOnly && url === '/api/login') return send(res, 503, { error: 'Accounts are not open yet. You can play the free demo.' });
    if (url === '/api/login') {
      const name = String(body.name || '').trim().toLowerCase(), pass = String(body.password || '').slice(0, 100);
      if (blocked(req, name)) return send(res, 429, { error: 'Too many tries. Wait 10 minutes.' });
      const user = NAME.test(name) ? await db.get(name) : null;
      if (!user || !(await verify(pass, user.pass))) { failed(req, name); return send(res, 401, { error: 'The name or password is wrong.' }); }
      if (!user.active) return send(res, 403, { error: 'This account is locked. Ask the owner.' });
      const device = /^[a-f0-9]{64}$/.test(cookies(req).device || '') ? cookies(req).device : token();
      const session = token();
      if (!(await db.claimDevice(name, sha(device), sha(session)))) return send(res, 403, { error: 'This account is used on another device. Ask the owner to reset it.' });
      fails.delete(name + ' ' + visitor(req));
      return send(res, 200, { ok: true }, 'application/json', { 'Set-Cookie': [cookie('device', device, 31536000), cookie('session', session, 2592000)] });
    }
    if (url === '/api/logout') {
      const user = await userFor(req);
      if (user) await db.update(user.name, { session: null });
      return send(res, 200, { ok: true }, 'application/json', { 'Set-Cookie': cookie('session', '', 0) });
    }
    if (url === '/api/admin/login') {
      if (blocked(req, '#admin')) return send(res, 429, { error: 'Too many tries. Wait 10 minutes.' });
      if (ADMIN.length < 12 || !same(String(body.password || ''), ADMIN)) { failed(req, '#admin'); return send(res, 401, { error: 'Wrong admin password.' }); }
      const session = token();
      adminSessions.set(sha(session), Date.now() + 3600000);
      return send(res, 200, { ok: true }, 'application/json', { 'Set-Cookie': cookie('admin', session, 3600) });
    }
    if (!url.startsWith('/api/admin/')) return send(res, 404, { error: 'Not found' });
    if (!isAdmin(req)) return send(res, 401, { error: 'Log in as admin.' });
    const name = String(body.name || '').trim().toLowerCase();
    if (url === '/api/admin/list') {
      return send(res, 200, { accounts: (await db.list()).map(u => ({ name: u.name, full: u.full_game, grades: gradesOf(u), online: u.online, active: u.active, device: !!u.device })) });
    }
    if (url === '/api/admin/create') {
      const pass = String(body.password || '');
      if (!NAME.test(name)) return send(res, 400, { error: 'Nickname: 3 to 20 English letters, numbers, - or _.' });
      if (pass.length < 6 || pass.length > 100) return send(res, 400, { error: 'Password: at least 6 characters.' });
      // online play is an add-on: it always needs at least one grade
      const grades = (Array.isArray(body.grades) ? body.grades : body.full ? ['9'] : []).filter(g => GRADES.includes(g)).sort(), extra = grades.length > 0 && !!body.online;
      if (!(await db.create(name, await hash(pass), grades.join(','), extra))) return send(res, 409, { error: 'That nickname is taken.' });
      return send(res, 200, { ok: true });
    }
    if (url === '/api/admin/change') {
      const user = await db.get(name);
      if (!user) return send(res, 404, { error: 'No such account.' });
      const change = {};
      if (body.action === 'grade' || body.action === 'full') {
        // one grade bought or taken away; with no grade left there is no online play either
        const g = body.action === 'full' ? '9' : String(body.grade || '');
        if (!GRADES.includes(g)) return send(res, 400, { error: 'Grade 7, 8 or 9.' });
        const have = gradesOf(user), next = (have.includes(g) ? have.filter(x => x !== g) : [...have, g]).sort();
        Object.assign(change, { grades: next.join(','), full_game: next.length > 0 }, next.length ? {} : { online: false });
        change.shrunk = next.length < have.length;
      }
      else if (body.action === 'online') { if (!user.full_game) return send(res, 400, { error: 'Give a grade first.' }); change.online = !user.online; }
      else if (body.action === 'active') Object.assign(change, { active: !user.active, session: null });
      else if (body.action === 'reset') Object.assign(change, { device: null, session: null });
      else if (body.action === 'password') {
        const pass = String(body.password || '');
        if (pass.length < 6 || pass.length > 100) return send(res, 400, { error: 'Password: at least 6 characters.' });
        Object.assign(change, { pass: await hash(pass), session: null });
      } else return send(res, 400, { error: 'Unknown action.' });
      const shrunk = change.shrunk;
      delete change.shrunk;
      await db.update(name, change);
      // anything that takes access away also removes the player from an online game right now
      if (change.session === null || change.full_game === false || change.online === false || shrunk) {
        live.kick(name, change.active === false ? 'Your account was locked. Ask the owner.' : 'Your account was changed. Reload the game.');
      }
      return send(res, 200, { ok: true });
    }
    return send(res, 404, { error: 'Not found' });
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = req.url.split('?')[0];
      if (url === '/health') return send(res, 200, { ok: true });
      if (req.method === 'POST') return await api(req, res, url);
      if (req.method !== 'GET') return send(res, 405, { error: 'Not allowed' });
      if (url === '/api/me') return send(res, 200, accessOf(await userFor(req)));
      if (url === '/') {
        return send(res, 200, pageFor(accessOf(await userFor(req))), 'text/html');
      }
      if (url === '/admin') return send(res, 200, fs.readFileSync(path.join(__dirname, 'admin.html')), 'text/html');
      if (url === '/shop.js' || url === '/admin.js') return send(res, 200, fs.readFileSync(path.join(__dirname, url.slice(1))), 'text/javascript');
      if (/^\/(icon-(192|512)\.png|manifest\.webmanifest|fonts\/[a-z0-9-]+\.woff2)$/.test(url)) {
        const file = path.join(ROOT, url);
        if (fs.existsSync(file)) return send(res, 200, fs.readFileSync(file), TYPES[path.extname(file)], { 'Cache-Control': 'public, max-age=86400' });
      }
      return send(res, 404, { error: 'Not found' });
    } catch (e) {
      const bad = e.message === 'bad request' || e.message === 'too big';
      if (!bad) console.error(e.message);
      if (!res.headersSent) send(res, bad ? 400 : 500, { error: bad ? 'Bad request' : 'Server problem. Try again.' });
    }
  });
  const live = online(server, userFor, options);
  return { server, db };
}

if (require.main === module) {
  const { server, db } = createApp(process.env);
  db.init().then(() => server.listen(process.env.PORT || 3000, () => console.log('Word Eater server is running')))
    .catch(e => { console.error('Database did not start:', e.message); process.exit(1); });
}
module.exports = createApp;
