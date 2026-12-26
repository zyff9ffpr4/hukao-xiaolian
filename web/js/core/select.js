/* 护考小练 · 选题与薄弱点统计 PolyForm-Noncommercial-1.0.0 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.HK = root.HK || {}; root.HK.select = api; }
})(this, function () {
  var REVIEWED = '已审核';
  var SAMPLE = '示例，未审核';

  /** 学生端能看到的题：只有“已审核”；演示模式再加“示例，未审核”。草稿和已停用永远不显示。 */
  function visible(questions, demo) {
    return questions.filter(function (q) {
      return q.status === REVIEWED || (demo && q.status === SAMPLE);
    });
  }
  /** 把题按病例分组：同一病例的小题是一组，按原顺序；其他题各自一组 */
  function groups(questions) {
    var out = [], byCase = {};
    questions.forEach(function (q) {
      if (q.caseId) {
        if (!byCase[q.caseId]) { byCase[q.caseId] = []; out.push(byCase[q.caseId]); }
        byCase[q.caseId].push(q);
      } else out.push([q]);
    });
    return out;
  }
  function shuffle(arr, rand) {
    rand = rand || Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function matches(q, f) {
    f = f || {};
    return (!f.subject || q.subject === f.subject) &&
      (!f.system || q.system === f.system) &&
      (!f.task || q.task === f.task);
  }
  /**
   * 按范围抽题。病例题整组抽、整组连着做，不拆开。
   * 优先没做过的题，再补做过的题。题数尽量接近 count，不超过 count（除非第一组就超过）。
   */
  function pick(questions, filter, count, opts) {
    opts = opts || {};
    var pool = questions.filter(function (q) { return matches(q, filter); });
    var gs = shuffle(groups(pool), opts.rand);
    var seen = opts.seen || {};
    var fresh = gs.filter(function (g) { return !g.some(function (q) { return seen[q.id]; }); });
    var old = gs.filter(function (g) { return g.some(function (q) { return seen[q.id]; }); });
    var ordered = fresh.concat(old), out = [];
    for (var i = 0; i < ordered.length && out.length < count; i++) {
      var g = ordered[i];
      if (out.length + g.length <= count || out.length === 0) out = out.concat(g);
    }
    return out.map(function (q) { return q.id; });
  }
  /** 把一串题号补齐成整组：病例题的同组小题都带上并排在一起 */
  function withCases(ids, questions) {
    var byId = {}, done = {}, out = [];
    questions.forEach(function (q) { byId[q.id] = q; });
    ids.forEach(function (id) {
      var q = byId[id];
      if (!q || done[id]) return;
      if (q.caseId) {
        questions.forEach(function (x) {
          if (x.caseId === q.caseId && !done[x.id]) { done[x.id] = true; out.push(x.id); }
        });
      } else { done[id] = true; out.push(id); }
    });
    return out;
  }
  /** 按疾病系统统计正确率。attempts: {qid: {n, c}} */
  function weakness(questions, attempts) {
    var by = {};
    questions.forEach(function (q) {
      var a = attempts[q.id];
      var s = by[q.system] = by[q.system] || { system: q.system, attempts: 0, correct: 0, questions: 0, done: 0 };
      s.questions += 1;
      if (a && a.n) { s.attempts += a.n; s.correct += a.c; s.done += 1; }
    });
    return Object.keys(by).map(function (k) {
      var s = by[k];
      s.rate = s.attempts ? s.correct / s.attempts : null;
      return s;
    }).sort(function (a, b) {
      if (a.rate === null && b.rate === null) return a.system < b.system ? -1 : 1;
      if (a.rate === null) return 1;
      if (b.rate === null) return -1;
      return a.rate - b.rate || b.attempts - a.attempts;
    });
  }
  /** 最弱的一类：做过的系统里正确率最低的 */
  function weakest(questions, attempts) {
    var list = weakness(questions, attempts).filter(function (s) { return s.rate !== null; });
    return list.length ? list[0].system : null;
  }
  function distinct(questions, field) {
    var seen = {}, out = [];
    questions.forEach(function (q) { if (q[field] && !seen[q[field]]) { seen[q[field]] = 1; out.push(q[field]); } });
    return out;
  }
  return { visible: visible, groups: groups, shuffle: shuffle, pick: pick, withCases: withCases,
    weakness: weakness, weakest: weakest, distinct: distinct, REVIEWED: REVIEWED, SAMPLE: SAMPLE };
});
