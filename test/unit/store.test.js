const test = require('node:test');
const assert = require('node:assert/strict');
const store = require('../../web/js/core/store.js');

function mem() { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, _m: m }; }

test('记录存在本机，关掉再打开还在', () => {
  const s = mem();
  const d = store.load(s);
  store.recordAttempt(d, 'Q1', false, '2027-01-01');
  d.wrong.Q1 = { stage: 0, streak: 0, due: '2027-01-02' };
  store.save(s, d);
  const again = store.load(s);
  assert.deepEqual(again.attempts.Q1, { n: 1, c: 0, last: '2027-01-01' });
  assert.equal(again.wrong.Q1.due, '2027-01-02');
});

test('备份能导出再恢复；别的文件会被拒绝', () => {
  const d = store.blank(); d.settings.fontSize = 'xl'; store.recordAttempt(d, 'Q1', true, '2027-01-01');
  const back = store.importText(store.exportText(d));
  assert.equal(back.settings.fontSize, 'xl'); assert.equal(back.attempts.Q1.c, 1);
  assert.throws(() => store.importText('{"a":1}'));
  assert.throws(() => store.importText('不是 JSON'));
});

test('存储损坏时从空记录开始', () => {
  const s = mem(); s.setItem(store.KEY, '{坏了');
  assert.deepEqual(store.load(s), store.blank());
});

test('备份里没有个人信息字段', () => {
  const txt = store.exportText(store.blank());
  assert.doesNotMatch(txt, /name|phone|学号|姓名|手机/);
});
