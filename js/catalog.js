/* =============================================
   MAYA MART – catalog.js
   Reads the live catalogue ('mayamartmau.in' tab) and keeps a copy on the phone.
   Used by the shop (app.js) and by the counter (dukan.js).
   ============================================= */
'use strict';

const CONFIG = {
  // Marg ERP → REFINED MASTER → 'mayamartmau.in' feed. Category, brand and Hindi columns all come from it.
  SHEET_ID:   '1D_ksWAPlSRWVZgz3kaQi3-k8MygM-wxjZnkYLu1Dum0',
  FEED_TAB:   'mayamartmau.in',
  WA_NUMBER:  '919278224984',
  CACHE_KEY:  'mm_products_v9',
  HIDDEN_CATEGORIES: ['UNCATEGORIZED STAGING'],      // rows still waiting in CATEGORY MAP
};

async function fetchFeed(retries = 2) {
  const url = `https://docs.google.com/spreadsheets/d/${CONFIG.SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(CONFIG.FEED_TAB)}&nocache=${Date.now()}`;
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const data = JSON.parse(text.replace(/^[^\(]*\(/, '').replace(/\);\s*$/, ''));
    return data.table?.rows ? parseFeed(data.table) : [];
  } catch (e) {
    if (retries <= 0) throw e;
    await new Promise(r => setTimeout(r, 1000));
    return fetchFeed(retries - 1);
  } finally { clearTimeout(timer); }
}

function parseFeed(table) {
  const col = {};
  table.cols.forEach((c, i) => {
    const label = (c.label || '').toLowerCase().trim().replace(/[\s\-.]+/g, '_').replace(/[^a-z0-9_]/g, '');
    if (label && !(label in col)) col[label] = i;
  });
  const out = [], seen = new Set();
  table.rows.forEach(row => {
    if (!row.c) return;
    const get = k => { const v = row.c[col[k]]?.v; return v == null ? '' : String(v).trim(); };
    const num = k => parseFloat(get(k).replace(/[^0-9.\-]/g, '')) || 0;
    // Sheets drops ids whose type differs from most of the column, so fall back to the one in the link
    const link = get('link');
    const id = get('id').replace(/\.0$/, '') || decodeURIComponent((link.match(/[?&]product=([^&#]+)/) || link.match(/([A-Za-z]?\d+)\s*$/) || [])[1] || '');
    const title = get('title');
    if (!id || !title || title.toLowerCase() === 'title' || seen.has(id)) return;
    const category = (get('main_category') || 'GENERAL').toUpperCase();
    if (CONFIG.HIDDEN_CATEGORIES.includes(category)) return;
    if (/^(false|no)$/i.test(get('show_on_website'))) return;
    seen.add(id);
    const mrp = num('price'), sale = num('sale_price');
    const rate = sale > 0 && mrp > 0 ? Math.min(mrp, sale) : (sale || mrp);
    const hasQty = get('stock_quantity') !== '', stock = num('stock_quantity');
    const ok = /^in/i.test(get('availability') || 'in_stock') && !(hasQty && stock <= 0);
    const img = get('image_link');
    out.push({
      id, title, title_hi: get('title_hi'), description: get('description'), description_hi: get('description_hi'),
      price: mrp || rate, sale_price: rate, stock: hasQty ? stock : (ok ? 1 : 0),
      availability: ok ? 'IN STOCK' : 'OUT OF STOCK',
      image: /^https:\/\//.test(img) ? img : '', barcode: get('gtin'),
      brand: get('brand'), brand_hi: get('brand_hi'), category, category_hi: get('category_hi'),
      subcategory: get('subcategory') || 'Other', subcategory_hi: get('subcategory_hi'),
      keywords: get('keywords') || get('search_words'),
      wholesale_price: num('wholesale_price'), wholesale_min_qty: parseInt(get('wholesale_min_qty'), 10) || 0,
    });
  });
  return out;
}

/** Saved copy first (instant), then always the live sheet. onData(products, isLive) */
async function loadCatalog(onData) {
  let had = false;
  try {
    const c = JSON.parse(localStorage.getItem(CONFIG.CACHE_KEY) || 'null');
    if (c?.data?.length) { had = true; onData(c.data, false); }
  } catch { /* unreadable copy: load fresh */ }
  try {
    const fresh = await fetchFeed();
    if (!fresh.length) throw new Error('empty feed');
    try { ['mm_products_v8', 'mm_products_v7'].forEach(k => localStorage.removeItem(k)); localStorage.setItem(CONFIG.CACHE_KEY, JSON.stringify({ ts: Date.now(), data: fresh })); } catch { /* storage full */ }
    onData(fresh, true);
  } catch (e) { if (!had) throw e; }
}

/* ---------- words for people ---------- */
const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtMoney = n => (Math.round((+n || 0) * 100) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const KEEP = new Set(['UHT', 'SPF', 'ISI', 'LED', 'KT', 'DS', 'XL', 'XXL', 'MDH', 'JK', 'HRB', 'BB', 'CC']);
function niceName(s) {
  return String(s || '').replace(/\s*\{([^}]*)\}/g, ' ($1)').replace(/&/g, ' & ').replace(/\s+/g, ' ').trim()
    .split(' ').map(w => KEEP.has(w) ? w : w.toLowerCase().replace(/(^|[(\-./])([a-z])/g, (m, a, b) => a + b.toUpperCase())).join(' ');
}
/** "16SACHETS" → "16 sachets", "10/-" → "₹10 wala" */
function niceSize(p) {
  const d = String(p.description || '').trim();
  const rs = /^(\d+(?:\.\d+)?)\s*\/-(.*)$/.exec(d);
  if (rs) return (p.sale_price > rs[1] * 1.5 ? `₹${rs[1]} wale ka box` : `₹${rs[1]} wala pack`);
  return d.replace(/(\d)([A-Za-z])/g, '$1 $2').replace(/\*/g, ' × ').replace(/\b(KG|GM|G|MG)\b/gi, m => m.toLowerCase()).replace(/\bML\b/gi, 'ml').replace(/\bLTR\b/gi, 'L')
    .replace(/\b1 (N|U|PCS|PC)\b/i, '1 piece').replace(/\b(N|U|PCS|PC)\b/g, 'pieces').replace(/\b(SACHETS?|PACK|POUCH|STICKS?|PKT|OF)\b/g, m => m.toLowerCase());
}
