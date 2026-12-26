/* 护考小练 · 日期工具（按本机日历日计算） PolyForm-Noncommercial-1.0.0 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.HK = root.HK || {}; root.HK.dates = api; }
})(this, function () {
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // 把时间换成本地日期字符串 YYYY-MM-DD
  function dayStr(d) {
    d = d instanceof Date ? d : new Date(d);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function parse(s) {
    var p = String(s).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function addDays(s, n) {
    var d = parse(s);
    d.setDate(d.getDate() + n);
    return dayStr(d);
  }
  // b - a 相差几天
  function diffDays(a, b) {
    return Math.round((parse(b) - parse(a)) / 86400000);
  }
  return { dayStr: dayStr, addDays: addDays, diffDays: diffDays, parse: parse };
});
