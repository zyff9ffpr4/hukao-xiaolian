#!/usr/bin/env node
/* 护考小练 · 把 Excel 题库转成 questions.json，并逐题检查。PolyForm-Noncommercial-1.0.0
 * 用法：node tools/excel-to-json.js 题库.xlsx [输出.json]
 *   不写输出路径时，默认写到 web/data/questions.json。
 *   有错误时不会写出文件，并列出第几行、哪个编号、什么问题。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const xlsx = require('../web/js/core/xlsx.js');
const validate = require('../web/js/core/validate.js');

async function convert(input, opts) {
  opts = opts || {};
  const bytes = new Uint8Array(fs.readFileSync(input));
  const book = await xlsx.read(bytes, async (raw) => new Uint8Array(zlib.inflateRawSync(raw)), '题目');
  const { header, objects } = xlsx.toObjects(book.rows);
  const missing = validate.COLUMNS.filter((c) => header.indexOf(c) < 0);
  if (missing.length) {
    return { bank: null, warnings: [], errors: [{ row: 1, id: '', msg: '表头缺少这些列：' + missing.join('、') + '。请用题库模板，不要改表头。' }] };
  }
  return validate.rowsToBank(objects, { updated: opts.updated || new Date().toISOString().slice(0, 10) });
}

/** 写 questions.json，同时写一份 questions.js（直接双击 index.html 打开时用） */
function writeBank(out, bank) {
  const json = JSON.stringify(bank, null, 2);
  fs.writeFileSync(out, json + '\n', 'utf8');
  const js = out.replace(/\.json$/i, '') + '.js';
  fs.writeFileSync(js, '/* 由 excel-to-json.js 生成，内容和 questions.json 相同 */\nwindow.HK_BANK = ' + json + ';\n', 'utf8');
}

async function main() {
  const [input, outArg] = process.argv.slice(2);
  if (!input) {
    console.log('用法：node tools/excel-to-json.js 题库.xlsx [输出.json]');
    process.exit(2);
  }
  const out = outArg || path.join(__dirname, '..', 'web', 'data', 'questions.json');
  let result;
  try { result = await convert(input); }
  catch (e) { console.error('读不了这个文件：' + e.message); process.exit(1); }
  const report = validate.formatReport(result);
  if (report) console.log(report);
  if (result.errors.length) {
    console.log('\n共 ' + result.errors.length + ' 处错误，没有生成题库文件。改好后再转换一次。');
    process.exit(1);
  }
  writeBank(out, result.bank);
  const qs = result.bank.questions;
  const count = (st) => qs.filter((q) => q.status === st).length;
  console.log('转换成功：共 ' + qs.length + ' 题（已审核 ' + count('已审核') + '，草稿 ' + count('草稿') +
    '，已停用 ' + count('已停用') + '，示例 ' + count('示例，未审核') + '）。\n已写入：' + out + '（以及同名 .js）');
}

if (require.main === module) main();
module.exports = { convert, writeBank };
