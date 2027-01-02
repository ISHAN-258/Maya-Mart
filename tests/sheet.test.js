// The order part of apps-script/Code.gs, run here with small stand-ins for Google's services.
const test = require('node:test'), assert = require('node:assert'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');

function script(feed) {
  const rows = [], cache = {};
  const settings = { getDataRange: () => ({ getDisplayValues: () => [['key', 'value'], ['delivery_charge', '30'], ['free_delivery_above', '500']] }) };
  const orders = { getLastRow: () => rows.length + 1, appendRow: r => rows.push(r), getRange: () => ({ getValues: () => rows.map(r => [r[0]]) }) };
  const g = vm.createContext({ console, CacheService: { getScriptCache: () => ({ get: k => cache[k], put: (k, v) => { cache[k] = v; }, remove: k => delete cache[k] }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => ({ ADMIN_PASSWORD: 'a-long-password', SECRET: 's' })[k] }) },
    Utilities: { formatDate: () => '2027-01-02', sleep() {}, computeHmacSha256Signature: (a, b) => a + b, base64EncodeWebSafe: x => Buffer.from(x).toString('base64url') },
    UrlFetchApp: { fetch: () => { if (!feed) throw new Error('offline'); return { getContentText: () => `x(${JSON.stringify({ table: feed })});` }; } } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8'), g);
  g.tab_ = n => (n === 'Settings' ? settings : orders);
  return { g, rows };
}
const FEED = { cols: [{ label: 'id' }, { label: 'title' }, { label: 'price' }, { label: 'sale price' }], rows: [{ c: [{ v: 101 }, { v: 'Chini' }, { v: 50 }, { v: 45 }] }, { c: [{ v: 102 }, { v: 'Dal' }, { v: 120 }, null] }] };
const order = (id, items, more) => ({ orderId: `MM-270102-${id}`, type: 'Home Delivery', items, ...more });

test('the total is worked out from the items, not taken from the browser', () => {
  const { g, rows } = script(FEED), d = order('AAAA', [{ id: '101', title: 'Chini', qty: 2, price: 45 }, { id: '102', title: 'Dal', qty: 1, price: 120 }], { total: 1, subtotal: 1, delivery: 0 });
  d.rates_ = g.rates_(); g.order_(d);
  assert.deepStrictEqual([...rows[0].slice(9, 12)], [210, 30, 240]); assert.ok(!rows[0][8].includes('⚠'));
});
test('a lowered rate is marked; free delivery follows the real sum', () => {
  const { g, rows } = script(FEED);
  let d = order('BBBB', [{ id: '102', title: 'Dal', qty: 1, price: 1 }]); d.rates_ = g.rates_(); g.order_(d);
  assert.match(rows[0][8], /⚠ 1 rate site se kam/); assert.match(rows[0][8], /site par ₹120/);
  d = order('CCCC', [{ id: '102', title: 'Dal', qty: 5, price: 120 }]); d.rates_ = g.rates_(); g.order_(d);
  assert.deepStrictEqual([...rows[1].slice(9, 12)], [600, 0, 600]);
});
test('an order is still saved when the rates cannot be read', () => {
  const { g, rows } = script(null), d = order('DDDD', [{ id: '9', title: 'X', qty: 1, price: 10 }], { type: 'Store Pickup' });
  d.rates_ = g.rates_(); assert.strictEqual(g.order_(d).ok, true); assert.deepStrictEqual([...rows[0].slice(9, 12)], [10, 0, 10]);
});
test('ten wrong passwords do not lock the owner out', () => {
  const { g } = script(FEED); for (let i = 0; i < 10; i++) assert.strictEqual(g.login_('x' + i).ok, false);
  assert.strictEqual(g.login_('a-long-password').ok, true);
  for (let i = 0; i < 25; i++) g.login_('x' + i);
  assert.match(g.login_('a-long-password').error, /Bahut baar/);
});
