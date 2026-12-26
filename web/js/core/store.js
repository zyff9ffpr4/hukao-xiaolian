/* 护考小练 · 本机记录（只存在这台设备的浏览器里） PolyForm-Noncommercial-1.0.0 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.HK = root.HK || {}; root.HK.store = api; }
})(this, function () {
  var KEY = 'hkxl.v1';
  function blank() {
    return {
      v: 1,
      settings: { fontSize: 'm', theme: 'auto', demo: null },
      attempts: {},   // 题号 -> { n: 做了几次, c: 对了几次, last: 最近日期 }
      wrong: {},      // 错题本：题号 -> { stage, streak, due, added, wrongTimes }
      session: null,  // 正在做的一组练习
      exam: null,     // 正在进行或刚交卷的模拟考试
      examHistory: [],
      firstVisitDone: false
    };
  }
  function normalize(d) {
    var b = blank();
    if (!d || typeof d !== 'object') return b;
    Object.keys(b).forEach(function (k) { if (d[k] !== undefined) b[k] = d[k]; });
    b.settings = Object.assign(blank().settings, d.settings || {});
    return b;
  }
  function load(storage) {
    try { return normalize(JSON.parse(storage.getItem(KEY) || 'null')); }
    catch (e) { return blank(); }
  }
  function save(storage, data) {
    try { storage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { return false; }
  }
  function exportText(data) {
    return JSON.stringify({ app: '护考小练', kind: 'backup', exported: new Date().toISOString(), data: data });
  }
  /** 恢复备份：只接受本程序导出的格式 */
  function importText(text) {
    var o = JSON.parse(text);
    if (!o || o.app !== '护考小练' || o.kind !== 'backup' || !o.data) throw new Error('这不是护考小练的备份文件');
    return normalize(o.data);
  }
  function recordAttempt(data, qid, correct, today) {
    var a = data.attempts[qid] || { n: 0, c: 0 };
    a.n += 1; if (correct) a.c += 1; a.last = today;
    data.attempts[qid] = a;
  }
  return { KEY: KEY, blank: blank, load: load, save: save, exportText: exportText, importText: importText, recordAttempt: recordAttempt };
});
