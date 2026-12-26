const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { convert } = require('../../tools/excel-to-json.js');
const validate = require('../../web/js/core/validate.js');

const root = path.join(__dirname, '..', '..');

test('Excel 模板能转换，和网站里的示例题库一致', async () => {
  const r = await convert(path.join(root, 'tools', '题库模板.xlsx'), { updated: 'x' });
  assert.deepEqual(r.errors, []);
  const shipped = require('../../web/data/questions.json');
  assert.deepEqual(r.bank.questions, shipped.questions);
  assert.deepEqual(r.bank.cases, shipped.cases);
});

test('故意填错的表：逐条指出第几行、哪个编号', async () => {
  const r = await convert(path.join(root, 'test', 'fixtures', '故意填错.xlsx'));
  const lines = r.errors.map((e) => e.row + ' ' + e.id + ' ' + e.msg);
  const expect = [
    [3, 'HK-S001', '编号重复'],
    [6, 'HK-S005', '不是 5 个选项'],
    [7, 'HK-S006', '正确答案多于一个'],
    [8, 'HK-S007', '正确答案缺失'],
    [9, 'HK-S008', '选项 B 的解释缺失'],
    [10, 'HK-S009', '没写依据'],
    [11, 'HK-S010', '要写审核人']
  ];
  for (const [row, id, msg] of expect) {
    assert.ok(r.errors.some((e) => e.row === row && e.id === id && e.msg.includes(msg)), '没查出：' + row + ' ' + msg + '\n' + lines.join('\n'));
  }
});

function row(over) {
  const r = { _row: 2, 编号: 'X1', 科目: '专业实务', 疾病系统: '呼吸系统', 护理任务: '护理措施', 题型: 'A1', 病例编号: '', 病例: '', 题目: '题',
    正确答案: 'A', 依据: '书', 状态: '已审核', 出题人: '甲', 审核人: '乙', 审核日期: '2027-01-15' };
  for (const k of 'ABCDE') { r['选项' + k] = k + '项'; r['解释' + k] = k + '解释'; }
  return Object.assign(r, over);
}

test('其他检查：题型、状态、审核人与出题人相同、日期格式', () => {
  const r = validate.rowsToBank([
    row({ 题型: 'B1' }),
    row({ _row: 3, 编号: 'X2', 状态: '审核过' }),
    row({ _row: 4, 编号: 'X3', 审核人: '甲' }),
    row({ _row: 5, 编号: 'X4', 审核日期: '明年' }),
    row({ _row: 6, 编号: 'X5', 正确答案: 'F' }),
    row({ _row: 7, 编号: 'X6', 正确答案: 'A、B' })
  ]);
  const has = (rowN, s) => r.errors.some((e) => e.row === rowN && e.msg.includes(s));
  assert.ok(has(2, '题型')); assert.ok(has(3, '状态')); assert.ok(has(4, '同一个人'));
  assert.ok(has(5, '日期格式')); assert.ok(has(6, 'A–E')); assert.ok(has(7, '多于一个'));
});

test('病例题：要有病例编号和病例内容，每组 2～6 题', () => {
  const r = validate.rowsToBank([
    row({ 题型: 'A3', 病例编号: 'C1', 病例: '病例一' }),
    row({ _row: 3, 编号: 'X2', 题型: 'A3', 病例编号: '' }),
    row({ _row: 4, 编号: 'X3', 题型: 'A4', 病例编号: 'C2' }),
    row({ _row: 5, 编号: 'X4', 题型: 'A4', 病例编号: 'C2' })
  ]);
  const msgs = r.errors.map((e) => e.row + e.msg).join('\n');
  assert.match(msgs, /C1 下有 1 道小题/);
  assert.match(msgs, /3A3 题要填病例编号/);
  assert.match(msgs, /C2 没有填写病例内容/);
});

test('草稿可以没有审核人；全部正确时没有错误', () => {
  const r = validate.rowsToBank([row({ 状态: '草稿', 审核人: '', 审核日期: '' }), row({ _row: 3, 编号: 'X2' })]);
  assert.deepEqual(r.errors, []);
  assert.equal(r.bank.questions.length, 2);
});

test('网页加载时，格式坏掉的题会被挡掉而不是让程序崩溃', () => {
  const good = require('../../web/data/questions.json');
  const broken = JSON.parse(JSON.stringify(good));
  broken.questions[0].options.pop();
  broken.questions[1].answer = 'Z';
  const c = validate.cleanBank(broken);
  assert.equal(c.questions.length, 8);
  assert.equal(c.rejected.length, 2);
});
