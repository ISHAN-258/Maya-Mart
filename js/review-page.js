  let rating = 0;
  const $ = s => document.querySelector(s);
  $('#stars').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    rating = +b.dataset.v;
    document.querySelectorAll('#stars button').forEach(x => { x.classList.toggle('on', +x.dataset.v <= rating); x.setAttribute('aria-checked', +x.dataset.v === rating); });
  };
  $('#chips').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const t = $('#text'); t.value = (t.value ? t.value.trim() + '. ' : '') + b.textContent; t.focus();
  };
  loadShopSettings('1D_ksWAPlSRWVZgz3kaQi3-k8MygM-wxjZnkYLu1Dum0');
  $('#send').onclick = async () => {
    const name = $('#name').value.trim(), review = $('#text').value.trim();
    const err = $('#err'); err.hidden = true;
    if (!rating) { err.textContent = 'Stars chuniye'; err.hidden = false; return; }
    if (!name || review.length < 3) { err.textContent = 'Naam aur review dono likhiye'; err.hidden = false; return; }
    $('#send').disabled = true; $('#send').textContent = 'Bhej rahe hain…';
    try { await submitReview({ name, review, rating }); } catch (e) { /* no-cors: assume sent */ }
    // copy for Google, then offer the Google review page
    try { await navigator.clipboard.writeText(review); } catch (e) {}
    const g = (MM.settings || {}).google_review_url;
    $('#formCard').hidden = true; $('#doneCard').hidden = false;
    if (g && rating >= 4) { $('#gStep').hidden = false; const a = $('#gBtn'); a.href = g; a.hidden = false; }
  };
