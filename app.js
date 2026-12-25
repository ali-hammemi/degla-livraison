import { sb } from './supa.js';
import { FEE_PER_DELIVERY } from './config.js';

const $app = document.getElementById('app');
const REASONS = [
  ['nrp', 'ما ردّش'], ['tel_ferme', 'تليفونو مسكّر'], ['refus', 'رفض الكوليه'],
  ['adresse', 'العنوان غالط'], ['autre_jour', 'طلب نهار آخر'], ['autre', 'سبب آخر'],
];
const REASON = Object.fromEntries(REASONS);
const DRIVER_DOMAIN = 'livreur.degla.app'; // drivers log in with a username; must match the dlv-create-driver function
const toEmail = (v) => (v.includes('@') ? v : `${v.toLowerCase()}@${DRIVER_DOMAIN}`);
const uname = (e) => ((e || '').endsWith('@' + DRIVER_DOMAIN) ? e.split('@')[0] : (e || ''));
const S = { user: null, role: null, me: null, tab: 'runs', runId: null, q: '', day: '', pick: new Set() };

// ---------- utils ----------
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dt = (n) => `${Number(n || 0).toLocaleString('fr-TN', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} د`;
const m = (n) => `<bdi>${dt(n)}</bdi>`;
const nm = (v) => `<bdi>${esc(v || '—')}</bdi>`;
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d) => (d ? d.split('-').reverse().slice(0, 2).join('/') : '');
// Clock time in Tunis, e.g. 14:32 (when the driver recorded the status).
const hhmm = (ts) => (ts ? new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Tunis' }) : '');

// ---------- route planning: nearest stop first, from where the driver leaves ----------
// Each place: [lat, lng, words]. Specific places are checked before the big city names,
// so "Bou Mhel ... Ben Arous" lands on Bou Mhel, not on Ben Arous centre. Points are approximate
// neighbourhood centres: good enough to group nearby stops and pick the next closest one.
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const PLACES = [
  [36.728, 10.235, ['medina jedida', 'medina el jedida', 'nouvelle medina', 'nouvelle madina', 'المدينه الجديده']],
  [36.733, 10.200, ['mourouj', 'المروج']],
  [36.677, 10.157, ['mohamedia', 'المحمديه']],
  [36.698, 10.167, ['fouchana', 'فوشانه']],
  [36.700, 10.230, ['naassen', 'نعسان']],
  [36.687, 10.288, ['mornag', 'مرناق']],
  [36.735, 10.290, ['bou mhel', 'boumhel', 'bassatine', 'بومهل', 'البساتين']],
  [36.744, 10.305, ['ezzahra', 'ezahra', 'الزهراء']],
  [36.730, 10.338, ['hammam lif', 'حمام الانف']],
  [36.716, 10.400, ['hammam chott', 'borj cedria', 'حمام الشط', 'برج السدريه']],
  [36.768, 10.275, ['rades', 'رادس']],
  [36.770, 10.235, ['megrine', 'مقرين']],
  [36.832, 10.233, ['lac 1', 'berges du lac', 'البحيره']],
  [36.845, 10.270, ['lac 2']],
  [36.835, 10.315, ['kram', 'الكرم']],
  [36.818, 10.305, ['goulette', 'حلق الوادي']],
  [36.853, 10.323, ['carthage', 'قرطاج']],
  [36.869, 10.341, ['sidi bou said', 'سيدي بوسعيد']],
  [36.878, 10.325, ['marsa', 'المرسي']],
  [36.913, 10.287, ['gammarth', 'قمرت']],
  [36.850, 10.250, ['aouina', 'العوينه']],
  [36.857, 10.276, ['ain zaghouan', 'عين زغوان']],
  [36.875, 10.255, ['soukra', 'السكره']],
  [36.866, 10.215, ['borj louzir', 'برج الوزير']],
  [36.885, 10.230, ['chotrana', 'الشطرانه']],
  [36.897, 10.188, ['ghazela', 'gazelle', 'الغزاله']],
  [36.925, 10.170, ['raoued', 'رواد']],
  [36.880, 10.185, ['nkhilet', 'nkhilat', 'النخيلات']],
  [36.858, 10.165, ['ennasr', 'nasr', 'النصر']],
  [36.842, 10.160, ['manar', 'المنار']],
  [36.846, 10.175, ['menzah', 'المنزه']],
  [36.840, 10.100, ['ettadhamen', 'tadhamen', 'التضامن']],
  [36.853, 10.115, ['mnihla', 'المنيهله']],
  [36.822, 10.137, ['ettahrir', 'tahrir', 'التحرير']],
  [36.825, 10.170, ['mutuelleville', 'belvedere']],
  [36.833, 10.190, ['el khadra', 'الخضراء']],
  [36.809, 10.135, ['bardo', 'باردو']],
  [36.802, 10.122, ['khaznadar', 'ksar said', 'خزندار', 'قصر السعيد']],
  [36.805, 10.113, ['den den', 'دندان']],
  [36.833, 10.046, ['oued ellil', 'وادي الليل']],
  [36.830, 10.090, ['douar hicher', 'دوار هيشر']],
  [36.795, 10.120, ['zouhour', 'ezzouhour', 'الزهور', 'الزهروني']],
  [36.785, 10.108, ['hrairia', 'الحرايريه']],
  [36.770, 10.110, ['sidi hassine', 'سيدي حسين']],
  [36.795, 10.155, ['mellassine', 'malassine', 'الملاسين']],
  [36.785, 10.150, ['sijoumi', 'السيجومي']],
  [36.778, 10.175, ['ibn sina', 'ابن سينا']],
  [36.775, 10.190, ['ouardia', 'الورديه']],
  [36.775, 10.205, ['jebel jelloud', 'جبل الجلود']],
  [36.792, 10.172, ['montfleury', 'monfleury', 'مونفلوري']],
  [36.789, 10.180, ['sidi el bechir', 'sidi bechir', 'سيدي البشير']],
  [36.796, 10.170, ['bab jedid', 'kasbah', 'باب الجديد', 'القصبه']],
  [36.810, 10.163, ['bab saadoun', 'باب سعدون']],
  [36.806, 10.170, ['bab souika', 'bab el khadra', 'باب سويقه']],
  [36.799, 10.182, ['bab bhar', 'باب بحر', 'centre ville']],
  [36.814, 10.183, ['lafayette', 'passage']],
  [36.817, 10.190, ['montplaisir', 'مونبليزير']],
  [36.826, 10.160, ['omrane', 'العمران']],
  [36.833, 10.183, ['cite olympique', 'el menzah 1']],
  // fallbacks: only the governorate is known
  [36.753, 10.222, ['ben arous', 'benarous', 'بن عروس']],
  [36.862, 10.195, ['ariana', 'اريانه']],
  [36.808, 10.098, ['manouba', 'mannouba', 'منوبه']],
  [36.800, 10.180, ['tunis', 'تونس']],
].map(([lat, lng, words]) => [lat, lng, words.map(norm)]);
function locate(p) {
  const t = ` ${norm(`${p.address || ''} ${p.zone || ''}`)} `;
  for (const [lat, lng, words] of PLACES) if (words.some((w) => t.includes(` ${w}`))) return [lat, lng];
  return null;
}
// Where the driver leaves from. Ben Arous is the depot; the owner can pick another start.
const STARTS = { 'بن عروس': [36.753, 10.222], 'منوبة': [36.808, 10.098], 'تونس (باب بحر)': [36.799, 10.182], 'أريانة': [36.862, 10.195], 'المروج': [36.733, 10.200], 'رادس': [36.768, 10.275], 'المرسى': [36.878, 10.325] };
const startPick = () => { try { const v = localStorage.getItem('dlv_from'); return STARTS[v] ? v : 'بن عروس'; } catch (_) { return 'بن عروس'; } };
const startSave = (v) => { try { localStorage.setItem('dlv_from', v); } catch (_) { return null; } };  // private mode: keep the default
// The «تورنيه جديدة» form is kept on this phone until the run goes out, so a refresh loses nothing.
const DRAFT_KEY = 'dlv_draft_new';
const draftLoad = () => { try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (_) { return null; } };
const draftSave = (d) => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...d, savedOn: today() })); } catch (_) { return null; } };
const draftClear = () => { try { localStorage.removeItem(DRAFT_KEY); } catch (_) { return null; } };
const tabPick = () => { try { return localStorage.getItem('dlv_tab') || 'runs'; } catch (_) { return 'runs'; } };
const tabSave = (t) => { try { localStorage.setItem('dlv_tab', t); } catch (_) { return null; } };
S.tab = tabPick();
const startSelect = (id) => `<select class="input" id="${id}">${Object.keys(STARTS).map((k) => `<option ${k === startPick() ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select>`;
const km = (a, b) => { const x = (b[1] - a[1]) * Math.cos(((a[0] + b[0]) / 2) * Math.PI / 180); const y = b[0] - a[0]; return Math.sqrt(x * x + y * y) * 111; };
// Nearest stop first, then a 2-opt pass that removes crossings. Unknown places go last.
function planRoute(list, startName) {
  const from = STARTS[startName] || STARTS['بن عروس'];
  const known = []; const unknown = [];
  list.forEach((p) => { const c = locate(p); if (c) known.push({ p, c }); else unknown.push(p); });
  const path = []; let cur = from; const left = [...known];
  while (left.length) {
    let bi = 0; let bd = Infinity;
    left.forEach((s, i) => { const d = km(cur, s.c); if (d < bd) { bd = d; bi = i; } });
    const [s] = left.splice(bi, 1); path.push(s); cur = s.c;
  }
  const pt = (i) => (i < 0 ? from : path[i].c);
  for (let improved = true, guard = 0; improved && guard < 50; guard++) {
    improved = false;
    for (let i = 0; i < path.length - 1; i++) {
      for (let j = i + 1; j < path.length; j++) {
        const before = km(pt(i - 1), pt(i)) + (j + 1 < path.length ? km(pt(j), pt(j + 1)) : 0);
        const after = km(pt(i - 1), pt(j)) + (j + 1 < path.length ? km(pt(i), pt(j + 1)) : 0);
        if (after + 1e-9 < before) { path.splice(i, j - i + 1, ...path.slice(i, j + 1).reverse()); improved = true; }
      }
    }
  }
  // Then try moving each single stop to the place where it costs the least (fixes small detours).
  const cost = (arr) => arr.reduce((d, s, i) => d + km(i ? arr[i - 1].c : from, s.c), 0);
  for (let moved = true, guard = 0; moved && guard < 20; guard++) {
    moved = false;
    for (let i = 0; i < path.length; i++) {
      const base = cost(path); const [s] = path.splice(i, 1);
      let best = i; let bestCost = Infinity;
      for (let j = 0; j <= path.length; j++) { path.splice(j, 0, s); const c = cost(path); if (c < bestCost - 1e-9) { bestCost = c; best = j; } path.splice(j, 1); }
      path.splice(best, 0, s);
      if (bestCost + 1e-9 < base) moved = true;
    }
  }
  return [...path.map((s) => s.p), ...unknown];
}
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 3200);
}
function errMsg(e) {
  const m = (e && (e.message || e.error_description)) || String(e);
  const map = [
    [/still without status/, 'باقين كوليات بلا حالة'], [/reason required/, 'لازم تختار السبب'],
    [/not in hand/, 'فما كوليه رجعت وما وصلتش في يدك'], [/already out/, 'كوليه خارجة من قبل في تورنيه مفتوحة'],
    [/not Confirmée/, 'كوليه موش جاهزة للخروج'], [/not allowed/, 'ما عندكش الحق'], [/run already closed/, 'التورنيه تسكّرت'],
    [/Invalid login/, 'الإيميل ولا الباسوورد غالط'], [/Email not confirmed/, 'لازم تثبّت الإيميل متاعك (شوف الماي)'],
    [/unknown driver/, 'الليفرور موش مسجّل'], [/username taken/, 'اسم المستخدم هذا مستعمل'],
    [/gemini key missing/, 'مفتاح Gemini مازال ما تحطّش في Supabase'], [/gemini key rejected/, 'Gemini رفض المفتاح ولا التصويرة'],
    [/gemini busy/, 'Gemini مشغول (الحد متاع البلاش اليومي ولا في الدقيقة)'], [/gemini (failed|unreadable)/, 'ما نجمتش نقرا التصويرة: عاود صوّرها أوضح'],
    [/parcel already delivered/, 'الكوليه هاذي تليفرات: ما تنجمش تنحّيها ولا تبدّلها'], [/bad phone/, 'رقم التليفون موش صحيح'],
    [/bad amount/, 'السوم موش صحيح'], [/item not found|parcel not found/, 'الكوليه هاذي ما عادش موجودة'],
    [/run not found/, 'التورنيه هاذي ما عادش موجودة'], [/not a final return/, 'الكوليه هاذي موش ريتور نهائي'],
    [/still with the driver/, 'التورنيه متاعها مازالت خارجة: استنّى الليفرور يسكّر النهار'], [/is not a return/, 'كوليه موش روتور: حلّ الصفحة من جديد'],
    [/password too short/, 'الباسوورد لازم 6 حروف ولا أرقام على الأقل'], [/bad username/, 'اسم المستخدم: حروف لاتينية وأرقام برك (مثلا aymen)'],
  ];
  for (const [re, ar] of map) if (re.test(m)) return ar;
  return m;
}
async function run(fn, okMsg) {
  try { const r = await fn(); if (okMsg) toast(okMsg); return r; }
  catch (e) { toast(errMsg(e)); console.error(e); return undefined; }
}
const must = ({ data, error }) => { if (error) throw error; return data; };
const icon = {
  ok: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
  ko: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  tel: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
};
function chipFor(it) {
  if (!it.outcome) return '<span class="chip c-wait">بلا حالة</span>';
  const at = it.closed_at ? ` · <bdi>${hhmm(it.closed_at)}</bdi>` : '';
  if (it.outcome === 'livre') return `<span class="chip c-ok">تليفرات${at}</span>`;
  return `<span class="chip c-ko">ما تليفراتش${at}</span>`;
}

// ---------- auth ----------
async function boot() {
  const { data } = await sb.auth.getSession();
  S.user = data.session?.user || null;
  if (!S.user) return renderLogin();
  S.me = (S.user.email || '').toLowerCase();
  S.role = await run(async () => must(await sb.rpc('dlv_role')));
  if (!S.role) return renderNoAccess();
  if (S.role === 'livreur') return renderDriver();
  return renderOwner();
}
let booted = false;
sb.auth.onAuthStateChange((ev) => {
  // never await supabase calls inside this callback (supabase-js deadlock); defer instead
  if (ev === 'SIGNED_OUT' || (ev === 'SIGNED_IN' && booted)) setTimeout(boot, 0);
});

function renderLogin(mode = 'in') {
  $app.innerHTML = `
  <form class="login" id="f">
    <div class="brand">دقلة الفوار</div>
    <p class="muted" style="margin:0">التوصيل · ${mode === 'in' ? 'ادخل لحسابك' : 'اعمل حساب جديد'}</p>
    <div class="field"><label for="em">${mode === 'in' ? 'اسم المستخدم ولا الإيميل' : 'الإيميل'}</label><input class="input" id="em" type="${mode === 'in' ? 'text' : 'email'}" autocomplete="username" autocapitalize="none" spellcheck="false" required dir="ltr"></div>
    <div class="field"><label for="pw">الباسوورد</label><input class="input" id="pw" type="password" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}" minlength="8" required dir="ltr"></div>
    <button class="btn" type="submit">${mode === 'in' ? 'ادخل' : 'اعمل الحساب'}</button>
    <button class="linkbtn" type="button" id="sw">${mode === 'in' ? 'أول مرة؟ اعمل حساب' : 'عندي حساب، نحب ندخل'}</button>
  </form>`;
  document.getElementById('sw').onclick = () => renderLogin(mode === 'in' ? 'up' : 'in');
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    const email = toEmail(document.getElementById('em').value.trim());
    const password = document.getElementById('pw').value;
    if (mode === 'in') {
      await run(async () => must(await sb.auth.signInWithPassword({ email, password })));
    } else {
      const r = await run(async () => must(await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.href.split('#')[0] } })));
      if (r) { toast('تبعثلك إيميل: حلّو واضغط على الرابط، ومن بعد ادخل'); renderLogin('in'); }
    }
  };
}
function renderNoAccess() {
  $app.innerHTML = `<div class="login"><div class="brand">دقلة الفوار</div>
  <p>الحساب <b dir="ltr">${esc(uname(S.me))}</b> موش مفعّل للتوصيل.</p>
  <p class="muted">علي لازم يزيد الإيميل هذا في «الليفرورات».</p>
  <button class="btn sec" id="out">اخرج</button></div>`;
  document.getElementById('out').onclick = () => sb.auth.signOut();
}

// ---------- data ----------
async function loadRunItems(runId) {
  return must(await sb.from('dlv_run_items')
    .select('id,position,outcome,reason,reason_note,closed_at,returned_received,parcel:dlv_parcels(id,bl,customer_name,phone,phone2,address,zone,product,amount,shop,note,tries:dlv_run_items(id,outcome))')
    .eq('run_id', runId).order('position'));
}
// Same rule as dlv_settle on the server: where a returned parcel goes once the run is settled.
function nextStep(i) {
  if ((i.parcel.tries || []).some((t) => t.id > i.id)) return 'ما يتبدّل شي: خرجت من بعد في تورنيه أخرى';
  const fails = (i.parcel.tries || []).filter((t) => t.outcome === 'non_livre').length;
  if (i.reason === 'autre_jour') return fails < 2 ? '<b style="color:var(--ok)">ترجع للجاهزين وتخرج من جديد</b>' : 'طلب نهار آخر مرة ثانية: تتحطّ في «لازم نتلفن»';
  if (fails >= 2) return '<b style="color:var(--ko)">ريتور نهائي (ثاني مرة ترجع)</b>';
  return 'تتحطّ في «لازم نتلفن»';
}
// How many 5 kg cartons a parcel is. The standard price decides first (59 = 1, 109 = 2, 168 = 3,
// 218 = 4, 268 = 5) because the product text can carry notes; for any other price, the kg in the
// product name ("دقلة الفوار 10 كغ" = 2); else an estimate from the price.
const PRICE_BOXES = { 59: 1, 109: 2, 168: 3, 218: 4, 268: 5 };
function boxes(p) {
  const a = Math.round(Number(p.amount) || 0);
  if (PRICE_BOXES[a]) return PRICE_BOXES[a];
  const t = String(p.product || '');
  const kg = t.match(/(\d{1,3})\s*(?:كغ|كلغ|كيلو|kg|k\b)/i) || t.match(/(\d{1,3})\s*(?:degla|dagla|دقل)/i);
  if (kg && Number(kg[1]) >= 5) return Math.ceil(Number(kg[1]) / 5);
  return Math.max(1, Math.round(a / 54.5));
}
const sumBoxes = (list) => list.reduce((s, p) => s + boxes(p), 0);
const boxTxt = (n) => `${n} كرذونة`;
function totals(items, fee = FEE_PER_DELIVERY) {
  const done = items.filter((i) => i.outcome === 'livre');
  const ko = items.filter((i) => i.outcome === 'non_livre');
  const open = items.filter((i) => !i.outcome);
  const cash = done.reduce((s, i) => s + Number(i.parcel.amount), 0);
  const bx = (l) => sumBoxes(l.map((i) => i.parcel));
  return { n: items.length, done, ko, open, cash, fee: done.length * fee, net: cash - done.length * fee,
    boxes: bx(items), boxesDone: bx(done), boxesKo: bx(ko), boxesOpen: bx(open) };
}

// ---------- driver ----------
// ---------- driver card: read at arm's length, in the sun ----------
const PIN = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
const telTxt = (v) => String(v || '').replace(/^(\d{2})(\d{3})(\d{3})$/, '$1 $2 $3');  // 98305688 -> 98 305 688
const cash = (n) => (Number(n) % 1 ? m(n) : `<bdi>${Number(n || 0)} د</bdi>`);          // 59 د, not 59,000 د
const NOTE_CODE = { nrp: 'المرة اللي فاتت ما ردّش: تلفنلو قبل ما تمشي', tel_ferme: 'المرة اللي فاتت تليفونو كان مسكّر: تلفنلو قبل', refus: 'رفض الكوليه المرة اللي فاتت: تلفنلو قبل',
  adresse: 'العنوان كان غالط: تلفنلو قبل', autre_jour: 'المرة اللي فاتت طلب نهار آخر: تلفنلو قبل ما تمشي' };
const noteTxt = (p) => { const n = String(p.note || '').trim(); return NOTE_CODE[n.toLowerCase()] || n; };
const qtyTxt = (p) => String(p.product || '').replace(/\s*Site web #\d+/i, '').trim() || '—';
const custName = (p) => (/^client$/i.test(p.customer_name || '') ? 'كليان (بلا اسم)' : p.customer_name);
const telBtn = (v) => (v ? `<a class="d-tel" href="tel:${esc(v)}" aria-label="تلفن ${esc(v)}">${icon.tel}<bdi dir="ltr">${esc(telTxt(v))}</bdi></a>` : '');
const infoHtml = (p) => `
  <div class="d-addr">${PIN}<span>${esc(p.address || p.zone || '—')}</span></div>
  <div class="d-qty"><b>${esc(qtyTxt(p))}</b><span>${boxTxt(boxes(p))}</span></div>
  ${noteTxt(p) ? `<div class="d-note"><b>ملاحظة</b>${esc(noteTxt(p))}</div>` : ''}`;
function driverCard(it, locked) {
  const p = it.parcel;
  const find = esc([p.phone, p.phone2, p.customer_name].filter(Boolean).join(' ').toLowerCase());
  const top = `<div class="d-top"><span class="d-num">${it.position}</span><span class="d-name">${nm(custName(p))}</span><span class="d-amt">${cash(p.amount)}</span></div>`;
  // Closed stops shrink so the next one is easy to find; the phone stays for the ones that came back.
  if (it.outcome) return `<div class="d-card done ${it.outcome === 'livre' ? 'is-ok' : 'is-ko'}" data-find="${find}">${top}
    <div class="d-end"><span class="d-state">${it.outcome === 'livre' ? icon.ok + ' تليفرات' : icon.ko + ' ' + esc(REASON[it.reason] || 'ما تليفراتش')}</span>
      ${locked ? '' : `<button class="d-edit" data-it="${it.id}">بدّل</button>`}</div>
    ${it.outcome === 'livre' ? '' : telBtn(p.phone)}</div>`;
  return `<div class="d-card" data-find="${find}">${top}${infoHtml(p)}
    ${telBtn(p.phone)}${telBtn(p.phone2)}
    ${locked ? '' : `<button class="d-go" data-it="${it.id}">سجّل شنوة صار</button>`}</div>`;
}

async function renderDriver() {
  const runs = await run(async () => must(await sb.from('dlv_runs').select('*').eq('driver_email', S.me).neq('state', 'cloturee').order('run_date', { ascending: false }).order('id', { ascending: false }).limit(1)));
  const r = runs?.[0];
  if (!r) {
    $app.innerHTML = `<div class="wrap">${headHtml('ما عندكش تورنيه مفتوحة', '')}<p class="muted center pad">كي علي يخرّجلك كوليات تبانلك هوني.</p></div>`;
    bindHead(); return;
  }
  const items = await run(() => loadRunItems(r.id)) || [];
  const t = totals(items, Number(r.fee_per_delivery));
  const closed = t.n - t.open.length;
  const pct = t.n ? Math.round((closed / t.n) * 100) : 0;
  const locked = r.state !== 'en_cours';
  $app.innerHTML = `<div class="wrap">
    ${headHtml(`تورنيه ${fmtDate(r.run_date)}`, `
      <div class="prog">
        <div class="row" style="display:flex;justify-content:space-between;font-size:14px"><span>${t.n} كوليات · <b>${boxTxt(t.boxes)}</b> خرجو معاك</span><b>${closed} / ${t.n} مسكّرين</b></div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div class="chips"><span class="chip c-ok">${t.done.length} تليفراو</span><span class="chip c-ko">${t.ko.length} ما تليفراوش</span><span class="chip c-cream">${t.open.length} بلا حالة</span></div>
      </div>`)}
    <div class="body">
      ${locked ? `<div class="card"><b>سكّرت النهار ✔</b><span class="muted">تستنّى علي يأكّد المحاسبة. لمّيت ${m(t.cash)}، والصافي اللي تعطيه: <b>${m(t.net)}</b></span></div>` : ''}
      <input class="input" id="dq" type="search" inputmode="tel" autocomplete="off" placeholder="لوّج بالنومرو ولا الاسم" dir="ltr">
      <span class="label">الطريق</span>
      ${items.map((it) => driverCard(it, locked)).join('')}
    </div>
    ${locked ? '' : `<div class="foot"><div class="in">
      ${t.open.length ? `<span class="warn">باقي ${t.open.length} كوليات بلا حالة: سكّرهم قبل المحاسبة</span>` : `<span class="muted center" style="font-size:13px">لمّيت ${m(t.cash)} · الليفريزون ${m(t.fee)} · تعطي لعلي <b>${m(t.net)}</b></span>`}
      <button class="btn" id="finish" ${t.open.length ? 'disabled' : ''}>سكّر النهار ومشي للمحاسبة</button>
    </div></div>`}
  </div>`;
  bindHead();
  $app.querySelectorAll('[data-it]').forEach((b) => b.onclick = () => openClose(items.find((i) => i.id == b.dataset.it), renderDriver));
  const dq = document.getElementById('dq');
  if (dq) dq.oninput = () => {
    const raw = dq.value.trim().toLowerCase(); const digits = raw.replace(/\D/g, '');
    $app.querySelectorAll('[data-find]').forEach((b) => {
      const hay = b.dataset.find; const hayDigits = hay.replace(/\D/g, '');
      b.hidden = !!raw && !(digits.length >= 2 ? hayDigits.includes(digits) : hay.includes(raw));
    });
  };
  const f = document.getElementById('finish');
  if (f) f.onclick = async () => {
    if (!confirm(`متأكد؟ تليفراو ${t.done.length} ورجعو ${t.ko.length}. الفلوس اللي تعطيها لعلي: ${dt(t.net)}`)) return;
    if (await run(async () => must(await sb.rpc('dlv_driver_finish', { p_run: r.id })), 'تسكّر النهار') !== undefined) renderDriver();
  };
}

function openClose(it, after) {
  let choice = it.outcome || null; let reason = it.reason || null;
  const el = document.createElement('div');
  el.className = 'sheet';
  const draw = () => {
    el.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-label="تسكير كوليه">
      <div style="display:flex;justify-content:space-between;align-items:flex-start">
        <div class="d-name">${nm(custName(it.parcel))}</div>
        <div class="d-amt">${cash(it.parcel.amount)}</div></div>
      ${infoHtml(it.parcel)}
      ${telBtn(it.parcel.phone)}${telBtn(it.parcel.phone2)}
      ${it.parcel.bl ? `<span class="muted" style="font-size:14px"><bdi dir="ltr">BL ${esc(it.parcel.bl)}</bdi></span>` : ''}
      <b style="font-size:19px">شنوة صار مع الكوليه؟</b>
      <div class="grid2">
        <button class="big ok ${choice === 'livre' ? 'on' : ''}" data-c="livre">${icon.ok} تليفرات</button>
        <button class="big ko ${choice === 'non_livre' ? 'on' : ''}" data-c="non_livre">${icon.ko} ما تليفراتش</button>
      </div>
      ${choice === 'non_livre' ? `<b style="color:var(--ko);font-size:14px">علاش؟ (لازم تختار)</b>
        <div class="chips" style="gap:8px">${REASONS.map(([k, l]) => `<button class="reason ${reason === k ? 'on' : ''}" data-r="${k}">${l}</button>`).join('')}</div>
        <input class="input" id="note" placeholder="ملاحظة (اختياري)" value="${esc(it.reason_note || '')}">` : ''}
      ${choice === 'livre' ? `<div class="card" style="background:var(--ok-bg);color:var(--ok);flex-direction:row;justify-content:space-between;font-weight:600"><span>لمّيت من الكليان</span><b>${m(it.parcel.amount)}</b></div>` : ''}
      <button class="btn" id="save" ${choice === 'livre' || (choice === 'non_livre' && reason) ? '' : 'disabled'}>سجّل</button>
      <button class="btn sec" id="cancel">رجوع</button>
    </div>`;
    el.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { choice = b.dataset.c; if (choice === 'livre') reason = null; draw(); });
    el.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => { reason = b.dataset.r; draw(); });
    el.querySelector('#cancel').onclick = () => el.remove();
    el.querySelector('#save').onclick = async () => {
      const note = el.querySelector('#note')?.value || null;
      const ok = await run(async () => must(await sb.rpc('dlv_close_parcel', { p_item: it.id, p_outcome: choice, p_reason: reason, p_note: note })), 'تسجّلت');
      if (ok !== undefined) { el.remove(); after(); }
    };
  };
  el.onclick = (e) => { if (e.target === el) el.remove(); };
  draw(); document.body.appendChild(el);
}

function headHtml(title, extra) {
  return `<div class="head"><div class="row"><div><small>دقلة الفوار · التوصيل</small><h1>${esc(title)}</h1></div>
    <button class="ghost" id="logout">اخرج</button></div>${extra}</div>`;
}
function bindHead() { const b = document.getElementById('logout'); if (b) b.onclick = () => sb.auth.signOut(); }

// ---------- owner ----------
const TABS = [['runs', 'التورنيات'], ['find', 'لوّج'], ['calls', 'لازم نتلفن'], ['new', 'تورنيه جديدة'], ['staff', 'الليفرورات']];
async function renderOwner() {
  if (!TABS.some(([k]) => k === S.tab)) S.tab = 'runs';
  $app.innerHTML = `<div class="wrap">${headHtml('علي · التوصيل', '')}
    <nav class="tabs">${TABS.map(([k, l]) => `<button class="tab" data-tab="${k}" ${S.tab === k ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav>
    <div class="body" id="body"><p class="muted center">نحمّل…</p></div></div>`;
  bindHead();
  $app.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { S.tab = b.dataset.tab; S.runId = null; renderOwner(); });
  tabSave(S.tab);  // a refresh comes back to the same tab
  const body = document.getElementById('body');
  if (S.tab === 'runs') return S.runId ? ownerRun(body, S.runId) : ownerRuns(body);
  if (S.tab === 'find') return ownerFind(body);
  if (S.tab === 'calls') return ownerCalls(body);
  if (S.tab === 'new') return ownerNew(body);
  if (S.tab === 'staff') return ownerStaff(body);
}

async function ownerRuns(body) {
  const runs = await run(async () => must(await sb.from('dlv_runs').select('*, items:dlv_run_items(outcome)').order('run_date', { ascending: false }).order('id', { ascending: false }).limit(30))) || [];
  const stateChip = { en_cours: '<span class="chip c-wait">خارجة</span>', a_verifier: '<span class="chip c-ko">تستنّى المحاسبة</span>', cloturee: '<span class="chip c-ok">مسكّرة</span>' };
  body.innerHTML = runs.length ? runs.map((r) => {
    const n = r.items.length, ok = r.items.filter((i) => i.outcome === 'livre').length, ko = r.items.filter((i) => i.outcome === 'non_livre').length;
    return `<button class="item" data-run="${r.id}"><span class="grow"><span class="name">تورنيه ${fmtDate(r.run_date)} · ${esc(r.driver_email.split('@')[0])}</span>
      <span class="sub">${n} خرجو · ${ok} تليفراو · ${ko} رجعو · ${n - ok - ko} بلا حالة</span></span><span class="side">${stateChip[r.state]}</span></button>`;
  }).join('') : '<p class="muted center pad">ما فما حتى تورنيه. اعمل وحدة من «تورنيه جديدة».</p>';
  body.querySelectorAll('[data-run]').forEach((b) => b.onclick = () => { S.runId = Number(b.dataset.run); renderOwner(); });
}

async function ownerRun(body, runId) {
  const r = (await run(async () => must(await sb.from('dlv_runs').select('*').eq('id', runId).single())));
  const items = await run(() => loadRunItems(runId)) || [];
  if (!r) return;
  const t = totals(items, Number(r.fee_per_delivery));
  const missing = t.ko.filter((i) => !i.returned_received).length;
  body.innerHTML = `
    <button class="linkbtn" id="back" style="align-self:flex-start">→ كل التورنيات</button>
    <div class="card"><b>تورنيه ${fmtDate(r.run_date)} · ${esc(uname(r.driver_email))}</b>
      <div class="grid3" style="text-align:center">
        <div class="stat" style="background:var(--sand)"><b>${t.n}</b><span class="muted" style="font-size:12px">خرجو</span></div>
        <div class="stat c-ok"><b>${t.done.length}</b><span style="font-size:12px">تليفراو</span></div>
        <div class="stat c-ko"><b>${t.ko.length}</b><span style="font-size:12px">رجعو</span></div></div>
      ${t.open.length ? `<span class="warn">${t.open.length} كوليات مازالو بلا حالة</span>` : `<span style="color:var(--ok);font-weight:600;font-size:13px">${t.n} = ${t.done.length} + ${t.ko.length} · حتى كوليه ما ضاعت</span>`}
      <div class="r" style="display:flex;justify-content:space-between;font-size:14px;border-top:1px solid var(--line);padding-top:8px"><span>الكراذن</span><b>${boxTxt(t.boxes)} خرجو</b></div>
      <span class="muted" style="font-size:13px">${boxTxt(t.boxesDone)} تليفراو · ${boxTxt(t.boxesKo)} لازم يرجعو في يدك${t.boxesOpen ? ` · ${boxTxt(t.boxesOpen)} بلا حالة` : ''}</span>
    </div>
    <div class="sum"><div class="r"><span>لمّ من ${t.done.length} كليان</span><span>${m(t.cash)}</span></div>
      <div class="r"><span>الليفريزون (${t.done.length} × ${Number(r.fee_per_delivery)})</span><span>− ${m(t.fee)}</span></div>
      <div class="r" style="align-items:baseline"><span>لازم يعطيك</span><span class="t">${m(t.net)}</span></div>
      ${r.state === 'cloturee' ? `<div class="r"><span>عطاك فعلاً</span><b>${m(r.cash_received)}</b></div>` : ''}</div>
    ${t.ko.length ? `<div class="card"><span class="label" style="margin:0">الكوليات اللي رجعو (${t.ko.length}): ${r.state === 'a_verifier' ? 'علّم كي توصل في يدك' : 'النومرو والبلاصة باش تتلفنلهم'}</span>
      ${t.ko.map((i) => `<div class="ret"><label class="check"><input type="checkbox" data-ret="${i.id}" ${i.returned_received ? 'checked' : ''} ${r.state === 'a_verifier' ? '' : 'disabled'}>
        <span class="grow"><span><b>${nm(i.parcel.customer_name)}</b> · ${esc(REASON[i.reason] || '')}${i.reason_note ? ' · ' + esc(i.reason_note) : ''}</span>
          <span style="font-size:13px">📍 ${esc(i.parcel.address || i.parcel.zone || '—')}</span>
          ${r.state !== 'cloturee' ? `<span style="font-size:12px;color:var(--muted)">بعد المحاسبة: ${nextStep(i)}</span>` : ''}</span><span class="muted">${m(i.parcel.amount)}</span></label>
        <div class="ret-tel"><a class="call" href="tel:${esc(i.parcel.phone)}">${icon.tel} <bdi>${esc(i.parcel.phone || '—')}</bdi></a>${i.parcel.phone2 ? `<a class="call" href="tel:${esc(i.parcel.phone2)}">${icon.tel} <bdi>${esc(i.parcel.phone2)}</bdi></a>` : ''}</div></div>`).join('')}</div>` : ''}
    <span class="label">كل الكوليات</span>
    ${r.state === 'en_cours' ? '<span class="muted" style="font-size:12px">اسحب كوليه لليمين ولا لليسار باش تبدّلها ولا تنحّيها من التورنيه.</span>' : ''}
    ${items.map((it) => {
      const line = `<button class="item" data-it="${it.id}" ${r.state === 'en_cours' ? '' : 'disabled'}><span class="num">${it.position}</span>
      <span class="grow"><span class="name">${nm(it.parcel.customer_name)}</span><span class="sub">${esc(it.parcel.zone || it.parcel.address)} · ${boxTxt(boxes(it.parcel))} · ${esc(it.parcel.phone)}${it.reason ? ' · ' + esc(REASON[it.reason] || it.reason) : ''}${it.reason_note ? ' · ' + esc(it.reason_note) : ''}</span></span>
      <span class="side"><span class="amt">${m(it.parcel.amount)}</span>${chipFor(it)}</span></button>`;
      // Swipe actions: only while the run is out, and never on a delivered parcel (its cash is counted).
      if (r.state !== 'en_cours' || it.outcome === 'livre') return line;
      const acts = `<button class="sw-edit" data-edit="${it.id}">بدّل</button><button class="sw-rm" data-rm="${it.id}">نحّي</button>`;
      return `<div class="swipe"><div class="sw-acts sw-l">${acts}</div><div class="sw-acts sw-r">${acts}</div>${line}</div>`;
    }).join('')}
    ${r.state === 'a_verifier' ? `<div class="card"><div class="field"><label for="cash">قداش عطاك أيمن بالحق؟</label>
      <input class="input" id="cash" type="number" step="0.001" inputmode="decimal" value="${t.net.toFixed(3)}" dir="ltr"></div>
      ${missing ? `<span class="warn">${missing} كوليه رجعت وما وصلتش في يدك: ما تنجمش تأكّد</span>` : ''}
      <button class="btn" id="settle" ${missing ? 'disabled' : ''}>نأكّد المحاسبة ونسكّر التورنيه</button></div>` : ''}
    ${r.state === 'en_cours' ? `<span class="muted center" style="font-size:13px">أيمن مازال ما سكّرش النهار. تنجم تسكّر كوليه في بلاصتو كان قالهالك بالتليفون.</span>` : ''}
    ${r.state === 'en_cours' ? `<div class="card"><b>عاود رتّب الطريق</b><span class="muted" style="font-size:12px">الكوليات اللي تسكّرت يبقاو في الأول، والباقي يترتّب الأقرب فالأقرب.</span>
      <div class="field"><label for="refrom">يخرج منين؟</label>${startSelect('refrom')}</div><button class="btn sec" id="replan">رتّب</button></div>` : ''}
    ${r.state !== 'cloturee' ? `<button class="btn sec" id="delrun" style="color:var(--ko);border-color:var(--ko)">فسخ التورنيه</button>` : ''}`;
  body.querySelector('#back').onclick = () => { S.runId = null; renderOwner(); };
  const rp = body.querySelector('#replan');
  if (rp) rp.onclick = async () => {
    const from = body.querySelector('#refrom').value; startSave(from);
    const order = [...items.filter((i) => i.outcome).map((i) => i.parcel), ...planRoute(items.filter((i) => !i.outcome).map((i) => i.parcel), from)].map((p) => p.id);
    if (await run(async () => must(await sb.rpc('dlv_reorder_run', { p_run: r.id, p_order: order })), 'تعاود ترتيب الطريق') !== undefined) ownerRun(body, r.id);
  };
  const del = body.querySelector('#delrun');
  if (del) del.onclick = () => deleteRunSheet(r, t.n);
  body.querySelectorAll('[data-ret]').forEach((c) => c.onchange = async () => {
    await run(async () => must(await sb.rpc('dlv_mark_returned', { p_item: Number(c.dataset.ret), p_received: c.checked })));
    ownerRun(body, runId);
  });
  body.querySelectorAll('[data-it]').forEach((b) => b.onclick = () => {
    const sw = b.closest('.swipe');
    if (sw && sw.dataset.moved === '1') { sw.dataset.moved = '0'; return; }  // the click that ends a drag
    if (sw && sw.classList.contains('open')) { swipeClose(sw); return; }
    openClose(items.find((i) => i.id == b.dataset.it), () => ownerRun(body, runId));
  });
  body.querySelectorAll('.swipe').forEach(swipeable);
  const reload = () => ownerRun(body, runId);
  body.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => editSheet(items.find((i) => i.id == b.dataset.edit).parcel, reload));
  body.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => removeSheet(items.find((i) => i.id == b.dataset.rm), reload));
  const s = body.querySelector('#settle');
  if (s) s.onclick = async () => {
    const cash = Number(body.querySelector('#cash').value);
    const diff = cash - t.net;
    if (Math.abs(diff) > 0.0005 && !confirm(`المبلغ ${dt(cash)} موش كيف ${dt(t.net)} (فرق ${dt(diff)}). نكمّل؟`)) return;
    if (await run(async () => must(await sb.rpc('dlv_settle', { p_run: runId, p_cash: cash })), 'تسكّرت التورنيه') !== undefined) ownerRun(body, runId);
  };
}

// ---------- swipe a parcel line to show its actions (like Meta Business Suite) ----------
// Drag the line sideways: past 60 px it stays open on that side and shows «بدّل» and «نحّي».
// A tap on an open line closes it. Vertical scrolling is left to the browser (touch-action: pan-y).
const SWIPE_W = 150;
function swipeClose(sw) {
  const line = sw.querySelector('.item');
  sw.classList.remove('open', 'on-l', 'on-r'); line.style.transform = '';
}
function swipeable(sw) {
  const line = sw.querySelector('.item');
  let x0 = 0, y0 = 0, dx = 0, base = 0, drag = null;
  line.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; drag = null; sw.dataset.moved = '0';
    base = sw.classList.contains('on-l') ? SWIPE_W : sw.classList.contains('on-r') ? -SWIPE_W : 0;
  });
  line.addEventListener('pointermove', (e) => {
    if (e.buttons === 0 && e.pointerType === 'mouse') return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (drag === null) {
      if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
      drag = Math.abs(mx) > Math.abs(my);
      if (drag) { line.setPointerCapture(e.pointerId); sw.dataset.moved = '1'; line.style.transition = 'none'; }
    }
    if (!drag) return;
    dx = Math.max(-SWIPE_W - 20, Math.min(SWIPE_W + 20, base + mx));
    sw.classList.toggle('on-l', dx > 0); sw.classList.toggle('on-r', dx < 0);
    line.style.transform = `translateX(${dx}px)`;
  });
  const end = () => {
    if (!drag) return;
    drag = null; line.style.transition = '';
    document.querySelectorAll('.swipe.open').forEach((o) => { if (o !== sw) swipeClose(o); });
    if (Math.abs(dx) < 60) return swipeClose(sw);
    const left = dx > 0;
    sw.classList.add('open'); sw.classList.toggle('on-l', left); sw.classList.toggle('on-r', !left);
    line.style.transform = `translateX(${left ? SWIPE_W : -SWIPE_W}px)`;
  };
  line.addEventListener('pointerup', end);
  line.addEventListener('pointercancel', end);
}

// Owner only: edit a parcel's customer, address, product and price (the server refuses delivered parcels).
function editSheet(p, after) {
  const el = document.createElement('div');
  el.className = 'sheet';
  const f = (id, label, val, extra = '') => `<div class="field"><label for="${id}">${label}</label><input class="input" id="${id}" value="${esc(val ?? '')}" ${extra}></div>`;
  el.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-label="بدّل الكوليه">
    <div class="name" style="font-size:19px">بدّل: ${nm(p.customer_name)}</div>
    ${f('ed-name', 'الاسم', p.customer_name)}
    ${f('ed-tel', 'التليفون', p.phone, 'type="tel" inputmode="tel" dir="ltr"')}
    ${f('ed-tel2', 'تليفون ثاني (اختياري)', p.phone2, 'type="tel" inputmode="tel" dir="ltr"')}
    ${f('ed-addr', 'العنوان', p.address)}
    ${f('ed-zone', 'المنطقة', p.zone)}
    ${f('ed-prod', 'البرودوي', p.product)}
    ${f('ed-amt', 'السوم (د)', Number(p.amount), 'type="number" step="0.001" inputmode="decimal" dir="ltr"')}
    <span class="muted" style="font-size:12px">كان بدّلت البرودوي ولا السوم ولا العنوان، بدّل زادة البوردورو عند FIABILO.</span>
    <button class="btn ok" id="ed-go">سجّل</button>
    <button class="btn sec" id="ed-cancel">رجوع</button></div>`;
  el.onclick = (e) => { if (e.target === el) el.remove(); };
  el.querySelector('#ed-cancel').onclick = () => el.remove();
  el.querySelector('#ed-go').onclick = async () => {
    const v = (id) => el.querySelector(id).value.trim();
    const amount = Number(v('#ed-amt').replace(',', '.'));
    if (!(amount >= 0) || v('#ed-amt') === '') return toast('السوم موش صحيح');
    if (!/^[0-9 +]{8,15}$/.test(v('#ed-tel'))) return toast('رقم التليفون موش صحيح');
    const args = { p_parcel: p.id, p_name: v('#ed-name'), p_phone: v('#ed-tel'), p_phone2: v('#ed-tel2'), p_address: v('#ed-addr'), p_zone: v('#ed-zone'), p_product: v('#ed-prod'), p_amount: amount };
    if (await run(async () => must(await sb.rpc('dlv_update_parcel', args)), 'تبدّلت الكوليه') !== undefined) { el.remove(); after(); }
  };
  document.body.appendChild(el);
}

// Owner only: take one parcel out of the run. Back to the ready list, or cancelled for good.
function removeSheet(it, after) {
  const p = it.parcel;
  const el = document.createElement('div');
  el.className = 'sheet';
  el.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-label="نحّي الكوليه">
    <div class="name" style="font-size:19px">نحّي ${nm(p.customer_name)} من التورنيه</div>
    <span class="muted" style="font-size:14px">${esc(p.zone || p.address)} · ${m(p.amount)} · ${boxTxt(boxes(p))}. الكوليه تتنحّى من عند أيمن. شنوة نعملو بيها؟</span>
    <button class="btn" data-drop="0">رجّعها للجاهزين (تخرج في تورنيه أخرى)</button>
    <button class="btn ko" data-drop="1">فسخها نهائيًا (الكليان بطّل)</button>
    <span class="muted" style="font-size:12px">كانت الكوليه في يد أيمن، خوذها منو.</span>
    <button class="btn sec" id="rm-cancel">رجوع</button></div>`;
  el.onclick = (e) => { if (e.target === el) el.remove(); };
  el.querySelector('#rm-cancel').onclick = () => el.remove();
  el.querySelectorAll('[data-drop]').forEach((b) => b.onclick = async () => {
    const drop = b.dataset.drop === '1';
    if (drop && !confirm(`تفسخ كوليه ${p.customer_name} نهائيًا؟`)) return;
    const res = await run(async () => must(await sb.rpc('dlv_remove_from_run', { p_item: it.id, p_drop: drop })));
    if (res === undefined) return;
    toast({ ready: 'تنحّات، ورجعت للجاهزين', deleted: 'تفسخت الكوليه', cancelled: 'تفسخت: تحطّت في الريتورات النهائية' }[res] || 'تنحّات');
    el.remove(); after();
  });
  document.body.appendChild(el);
}

// Owner only (the server refuses drivers too): cancel a run that is not settled yet.
function deleteRunSheet(r, n) {
  const el = document.createElement('div');
  el.className = 'sheet';
  el.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-label="فسخ التورنيه">
    <div class="name" style="font-size:19px">فسخ تورنيه ${fmtDate(r.run_date)} · ${esc(uname(r.driver_email))}</div>
    <span class="muted" style="font-size:14px">التورنيه تتنحّى من عند أيمن. شنوة نعملو بالـ ${n} كوليات اللي فيها؟</span>
    <button class="btn" data-drop="0">رجّعهم جاهزين لتورنيه أخرى</button>
    <button class="btn ko" data-drop="1">امسحهم نهائيًا (كانو تجربة)</button>
    <button class="btn sec" id="cancel">رجوع</button></div>`;
  el.onclick = (e) => { if (e.target === el) el.remove(); };
  el.querySelector('#cancel').onclick = () => el.remove();
  el.querySelectorAll('[data-drop]').forEach((b) => b.onclick = async () => {
    const drop = b.dataset.drop === '1';
    if (drop && !confirm(`تمسح التورنيه و${n} كوليات نهائيًا؟ ما تنجمش ترجّعهم.`)) return;
    const ok = await run(async () => must(await sb.rpc('dlv_delete_run', { p_run: r.id, p_drop_parcels: drop })), drop ? 'تمسحت التورنيه والكوليات' : 'تفسخت التورنيه، الكوليات رجعو جاهزين');
    if (ok !== undefined) { el.remove(); S.runId = null; renderOwner(); }
  });
  document.body.appendChild(el);
}

// Why the parcel came back, as Aymen recorded it on his last try.
const lastFail = (p) => (p.items || []).filter((i) => i.outcome === 'non_livre').sort((x, y) => String(y.closed_at).localeCompare(String(x.closed_at)))[0];
const failNote = (p) => { const f = lastFail(p); if (!f) return esc(p.note || ''); return [esc(REASON[f.reason] || f.reason || ''), f.reason_note ? esc(f.reason_note) : '', f.closed_at ? `<bdi>${fmtDate(f.closed_at.slice(0, 10))} ${hhmm(f.closed_at)}</bdi>` : ''].filter(Boolean).join(' · '); };
const tries = (p) => (p.items || []).length;

// Find a parcel by phone number (or name): where it is now and every run it went out in.
const STATUS = {
  'Confirmée': ['c-cream', 'جاهزة، تستنّى تورنيه'], 'Expédiée': ['c-wait', 'خارجة مع ليفرور'],
  'Livrée': ['c-ok', 'تليفرات'], 'À contacter': ['c-ko', 'لازم نتلفن'], 'Retournée': ['c-ko', 'ريتور نهائي'],
};
const OUTCOME = (it) => (!it.outcome ? 'بلا حالة' : it.outcome === 'livre' ? 'تليفرات' : `ما تليفراتش${it.reason ? ' (' + (REASON[it.reason] || it.reason) + ')' : ''}`);
async function ownerFind(body) {
  body.innerHTML = `<div class="field"><label for="q">نومرو التليفون (ولا الاسم)</label>
    <input class="input" id="q" type="search" inputmode="tel" autocomplete="off" placeholder="مثلا 98 305 688" dir="ltr" value="${esc(S.q || '')}"></div>
    <div id="res"></div>`;
  const q = body.querySelector('#q'); const res = body.querySelector('#res');
  let timer = null; let seq = 0;
  const search = async () => {
    const raw = q.value.trim(); S.q = raw;
    const digits = raw.replace(/\D/g, '');
    const text = raw.replace(/[,()*%]/g, ' ').trim();
    if (digits.length < 3 && (digits.length || text.length < 2)) { res.innerHTML = '<p class="muted center pad">اكتب 3 أرقام على الأقل من النومرو.</p>'; return; }
    const filter = digits.length >= 3 ? `phone.ilike.*${digits}*,phone2.ilike.*${digits}*` : `customer_name.ilike.*${text}*`;
    const mine = ++seq;
    res.innerHTML = '<p class="muted center">نلوّج…</p>';
    const list = await run(async () => must(await sb.from('dlv_parcels')
      .select('*, items:dlv_run_items(id,position,outcome,reason,reason_note,closed_at,run:dlv_runs(id,run_date,driver_email,state))')
      .or(filter).order('updated_at', { ascending: false }).limit(30)));
    if (mine !== seq || list === undefined) return;
    if (!list.length) { res.innerHTML = '<p class="muted center pad">ما لقيت حتى كوليه بالنومرو هذا.</p>'; return; }
    res.innerHTML = `<span class="label">${list.length} كوليه</span>` + list.map((p) => {
      const [cls, lbl] = STATUS[p.status] || ['c-cream', p.status];
      const hist = (p.items || []).filter((i) => i.run).sort((a, b) => (b.run.run_date || '').localeCompare(a.run.run_date || '') || b.run.id - a.run.id);
      return `<div class="card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <div class="grow"><span class="name">${nm(p.customer_name)} · ${m(p.amount)}</span>
            <span style="font-size:13px;white-space:normal">📍 ${esc(p.address || p.zone || '—')}</span>
            <span class="muted" style="font-size:12px">${esc(p.product)}${p.bl ? ` · <bdi>BL ${esc(p.bl)}</bdi>` : ''}</span>
            ${p.note ? `<span style="font-size:12px;color:var(--ko)">${esc(p.note)}</span>` : ''}</div>
          <span class="chip ${cls}">${lbl}</span></div>
        <a class="call" href="tel:${esc(p.phone)}">${icon.tel} <bdi>${esc(p.phone || '—')}</bdi></a>
        ${p.phone2 ? `<a class="call" href="tel:${esc(p.phone2)}">${icon.tel} <bdi>${esc(p.phone2)}</bdi></a>` : ''}
        ${hist.length ? hist.map((i) => `<button class="item" data-open="${i.run.id}" style="padding:8px 10px"><span class="grow"><span class="sub" style="white-space:normal">تورنيه ${fmtDate(i.run.run_date)} · ${esc(uname(i.run.driver_email))} · رقم ${i.position} في الطريق</span>
          <span style="font-size:13px">${esc(OUTCOME(i))}${i.reason_note ? ' · ' + esc(i.reason_note) : ''}${i.closed_at ? ` · <bdi>${hhmm(i.closed_at)}</bdi>` : ''}</span></span><span class="muted">←</span></button>`).join('')
          : '<span class="muted" style="font-size:12px">ما خرجت في حتى تورنيه.</span>'}
      </div>`;
    }).join('');
    res.querySelectorAll('[data-open]').forEach((b) => b.onclick = () => { S.tab = 'runs'; S.runId = Number(b.dataset.open); renderOwner(); });
  };
  q.oninput = () => { clearTimeout(timer); timer = setTimeout(search, 350); };
  if (S.q) search(); else q.focus();
}

// Returned parcels: Ali calls, then decides. Rules (server side, dlv_settle):
// 2nd failed delivery -> final return; "another day" -> straight back to the ready list; the rest land here.
async function ownerCalls(body) {
  // Filter by the day the parcels went out: the returns of that day instead of the usual list.
  const recent = await run(async () => must(await sb.from('dlv_runs').select('run_date, items:dlv_run_items(outcome)').order('run_date', { ascending: false }).order('id', { ascending: false }).limit(30))) || [];
  const perDay = {};
  recent.forEach((r) => { const n = r.items.filter((i) => i.outcome === 'non_livre').length; if (n) perDay[r.run_date] = (perDay[r.run_date] || 0) + n; });
  const days = Object.keys(perDay).sort().reverse().slice(0, 5);
  body.innerHTML = `<div class="card"><div class="field"><label for="cday">الروتور حسب النهار اللي خرجو فيه</label>
      <input class="input" id="cday" type="date" value="${esc(S.day)}" dir="ltr"></div>
      <div class="chips" style="gap:8px"><button class="reason ${S.day ? '' : 'on'}" data-day="">الكل</button>${days.map((d) => `<button class="reason ${S.day === d ? 'on' : ''}" data-day="${d}">${fmtDate(d)} (${perDay[d]})</button>`).join('')}</div></div>
    <div id="calls" style="display:flex;flex-direction:column;gap:10px"><p class="muted center">نحمّل…</p></div>`;
  const setDay = (d) => { S.day = d; S.pick = new Set(); ownerCalls(body); };
  body.querySelector('#cday').onchange = (e) => setDay(e.target.value);
  body.querySelectorAll('[data-day]').forEach((b) => b.onclick = () => setDay(b.dataset.day));
  const box = body.querySelector('#calls');
  return S.day ? callsByDay(box, S.day) : callsAll(box);
}

// Every parcel that went out on that day and came back. The owner calls, ticks the ones that go
// out again, and picks the run. The server (dlv_send_returns) checks each parcel again.
async function callsByDay(body, day) {
  const runs = await run(async () => must(await sb.from('dlv_runs').select('id,driver_email').eq('run_date', day)));
  const rows = !runs ? undefined : !runs.length ? [] : await run(async () => must(await sb.from('dlv_run_items')
    .select('id,run_id,reason,reason_note,closed_at,parcel:dlv_parcels(*,items:dlv_run_items(id,outcome,run:dlv_runs(id,run_date,driver_email,state)))')
    .in('run_id', runs.map((r) => r.id)).eq('outcome', 'non_livre').order('run_id').order('position')));
  const open = await run(async () => must(await sb.from('dlv_runs').select('id,run_date,driver_email,items:dlv_run_items(id)').eq('state', 'en_cours').order('run_date', { ascending: false }).order('id', { ascending: false })));
  const drivers = await run(async () => must(await sb.from('dlv_staff').select('*').eq('role', 'livreur')));
  if (!rows || !open || !drivers) { body.innerHTML = '<p class="muted center pad">ما نجمناش نحمّلو. عاود اختار النهار.</p>'; return; }
  const runName = (r) => `\u2068${fmtDate(r.run_date)}\u2069 (\u2068${esc(uname(r.driver_email))}\u2069)`;  // isolates keep the Arabic order right inside <option>
  // One line per parcel, even if it went out twice on the same day.
  const list = [...new Map(rows.map((i) => [i.parcel.id, i])).values()].map((i) => {
    const p = i.parcel; const last = [...p.items].sort((a, b) => b.id - a.id)[0];
    let why = '';
    if (p.status === 'Livrée' || last.outcome === 'livre') why = 'تليفرات من بعد';
    else if (!last.outcome) why = `ديجا في تورنيه ${runName(last.run)}`;
    else if (last.run.state === 'en_cours') why = `تورنيه ${runName(last.run)} مازالت خارجة: كي تتسكّر تنجم تزيدها`;
    return { i, p, why, again: !why && last.id !== i.id ? `خرجت من بعد نهار ${fmtDate(last.run.run_date)} ورجعت` : '' };
  });
  const can = list.filter((x) => !x.why); const no = list.filter((x) => x.why);
  S.pick = new Set(can.map((x) => x.p.id).filter((id) => S.pick.has(id)));
  const drv = (i) => esc(uname(runs.find((r) => r.id === i.run_id)?.driver_email));
  const card = ({ i, p, why, again }) => `<div class="card" ${why ? 'style="opacity:.75"' : ''}>
      <label class="check">${why ? '' : `<input type="checkbox" data-pick="${p.id}" ${S.pick.has(p.id) ? 'checked' : ''}>`}
        <span class="grow"><span class="name">${nm(p.customer_name)} · ${m(p.amount)}</span>
          <span class="sub" style="white-space:normal">${esc(p.address || p.zone || '—')} · ${esc(p.product)}</span>
          <span style="font-size:13px;color:var(--ko)">رجعت مع ${drv(i)}: ${esc(REASON[i.reason] || i.reason)}${i.reason_note ? ' · ' + esc(i.reason_note) : ''}</span>
          ${again ? `<span class="muted" style="font-size:12px">${again}</span>` : ''}</span>
        ${why ? '' : `<span class="chip ${(STATUS[p.status] || ['c-cream'])[0]}">${p.status === 'Expédiée' ? 'تستنّى المحاسبة' : (STATUS[p.status] || [0, esc(p.status)])[1]}</span>`}</label>
      ${why ? `<b style="font-size:13px;color:var(--ok)">${why}</b>` : ''}
      <div class="ret-tel"><a class="call" href="tel:${esc(p.phone)}">${icon.tel} <bdi>${esc(p.phone || '—')}</bdi></a>${p.phone2 ? `<a class="call" href="tel:${esc(p.phone2)}">${icon.tel} <bdi>${esc(p.phone2)}</bdi></a>` : ''}</div></div>`;
  body.innerHTML = !list.length ? `<p class="muted center pad">ما فما حتى روتور من اللي خرجو نهار ${fmtDate(day)}.</p>` : `
    <span class="label">${list.length} روتور خرجو نهار ${fmtDate(day)}</span>
    ${can.length ? '<span class="muted" style="font-size:12px">كلّم الكليان، علّم على اللي باش يخرج، ومن بعد اختار التورنيه من تحت.</span>' : ''}
    ${can.map(card).join('')}
    ${no.length ? `<span class="label">هاذم ما يتزادوش توّا (${no.length})</span>${no.map(card).join('')}` : ''}
    ${can.length ? `<div style="height:110px"></div><div class="foot"><div class="in">
      <select class="input" id="torun" aria-label="التورنيه">${open.map((r) => `<option value="${r.id}">تورنيه ${runName(r)} · فيها ${r.items.length} كوليه</option>`).join('')}<option value="new">تورنيه جديدة…</option></select>
      <div class="grid2" id="newrun"><select class="input" id="ndrv" aria-label="الليفرور">${drivers.map((d) => `<option value="${esc(d.email)}">${esc(d.name)}</option>`).join('')}</select>
        <input class="input" id="nday" type="date" value="${today()}" dir="ltr" aria-label="النهار"></div>
      <button class="btn" id="send"></button></div></div>` : ''}`;
  if (!can.length) return;
  const to = body.querySelector('#torun'); const send = body.querySelector('#send');
  const draw = () => {
    body.querySelector('#newrun').style.display = to.value === 'new' ? '' : 'none';
    send.disabled = !S.pick.size;
    send.textContent = S.pick.size ? `زيد ${S.pick.size} كوليه للتورنيه` : 'علّم على الكوليات الأول';
  };
  to.onchange = draw; draw();
  body.querySelectorAll('[data-pick]').forEach((c) => c.onchange = () => { const id = Number(c.dataset.pick); if (c.checked) S.pick.add(id); else S.pick.delete(id); draw(); });
  send.onclick = async () => {
    const fresh = to.value === 'new';
    const nday = body.querySelector('#nday').value; const ndrv = body.querySelector('#ndrv').value;
    if (fresh && (!nday || !ndrv)) return toast('اختار الليفرور والنهار');
    const name = fresh ? `${fmtDate(nday)} (${uname(ndrv)})` : to.selectedOptions[0].textContent;
    if (!confirm(`نزيدو ${S.pick.size} كوليه في ${fresh ? 'تورنيه ' : ''}${name}؟`)) return;
    send.disabled = true;
    // Nearest first among themselves; the stops already in the run keep their order.
    const ids = planRoute(can.filter((x) => S.pick.has(x.p.id)).map((x) => x.p), startPick()).map((p) => p.id);
    const res = await run(async () => must(await sb.rpc('dlv_send_returns', { p_run: fresh ? null : Number(to.value), p_parcel_ids: ids, p_driver: fresh ? ndrv : null, p_date: fresh ? nday : null })), 'تزادو في آخر التورنيه');
    if (res === undefined) return draw();
    S.pick = new Set(); callsByDay(body, day);
  };
}

async function callsAll(body) {
  const sel = '*, items:dlv_run_items(outcome,reason,reason_note,closed_at)';
  const list = await run(async () => must(await sb.from('dlv_parcels').select(sel).eq('status', 'À contacter').order('updated_at'))) || [];
  const ready = await run(async () => must(await sb.from('dlv_parcels').select('id').eq('status', 'Confirmée'))) || [];
  const back = await run(async () => must(await sb.from('dlv_parcels').select(sel).eq('status', 'Retournée').order('updated_at', { ascending: false }).limit(60))) || [];
  body.innerHTML = `<div class="chips"><span class="chip c-ko">${list.length} لازم نتلفنلهم</span><span class="chip c-ok">${ready.length} جاهزين لتورنيه جاية</span><span class="chip c-cream">${back.length} ريتور نهائي</span></div>
    <span class="muted" style="font-size:12px">اللي طلب نهار آخر يرجع وحدو للجاهزين (وكان طلب نهار آخر مرة ثانية يجي هوني). اللي رجعت معاه المرة الثانية لسبب آخر يولّي ريتور نهائي وحدو. الباقي تلقاهم هوني.</span>
    ${list.length ? '' : '<p class="muted center pad">ما فما حتى كليان تستنّى تليفون.</p>'}
    ${list.map((p) => {
      const last = p.call_attempts >= 1;
      return `<div class="card" style="${last ? 'border:2px solid var(--ko)' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <div class="grow"><span class="name">${nm(p.customer_name)} · ${m(p.amount)}</span>
            <span class="sub" style="white-space:normal">${esc(p.zone || p.address)} · ${esc(p.product)}</span>
            <span style="font-size:13px;color:var(--ko)">رجعت: ${failNote(p)}</span>
            <span class="muted" style="font-size:12px">خرجت ${tries(p)} مرة${tries(p) >= 1 ? ' · كان تخرج وترجع مرة أخرى تولّي ريتور نهائي' : ''}</span>
            ${last ? '<span style="color:var(--ko);font-weight:700;font-size:12px">آخر تليفون: كان ما ردّش يولّي ريتور</span>' : ''}</div>
          <span class="dots" aria-label="تليفون ${p.call_attempts + 1} من 2"><i class="f"></i><i class="${last ? 'f' : ''}"></i></span></div>
        <a class="call" href="tel:${esc(p.phone)}">${icon.tel} ${esc(p.phone)}</a>
        ${p.phone2 ? `<a class="call" href="tel:${esc(p.phone2)}">${icon.tel} ${esc(p.phone2)}</a>` : ''}
        <div class="grid3">
          <button class="btn sm ok" data-again="${p.id}">يخرج غدوة</button>
          <button class="btn sm sec" data-call="nrp" data-p="${p.id}">ما ردّش</button>
          <button class="btn sm ko" data-call="retour" data-p="${p.id}">ريتور نهائي</button></div></div>`;
    }).join('')}
    ${back.length ? `<span class="label">الريتورات النهائية: كان كليان حب يستلم، رجّعو</span><div class="card">${back.map((p) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:14px"><span class="grow"><b>${nm(p.customer_name)}</b> · ${esc(p.zone || '')} · ${m(p.amount)}<br><span class="muted" style="font-size:12px">${failNote(p)} · خرجت ${tries(p)} مرة</span></span>
      <span style="display:flex;flex-direction:column;gap:4px;flex:none"><a class="btn sm sec" style="padding:6px 10px;text-decoration:none" href="tel:${esc(p.phone)}">${icon.tel}</a><button class="btn sm ok" style="padding:6px 10px" data-reopen="${p.id}">رجّعها</button></span></div>`).join('<hr style="border:0;border-top:1px solid var(--line);margin:6px 0">')}</div>` : ''}`;
  body.querySelectorAll('[data-call]').forEach((b) => b.onclick = async () => {
    const res = b.dataset.call;
    if (res === 'retour' && !confirm('ريتور نهائي؟ الكوليه ما عادش تخرج.')) return;
    const msg = { nrp: 'تسجّلت المحاولة', retour: 'ولّات ريتور نهائي' }[res];
    if (await run(async () => must(await sb.rpc('dlv_call_result', { p_parcel: Number(b.dataset.p), p_result: res })), msg) !== undefined) callsAll(body);
  });
  body.querySelectorAll('[data-again]').forEach((b) => b.onclick = () => againSheet(list.find((p) => p.id == b.dataset.again), () => callsAll(body)));
  body.querySelectorAll('[data-reopen]').forEach((b) => b.onclick = () => againSheet(back.find((p) => p.id == b.dataset.reopen), () => callsAll(body), true));
}

// "Goes out again": the customer may want something else, so the product and price can change here.
function againSheet(p, after, reopen = false) {
  const el = document.createElement('div');
  el.className = 'sheet';
  el.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-label="يخرج غدوة">
    <div class="name" style="font-size:19px">${nm(p.customer_name)}</div>
    <span class="muted" style="font-size:14px">الكوليه ترجع للجاهزين وتخرج في التورنيه الجاية. كان الكليان حب حاجة أخرى، بدّل البرودوي والسوم.</span>
    <div class="field"><label for="ag-prod">البرودوي</label><input class="input" id="ag-prod" value="${esc(p.product)}"></div>
    <div class="field"><label for="ag-amt">السوم (د)</label><input class="input" id="ag-amt" type="number" step="0.001" inputmode="decimal" dir="ltr" value="${Number(p.amount)}"></div>
    <div class="field"><label for="ag-note">ملاحظة لأيمن (اختياري)</label><input class="input" id="ag-note" placeholder="مثلا: بعد الـ 5 عشية"></div>
    <span class="muted" style="font-size:12px">كان بدّلت البرودوي ولا السوم، بدّل زادة البوردورو عند FIABILO.</span>
    <button class="btn ok" id="ag-go">يخرج غدوة</button>
    <button class="btn sec" id="ag-cancel">رجوع</button></div>`;
  el.onclick = (e) => { if (e.target === el) el.remove(); };
  el.querySelector('#ag-cancel').onclick = () => el.remove();
  el.querySelector('#ag-go').onclick = async () => {
    const product = el.querySelector('#ag-prod').value.trim();
    const amount = Number(String(el.querySelector('#ag-amt').value).replace(',', '.'));
    if (!(amount >= 0)) return toast('السوم موش صحيح');
    const note = el.querySelector('#ag-note').value.trim();
    const args = { p_parcel: p.id, p_note: note || null, p_product: product || null, p_amount: amount };
    // A final return reopened by the owner goes through its own server rule (owner only).
    const ok = await run(async () => must(reopen ? await sb.rpc('dlv_reopen_parcel', args) : await sb.rpc('dlv_call_result', { ...args, p_result: 'dispo' })), 'رجعت للجاهزين، تخرج في التورنيه الجاية');
    if (ok !== undefined) { el.remove(); after(); }
  };
  document.body.appendChild(el);
}

function parseCsv(text) {
  const rows = []; const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  const sep = (lines[0] || '').includes('\t') ? '\t' : (lines[0] || '').includes(';') ? ';' : ',';
  for (const line of lines) {
    const out = []; let cur = ''; let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === sep) { out.push(cur.trim()); cur = ''; } else cur += c;
    }
    out.push(cur.trim()); rows.push(out);
  }
  if (rows[0] && /^bl$/i.test(rows[0][0] || '')) rows.shift();
  return rows.map(([bl, customer_name, phone, address, zone, product, amount, shop]) => {
    const [p1, p2] = (phone || '').split('/').map((x) => x.replace(/[^\d ]/g, '').trim());
    return {
      bl: bl || null, customer_name: customer_name || '', phone: p1 || '', phone2: p2 || null, address: address || '',
      zone: zone || '', product: product || '', amount: Number(String(amount || '0').replace(',', '.')) || 0, shop: shop || 'Deglet elfawar',
    };
  }).filter((r) => r.phone);
}

// ---------- bordereau photos (read by Gemini in the dlv-read-bordereau function) ----------
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
function slipToCsv(r) {
  const product = r.quantity > 1 ? `${r.product} ×${r.quantity}` : r.product;
  const phone = r.phone2 ? `${r.phone} / ${r.phone2}` : r.phone;
  return [r.bl, r.customer_name, phone, r.address, r.zone, product, r.amount, r.shop].map(csvCell).join(',');
}
const UNCLEAR = { bl: 'رقم BL', phone: 'التليفون', phone2: 'التليفون 2', amount: 'السوم', customer_name: 'الاسم', address: 'العنوان', zone: 'المنطقة', product: 'البرودوي' };
function slipCard(r) {
  const warns = [...new Set(r.unclear || [])].map((f) => `${UNCLEAR[f] || f} موش واضح`);
  if (r.open_ok === false) warns.push('Ouvrir le colis: Non (ما يتحلّش قبل الخلاص)');
  return `<div class="card" style="${warns.length ? 'border:2px solid var(--ko)' : ''}">
    <div style="display:flex;justify-content:space-between;gap:8px"><span class="name">${nm(r.customer_name)}</span><span class="amt">${m(r.amount)}</span></div>
    <span class="sub" style="white-space:normal">${esc(r.zone || r.address)} · <bdi dir="ltr">${esc(r.phone)}</bdi> · ${esc(r.product)}${r.bl ? ` · <bdi dir="ltr">BL ${esc(r.bl)}</bdi>` : ''}</span>
    ${r.shop && r.shop !== 'Deglet elfawar' ? `<span class="chip c-cream" style="align-self:flex-start">${esc(r.shop)}</span>` : ''}
    ${warns.map((w) => `<span class="warn" style="text-align:right">⚠ ${esc(w)}: ثبّت في السطر اللوطة</span>`).join('')}</div>`;
}
async function readSlip(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const image = c.toDataURL('image/jpeg', 0.85).split(',')[1];
  const { data, error } = await sb.functions.invoke('dlv-read-bordereau', { body: { image, mime: 'image/jpeg' } });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch (_) { msg = error.message; } throw new Error(msg); }
  return data;
}

async function ownerNew(body) {
  const drivers = await run(async () => must(await sb.from('dlv_staff').select('*').eq('role', 'livreur'))) || [];
  const ready = await run(async () => must(await sb.from('dlv_parcels').select('*, items:dlv_run_items(outcome,reason,reason_note,closed_at)').eq('status', 'Confirmée').order('updated_at'))) || [];
  body.innerHTML = `
    <div class="card"><div class="field"><label for="drv">الليفرور</label>
      <select class="input" id="drv">${drivers.map((d) => `<option value="${esc(d.email)}">${esc(d.name)} · ${esc(uname(d.email))}</option>`).join('')}</select></div>
      ${drivers.length ? '' : '<span class="warn">زيد ليفرور الأول من «الليفرورات»</span>'}
      <div class="field"><label for="day">النهار</label><input class="input" id="day" type="date" value="${today()}" dir="ltr"></div>
      <div class="field"><label for="from">يخرج منين؟</label>${startSelect('from')}</div>
      <span class="muted" style="font-size:12px">الكوليات تترتّب وحدها: الأقرب فالأقرب من البلاصة اللي يخرج منها. كان عندو ديجا تورنيه مفتوحة في نفس النهار، الكوليات يتزادو فيها.</span></div>
    <span class="label">${ready.length} كوليات قدم جاهزين (ثبّتت معاهم)</span>
    ${ready.map((p) => `<div class="card old" data-card="${p.id}"><label class="check" style="flex-direction:row"><input type="checkbox" data-old="${p.id}" checked>
      <span class="grow"><span class="name">${nm(p.customer_name)} · ${m(p.amount)}</span><span class="sub">${esc(p.zone || p.address)} · ${boxTxt(boxes(p))}</span>
        ${tries(p) ? `<span style="font-size:12px;color:var(--ko)">المحاولة ${tries(p) + 1} · رجعت: ${failNote(p)}</span>` : ''}</span></label>
      <button class="drop" data-drop="${p.id}" type="button">فسخ</button></div>`).join('')}
    <span class="label">كوليات جدد</span>
    <label class="btn sec" for="cam" style="display:flex;align-items:center;justify-content:center;gap:8px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>صوّر البوردورويات</label>
    <input id="cam" type="file" accept="image/*" multiple hidden>
    <div id="scan" style="display:flex;flex-direction:column;gap:8px"></div>
    <span class="muted" style="font-size:12px">كل بوردورو يتقرا ويتزاد سطر في الخانة اللوطة. ثبّت الأسامي والنمر والسوم قبل ما تخرّج.</span>
    <div class="card"><textarea class="input" id="csv" placeholder="bl,name,phone,address,zone,product,amount,shop"></textarea>
      <span class="muted" style="font-size:12px">الترتيب: bl, الاسم, التليفون, العنوان, المنطقة, البرودوي, السوم, الحانوت. السطور تتحط في الترتيب اللي تلصقها بيه.</span>
      <span id="prev" class="muted" style="font-size:13px"></span></div>
    <div class="foot"><div class="in"><span id="load" class="center" style="font-size:14px"></span><button class="btn" id="go" ${drivers.length ? '' : 'disabled'}>خرّج التورنيه</button></div></div>`;
  const csv = body.querySelector('#csv'); const prev = body.querySelector('#prev');
  // What Aymen takes with him: parcels, 5 kg cartons and cash to collect, updated live.
  const load = body.querySelector('#load');
  const drawLoad = () => {
    const rows = parseCsv(csv.value);
    const olds = ready.filter((p) => body.querySelector(`[data-old="${p.id}"]`)?.checked);
    const all = [...olds, ...rows];
    load.innerHTML = all.length ? `${all.length} كوليات · <b>${boxTxt(sumBoxes(all))}</b> تعطيهم لأيمن · ${dt(all.reduce((s, x) => s + Number(x.amount), 0))}` : '';
  };
  csv.oninput = () => { const r = parseCsv(csv.value); prev.textContent = r.length ? `${r.length} كوليات جدد · ${boxTxt(sumBoxes(r))} · ${dt(r.reduce((s, x) => s + x.amount, 0))}` : ''; drawLoad(); };
  body.querySelectorAll('[data-old]').forEach((c) => c.onchange = drawLoad);
  // «فسخ»: first tap asks, second tap removes it from the ready list (it becomes a final return,
  // still visible in «لازم نتلفن» where it can be brought back).
  body.querySelectorAll('[data-drop]').forEach((b) => b.onclick = async () => {
    if (!b.classList.contains('sure')) {
      b.classList.add('sure'); b.textContent = 'متأكد؟ فسخ';
      setTimeout(() => { if (b.isConnected) { b.classList.remove('sure'); b.textContent = 'فسخ'; } }, 4000);
      return;
    }
    b.disabled = true;
    const ok = await run(async () => must(await sb.rpc('dlv_drop_parcel', { p_parcel: Number(b.dataset.drop) })), 'تفسخت. تلقاها في «لازم نتلفن» كان تحب ترجعها');
    if (ok === undefined) { b.disabled = false; return; }
    const i = ready.findIndex((p) => p.id == b.dataset.drop); if (i >= 0) ready.splice(i, 1);
    body.querySelector(`[data-card="${b.dataset.drop}"]`)?.remove();
    const lbl = [...body.querySelectorAll('.label')].find((x) => x.textContent.includes('كوليات قدم'));
    if (lbl) lbl.textContent = `${ready.length} كوليات قدم جاهزين (ثبّتت معاهم)`;
    drawLoad();
  });
  drawLoad();
  const cam = body.querySelector('#cam'); const scan = body.querySelector('#scan');
  // What was scanned or typed stays on this phone until the run goes out: a refresh brings it back.
  const saveDraft = () => {
    const sc = scan.cloneNode(true); sc.querySelectorAll('#retry, .card.muted').forEach((n) => n.remove());
    draftSave({ drv: body.querySelector('#drv').value, day: body.querySelector('#day').value, from: body.querySelector('#from')?.value,
      csv: csv.value, scan: sc.innerHTML, unchecked: [...body.querySelectorAll('[data-old]:not(:checked)')].map((c) => Number(c.dataset.old)) });
  };
  const setIf = (el, v) => { if (!el || v == null || v === '') return; if (el.options && ![...el.options].some((o) => o.value === v)) return; el.value = v; };
  const d0 = draftLoad();
  if (d0) {
    setIf(body.querySelector('#drv'), d0.drv);
    if (d0.savedOn === today()) setIf(body.querySelector('#day'), d0.day);
    setIf(body.querySelector('#from'), d0.from);
    csv.value = d0.csv || ''; scan.innerHTML = d0.scan || '';
    (d0.unchecked || []).forEach((id) => { const c = body.querySelector(`[data-old="${id}"]`); if (c) c.checked = false; });
    csv.oninput();
  }
  body.querySelectorAll('#drv, #day, #from').forEach((el) => el.addEventListener('change', saveDraft));
  body.querySelectorAll('[data-old]').forEach((c) => c.addEventListener('change', saveDraft));
  csv.addEventListener('input', () => { if (!csv.value.trim()) scan.innerHTML = ''; saveDraft(); });
  // Photos are read one by one. The free Gemini quota says "busy" when photos come too fast:
  // then we wait and try again, instead of skipping the photo. Any photo that still fails
  // gets a retry button at the end, so no bordereau is silently lost.
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const readAll = async (files) => {
    const failed = [];
    body.querySelector('#retry')?.remove();
    for (let i = 0; i < files.length; i++) {
      const st = document.createElement('div');
      st.className = 'card muted'; scan.appendChild(st);
      let res = null; let err = null;
      for (let attempt = 1; attempt <= 4; attempt++) {
        st.textContent = `نقرا البوردورو ${i + 1} / ${files.length}…`;
        try { res = await readSlip(files[i]); err = null; break; } catch (e) {
          err = e;
          if (!/busy/.test(e.message || '') || attempt === 4) break;
          for (let s = 30; s > 0; s--) { st.textContent = `Gemini مشغول: نستنّى ${s} ثانية ونعاود البوردورو ${i + 1} (محاولة ${attempt + 1} / 4)`; await sleep(1000); }
        }
      }
      st.remove();
      if (err) { failed.push(files[i]); toast(`التصويرة ${i + 1}: ${errMsg(err)}`); continue; }
      if (!res.rows.length) { failed.push(files[i]); toast(`التصويرة ${i + 1}: ما لقيتش فيها بوردورو`); continue; }
      for (const r of res.rows) {
        if (r.bl && parseCsv(csv.value).some((x) => x.bl === r.bl)) { toast(`BL ${r.bl} مصوّر من قبل`); continue; }
        csv.value = (csv.value.trim() ? csv.value.trim() + '\n' : '') + slipToCsv(r);
        scan.insertAdjacentHTML('beforeend', slipCard(r));
      }
      csv.oninput(); saveDraft();
      if (i < files.length - 1) await sleep(2000); // keep under the free per-minute limit
    }
    if (failed.length) {
      scan.insertAdjacentHTML('beforeend', `<div class="card" id="retry" style="border:2px solid var(--ko)"><b style="color:var(--ko)">${failed.length} تصاور ما تقراوش</b><span class="muted" style="font-size:13px">استنّى دقيقة وعاودهم، ولا صوّرهم من جديد أوضح.</span><button class="btn sec" id="retry-go">عاود ${failed.length} تصاور</button></div>`);
      body.querySelector('#retry-go').onclick = () => readAll(failed);
    } else if (files.length > 1) toast(`تقراو ${files.length} تصاور الكل`);
  };
  cam.onchange = async () => { const files = [...cam.files]; cam.value = ''; await readAll(files); };
  body.querySelector('#go').onclick = async () => {
    const driver = body.querySelector('#drv').value; const day = body.querySelector('#day').value;
    const from = body.querySelector('#from').value; startSave(from);
    const oldIds = new Set([...body.querySelectorAll('[data-old]:checked')].map((c) => Number(c.dataset.old)));
    const rows = parseCsv(csv.value);
    if (!oldIds.size && !rows.length) return toast('ما فما حتى كوليه');
    // Same driver, same day, run still open: add to it instead of opening a second run.
    const open = await run(async () => must(await sb.from('dlv_runs').select('id').eq('driver_email', driver).eq('run_date', day).eq('state', 'en_cours').order('id', { ascending: false }).limit(1)));
    if (open === undefined) return;
    const target = open[0]?.id || null;
    let current = [];
    if (target) {
      current = await run(() => loadRunItems(target));
      if (current === undefined) return;
      const nAdd = oldIds.size + rows.length;
      if (!confirm(`${uname(driver)} عندو ديجا تورنيه نهار ${fmtDate(day)} فيها ${current.length} كوليات. نزيدو فيها الـ ${nAdd} الجدد ونعاودو نرتّبوها الكل من ${from}؟`)) return;
    }
    let again = [];
    const res = await run(async () => {
      let fresh = [];
      if (rows.length) {
        // A bordereau already in the system is not refused: that parcel goes out again with this run
        // (taken off the other driver first if it was still waiting with him).
        const bls = rows.map((r) => r.bl).filter(Boolean);
        const dup = bls.length ? must(await sb.from('dlv_parcels').select('id,bl,customer_name,status').in('bl', bls)) : [];
        const dupBl = new Set(dup.map((d) => d.bl));
        const inTarget = new Set(current.map((i) => i.parcel.id));
        again = dup.filter((d) => !oldIds.has(d.id) && !inTarget.has(d.id));
        if (again.length) {
          must(await sb.rpc('dlv_resend', { p_ids: again.map((d) => d.id) }));
          fresh.push(...must(await sb.from('dlv_parcels').select('id,address,zone').in('id', again.map((d) => d.id))));
        }
        const toInsert = rows.filter((r) => !r.bl || !dupBl.has(r.bl));
        if (toInsert.length) fresh.push(...must(await sb.from('dlv_parcels').insert(toInsert).select('id,address,zone')));
      }
      const added = [...ready.filter((p) => oldIds.has(p.id)), ...fresh];
      if (!added.length) throw new Error('الكوليات هاذم ديجا في التورنيه متاع الليفرور هذا');
      if (!target) return must(await sb.rpc('dlv_create_run', { p_driver: driver, p_date: day, p_parcel_ids: planRoute(added, from).map((p) => p.id) }));
      // Stops already done stay first; everything still to deliver is planned again together.
      const done = current.filter((i) => i.outcome).map((i) => i.parcel);
      const todo = [...current.filter((i) => !i.outcome).map((i) => i.parcel), ...added];
      const order = [...done, ...planRoute(todo, from)].map((p) => p.id);
      must(await sb.rpc('dlv_append_run', { p_run: target, p_parcel_ids: added.map((p) => p.id), p_order: order }));
      return target;
    }, target ? 'تزادو في التورنيه وتعاود ترتيبها' : 'التورنيه خرجت');
    if (res !== undefined) {
      if (again.length) toast(`${again.length} بوردورو كانو موجودين من قبل وعاودو خرجو: ${again.map((d) => d.customer_name).join('، ')}`);
      draftClear(); S.tab = 'runs'; S.runId = res; renderOwner();
    }
  };
}

async function ownerStaff(body) {
  const staff = await run(async () => must(await sb.from('dlv_staff').select('*').order('created_at'))) || [];
  const drivers = staff.filter((s) => s.role === 'livreur');
  body.innerHTML = `<div class="card"><table class="ls">${staff.map((s) => `<tr><td><b>${esc(s.name)}</b></td><td dir="ltr">${esc(uname(s.email))}</td><td>${s.role === 'owner' ? 'صاحب' : 'ليفرور'}</td></tr>`).join('')}</table></div>
    <form class="card" id="add"><b>زيد ليفرور</b>
      <span class="muted" style="font-size:12px">ما يلزموش إيميل: يدخل باسم المستخدم والباسوورد اللي تحطهم هوني.</span>
      <div class="field"><label for="nm">الاسم</label><input class="input" id="nm" required></div>
      <div class="field"><label for="un">اسم المستخدم (حروف لاتينية، مثلا aymen)</label><input class="input" id="un" required autocapitalize="none" spellcheck="false" autocomplete="off" dir="ltr"></div>
      <div class="field"><label for="pw2">الباسوورد (6 على الأقل)</label><input class="input" id="pw2" type="text" minlength="6" required autocomplete="new-password" autocapitalize="none" spellcheck="false" dir="ltr"></div>
      <button class="btn" type="submit">زيد</button></form>
    ${drivers.length ? `<form class="card" id="reset"><b>بدّل باسوورد ليفرور</b>
      <div class="field"><label for="ru">الليفرور</label><select class="input" id="ru">${drivers.map((d) => `<option value="${esc(uname(d.email))}">${esc(d.name)} · ${esc(uname(d.email))}</option>`).join('')}</select></div>
      <div class="field"><label for="rp">الباسوورد الجديد</label><input class="input" id="rp" type="text" minlength="6" required autocomplete="new-password" autocapitalize="none" spellcheck="false" dir="ltr"></div>
      <button class="btn sec" type="submit">بدّل</button></form>` : ''}`;
  const call = async (payload) => {
    const { data, error } = await sb.functions.invoke('dlv-create-driver', { body: payload });
    if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch (_) { msg = error.message; } throw new Error(msg); }
    return data;
  };
  body.querySelector('#add').onsubmit = async (e) => {
    e.preventDefault();
    const name = body.querySelector('#nm').value.trim();
    const username = body.querySelector('#un').value.trim().toLowerCase();
    const password = body.querySelector('#pw2').value;
    if (await run(() => call({ action: 'create', name, username, password }), `تزاد · يدخل بـ ${username}`) !== undefined) ownerStaff(body);
  };
  const rf = body.querySelector('#reset');
  if (rf) rf.onsubmit = async (e) => {
    e.preventDefault();
    const username = body.querySelector('#ru').value; const password = body.querySelector('#rp').value;
    if (await run(() => call({ action: 'reset', username, password }), 'تبدّل الباسوورد') !== undefined) ownerStaff(body);
  };
}

boot().finally(() => { booted = true; });
