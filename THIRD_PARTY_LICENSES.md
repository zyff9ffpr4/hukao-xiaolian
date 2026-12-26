# 第三方组件及许可证 / Third-party components and licences

## 网页本身（部署到网站上的文件）/ The deployed web app

**没有任何第三方代码。** `web/` 里的 HTML、CSS、JavaScript、图标都是为本项目新写的，采用 PolyForm Noncommercial 1.0.0 许可证（见 LICENSE）。不加载任何外部字体、脚本、统计或广告服务。

The deployed `web/` folder contains **no third-party code**. Everything in it was written for this project under the PolyForm Noncommercial License 1.0.0 (see LICENSE). No external fonts, scripts, analytics or ads are loaded.

字体使用手机自带的系统字体（苹方、微软雅黑、思源黑体等），不随项目分发。
Text uses the device's own system fonts; no font files are shipped.

## 只在开发和测试时用到 / Used only for development and testing（不随网页发布 / not shipped）

| 组件 Component | 用途 Purpose | 许可证 Licence |
| --- | --- | --- |
| Node.js（自带的 `node:test`、`zlib`、`fs`） | 运行转换脚本和自动测试 / run converter and tests | MIT |
| Playwright（可选 optional） | 浏览器自动测试和截图 / browser tests and screenshots | Apache-2.0 |
| Chromium（可选 optional，由 Playwright 下载） | 浏览器自动测试 / browser tests | BSD-3-Clause 等 |
| openpyxl（可选 optional，Python） | 重新生成 Excel 模板 `dev/make_template.py` / regenerate the Excel template | MIT |

## 参考过但没有使用其代码 / Referenced for ideas only, no code used

| 项目 | 许可证 | 说明 |
| --- | --- | --- |
| shiroha-quiz | GPL-3.0 | 只参考了功能思路，没有复制或改写任何代码 |
| nursing-qbank | 见其仓库 | 只参考了功能思路 |
| open-quiz-hub | MIT | 只参考了功能思路 |
| nclex-quiz | 见其仓库 | 只参考了功能思路 |

本项目没有使用任何 GPL 代码。This project contains no GPL code.
