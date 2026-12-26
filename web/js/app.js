/* 护考小练 · 页面逻辑  PolyForm-Noncommercial-1.0.0
 * 5 个页面：首页、做题页、错题本、模拟考试、设置。
 * 所有记录只存在本机浏览器（localStorage），不联网上传。
 */
(function () {
  'use strict';
  var HK = window.HK, CFG = window.HK_CONFIG || {};
  var dates = HK.dates, grading = HK.grading, review = HK.review, examLib = HK.exam,
    select = HK.select, store = HK.store, validate = HK.validate;

  var app = document.getElementById('app');
  var live = document.getElementById('live');
  var state = store.load(window.localStorage);
  var bank = { questions: [], cases: {}, title: '', updated: '', license: '', rejected: [] };
  var byId = {};
  var timer = null;
  var NOW = function () { return Date.now(); };
  var TODAY = function () { return dates.dayStr(new Date()); };

  // ---------- 小工具 ----------
  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function save() {
    if (!store.save(window.localStorage, state)) announce('记录没能保存：浏览器存储空间不足或被禁用。');
  }
  function announce(msg) {
    live.textContent = '';
    setTimeout(function () { live.textContent = msg; }, 30);
  }
  function pct(x) { return x === null || x === undefined ? '—' : Math.round(x * 100) + '%'; }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

  function reviewedCount() {
    return bank.questions.filter(function (q) { return q.status === select.REVIEWED; }).length;
  }
  function demoOn() {
    if (state.settings.demo === true) return true;
    if (state.settings.demo === false) return false;
    return reviewedCount() === 0; // 还没有已审核的题时，自动用演示模式
  }
  function pool() { return select.visible(bank.questions, demoOn()); }
  function seenMap() {
    var m = {};
    Object.keys(state.attempts).forEach(function (k) { m[k] = true; });
    return m;
  }

  // ---------- 外观设置 ----------
  function applySettings() {
    var root = document.documentElement;
    root.setAttribute('data-font', state.settings.fontSize || 'm');
    var t = state.settings.theme || 'auto';
    if (t === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', t);
  }

  // ---------- 对话框 ----------
  function dialog(opts) {
    var old = document.querySelector('.modal-back');
    if (old) old.remove();
    var back = document.createElement('div');
    back.className = 'modal-back';
    var buttons = (opts.buttons || [{ label: '知道了', primary: true }]).map(function (b, i) {
      return '<button type="button" class="btn ' + (b.primary ? 'btn-primary' : '') + (b.danger ? ' btn-danger' : '') + '" data-i="' + i + '">' + esc(b.label) + '</button>';
    }).join('');
    back.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-t">' +
      '<h2 id="modal-t">' + esc(opts.title) + '</h2><div class="modal-body">' + opts.html + '</div>' +
      '<div class="modal-actions">' + buttons + '</div></div>';
    document.body.appendChild(back);
    var lastFocus = document.activeElement;
    var btns = back.querySelectorAll('.modal-actions button');
    function close() { back.remove(); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
    Array.prototype.forEach.call(btns, function (el) {
      el.addEventListener('click', function () {
        var b = opts.buttons ? opts.buttons[Number(el.getAttribute('data-i'))] : null;
        close();
        if (b && b.onClick) b.onClick();
      });
    });
    back.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    (back.querySelector('.btn-primary') || btns[0]).focus();
  }

  // ---------- 题库加载 ----------
  function useBank(raw) {
    var c = validate.cleanBank(raw);
    bank = { questions: c.questions, cases: c.cases, rejected: c.rejected,
      title: raw.title || '题库', updated: raw.updated || '', license: raw.license || '' };
    byId = {};
    bank.questions.forEach(function (q) { byId[q.id] = q; });
  }
  function loadBank(done) {
    function viaScript() {
      var s = document.createElement('script');
      s.src = CFG.bankScript || 'data/questions.js';
      s.onload = function () {
        if (window.HK_BANK) { useBank(window.HK_BANK); done(); }
        else done('题库文件格式不对');
      };
      s.onerror = function () { done('读不到题库文件'); };
      document.head.appendChild(s);
    }
    if (location.protocol === 'file:' || !window.fetch) return viaScript();
    fetch(CFG.bankJson || 'data/questions.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { useBank(j); done(); })
      .catch(function () { viaScript(); });
  }

  // ---------- 练习 ----------
  function startSession(kind, title, qids) {
    if (!qids.length) {
      dialog({ title: '没有可做的题', html: '<p>这个范围里暂时没有题。换个范围试试。</p>' });
      return;
    }
    state.session = { kind: kind, title: title, qids: qids, idx: 0, answers: {}, results: {}, started: NOW() };
    save();
    go('#/quiz');
  }
  function continueIds() {
    var p = pool(), visibleIds = {};
    p.forEach(function (q) { visibleIds[q.id] = true; });
    var due = review.dueIds(state.wrong, TODAY()).filter(function (id) { return visibleIds[id]; });
    var ids = select.withCases(due, p).slice(0, 10);
    if (ids.length < 10) {
      var have = {};
      ids.forEach(function (id) { have[id] = true; });
      var rest = p.filter(function (q) { return !have[q.id]; });
      ids = ids.concat(select.pick(rest, {}, 10 - ids.length, { seen: seenMap() }));
    }
    return ids;
  }
  function continueStudy() {
    var s = state.session;
    if (s && s.idx < s.qids.length) return go('#/quiz');
    startSession('continue', '继续刷题', continueIds());
  }
  function recordResult(qid, correct) {
    var today = TODAY();
    store.recordAttempt(state, qid, correct, today);
    var r = review.record(state.wrong, qid, correct, today);
    state.wrong = r.book;
    return r.event;
  }
  function answerPractice(key) {
    var s = state.session, qid = s.qids[s.idx], q = byId[qid];
    if (!q || s.answers[qid]) return;
    var g = grading.grade(q, key);
    s.answers[qid] = key;
    var ev = recordResult(qid, g.correct);
    s.results[qid] = { correct: g.correct, event: ev };
    save();
    render();
    var msg = g.correct ? '回答正确。' : '回答错误，正确答案是 ' + q.answer + '。';
    if (ev === 'added') msg += '已收进错题本，明天再复习。';
    if (ev === 'removed') msg += '这道错题已连续答对 3 次，移出错题本。';
    announce(msg);
    var fb = document.getElementById('feedback');
    if (fb) fb.focus();
  }

  // ---------- 页面：公共部分 ----------
  function nav(active) {
    var items = [['#/', '首页', 'home'], ['#/wrong', '错题本', 'wrong'], ['#/exam', '模拟考试', 'exam'], ['#/settings', '设置', 'settings']];
    var dueN = review.dueIds(state.wrong, TODAY()).filter(function (id) { return byId[id] && pool().indexOf(byId[id]) >= 0; }).length;
    return '<nav class="tabbar" aria-label="主菜单">' + items.map(function (it) {
      var badge = it[2] === 'wrong' && dueN ? '<span class="badge" aria-label="今天该复习 ' + dueN + ' 题">' + dueN + '</span>' : '';
      return '<a href="' + it[0] + '"' + (active === it[2] ? ' aria-current="page" class="on"' : '') + '>' + it[1] + badge + '</a>';
    }).join('') + '</nav>';
  }
  function demoBanner() {
    return demoOn() ? '<p class="demo-banner" role="note">演示模式：现在显示的是示例题，未经审核，只用来看看效果，不能当学习依据。</p>' : '';
  }
  function page(active, title, body, opts) {
    opts = opts || {};
    app.innerHTML = '<header class="topbar"><h1 tabindex="-1" id="page-title">' + esc(title) + '</h1>' + (opts.right || '') + '</header>' +
      demoBanner() + '<main class="content">' + body + '</main>' + nav(active);
    var h = document.getElementById('page-title');
    if (h && !opts.noFocus) h.focus({ preventScroll: true });
  }
  function emptyBank() {
    if (bank.questions.length && !demoOn() && !pool().length) {
      return '<div class="card"><p>题库里还没有“已审核”的题，学生端暂时没有题可做。</p>' +
        '<button class="btn btn-primary" data-action="demo-on">打开演示模式看示例题</button></div>';
    }
    return '<div class="card"><p>题库是空的。请先把题库文件放到 data 文件夹。</p></div>';
  }

  // ---------- 首页 ----------
  function renderHome() {
    var p = pool();
    if (!p.length) return page('home', CFG.appName || '护考小练', emptyBank());
    var today = TODAY();
    var dueN = review.dueIds(state.wrong, today).filter(function (id) { return byId[id] && p.indexOf(byId[id]) >= 0; }).length;
    var done = p.filter(function (q) { return state.attempts[q.id]; }).length;
    var s = state.session, resume = s && s.idx < s.qids.length;
    var subjects = select.distinct(p, 'subject'), systems = select.distinct(p, 'system'), tasks = select.distinct(p, 'task');
    function opts(list) { return '<option value="">全部</option>' + list.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join(''); }
    var weak = select.weakness(p, state.attempts);
    var tried = weak.filter(function (w) { return w.rate !== null; });
    var weakHtml = tried.length ? '<ul class="bars">' + tried.map(function (w) {
      return '<li><span class="bar-label">' + esc(w.system) + '</span>' +
        '<span class="bar" aria-hidden="true"><span style="width:' + Math.round(w.rate * 100) + '%"></span></span>' +
        '<span class="bar-num">' + pct(w.rate) + '<small>（' + w.correct + '/' + w.attempts + '）</small></span></li>';
    }).join('') + '</ul><button class="btn" data-action="weakest">练最弱的一类：' + esc(tried[0].system) + '</button>'
      : '<p class="muted">做几道题后，这里会按疾病系统显示正确率。</p>';

    var body =
      '<button class="btn btn-hero" data-action="continue">' + (resume ? '继续刷题<small>接着做“' + esc(s.title) + '”第 ' + (s.idx + 1) + ' 题</small>' : '继续刷题<small>' + (dueN ? '先复习今天的错题' : '开始新的一组 10 题') + '</small>') + '</button>' +
      '<div class="stats"><div><b>' + dueN + '</b><span>今天该复习的错题</span></div><div><b>' + done + '<small>/' + p.length + '</small></b><span>已做题数</span></div></div>' +
      '<section class="card" aria-labelledby="range-h"><h2 id="range-h">按范围练习</h2>' +
      '<label>科目<select id="f-subject">' + opts(subjects) + '</select></label>' +
      '<label>疾病系统<select id="f-system">' + opts(systems) + '</select></label>' +
      '<label>护理任务<select id="f-task">' + opts(tasks) + '</select></label>' +
      '<fieldset class="seg"><legend>每次题数</legend>' + [10, 20, 50].map(function (n, i) {
        return '<label><input type="radio" name="f-count" value="' + n + '"' + (i === 0 ? ' checked' : '') + '><span>' + n + ' 题</span></label>';
      }).join('') + '</fieldset>' +
      '<button class="btn btn-primary" data-action="range">开始练习</button></section>' +
      '<section class="card"><h2>模拟考试</h2><p class="muted">一科 120 题、100 分钟，交卷后才看答案。</p><a class="btn" href="#/exam">去模拟考试</a></section>' +
      '<section class="card" aria-labelledby="weak-h"><h2 id="weak-h">薄弱点</h2>' + weakHtml + '</section>';
    page('home', CFG.appName || '护考小练', body);
  }

  // ---------- 做题页 ----------
  function caseBox(q, list, idx) {
    if (!q.caseId) return '';
    var same = list.filter(function (id) { return byId[id] && byId[id].caseId === q.caseId; });
    var k = same.indexOf(q.id) + 1;
    return '<section class="case" aria-label="病例"><div class="case-tag">病例（共 ' + same.length + ' 题，这是第 ' + k + ' 题）</div><p>' + esc(bank.cases[q.caseId]) + '</p></section>';
  }
  function feedbackButton(q) {
    var url = CFG.feedbackUrl || '';
    if (!url || /example\.com/.test(url)) {
      return '<button class="btn btn-small btn-ghost" data-action="report" data-id="' + esc(q.id) + '">这题有问题</button>';
    }
    var href = url.replace(/\{qid\}/g, encodeURIComponent(q.id)).replace(/\{title\}/g, encodeURIComponent(bank.title));
    return '<a class="btn btn-small btn-ghost" href="' + esc(href) + '" target="_blank" rel="noopener">这题有问题</a>';
  }
  function sampleTag(q) { return q.status === select.SAMPLE ? '<span class="tag tag-warn">示例，未审核</span>' : ''; }
  function questionMeta(q) {
    return '<div class="meta"><span class="tag">' + esc(q.type) + '</span><span class="tag">' + esc(q.system) + '</span>' + sampleTag(q) + '<span class="qid">题号 ' + esc(q.id) + '</span></div>';
  }
  function renderQuiz() {
    var s = state.session;
    if (!s) return go('#/');
    if (s.idx >= s.qids.length) return renderSummary();
    var qid = s.qids[s.idx], q = byId[qid];
    if (!q) { s.idx += 1; save(); return renderQuiz(); }
    var chosen = s.answers[qid], g = chosen ? grading.grade(q, chosen) : null;
    var optsHtml = q.options.map(function (o, i) {
      var st = g ? g.options[i] : null;
      var cls = 'opt' + (st ? ' is-' + st.state : '') + (st && st.chosen ? ' is-chosen' : '');
      var label = o.key + '，' + o.text + (st ? (st.state === 'correct' ? '，正确答案' : '') + (st.state === 'wrong' ? '，你选的，错误' : '') : '');
      return '<li><button type="button" class="' + cls + '" data-action="pick" data-key="' + o.key + '"' + (g ? ' aria-disabled="true"' : '') +
        ' aria-label="' + esc(label) + '"><span class="opt-key">' + o.key + '</span><span class="opt-text">' + esc(o.text) + '</span>' +
        '<span class="opt-sym" aria-hidden="true">' + (st ? st.symbol : '') + '</span></button>' +
        (g ? '<p class="explain' + (st.state !== 'neutral' ? ' explain-' + st.state : '') + '"><b>' + o.key + '：</b>' + esc(o.explain) + '</p>' : '') + '</li>';
    }).join('');
    var fb = '';
    if (g) {
      var ev = s.results[qid] ? s.results[qid].event : '';
      var extra = ev === 'added' ? '已收进错题本，明天再复习。' : ev === 'reset' ? '这道错题重新从第 1 天开始复习。' :
        ev === 'removed' ? '已连续答对 3 次，移出错题本。' : ev === 'advanced' ? '错题复习答对了，下次间隔会拉长。' : '';
      fb = '<div id="feedback" tabindex="-1" class="result ' + (g.correct ? 'result-ok' : 'result-bad') + '">' +
        (g.correct ? '✓ 回答正确' : '✗ 回答错误，正确答案是 ' + q.answer) + (extra ? '<small>' + extra + '</small>' : '') + '</div>' +
        '<p class="basis"><b>依据：</b>' + esc(q.basis) + '</p>';
    }
    var last = s.idx === s.qids.length - 1;
    var body = caseBox(q, s.qids, s.idx) +
      '<article class="question">' + questionMeta(q) + '<p class="stem">' + esc(q.stem) + '</p>' +
      '<ol class="opts" aria-label="5 个选项，选一个">' + optsHtml + '</ol>' + fb + '</article>' +
      '<div class="actions">' + (g ? '<button class="btn btn-primary" data-action="next">' + (last ? '看本组结果' : '下一题') + '</button>' : '') +
      feedbackButton(q) + '</div>';
    page('quiz', esc(s.title) + ' · ' + (s.idx + 1) + '/' + s.qids.length, body, {
      right: '<a class="top-link" href="#/">首页</a>'
    });
  }
  function renderSummary() {
    var s = state.session, right = 0;
    s.qids.forEach(function (id) { if (s.results[id] && s.results[id].correct) right += 1; });
    var wrongIds = s.qids.filter(function (id) { return s.results[id] && !s.results[id].correct; });
    var body = '<div class="card center"><p class="big">' + right + ' / ' + s.qids.length + '</p><p>本组答对 ' + right + ' 题' +
      (wrongIds.length ? '，答错的 ' + wrongIds.length + ' 题已在错题本里。' : '，全对！') + '</p></div>' +
      '<div class="actions"><button class="btn btn-primary" data-action="continue-new">再来一组</button><a class="btn" href="#/">回首页</a></div>';
    page('quiz', '本组完成', body);
  }

  // ---------- 错题本 ----------
  function renderWrong(tab) {
    tab = tab || 'due';
    var p = pool(), vis = {};
    p.forEach(function (q) { vis[q.id] = true; });
    var today = TODAY();
    var due = review.dueIds(state.wrong, today).filter(function (id) { return vis[id]; });
    var all = Object.keys(state.wrong).filter(function (id) { return vis[id]; })
      .sort(function (a, b) { return state.wrong[a].due < state.wrong[b].due ? -1 : 1; });
    var list = tab === 'due' ? due : all;
    var items = list.map(function (id) {
      var w = state.wrong[id], q = byId[id];
      var days = dates.diffDays(today, w.due);
      var when = days <= 0 ? '今天复习' : days === 1 ? '明天复习' : days + ' 天后复习（' + w.due + '）';
      return '<li class="wrong-item"><p>' + esc(q.stem.length > 60 ? q.stem.slice(0, 60) + '…' : q.stem) + '</p>' +
        '<p class="muted">' + esc(q.system) + ' · ' + when + ' · 连续答对 ' + w.streak + '/3 · 错过 ' + w.wrongTimes + ' 次</p></li>';
    }).join('');
    var body = '<div class="tabs" role="tablist">' +
      '<button role="tab" aria-selected="' + (tab === 'due') + '" data-action="wtab" data-tab="due">今天该复习（' + due.length + '）</button>' +
      '<button role="tab" aria-selected="' + (tab === 'all') + '" data-action="wtab" data-tab="all">全部错题（' + all.length + '）</button></div>' +
      (tab === 'due' && due.length ? '<button class="btn btn-primary" data-action="review">开始复习 ' + due.length + ' 题</button>' : '') +
      (list.length ? '<ul class="wrong-list">' + items + '</ul>' :
        '<p class="muted center">' + (tab === 'due' ? (all.length ? '今天没有要复习的错题。' : '还没有错题。做错的题会自动收进来。') : '还没有错题。') + '</p>') +
      '<p class="muted small">规则：做错的题隔 1 天、3 天、7 天再出现；到期复习时连续答对 3 次就移出。没到期提前答对不算次数；再答错就从第 1 天重新开始。</p>';
    page('wrong', '错题本', body);
  }

  // ---------- 模拟考试 ----------
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function examQuestions(subject) {
    return pool().filter(function (q) { return !subject || q.subject === subject; });
  }
  function renderExamSetup() {
    var p = pool();
    if (!p.length) return page('exam', '模拟考试', emptyBank());
    var subjects = select.distinct(p, 'subject');
    var sel = state.examSubject !== undefined ? state.examSubject : (subjects[0] || '');
    var avail = examQuestions(sel).length, plan = examLib.plan(avail);
    var planHtml = plan.complete ? '<p class="plan">120 题 · 100 分钟</p>' :
      '<p class="plan">' + plan.count + ' 题 · ' + Math.floor(plan.seconds / 60) + ' 分 ' + (plan.seconds % 60) + ' 秒</p>' +
      '<p class="warn" role="note">题量不足，非完整模拟。现有 ' + avail + ' 题，时间按 120 题 100 分钟等比例缩短。</p>';
    var hist = (state.examHistory || []).slice(-3).reverse().map(function (h) {
      return '<li>' + esc(h.date) + ' ' + esc(h.subject || '全部科目') + '：' + h.right + '/' + h.total + '（' + pct(h.rate) + '）' + (h.complete ? '' : ' · 非完整模拟') + '</li>';
    }).join('');
    var body = '<section class="card"><label>科目<select id="exam-subject">' +
      subjects.map(function (x) { return '<option' + (x === sel ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') +
      '<option value=""' + (sel === '' ? ' selected' : '') + '>全部科目（混合）</option></select></label>' + planHtml +
      '<ul class="muted small rules"><li>交卷前看不到答案和对错。</li><li>时间到会自动交卷。</li><li>可以标记“没把握”，从答题卡跳回去再看。</li><li>交卷后给出总正确率和各系统正确率，不换算成护考分数。</li></ul>' +
      '<button class="btn btn-primary" data-action="exam-start">开始考试</button></section>' +
      (hist ? '<section class="card"><h2>最近成绩</h2><ul class="hist">' + hist + '</ul></section>' : '');
    page('exam', '模拟考试', body);
  }
  function startExam() {
    var sel = document.getElementById('exam-subject');
    var subject = sel ? sel.value : '';
    var qs = examQuestions(subject);
    var ids = select.pick(qs, {}, examLib.FULL_COUNT, {});
    if (!ids.length) return dialog({ title: '没有题', html: '<p>这个科目还没有题。</p>' });
    var ex = examLib.create(ids, NOW());
    ex.subject = subject; ex.idx = 0; ex.recorded = false;
    state.exam = ex; save();
    go('#/exam');
  }
  function finishExamRecords(ex) {
    if (ex.recorded) return;
    ex.recorded = true;
    ex.qids.forEach(function (id) {
      var q = byId[id];
      if (!q || !ex.answers[id]) { if (q) recordResult(id, false); return; }
      recordResult(id, ex.answers[id] === q.answer);
    });
    var sc = examLib.score(ex, byId);
    state.examHistory = (state.examHistory || []).concat([{ date: TODAY(), subject: ex.subject, right: sc.right, total: sc.total, rate: sc.rate, complete: ex.complete }]).slice(-20);
  }
  function examTick() {
    var ex = state.exam;
    if (!ex || ex.submitted) return stopTimer();
    if (examLib.tick(ex, NOW())) {
      stopTimer(); finishExamRecords(ex); save();
      if (location.hash.indexOf('#/exam') === 0) render();
      announce('时间到，已自动交卷。');
      return;
    }
    var el = document.getElementById('clock');
    if (el) {
      var left = examLib.remainingSeconds(ex, NOW());
      el.textContent = examLib.fmt(left);
      el.className = 'clock' + (left <= 300 ? ' clock-low' : '');
      if (left === 300) announce('还剩 5 分钟。');
    }
  }
  function renderExamRun() {
    var ex = state.exam, q = byId[ex.qids[ex.idx]];
    var left = examLib.remainingSeconds(ex, NOW());
    var chosen = ex.answers[q.id], marked = !!ex.marks[q.id];
    var optsHtml = q.options.map(function (o) {
      var on = chosen === o.key;
      return '<li><button type="button" class="opt' + (on ? ' is-selected' : '') + '" data-action="exam-pick" data-key="' + o.key + '" aria-pressed="' + on + '">' +
        '<span class="opt-key">' + o.key + '</span><span class="opt-text">' + esc(o.text) + '</span><span class="opt-sym" aria-hidden="true">' + (on ? '●' : '') + '</span></button></li>';
    }).join('');
    var body = (ex.complete ? '' : '<p class="warn small" role="note">题量不足，非完整模拟</p>') +
      caseBox(q, ex.qids, ex.idx) +
      '<article class="question">' + questionMeta(q) + '<p class="stem">' + esc(q.stem) + '</p><ol class="opts">' + optsHtml + '</ol></article>' +
      '<div class="actions row"><button class="btn" data-action="exam-prev"' + (ex.idx === 0 ? ' disabled' : '') + '>上一题</button>' +
      '<button class="btn btn-mark' + (marked ? ' on' : '') + '" data-action="exam-mark" aria-pressed="' + marked + '">' + (marked ? '⚑ 已标记没把握' : '⚐ 标记没把握') + '</button>' +
      '<button class="btn btn-primary" data-action="exam-next"' + (ex.idx === ex.qids.length - 1 ? ' disabled' : '') + '>下一题</button></div>' +
      '<details class="card" id="sheet"' + (state.sheetOpen ? ' open' : '') + '><summary>答题卡（已答 ' + Object.keys(ex.answers).length + '/' + ex.qids.length + '）</summary><div class="sheet">' +
      ex.qids.map(function (id, i) {
        var a = !!ex.answers[id], m = !!ex.marks[id];
        return '<button class="cell' + (a ? ' done' : '') + (m ? ' marked' : '') + (i === ex.idx ? ' cur' : '') + '" data-action="exam-go" data-i="' + i + '" aria-label="第 ' + (i + 1) + ' 题' + (a ? '，已答' : '，未答') + (m ? '，没把握' : '') + '">' + (i + 1) + (m ? '⚑' : '') + '</button>';
      }).join('') + '</div></details>' +
      '<div class="actions"><button class="btn btn-danger" data-action="exam-submit">交卷</button></div>';
    page('exam', '模拟考试 ' + (ex.idx + 1) + '/' + ex.qids.length, body, {
      right: '<div id="clock" class="clock' + (left <= 300 ? ' clock-low' : '') + '" role="timer" aria-label="剩余时间">' + examLib.fmt(left) + '</div>',
      noFocus: true
    });
    stopTimer();
    timer = setInterval(examTick, 1000);
  }
  function renderExamResult() {
    var ex = state.exam, sc = examLib.score(ex, byId);
    var sys = Object.keys(sc.bySystem).map(function (k) {
      var b = sc.bySystem[k]; return { k: k, r: b.right / b.total, b: b };
    }).sort(function (a, b) { return a.r - b.r; });
    var rows = sys.map(function (x) {
      return '<tr><th scope="row">' + esc(x.k) + '</th><td>' + x.b.right + '/' + x.b.total + '</td><td>' + pct(x.r) + '</td></tr>';
    }).join('');
    var reviewHtml = ex.qids.map(function (id, i) {
      var q = byId[id], a = ex.answers[id], ok = a === q.answer;
      return '<details class="rv"><summary><span class="' + (ok ? 'ok' : 'bad') + '">' + (ok ? '✓' : '✗') + '</span> 第 ' + (i + 1) + ' 题' +
        (ex.marks[id] ? ' ⚑' : '') + '：你选 ' + (a || '未答') + '，答案 ' + q.answer + '</summary>' +
        (q.caseId ? '<p class="muted">病例：' + esc(bank.cases[q.caseId]) + '</p>' : '') + '<p>' + esc(q.stem) + '</p><ul class="rv-opts">' +
        q.options.map(function (o) {
          var cls = o.key === q.answer ? 'ok' : (o.key === a ? 'bad' : '');
          var sym = o.key === q.answer ? '✓ ' : (o.key === a ? '✗ ' : '');
          return '<li class="' + cls + '"><b>' + sym + o.key + '. ' + esc(o.text) + '</b><br>' + esc(o.explain) + '</li>';
        }).join('') + '</ul><p class="basis"><b>依据：</b>' + esc(q.basis) + '</p>' + feedbackButton(q) + '</details>';
    }).join('');
    var body = (ex.auto ? '<p class="warn" role="alert">时间到，已自动交卷。</p>' : '') +
      (ex.complete ? '' : '<p class="warn small">题量不足，非完整模拟。</p>') +
      '<div class="card center"><p class="big">' + pct(sc.rate) + '</p><p>答对 ' + sc.right + ' / ' + sc.total + ' 题，作答 ' + sc.answered + ' 题</p>' +
      '<p class="muted small">只看正确率，不换算成护考分数。答错和没答的题已收进错题本。</p></div>' +
      '<section class="card"><h2>各系统正确率</h2><table class="tbl"><thead><tr><th scope="col">系统</th><th scope="col">答对</th><th scope="col">正确率</th></tr></thead><tbody>' + rows + '</tbody></table></section>' +
      '<section class="card"><h2>逐题看答案</h2>' + reviewHtml + '</section>' +
      '<div class="actions"><button class="btn btn-primary" data-action="exam-close">结束，回到模拟考试</button></div>';
    page('exam', '考试结果', body);
  }
  function renderExam() {
    var ex = state.exam;
    if (!ex) return renderExamSetup();
    if (!ex.submitted && examLib.tick(ex, NOW())) { finishExamRecords(ex); save(); }
    if (ex.submitted) return renderExamResult();
    return renderExamRun();
  }
  function submitExam() {
    var ex = state.exam;
    var left = ex.qids.length - Object.keys(ex.answers).length;
    var marks = Object.keys(ex.marks).filter(function (k) { return ex.marks[k]; }).length;
    dialog({
      title: '确定交卷吗？',
      html: '<p>' + (left ? '还有 <b>' + left + '</b> 题没答。' : '所有题都答了。') + (marks ? '有 ' + marks + ' 题标记了没把握。' : '') + '交卷后不能再改。</p>',
      buttons: [{ label: '再检查一下' }, { label: '交卷', primary: true, onClick: function () {
        if (examLib.submit(state.exam, NOW())) { finishExamRecords(state.exam); save(); stopTimer(); render(); announce('已交卷。'); }
      } }]
    });
  }

  // ---------- 设置 ----------
  function radios(name, cur, list) {
    return list.map(function (x) {
      return '<label><input type="radio" name="' + name + '" value="' + x[0] + '"' + (cur === x[0] ? ' checked' : '') + '><span>' + x[1] + '</span></label>';
    }).join('');
  }
  function renderSettings() {
    var st = state.settings;
    var counts = {};
    bank.questions.forEach(function (q) { counts[q.status] = (counts[q.status] || 0) + 1; });
    var body =
      '<section class="card"><h2>显示</h2><fieldset class="seg"><legend>字号</legend>' +
      radios('font', st.fontSize, [['s', '小'], ['m', '标准'], ['l', '大'], ['xl', '特大']]) + '</fieldset>' +
      '<fieldset class="seg"><legend>深色模式</legend>' + radios('theme', st.theme, [['auto', '跟随手机'], ['light', '浅色'], ['dark', '深色']]) + '</fieldset></section>' +
      '<section class="card"><h2>演示模式</h2><label class="switch"><input type="checkbox" id="demo"' + (demoOn() ? ' checked' : '') + '><span>显示示例题（未经审核）</span></label>' +
      '<p class="muted small">题库里还没有已审核的题时，会自动打开演示模式。正式使用时请关掉。</p></section>' +
      '<section class="card"><h2>备份和恢复记录</h2><p class="muted small">记录只存在这台手机的浏览器里。换手机或清理浏览器前，先导出备份。</p>' +
      '<button class="btn" data-action="backup">导出备份文件</button>' +
      '<button class="btn" data-action="backup-text">显示备份文字（微信里用这个，复制保存）</button>' +
      '<label class="file">从备份文件恢复<input type="file" id="restore-file" accept=".json,application/json,text/plain"></label>' +
      '<label>或者粘贴备份文字<textarea id="restore-text" rows="3" placeholder="把备份文字粘贴到这里"></textarea></label>' +
      '<button class="btn" data-action="restore-text">用粘贴的文字恢复</button></section>' +
      '<section class="card"><h2>清空记录</h2><button class="btn btn-danger" data-action="clear">清空所有做题记录</button></section>' +
      '<section class="card small"><h2>关于</h2><p>' + esc(CFG.appName || '护考小练') + ' ' + esc(CFG.version || '') + '。题库：' + esc(bank.title) + (bank.updated ? '（更新于 ' + esc(bank.updated) + '）' : '') + '，' +
      '已审核 ' + (counts['已审核'] || 0) + ' 题' + (counts['示例，未审核'] ? '，示例 ' + counts['示例，未审核'] + ' 题' : '') + (bank.rejected.length ? '，格式有误未显示 ' + bank.rejected.length + ' 题' : '') + '。</p>' +
      '<p>不需要注册，不收集姓名、学号、手机号，没有广告和统计代码。</p>' +
      '<p>个人学习和非商业用途免费；商业使用须先取得作者授权。程序代码：PolyForm Noncommercial 1.0.0。题库：' + esc(bank.license || '见题库说明') + '。</p></section>';
    page('settings', '设置', body);
  }
  function download(name, text) {
    var blob = new Blob([text], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function restoreFrom(text) {
    var data;
    try { data = store.importText(text); }
    catch (e) { return dialog({ title: '恢复失败', html: '<p>' + esc(e.message || '备份内容读不懂') + '</p>' }); }
    dialog({
      title: '用备份覆盖现在的记录？', html: '<p>现在这台手机上的做题记录会被备份里的记录替换。</p>',
      buttons: [{ label: '取消' }, { label: '恢复', primary: true, onClick: function () {
        state = data; save(); applySettings(); render(); announce('记录已恢复。');
      } }]
    });
  }

  // ---------- 路由 ----------
  var wrongTab = 'due';
  function render() {
    stopTimer();
    var h = location.hash || '#/';
    if (h.indexOf('#/quiz') === 0) return renderQuiz();
    if (h.indexOf('#/wrong') === 0) return renderWrong(wrongTab);
    if (h.indexOf('#/exam') === 0) return renderExam();
    if (h.indexOf('#/settings') === 0) return renderSettings();
    return renderHome();
  }

  // ---------- 事件 ----------
  app.addEventListener('click', function (e) {
    var t = e.target.closest('[data-action]');
    if (!t || t.disabled || t.getAttribute('aria-disabled') === 'true') return;
    var a = t.getAttribute('data-action');
    var p = pool();
    switch (a) {
      case 'continue': return continueStudy();
      case 'continue-new': state.session = null; return startSession('continue', '继续刷题', continueIds());
      case 'range': {
        var f = { subject: document.getElementById('f-subject').value, system: document.getElementById('f-system').value, task: document.getElementById('f-task').value };
        var n = Number((document.querySelector('input[name=f-count]:checked') || {}).value || 10);
        var ids = select.pick(p, f, n, { seen: seenMap() });
        var label = [f.subject, f.system, f.task].filter(Boolean).join(' · ') || '全部范围';
        return startSession('range', label, ids);
      }
      case 'weakest': {
        var w = select.weakest(p, state.attempts);
        return startSession('weak', '薄弱点：' + w, select.pick(p, { system: w }, 10, { seen: seenMap() }));
      }
      case 'pick': return answerPractice(t.getAttribute('data-key'));
      case 'next': state.session.idx += 1; save(); window.scrollTo(0, 0); return render();
      case 'report': return dialog({
        title: '这题有问题', html: '<p>题号：<b class="sel">' + esc(t.getAttribute('data-id')) + '</b></p><p class="muted small">反馈页还没设置好（部署时在 config.js 里填反馈地址）。现在请把题号告诉老师。</p>'
      });
      case 'wtab': wrongTab = t.getAttribute('data-tab'); return render();
      case 'review': {
        var vis = {}; p.forEach(function (q) { vis[q.id] = true; });
        var due = review.dueIds(state.wrong, TODAY()).filter(function (id) { return vis[id]; });
        return startSession('review', '错题复习', select.withCases(due, p));
      }
      case 'demo-on': state.settings.demo = true; save(); return render();
      case 'exam-start': return startExam();
      case 'exam-pick':
        if (examLib.answer(state.exam, state.exam.qids[state.exam.idx], t.getAttribute('data-key'), NOW())) { save(); render(); announce('已选 ' + t.getAttribute('data-key')); }
        else render();
        return;
      case 'exam-mark': {
        var id = state.exam.qids[state.exam.idx];
        state.exam.marks[id] = !state.exam.marks[id]; save(); return render();
      }
      case 'exam-prev': state.exam.idx = Math.max(0, state.exam.idx - 1); save(); window.scrollTo(0, 0); return render();
      case 'exam-next': state.exam.idx = Math.min(state.exam.qids.length - 1, state.exam.idx + 1); save(); window.scrollTo(0, 0); return render();
      case 'exam-go': state.exam.idx = Number(t.getAttribute('data-i')); state.sheetOpen = false; save(); window.scrollTo(0, 0); return render();
      case 'exam-submit': return submitExam();
      case 'exam-close': state.exam = null; save(); return render();
      case 'backup': download('护考小练备份-' + TODAY() + '.json', store.exportText(state)); return announce('备份文件已生成。');
      case 'backup-text': return dialog({
        title: '备份文字', html: '<p class="small muted">全选下面的文字，复制后发给自己保存。恢复时粘贴回来。</p><textarea class="backup-box" rows="6" readonly>' + esc(store.exportText(state)) + '</textarea>'
      });
      case 'restore-text': return restoreFrom(document.getElementById('restore-text').value || '');
      case 'clear': return dialog({
        title: '清空所有记录？', html: '<p>做题记录、错题本、考试成绩都会删除，不能恢复。设置会保留。</p>',
        buttons: [{ label: '取消' }, { label: '清空', danger: true, onClick: function () {
          var keep = state.settings; state = store.blank(); state.settings = keep; state.firstVisitDone = true; save(); render(); announce('记录已清空。');
        } }]
      });
    }
  });
  app.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'font') { state.settings.fontSize = t.value; save(); applySettings(); }
    else if (t.name === 'theme') { state.settings.theme = t.value; save(); applySettings(); }
    else if (t.id === 'demo') { state.settings.demo = t.checked; save(); render(); }
    else if (t.id === 'exam-subject') { state.examSubject = t.value; renderExamSetup(); }
    else if (t.id === 'restore-file' && t.files && t.files[0]) {
      var r = new FileReader();
      r.onload = function () { restoreFrom(String(r.result)); };
      r.readAsText(t.files[0]);
    }
  });
  app.addEventListener('toggle', function (e) {
    if (e.target.id === 'sheet') state.sheetOpen = e.target.open;
  }, true);
  window.addEventListener('hashchange', render);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && state.exam && !state.exam.submitted) examTick();
  });

  // ---------- 启动 ----------
  applySettings();
  app.innerHTML = '<p class="loading">正在加载题库…</p>';
  loadBank(function (err) {
    if (err) {
      app.innerHTML = '<main class="content"><div class="card"><h1>打不开题库</h1><p>' + esc(err) + '。请检查 data 文件夹里有没有 questions.json 和 questions.js。</p></div></main>';
      return;
    }
    // 第一次打开：不弹教程、不要求登录，直接给一道题
    if (!state.firstVisitDone && pool().length && (!location.hash || location.hash === '#/')) {
      state.firstVisitDone = true;
      state.session = { kind: 'continue', title: '继续刷题', qids: continueIds(), idx: 0, answers: {}, results: {}, started: NOW() };
      save();
      location.hash = '#/quiz';
      return render();
    }
    render();
  });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
