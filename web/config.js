/* 护考小练 · 部署设置（发布前改这里）
 *
 * feedbackUrl：“这题有问题”按钮打开的反馈页。{qid} 会换成题号，{title} 换成题库名称。
 *   现在是占位地址（example.com），按钮会只显示题号，不会跳转。
 *   例 1（GitHub Issues）：'https://github.com/你的用户名/仓库名/issues/new?title=题目报错%20{qid}&body=题号：{qid}%0A问题：'
 *   例 2（问卷星/腾讯问卷等）：把问卷链接放这里，并在问卷里加一个“题号”题，链接末尾带上 {qid}（各平台预填参数写法不同）
 */
window.HK_CONFIG = {
  appName: '护考小练',
  feedbackUrl: 'https://example.com/hukao-feedback?qid={qid}',
  bankJson: 'data/questions.json',
  bankScript: 'data/questions.js',
  version: '0.1.0'
};
