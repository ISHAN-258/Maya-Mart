const test = require('node:test'); const assert = require('node:assert/strict');
const { mmFold, mmQueryTerms, mmMatches, makeOrderId, shopStatus, MM } = require('../js/extras.js');
const P = (title, extra = {}) => ({ title, id: '1', barcode: '', ...extra });
const find = (q, list) => list.filter(p => mmMatches(p, mmQueryTerms(q))).map(p => p.title);
const catalog = [
  P('AASHIRVAAD ATTA 5KG', { title_hi: 'आशीर्वाद आटा', category: 'Grocery & Kitchen' }),
  P('MADHUR SUGAR 1KG', { title_hi: 'मधुर चीनी' }),
  P('TATA SALT', { title_hi: 'टाटा नमक' }),
  P('TOOR DAL 1KG', { title_hi: 'अरहर दाल' }),
  P('FORTUNE MUSTARD OIL'),
];
test('Hindi and English spellings find the same product', () => {
  for (const q of ['atta', 'aata', 'आटा', 'Atta 5kg']) assert.deepEqual(find(q, catalog), ['AASHIRVAAD ATTA 5KG'], q);
  for (const q of ['chini', 'cheeni', 'चीनी', 'sugar']) assert.deepEqual(find(q, catalog), ['MADHUR SUGAR 1KG'], q);
  for (const q of ['namak', 'नमक', 'salt']) assert.deepEqual(find(q, catalog), ['TATA SALT'], q);
  for (const q of ['dal', 'daal', 'दाल', 'arhar']) assert.deepEqual(find(q, catalog), ['TOOR DAL 1KG'], q);
  assert.deepEqual(find('sarson tel', catalog), ['FORTUNE MUSTARD OIL']);
  assert.deepEqual(find('', catalog).length, 5);
});
test('order id and shop hours', () => {
  assert.match(makeOrderId(new Date(2026, 11, 23)), /^MM-261223-[A-Z0-9]{4}$/);
  MM.settings = { ...MM.defaults, open_time: '08:00', close_time: '21:30' };
  assert.equal(shopStatus(new Date(2026, 11, 23, 10, 0)).open, true);
  assert.equal(shopStatus(new Date(2026, 11, 23, 22, 0)).open, false);
});
