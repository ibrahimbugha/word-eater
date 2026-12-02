// Owner panel for Word Eater. Text is always set as text (never html). Same look as the Mafia game panel.
const $ = id => document.getElementById(id);
const GRADES = ['7', '8', '9'];
let ACCOUNTS = [];
function h(tag, a, ...kids) {
  const e = document.createElement(tag);
  if (a) for (const [k, v] of Object.entries(a)) { if (v == null || v === false) continue; if (k === 'cls') e.className = v; else if (k.startsWith('on')) e[k] = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); }
  kids.flat(9).forEach(c => { if (c == null || c === false) return; e.append(c instanceof Node ? c : document.createTextNode(String(c))); });
  return e;
}
function toast(m, bad) { const t = $('toast'); t.textContent = m; t.className = 'on' + (bad ? ' err' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = ''; }, 2600); }
// the server answers in English: show the common ones in Arabic
const AR = {
  'Wrong admin password.': 'كلمة مرور المشرف خاطئة.', 'Too many tries. Wait 10 minutes.': 'محاولات كثيرة. انتظر 10 دقائق.',
  'Log in as admin.': 'سجّل الدخول كمشرف.', 'That nickname is taken.': 'هذا الاسم مستخدم.',
  'Nickname: 3 to 20 English letters, numbers, - or _.': 'الاسم: من 3 إلى 20 حرفاً إنجليزياً أو رقماً أو - أو _.',
  'Password: at least 6 characters.': 'كلمة السر: 6 أحرف على الأقل.', 'No connection. Try again.': 'لا يوجد اتصال. حاول مجدداً.',
  'Give a grade first.': 'أعطِ صفاً أولاً.', 'No such account.': 'لا يوجد هذا الحساب.'
};
const say = e => AR[e] || e;
async function post(url, body) {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    return await r.json();
  } catch (e) { return { error: 'No connection. Try again.' }; }
}
const hue = s => { let x = 0; for (const c of String(s)) x = (x * 31 + c.codePointAt(0)) % 360; return x; };
const randomPass = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint32Array(8)); return Array.from(b, n => a[n % a.length]).join(''); };
// the message the owner sends to a friend (the password is only known now, the server keeps just a hash)
const loginText = (name, pass, grades, online) => `أهلاً! حسابك في لعبة آكل الكلمات 🍽️\nالرابط: ${location.origin}\nاسم المستخدم: ${name}\nكلمة السر: ${pass}\nالصفوف: ${grades.length ? grades.join('، ') : 'لا يوجد'}${online ? '\nاللعب أونلاين: مفعّل' : ''}\nملاحظة: الحساب يعمل على جهاز واحد فقط.`;
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('✓ تم النسخ'); }
  catch (e) { toast('لم يتم النسخ. انسخ يدوياً.', true); }
}
function dialog(...kids) {
  const ov = h('div', { cls: 'ov', role: 'dialog', 'aria-modal': 'true' }, h('div', { cls: 'dlg' }, kids));
  ov.onclick = e => { if (e.target === ov) close(); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
  document.addEventListener('keydown', onKey);
  document.body.append(ov);
  ov.close = close;
  return ov;
}
function confirmBox(text, yes, danger) {
  return new Promise(res => {
    const d = dialog(h('p', null, text), h('div', { cls: 'row' },
      h('button', { cls: danger ? 'del' : 'pri', onclick: () => { d.close(); res(true); } }, yes),
      h('button', { cls: 'ghost', onclick: () => { d.close(); res(false); } }, 'إلغاء')));
  });
}
async function change(body, ok) {
  const r = await post('/api/admin/change', body);
  if (r.error) { toast('✕ ' + say(r.error), true); return false; }
  toast('✓ ' + ok); await load(); return true;
}
function stats(list) {
  const cells = [['الحسابات', list.length, 'lead'], ['اشتروا صفاً', list.filter(u => u.grades.length).length], ['أونلاين', list.filter(u => u.online).length], ['مقفلة', list.filter(u => !u.active).length]];
  $('kpi').replaceChildren(...cells.map(([l, n, c]) => h('div', null, h('small', null, l), h('b', { cls: c }, n))));
}
function row(u) {
  return h('button', { cls: 'it', type: 'button', onclick: () => open(u.name) },
    h('span', { cls: 'av', style: '--h:' + hue(u.name) }, u.name[0]),
    h('span', { cls: 'tx' },
      h('span', { cls: 'l1' }, h('b', null, u.name),
        u.grades.map(g => h('span', { cls: 'pill g' }, 'صف ' + g)),
        u.online && h('span', { cls: 'pill k' }, 'أونلاين'),
        !u.active && h('span', { cls: 'pill r' }, '🔒 مقفل')),
      h('span', { cls: 'l2' }, u.device ? 'جهاز محفوظ' : 'لا يوجد جهاز بعد')));
}
function render() {
  const q = $('find').value.trim().toLowerCase();
  const shown = ACCOUNTS.filter(u => u.name.includes(q));
  $('list').replaceChildren(...(shown.length ? shown.map(row) : [h('div', { cls: 'empty' }, ACCOUNTS.length ? 'لا نتائج.' : 'لا توجد حسابات بعد. اضغط «حساب جديد».')]));
}
// one account: grades, online, lock, device, password
function open(name) {
  const u = ACCOUNTS.find(x => x.name === name);
  if (!u) return;
  const d = dialog(
    h('h3', { dir: 'ltr', style: 'text-align:start' }, u.name),
    h('p', { cls: 'dim' }, 'اضغط صفاً لإعطائه أو سحبه:'),
    h('div', { cls: 'chips' }, GRADES.map(g => h('button', { type: 'button', cls: u.grades.includes(g) ? 'on' : '', onclick: async () => {
      if (u.grades.includes(g) && !(await confirmBox('سحب الصف ' + g + ' من ' + u.name + '؟', 'سحب', true))) return;
      if (await change({ name: u.name, action: 'grade', grade: g }, u.grades.includes(g) ? 'سُحب الصف ' + g : 'أُعطي الصف ' + g)) d.close();
    } }, (u.grades.includes(g) ? '✓ ' : '') + 'صف ' + g))),
    h('div', { cls: 'act' },
      h('button', { cls: u.online ? 'okb' : '', disabled: !u.grades.length, onclick: async () => { if (await change({ name: u.name, action: 'online' }, u.online ? 'أُلغي الأونلاين' : 'فُعّل الأونلاين')) d.close(); } }, u.online ? '🌐 أونلاين: مفعّل' : '🌐 أونلاين: غير مفعّل'),
      h('button', { cls: u.active ? '' : 'del', onclick: async () => { if (u.active && !(await confirmBox('قفل حساب ' + u.name + '؟ سيخرج من أي لعبة الآن.', 'قفل', true))) return; if (await change({ name: u.name, action: 'active' }, u.active ? 'تم القفل' : 'فُتح الحساب')) d.close(); } }, u.active ? '🔒 قفل الحساب' : '🔓 فتح الحساب'),
      h('button', { disabled: !u.device, onclick: async () => { if (!(await confirmBox('إعادة ضبط جهاز ' + u.name + '؟ يستطيع تسجيل الدخول من جهاز جديد.', 'إعادة ضبط'))) return; if (await change({ name: u.name, action: 'reset' }, 'أُعيد ضبط الجهاز')) d.close(); } }, '📱 إعادة ضبط الجهاز'),
      h('button', { onclick: () => { d.close(); newPassword(u); } }, '🔑 كلمة سر جديدة')),
    h('button', { cls: 'ghost', style: 'width:100%', onclick: () => d.close() }, 'إغلاق'));
}
function newPassword(u) {
  const input = h('input', { dir: 'ltr', value: randomPass(), autocomplete: 'off', 'aria-label': 'New password' });
  const d = dialog(h('h3', { dir: 'ltr', style: 'text-align:start' }, u.name), h('span', { cls: 'lbl' }, 'كلمة السر الجديدة'),
    h('div', { cls: 'row' }, input, h('button', { type: 'button', onclick: () => { input.value = randomPass(); } }, '🎲')),
    h('div', { cls: 'row', style: 'margin-top:10px' },
      h('button', { cls: 'pri', onclick: async () => {
        if (input.value.length < 6) return toast('✕ ' + say('Password: at least 6 characters.'), true);
        if (await change({ name: u.name, action: 'password', password: input.value }, 'تغيّرت كلمة السر')) { d.close(); sent(u.name, input.value, u.grades, u.online); }
      } }, 'حفظ'),
      h('button', { cls: 'ghost', onclick: () => d.close() }, 'إلغاء')));
}
// after creating an account or changing a password: the one place the password is visible, with a copy button
function sent(name, pass, grades, online) {
  const text = loginText(name, pass, grades, online);
  const d = dialog(h('h3', null, '✓ جاهز للإرسال'), h('p', { cls: 'dim' }, 'كلمة السر لا تظهر مرة ثانية. انسخ الرسالة وأرسلها له:'),
    h('div', { cls: 'card' }, h('div', { cls: 'code' }, name + ' / ' + pass)),
    h('div', { cls: 'row' }, h('button', { cls: 'pri', onclick: () => copy(text) }, '📋 نسخ رسالة الدخول'), h('button', { cls: 'ghost', onclick: () => d.close() }, 'تم')));
}
function create() {
  const name = h('input', { dir: 'ltr', placeholder: 'nickname', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'Nickname' });
  const pass = h('input', { dir: 'ltr', value: randomPass(), autocomplete: 'off', 'aria-label': 'Password' });
  const picked = new Set();
  let online = false;
  const chip = (label, on) => h('button', { type: 'button', onclick: e => { const b = e.currentTarget; b.classList.toggle('on'); on(b.classList.contains('on')); } }, label);
  const d = dialog(h('h3', null, 'حساب جديد'),
    h('span', { cls: 'lbl' }, 'الاسم (اسم مستعار، ليس الاسم الكامل)'), name,
    h('span', { cls: 'lbl' }, 'كلمة السر'), h('div', { cls: 'row' }, pass, h('button', { type: 'button', onclick: () => { pass.value = randomPass(); } }, '🎲')),
    h('span', { cls: 'lbl' }, 'الصفوف التي اشتراها'),
    h('div', { cls: 'chips' }, GRADES.map(g => chip('صف ' + g, on => on ? picked.add(g) : picked.delete(g)))),
    h('div', { cls: 'chips' }, chip('🌐 أونلاين (يحتاج صفاً)', on => { online = on; })),
    h('div', { cls: 'row' },
      h('button', { cls: 'pri', onclick: async () => {
        const grades = GRADES.filter(g => picked.has(g)), n = name.value.trim().toLowerCase();
        const r = await post('/api/admin/create', { name: n, password: pass.value, grades, online: online && grades.length > 0 });
        if (r.error) return toast('✕ ' + say(r.error), true);
        d.close(); await load(); sent(n, pass.value, grades, online && grades.length > 0);
      } }, 'إنشاء'),
      h('button', { cls: 'ghost', onclick: () => d.close() }, 'إلغاء')));
  name.focus();
}
async function load() {
  const r = await post('/api/admin/list');
  if (r.error) {
    // the admin session ended (after an hour, or a server restart): show the login box again
    $('login').hidden = false; $('panel').hidden = true; $('out').hidden = true;
    $('msg').textContent = r.error === 'Log in as admin.' ? '' : say(r.error);
    return;
  }
  $('login').hidden = true; $('panel').hidden = false; $('out').hidden = false;
  ACCOUNTS = r.accounts; stats(ACCOUNTS); render();
}
$('enter').onsubmit = async e => {
  e.preventDefault();
  const r = await post('/api/admin/login', { password: $('adminpass').value });
  $('adminpass').value = '';
  if (r.error) return $('msg').textContent = say(r.error);
  $('msg').textContent = '';
  load();
};
$('out').onclick = async () => { await post('/api/admin/logout'); location.reload(); };
$('add').onclick = create;
$('find').oninput = render;
load();
