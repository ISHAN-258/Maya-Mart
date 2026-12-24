  /* ============================================================
     MAYA MART — Review System
     Sheet: Name(A) | Review(B) | Rating(C) | Approved(D) | Timestamp(E)
     Sheet ID: 1xulOs9260bRMmtu01dGe92g71JJ2VPamPObIpW3tXog
     Submit via: Google Apps Script web app (set SCRIPT_URL below)
     ============================================================ */

  const REVIEW_SHEET_ID   = '1xulOs9260bRMmtu01dGe92g71JJ2VPamPObIpW3tXog';
  // ↓ Paste your deployed Apps Script URL here after deploying
const REVIEW_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzIBnyyF6zkv2aNyIK0GR8jcVlPVo0D62PwrUpq_Khsq0hPGpF70TEJ2p0goyZlZPsu/exec';
  /* ---- Load & display approved reviews ---- */
  async function loadReviews() {
    const grid = document.getElementById('reviewsGrid');
    try {
      const url = `https://docs.google.com/spreadsheets/d/${REVIEW_SHEET_ID}/gviz/tq?tqx=out:json&sheet=Sheet1&nocache=${Date.now()}`;
      const res  = await fetch(url);
      const text = await res.text();
      const json = JSON.parse(text.replace(/^[^\(]*\(/, '').replace(/\);\s*$/, ''));
      const rows = json.table ? json.table.rows : [];

      // Filter approved (col D = TRUE / "TRUE" / "true")
      const approved = rows.filter(r => {
        const d = r.c && r.c[3] && r.c[3].v;
        return d === true || String(d).toUpperCase() === 'TRUE';
      });

      if (!approved.length) {
        grid.innerHTML = `<div class="review-empty">No reviews yet — be the first! ⭐</div>`;
        return;
      }

      // Average rating
      let totalStars = 0;
      approved.forEach(r => { totalStars += (r.c && r.c[2] ? Number(r.c[2].v) || 0 : 0); });
      const avg = (totalStars / approved.length).toFixed(1);
      const avgWrap = document.getElementById('reviewAvgWrap');
      document.getElementById('reviewAvgStars').textContent = renderStars(Math.round(avg));
      document.getElementById('reviewAvgText').textContent  = `${avg} / 5 · ${approved.length} review${approved.length === 1 ? '' : 's'}`;
      avgWrap.classList.remove('hidden');

      // Render cards (newest first)
      grid.innerHTML = approved.reverse().map(r => {
        const name      = escHtmlR(r.c && r.c[0] ? String(r.c[0].v || '') : 'Anonymous');
        const review    = escHtmlR(r.c && r.c[1] ? String(r.c[1].v || '') : '');
        const rating    = r.c && r.c[2] ? Number(r.c[2].v) || 0 : 0;
        const timestamp = r.c && r.c[4] ? r.c[4].f || '' : '';
        return `
          <div class="review-card">
            <div class="review-card-stars">${renderStars(rating)}</div>
            <p class="review-card-text">"${review}"</p>
            <div class="review-card-name">— ${name}</div>
            ${timestamp ? `<div class="review-card-date">${timestamp}</div>` : ''}
          </div>`;
      }).join('');

    } catch(e) {
      console.error('Reviews load error:', e);
      grid.innerHTML = `<div class="review-empty">Could not load reviews. Please try again later.</div>`;
    }
  }

  function renderStars(n) {
    const full  = Math.min(Math.max(Math.round(n), 0), 5);
    return '★'.repeat(full) + '☆'.repeat(5 - full);
  }

  function escHtmlR(s) {
    return String(s)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  /* ---- Star picker ---- */
  let selectedRating = 0;
  document.querySelectorAll('.star-pick').forEach(star => {
    const val = Number(star.dataset.val);

    star.addEventListener('mouseenter', () => {
      document.querySelectorAll('.star-pick').forEach(s => {
        s.classList.toggle('hover', Number(s.dataset.val) <= val);
      });
    });
    star.addEventListener('mouseleave', () => {
      document.querySelectorAll('.star-pick').forEach(s => {
        s.classList.remove('hover');
        s.classList.toggle('active', Number(s.dataset.val) <= selectedRating);
      });
    });
    star.addEventListener('click', () => {
      selectedRating = val;
      document.querySelectorAll('.star-pick').forEach(s => {
        s.classList.toggle('active', Number(s.dataset.val) <= selectedRating);
      });
    });
  });

  /* ---- Submit review ---- */
  document.getElementById('rvSubmitBtn').addEventListener('click', async () => {
    const name   = document.getElementById('rvName').value.trim();
    const review = document.getElementById('rvText').value.trim();
    const rating = selectedRating;
    const success = document.getElementById('rvSuccess');
    const error   = document.getElementById('rvError');
    const btn     = document.getElementById('rvSubmitBtn');

    success.classList.add('hidden');
    error.classList.add('hidden');

    if (!name || !review || !rating) {
      error.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i> Please fill in your name, rating, and review.';
      error.classList.remove('hidden');
      return;
    }

    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Submitting…';

    try {
      await submitReview({ name, review, rating });
      // no-cors means we can't read response — assume success if no network error
      success.classList.remove('hidden');
      document.getElementById('rvName').value  = '';
      document.getElementById('rvText').value  = '';
      selectedRating = 0;
      document.querySelectorAll('.star-pick').forEach(s => s.classList.remove('active'));
    } catch(e) {
      error.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i> Something went wrong. Please try again.';
      error.classList.remove('hidden');
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Submit Review';
    }
  });

  /* ---- Init ---- */
  loadReviews();
  
