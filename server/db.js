// All saved data: accounts. PostgreSQL in real use; memory only for local tests.
const FIELDS = ['pass', 'full_game', 'online', 'active', 'device', 'session'];

function memory() {
  const rows = new Map();
  return {
    init: async () => {},
    get: async name => rows.has(name) ? { ...rows.get(name) } : null,
    bySession: async s => { const r = [...rows.values()].find(r => r.session === s); return r ? { ...r } : null; },
    list: async () => [...rows.values()].map(r => ({ ...r })).sort((a, b) => a.name.localeCompare(b.name)),
    create: async (name, pass, full_game, online) => {
      if (rows.has(name)) return false;
      rows.set(name, { name, pass, full_game, online, active: true, device: null, session: null });
      return true;
    },
    update: async (name, change) => { const r = rows.get(name); if (r) Object.assign(r, change); return !!r; },
    // locks the account to a device only if it has none yet, or it is the same one
    claimDevice: async (name, device, session) => {
      const r = rows.get(name);
      if (!r || (r.device && r.device !== device)) return false;
      Object.assign(r, { device, session });
      return true;
    }
  };
}

function postgres(url) {
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString: url, ssl: /sslmode=require/.test(url) ? { rejectUnauthorized: true } : undefined });
  pool.on('error', e => console.error('database connection error', e.message));
  const q = (text, args) => pool.query(text, args);
  // table name is specific, so it never collides with another app's tables
  return {
    init: () => q(`CREATE TABLE IF NOT EXISTS word_eater_accounts (
      name text PRIMARY KEY, pass text NOT NULL, full_game boolean NOT NULL, online boolean NOT NULL,
      active boolean NOT NULL DEFAULT true, device text, session text UNIQUE)`),
    get: async name => (await q('SELECT * FROM word_eater_accounts WHERE name=$1', [name])).rows[0] || null,
    bySession: async s => (await q('SELECT * FROM word_eater_accounts WHERE session=$1', [s])).rows[0] || null,
    list: async () => (await q('SELECT * FROM word_eater_accounts ORDER BY name')).rows,
    create: async (name, pass, full, online) => (await q('INSERT INTO word_eater_accounts(name,pass,full_game,online) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING', [name, pass, full, online])).rowCount === 1,
    update: async (name, change) => {
      const keys = Object.keys(change).filter(k => FIELDS.includes(k));
      return (await q(`UPDATE word_eater_accounts SET ${keys.map((k, i) => `${k}=$${i + 2}`).join(',')} WHERE name=$1`, [name, ...keys.map(k => change[k])])).rowCount === 1;
    },
    claimDevice: async (name, device, session) => (await q('UPDATE word_eater_accounts SET device=$2, session=$3 WHERE name=$1 AND (device IS NULL OR device=$2)', [name, device, session])).rowCount === 1
  };
}

module.exports = env => {
  if (env.DATABASE_URL) return postgres(env.DATABASE_URL);
  // DEMO_ONLY: no database yet, so the server turns accounts off (see server.js)
  if (env.ALLOW_MEMORY === '1' || env.DEMO_ONLY === '1') return memory();
  throw new Error('DATABASE_URL is missing. Without a database, paid accounts would be lost on every restart.');
};
