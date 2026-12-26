/* 护考小练 · 模拟考试 PolyForm-Noncommercial-1.0.0
 * 完整模拟：一科 120 题、100 分钟（6000 秒）。
 * 题量不足 120 时，按题量等比例缩短：每题 50 秒，并标明“题量不足，非完整模拟”。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.HK = root.HK || {}; root.HK.exam = api; }
})(this, function () {
  var FULL_COUNT = 120;
  var FULL_SECONDS = 100 * 60;

  function plan(available) {
    var count = Math.min(available, FULL_COUNT);
    var seconds = Math.round(FULL_SECONDS * count / FULL_COUNT);
    return { count: count, seconds: seconds, complete: count === FULL_COUNT };
  }
  function create(qids, now) {
    var p = plan(qids.length);
    var ids = qids.slice(0, p.count);
    return {
      qids: ids, start: now, end: now + p.seconds * 1000, seconds: p.seconds,
      complete: p.complete, answers: {}, marks: {}, submitted: false, submittedAt: null, auto: false
    };
  }
  function remainingSeconds(exam, now) {
    return Math.max(0, Math.ceil((exam.end - now) / 1000));
  }
  function isExpired(exam, now) { return now >= exam.end; }
  /** 作答；交卷后或到时后不再接受 */
  function answer(exam, qid, key, now) {
    if (exam.submitted || isExpired(exam, now)) return false;
    exam.answers[qid] = key;
    return true;
  }
  /** 到时间就自动交卷；返回是否刚刚自动交卷 */
  function tick(exam, now) {
    if (!exam.submitted && isExpired(exam, now)) {
      exam.submitted = true; exam.submittedAt = exam.end; exam.auto = true;
      return true;
    }
    return false;
  }
  function submit(exam, now) {
    if (exam.submitted) return false;
    exam.submitted = true; exam.submittedAt = Math.min(now, exam.end); exam.auto = false;
    return true;
  }
  /** 交卷前不给答案：未交卷时返回 null */
  function score(exam, questionsById) {
    if (!exam.submitted) return null;
    var total = exam.qids.length, right = 0, bySystem = {};
    exam.qids.forEach(function (id) {
      var q = questionsById[id];
      var ok = !!q && exam.answers[id] === q.answer;
      if (ok) right += 1;
      var sys = q ? q.system : '未知';
      bySystem[sys] = bySystem[sys] || { total: 0, right: 0 };
      bySystem[sys].total += 1;
      if (ok) bySystem[sys].right += 1;
    });
    return { total: total, right: right, rate: total ? right / total : 0, answered: Object.keys(exam.answers).length, bySystem: bySystem };
  }
  function fmt(seconds) {
    var m = Math.floor(seconds / 60), s = seconds % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  return { plan: plan, create: create, remainingSeconds: remainingSeconds, isExpired: isExpired,
    answer: answer, tick: tick, submit: submit, score: score, fmt: fmt,
    FULL_COUNT: FULL_COUNT, FULL_SECONDS: FULL_SECONDS };
});
