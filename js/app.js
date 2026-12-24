/* =============================================
   MAYA MART – app.js : the customers' shop
   Home shows categories and a few useful rows, not the whole catalogue.
   A category opens like a mart shelf: small shelves on the left, products on the right,
   and more products load by themselves while scrolling.
   Finished items stay hidden; only a search shows them, at the end.
   ============================================= */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const store = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const svg = id => `<svg><use href="#i-${id}"/></svg>`;
let allProducts = [], byId = new Map(), cart = store('mm_cart', []), wishlist = store('mm_wishlist', []), recent = store('mm_recent', []);
let sort = 'default', failed = false;
const PAGE = 24;

/* names, pictures and tints for the shop's own main categories */
const CATS = {
  'GROCERY & KITCHEN': ['Kirana', '🌾', '#fdf0dc'], 'SNACKS & MUNCHIES': ['Namkeen & biscuit', '🍪', '#fdeadf'], 'BREAKFAST & BEVERAGES': ['Chai, coffee, nashta', '☕', '#f6e8dc'],
  'PACKAGED & INSTANT FOOD': ['Maggi & sauce', '🍜', '#fff1cc'], 'SWEETS & CHOCOLATES': ['Meetha & chocolate', '🍫', '#f7e3e6'], 'PERSONAL CARE': ['Sabun, shampoo, cream', '🧴', '#e4eefb'],
  'CLEANING & HOUSEHOLD': ['Ghar ki safai', '🧹', '#def2ee'], 'POOJA NEEDS': ['Pooja ka saamaan', '🪔', '#ffeccf'], 'BABY CARE': ['Bachchon ke liye', '👶', '#fbe6f0'],
  'HEALTH & WELLNESS': ['Sehat', '🌿', '#e2f3e2'], 'ELECTRONICS & ELECTRICALS': ['Bijli & battery', '🔋', '#e8e9f8'], 'STATIONERY & OFFICE SUPPLIES': ['Stationery', '✏️', '#eaeef2'],
};
const cat = c => CATS[c] || [niceName(c), '🛒', '#eef0f0'];
const inStock = p => p.availability === 'IN STOCK' && p.stock !== 0;
const off = p => p.price > 0 && p.sale_price > 0 && p.sale_price < p.price ? Math.round((1 - p.sale_price / p.price) * 100) : 0;
const pic = (p, cls = '') => { const [, e, t] = cat(p.category); return p.image ? `<img class="${cls}" src="${escHtml(p.image)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-e="${e}" data-t="${t}">` : `<span class="noimg ${cls}" style="background:${t}">${e}</span>`; };
document.addEventListener('error', e => {               // photo missing: the category picture takes its place
  const i = e.target; if (i.tagName !== 'IMG' || !i.dataset.e) return;
  const s = document.createElement('span'); s.className = `noimg ${i.className}`; s.style.background = i.dataset.t; s.textContent = i.dataset.e; i.replaceWith(s);
}, true);

/* ---------- toast + sheets (phone's back button closes them) ---------- */
function showToast(msg) { const t = $('#mmToast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 2400); }
let ovName = '', before = null;
function openOv(html, label, name = 'x') {
  const o = $('#ov'), was = !o.hidden;
  if (!was) before = document.activeElement;
  o.innerHTML = `<div class="sheet ${name}" role="dialog" aria-modal="true" aria-label="${escHtml(label)}"><button class="close" type="button" aria-label="Band kariye">${svg('x')}</button>${html}</div>`;
  o.hidden = false; ovName = name; document.documentElement.classList.add('lock');
  if (!was) history.pushState({ ov: 1 }, '');
  $('.close', o).onclick = closeOv; $('.close', o).focus({ preventScroll: true });
}
function hideOv() { const o = $('#ov'); if (o.hidden) return; o.hidden = true; o.innerHTML = ''; ovName = ''; document.documentElement.classList.remove('lock'); before?.focus?.({ preventScroll: true }); }
function closeOv() { if ($('#ov').hidden) return; history.state?.ov ? history.back() : hideOv(); }
addEventListener('popstate', hideOv);
$('#ov').addEventListener('click', e => { if (e.target.id === 'ov') closeOv(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closeOv(); });

/* ---------- cart ---------- */
const saveCart = () => localStorage.setItem('mm_cart', JSON.stringify(cart));
const qtyOf = id => cart.find(i => i.id === id)?.qty || 0;
function setQty(id, d) {
  const p = byId.get(id), min = p ? minQtyFor(p) : 1; let it = cart.find(i => i.id === id);
  if (!it) { if (!p || d < 0) return; cart.push(it = { id, title: niceName(p.title), size: niceSize(p), price: priceFor(p), image: p.image, qty: min, category: p.category }); if (min > 1) showToast(`Wholesale mein kam se kam ${min} piece`); }
  else { it.qty += d; if (it.qty < min) cart = cart.filter(i => i.id !== id); }
  saveCart(); paintCart(id);
}
function syncCartPrices() {
  cart.forEach(i => { const p = byId.get(i.id); if (!p) return; i.price = priceFor(p); i.title = niceName(p.title); i.size = niceSize(p); i.qty = Math.max(i.qty, minQtyFor(p)); });
  saveCart(); paintCart();
}
function paintCart(id) {
  const n = cart.reduce((s, i) => s + i.qty, 0), sum = cart.reduce((s, i) => s + i.qty * i.price, 0);
  document.querySelectorAll('[data-cart-count]').forEach(b => { b.hidden = !n; b.textContent = n; });
  const bar = $('#cartbar'); bar.hidden = !n;
  bar.innerHTML = `<span><b>${n} ${n === 1 ? 'cheez' : 'cheezein'}</b>${sum ? `₹${fmtMoney(sum)}` : ''}</span><span>Cart dekhiye ${svg('next')}</span>`;
  document.body.classList.toggle('has-cart', !!n);
  (id ? document.querySelectorAll(`[data-add="${CSS.escape(id)}"]`) : document.querySelectorAll('[data-add]')).forEach(b => { b.innerHTML = addHtml(b.dataset.add); });
  if (ovName === 'cart') renderCartPanel();
}
const renderCartBadge = () => paintCart(), updateMobileBar = () => {};
function addHtml(id) {
  const q = qtyOf(id), p = byId.get(id);
  if (q) return `<span class="step"><button type="button" data-q="-1" aria-label="Ek kam">−</button><b>${q}</b><button type="button" data-q="1" aria-label="Ek aur">+</button></span>`;
  return p && !inStock(p) ? '<span class="gone">Khatam</span>' : `<button class="add" type="button" data-q="1" aria-label="${escHtml(p ? niceName(p.title) : '')} cart mein daaliye">ADD</button>`;
}

/* ---------- product card ---------- */
function card(p) {
  const pr = priceFor(p), o = off(p), wh = getPriceMode() === 'wholesale' && hasWholesale(p);
  return `<article class="card${inStock(p) ? '' : ' out'}" data-id="${escHtml(p.id)}">
    <a class="pic" href="#" data-view tabindex="-1" aria-hidden="true">${pic(p)}${o >= 5 && !wh ? `<em>${o}% kam</em>` : ''}</a>
    <div class="adder" data-add="${escHtml(p.id)}">${addHtml(p.id)}</div>
    <a class="nm" href="#" data-view>${escHtml(niceName(p.title))}</a>
    <p class="sz">${escHtml(niceSize(p))}${wh ? ` · wholesale${minQtyFor(p) > 1 ? `, kam se kam ${minQtyFor(p)}` : ''}` : ''}</p>
    <p class="pr">${pr ? `<b>₹${fmtMoney(pr)}</b>${p.price > pr ? `<s>₹${fmtMoney(p.price)}</s>` : ''}` : '<span>Daam poochhiye</span>'}</p>
  </article>`;
}
const row = (title, list, href) => list.length ? `<section class="block"><div class="hd"><h2>${title}</h2>${href ? `<a href="${href}">Sab dekhiye</a>` : ''}</div><div class="hrow">${list.map(card).join('')}</div></section>` : '';
document.addEventListener('click', e => {
  const q = e.target.closest('[data-q]');
  if (q) { const h = q.closest('[data-add]'); setQty(h.dataset.add, +q.dataset.q); $(`[data-q="${q.dataset.q}"]`, h)?.focus?.({ preventScroll: true }); return; }
  const v = e.target.closest('[data-view]'); if (v) { e.preventDefault(); const p = byId.get(v.closest('[data-id]').dataset.id); if (p) openProduct(p); return; }
  const o = e.target.closest('[data-open]'); if (o) { o.dataset.open === 'cart' ? openCart() : openOrders(); }
});

/* ---------- catalogue order ---------- */
const live = () => allProducts.filter(inStock);
function tree() {                                        // main category → its shelves, only what is in stock
  const t = new Map();
  live().forEach(p => { if (!t.has(p.category)) t.set(p.category, new Map()); const m = t.get(p.category); m.set(p.subcategory, [...(m.get(p.subcategory) || []), p]); });
  const order = Object.keys(CATS), at = c => { const i = order.indexOf(c); return i < 0 ? 99 : i; };
  return new Map([...t].sort((a, b) => at(a[0]) - at(b[0])).map(([c, m]) => [c, new Map([...m].sort((a, b) => b[1].length - a[1].length))]));
}
const useful = (a, b) => (!!b.image - !!a.image) || (priceFor(b) > 0) - (priceFor(a) > 0) || Math.min(b.stock, 400) - Math.min(a.stock, 400);
const shelfUrl = (c, s) => `#/c/${encodeURIComponent(c)}${s ? '/' + encodeURIComponent(s) : ''}`;
const shelfName = s => escHtml(s.replace(/ & /g, ' & '));

/* ---------- pages ---------- */
function home() {
  const t = tree(), l = live(), st = MM.settings || MM.defaults;
  const again = [...new Set(getOrderHistory().flatMap(o => (o.items || []).map(i => i.id)))].map(id => byId.get(id)).filter(p => p && inStock(p)).slice(0, 12);
  const deals = l.filter(p => p.image && p.stock > 1 && off(p) >= 10 && off(p) <= 60).sort((a, b) => off(b) - off(a)).slice(0, 14);
  const pick = (subs, n = 14) => { const g = subs.map(s => l.filter(p => p.subcategory === s).sort(useful)), out = []; for (let i = 0; out.length < n && i < 8; i++) g.forEach(x => x[i] && out.length < n && out.push(x[i])); return out; };
  return `<h1 class="sr">Maya Mart, Mau ki kirana aur general store</h1>
    ${st.offer_banner ? `<p class="offer">${escHtml(st.offer_banner)}</p>` : ''}
    <nav class="mains" aria-label="Main categories">${[...t].map(([c, m]) => { const [n, e, bg] = cat(c); return `<a href="${shelfUrl(c)}"><span style="background:${bg}">${e}</span>${escHtml(n)}</a>`; }).join('')}</nav>
    ${row('Phir se mangwaiye', again)}
    ${row('Aaj sabse zyada bachat', deals)}
    ${row('Rasoi ki roz ki zaroorat', pick(['Sugar, Jaggery & Sweeteners', 'Dals & Pulses', 'Atta, Flours & Sooji', 'Edible & Cooking Oils', 'Salt & Rock Salts', 'Rice, Grains & Legumes', 'Tea Leaves & Dust']), shelfUrl('GROCERY & KITCHEN'))}
    ${row('Nashta aur namkeen', pick(['Biscuits & Cookies', 'Namkeen & Savouries', 'Instant Noodles & Beverage Mixes', 'Rusks, Bakery & Cakes']), shelfUrl('SNACKS & MUNCHIES'))}
    ${row('Safai aur nahana', pick(['Laundry Care', 'Bathing Soaps & Body Wash', 'Kitchen Cleaning & Scrubbers', 'Oral Care & Toothpaste']), shelfUrl('CLEANING & HOUSEHOLD'))}
    ${row('Aapne abhi dekha', recent.map(r => byId.get(r.id)).filter(p => p && inStock(p)))}`;
}
function allCats() {
  return `<h1 class="ttl">Saari categories</h1>` + [...tree()].map(([c, m]) => { const [n, , bg] = cat(c);
    return `<section class="block"><div class="hd"><h2>${escHtml(n)}</h2><a href="${shelfUrl(c)}">Sab dekhiye</a></div><div class="tiles">${[...m].map(([s, l]) => { const p = [...l].sort(useful)[0]; return `<a href="${shelfUrl(c, s)}"><span style="background:${bg}">${pic(p)}</span>${shelfName(s)}</a>`; }).join('')}</div></section>`; }).join('');
}
let list = [], shown = 0;
function shelf(c, s) {
  const m = tree().get(c); if (!m) return '<p class="empty">Is category mein abhi kuch nahi hai. <a href="#/all">Baaki categories dekhiye</a></p>';
  if (s && !m.has(s)) s = '';
  list = (s ? [...m.get(s)] : [...m.values()].flat()).sort(useful);
  arrange();
  const [n, , bg] = cat(c);
  return `<div class="shelfpage"><nav class="rail" aria-label="${escHtml(n)}"><a href="${shelfUrl(c)}" class="${s ? '' : 'on'}"><span style="background:${bg}">${cat(c)[1]}</span>Sab</a>${[...m].map(([x, l]) => { const p = [...l].sort(useful)[0]; return `<a href="${shelfUrl(c, x)}" class="${x === s ? 'on' : ''}"><span style="background:${bg}">${pic(p)}</span>${shelfName(x)}</a>`; }).join('')}</nav>
    <div class="shelf"><div class="hd"><h1>${s ? shelfName(s) : escHtml(n)} <small>${list.length}</small></h1>${sorter()}</div><div class="grid" id="grid"></div><div id="more"></div></div></div>`;
}
const sorter = () => `<select id="sort" aria-label="Kis hisaab se dikhayein"><option value="default">Khaas</option><option value="low">Sasta pehle</option><option value="high">Mehnga pehle</option><option value="off">Zyada bachat</option></select>`;
function arrange() {
  if (sort === 'low') list.sort((a, b) => (priceFor(a) || 1e9) - (priceFor(b) || 1e9));
  if (sort === 'high') list.sort((a, b) => priceFor(b) - priceFor(a));
  if (sort === 'off') list.sort((a, b) => off(b) - off(a));
}
function search(q) {
  const terms = mmQueryTerms(q), w = mmFold(q), starts = p => mmFold(p.title).startsWith(w) || mmFold(p.title_hi).startsWith(w) ? 1 : 0, inName = p => mmFold(`${p.title} ${p.title_hi}`).includes(w) ? 1 : 0;
  list = allProducts.filter(p => mmMatches(p, terms)).sort((a, b) => inStock(b) - inStock(a) || starts(b) - starts(a) || inName(b) - inName(a) || useful(a, b));
  const ok = list.filter(inStock).length;
  if (sort !== 'default') { const no = list.filter(p => !inStock(p)); list = list.filter(inStock); arrange(); list.push(...no); }
  return `<div class="hd"><h1>“${escHtml(q)}” <small>${ok} mile${list.length > ok ? `, ${list.length - ok} khatam` : ''}</small></h1>${list.length ? sorter() : ''}</div>
    ${list.length ? '<div class="grid wide" id="grid"></div><div id="more"></div>' : `<div class="empty"><p>“${escHtml(q)}” nahi mila.</p><p>Doosre naam se dekhiye, ya dukan se poochhiye.</p><a class="btn wa" href="https://wa.me/${CONFIG.WA_NUMBER}?text=${encodeURIComponent(`Namaste, kya aapke yahan ${q} milega?`)}" target="_blank" rel="noopener">WhatsApp par poochhiye</a></div>`}`;
}
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.some(e => e.isIntersecting) && moreCards(), { rootMargin: '900px 0px' }) : null;
function moreCards() {
  const g = $('#grid'); if (!g || shown >= list.length) return;
  g.insertAdjacentHTML('beforeend', list.slice(shown, shown + PAGE).map(card).join('')); shown += PAGE;
  const m = $('#more'); if (io && shown < list.length) { io.unobserve(m); io.observe(m); } else if (!io) moreCards();
}

/* ---------- router ---------- */
let page = '';
const parts = () => location.hash.replace(/^#\/?/, '').split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } });
function render(keepScroll) {
  const [a, b, c] = parts(), v = $('#view'), key = location.hash;
  if (!allProducts.length) {
    v.innerHTML = failed ? `<div class="empty"><p>Saamaan ki list nahi khuli. Internet dekhkar dobara koshish kariye.</p><button class="btn" type="button" id="retry">Dobara kholiye</button></div>` : `<div class="mains sk">${'<a><span></span></a>'.repeat(8)}</div><div class="hrow">${'<div class="card sk"></div>'.repeat(5)}</div>`;
    if ($('#retry')) $('#retry').onclick = () => { failed = false; render(); start(); };
    return;
  }
  shown = 0;
  v.innerHTML = a === 'all' ? allCats() : a === 'c' ? shelf(b, c) : a === 's' ? search(b) : home();
  $('#info').hidden = !!a;
  document.querySelectorAll('.tabs [data-tab]').forEach(t => { const on = t.dataset.tab === (a === 'c' ? 'all' : a === '' ? 'home' : a); t.classList.toggle('on', on); on ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'); });
  const s = $('#sort'); if (s) { s.value = sort; s.onchange = () => { sort = s.value; render(true); }; }
  moreCards();
  if (a === 's') { if (document.activeElement !== $('#q')) $('#q').value = b; } else $('#q').value = '';
  $('#qx').hidden = !$('#q').value;
  $('.rail .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (!keepScroll && key !== page) scrollTo(0, 0);
  page = key;
}
const applyFiltersAndRender = () => render(true);
addEventListener('hashchange', () => { sort = parts()[0] === 's' && page.startsWith('#/s/') ? sort : 'default'; hideOv(); render(); });

let typing;
$('#q').addEventListener('input', e => {
  const q = e.target.value.trim(); $('#qx').hidden = !e.target.value; clearTimeout(typing);
  typing = setTimeout(() => { if (q.length < 2) { if (!q && parts()[0] === 's') location.hash = '#/'; return; } const h = `#/s/${encodeURIComponent(q)}`; if (parts()[0] === 's') { history.replaceState(history.state, '', h); render(); } else location.hash = h; }, 260);
});
$('#searchForm').addEventListener('submit', e => { e.preventDefault(); $('#q').blur(); });
$('#qx').onclick = () => { $('#q').value = ''; $('#qx').hidden = true; if (parts()[0] === 's') location.hash = '#/'; $('#q').focus(); };

/* ---------- one product ---------- */
function openProduct(p) {
  recent = [{ id: p.id }, ...recent.filter(r => r.id !== p.id)].slice(0, 12); localStorage.setItem('mm_recent', JSON.stringify(recent));
  const pr = priceFor(p), sizes = allProducts.filter(x => x.title === p.title && x.id !== p.id && inStock(x)).slice(0, 6), wished = wishlist.some(w => w.id === p.id);
  openOv(`<div class="pv" data-id="${escHtml(p.id)}"><div class="pvpic">${pic(p)}</div>
    <div><h2>${escHtml(niceName(p.title))}</h2>${p.title_hi && p.title_hi !== p.title ? `<p lang="hi">${escHtml(p.title_hi)}</p>` : ''}
    <p class="sz">${escHtml(niceSize(p))}</p>
    <p class="pr big">${pr ? `<b>₹${fmtMoney(pr)}</b>${p.price > pr ? `<s>₹${fmtMoney(p.price)}</s> <em>₹${fmtMoney(p.price - pr)} ki bachat</em>` : ''}` : '<span>Daam dukan se poochhiye</span>'}</p>
    ${sizes.length ? `<div class="sizes">${sizes.map(x => `<button type="button" data-size="${escHtml(x.id)}">${escHtml(niceSize(x))}${priceFor(x) ? ` · ₹${fmtMoney(priceFor(x))}` : ''}</button>`).join('')}</div>` : ''}
    <div class="adder big" data-add="${escHtml(p.id)}">${addHtml(p.id)}</div>
    <div class="acts"><button class="lnk" type="button" id="wish">${svg('heart')}<span>${wished ? 'Pasand se hatayein' : 'Pasand mein rakhiye'}</span></button><button class="lnk" type="button" id="share">${svg('share')}<span>Share kariye</span></button></div></div></div>`, niceName(p.title), 'product');
  document.querySelectorAll('[data-size]').forEach(b => b.onclick = () => openProduct(byId.get(b.dataset.size)));
  $('#wish').onclick = () => { const i = wishlist.findIndex(w => w.id === p.id); i >= 0 ? wishlist.splice(i, 1) : wishlist.push({ id: p.id }); localStorage.setItem('mm_wishlist', JSON.stringify(wishlist)); $('#wish span').textContent = i >= 0 ? 'Pasand mein rakhiye' : 'Pasand se hatayein'; showToast(i >= 0 ? 'Pasand se hata diya' : 'Pasand mein rakh diya. "Mere orders" mein milega.'); };
  $('#share').onclick = async () => { const url = `${location.origin}/?product=${encodeURIComponent(p.id)}`; try { navigator.share ? await navigator.share({ title: niceName(p.title), text: `${niceName(p.title)}, Maya Mart`, url }) : (await navigator.clipboard.writeText(url), showToast('Link copy ho gaya')); } catch { /* closed */ } };
}

/* ---------- cart, orders ---------- */
function openCart() { openOv('<h2>Aapka cart</h2><div id="cartItems"></div><div id="cartFooter"></div>', 'Cart', 'cart'); renderCartPanel(); }
function renderCartPanel() {
  const l = $('#cartItems'), f = $('#cartFooter'); if (!l) return;
  if (!cart.length) { l.innerHTML = '<div class="empty"><p>Cart abhi khaali hai.</p><button class="btn" type="button" id="goShop">Saamaan dekhiye</button></div>'; f.innerHTML = ''; $('#goShop').onclick = closeOv; return; }
  l.innerHTML = cart.map(i => { const p = byId.get(i.id); return `<div class="ci">${pic(p || { category: i.category, image: i.image })}<div><b>${escHtml(i.title)}</b><small>${escHtml(i.size || '')}</small>${p && !inStock(p) ? '<small class="bad">Abhi khatam hai. Dukan se pooch lijiye.</small>' : ''}</div><div class="cr"><div data-add="${escHtml(i.id)}">${addHtml(i.id)}</div><span>${i.price ? `₹${fmtMoney(i.price * i.qty)}` : 'Daam dukan batayegi'}</span></div></div>`; }).join('');
  renderCheckout(f, cart.reduce((s, i) => s + i.price * i.qty, 0));
}
function saveOrderToHistory(o) {
  try { localStorage.setItem('mm_orders', JSON.stringify([{ ...o, dateText: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) }, ...getOrderHistory()].slice(0, 30))); } catch { /* storage full */ }
}
function orderDone(o, wa) {
  openOv(`<div class="done"><h2>Order taiyaar hai</h2><p>Order number <b>${escHtml(o.orderId)}</b>, kul ₹${fmtMoney(o.total)}</p><p>WhatsApp khula hoga. Wahan <b>Send</b> dabaiye, tabhi order dukan ko milega.</p><a class="btn wa full" href="${escHtml(wa)}" target="_blank" rel="noopener">WhatsApp nahi khula? Yahan dabaiye</a></div>`, 'Order');
}
function openOrders() {
  const orders = getOrderHistory(), lists = getSavedLists(), wl = wishlist.map(w => byId.get(w.id)).filter(Boolean);
  openOv(`<h2>Mere orders</h2>
    ${orders.length ? orders.map((o, i) => `<div class="od"><p><b>${escHtml(o.orderId || 'Order')}</b> <span data-status="${escHtml(o.orderId || '')}"></span><br><small>${escHtml(o.dateText || '')}, ${(o.items || []).length} cheezein, ₹${fmtMoney(o.total)}</small></p><button class="btn line" type="button" data-again="${i}">Phir se mangwaiye</button></div>`).join('') : '<p class="muted">Abhi koi order nahi. Pehla order karne ke baad yahan se ek baar mein dobara mangwa sakte hain.</p>'}
    ${lists.length ? `<h3>Mahine ki list</h3>${lists.map((x, i) => `<div class="od"><p><b>${escHtml(x.name)}</b><br><small>${x.items.length} cheezein</small></p><button class="btn line" type="button" data-list="${i}">Cart mein daaliye</button><button class="lnk" type="button" data-del="${i}">Hatayein</button></div>`).join('')}` : ''}
    ${wl.length ? `<h3>Pasand ka saamaan</h3><div class="grid">${wl.map(card).join('')}</div>` : ''}`, 'Mere orders', 'orders');
  const put = items => { let n = 0, no = 0; items.forEach(i => { const p = byId.get(i.id); if (!p || !inStock(p)) { no++; return; } const ex = cart.find(c => c.id === p.id); if (ex) ex.qty += i.qty; else cart.push({ id: p.id, title: niceName(p.title), size: niceSize(p), price: priceFor(p), image: p.image, qty: Math.max(i.qty, minQtyFor(p)), category: p.category }); n++; }); saveCart(); paintCart(); openCart(); showToast(`${n} cheezein cart mein${no ? `, ${no} abhi khatam` : ''}`); };
  const o = $('#ov');
  o.querySelectorAll('[data-again]').forEach(b => b.onclick = () => put(orders[+b.dataset.again].items || []));
  o.querySelectorAll('[data-list]').forEach(b => b.onclick = () => put(lists[+b.dataset.list].items));
  o.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { deleteList(lists[+b.dataset.del].name); openOrders(); });
  const hi = { Pending: 'Dukan ko mil gaya', Ready: 'Taiyaar hai', Delivered: 'Pahunch gaya', Cancelled: 'Radd' };
  o.querySelectorAll('[data-status]').forEach(async el => { const s = el.dataset.status && await fetchOrderStatus(el.dataset.status); if (s) { el.textContent = hi[s] || s; el.className = 'tag'; } });
}

// ============================================================
// CHECKOUT: order ID, delivery charge, minimum order, Cash / UPI,
// order saved to the Google Sheet + sent on WhatsApp
// ============================================================
let checkoutMode = localStorage.getItem('mm_delivery_mode') || 'pickup';
let payMode = 'cod';

function renderCheckout(footer, sum) {
  const st = MM.settings || MM.defaults;
  const savedName    = localStorage.getItem('mm_cust_name')    || '';
  const savedPhone   = localStorage.getItem('mm_cust_phone')   || '';
  const savedAddress = localStorage.getItem('mm_cust_address') || '';
  const delivery = checkoutMode === 'delivery'
    ? (st.free_delivery_above && sum >= st.free_delivery_above ? 0 : (st.delivery_charge || 0)) : 0;
  const total = sum + delivery;
  const short = st.min_order && sum < st.min_order ? st.min_order - sum : 0;
  const upiReady = !!st.upi_id;
  const shop = shopStatus();

  footer.innerHTML = `
    ${shop.text ? `<div class="shop-status ${shop.open ? 'open' : 'closed'}">${escHtml(shop.text)}</div>` : ''}
    <div class="cart-total"><span>Saamaan</span><strong>${sum > 0 ? `₹${fmtMoney(sum)}` : 'Confirm with store'}</strong></div>
    ${checkoutMode === 'delivery' ? `<div class="cart-line"><span>Delivery</span><span>${delivery ? `₹${fmtMoney(delivery)}` : 'Free'}</span></div>
      ${st.free_delivery_above && delivery ? `<div class="cart-hint">₹${fmtMoney(st.free_delivery_above - sum)} ka aur saamaan lein, delivery free</div>` : ''}` : ''}
    <div class="cart-total grand"><span>Kul</span><strong>₹${fmtMoney(total)}</strong></div>
    <div class="cart-total-mrp">${getPriceMode() === 'wholesale' ? 'Wholesale rate' : 'Retail rate'} · final amount store confirm karega</div>
    ${short ? `<div class="cart-warn">Kam se kam ₹${fmtMoney(st.min_order)} ka order. ₹${fmtMoney(short)} ka aur saamaan jodiye.</div>` : ''}
    <div class="seg2">
      <button id="btnDelivery" class="${checkoutMode === 'delivery' ? 'on' : ''}">Home Delivery</button>
      <button id="btnPickup" class="${checkoutMode === 'pickup' ? 'on' : ''}">Store Pickup</button>
    </div>
    <input id="coName" class="co-input" type="text" placeholder="Aapka naam *" value="${escHtml(savedName)}" autocomplete="name" />
    <input id="coPhone" class="co-input" type="tel" inputmode="numeric" placeholder="Mobile number *" value="${escHtml(savedPhone)}" autocomplete="tel" maxlength="13" />
    ${checkoutMode === 'delivery' ? `<textarea id="coAddress" class="co-input" rows="2" placeholder="Delivery address *" style="resize:none;">${escHtml(savedAddress)}</textarea>` : ''}
    <div class="pay-title">Payment</div>
    <div class="seg2">
      <button id="payCod" class="${payMode === 'cod' ? 'on' : ''}">${checkoutMode === 'delivery' ? 'Cash on Delivery' : 'Dukan par dena'}</button>
      <button id="payUpi" class="${payMode === 'upi' ? 'on' : ''}" ${upiReady ? '' : 'disabled title="UPI ID abhi set nahi hai"'}>UPI (PhonePe / GPay / Paytm)</button>
    </div>
    <button id="mmPlaceOrder" class="btn wa full" ${short ? 'disabled' : ''}>
      Order bhejiye${payMode === 'upi' ? ' aur UPI se pay kariye' : ''}
    </button>
    <button id="saveListBtn" class="link-btn">Is cart ko "Monthly list" ke roop mein save kariye</button>`;

  const q = sel => footer.querySelector(sel);
  q('#btnDelivery').onclick = () => { checkoutMode = 'delivery'; localStorage.setItem('mm_delivery_mode', 'delivery'); renderCartPanel(); };
  q('#btnPickup').onclick   = () => { checkoutMode = 'pickup';   localStorage.setItem('mm_delivery_mode', 'pickup');   renderCartPanel(); };
  q('#payCod').onclick = () => { payMode = 'cod'; renderCartPanel(); };
  q('#payUpi').onclick = () => { if (upiReady) { payMode = 'upi'; renderCartPanel(); } };
  q('#coName').addEventListener('blur', e => localStorage.setItem('mm_cust_name', e.target.value.trim()));
  q('#coPhone').addEventListener('blur', e => localStorage.setItem('mm_cust_phone', e.target.value.trim()));
  if (q('#coAddress')) q('#coAddress').addEventListener('blur', e => localStorage.setItem('mm_cust_address', e.target.value.trim()));
  q('#saveListBtn').onclick = () => {
    const name = prompt('List ka naam (jaise "Monthly rashan")', 'Monthly rashan');
    if (name && name.trim()) { saveList(name.trim(), cart); showToast(`"${name.trim()}" save ho gayi. "Mere orders" mein milegi.`); }
  };

  q('#mmPlaceOrder').onclick = () => {
    const name = q('#coName').value.trim();
    const phone = q('#coPhone').value.replace(/[^0-9]/g, '').slice(-10);
    const address = q('#coAddress') ? q('#coAddress').value.trim() : '';
    ['#coName', '#coPhone', '#coAddress'].forEach(id => q(id) && q(id).classList.remove('error'));
    if (!name) { q('#coName').classList.add('error'); q('#coName').focus(); return; }
    if (phone.length !== 10) { q('#coPhone').classList.add('error'); q('#coPhone').focus(); showToast('10 ank ka mobile number likhiye'); return; }
    if (checkoutMode === 'delivery' && !address) { q('#coAddress').classList.add('error'); q('#coAddress').focus(); return; }
    localStorage.setItem('mm_cust_name', name);
    localStorage.setItem('mm_cust_phone', phone);
    if (address) localStorage.setItem('mm_cust_address', address);

    const orderId = makeOrderId();
    const items = cart.map(i => ({ id: i.id, title: i.title, qty: i.qty, price: i.price }));
    const order = {
      orderId, date: new Date().toISOString(), name, phone, address,
      type: checkoutMode === 'delivery' ? 'Home Delivery' : 'Store Pickup',
      priceMode: getPriceMode(), payment: payMode === 'upi' ? 'UPI' : (checkoutMode === 'delivery' ? 'Cash on Delivery' : 'Pay at store'),
      items, subtotal: sum, delivery, total,
    };
    recordOrderInSheet(order);
    saveOrderToHistory(order);

    const lines = items.map(i => `• ${i.title}\n  Qty: ${i.qty}${i.price > 0 ? ` × ₹${fmtMoney(i.price)} = ₹${fmtMoney(i.price * i.qty)}` : ''}`).join('\n');
    const msg = `🛒 *Maya Mart Order ${orderId}*\n\n${order.type}${getPriceMode() === 'wholesale' ? ' · WHOLESALE' : ''}\nNaam: ${name}\nMobile: ${phone}${address ? `\nAddress: ${address}` : ''}\nPayment: ${order.payment}\n\n*Saamaan:*\n${lines}\n\nSaamaan: ₹${fmtMoney(sum)}${delivery ? `\nDelivery: ₹${fmtMoney(delivery)}` : ''}\n*Kul: ₹${fmtMoney(total)}*`;
    const wa = `https://wa.me/${(st.whatsapp || CONFIG.WA_NUMBER).replace(/[^0-9]/g, '')}?text=${encodeURIComponent(msg)}`;

    cart = []; saveCart(); paintCart();
    if (payMode === 'upi') openUpiPay(total, orderId, wa);
    else { window.open(wa, '_blank'); orderDone(order, wa); }
  };
}

function loadQrLib() {
  if (window.qrcode) return Promise.resolve();
  return new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = '/js/vendor/qrcode.js';
    sc.onload = res; sc.onerror = rej; document.head.appendChild(sc);
  });
}
function qrSvg(text, cell = 6) {
  const qr = window.qrcode(0, 'M'); qr.addData(text); qr.make();
  return qr.createSvgTag({ cellSize: cell, margin: 2, scalable: true });
}

// UPI: on a phone open the UPI app directly; on a computer show a QR to scan
async function openUpiPay(amount, orderId, waLink) {
  const link = upiLink(amount, orderId);
  openOv(`<h2>₹${fmtMoney(amount)} pay kariye</h2>
    <p class="muted">Order ${escHtml(orderId)}, UPI ID ${escHtml((MM.settings || MM.defaults).upi_id)}</p>
    <div class="qr" id="upiQr">QR ban raha hai…</div>
    ${isPhone() ? `<a class="btn full" href="${escHtml(link)}">PhonePe / GPay / Paytm kholiye</a>` : '<p class="muted">Phone ke UPI app se QR scan kariye.</p>'}
    <a class="btn wa full" href="${escHtml(waLink)}" target="_blank" rel="noopener">Payment ke baad order WhatsApp par bhejiye</a>
    <p class="muted">Payment ka screenshot bhi WhatsApp par bhej dijiye.</p>`, 'UPI payment');
  try { await loadQrLib(); $('#upiQr').innerHTML = qrSvg(link, 5); }
  catch { if ($('#upiQr')) $('#upiQr').textContent = 'QR nahi ban paya. UPI ID par seedha pay kariye.'; }
}

/* ---------- start ---------- */
function paintModes() { document.querySelectorAll('#modes button').forEach(b => { const on = b.dataset.m === getPriceMode(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
$('#modes').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; setPriceMode(b.dataset.m); paintModes(); syncCartPrices(); render(true); showToast(b.dataset.m === 'wholesale' ? (allProducts.some(hasWholesale) ? 'Dukandaar rate dikh rahe hain' : 'Wholesale rate abhi site par nahi hain. WhatsApp par poochhiye.') : 'Retail rate dikh rahe hain'); };
function start() {
  loadCatalog((data, isLive) => {
    if (!isLive || !allProducts.length || JSON.stringify(data) !== JSON.stringify(allProducts.map(({ _s, _k, _m, ...p }) => p))) {
      allProducts = data; byId = new Map(data.map(p => [p.id, p]));
      const y = scrollY, n = shown; render(true); while (shown < n && shown < list.length) moreCards(); scrollTo(0, y);
      syncCartPrices(); deepLink();
    }
  }).catch(() => { failed = true; render(); });
}
function deepLink() {
  const id = new URLSearchParams(location.search).get('product'); if (!id || !byId.has(id)) return;
  history.replaceState({}, '', location.pathname + location.hash); openProduct(byId.get(id));
}
paintModes(); render(); paintCart(); start();
loadShopSettings(CONFIG.SHEET_ID).then(() => {
  const s = shopStatus(), st = MM.settings;
  $('#shopNow').textContent = s.open ? 'Dukan khuli hai' : 'Abhi band hai';
  $('#hours').textContent = s.text; if (allProducts.length && !parts()[0] && st.offer_banner) render(true); if (ovName === 'cart') renderCartPanel();
  window.dispatchEvent(new Event('mm:settings'));
});
