/* =============================================
   MAYA MART – reviews.js : customer reviews on the home page
   New reviews wait until the shop accepts them in dukan.html.
   ============================================= */
'use strict';
const OLD_REVIEWS = '1xulOs9260bRMmtu01dGe92g71JJ2VPamPObIpW3tXog';     // used until the new Apps Script link is set
const starsOf = n => { n = Math.min(5, Math.max(1, Math.round(n) || 5)); return `<span class="st" aria-label="5 mein se ${n}">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>`; };

async function getReviews() {
  if (MM.SCRIPT_URL) return (await (await fetch(`${MM.SCRIPT_URL}?action=reviews`)).json()).reviews || [];
  const t = await (await fetch(`https://docs.google.com/spreadsheets/d/${OLD_REVIEWS}/gviz/tq?tqx=out:json&headers=1`)).text();
  const rows = JSON.parse(t.replace(/^[^\(]*\(/, '').replace(/\);\s*$/, '')).table.rows;
  return rows.filter(r => r.c?.[0]?.v && r.c?.[1]?.v && (r.c[3]?.v === true || /^true$/i.test(r.c[3]?.v || ''))).map(r => ({ name: String(r.c[0].v), review: String(r.c[1].v), rating: +r.c[2]?.v || 5 })).reverse();
}
async function showReviews() {
  const l = document.getElementById('rvList'), a = document.getElementById('rvAvg');
  try {
    const r = await getReviews();
    if (!r.length) { l.innerHTML = '<p class="muted">Abhi koi review nahi. Pehla review aap likhiye.</p>'; return; }
    a.hidden = false; a.innerHTML = `${starsOf(r.reduce((s, x) => s + x.rating, 0) / r.length)} ${(r.reduce((s, x) => s + x.rating, 0) / r.length).toFixed(1)}, ${r.length} review`;
    l.innerHTML = r.slice(0, 30).map(x => `<blockquote>${starsOf(x.rating)}<p>${escHtml(x.review)}</p><cite>${escHtml(x.name)}</cite></blockquote>`).join('');
  } catch { l.innerHTML = '<p class="muted">Reviews abhi nahi khule.</p>'; }
}
document.getElementById('rvOpen').onclick = () => {
  let n = 0;
  openOv(`<h2>Apna review likhiye</h2><form id="rvForm" class="form">
    <div class="pick" role="radiogroup" aria-label="Kitne star">${[1, 2, 3, 4, 5].map(i => `<button type="button" role="radio" aria-checked="false" aria-label="${i} star" data-n="${i}">★</button>`).join('')}</div>
    <label>Aapka naam<input id="rvName" maxlength="60" autocomplete="name" required></label>
    <label>Dukan kaisi lagi?<textarea id="rvText" rows="4" maxlength="500" required></textarea></label>
    <p class="bad" id="rvErr" role="alert"></p><button class="btn full">Review bhejiye</button></form>`, 'Review likhiye', 'review');
  const f = document.getElementById('rvForm'), err = document.getElementById('rvErr'), st = [...f.querySelectorAll('[data-n]')];
  st.forEach(b => b.onclick = () => { n = +b.dataset.n; st.forEach(x => { x.classList.toggle('on', +x.dataset.n <= n); x.setAttribute('aria-checked', +x.dataset.n === n); }); });
  f.onsubmit = async e => {
    e.preventDefault(); const name = f.rvName.value.trim(), review = f.rvText.value.trim(), b = f.querySelector('.btn');
    if (!n) { err.textContent = 'Pehle star chuniye.'; return; }
    if (!name || !review) { err.textContent = 'Naam aur review dono likhiye.'; return; }
    b.disabled = true; err.textContent = '';
    try {
      await submitReview({ name, review, rating: n });
      const g = MM.settings?.google_review_url;
      openOv(`<div class="done"><h2>Dhanyavaad, ${escHtml(name)}!</h2><p>Dukan ke dekhne ke baad aapka review yahan dikhega.</p>${/^https:\/\//.test(g || '') ? `<a class="btn full" href="${escHtml(g)}" target="_blank" rel="noopener">Google par bhi likhiye</a>` : ''}</div>`, 'Dhanyavaad', 'review');
    } catch { b.disabled = false; err.textContent = 'Review nahi gaya. Internet dekhkar dobara bhejiye.'; }
  };
};
window.addEventListener('mm:settings', showReviews, { once: true });
