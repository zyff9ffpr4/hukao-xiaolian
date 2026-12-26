"""生成 Excel 题库模板（含 10 道示例题和填写说明）。开发用，运行：python3 dev/make_template.py 输出路径.xlsx [--bad 输出故意填错的测试表]"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from samples import SAMPLES, AUTHOR, STATUS
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation

COLUMNS = ['编号', '科目', '疾病系统', '护理任务', '题型', '病例编号', '病例', '题目',
  '选项A', '解释A', '选项B', '解释B', '选项C', '解释C', '选项D', '解释D', '选项E', '解释E',
  '正确答案', '依据', '状态', '出题人', '审核人', '审核日期']
WIDTH = {'编号': 11, '科目': 10, '疾病系统': 11, '护理任务': 11, '题型': 6, '病例编号': 9, '病例': 40, '题目': 40,
         '正确答案': 8, '依据': 36, '状态': 13, '出题人': 12, '审核人': 10, '审核日期': 12}

def rows():
    out = []
    for s in SAMPLES:
        r = {'编号': s['id'], '科目': s['subject'], '疾病系统': s['system'], '护理任务': s['task'],
             '题型': s['type'], '病例编号': s['case_id'], '病例': s['case'], '题目': s['stem'],
             '正确答案': s['answer'], '依据': s['basis'], '状态': STATUS, '出题人': AUTHOR, '审核人': '', '审核日期': ''}
        for k, (t, e) in zip('ABCDE', s['opts']):
            r['选项' + k] = t; r['解释' + k] = e
        out.append(r)
    return out

def build(path, data):
    wb = Workbook(); ws = wb.active; ws.title = '题目'
    ws.append(COLUMNS)
    head = PatternFill('solid', fgColor='DDEBF7')
    for c in ws[1]:
        c.font = Font(bold=True); c.fill = head; c.alignment = Alignment(vertical='center', wrap_text=True)
    for r in data:
        ws.append([r.get(c, '') for c in COLUMNS])
    for i, c in enumerate(COLUMNS, 1):
        ws.column_dimensions[ws.cell(1, i).column_letter].width = WIDTH.get(c, 26)
    for row in ws.iter_rows(min_row=2):
        for c in row: c.alignment = Alignment(vertical='top', wrap_text=True)
    ws.freeze_panes = 'B2'
    def col(name): return ws.cell(1, COLUMNS.index(name) + 1).column_letter
    for name, values in [('题型', 'A1,A2,A3,A4'), ('正确答案', 'A,B,C,D,E'),
                         ('状态', '草稿,已审核,已停用,示例，未审核'), ('科目', '专业实务,实践能力')]:
        dv = DataValidation(type='list', formula1='"%s"' % values, allow_blank=True,
                            showErrorMessage=True, error='请从下拉列表里选')
        ws.add_data_validation(dv); dv.add('%s2:%s2000' % (col(name), col(name)))
    ws2 = wb.create_sheet('填写说明')
    notes = [
      ('护考小练 · 题库填写说明', ''),
      ('一行一道题', '第一行是表头，不要改表头文字；从第二行起每行填一道题。'),
      ('编号', '每道题唯一，发布后不再改，例如 HK-0001。'),
      ('科目', '专业实务 或 实践能力。'),
      ('疾病系统', '用来筛选和统计薄弱点，例如 基础护理、循环系统、呼吸系统、消化系统、妇产、儿童、老年、精神心理、法规伦理。同一类请用同一个写法。'),
      ('护理任务', '例如 评估与观察、护理措施、用药护理、健康教育、安全护理、护理操作。'),
      ('题型', 'A1、A2、A3 或 A4。A3/A4 是病例题。'),
      ('病例编号 / 病例', '病例题（A3/A4）同一病例的 2～6 道小题填同一个病例编号；病例内容只需在第一道小题填写。A1、A2 题这两格留空。'),
      ('题目和 5 个选项', '5 个选项都要填，只有一个正确答案。'),
      ('解释A～E', '每个选项都要写：对的写为什么对，错的写错在哪。'),
      ('正确答案', '只填一个字母 A～E。'),
      ('依据', '教材名、版次和章节，或指南名和年份。不写依据无法转换。'),
      ('状态', '草稿、已审核、已停用。学生端只显示“已审核”。没有第二个人审核过的题请标“草稿”。“示例，未审核”只用于示例题，只在演示模式显示。'),
      ('出题人 / 审核人 / 审核日期', '可以用化名。“已审核”的题三项都要填，审核人不能和出题人相同；日期写成 2027-01-15。'),
      ('转换', '填好后保存为 .xlsx，用 tools 文件夹里的转换脚本，或打开网页里的 tools/convert.html，转换成 questions.json。转换时会逐题检查，有问题会指出第几行、哪个编号。'),
      ('版权', '只放原创题。历年真题、教材习题和培训机构的题都不要放进来。'),
    ]
    for a, b in notes: ws2.append([a, b])
    ws2['A1'].font = Font(bold=True, size=14)
    ws2.column_dimensions['A'].width = 24; ws2.column_dimensions['B'].width = 100
    for row in ws2.iter_rows(min_row=2):
        row[0].font = Font(bold=True)
        for c in row: c.alignment = Alignment(vertical='top', wrap_text=True)
    wb.save(path)

if __name__ == '__main__':
    data = rows()
    build(sys.argv[1], data)
    if len(sys.argv) > 3 and sys.argv[2] == '--bad':
        bad = [dict(r) for r in data]
        bad[1]['编号'] = 'HK-S001'          # 第 3 行：编号重复
        bad[4]['选项E'] = ''; bad[4]['解释E'] = ''  # 第 6 行：只有 4 个选项
        bad[5]['正确答案'] = 'AC'           # 第 7 行：答案多于一个
        bad[6]['正确答案'] = ''             # 第 8 行：答案缺失
        bad[7]['解释B'] = ''               # 第 9 行：解释缺失
        bad[8]['依据'] = ''                # 第 10 行：没写依据
        bad[9]['状态'] = '已审核'; bad[9]['审核人'] = ''  # 第 11 行：已审核却没有审核人
        build(sys.argv[3], bad)
