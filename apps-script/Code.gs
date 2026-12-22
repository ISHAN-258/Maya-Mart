/**
 * Maya Mart — orders + reviews backend (Google Apps Script)
 * ---------------------------------------------------------
 * Saves every website order in an "Orders" tab (Order ID, name, phone, items,
 * total, payment, Status = Pending) and publishes customer reviews.
 *
 * Setup (5 minutes):
 *  1. Open the catalog Google Sheet (the one with the "mayamartmau.in" tab)
 *     → Extensions → Apps Script → paste this whole file → Save.
 *  2. Deploy → New deployment → type "Web app"
 *       Execute as: Me      Who has access: Anyone
 *  3. Copy the /exec link. Put it in the "settings" tab as   orders_url | <link>
 *     (or in js/extras.js → MM.SCRIPT_URL).
 *  4. To mark an order delivered, change its Status cell to "Delivered".
 *     Customers see the status in "Mere orders" on the site.
 */

var REVIEW_SHEET_ID = '1xulOs9260bRMmtu01dGe92g71JJ2VPamPObIpW3tXog'; // existing reviews sheet
var REVIEW_TAB = 'Sheet1';            // Name | Review | Rating | Approved | Timestamp
var AUTO_PUBLISH_REVIEWS = true;      // false = shop approves each review first

var ORDER_HEADERS = ['Order ID', 'Date', 'Name', 'Phone', 'Type', 'Address', 'Rate', 'Payment', 'Items', 'Subtotal', 'Delivery', 'Total', 'Status'];

function ordersTab_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('Orders') || ss.insertSheet('Orders');
  if (sh.getLastRow() === 0) { sh.appendRow(ORDER_HEADERS); sh.setFrozenRows(1); sh.getRange('B:B').setNumberFormat('@'); sh.getRange('D:D').setNumberFormat('@'); }
  return sh;
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function clean_(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').replace(/^[=+\-@]/, "'").slice(0, max || 300); }

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var d = JSON.parse(e.postData.contents || '{}');
    if (d.action === 'order') return json_(saveOrder_(d));
    if (d.action === 'review') return json_(saveReview_(d));
    return json_({ ok: false, error: 'unknown action' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally { lock.releaseLock(); }
}

// GET ?action=status&id=MM-261223-AB12  →  { status: "Pending" }
function doGet(e) {
  var p = e.parameter || {};
  if (p.action === 'status' && p.id) {
    var sh = ordersTab_();
    var ids = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues();
    for (var i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0]) === String(p.id)) return json_({ status: sh.getRange(i + 2, 13).getValue() || 'Pending' });
    }
    return json_({ status: null });
  }
  // old-style review links (?name=&review=&rating=) keep working
  if (p.name && p.review) return json_(saveReview_(p));
  return json_({ ok: true });
}

function saveOrder_(d) {
  if (!/^MM-\d{6}-[A-Z0-9]{4}$/.test(String(d.orderId || ''))) return { ok: false, error: 'bad order id' };
  var items = (d.items || []).slice(0, 200).map(function (i) {
    return clean_(i.title, 120) + ' x' + (parseInt(i.qty, 10) || 0) + (i.price ? ' @' + i.price : '');
  }).join('\n');
  ordersTab_().appendRow([
    d.orderId, Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm'),
    clean_(d.name, 80), clean_(d.phone, 15), clean_(d.type, 30), clean_(d.address, 300),
    d.priceMode === 'wholesale' ? 'Wholesale' : 'Retail', clean_(d.payment, 30), items,
    Number(d.subtotal) || 0, Number(d.delivery) || 0, Number(d.total) || 0, 'Pending',
  ]);
  return { ok: true };
}

function saveReview_(d) {
  var rating = Math.max(1, Math.min(5, parseInt(d.rating, 10) || 0));
  var name = clean_(d.name, 60), text = clean_(d.review, 500);
  if (!name || !text) return { ok: false, error: 'name and review needed' };
  var sh = SpreadsheetApp.openById(REVIEW_SHEET_ID).getSheetByName(REVIEW_TAB);
  sh.appendRow([name, text, rating, AUTO_PUBLISH_REVIEWS ? true : false, clean_(d.timestamp || new Date().toLocaleString('en-IN'), 40)]);
  return { ok: true };
}
