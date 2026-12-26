const test = require('node:test');
const assert = require('node:assert/strict');
const grading = require('../../web/js/core/grading.js');
const bank = require('../../web/data/questions.json');

const q = bank.questions.find((x) => x.id === 'HK-S003'); // 正确答案 B

test('选对：判为正确，只有正确选项标 ✓', () => {
  const g = grading.grade(q, 'B');
  assert.equal(g.correct, true);
  assert.deepEqual(g.options.map((o) => o.state), ['neutral', 'correct', 'neutral', 'neutral', 'neutral']);
  assert.deepEqual(g.options.map((o) => o.symbol), ['', '✓', '', '', '']);
});

test('选错：所选标 ✗、正确答案标 ✓，其余不标', () => {
  const g = grading.grade(q, 'd');
  assert.equal(g.correct, false);
  assert.equal(g.answer, 'B');
  assert.deepEqual(g.options.map((o) => o.symbol), ['', '✓', '', '✗', '']);
  assert.equal(g.options[3].chosen, true);
});

test('非法选项和缺答案的题会报错', () => {
  assert.throws(() => grading.grade(q, 'F'));
  assert.throws(() => grading.grade(q, ''));
  assert.throws(() => grading.grade({ options: [] }, 'A'));
});

test('示例题库每题都是 5 个选项、1 个答案、每个选项都有解释', () => {
  assert.equal(bank.questions.length, 10);
  for (const x of bank.questions) {
    assert.equal(x.options.length, 5, x.id);
    assert.match(x.answer, /^[A-E]$/, x.id);
    assert.ok(x.options.every((o) => o.text && o.explain), x.id);
    assert.equal(x.status, '示例，未审核', x.id);
    assert.ok(x.basis, x.id);
    for (const k of 'ABCDE') grading.grade(x, k);
  }
});
