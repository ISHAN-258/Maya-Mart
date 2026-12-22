/* =============================================
   MAYA MART – extras.js  (loaded before app.js)
   Settings from the sheet, Retail/Wholesale, Hindi+English search,
   order IDs + order record, UPI, re-order and saved lists.
   ============================================= */
'use strict';

const MM = {
  // Apps Script web app that saves orders + reviews (see apps-script/Code.gs).
  // Paste the /exec link here after deploying, or put it in the settings tab as orders_url.
  SCRIPT_URL: '',
  SETTINGS_TAB: 'settings',
  defaults: {
    offer_banner: '',
    delivery_charge: 0,
    free_delivery_above: 0,
    min_order: 0,
    open_time: '08:00',
    close_time: '21:30',
    upi_id: '',
    upi_name: 'Maya Mart',
    google_review_url: '',
    whatsapp: '',
    orders_url: '',
  },
  settings: null,
};

/* ---------------- settings tab: two columns, key | value ---------------- */
async function loadShopSettings(sheetId) {
  MM.settings = { ...MM.defaults };
  try {
    const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(MM.SETTINGS_TAB)}&headers=1&nocache=${Date.now()}`;
    const res = await fetch(url);
    const text = await res.text();
    const json = JSON.parse(text.replace(/^[^\(]*\(/, '').replace(/\);\s*$/, ''));
    (json.table?.rows || []).forEach(r => {
      const k = r.c?.[0]?.v, v = r.c?.[1]?.f ?? r.c?.[1]?.v;
      if (k != null && v != null && String(k).trim()) MM.settings[String(k).trim().toLowerCase().replace(/\s+/g, '_')] = String(v).trim();
    });
  } catch (e) { /* no settings tab yet: defaults */ }
  for (const k of ['delivery_charge', 'free_delivery_above', 'min_order']) MM.settings[k] = parseFloat(MM.settings[k]) || 0;
  if (MM.settings.orders_url && !MM.SCRIPT_URL) MM.SCRIPT_URL = MM.settings.orders_url;
  return MM.settings;
}

/** { open: bool, text } from open_time / close_time (24h, shop's local time) */
function shopStatus(now = new Date()) {
  const s = MM.settings || MM.defaults;
  const toMin = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; };
  const o = toMin(s.open_time), c = toMin(s.close_time);
  if (o == null || c == null) return { open: true, text: '' };
  const n = now.getHours() * 60 + now.getMinutes();
  const open = o <= c ? n >= o && n < c : n >= o || n < c;
  const fmt = t => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  return { open, text: open ? `Dukan khuli hai · ${fmt(s.close_time)} tak` : `Dukan abhi band hai · ${fmt(s.open_time)} se khulegi. Order abhi kar sakte hain.` };
}

/* ---------------- Retail / Wholesale ---------------- */
function getPriceMode() { return localStorage.getItem('mm_mode') === 'wholesale' ? 'wholesale' : 'retail'; }
function setPriceMode(mode) { localStorage.setItem('mm_mode', mode === 'wholesale' ? 'wholesale' : 'retail'); }
function hasWholesale(p) { return (p.wholesale_price || 0) > 0; }
/** Price to charge for this product in the current mode */
function priceFor(p) {
  if (getPriceMode() === 'wholesale' && hasWholesale(p)) return p.wholesale_price;
  return p.sale_price || p.price || 0;
}
/** Minimum quantity in the current mode (wholesale can require bulk) */
function minQtyFor(p) {
  return getPriceMode() === 'wholesale' && hasWholesale(p) ? Math.max(1, p.wholesale_min_qty || 1) : 1;
}

/* ---------------- Hindi + English search ---------------- */
// Devanagari -> Roman so "आटा" and "atta" meet in the middle
const MM_DV = { 'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऋ': 'ri' };
const MM_DM = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ं': 'n', 'ँ': 'n', 'ः': 'h', 'ॉ': 'o' };
const MM_DC = { 'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'f', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h', 'ज़': 'j', 'ड़': 'd', 'ढ़': 'dh', 'फ़': 'f', 'क़': 'k' };
function mmDeva2Roman(text) {
  if (!/[\u0900-\u097F]/.test(text)) return text;
  let out = '';
  const ch = [...text.normalize('NFC')];
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i], nx = ch[i + 1];
    if (MM_DC[c]) {
      out += MM_DC[c];
      if (nx === '्') { i++; continue; }
      if (MM_DM[nx]) { out += MM_DM[nx]; i++; continue; }
      if (nx && /[\u0900-\u097F]/.test(nx)) out += 'a';
    } else if (MM_DV[c]) out += MM_DV[c];
    else if (MM_DM[c]) out += MM_DM[c];
    else if (c >= '०' && c <= '९') out += String(c.charCodeAt(0) - 0x0966);
    else if (c === '्' || c === '़') continue;
    else out += c;
  }
  return out;
}
// Same word, different spellings: "aata/atta", "cheeni/chini", "daal/dal"
function mmFold(s) {
  return mmDeva2Roman(String(s || '').toLowerCase())
    .replace(/[^a-z0-9\u0900-\u097F ]+/g, ' ')
    .replace(/ph/g, 'f').replace(/w/g, 'v').replace(/z/g, 'j').replace(/q/g, 'k')
    .replace(/ee|ii/g, 'i').replace(/oo|uu/g, 'u').replace(/aa/g, 'a')
    .replace(/(.)\1+/g, '$1')            // double letters: atta -> ata
    .replace(/\s+/g, ' ').trim();
}
// Common grocery words: Hindi name -> English words used in the catalog
const MM_SYNONYMS = {
  ata: ['atta', 'flour', 'wheat'], maida: ['maida', 'refined flour'], besan: ['besan', 'gram flour'], suji: ['suji', 'sooji', 'rava', 'semolina'],
  chini: ['sugar'], shakar: ['sugar'], gud: ['jaggery'], namak: ['salt'], dal: ['dal', 'daal', 'pulse', 'lentil'], chaval: ['rice', 'basmati'],
  tel: ['oil'], sarson: ['mustard'], ghi: ['ghee'], dudh: ['milk'], dahi: ['curd'], panir: ['paneer'], makhan: ['butter'],
  haldi: ['turmeric', 'haldi'], mirch: ['chilli', 'chili', 'mirch'], dhaniya: ['coriander', 'dhania'], jira: ['jeera', 'cumin'], rai: ['mustard seed'],
  chay: ['tea', 'chai'], chai: ['tea'], kafi: ['coffee'], biskut: ['biscuit'], namkin: ['namkeen'], sabun: ['soap'], sabn: ['soap'],
  sarf: ['detergent', 'surf'], manjan: ['toothpaste'], agarbati: ['agarbatti', 'incense'], dhup: ['dhoop'],
  macis: ['matchbox'], machis: ['matchbox'], anda: ['egg'], ande: ['egg'], cholle: ['chana'], chana: ['chana', 'gram'], rajma: ['rajma', 'kidney bean'],
  poha: ['poha', 'flattened rice'], sevai: ['vermicelli', 'sevai'], papad: ['papad'], achar: ['pickle', 'achar'], masala: ['masala', 'spice'],
};
function mmQueryTerms(q) {
  const base = mmFold(q);
  if (!base) return [];
  // each word can be matched by itself or by a synonym
  return base.split(' ').map(w => {
    const syn = MM_SYNONYMS[w] || MM_SYNONYMS[w.replace(/n$/, '')] || [];
    return [w, ...syn.map(mmFold)];
  });
}
/** Build once per product: everything searchable, folded */
function mmSearchText(p) {
  return mmFold([p.title, p.title_hi, p.brand, p.brand_hi, p.category, p.category_hi, p.subcategory, p.subcategory_hi, p.description, p.keywords, p.id, p.barcode].filter(Boolean).join(' '));
}
// Consonants only: "arhar" and "arahar", "haldi" and "haladi" look the same
const mmSkel = s => s.replace(/[aeiou]/g, '');
/** Every query word (or one of its synonyms) must appear */
function mmMatches(p, terms) {
  if (!terms.length) return true;
  const hay = p._s || (p._s = mmSearchText(p));
  const skelWords = p._k || (p._k = hay.split(' ').map(mmSkel));
  const wordHay = ' ' + hay;
  // short words must start a word ("ata" should not match "tata"); longer ones can be anywhere
  const hit = a => a.length <= 3 ? wordHay.includes(' ' + a) : hay.includes(a) || (mmSkel(a).length >= 3 && skelWords.some(w => w.startsWith(mmSkel(a))));
  return terms.every(alts => alts.some(a => a && hit(a)));
}

/* ---------------- orders ---------------- */
function makeOrderId(d = new Date()) {
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rnd = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `MM-${ymd}-${rnd}`;
}
/** Save the order in the Google Sheet (fire and forget; WhatsApp is the backup) */
function recordOrderInSheet(order) {
  if (!MM.SCRIPT_URL) return Promise.resolve(false);
  return fetch(MM.SCRIPT_URL, {
    method: 'POST', mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'order', ...order }),
  }).then(() => true).catch(() => false);
}
/** Ask the sheet for an order's status (Pending / Delivered / …) */
async function fetchOrderStatus(id) {
  if (!MM.SCRIPT_URL) return null;
  try {
    const r = await fetch(`${MM.SCRIPT_URL}?action=status&id=${encodeURIComponent(id)}`);
    const j = await r.json();
    return j.status || null;
  } catch { return null; }
}

/* ---------------- UPI ---------------- */
function upiLink(amount, orderId) {
  const s = MM.settings || MM.defaults;
  if (!s.upi_id) return '';
  const p = new URLSearchParams({ pa: s.upi_id, pn: s.upi_name || 'Maya Mart', am: (Math.round(amount * 100) / 100).toFixed(2), cu: 'INR', tn: `Order ${orderId}` });
  return `upi://pay?${p.toString()}`;
}
function isPhone() { return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent); }

/* ---------------- saved lists (monthly rashan) ---------------- */
function getSavedLists() { try { return JSON.parse(localStorage.getItem('mm_lists') || '[]'); } catch { return []; } }
function saveList(name, items) {
  const lists = getSavedLists().filter(l => l.name !== name);
  lists.unshift({ name, items: items.map(i => ({ id: i.id, qty: i.qty, title: i.title })), at: Date.now() });
  localStorage.setItem('mm_lists', JSON.stringify(lists.slice(0, 10)));
}
function deleteList(name) { localStorage.setItem('mm_lists', JSON.stringify(getSavedLists().filter(l => l.name !== name))); }
function getOrderHistory() { try { return JSON.parse(localStorage.getItem('mm_orders') || '[]'); } catch { return []; } }

/* ---------------- reviews ---------------- */
// Old review system (its own sheet; reviews need approval there).
const MM_REVIEW_SCRIPT_LEGACY = 'https://script.google.com/macros/s/AKfycbzIBnyyF6zkv2aNyIK0GR8jcVlPVo0D62PwrUpq_Khsq0hPGpF70TEJ2p0goyZlZPsu/exec';
/** New backend (apps-script/Code.gs) publishes reviews straight away; otherwise the old one is used. */
function submitReview({ name, review, rating }) {
  const timestamp = new Date().toLocaleString('en-IN');
  if (MM.SCRIPT_URL) {
    return fetch(MM.SCRIPT_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'review', name, review, rating, timestamp }) });
  }
  const params = new URLSearchParams({ name, review, rating, timestamp });
  return fetch(`${MM_REVIEW_SCRIPT_LEGACY}?${params}`, { method: 'GET', mode: 'no-cors' });
}

/* ---------------- page UI added by this file (needs app.js globals at runtime) ---------------- */
function mmInitExtrasUI(sheetId) {
  // header: Retail / Wholesale switch + "Mere orders"
  const actions = document.querySelector('.header-actions');
  if (actions && !document.getElementById('modeSwitch')) {
    const sw = document.createElement('div');
    sw.id = 'modeSwitch'; sw.className = 'mode-switch'; sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Rate');
    sw.innerHTML = `<button data-m="retail">Retail</button><button data-m="wholesale">Wholesale</button>`;
    actions.prepend(sw);
    const ob = document.createElement('button');
    ob.className = 'icon-btn'; ob.id = 'ordersBtn'; ob.title = 'Mere orders'; ob.setAttribute('aria-label', 'Mere orders');
    ob.innerHTML = '<i class="fa-solid fa-receipt"></i>';
    actions.insertBefore(ob, document.getElementById('cartBtn'));
    ob.onclick = openOrdersPanel;
    const paint = () => sw.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === getPriceMode()));
    sw.onclick = e => {
      const b = e.target.closest('button[data-m]'); if (!b) return;
      setPriceMode(b.dataset.m); paint();
      if (typeof applyFiltersAndRender === 'function') { applyFiltersAndRender(); syncCartPrices(); renderCartPanel(); }
      showToast(b.dataset.m === 'wholesale' ? 'Wholesale rate dikh rahe hain (dukandaaron ke liye)' : 'Retail rate dikh rahe hain');
    };
    paint();
  }
  // settings from the sheet: offer banner + open / closed
  loadShopSettings(sheetId).then(st => {
    if (st.offer_banner && !document.getElementById('offerBanner')) {
      const b = document.createElement('div');
      b.id = 'offerBanner'; b.className = 'offer-banner'; b.textContent = st.offer_banner;
      document.getElementById('header')?.insertAdjacentElement('afterend', b);
    }
    const ss = shopStatus();
    if (ss.text && !document.getElementById('shopStatusBar')) {
      const el = document.createElement('div');
      el.id = 'shopStatusBar'; el.className = `shop-status-bar ${ss.open ? 'open' : 'closed'}`; el.textContent = ss.text;
      (document.getElementById('offerBanner') || document.getElementById('header'))?.insertAdjacentElement('afterend', el);
    }
    if (typeof renderCartPanel === 'function') renderCartPanel();
  });
}

function openOrdersPanel() {
  const orders = getOrderHistory();
  const lists = getSavedLists();
  const ov = document.createElement('div');
  ov.className = 'upi-overlay';
  const money = n => (Math.round((+n || 0) * 100) / 100).toLocaleString('en-IN');
  ov.innerHTML = `<div class="upi-box orders-box" role="dialog" aria-modal="true" aria-label="Mere orders">
    <button class="modal-close upi-x" aria-label="Band karein"><i class="fa-solid fa-xmark"></i></button>
    <h3>Mere orders</h3>
    ${lists.length ? `<h4>Saved lists</h4>${lists.map((l, i) => `<div class="ord"><div><b>${escHtml(l.name)}</b><br><span class="muted small">${l.items.length} cheezein</span></div>
      <div class="ord-act"><button class="btn btn-primary btn-sm" data-list="${i}">Cart mein daaliye</button><button class="link-btn" data-dellist="${i}">Hatayein</button></div></div>`).join('')}` : ''}
    <h4>Pichhle orders</h4>
    ${orders.length ? orders.map((o, i) => `<div class="ord"><div><b>${escHtml(o.orderId || 'Order')}</b> · ${escHtml(o.dateText || o.date || '')}<br>
      <span class="muted small">${(o.items || []).length} cheezein · ₹${money(o.total)} · ${escHtml(o.payment || o.type || '')}</span>
      <br><span class="small ord-status" data-status="${escHtml(o.orderId || '')}"></span></div>
      <div class="ord-act"><button class="btn btn-primary btn-sm" data-again="${i}">Phir se order</button></div></div>`).join('')
      : '<p class="muted">Abhi koi order nahi. Order karne ke baad yahan dikhega, aur ek click mein dobara mangwa sakte hain.</p>'}
  </div>`;
  document.body.appendChild(ov);
  const close = () => ov.remove();
  ov.querySelector('.upi-x').onclick = close;
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  const addItems = items => {
    let added = 0, missing = 0;
    items.forEach(it => {
      const p = allProducts.find(x => x.id === it.id);
      if (!p || p.availability !== 'IN STOCK') { missing++; return; }
      const ex = cart.find(c => c.id === p.id);
      if (ex) ex.qty += it.qty; else cart.push({ id: p.id, title: p.title, price: priceFor(p), image: p.image, qty: Math.max(it.qty, minQtyFor(p)), category: p.category });
      added++;
    });
    saveCart(); renderCartBadge(); updateMobileBar(); renderCartPanel();
    showToast(`${added} cheezein cart mein${missing ? `, ${missing} abhi stock mein nahi` : ''}`);
    close();
    document.getElementById('cartBtn')?.click();
  };
  ov.querySelectorAll('[data-again]').forEach(b => b.onclick = () => addItems(orders[+b.dataset.again].items || []));
  ov.querySelectorAll('[data-list]').forEach(b => b.onclick = () => addItems(lists[+b.dataset.list].items));
  ov.querySelectorAll('[data-dellist]').forEach(b => b.onclick = () => { deleteList(lists[+b.dataset.dellist].name); close(); openOrdersPanel(); });
  // live status from the sheet (Pending / Delivered)
  ov.querySelectorAll('[data-status]').forEach(async el => {
    if (!el.dataset.status) return;
    const st = await fetchOrderStatus(el.dataset.status);
    if (st) { el.textContent = `Status: ${st}`; el.classList.add(/deliver/i.test(st) ? 'ok' : 'wait'); }
  });
}

/* exported for tests (Node) */
if (typeof module !== 'undefined') module.exports = { mmFold, mmQueryTerms, mmMatches, mmDeva2Roman, makeOrderId, shopStatus, MM };
