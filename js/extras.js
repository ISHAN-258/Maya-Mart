/* =============================================
   MAYA MART – extras.js  (loaded before app.js)
   Settings from the sheet, Retail/Wholesale, Hindi+English search,
   order IDs + order record, UPI, saved lists, reviews.
   ============================================= */
'use strict';

const MM = {
  // Apps Script web app that saves orders + reviews (see apps-script/Code.gs).
  // Paste the /exec link between the quotes after deploying.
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
      if (k != null && v != null && String(k).trim().toLowerCase().replace(/\s+/g, '_') in MM.defaults) MM.settings[String(k).trim().toLowerCase().replace(/\s+/g, '_')] = String(v).trim();
    });
  } catch (e) { /* no settings tab yet: defaults */ }
  if (MM.settings.orders_url && !MM.SCRIPT_URL) MM.SCRIPT_URL = MM.settings.orders_url;
  // the shop's own sheet (Settings tab, through the Apps Script) wins
  if (MM.SCRIPT_URL) try {
    const r = await (await fetch(`${MM.SCRIPT_URL}?action=settings`)).json();
    Object.entries(r.settings || {}).forEach(([k, v]) => { if (String(v).trim() !== '') MM.settings[k] = String(v).trim(); });
  } catch { /* offline: keep what we have */ }
  for (const k of ['delivery_charge', 'free_delivery_above', 'min_order']) MM.settings[k] = parseFloat(MM.settings[k]) || 0;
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
  chini: ['sugar'], shakar: ['sugar'], gud: ['gur', 'jaggery'], gur: ['gur', 'gud'], shampu: ['shampoo'], krim: ['cream'], paudar: ['powder'], pauder: ['powder'], brash: ['brush'], tuthpest: ['toothpaste'], tuthbrash: ['toothbrush'],
  forchyun: ['fortune'], forchun: ['fortune'], sarph: ['surf'], horliks: ['horlicks'], naryal: ['coconut'], nariyal: ['coconut'], badam: ['badam', 'almond'], kaju: ['kaju', 'cashew'], kismis: ['kishmish'], elaychi: ['elaichi'], ilaychi: ['elaichi'], laung: ['laung', 'clove'], rifaind: ['refined'], rifain: ['refined'], namak: ['salt'], dal: ['dal', 'daal', 'pulse', 'lentil'], chaval: ['rice', 'basmati'],
  tel: ['oil'], sarson: ['mustard'], ghi: ['ghee'], dudh: ['milk'], dahi: ['curd'], panir: ['paneer'], makhan: ['butter'],
  haldi: ['turmeric', 'haldi'], mirch: ['chilli', 'chili', 'mirch'], dhaniya: ['coriander', 'dhania'], jira: ['jeera', 'cumin'], rai: ['mustard seed'],
  chay: ['tea', 'chai'], chai: ['tea'], kafi: ['coffee'], biskut: ['biscuit'], namkin: ['namkeen'], sabun: ['soap'], sabn: ['soap'],
  sarf: ['detergent', 'surf'], manjan: ['toothpaste'], agarbati: ['agarbatti', 'incense'], dhup: ['dhoop'],
  macis: ['matchbox'], machis: ['matchbox'], jhadu: ['broom'], pocha: ['mop'], anda: ['egg'], ande: ['egg'], cholle: ['chana'], chana: ['chana', 'gram'], rajma: ['rajma', 'kidney bean'],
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
/** Reviews wait for approval in the shop panel (dukan.html). Without the new script the old one is used. */
function submitReview({ name, review, rating }) {
  const timestamp = new Date().toLocaleString('en-IN');
  if (MM.SCRIPT_URL) {
    return fetch(MM.SCRIPT_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'review', name, review, rating, timestamp }) });
  }
  const params = new URLSearchParams({ name, review, rating, timestamp });
  return fetch(`${MM_REVIEW_SCRIPT_LEGACY}?${params}`, { method: 'GET', mode: 'no-cors' });
}

/* exported for tests (Node) */
if (typeof module !== 'undefined') module.exports = { mmFold, mmQueryTerms, mmMatches, mmDeva2Roman, makeOrderId, shopStatus, MM };
