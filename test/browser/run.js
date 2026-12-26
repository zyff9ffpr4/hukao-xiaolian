/* 护考小练 · 浏览器自动测试（真实 Chromium，手机尺寸 360×740）
 * 运行：npm i -D playwright && npx playwright install chromium && npm run test:browser
 * 也可用 CHROME_PATH 指定已有的 Chromium。加 --shots 会把截图存到 docs/screenshots/。
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const WEB = path.join(__dirname, '..', '..', 'web');
const SHOTS = path.join(__dirname, '..', '..', 'docs', 'screenshots');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(WEB, p);
      if (!f.startsWith(WEB) || !fs.existsSync(f)) { res.writeHead(404); return res.end('404'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    }).listen(0, '127.0.0.1', () => resolve(srv));
  });
}

const results = [];
async function check(name, fn) {
  try { await fn(); results.push(['ok', name]); console.log('ok   ' + name); }
  catch (e) { results.push(['FAIL', name]); console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n').join('\n     ')); }
}

(async () => {
  const shots = process.argv.includes('--shots');
  const srv = await serve();
  const base = 'http://localhost:' + srv.address().port + '/';
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: (process.env.CHROME_ARGS || '').split(' ').filter(Boolean) });
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date('2027-03-01T09:00:00') });

  await check('首次打开：不弹教程、不登录，直接给一道题（演示模式提示可见）', async () => {
    await page.goto(base);
    await page.waitForSelector('.question');
    assert.equal(new URL(page.url()).hash, '#/quiz');
    assert.match(await page.textContent('.demo-banner'), /演示模式/);
    assert.equal(await page.locator('.opts .opt').count(), 5);
    assert.match(await page.textContent('.meta'), /示例，未审核/);
  });

  // 做题直到遇到病例题，第一题故意答错
  let sawCase = false, firstWrongId = null;
  await check('当场判题：选错后红色 ✗、正确答案绿色 ✓，5 个选项都有解释，读屏有提示', async () => {
    const correct = await page.evaluate(() => {
      const id = document.querySelector('.qid').textContent.replace('题号 ', '');
      return window.HK_BANK_LOOKUP ? null : id;
    });
    firstWrongId = correct;
    const bank = JSON.parse(fs.readFileSync(path.join(WEB, 'data', 'questions.json'), 'utf8'));
    const q = bank.questions.find((x) => x.id === firstWrongId);
    const wrong = 'ABCDE'.split('').find((k) => k !== q.answer);
    await page.click(`.opt[data-key="${wrong}"]`);
    await page.waitForSelector('.result');
    assert.equal(await page.textContent(`.opt[data-key="${wrong}"] .opt-sym`), '✗');
    assert.equal(await page.textContent(`.opt[data-key="${q.answer}"] .opt-sym`), '✓');
    assert.ok(await page.$(`.opt[data-key="${wrong}"].is-wrong`));
    assert.ok(await page.$(`.opt[data-key="${q.answer}"].is-correct`));
    assert.equal(await page.locator('.explain').count(), 5);
    assert.match(await page.textContent('.result'), /回答错误，正确答案是 /);
    await page.waitForTimeout(100);
    assert.match(await page.textContent('#live'), /回答错误/);
    assert.match(await page.textContent('.basis'), /依据/);
    // 判过的题不能再改
    await page.click(`.opt[data-key="${q.answer}"]`, { force: true });
    assert.equal(await page.textContent(`.opt[data-key="${wrong}"] .opt-sym`), '✗');
  });

  await check('题目报错：按钮给出题号（反馈地址未设置时不跳转）', async () => {
    await page.click('[data-action=report]');
    assert.match(await page.textContent('.modal'), new RegExp(firstWrongId));
    await page.click('.modal .btn');
  });

  await check('关掉再打开，判题记录和进度还在', async () => {
    await page.reload();
    await page.waitForSelector('.result');
    assert.match(await page.textContent('.result'), /回答错误/);
  });

  await check('病例题连做：病例固定在上方，标明第几题', async () => {
    for (let i = 0; i < 12; i++) {
      const next = await page.$('[data-action=next]');
      if (next) { await next.click(); }
      if (await page.$('.case')) { sawCase = true; break; }
      if (!(await page.$('.opt'))) break;
      await page.click('.opt[data-key="A"]');
    }
    assert.ok(sawCase, '没遇到病例题');
    assert.match(await page.textContent('.case'), /病例（共 3 题，这是第 1 题）/);
    assert.equal(await page.$eval('.case', (e) => getComputedStyle(e).position), 'sticky');
    await page.click('.opt[data-key="A"]');
    await page.click('[data-action=next]');
    assert.match(await page.textContent('.case'), /这是第 2 题/);
    if (shots) {
      await page.click('.opt[data-key="A"]');
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: path.join(SHOTS, '2-做题页-当场判题.png') });
    }
  });

  await check('做完一组 10 题，看到本组结果', async () => {
    for (let i = 0; i < 15; i++) {
      if (await page.$('.big')) break;
      if (!(await page.$('.result'))) await page.click('.opt[data-key="A"]');
      await page.click('[data-action=next]');
    }
    assert.match(await page.textContent('main'), /本组答对 \d+ 题/);
  });

  await check('错题本：今天没有要复习的，明天到期；连续 3 次到期答对后移出', async () => {
    await page.goto(base + '#/wrong');
    await page.waitForSelector('[role=tab]');
    const allCount = Number((await page.textContent('[data-tab=all]')).match(/\d+/)[0]);
    assert.ok(allCount >= 1);
    assert.match(await page.textContent('[data-tab=due]'), /（0）/);
    async function reviewAllCorrect() {
      await page.goto(base + '#/wrong');
      await page.click('[data-action=review]');
      const bank = JSON.parse(fs.readFileSync(path.join(WEB, 'data', 'questions.json'), 'utf8'));
      for (let i = 0; i < 30; i++) {
        await page.waitForSelector('.qid, .big');
        const qid = await page.$('.qid');
        if (!qid) break;
        const id = (await qid.textContent()).replace('题号 ', '');
        const q = bank.questions.find((x) => x.id === id);
        await page.click(`.opt[data-key="${q.answer}"]`);
        await page.waitForSelector('.result');
        await page.click('[data-action=next]');
      }
    }
    for (const day of ['2027-03-02T09:00:00', '2027-03-05T09:00:00', '2027-03-12T09:00:00']) {
      await page.clock.setSystemTime(new Date(day));
      await page.goto(base + '#/');
      await page.goto(base + '#/wrong');
      await page.waitForSelector('[role=tab]');
      assert.match(await page.textContent('[data-tab=due]'), new RegExp('（' + allCount + '）'), day + ' 应有 ' + allCount + ' 题到期');
      await reviewAllCorrect();
    }
    await page.goto(base + '#/wrong');
    await page.waitForSelector('[role=tab]');
    assert.match(await page.textContent('[data-tab=all]'), /（0）/);
  });

  await check('首页：继续刷题大按钮、已做题数、薄弱点和“练最弱的一类”', async () => {
    await page.goto(base + '#/');
    await page.waitForSelector('.btn-hero');
    assert.match(await page.textContent('.btn-hero'), /继续刷题/);
    assert.ok(await page.locator('.bars li').count() >= 1);
    const weakBtn = await page.textContent('[data-action=weakest]');
    assert.match(weakBtn, /练最弱的一类/);
    if (shots) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: path.join(SHOTS, '1-首页.png') });
    }
    await page.click('[data-action=weakest]');
    await page.waitForSelector('.question');
    assert.match(await page.textContent('h1'), /薄弱点/);
  });

  await check('按范围练习：只出所选系统的题', async () => {
    await page.goto(base + '#/');
    await page.selectOption('#f-system', '循环系统');
    await page.click('[data-action=range]');
    await page.waitForSelector('.question');
    assert.match(await page.textContent('h1'), /循环系统 · 1\/3/);
  });

  await check('模拟考试：题量不足时缩短时间并标明；交卷前看不到对错；到时自动交卷', async () => {
    await page.goto(base + '#/exam');
    await page.selectOption('#exam-subject', '');
    assert.match(await page.textContent('main'), /题量不足，非完整模拟/);
    assert.match(await page.textContent('.plan'), /10 题 · 8 分 20 秒/);
    await page.click('[data-action=exam-start]');
    await page.waitForSelector('#clock');
    assert.equal((await page.textContent('#clock')).trim(), '8:20');
    await page.click('.opt[data-key="B"]');
    assert.equal(await page.locator('.is-correct, .is-wrong, .explain, .result').count(), 0);
    await page.click('[data-action=exam-mark]');
    await page.click('[data-action=exam-next]');
    await page.click('.opt[data-key="C"]');
    await page.click('#sheet summary');
    assert.match(await page.textContent('#sheet summary'), /已答 2\/10/);
    assert.equal(await page.locator('.cell.marked').count(), 1);
    if (shots) { await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: path.join(SHOTS, '3-模拟考试.png') }); }
    await page.clock.runFor(60 * 1000);
    assert.equal((await page.textContent('#clock')).trim(), '7:20');
    await page.reload(); // 刷新后计时不重置
    await page.waitForSelector('#clock');
    assert.equal((await page.textContent('#clock')).trim(), '7:20');
    await page.clock.runFor(440 * 1000 + 1500);
    await page.waitForSelector('text=时间到，已自动交卷');
    assert.match(await page.textContent('main'), /答对 \d+ \/ 10 题，作答 2 题/);
    assert.match(await page.textContent('main'), /各系统正确率/);
    assert.match(await page.textContent('main'), /不换算成护考分数/);
    await page.click('[data-action=exam-close]');
  });

  await check('设置：字号、深色模式、备份文字、清空记录', async () => {
    await page.goto(base + '#/settings');
    await page.click('.seg >> text="特大"');
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-font')), 'xl');
    await page.click('.seg >> text="深色"');
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark');
    await page.click('[data-action=backup-text]');
    const txt = await page.inputValue('.backup-box');
    assert.match(txt, /"app":"护考小练"/);
    await page.click('.modal .btn');
    await page.click('text=标准'); await page.click('text=跟随手机');
    await page.click('[data-action=clear]');
    await page.click('.modal .btn-danger');
    await page.goto(base + '#/');
    await page.waitForSelector('.stats');
    assert.match(await page.textContent('.stats'), /0\/10/);
    // 恢复
    await page.goto(base + '#/settings');
    await page.fill('#restore-text', txt);
    await page.click('[data-action=restore-text]');
    await page.click('.modal .btn-primary');
    await page.goto(base + '#/');
    await page.waitForSelector('.stats');
    assert.doesNotMatch(await page.textContent('.stats'), /\b0\/10/);
  });

  await check('关掉演示模式后，未审核的示例题一题都不显示', async () => {
    await page.goto(base + '#/settings');
    await page.uncheck('#demo');
    await page.goto(base + '#/');
    await page.waitForSelector('[data-action=demo-on]');
    assert.equal(await page.$('.demo-banner'), null);
    await page.click('[data-action=demo-on]');
    await page.waitForSelector('.btn-hero');
  });

  await check('360 像素宽：不横向滚动，可点的按钮都不小于 44 像素', async () => {
    for (const h of ['#/', '#/wrong', '#/exam', '#/settings', '#/quiz']) {
      if (h === '#/quiz') { await page.goto(base + '#/'); await page.click('[data-action=continue]'); }
      else await page.goto(base + h);
      await page.waitForTimeout(150);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(over <= 0, h + ' 横向超出 ' + over + 'px');
      const small = await page.evaluate(() => Array.from(document.querySelectorAll('button, .btn, a[href], .seg span, select, summary'))
        .filter((e) => e.offsetParent && !e.closest('.skip')).map((e) => [e.textContent.trim().slice(0, 12), Math.round(e.getBoundingClientRect().height)])
        .filter((x) => x[1] < 44));
      assert.deepEqual(small, [], h + ' 有小于 44px 的按钮');
    }
  });

  await check('离线：打开过一次后断网，刷新还能做题', async () => {
    await page.goto(base);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await ctx.setOffline(true);
    await page.goto(base + '#/');
    await page.reload();
    await page.waitForSelector('.btn-hero');
    await page.click('[data-action=continue]');
    await page.waitForSelector('.question');
    await ctx.setOffline(false);
  });

  await check('老师用的网页转换器：能指出故意填错的题，正确的表能生成题库', async () => {
    const os = require('os');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hkxl-'));
    const bad = path.join(tmp, 'bad.xlsx'), good = path.join(tmp, 'good.xlsx');
    fs.copyFileSync(path.join(__dirname, '..', 'fixtures', '故意填错.xlsx'), bad);
    fs.copyFileSync(path.join(__dirname, '..', '..', 'tools', '题库模板.xlsx'), good);
    const p2 = await ctx.newPage();
    p2.on('pageerror', (e) => errors.push(e.message));
    await p2.goto(base + 'tools/convert.html');
    await p2.setInputFiles('#f', bad);
    await p2.waitForSelector('#out pre');
    const rep = await p2.textContent('#out pre');
    assert.match(rep, /第 3 行（编号 HK-S001）：编号重复/);
    assert.match(rep, /第 7 行（编号 HK-S006）：正确答案多于一个/);
    await p2.setInputFiles('#f', good);
    await p2.waitForSelector('.result-ok');
    assert.equal(await p2.locator('a[download]').count(), 2);
    await p2.close();
  });

  await check('页面没有脚本报错', async () => { assert.deepEqual(errors, []); });

  await browser.close(); srv.close();
  const failed = results.filter((r) => r[0] !== 'ok').length;
  console.log('\n浏览器测试：' + (results.length - failed) + ' 项通过，' + failed + ' 项失败');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
