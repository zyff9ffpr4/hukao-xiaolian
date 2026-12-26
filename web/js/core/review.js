/* 护考小练 · 错题本间隔复习 PolyForm-Noncommercial-1.0.0
 * 规则（设计方案）：做错自动收进错题本，隔 1 天、3 天、7 天再出现；连续答对 3 次移出。
 * 具体做法：
 *  - 任何时候答错：进入（或回到）第 1 档，明天到期，连续答对次数清零。
 *  - 到期（或过期）当天答对：连续答对 +1；满 3 次移出；否则进下一档（3 天、7 天后到期）。
 *  - 没到期就提前答对：只记一次“提前答对”，不推进档位，避免同一天连刷三次就移出。
 */
(function (root, factory) {
  var dates = (typeof module === 'object' && module.exports) ? require('./dates.js') : root.HK.dates;
  var api = factory(dates);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.HK = root.HK || {}; root.HK.review = api; }
})(this, function (dates) {
  var INTERVALS = [1, 3, 7];
  var STREAK_TO_REMOVE = 3;

  function clone(book) {
    var out = {};
    Object.keys(book || {}).forEach(function (k) { out[k] = Object.assign({}, book[k]); });
    return out;
  }
  /** 记一次作答，返回新的错题本和发生了什么 */
  function record(book, qid, correct, today) {
    var next = clone(book);
    var item = next[qid];
    if (!correct) {
      next[qid] = {
        stage: 0,
        streak: 0,
        due: dates.addDays(today, INTERVALS[0]),
        added: item ? item.added : today,
        wrongTimes: (item ? item.wrongTimes : 0) + 1
      };
      return { book: next, event: item ? 'reset' : 'added' };
    }
    if (!item) return { book: next, event: 'none' };
    if (dates.diffDays(item.due, today) < 0) {
      item.earlyCorrect = (item.earlyCorrect || 0) + 1;
      return { book: next, event: 'early' };
    }
    item.streak += 1;
    if (item.streak >= STREAK_TO_REMOVE) {
      delete next[qid];
      return { book: next, event: 'removed' };
    }
    item.stage = Math.min(item.stage + 1, INTERVALS.length - 1);
    item.due = dates.addDays(today, INTERVALS[item.stage]);
    return { book: next, event: 'advanced' };
  }
  function dueIds(book, today) {
    return Object.keys(book || {}).filter(function (k) {
      return dates.diffDays(book[k].due, today) >= 0;
    }).sort(function (a, b) { return book[a].due < book[b].due ? -1 : (book[a].due > book[b].due ? 1 : 0); });
  }
  return { record: record, dueIds: dueIds, INTERVALS: INTERVALS, STREAK_TO_REMOVE: STREAK_TO_REMOVE };
});
