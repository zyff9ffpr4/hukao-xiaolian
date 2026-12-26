/* 护考小练 · 极简 .xlsx 读取器（只读文字和数字） PolyForm-Noncommercial-1.0.0
 * .xlsx 是 zip 压缩包里的几份 XML。这里自己解 zip，解压函数由外部提供：
 *   Node：zlib.inflateRawSync；浏览器：DecompressionStream('deflate-raw')。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.HK = root.HK || {}; root.HK.xlsx = api; }
})(this, function () {
  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)) + b[o + 3] * 16777216; }
  function utf8(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(bytes);
    return Buffer.from(bytes).toString('utf8');
  }
  /** 列出 zip 里的文件：{name: {method, offset, size}} */
  function listZip(b) {
    var eocd = -1;
    for (var i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
      if (u32(b, i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('不是有效的 .xlsx 文件（找不到压缩包目录）。请确认保存为 Excel 工作簿 .xlsx');
    var count = u16(b, eocd + 10), p = u32(b, eocd + 16), files = {};
    for (var n = 0; n < count; n++) {
      if (u32(b, p) !== 0x02014b50) throw new Error('压缩包目录损坏');
      var method = u16(b, p + 10), csize = u32(b, p + 20), nlen = u16(b, p + 28),
        elen = u16(b, p + 30), clen = u16(b, p + 32), local = u32(b, p + 42);
      var name = utf8(b.subarray(p + 46, p + 46 + nlen));
      var lnlen = u16(b, local + 26), lelen = u16(b, local + 28);
      files[name] = { method: method, start: local + 30 + lnlen + lelen, size: csize };
      p += 46 + nlen + elen + clen;
    }
    return files;
  }
  function decode(x) {
    return x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&#x([0-9a-fA-F]+);/g, function (_, h) { return String.fromCodePoint(parseInt(h, 16)); })
      .replace(/&#(\d+);/g, function (_, d) { return String.fromCodePoint(Number(d)); })
      .replace(/&amp;/g, '&');
  }
  function texts(xml) {
    var out = '', re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g, m;
    while ((m = re.exec(xml))) out += m[1] ? decode(m[1]) : '';
    return out;
  }
  function colIndex(ref) {
    var letters = ref.replace(/\d+/g, ''), n = 0;
    for (var i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
    return n - 1;
  }
  function attr(tag, name) {
    var m = new RegExp('\\s' + name + '="([^"]*)"').exec(tag);
    return m ? decode(m[1]) : null;
  }

  /**
   * 读取 .xlsx，返回 { sheetName, rows: [[单元格...]...]（含行号 _row） }
   * inflate(bytes) 必须返回 Promise<Uint8Array>
   */
  async function read(bytes, inflate, preferSheet) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var files = listZip(b);
    async function file(name) {
      var f = files[name];
      if (!f) return null;
      var raw = b.subarray(f.start, f.start + f.size);
      if (f.method === 0) return utf8(raw);
      if (f.method === 8) return utf8(await inflate(raw));
      throw new Error('不支持的压缩方式');
    }
    var wb = await file('xl/workbook.xml');
    if (!wb) throw new Error('不是有效的 .xlsx 文件（缺少 workbook.xml）');
    var rels = (await file('xl/_rels/workbook.xml.rels')) || '';
    var sheets = [], m, re = /<sheet\b[^>]*>/g;
    while ((m = re.exec(wb))) sheets.push({ name: attr(m[0], 'name'), rid: attr(m[0], 'r:id') });
    if (!sheets.length) throw new Error('工作簿里没有工作表');
    var sheet = sheets[0];
    sheets.forEach(function (s) { if (preferSheet && s.name === preferSheet) sheet = s; });
    var target = null, rr = /<Relationship\b[^>]*>/g;
    while ((m = rr.exec(rels))) if (attr(m[0], 'Id') === sheet.rid) target = attr(m[0], 'Target');
    if (!target) target = 'worksheets/sheet1.xml';
    target = target.replace(/^\/?xl\//, '').replace(/^\//, '');
    var xml = await file('xl/' + target);
    if (!xml) throw new Error('找不到工作表 ' + sheet.name);

    var shared = [], ssx = await file('xl/sharedStrings.xml');
    if (ssx) {
      var sre = /<si>([\s\S]*?)<\/si>|<si\/>/g;
      while ((m = sre.exec(ssx))) shared.push(m[1] ? texts(m[1]) : '');
    }
    var rows = [], rowRe = /<row\b([^>]*)>([\s\S]*?)<\/row>/g;
    while ((m = rowRe.exec(xml))) {
      var rnum = Number(attr(m[0], 'r'));
      var cells = [], cre = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, c;
      while ((c = cre.exec(m[2]))) {
        var tag = '<c ' + c[1] + '>', inner = c[2] || '';
        var ref = attr(tag, 'r'), t = attr(tag, 't');
        var vm = /<v>([\s\S]*?)<\/v>/.exec(inner), v = vm ? decode(vm[1]) : '';
        var val;
        if (t === 's') val = shared[Number(v)] || '';
        else if (t === 'inlineStr') val = texts(inner);
        else if (t === 'str' || t === 'e') val = v;
        else if (t === 'b') val = v === '1' ? 'TRUE' : 'FALSE';
        else val = v === '' ? '' : Number(v);
        cells[ref ? colIndex(ref) : cells.length] = val;
      }
      for (var k = 0; k < cells.length; k++) if (cells[k] === undefined) cells[k] = '';
      cells._row = rnum;
      rows.push(cells);
    }
    return { sheetName: sheet.name, sheets: sheets.map(function (s) { return s.name; }), rows: rows };
  }

  /** 用第一行（表头）把各行变成对象；表头前后空格忽略 */
  function toObjects(rows) {
    var headerRow = null, i = 0;
    for (; i < rows.length; i++) {
      if (rows[i].some(function (v) { return String(v).trim() !== ''; })) { headerRow = rows[i]; break; }
    }
    if (!headerRow) return { header: [], objects: [] };
    var header = headerRow.map(function (h) { return String(h).replace(/\s+/g, ''); });
    var objects = rows.slice(i + 1).map(function (r) {
      var o = { _row: r._row };
      header.forEach(function (h, j) { if (h) o[h] = r[j] === undefined ? '' : r[j]; });
      return o;
    });
    return { header: header, objects: objects };
  }

  return { read: read, toObjects: toObjects, listZip: listZip };
});
