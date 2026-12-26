/* 护考小练 · 判题 PolyForm-Noncommercial-1.0.0 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.HK = root.HK || {}; root.HK.grading = api; }
})(this, function () {
  var KEYS = ['A', 'B', 'C', 'D', 'E'];
  /**
   * 判一道题。返回每个选项的状态：
   *  correct  —— 正确答案（无论学生选没选）
   *  wrong    —— 学生选了、但选错
   *  neutral  —— 其他选项
   */
  function grade(question, choice) {
    if (!question || !question.answer) throw new Error('题目缺少正确答案');
    var key = String(choice || '').toUpperCase();
    if (KEYS.indexOf(key) < 0) throw new Error('选项必须是 A–E');
    var isCorrect = key === question.answer;
    var options = question.options.map(function (o) {
      var state = 'neutral';
      if (o.key === question.answer) state = 'correct';
      else if (o.key === key) state = 'wrong';
      return { key: o.key, state: state, chosen: o.key === key, symbol: state === 'correct' ? '✓' : (state === 'wrong' ? '✗' : '') };
    });
    return { correct: isCorrect, chosen: key, answer: question.answer, options: options };
  }
  return { grade: grade, KEYS: KEYS };
});
