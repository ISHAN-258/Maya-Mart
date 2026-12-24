  const site = location.origin.includes('localhost') ? 'https://mayamartmau.in' : location.origin;
  const qr = (t) => { const q = qrcode(0, 'H'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 8, margin: 1, scalable: true }); };
  const P = {
    review: () => `<section class="sheet"><img class="logo" src="MAYA MART LOGO RED.png" alt=""><div class="stars">★★★★★</div><h1>Review dijiye</h1><h2>Scan kariye, 30 second lagenge</h2>
      <div class="qr">${qr(site + '/review.html')}</div>
      <div class="steps">1. Phone ka camera kholiye &nbsp; 2. QR scan kariye<br>3. Stars aur do line likhiye. Dhanyavaad! 🙏</div><div class="url">${site.replace('https://', '')}/review.html</div></section>`,
    order: () => `<section class="sheet"><img class="logo" src="MAYA MART LOGO RED.png" alt=""><h1>Ghar baithe order kariye</h1><h2>Aata, daal, masale, sab kuch · Home delivery</h2>
      <div class="qr">${qr(site + '/?utm_source=shop_qr')}</div>
      <div class="steps">Scan kariye → saamaan chuniye → WhatsApp par order<br>UPI ya Cash on Delivery</div><div class="url">${site.replace('https://', '')}</div></section>`,
  };
  const show = t => { document.getElementById('out').innerHTML = P[t](); history.replaceState(null, '', '?t=' + t); };
  document.querySelectorAll('.bar [data-t]').forEach(b => b.onclick = () => show(b.dataset.t));
  show(new URLSearchParams(location.search).get('t') === 'order' ? 'order' : 'review');

document.getElementById('printBtn').addEventListener('click', () => print());
