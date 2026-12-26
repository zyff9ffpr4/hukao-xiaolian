const test = require('node:test');
const assert = require('node:assert/strict');
const exam = require('../../web/js/core/exam.js');

const ids = (n) => Array.from({ length: n }, (_, i) => 'Q' + (i + 1));
const T0 = Date.UTC(2027, 0, 1, 8, 0, 0);

test('题量够：120 题、100 分钟，是完整模拟', () => {
  assert.deepEqual(exam.plan(300), { count: 120, seconds: 6000, complete: true });
  assert.deepEqual(exam.plan(120), { count: 120, seconds: 6000, complete: true });
});

test('题量不足：按比例缩短，标为非完整模拟', () => {
  assert.deepEqual(exam.plan(60), { count: 60, seconds: 3000, complete: false });
  assert.deepEqual(exam.plan(10), { count: 10, seconds: 500, complete: false }); // 8 分 20 秒
  assert.equal(exam.fmt(500), '8:20');
});

test('倒计时按真实时间算，刷新页面也不会重置', () => {
  const ex = exam.create(ids(120), T0);
  assert.equal(ex.qids.length, 120);
  assert.equal(exam.remainingSeconds(ex, T0), 6000);
  assert.equal(exam.remainingSeconds(ex, T0 + 61000), 5939);
  const reloaded = JSON.parse(JSON.stringify(ex));
  assert.equal(exam.remainingSeconds(reloaded, T0 + 5999000), 1);
});

test('交卷前看不到答案和成绩', () => {
  const ex = exam.create(ids(3), T0);
  exam.answer(ex, 'Q1', 'A', T0 + 1000);
  assert.equal(exam.score(ex, { Q1: { answer: 'A', system: '循环' } }), null);
});

test('时间到自动交卷，之后不能再答', () => {
  const ex = exam.create(ids(10), T0);
  assert.equal(exam.tick(ex, T0 + 499000), false);
  assert.equal(ex.submitted, false);
  assert.equal(exam.answer(ex, 'Q2', 'B', T0 + 499999), true);
  assert.equal(exam.tick(ex, T0 + 500000), true);
  assert.equal(ex.submitted, true); assert.equal(ex.auto, true); assert.equal(ex.submittedAt, ex.end);
  assert.equal(exam.answer(ex, 'Q3', 'C', T0 + 500001), false);
  assert.equal(ex.answers.Q3, undefined);
  assert.equal(exam.tick(ex, T0 + 600000), false); // 不会重复交卷
});

test('交卷后按系统统计正确率，未答算错', () => {
  const ex = exam.create(['a', 'b', 'c', 'd'], T0);
  const qs = { a: { answer: 'A', system: '循环' }, b: { answer: 'B', system: '循环' }, c: { answer: 'C', system: '呼吸' }, d: { answer: 'D', system: '呼吸' } };
  exam.answer(ex, 'a', 'A', T0); exam.answer(ex, 'b', 'C', T0); exam.answer(ex, 'c', 'C', T0);
  assert.equal(exam.submit(ex, T0 + 1000), true);
  assert.equal(exam.submit(ex, T0 + 2000), false);
  const s = exam.score(ex, qs);
  assert.equal(s.right, 2); assert.equal(s.total, 4); assert.equal(s.answered, 3);
  assert.deepEqual(s.bySystem, { '循环': { total: 2, right: 1 }, '呼吸': { total: 2, right: 1 } });
});
