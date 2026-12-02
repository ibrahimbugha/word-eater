const el = id => document.getElementById(id);
const msg = text => el('msg').textContent = text;
async function post(url, body) {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    return await r.json();
  } catch (e) { return { error: 'No connection. Try again.' }; }
}
async function load() {
  const r = await post('/api/admin/list');
  if (r.error) {
    // the admin session ended (after an hour, or a server restart): show the login box again
    el('enter').hidden = false;
    el('panel').hidden = true;
    return msg(r.error);
  }
  el('enter').hidden = true;
  el('panel').hidden = false;
  el('list').replaceChildren(...r.accounts.map(u => {
    const box = document.createElement('section');
    const title = document.createElement('p');
    title.textContent = `${u.name}: ${u.active ? '' : '🔒 LOCKED, '}grades ${u.grades.length ? u.grades.join(', ') : 'none'}, online ${u.online ? 'yes' : 'no'}, ${u.device ? 'device saved' : 'no device yet'}`;
    if (!u.active) box.className = 'locked';
    box.append(title);
    for (const [action, label] of [['active', u.active ? 'Lock account' : 'Unlock account'], ...['7', '8', '9'].map(g => ['grade:' + g, (u.grades.includes(g) ? 'Remove grade ' : 'Give grade ') + g]), ['online', u.online ? 'Remove online' : 'Give online'], ['reset', 'Reset device'], ['password', 'New password']]) {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = async () => {
        const body = { name: u.name, action: action.split(':')[0], grade: action.split(':')[1] };
        if (action === 'password') { body.password = prompt('New password for ' + u.name); if (!body.password) return; }
        else if (!confirm(label + ' for ' + u.name + '?')) return;
        const done = await post('/api/admin/change', body);
        msg(done.error || 'Saved.');
        load();
      };
      box.append(b);
    }
    return box;
  }));
}
el('enter').onsubmit = async e => {
  e.preventDefault();
  const r = await post('/api/admin/login', { password: el('adminpass').value });
  el('adminpass').value = '';
  if (r.error) return msg(r.error);
  msg('');
  load();
};
el('create').onsubmit = async e => {
  e.preventDefault();
  const r = await post('/api/admin/create', { name: el('name').value, password: el('pass').value, grades: ['7', '8', '9'].filter(g => el('grade' + g).checked), online: el('online').checked });
  msg(r.error || 'Account created.');
  if (!r.error) { e.target.reset(); load(); }
};
load().then(() => { if (el('panel').hidden) msg(''); });
