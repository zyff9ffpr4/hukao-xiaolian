/* 护考小练 · 题库检查（Excel 行 → 题库 JSON） PolyForm-Noncommercial-1.0.0
 * 设计方案要求检查：编号重复、不是 5 个选项、答案缺失或多于一个、解释缺失、没写依据。
 * 另外检查：题型、状态、病例题分组、已审核题的出题人/审核人/日期。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.HK = root.HK || {}; root.HK.validate = api; }
})(this, function () {
  var KEYS = ['A', 'B', 'C', 'D', 'E'];
  var TYPES = ['A1', 'A2', 'A3', 'A4'];
  var STATUSES = ['草稿', '已审核', '已停用', '示例，未审核'];
  var COLUMNS = ['编号', '科目', '疾病系统', '护理任务', '题型', '病例编号', '病例', '题目',
    '选项A', '解释A', '选项B', '解释B', '选项C', '解释C', '选项D', '解释D', '选项E', '解释E',
    '正确答案', '依据', '状态', '出题人', '审核人', '审核日期'];

  function s(v) { return v === undefined || v === null ? '' : String(v).trim(); }
  function excelDate(v) {
    if (typeof v === 'number' || /^\d+(\.\d+)?$/.test(s(v))) {
      var n = Number(v);
      if (n > 20000 && n < 80000) {
        var d = new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 86400000);
        return d.toISOString().slice(0, 10);
      }
    }
    return s(v).replace(/[./]/g, '-');
  }
  // 把“正确答案”格里的内容拆成字母，用来发现多填
  function answerLetters(v) {
    var t = s(v).toUpperCase().replace(/[，,、；;\s和与及]/g, '');
    return t.split('');
  }

  /**
   * rows: [{ _row: Excel 行号, 编号: ..., ... }]
   * 返回 { bank, errors: [{row, id, msg}], warnings: [...] }
   */
  function rowsToBank(rows, meta) {
    var errors = [], warnings = [], questions = [], cases = {}, ids = {};
    function err(r, id, msg) { errors.push({ row: r, id: id, msg: msg }); }
    function warn(r, id, msg) { warnings.push({ row: r, id: id, msg: msg }); }

    rows.forEach(function (r) {
      var row = r._row;
      var empty = COLUMNS.every(function (c) { return s(r[c]) === ''; });
      if (empty) return;
      var id = s(r['编号']);
      if (!id) { err(row, '', '编号缺失'); id = '（第' + row + '行）'; }
      else if (ids[id]) err(row, id, '编号重复（和第 ' + ids[id] + ' 行相同）');
      else ids[id] = row;

      ['科目', '疾病系统', '护理任务', '题目'].forEach(function (c) {
        if (!s(r[c])) err(row, id, c + '缺失');
      });
      var type = s(r['题型']).toUpperCase();
      if (TYPES.indexOf(type) < 0) err(row, id, '题型应为 A1、A2、A3 或 A4（现在是“' + s(r['题型']) + '”）');
      var status = s(r['状态']).replace(/,/g, '，');
      if (STATUSES.indexOf(status) < 0) err(row, id, '状态应为 草稿、已审核、已停用 或 示例，未审核（现在是“' + s(r['状态']) + '”）');

      var options = [], filled = 0;
      KEYS.forEach(function (k) {
        var text = s(r['选项' + k]), ex = s(r['解释' + k]);
        if (text) filled += 1;
        if (text && !ex) err(row, id, '选项 ' + k + ' 的解释缺失');
        options.push({ key: k, text: text, explain: ex });
      });
      if (filled !== 5) err(row, id, '不是 5 个选项（只填了 ' + filled + ' 个）');

      var letters = answerLetters(r['正确答案']);
      var answer = '';
      if (!letters.length) err(row, id, '正确答案缺失');
      else if (letters.length > 1) err(row, id, '正确答案多于一个（填了“' + s(r['正确答案']) + '”），只能填一个字母');
      else if (KEYS.indexOf(letters[0]) < 0) err(row, id, '正确答案应为 A–E 中的一个字母（现在是“' + s(r['正确答案']) + '”）');
      else {
        answer = letters[0];
        if (!s(r['选项' + answer])) err(row, id, '正确答案是 ' + answer + '，但选项 ' + answer + ' 是空的');
      }
      if (!s(r['依据'])) err(row, id, '没写依据（教材名、版次和章节，或指南名和年份）');

      var author = s(r['出题人']), reviewer = s(r['审核人']), date = excelDate(r['审核日期']);
      if (status === '已审核') {
        if (!author) err(row, id, '已审核的题要写出题人（可用化名）');
        if (!reviewer) err(row, id, '已审核的题要写审核人；没有第二个人审核请把状态改成“草稿”');
        else if (reviewer === author) err(row, id, '审核人和出题人是同一个人；要由第二个人审核');
        if (!date) err(row, id, '已审核的题要写审核日期');
        else if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(date)) err(row, id, '审核日期格式应为 2027-01-15');
      }

      var caseId = s(r['病例编号']), caseText = s(r['病例']);
      if (type === 'A3' || type === 'A4') {
        if (!caseId) err(row, id, type + ' 题要填病例编号（同一病例的小题填同一个编号）');
      } else if (caseId) warn(row, id, type + ' 题一般没有共用病例，已忽略病例编号');
      if (caseId && (type === 'A3' || type === 'A4')) {
        var c = cases[caseId];
        if (!c) c = cases[caseId] = { text: '', rows: [], ids: [], type: type };
        if (caseText) {
          if (c.text && c.text !== caseText) err(row, id, '病例编号 ' + caseId + ' 下的病例内容和前面的小题不一致（只需在第一题填写）');
          else if (!c.text) c.text = caseText;
        }
        c.rows.push(row); c.ids.push(id);
      }

      questions.push({
        id: id, subject: s(r['科目']), system: s(r['疾病系统']), task: s(r['护理任务']),
        type: type, caseId: (type === 'A3' || type === 'A4') ? (caseId || null) : null,
        stem: s(r['题目']), options: options, answer: answer, basis: s(r['依据']),
        status: status, author: author, reviewer: reviewer, reviewDate: date
      });
    });

    var caseTexts = {};
    Object.keys(cases).forEach(function (cid) {
      var c = cases[cid];
      if (!c.text) err(c.rows[0], c.ids[0], '病例编号 ' + cid + ' 没有填写病例内容');
      if (c.ids.length < 2 || c.ids.length > 6) err(c.rows[0], c.ids[0], '病例编号 ' + cid + ' 下有 ' + c.ids.length + ' 道小题；病例题应为 2～6 道');
      caseTexts[cid] = c.text;
    });
    if (!questions.length) errors.push({ row: 0, id: '', msg: '表里没有题目' });

    var bank = {
      schema: 1,
      title: (meta && meta.title) || '护考小练题库',
      license: (meta && meta.license) || 'CC BY-NC 4.0',
      updated: (meta && meta.updated) || '',
      cases: caseTexts,
      questions: questions
    };
    return { bank: bank, errors: errors, warnings: warnings };
  }

  /** 网页加载题库时的快速检查：坏题不显示，不让整个程序崩溃 */
  function cleanBank(bank) {
    var ok = [], bad = [];
    var qs = (bank && bank.questions) || [];
    qs.forEach(function (q) {
      var good = q && q.id && q.stem && q.options && q.options.length === 5 &&
        KEYS.indexOf(q.answer) >= 0 && q.options.every(function (o, i) { return o.key === KEYS[i] && o.text && o.explain; }) && q.basis;
      if (good && q.caseId && !(bank.cases && bank.cases[q.caseId])) good = false;
      (good ? ok : bad).push(q);
    });
    return { questions: ok, rejected: bad, cases: (bank && bank.cases) || {} };
  }

  function formatReport(result) {
    var lines = [];
    result.errors.forEach(function (e) {
      lines.push('错误  ' + (e.row ? '第 ' + e.row + ' 行' : '') + (e.id ? '（编号 ' + e.id + '）' : '') + '：' + e.msg);
    });
    result.warnings.forEach(function (e) {
      lines.push('提醒  ' + (e.row ? '第 ' + e.row + ' 行' : '') + (e.id ? '（编号 ' + e.id + '）' : '') + '：' + e.msg);
    });
    return lines.join('\n');
  }

  return { rowsToBank: rowsToBank, cleanBank: cleanBank, formatReport: formatReport,
    COLUMNS: COLUMNS, STATUSES: STATUSES, TYPES: TYPES };
});
