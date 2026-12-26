# Hukao Xiaolian (护考小练)

A free, browser-based practice tool for China's National Nurse Licensure Examination (护士执业资格考试). Questions are written and reviewed by nursing teachers, and every option explains why it is right or wrong. The interface is in Chinese.

> Version 0.1.0. The bank currently holds only 10 **sample questions that have not been reviewed**; they appear only in demo mode and must not be used for study.

**Free for personal and other noncommercial use. Commercial use requires the author's prior permission.** See [Licence](#licence).

![Home](docs/screenshots/1-首页.png) ![Question](docs/screenshots/2-做题页-当场判题.png) ![Mock exam](docs/screenshots/3-模拟考试.png)

## Features (first version)

- **Practice by scope:** filter by subject, body system and nursing task; 10, 20 or 50 questions.
- **Instant marking:** correct option turns green with ✓, a wrong choice turns red with ✗ (colour plus symbol for colour-blind users); all five options have an explanation, followed by the source.
- **Case questions (A3/A4):** 2–6 linked questions in a row, with the shared case pinned at the top.
- **Mistake book:** wrong answers come back after 1, 3 and 7 days; three consecutive correct answers on the due date remove them. Early correct answers do not count; a new mistake restarts at day 1.
- **Mock exam:** 120 questions in 100 minutes per subject, countdown based on real time (survives reloads), answer sheet, "not sure" flags, no answers until submission, automatic submission when time runs out. With fewer than 120 questions the time is scaled (50 s per question) and labelled "not a complete mock". Results show overall and per-system accuracy, not a converted exam score.
- **Weak areas:** accuracy by body system on the home page, one tap to practise the weakest.
- **Report a problem:** each question has a button that opens a feedback page with the question ID filled in.
- **Offline:** after the first visit it works without a network (Service Worker). No sign-up; records stay in the device's browser (localStorage) and can be exported.

Only questions with status `已审核` (reviewed) are shown to students. Drafts and retired questions are never shown. Sample questions (`示例，未审核`) appear only in demo mode, which switches on automatically while the bank has no reviewed questions.

## Layout

```
web/      deployable static site (index.html, config.js, data/questions.json|.js, tools/convert.html, sw.js …)
tools/    题库模板.xlsx (Excel template), excel-to-json.js (converter + checker), Windows .bat wrapper
test/     unit tests (node:test) and browser tests (Playwright)
docs/     screenshots
dev/      script that regenerates the Excel template
```

## Deploy

Pure static files, no server or database. Publish the `web/` folder on GitHub Pages (or any static host). Offline mode needs HTTPS. You can also double-click `web/index.html` to try it locally (no offline caching that way).

## Adding questions

Fill in `tools/题库模板.xlsx` (one question per row; see the `填写说明` sheet), then convert it with any of:

- `web/tools/convert.html` in a desktop browser (runs locally; nothing is uploaded),
- `node tools/excel-to-json.js bank.xlsx web/data/questions.json`,
- on Windows, drag the Excel file onto the `.bat` file in `tools/`.

The converter refuses to write the bank if any row has a problem and reports the row number and question ID: duplicate or missing IDs, not exactly five options, missing or multiple answers, missing explanations, missing source, invalid type/status, malformed case groups, and for reviewed questions a missing author, reviewer (who must differ from the author) or review date. After updating the bank, bump `VERSION` in `web/sw.js` so phones fetch the new files.

## Before release

- Set `feedbackUrl` in `web/config.js` (currently a placeholder on example.com; the button only shows the question ID).
- The 10 sample questions were drafted by AI; their content and sources must be checked by a nursing teacher.

## Privacy and accessibility

No accounts, no personal data collected, no ads, no analytics, no external fonts or scripts. Usable from 360 px wide, touch targets at least 44 px, four font sizes, dark mode, screen-reader announcements for results and timer warnings.

## Tests

```
npm test               # 34 unit tests: marking, review intervals, exam timing, selection, bank checks, storage
npm run test:browser   # 16 browser tests at 360×740 (needs: npm i -D playwright && npx playwright install chromium)
```

## Known limitations

Not yet tested on a real phone or inside WeChat. WeChat on iPhone usually does not support Service Workers, so offline use may not work there. WeChat cannot download files, so use "show backup text" for backups.

## Licence

The source is public and **free for noncommercial use; commercial use requires the author's prior written permission**.

- Code: [PolyForm Noncommercial License 1.0.0](LICENSE).
- Question bank (`web/data/`): [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).
- Commercial licence: open an [issue](https://github.com/zyff9ffpr4/hukao-xiaolian/issues) titled "Commercial licence" and describe the intended use.

This is a summary; the LICENSE file governs. Third-party components: [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) — the deployed site contains no third-party code and no GPL code.
