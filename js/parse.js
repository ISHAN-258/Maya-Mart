/* =============================================
   MAYA MART – parse.js
   Turns what the shopkeeper says ("दो किलो चीनी, एक मैगी पाँच वाली, रमेश के खाते में")
   into items of the catalogue. Runs on the phone itself: no internet, no key needed.
   Needs extras.js (mmFold, mmSkel, MM_SYNONYMS).
   ============================================= */
'use strict';

/* ---------- numbers ---------- */
const HN = {};
('शून्य|एक|दो|तीन|चार|पांच,पाँच|छह,छः,छ,छे|सात|आठ|नौ|दस|ग्यारह|बारह|तेरह|चौदह|पंद्रह,पन्द्रह|सोलह|सत्रह|अठारह,अट्ठारह|उन्नीस|बीस|इक्कीस|बाईस,बाइस|तेईस,तेइस|चौबीस|पच्चीस|छब्बीस|सत्ताईस,सत्ताइस|अट्ठाईस,अठाईस,अट्ठाइस|उनतीस,उन्तीस|तीस|इकतीस,इकत्तीस|बत्तीस|तैंतीस,तेंतीस|चौंतीस|पैंतीस|छत्तीस|सैंतीस|अड़तीस|उनतालीस|चालीस|इकतालीस|बयालीस|तैंतालीस|चौवालीस,चवालीस|पैंतालीस|छियालीस|सैंतालीस|अड़तालीस|उनचास,उन्चास|पचास|इक्यावन|बावन|तिरपन|चौवन|पचपन|छप्पन|सत्तावन|अट्ठावन,अठावन|उनसठ|साठ|इकसठ|बासठ|तिरसठ|चौंसठ|पैंसठ|छियासठ|सड़सठ|अड़सठ|उनहत्तर|सत्तर|इकहत्तर|बहत्तर|तिहत्तर|चौहत्तर|पचहत्तर|छिहत्तर|सतहत्तर|अठहत्तर|उनासी,उन्यासी|अस्सी|इक्यासी|बयासी|तिरासी|चौरासी|पचासी|छियासी|सत्तासी|अट्ठासी,अठासी|नवासी|नब्बे|इक्यानवे|बानवे|तिरानवे|चौरानवे|पंचानवे,पचानवे|छियानवे|सत्तानवे|अट्ठानवे,अठानवे|निन्यानवे')
  .split('|').forEach((w, n) => w.split(',').forEach(x => { HN[x.normalize('NFC')] = n; }));
('ek,one:1|do,two:2|teen,tin,three:3|char,chaar,four:4|paanch,panch,five:5|chhah,cheh,chhe,six:6|saat,sat,seven:7|aath,eight:8|nau,nine:9|das,ten:10|barah,twelve:12|pandrah,fifteen:15|bees,bis,twenty:20|pachees,pachis:25|tees,tis,thirty:30|chalis,chalees,forty:40|pachas,pachaas,fifty:50|saath,sixty:60|sattar:70|assi:80|nabbe:90')
  .split('|').forEach(p => { const [w, n] = p.split(':'); w.split(',').forEach(x => { HN[x] = +n; }); });
const HMULT = { 'सौ': 100, 'सो': 100, 'sau': 100, 'hundred': 100, 'हज़ार': 1000, 'हजार': 1000, 'hazar': 1000, 'hazaar': 1000, 'thousand': 1000 };
const HFRAC = { 'आधा': .5, 'आधी': .5, 'आधे': .5, 'aadha': .5, 'adha': .5, 'half': .5, 'डेढ़': 1.5, 'डेढ': 1.5, 'dedh': 1.5, 'ढाई': 2.5, 'dhai': 2.5, 'सवा': 1.25, 'sava': 1.25, 'पौना': .75, 'पौन': .75, 'पौने': -.25, 'paune': -.25, 'साढ़े': .5, 'साढे': .5, 'sadhe': .5 };
const nf = s => s.normalize('NFC');
for (const o of [HMULT, HFRAC]) Object.keys(o).forEach(k => { o[nf(k)] = o[k]; });

/** Reads one number starting at token i. → { v, n } (value, tokens used) or null */
function readNumber(t, i) {
  let k = i, w = t[k];
  if (w === undefined) return null;
  if (/^\d+(\.\d+)?$/.test(w)) {
    let v = +w; k++;
    if (HMULT[t[k]] && v < 100) { v *= HMULT[t[k]]; k++; const r = v % 1000 === 0 ? readNumber(t, k) : tens(t, k); if (r && r.v < (v % 1000 === 0 ? 1000 : 100)) { v += r.v; k += r.n; } }
    return { v, n: k - i };
  }
  if (w in HFRAC) {
    const f = HFRAC[w]; k++;
    if (/^(साढ़े|साढे|sadhe|सवा|sava|पौने|paune)$/.test(w) || f < 0) {     // साढ़े तीन = 3.5, सवा दो = 2.25, पौने दो = 1.75
      const add = w === nf('सवा') || w === 'सवा' || w === 'sava' ? .25 : f;
      const r = tens(t, k);
      if (r) { let v = r.v + add; k += r.n; if (HMULT[t[k]]) { v *= HMULT[t[k]]; k++; } return { v, n: k - i }; }
      if (HMULT[t[k]]) { const v = (1 + add) * HMULT[t[k]]; return { v, n: k + 1 - i }; }
      return { v: w === 'सवा' || w === 'sava' ? 1.25 : .75, n: k - i };
    }
    if (HMULT[t[k]]) return { v: f * HMULT[t[k]], n: k + 1 - i };           // डेढ़ सौ = 150
    return { v: f, n: k - i };
  }
  let v = 0, used = false;
  const a = tens(t, k);
  if (a) { v = a.v; k += a.n; used = true; }
  if (HMULT[t[k]] && (used || HMULT[t[k]])) {
    v = (used ? v : 1) * HMULT[t[k]]; const big = HMULT[t[k]] === 1000; k++; used = true;
    const r = big ? readNumber(t, k) : tens(t, k);
    if (r && r.v < (big ? 1000 : 100) && Number.isInteger(r.v)) { v += r.v; k += r.n; }
  }
  return used ? { v, n: k - i } : null;
}
function tens(t, i) {
  const w = t[i];
  if (w === undefined) return null;
  if (/^\d{1,2}$/.test(w)) return { v: +w, n: 1 };
  return w in HN ? { v: HN[w], n: 1 } : null;
}

/* ---------- units: weight in grams, liquid in ml ---------- */
const UNITS = {
  kg: { g: 1000, w: 'किलो किलोग्राम केजी kg kilo kilogram किग्रा' }, gm: { g: 1, w: 'ग्राम gram gm g ग्रा' },
  l: { g: 1000, w: 'लीटर लिटर litre liter l ltr' }, ml: { g: 1, w: 'मिली एमएल ml मिलीलीटर' }, pav: { g: 250, w: 'पाव pav paav' },
  doz: { n: 12, w: 'दर्जन darjan dozen' },
  pc: { n: 1, w: 'पैकेट पैकट पाकेट पीस पिस पीसेज डिब्बा डिब्बे बोतल बोतलें पुड़िया पाउच पैक थैली बोरी टिकिया packet packets pkt piece pieces pc pcs bottle pouch pack dibba नग शीशी' },
};
const UNIT = {};
Object.entries(UNITS).forEach(([u, d]) => d.w.split(' ').forEach(x => { UNIT[nf(x)] = u; }));
const set = s => new Set(s.split(' ').map(nf));
const RS = set('रुपये रुपए रुपया रूपये रूपए रुपय रु ₹ rs rupee rupees rupaye rupay rupye');
const WALA = set('वाला वाली वाले wala wali wale');
const FILL = set('का की के को और aur and एवं तथा भी में से पर है हैं दे दो-दो दीजिए दीजिये दिया दी दिए लिखो लिख लिखिए जोड़ो भाई जी वो यह ये एक-एक ka ki ke ko mein से, अच्छा हाँ हां भर ठीक ले लिया गया गई गये बेचा बिका बिकी बिके कर करो');
const TOTALW = set('कुल टोटल total kul जोड़ सब मिलाकर');
const CASH = set('नकद नगद कैश cash nakad nagad');
const UPI = set('यूपीआई upi ऑनलाइन online फोनपे phonepe गूगलपे gpay पेटीएम paytm क्यूआर qr');
const HONOR = set('जी भाई भैया चाचा दादा बाबू साहब सर मास्टर यादव सिंह गुप्ता वर्मा शर्मा मौर्य मौर्या चौहान राजभर अंसारी खान तिवारी पांडे पाण्डेय मिश्रा राय कुमार देवी ठाकुर अहमद');

function toTokens(text) {
  return nf(String(text || '').toLowerCase())
    .replace(/[०-९]/g, d => d.charCodeAt(0) - 0x0966).replace(/(\d),(\d{3})/g, '$1$2')
    .replace(/फ़ोन|फोन पे|फ़ोन पे|phone pe/g, m => /पे|pe/.test(m) ? 'फोनपे' : 'फोन').replace(/गूगल पे|google pay|g pay/g, 'गूगलपे').replace(/यू पी आई|यूपी आई/g, 'यूपीआई')
    .replace(/₹\s*(\d+)/g, '$1 रुपये').replace(/(\d)\s*\/-/g, '$1 रुपये')
    .replace(/(\d)([a-z\u0900-\u097f]+)/g, (m, d, w) => UNIT[w] || RS.has(w) ? `${d} ${w}` : m)
    .replace(/[,;।|\n]+/g, ' , ').replace(/[^\u0900-\u097fa-z0-9., ₹-]+/g, ' ').replace(/\.(?!\d)/g, ' ').split(/\s+/).filter(Boolean);
}

/** The whole sentence → { items:[{qty,unit,name,pack,amount}], total, pay, cust, deposit } */
function parseSale(text) {
  let t = toTokens(text);
  const out = { items: [], total: 0, pay: '', cust: '', deposit: 0, text: String(text || '').trim() };

  // रमेश के खाते में / रमेश को उधार / उधार रमेश  → name and "udhaar"
  const J = ' ' + t.join(' ') + ' ';
  const khata = / (?:के|का|ke|ka) (?:खाते|खाता|खातें|khate|khata|नाम|उधार|udhaar|udhar)(?: (?:में|मे|पर|mein|me|par))?(?= )| (?:को|ने|ko|ne) (?:उधार|udhaar|udhar)(?= )/;
  let m = khata.exec(J);
  const dep = / (?:ने|ne) (?:(?:[^ ]+ ){0,6}?)(?:जमा|दिए|दिये|दिया|चुकाए|चुकाये|jama|diye|diya)(?= )/.exec(J);
  const nameBefore = pos => {
    const b = J.slice(0, pos).trim().split(' ').filter(x => x !== ',');
    let n = 1;
    if (b.length > 1 && HONOR.has(b[b.length - 1])) n = 2;
    if (b.length > 2 && n === 2 && HONOR.has(b[b.length - 2])) n = 3;
    if (b.length <= 3 && b.every(w => !readNumber([w], 0) && !UNIT[w])) n = b.length;     // sentence starts with the name
    return { name: b.slice(-n).join(' '), rest: b.slice(0, -n) };
  };
  if (dep && /जमा|चुका|jama|दिए|दिये|दिया|diye|diya/.test(dep[0])) {
    const nb = nameBefore(dep.index), after = J.slice(dep.index).trim().split(' ');
    for (let i = 0; i < after.length; i++) { const r = readNumber(after, i); if (r && r.v > 0) { out.deposit = r.v; out.cust = nb.name; break; } }
    if (out.deposit) { out.pay = after.some(w => UPI.has(w)) ? 'UPI' : 'नकद'; return out; }
  }
  if (m) {
    const nb = nameBefore(m.index);
    out.cust = nb.name; out.pay = 'उधार';
    t = nb.rest.concat(J.slice(m.index + m[0].length).trim().split(' ')).filter(Boolean);
  } else {
    const u = t.findIndex(w => /^(उधार|udhaar|udhar)$/.test(w));
    if (u >= 0) {
      out.pay = 'उधार';
      const next = t.slice(u + 1).filter(w => w !== ',');
      if (next.length && next.length <= 3 && next.every(w => !readNumber([w], 0))) { out.cust = next.join(' '); t = t.slice(0, u); } else t.splice(u, 1);
    }
  }
  t = t.filter(w => { if (CASH.has(w)) { out.pay = out.pay || 'नकद'; return false; } if (UPI.has(w)) { out.pay = out.pay || 'UPI'; return false; } return true; });

  // tokens → parts: number+unit, amount, pack price, word, comma
  const parts = [];
  for (let i = 0; i < t.length;) {
    if (t[i] === ',') { parts.push({ k: ',' }); i++; continue; }
    if (UNIT[t[i]] === 'pav') { parts.push({ k: 'q', v: 1, u: 'pav' }); i++; continue; }
    const r = readNumber(t, i);
    if (r) {
      let j = i + r.n;
      if (UNIT[t[j]]) {
        let v = r.v, u = UNIT[t[j]]; j++;
        if (u === 'pav') { v = r.v; }
        parts.push({ k: 'q', v, u }); i = j; continue;
      }
      if (RS.has(t[j])) {
        j++;
        if (WALA.has(t[j])) { parts.push({ k: 'pack', v: r.v }); j++; if (UNIT[t[j]] === 'pc') j++; } else parts.push({ k: 'amt', v: r.v });
        i = j; continue;
      }
      if (WALA.has(t[j])) { parts.push({ k: 'pack', v: r.v }); i = j + 1; if (UNIT[t[i]] === 'pc') i++; continue; }
      if (/^(का|की|के|ka|ki|ke)$/.test(t[j] || '') && r.v >= 5 && parts.length && ['n', 'q'].includes(parts[parts.length - 1].k)) { parts.push({ k: 'pack', v: r.v }); i = j + 1; continue; }
      parts.push({ k: 'n', v: r.v }); i = j; continue;
    }
    if (TOTALW.has(t[i])) { parts.push({ k: 'tot' }); i++; continue; }
    if (UNIT[t[i]] === 'pc' || FILL.has(t[i]) || RS.has(t[i]) || WALA.has(t[i])) { if (/^(और|aur|and)$/.test(t[i])) parts.push({ k: ',' }); i++; continue; }
    parts.push({ k: 'w', w: t[i] }); i++;
  }
  // "कुल 320"
  for (let i = 0; i < parts.length; i++) if (parts[i].k === 'tot') {
    const nx = parts[i + 1], pv = parts[i - 1];
    if (nx && ['n', 'amt'].includes(nx.k)) { out.total = nx.v; parts.splice(i, 2); } else if (pv && pv.k === 'amt') { out.total = pv.v; parts.splice(i - 1, 2); } else parts.splice(i, 1);
    break;
  }
  // number first ("दो किलो आटा") or name first ("आटा दो किलो")?
  const firstReal = parts.find(p => p.k !== ',');
  const nameFirst = firstReal && firstReal.k === 'w';
  let cur = null;
  const items = out.items, open = () => { cur = { qty: 0, unit: '', words: [], pack: 0, amount: 0 }; items.push(cur); };
  const done = c => c && c.words.length;
  parts.forEach((p, i) => {
    if (p.k === ',') { if (cur && (done(cur) || cur.pack)) cur = null; return; }
    if (p.k === 'w') {
      if (!cur || (nameFirst && (cur.qty || cur.amount) && done(cur)) || (!nameFirst && cur.amount && done(cur)) || (cur.pack && done(cur) && cur.packAfter)) open();
      cur.words.push(p.w); return;
    }
    if (p.k === 'q' || p.k === 'n') {
      const unit = p.k === 'q' ? p.u : '';
      const nx = parts[i + 1];
      if (cur && done(cur) && !nameFirst && !cur.unit && UNITS[unit]?.g && (!nx || nx.k !== 'w')) { cur.count = cur.qty; cur.qty = p.v; cur.unit = unit; return; }   // "एक तेल एक लीटर"
      if (!cur) open();
      else if (!nameFirst && done(cur)) open();
      else if (nameFirst && cur.qty && done(cur)) { if (p.k === 'n' && !cur.amount) { cur.amount = p.v; return; } open(); }
      if (cur.qty && !done(cur) && unit && !cur.unit) { cur.count = cur.qty; }          // "दो पाँच किलो आटा": two bags of 5 kg
      cur.qty = p.v; cur.unit = unit; return;
    }
    if (p.k === 'pack') { if (!cur) open(); cur.packAfter = done(cur) > 0; cur.pack = p.v; return; }
    if (p.k === 'amt') { if (!cur) { const l = items[items.length - 1]; if (l && !l.amount) l.amount = p.v; else { open(); cur.amount = p.v; } } else cur.amount = p.v; }
  });
  out.items = items.filter(x => x.words.length || x.amount).map(x => ({ qty: x.qty || 1, unit: x.unit, count: x.count || 0, name: x.words.join(' '), pack: x.pack, amount: x.amount }));
  // one amount at the end of several items is the total, not the last item's price
  const priced = out.items.filter(x => x.amount);
  if (!out.total && out.items.length > 1 && priced.length === 1 && priced[0] === out.items[out.items.length - 1]) { out.total = priced[0].amount; priced[0].amount = 0; }
  if (!out.total && out.items.length > 1 && out.items[out.items.length - 1].name === '') { out.total = out.items.pop().amount; }
  return out;
}

/* ---------- catalogue matching ---------- */
/** "500G" → {g:500} · "10/-" → {rs:10} · "16SACHETS" → {n:16} */
function packOf(desc) {
  const s = String(desc || '').toUpperCase().replace(/\s+/g, '');
  let m = /^(\d+(?:\.\d+)?)(KG|G|GM|L|LTR|ML)\b/.exec(s) || /^(\d+(?:\.\d+)?)(KG|GM|G|LTR|ML|L)/.exec(s);
  if (m) return { g: +m[1] * (/^(KG|L|LTR)$/.test(m[2]) ? 1000 : 1) };
  m = /^(\d+(?:\.\d+)?)\/-/.exec(s); if (m) return { rs: +m[1] };
  m = /^(\d+)/.exec(s); return m ? { n: +m[1] } : {};
}
// c and x as they sound (excel = एक्सेल), so English names meet Hindi speech
const words = s => mmFold(s).replace(/x/g, 'ks').replace(/c(?=[eiy])/g, 's').replace(/c(?!h)/g, 'k').replace(/(.)\1+/g, '$1').split(' ').filter(w => w && !/^\d+$/.test(w));
function prepProduct(p) {
  if (p._m) return p._m;
  const en = words(p.title), hi = words(p.title_hi || '');
  const pk = packOf(p.description);
  let rate = +p.sale_price || +p.price || 0;
  if (pk.rs && rate > pk.rs * 1.5) rate = pk.rs;                    // sheet price is for the whole box; one "20/-" piece costs 20
  return (p._m = { en, hi, br: words(`${p.brand || ''} ${p.brand_hi || ''}`), sub: words(p.subcategory || ''), kw: words(p.keywords || ''), pk, rate, stock: +p.stock || 0 });
}
function wordHit(q, list) {
  let best = 0;
  for (const w of list) {
    if (w === q) return 1;
    let s = 0;
    const a = mmSkel(q), b = mmSkel(w);
    if (w.length > 2 && q.length > 2 && (w.startsWith(q) || q.startsWith(w)) && Math.abs(w.length - q.length) <= 3) s = .82;
    else if (a.length >= 2 && a === b && q[0] === w[0] && near(q, w)) s = .8;
    else if (a.length >= 3 && a === b) s = .75;
    else if (a.length >= 3 && b.length >= 3 && q[0] === w[0] && near(q, w)) s = .66;
    if (s > best) best = s;
  }
  return best;
}
function near(a, b) {                        // at most 1 letter different (2 for long words)
  const lim = Math.max(a.length, b.length) > 6 ? 2 : 1;
  if (Math.abs(a.length - b.length) > lim) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length] <= lim;
}
function scoreName(q, m) {
  if (!q.length) return 0;
  const side = list => {
    let sum = 0, own = 0;
    for (const w of q) {
      const alts = [w, ...(MM_SYNONYMS[w] || []).flatMap(x => words(x).slice(0, 1))];
      let h = 0;
      alts.forEach((a, i) => { h = Math.max(h, wordHit(a, list) * (i ? .93 : 1)); });
      own = Math.max(own, h);
      if (h < .6) h = Math.max(h, wordHit(w, m.br) * .7, wordHit(w, m.kw) * .9, wordHit(w, m.sub) * .35);
      sum += h;
    }
    if (own < .6) return 0;                  // at least one word must be in the product's own name
    const cover = sum / q.length, extra = Math.max(0, list.length - q.length);
    return cover - Math.min(.3, extra * .07);
  };
  return Math.max(side(m.en), m.hi.length ? side(m.hi) : 0);
}
/** Best products for one spoken item: [{ p, score, qty, rate, amount }], best first */
function matchItem(it, products, n = 6) {
  const q = words(it.name);
  const wantG = UNITS[it.unit]?.g ? it.qty * UNITS[it.unit].g : 0;
  const pieces = UNITS[it.unit]?.n ? it.qty * UNITS[it.unit].n : (wantG ? it.count || 1 : it.qty);
  const res = [];
  if (!q.length) return res;
  for (const p of products) {
    const m = prepProduct(p);
    let s = scoreName(q, m);
    if (s < .5) continue;
    if (m.stock > 0) s += .05; else s -= .06;
    if (m.rate > 0) s += .04; else s -= .1;
    s += Math.min(.05, Math.log10(1 + Math.max(0, m.stock)) * .014);              // what the shop keeps most of is what sells most
    let qty = pieces, rate = m.rate, miss = false;
    if (wantG) {
      if (m.pk.g) {
        const k = wantG / m.pk.g;
        if (k === 1) { s += .14; qty = it.count || 1; }
        else if (k > 1 && Number.isInteger(k)) { s += m.pk.g >= 1000 ? .11 : .1 - Math.min(.06, k * .006); qty = k * (it.count || 1); }
        else if (m.pk.g === 1000) { s += .07; qty = Math.round(k * 1000) / 1000; }   // loose: part of the 1 kg rate
        else { s -= .08; qty = Math.round(k * 1000) / 1000; }
      } else s -= .1;
    } else if (it.pack) {
      if (m.pk.rs === it.pack) { s += .2; if (rate > it.pack) rate = it.pack; } else if (Math.abs(m.rate - it.pack) < .01 || +p.price === it.pack) s += .15; else { s -= .12; miss = true; rate = it.pack; }
    } else if (m.pk.g >= 5000) s -= .05;
    const amount = it.amount || Math.round(qty * rate * 100) / 100;
    res.push({ p, score: s, qty, rate: it.amount && qty ? Math.round(it.amount / qty * 100) / 100 : rate, amount, miss });
  }
  return res.sort((a, b) => b.score - a.score).slice(0, n);
}

/** Sentence + catalogue → bill lines ready to show */
function understand(text, products) {
  const s = parseSale(text);
  const lines = s.items.map(it => {
    if (!it.name) return { id: '', title: 'खुला सामान', size: '', qty: 1, rate: it.amount, amount: it.amount, sure: true, alts: [], said: '' };
    const c = matchItem(it, products), b = c[0];
    if (!b) return { id: '', title: it.name, size: it.unit && UNITS[it.unit].g ? `${it.qty} ${it.unit}` : '', qty: UNITS[it.unit]?.g ? 1 : it.qty, rate: it.amount || it.pack || 0, amount: it.amount || (it.pack || 0) * it.qty, sure: false, alts: [], said: it.name };
    return { id: b.p.id, title: b.p.title_hi || b.p.title, en: b.p.title, size: b.p.description || '', qty: b.qty, rate: b.rate, amount: b.amount, sure: b.score > .78 && !b.miss && b.amount > 0 && !(c[1] && c[1].p.title !== b.p.title && b.score - c[1].score < .02), alts: c, said: it.name, it };
  });
  const sum = Math.round(lines.reduce((a, l) => a + l.amount, 0) * 100) / 100;
  return { ...s, lines, sum, total: s.total || sum };
}

if (typeof module !== 'undefined') module.exports = { parseSale, readNumber, toTokens, matchItem, understand, packOf };
