const test = require('node:test');
const assert = require('node:assert/strict');
const select = require('../../web/js/core/select.js');
const bank = require('../../web/data/questions.json');

function seq(seed) { let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }

test('学生端只显示“已审核”；示例题只在演示模式显示；草稿和停用永远不显示', () => {
  const qs = [{ id: 1, status: '已审核' }, { id: 2, status: '草稿' }, { id: 3, status: '已停用' }, { id: 4, status: '示例，未审核' }];
  assert.deepEqual(select.visible(qs, false).map((q) => q.id), [1]);
  assert.deepEqual(select.visible(qs, true).map((q) => q.id), [1, 4]);
  assert.equal(select.visible(bank.questions, false).length, 0);
  assert.equal(select.visible(bank.questions, true).length, 10);
});

test('病例题整组抽出、连在一起，顺序不乱', () => {
  for (let seed = 1; seed < 30; seed++) {
    const ids = select.pick(bank.questions, {}, 10, { rand: seq(seed) });
    assert.equal(ids.length, 10);
    const i = ids.indexOf('HK-S002');
    assert.deepEqual(ids.slice(i, i + 3), ['HK-S002', 'HK-S003', 'HK-S004']);
  }
});

test('题数不超过要求；整组放不下时跳过', () => {
  for (let seed = 1; seed < 30; seed++) {
    const ids = select.pick(bank.questions, {}, 8, { rand: seq(seed) });
    assert.ok(ids.length <= 8 && ids.length >= 7, String(ids.length));
  }
});

test('按范围筛选', () => {
  const ids = select.pick(bank.questions, { system: '循环系统' }, 10, {});
  assert.deepEqual(ids.sort(), ['HK-S002', 'HK-S003', 'HK-S004']);
  const sub = select.pick(bank.questions, { subject: '专业实务' }, 50, {});
  assert.ok(sub.every((id) => bank.questions.find((q) => q.id === id).subject === '专业实务'));
});

test('优先出没做过的题', () => {
  const seen = {};
  bank.questions.forEach((q) => { if (q.id !== 'HK-S010') seen[q.id] = true; });
  const ids = select.pick(bank.questions, {}, 1, { seen, rand: seq(3) });
  assert.deepEqual(ids, ['HK-S010']);
});

test('错题复习时，病例题的同组小题一起带上', () => {
  assert.deepEqual(select.withCases(['HK-S003', 'HK-S009'], bank.questions), ['HK-S002', 'HK-S003', 'HK-S004', 'HK-S009']);
});

test('薄弱点：按系统正确率从低到高，没做过的排最后', () => {
  const att = { 'HK-S005': { n: 2, c: 0 }, 'HK-S002': { n: 2, c: 2 }, 'HK-S003': { n: 1, c: 0 } };
  const w = select.weakness(bank.questions, att);
  assert.equal(w[0].system, '呼吸系统'); assert.equal(w[0].rate, 0);
  assert.equal(w[1].system, '循环系统'); assert.equal(Math.round(w[1].rate * 100), 67);
  assert.equal(w[2].rate, null);
  assert.equal(select.weakest(bank.questions, att), '呼吸系统');
  assert.equal(select.weakest(bank.questions, {}), null);
});
