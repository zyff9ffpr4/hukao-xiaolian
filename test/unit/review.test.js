const test = require('node:test');
const assert = require('node:assert/strict');
const review = require('../../web/js/core/review.js');
const { addDays } = require('../../web/js/core/dates.js');

const D0 = '2027-03-01';

test('做错收进错题本，隔 1 天到期', () => {
  const r = review.record({}, 'Q1', false, D0);
  assert.equal(r.event, 'added');
  assert.equal(r.book.Q1.due, '2027-03-02');
  assert.deepEqual(review.dueIds(r.book, D0), []);
  assert.deepEqual(review.dueIds(r.book, '2027-03-02'), ['Q1']);
});

test('间隔 1、3、7 天；到期连续答对 3 次移出', () => {
  let b = review.record({}, 'Q1', false, D0).book;          // 3-01 错 -> 3-02
  let r = review.record(b, 'Q1', true, '2027-03-02');        // 第 1 次对 -> 3 天后
  assert.equal(r.event, 'advanced'); assert.equal(r.book.Q1.due, '2027-03-05'); assert.equal(r.book.Q1.streak, 1);
  r = review.record(r.book, 'Q1', true, '2027-03-05');       // 第 2 次对 -> 7 天后
  assert.equal(r.book.Q1.due, '2027-03-12'); assert.equal(r.book.Q1.streak, 2);
  r = review.record(r.book, 'Q1', true, '2027-03-12');       // 第 3 次对 -> 移出
  assert.equal(r.event, 'removed'); assert.equal(r.book.Q1, undefined);
});

test('过期后再做也算到期', () => {
  let b = review.record({}, 'Q1', false, D0).book;
  const r = review.record(b, 'Q1', true, '2027-03-20');
  assert.equal(r.event, 'advanced'); assert.equal(r.book.Q1.due, addDays('2027-03-20', 3));
});

test('没到期提前答对不算次数，同一天刷 3 次不会移出', () => {
  let b = review.record({}, 'Q1', false, D0).book;
  for (let i = 0; i < 3; i++) {
    const r = review.record(b, 'Q1', true, D0);
    assert.equal(r.event, 'early'); b = r.book;
  }
  assert.equal(b.Q1.streak, 0); assert.equal(b.Q1.due, '2027-03-02');
});

test('中途再答错，回到第 1 天重新开始，连对清零', () => {
  let b = review.record({}, 'Q1', false, D0).book;
  b = review.record(b, 'Q1', true, '2027-03-02').book;
  b = review.record(b, 'Q1', true, '2027-03-05').book;
  const r = review.record(b, 'Q1', false, '2027-03-12');
  assert.equal(r.event, 'reset');
  assert.equal(r.book.Q1.streak, 0); assert.equal(r.book.Q1.stage, 0);
  assert.equal(r.book.Q1.due, '2027-03-13'); assert.equal(r.book.Q1.wrongTimes, 2);
  assert.equal(r.book.Q1.added, D0);
});

test('不在错题本里的题答对，什么都不变；原对象不被改动', () => {
  const b = review.record({}, 'Q1', false, D0).book;
  const snapshot = JSON.stringify(b);
  const r = review.record(b, 'Q2', true, D0);
  assert.equal(r.event, 'none');
  review.record(b, 'Q1', true, '2027-03-02');
  assert.equal(JSON.stringify(b), snapshot);
});

test('跨月、跨年日期正确', () => {
  assert.equal(addDays('2027-12-30', 3), '2028-01-02');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
});
