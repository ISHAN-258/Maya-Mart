/* =============================================
   MAYA MART – dukan.js : the shop's own screen
   Speak a sale, tap नकद / UPI / उधार, done. Every entry goes to the Google Sheet
   (apps-script/Code.gs). Without internet it waits on the phone and goes later.
   ============================================= */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const LS = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('mm_d_' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mm_d_' + k, JSON.stringify(v)); } catch { toast('फ़ोन की जगह भर गई है'); } },
};
let products = [], bill = null, tab = 'bolo', entries = LS.get('entries', []), busy = false, note = '';
const connected = () => !!MM.SCRIPT_URL;
const token = () => LS.get('token', '');
const pad = n => String(n).padStart(2, '0');
const dayOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => dayOf(new Date());
const dayText = d => d === today() ? 'आज' : new Date(d + 'T12:00').toLocaleDateString('hi-IN', { day: 'numeric', month: 'long' });
const r2 = n => Math.round((+n || 0) * 100) / 100;
const rs = n => '₹' + fmtMoney(n);
const qtyText = l => {                               // loose goods read as weight: "750 ग्राम", "2 किलो"
  const n = Math.round(l.qty * 1000) / 1000, g = packOf(l.size).g;
  if (!g || (Number.isInteger(n) && g !== 1000)) return `${n}`;
  const ml = /ml|l/i.test(String(l.size).replace(/[^a-z]/gi, '').slice(0, 2)), t = Math.round(n * g);
  return t >= 1000 ? `${t / 1000} ${ml ? 'लीटर' : 'किलो'}` : `${t} ${ml ? 'मिली' : 'ग्राम'}`;
};
const ico = id => `<svg><use href="#${id}"/></svg>`;

/* ---------- small things ---------- */
function toast(msg, action, fn) {
  const t = $('#toast');
  t.innerHTML = `<span>${escHtml(msg)}</span>${action ? `<button type="button">${escHtml(action)}</button>` : ''}`;
  if (action) t.querySelector('button').onclick = () => { t.classList.remove('show'); fn(); };
  t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), action ? 6500 : 2600);
}
function say(text) {
  if (LS.get('mute', false) || !('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'hi-IN'; u.rate = 1;
    const v = speechSynthesis.getVoices().find(x => /^hi/i.test(x.lang)); if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch { /* silent phone */ }
}
function openBox(html, bind) {
  const s = $('#sheet');
  s.innerHTML = `<div class="box" role="dialog" aria-modal="true">${html}</div>`; s.hidden = false;
  s.onclick = e => { if (e.target === s) closeBox(); };
  bind?.($('.box', s)); $('input', s)?.focus();
}
const closeBox = () => { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; };
addEventListener('keydown', e => { if (e.key === 'Escape') closeBox(); });
function askNumber(title, val, done) {
  openBox(`<h2>${escHtml(title)}</h2><form><input inputmode="decimal" value="${val || ''}" aria-label="${escHtml(title)}"><button class="btn ok full">ठीक है</button></form>`, b => {
    const i = $('input', b); i.select();
    $('form', b).onsubmit = e => { e.preventDefault(); const n = parseFloat(i.value.replace(/[^0-9.]/g, '')); closeBox(); if (n >= 0) done(r2(n)); };
  });
}

/* ---------- the sheet ---------- */
async function api(action, data = {}) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 30000);
  try {
    const r = await fetch(MM.SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, token: token(), ...data }), signal: ctl.signal });
    const j = await r.json();
    if (j.error === 'login') { LS.set('token', ''); render(); }
    return j;
  } finally { clearTimeout(timer); }
}
const waiting = () => entries.filter(e => !e.synced).length;
async function sync() {
  paintSync();
  if (!connected() || !token() || busy || !waiting()) return;
  busy = true; paintSync();
  try {
    const batch = entries.filter(e => !e.synced).slice(0, 50), r = await api('bikri', { entries: batch });
    if (r.ok) { const s = new Set(r.saved); entries.forEach(e => { if (s.has(e.id)) e.synced = true; }); keep(); }
  } catch { /* no internet: tries again */ } finally { busy = false; paintSync(); }
}
function keep() {
  const old = dayOf(new Date(Date.now() - 45 * 864e5));
  entries = entries.filter(e => !e.synced || !connected() || e.day >= old || e.pay === 'उधार' || e.deposit);
  LS.set('entries', entries);
}
function paintSync() {
  const b = $('#sync'), n = waiting();
  b.textContent = !connected() ? 'डेमो' : !token() ? 'लॉगिन बाकी' : busy ? 'शीट में जा रहा है…' : n ? `${n} एंट्री भेजनी बाकी` : 'शीट से जुड़ा है ✓';
}
setInterval(sync, 20000); addEventListener('online', sync);
$('#sync').onclick = () => openBox(`<h2>दुकान की सेटिंग</h2>
  <p class="said">${!connected() ? 'अभी डेमो चल रहा है। हिसाब सिर्फ़ इसी फ़ोन में रहता है, शीट जुड़ते ही वहाँ जाने लगेगा।' : waiting() ? 'इंटरनेट आते ही बाकी एंट्री शीट में चली जाएंगी।' : 'सब कुछ शीट में लिखा जा चुका है।'}</p>
  <div class="row"><button class="btn lite full" data-a="mute">${LS.get('mute', false) ? 'बोलकर बताना चालू करें' : 'बोलकर बताना बंद करें'}</button>
  ${connected() && token() ? '<button class="btn no full" data-a="out">लॉग आउट</button>' : ''}${!connected() ? '<button class="btn no full" data-a="wipe">डेमो का हिसाब मिटाएँ</button>' : ''}</div>`, b => b.onclick = e => {
  const a = e.target.dataset.a; if (!a) return;
  if (a === 'mute') LS.set('mute', !LS.get('mute', false));
  if (a === 'out') { if (waiting()) return toast('पहले बाकी एंट्री शीट में जाने दीजिए'); LS.set('token', ''); entries = []; keep(); }
  if (a === 'wipe') { entries = []; keep(); }
  closeBox(); render();
});

/* ---------- listening ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, live = '';
function listen() {
  if (rec) { rec.stop(); return; }
  if (!SR) { toast('इस ब्राउज़र में माइक नहीं चलता। Chrome में खोलिए, या नीचे लिखिए।'); $('#typed')?.focus(); return; }
  window.speechSynthesis?.cancel();
  const r = rec = new SR(); let heard = '', bad = '';
  r.lang = 'hi-IN'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  r.onresult = e => { heard = [...e.results].map(x => x[0].transcript).join(' '); live = heard; const h = $('#heard'); if (h) { h.textContent = heard; h.classList.add('live'); } };
  r.onerror = e => { bad = e.error; };
  r.onend = () => {
    rec = null; live = '';
    if (/not-allowed|service-not|audio-capture/.test(bad)) note = 'माइक की इजाज़त नहीं मिली। ब्राउज़र में माइक चालू कीजिए।';
    else if (bad === 'network') note = 'बोलने के लिए इंटरनेट चाहिए। अभी नीचे लिखकर जोड़ सकते हैं।';
    else if (!heard) note = 'कुछ सुनाई नहीं दिया। फिर से दबाकर बोलिए।';
    else return take(heard);
    render();
  };
  try { r.start(); navigator.vibrate?.(30); note = ''; } catch { rec = null; }
  paintMic();
}
function paintMic() {
  const m = $('#mic'); if (!m) return;
  m.classList.toggle('on', !!rec); m.setAttribute('aria-label', rec ? 'सुनना बंद करें' : 'बोलिए');
  $('#mhead').textContent = rec ? 'सुन रहा हूँ…' : bill ? 'और सामान जोड़िए' : 'दबाकर बोलिए';
  if (rec) { $('#heard').textContent = 'सामान, कितना, और चाहें तो दाम बोलिए'; $('#heard').classList.remove('live'); }
}

/** Heard or typed words → lines on the bill */
async function take(text) {
  if (!products.length) { note = 'सामान की लिस्ट अभी खुल रही है, एक पल रुकिए।'; render(); return; }
  let s = understand(text, products);
  const lost = s.lines.some(l => !l.id && l.said) || (!s.lines.length && !s.deposit);
  if (lost && connected() && token() && navigator.onLine) {
    note = 'समझ रहा हूँ…'; render();
    try { const r = await api('samjho', { text }); if (r.ok && r.sale) s = fromAI(r.sale, text) || s; } catch { /* the phone's own reading stays */ }
  }
  note = '';
  if (s.deposit) return askDeposit(s.cust, s.deposit, s.pay || 'नकद');
  if (!s.lines.length) { note = `“${text}” में सामान समझ नहीं आया। जैसे बोलिए: दो किलो चीनी।`; render(); return; }
  if (!bill) bill = { lines: [], total: 0, pay: '', cust: '', text: '' };
  const first = !bill.lines.length;
  bill.lines.push(...s.lines.map(l => ({ id: l.id, title: l.title, en: l.en || l.title, size: l.size, qty: l.qty, rate: l.rate, amount: l.amount, sure: l.sure, said: l.said, alts: (l.alts || []).map(a => ({ id: a.p.id, qty: a.qty, rate: a.rate, amount: a.amount })) })));
  bill.text = [bill.text, text].filter(Boolean).join(' + ').slice(0, 300);
  bill.pay = s.pay || bill.pay; bill.cust = s.cust || bill.cust;
  sum(); if (first && s.total) bill.total = s.total;
  render(); $('.bill')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function fromAI(a, text) {
  const units = { kg: 'kg', gm: 'gm', g: 'gm', l: 'l', ml: 'ml', pc: 'pc', doz: 'doz' }, n = v => { v = Number(v); return v > 0 && v < 1e6 ? v : 0; };
  if (n(a.deposit)) return { deposit: n(a.deposit), cust: String(a.cust || ''), pay: a.pay, lines: [] };
  const lines = (Array.isArray(a.items) ? a.items : []).slice(0, 40).map(i => {
    const it = { name: String(i.name || ''), qty: n(i.qty) || 1, unit: units[i.unit] || '', count: 0, pack: n(i.pack), amount: n(i.amount) }, c = matchItem(it, products), b = c[0];
    if (!it.name && !it.amount) return null;
    return b ? { id: b.p.id, title: b.p.title_hi || b.p.title, en: b.p.title, size: b.p.description || '', qty: b.qty, rate: b.rate, amount: b.amount, sure: b.score > .78 && !b.miss && b.amount > 0, said: it.name, alts: c }
      : { id: '', title: it.name || 'खुला सामान', size: '', qty: it.unit === 'kg' || it.unit === 'gm' ? 1 : it.qty, rate: it.amount || it.pack, amount: it.amount || it.pack * it.qty, sure: false, said: it.name, alts: [] };
  }).filter(Boolean);
  return lines.length ? { lines, total: n(a.total), pay: ['नकद', 'UPI', 'उधार'].includes(a.pay) ? a.pay : '', cust: String(a.cust || '').slice(0, 60), text } : null;
}
const sum = () => { bill.total = r2(bill.lines.reduce((a, l) => a + l.amount, 0)); };

/* ---------- saving ---------- */
function save(pay, cust = '') {
  if (!bill?.lines.length) return;
  if (!(bill.total > 0)) return askNumber('कुल कितने रुपये?', '', n => { bill.total = n; save(pay, cust); });
  const now = new Date(), diff = r2(bill.total - bill.lines.reduce((a, l) => a + l.amount, 0));
  const lines = bill.lines.map(({ id, title, en, size, qty, rate, amount }) => ({ id, title, en, size, qty: r2(qty * 1000) / 1000, rate, amount }));
  if (diff) lines.push({ id: '', title: diff < 0 ? 'छूट' : 'दाम का फ़र्क', en: diff < 0 ? 'CHHOOT' : 'DAAM KA FARK', size: '', qty: 1, rate: diff, amount: diff });
  const e = { id: `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, day: today(), time: `${pad(now.getHours())}:${pad(now.getMinutes())}`, pay, cust, total: bill.total, text: bill.text, lines, synced: false };
  const undo = bill;
  entries.unshift(e); keep(); bill = null; render(); scrollTo({ top: 0, behavior: 'smooth' });
  navigator.vibrate?.([40, 40, 40]);
  say(`लिख दिया। ${Math.round(e.total)} रुपये, ${pay === 'उधार' ? `${cust} के खाते में` : pay === 'UPI' ? 'यू पी आई' : 'नकद'}।`);
  toast(`${rs(e.total)} ${pay === 'उधार' ? `${cust} के खाते में` : pay} लिख दिया`, 'वापस लें', () => { drop(e.id); bill = undo; tab = 'bolo'; render(); });
  setTimeout(sync, 7000);                       // a moment to take it back
}
function drop(id) {
  const e = entries.find(x => x.id === id); entries = entries.filter(x => x.id !== id); keep();
  if (connected() && token() && (!e || e.synced)) return api('hatao', { id }).catch(() => toast('इंटरनेट नहीं है। शीट से अभी नहीं हटा।'));
}
function knownNames() {
  const m = new Map(); (LS.get('names', [])).forEach(n => m.set(n, 1));
  entries.forEach(e => e.cust && m.set(e.cust, 1)); return [...m.keys()];
}
function askName(title, val, done) {
  const names = knownNames().slice(0, 12);
  openBox(`<h2>${escHtml(title)}</h2><form><input value="${escHtml(val || '')}" placeholder="ग्राहक का नाम" aria-label="ग्राहक का नाम" maxlength="60" autocomplete="off">
    ${names.length ? `<div class="names">${names.map(n => `<button type="button">${escHtml(n)}</button>`).join('')}</div>` : ''}<button class="btn ok full">लिख दीजिए</button></form>`, b => {
    const go = n => { n = n.trim().replace(/\s+/g, ' '); if (!n) return; closeBox(); LS.set('names', [n, ...LS.get('names', []).filter(x => x !== n)].slice(0, 40)); done(n); };
    $('form', b).onsubmit = e => { e.preventDefault(); go($('input', b).value); };
    b.querySelectorAll('.names button').forEach(x => x.onclick = () => go(x.textContent));
  });
}
function askDeposit(cust, amount, pay) {
  askName(`${rs(amount)} किसने जमा किए?`, cust, n => {
    const now = new Date();
    entries.unshift({ id: `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, day: today(), time: `${pad(now.getHours())}:${pad(now.getMinutes())}`, cust: n, deposit: amount, pay, total: 0, lines: [], synced: false });
    keep(); render(); say(`${n} के ${Math.round(amount)} रुपये जमा।`); toast(`${n} के ${rs(amount)} जमा लिख दिए`); setTimeout(sync, 1500);
  });
}

/* ---------- screens ---------- */
const V = {};
V.bolo = el => {
  const t = entries.filter(e => e.day === today() && !e.deposit), total = t.reduce((a, e) => a + e.total, 0);
  const eg = ['दो किलो चीनी, एक मैगी पाँच वाली', 'आधा किलो अरहर दाल, सौ ग्राम जीरा, रमेश के खाते में', 'रमेश ने पाँच सौ रुपये जमा किए'];
  el.innerHTML = `
    <div class="today"><span>आज की बिना पर्ची बिक्री</span><b class="num">${rs(total)}</b></div>
    <section class="talk">
      <button class="mic" id="mic" type="button">${ico('i-mic')}</button>
      <h1 id="mhead"></h1>
      <p class="heard" id="heard" aria-live="polite">${escHtml(note || (products.length ? 'जो बिका, बस बोल दीजिए' : 'सामान की लिस्ट खुल रही है…'))}</p>
      <form class="write" id="wform"><input id="typed" placeholder="या यहाँ लिखिए" aria-label="यहाँ लिखिए" autocomplete="off" enterkeyhint="done"><button>जोड़ो</button></form>
    </section>
    ${bill ? billHtml() : `<div class="eg"><p>ऐसे बोलिए (दबाकर देख सकते हैं):</p>${eg.map(x => `<button type="button">“${x}”</button>`).join('')}</div>`}`;
  $('#mic').onclick = listen; paintMic();
  $('#wform').onsubmit = e => { e.preventDefault(); const v = $('#typed').value.trim(); if (v) { document.activeElement?.blur(); take(v); } };
  el.querySelectorAll('.eg button').forEach(b => b.onclick = () => take(b.textContent.replace(/[“”]/g, '')));
  if (bill) bindBill(el);
};
function billHtml() {
  return `<section class="bill"><h2>यह लिखूँ?</h2><p class="said">“${escHtml(bill.text)}”</p>
    ${bill.lines.map((l, i) => { const p = products.find(x => x.id === l.id); return `<div class="ln${l.sure ? '' : ' doubt'}" data-i="${i}">
      <button class="nm" type="button" data-a="change">${escHtml(l.title)}<small>${escHtml([p ? niceName(l.en) : '', p ? niceSize(p) : l.size, l.rate ? `भाव ${rs(l.rate)}` : ''].filter(Boolean).join(' · '))}</small></button>
      <button class="am" type="button" data-a="amt" aria-label="दाम बदलें">${l.amount ? rs(l.amount) : 'दाम?'}</button>
      ${l.sure ? '' : `<span class="chk">${l.id ? 'क्या यही सामान है? नहीं तो “बदलें” दबाइए' : 'यह लिस्ट में नहीं मिला। दाम लिख दीजिए या “बदलें” दबाइए'}</span>`}
      <div class="qt"><button type="button" data-a="less" aria-label="कम">−</button><b>${qtyText(l)}</b><button type="button" data-a="more" aria-label="ज़्यादा">+</button><button class="chg" type="button" data-a="change">बदलें</button><button class="rm" type="button" data-a="rm">हटाएँ</button></div></div>`; }).join('')}
    <div class="tot"><span>कुल</span><button type="button" id="total" aria-label="कुल बदलें">${rs(bill.total)}</button></div>
    <div class="pay"><button class="pc${bill.pay === 'नकद' ? ' hint' : ''}" type="button" data-p="नकद">नकद<small>पैसे मिल गए</small></button><button class="pu${bill.pay === 'UPI' ? ' hint' : ''}" type="button" data-p="UPI">UPI<small>फ़ोन से आए</small></button><button class="pk${bill.pay === 'उधार' ? ' hint' : ''}" type="button" data-p="उधार">उधार<small>${bill.cust ? escHtml(bill.cust) : 'खाते में लिखो'}</small></button></div>
    <button class="link" type="button" id="cancel">रहने दो, मत लिखो</button></section>`;
}
function bindBill(el) {
  el.querySelectorAll('.ln').forEach(row => row.onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a, i = +row.dataset.i, l = bill.lines[i]; if (!a) return;
    if (a === 'rm') { bill.lines.splice(i, 1); if (!bill.lines.length) bill = null; else sum(); return render(); }
    if (a === 'amt') return askNumber(l.title, l.amount, n => { l.amount = n; l.rate = l.qty ? r2(n / l.qty) : n; l.sure = true; sum(); render(); });
    if (a === 'change') return change(i);
    const step = Number.isInteger(l.qty) ? 1 : .25;
    l.qty = Math.max(a === 'less' ? step : 0, r2(l.qty + (a === 'more' ? step : -step))); l.amount = r2(l.qty * l.rate); sum(); render();
  });
  $('#total').onclick = () => askNumber('कुल कितने रुपये लिए?', bill.total, n => { bill.total = n; render(); });
  $('#cancel').onclick = () => { bill = null; note = ''; render(); };
  el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => b.dataset.p === 'उधार' ? askName('किसके खाते में?', bill.cust, n => save('उधार', n)) : save(b.dataset.p));
}
function change(i) {
  const l = bill.lines[i];
  const row = (p, amt) => `<button class="opt" type="button" data-id="${escHtml(p.id)}"><span>${escHtml(p.title_hi || p.title)}<small>${escHtml(niceName(p.title))} · ${escHtml(niceSize(p))}${p.stock <= 0 ? ' · स्टॉक ख़त्म' : ''}</small></span><b>${amt ? rs(amt) : ''}</b></button>`;
  openBox(`<h2>कौन सा सामान?</h2><input placeholder="नाम लिखकर ढूँढिए" aria-label="सामान ढूँढिए" autocomplete="off"><div id="opts"></div>`, b => {
    const show = q => {
      const list = q ? products.filter(p => mmMatches(p, mmQueryTerms(q))).sort((a, c) => (c.stock > 0) - (a.stock > 0)).slice(0, 30).map(p => row(p, prepProduct(p).rate)) : l.alts.map(a => row(products.find(p => p.id === a.id), a.amount));
      $('#opts').innerHTML = list.join('') || '<p class="empty">ऊपर नाम लिखिए</p>';
    };
    show(''); $('input', b).oninput = e => show(e.target.value.trim());
    $('#opts').onclick = e => {
      const id = e.target.closest('[data-id]')?.dataset.id; if (!id) return;
      const p = products.find(x => x.id === id), a = l.alts.find(x => x.id === id), rate = a ? a.rate : prepProduct(p).rate, qty = a ? a.qty : (Number.isInteger(l.qty) ? l.qty : 1);
      Object.assign(l, { id, title: p.title_hi || p.title, en: p.title, size: p.description, qty, rate, amount: a ? a.amount : r2(qty * rate), sure: true });
      sum(); closeBox(); render();
    };
  });
}

let day = today(), remote = null;
V.aaj = async (el, again) => {
  if (!again) { remote = null; if (connected() && token()) api('bikriList', { from: day, to: day }).then(r => { if (r.ok && tab === 'aaj') { remote = r.entries; V.aaj($('#view'), true); } }).catch(() => {}); }
  const local = entries.filter(e => e.day === day), seen = new Set((remote || []).map(e => e.id));
  const list = remote ? [...local.filter(e => !seen.has(e.id) && !e.synced), ...remote.slice().reverse()] : local;
  const sales = list.filter(e => !e.deposit), by = p => r2(sales.filter(e => e.pay === p).reduce((a, e) => a + e.total, 0)), total = r2(sales.reduce((a, e) => a + e.total, 0));
  const dep = r2(list.filter(e => e.deposit).reduce((a, e) => a + e.deposit, 0));
  const items = {}; sales.forEach(e => e.lines.forEach(l => { const k = l.id || l.title, x = items[k] ||= { id: l.id, title: l.title, size: l.size, qty: 0, amount: 0 }; x.qty = r2(x.qty + +l.qty); x.amount = r2(x.amount + +l.amount); }));
  const top = Object.values(items).filter(x => x.id || !/^(दाम का फ़र्क|छूट|CHHOOT|DAAM KA FARK)$/.test(x.title)).sort((a, b) => b.amount - a.amount);
  const low = top.map(x => ({ x, p: products.find(p => p.id === x.id) })).filter(o => o.p && o.p.stock > 0 && o.p.stock - o.x.qty <= 5).slice(0, 8);
  const hi = x => products.find(p => p.id === x.id)?.title_hi || x.title;
  el.innerHTML = `
    <div class="dayp"><input type="date" id="dayin" value="${day}" max="${today()}" aria-label="तारीख"><button class="btn lite" id="tell" type="button">सुनाओ</button></div>
    <section class="big"><p>${dayText(day)} की बिना पर्ची बिक्री</p><b class="num">${rs(total)}</b>
      <div class="split"><div>नकद<b>${rs(by('नकद'))}</b></div><div>UPI<b>${rs(by('UPI'))}</b></div><div>उधार<b>${rs(by('उधार'))}</b></div></div>
      ${dep ? `<p style="margin-top:10px">उधार वापस आया: ${rs(dep)}</p>` : ''}</section>
    ${sales.length ? `<div class="row" style="margin-top:12px"><button class="btn lite" id="marg" type="button">Marg की लिस्ट</button><button class="btn lite" id="wa" type="button">WhatsApp पर भेजें</button></div>` : ''}
    ${low.length ? `<section class="card"><h2>जल्दी मँगाना है</h2>${low.map(o => `<div class="en"><p>${escHtml(hi(o.x))} <small>${escHtml(niceSize(o.p))}</small></p><b>${Math.max(0, r2(o.p.stock - o.x.qty))} बचा</b></div>`).join('')}</section>` : ''}
    ${top.length ? `<section class="card"><h2>क्या-क्या बिका</h2>${top.slice(0, 10).map(x => `<div class="en"><p>${escHtml(hi(x))} <small>${escHtml(x.size || '')} × ${x.qty}</small></p><b>${rs(x.amount)}</b></div>`).join('')}</section>` : ''}
    <section class="card"><h2>सारी एंट्री</h2>${list.length ? list.map(e => `<div class="en" data-id="${escHtml(e.id)}"><p>${e.deposit ? `${escHtml(e.cust)} ने जमा किए` : e.lines.map(l => `${escHtml(products.find(p => p.id === l.id)?.title_hi || l.title)}${l.qty != 1 ? ` × ${l.qty}` : ''}`).join(', ')}<br><small>${escHtml(e.time || '')} ${escHtml(e.pay || '')}${e.cust && !e.deposit ? ' · ' + escHtml(e.cust) : ''}${e.synced === false && connected() ? ' · भेजना बाकी' : ''}</small></p><b>${rs(e.deposit || e.total)}</b><div class="row">${e.deposit ? '' : '<button class="link" type="button" data-a="slip">पर्ची</button>'}<button class="link" type="button" data-a="del" style="color:var(--red)">मिटाएँ</button></div></div>`).join('') : '<p class="empty">इस दिन की कोई एंट्री नहीं। “बोलिए” दबाकर पहली बिक्री लिखिए।</p>'}</section>`;
  $('#dayin').onchange = e => { day = e.target.value || today(); V.aaj(el); };
  $('#tell').onclick = () => { const m = LS.get('mute', false); LS.set('mute', false); say(`${dayText(day)} की बिक्री ${Math.round(total)} रुपये। नकद ${Math.round(by('नकद'))}, यू पी आई ${Math.round(by('UPI'))}, और उधार ${Math.round(by('उधार'))}।`); LS.set('mute', m); };
  if ($('#marg')) $('#marg').onclick = () => margList(top);
  if ($('#wa')) $('#wa').onclick = () => open(`https://wa.me/?text=${encodeURIComponent(`*माया मार्ट, ${dayText(day)} (${day})*\nबिना पर्ची बिक्री: ${rs(total)}\nनकद ${rs(by('नकद'))} | UPI ${rs(by('UPI'))} | उधार ${rs(by('उधार'))}${dep ? `\nउधार वापस आया: ${rs(dep)}` : ''}\n\n${top.slice(0, 25).map(x => `• ${hi(x)} ${x.size || ''} × ${x.qty} = ${rs(x.amount)}`).join('\n')}`)}`, '_blank');
  el.querySelectorAll('.en [data-a]').forEach(b => b.onclick = async () => {
    const e = list.find(x => x.id === b.closest('.en').dataset.id);
    if (b.dataset.a === 'slip') return slip(e);
    if (b.dataset.sure) { b.disabled = true; await drop(e.id); toast('मिटा दिया'); V.aaj(el); } else { b.dataset.sure = 1; b.textContent = 'पक्का मिटाएँ?'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'मिटाएँ'; }, 3000); }
  });
};
function margList(items) {
  const rows = [['Marg Code', 'Item', 'Size', 'Qty', 'Amount'], ...items.map(x => [x.id, products.find(p => p.id === x.id)?.title || x.title, x.size, x.qty, x.amount])];
  openBox(`<h2>Marg में चढ़ाने की लिस्ट</h2><p class="said">दिन भर का बिना पर्ची सामान, Marg के कोड के साथ। Marg में एक ही बिल में चढ़ा दीजिए, स्टॉक मिल जाएगा।</p>
    ${items.map(x => `<div class="en"><p>${escHtml(x.id || '—')} <small>${escHtml(products.find(p => p.id === x.id)?.title || x.title)} ${escHtml(x.size || '')}</small></p><b>× ${x.qty}</b></div>`).join('')}
    <button class="btn full" type="button" id="csv" style="margin-top:12px">Excel फ़ाइल उतारें</button>`, () => {
    $('#csv').onclick = () => {
      const cell = v => { v = String(v ?? ''); if (/^[=+\-@]/.test(v) && isNaN(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
      a.download = `maya-mart-bina-parchi-${day}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
  });
}
function slip(e) {
  const name = l => products.find(p => p.id === l.id)?.title_hi || l.title;
  openBox(`<h2>पर्ची</h2><form><input inputmode="numeric" placeholder="ग्राहक का मोबाइल नंबर" aria-label="ग्राहक का मोबाइल नंबर" maxlength="13"><div class="row"><button class="btn ok full">WhatsApp पर भेजें</button><button class="btn lite full" type="button" id="pr">प्रिंट करें</button></div></form>`, b => {
    $('form', b).onsubmit = ev => {
      ev.preventDefault(); const ph = $('input', b).value.replace(/\D/g, '').slice(-10); if (ph && ph.length !== 10) return toast('10 अंक का नंबर लिखिए');
      open(`https://wa.me/${ph ? '91' + ph : ''}?text=${encodeURIComponent(`*माया मार्ट, मऊ*\n${e.day} ${e.time}\n\n${e.lines.map(l => `${name(l)} ${l.size || ''} × ${l.qty} = ${rs(l.amount)}`).join('\n')}\n\n*कुल ${rs(e.total)}* (${e.pay})\nधन्यवाद, फिर आइए`)}`, '_blank'); closeBox();
    };
    $('#pr').onclick = () => {
      $('#slip').innerHTML = `<h1>माया मार्ट</h1><p>सहादतपुरा, मऊ · 9278224984<br>${e.day} ${escHtml(e.time)}${e.cust ? `<br>${escHtml(e.cust)}` : ''}</p><table>${e.lines.map(l => `<tr><td>${escHtml(name(l))} ${escHtml(l.size || '')} × ${l.qty}</td><td>${fmtMoney(l.amount)}</td></tr>`).join('')}</table><div class="t"><span>कुल</span><span>${rs(e.total)}</span></div><p>${escHtml(e.pay)} · धन्यवाद</p>`;
      closeBox(); setTimeout(print, 60);
    };
  });
}

const local = () => { const m = {}; entries.slice().reverse().forEach(e => { if (e.pay !== 'उधार' && !e.deposit) return; const k = e.cust || 'बिना नाम', x = m[k] ||= { name: k, due: 0, log: [] }; const t = e.deposit ? 0 : e.total, p = e.deposit || 0; x.due = r2(x.due + t - p); x.log.push({ id: e.id, day: e.day, took: t, paid: p }); }); return Object.values(m); };
V.udhaar = async el => {
  const paint = list => {
    list = list.sort((a, b) => b.due - a.due); const total = r2(list.reduce((a, x) => a + Math.max(0, x.due), 0));
    LS.set('names', [...new Set([...LS.get('names', []), ...list.map(x => x.name)])].slice(0, 200));
    el.innerHTML = `<section class="big"><p>कुल उधार बाकी</p><b class="num">${rs(total)}</b></section>
      <section class="card">${list.length ? list.map((x, i) => `<div class="en"><p><strong>${escHtml(x.name)}</strong><br><small>पिछला: ${escHtml(dayText(x.log[x.log.length - 1].day))}</small></p><b style="color:${x.due > 0 ? 'var(--red)' : 'var(--green)'}">${x.due > 0 ? rs(x.due) : 'चुकता'}</b>
        <div class="row"><button class="link" type="button" data-a="jama" data-i="${i}">पैसे जमा</button><button class="link" type="button" data-a="log" data-i="${i}">पूरा खाता</button>${x.due > 0 ? `<button class="link" type="button" data-a="yaad" data-i="${i}">याद दिलाएँ</button>` : ''}</div></div>`).join('') : '<p class="empty">अभी कोई उधार नहीं। बिक्री बोलकर “उधार” दबाइए, खाता अपने आप बन जाएगा।</p>'}</section>`;
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const x = list[+b.dataset.i];
      if (b.dataset.a === 'jama') askNumber(`${x.name} ने कितने दिए?`, x.due > 0 ? x.due : '', n => n && askDeposit(x.name, n, 'नकद'));
      if (b.dataset.a === 'yaad') open(`https://wa.me/?text=${encodeURIComponent(`नमस्ते ${x.name} जी, माया मार्ट में आपके खाते में ${rs(x.due)} बाकी हैं। सुविधा हो तो जमा कर दीजिए। धन्यवाद।`)}`, '_blank');
      if (b.dataset.a === 'log') openBox(`<h2>${escHtml(x.name)}</h2>${x.log.slice().reverse().map(g => `<div class="en"><p>${escHtml(dayText(g.day))}<br><small>${g.paid ? 'जमा किए' : 'सामान लिया'}</small></p><b style="color:${g.paid ? 'var(--green)' : 'var(--red)'}">${g.paid ? '−' : '+'}${rs(g.paid || g.took)}</b></div>`).join('')}<div class="tot"><span>बाकी</span><strong class="num" style="font-size:30px">${rs(x.due)}</strong></div>`);
    });
  };
  if (!connected() || !token()) return paint(local());
  el.innerHTML = '<p class="empty">खाता खुल रहा है…</p>';
  try { if (waiting()) await sync(); const r = await api('khata'); if (tab === 'udhaar') r.ok ? paint(r.khata) : fail(el, r.error); } catch { if (tab === 'udhaar') paint(local()); }
};
const fail = (el, msg) => { el.innerHTML = `<p class="empty">${escHtml(msg === 'login' ? 'फिर से लॉगिन कीजिए।' : msg || 'शीट से जवाब नहीं आया। इंटरनेट देखकर फिर कोशिश कीजिए।')}</p>`; };
const later = what => `<div class="empty">${what}<br><br>अभी डेमो चल रहा है। शीट जुड़ते ही सब यहीं दिखेगा।</div>`;

V.orders = async el => {
  if (!connected()) { el.innerHTML = later('वेबसाइट से आए ऑर्डर यहाँ दिखेंगे।'); return; }
  el.innerHTML = '<p class="empty">ऑर्डर खुल रहे हैं…</p>';
  try {
    const r = await api('orders'); if (tab !== 'orders') return; if (!r.ok) return fail(el, r.error);
    const hi = { Pending: 'बाकी', Ready: 'तैयार', Delivered: 'पहुँच गया', Cancelled: 'रद्द' };
    dot('orders', r.orders.filter(o => o.status === 'Pending').length);
    el.innerHTML = `<section class="card"><h2>वेबसाइट के ऑर्डर</h2>${r.orders.length ? r.orders.map(o => `<div class="en" data-id="${escHtml(o.id)}"><p><strong>${escHtml(o.name)}</strong> <span class="tag ${o.status === 'Delivered' ? 'done' : 'wait'}">${hi[o.status] || escHtml(o.status)}</span><br><small>${escHtml(o.at)} · ${escHtml(o.type)} · ${escHtml(o.pay)}</small><br>${escHtml(o.items).replace(/\n/g, '<br>')}${o.address ? `<br><small>${escHtml(o.address)}</small>` : ''}</p><b>${rs(o.total)}</b>
      <div class="row"><a class="link" href="tel:${escHtml(o.phone.replace(/[^\d+]/g, ''))}">फ़ोन करें</a>${o.status !== 'Delivered' && o.status !== 'Cancelled' ? `${o.status === 'Pending' ? '<button class="link" type="button" data-s="Ready">तैयार है</button>' : ''}<button class="link" type="button" data-s="Delivered">पहुँच गया</button><button class="link" type="button" data-s="Cancelled" style="color:var(--red)">रद्द</button>` : ''}</div></div>`).join('') : '<p class="empty">अभी कोई ऑर्डर नहीं आया।</p>'}</section>`;
    el.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => { b.disabled = true; const x = await api('orderSet', { id: b.closest('.en').dataset.id, status: b.dataset.s }).catch(() => ({})); x.ok ? V.orders(el) : (b.disabled = false, toast('नहीं बदला, फिर कोशिश कीजिए')); });
  } catch { fail(el); }
};
V.reviews = async el => {
  if (!connected()) { el.innerHTML = later('ग्राहकों के रिव्यू यहाँ आएंगे। “दिखाएँ” दबाने पर ही वेबसाइट पर दिखेंगे।'); return; }
  el.innerHTML = '<p class="empty">रिव्यू खुल रहे हैं…</p>';
  try {
    const r = await api('reviews'); if (tab !== 'reviews') return; if (!r.ok) return fail(el, r.error);
    const w = r.reviews.filter(x => x.status === 'pending'), o = r.reviews.filter(x => x.status !== 'pending'); dot('reviews', w.length);
    const card = x => `<div class="en" data-id="${escHtml(x.id)}"><p><strong>${escHtml(x.name)}</strong> <span class="stars">${'★'.repeat(Math.max(1, Math.min(5, x.rating)))}</span><br>${escHtml(x.review)}<br><small>${escHtml(x.at)}${x.status === 'approved' ? ' · वेबसाइट पर दिख रहा है' : x.status === 'rejected' ? ' · छिपा हुआ' : ''}</small></p><span></span>
      <div class="row">${x.status !== 'approved' ? '<button class="btn ok" type="button" data-s="approved">दिखाएँ</button>' : ''}${x.status !== 'rejected' ? '<button class="btn lite" type="button" data-s="rejected">छिपाएँ</button>' : ''}<button class="link" type="button" data-s="delete" style="color:var(--red)">मिटाएँ</button></div></div>`;
    el.innerHTML = `<section class="card"><h2>नए रिव्यू</h2>${w.map(card).join('') || '<p class="empty">कोई नया रिव्यू नहीं।</p>'}</section>${o.length ? `<section class="card"><h2>देखे हुए</h2>${o.map(card).join('')}</section>` : ''}`;
    el.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => {
      if (b.dataset.s === 'delete' && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'पक्का मिटाएँ?'; return; }
      b.disabled = true; const x = await api('reviewSet', { id: b.closest('.en').dataset.id, status: b.dataset.s }).catch(() => ({})); x.ok ? V.reviews(el) : (b.disabled = false, toast('नहीं बदला, फिर कोशिश कीजिए'));
    });
  } catch { fail(el); }
};
const dot = (t, n) => { const d = $(`[data-tab=${t}] .dot`); d.hidden = !n; d.textContent = n; };
function login(el) {
  el.innerHTML = `<section class="card login"><h2>दुकान का पासवर्ड</h2><form><input class="pw" type="password" autocomplete="current-password" aria-label="पासवर्ड" required><p class="err" role="alert"></p><button class="btn full">खोलिए</button></form></section>`;
  $('form', el).onsubmit = async e => {
    e.preventDefault(); const b = $('button', el), er = $('.err', el); b.disabled = true; er.textContent = '';
    try { const r = await api('login', { password: $('input', el).value }); if (r.ok) { LS.set('token', r.token); render(); sync(); } else er.textContent = r.error || 'नहीं खुला'; }
    catch { er.textContent = 'शीट से जवाब नहीं आया। इंटरनेट देखिए।'; } finally { b.disabled = false; }
  };
}
function render() {
  const need = connected() && !token();
  $('#tabs').hidden = need; paintSync();
  document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'); });
  need ? login($('#view')) : V[tab]($('#view'));
}
$('#tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab; if (tab === 'aaj') day = today(); note = ''; scrollTo(0, 0); render(); };

/* ---------- start ---------- */
render(); sync();
loadCatalog((list) => { products = list; if (tab === 'bolo' && !rec && document.activeElement?.id !== 'typed') render(); }).catch(() => { note = 'सामान की लिस्ट नहीं खुली। इंटरनेट देखकर पेज दोबारा खोलिए।'; render(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/service-worker.js').catch(() => {});
