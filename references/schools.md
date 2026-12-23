# 适配自己的学校

先解压学校完整模板，在目录中找到出现 `\documentclass` 的入口和学校编译说明。按年份、学位层次、培养类型分别核对。使用可信的模板，阅读类文件和编译脚本后再编译。仅更换文档类可能会导致封面、摘要环境、页码或参考文献失效。

## 接入方式

```sh
node scripts/thesis.mjs inspect ../school --main thesis.tex
node scripts/thesis.mjs init ../paper --from ../school --main thesis.tex --engine xelatex --backend biber
node scripts/thesis.mjs doctor ../paper
node scripts/thesis.mjs build ../paper
```

- 用实际入口、引擎和后端替换示例值。仅自动扫描所选目录顶层的 .tex 文件及其中的字面命令。引擎支持 xelatex、lualatex 和 pdflatex，文献后端可为 bibtex、biber 或 none。编译时 latexmk 根据真实源文件和辅助文件选择文献工具。改配置时需同步更新 TeX 声明及已有 VS Code 配方。
- 已有项目可直接 `adopt ../paper --main thesis.tex`。创建缺失的目录和配置，保留已有入口、类文件、章节、.gitignore 与 VS Code 设置。已有 thesis.json 时拒绝覆盖。采用学校原有目录时，仍由学校入口决定编译内容，新增目录可逐步使用。
- `--from` 保留模板非隐藏源文件与资源，跳过常见构建目录、部分脚本、隐藏文件及符号链接。检查学校模板是否依赖这些文件。主入口含多个层级时，从其所在目录运行。依赖自定义 latexmkrc、Makefile、shell-escape、特殊字体或生成步骤的模板请按校方说明单独适配。
- 通用版用于起草。西电示例默认专业硕士，需要改学硕时在 config/thesis-info.tex 核实 `degree-type=学术`、学位与一级学科字段，检查校外导师等不适用项。上海交大示例默认 master，使用便于移植的字体设置与 plain 文献样式。两者都须按本校示例核对。需要不同版本或其他学校时，优先使用学校发布的完整工程。

## 为学校建立审查规则

下列 JSON 演示写法，假设一份通用中文工程有入稿长度要求，数值仅做示范。将其保存为论文工程内的 config/review.json，按学校原文逐条修订，填写真实版本、页码和适用对象。也可以直接修改 thesis.json 的 rules 对象。指定 --rules 会替换整组规则。

```json
{
  "source": "请填院校、文件名、年份及条款或页码",
  "className": "ctexbook",
  "documentOptions": ["a4paper", "UTF8"],
  "requiredFiles": ["config/thesis-info.tex", "frontmatter/abstract-zh.tex", "frontmatter/abstract-en.tex", "references/thesis.bib"],
  "requiredText": ["\\tableofcontents", "\\listoffigures", "\\listoftables"],
  "forbiddenText": ["\\usepackage{draftwatermark}"],
  "order": ["\\frontmatter", "\\tableofcontents", "\\mainmatter", "\\appendix"],
  "minChapters": 5,
  "paperMm": [210, 297],
  "lengths": [
    {"file":"frontmatter/abstract-zh.tex","min":300,"max":800},
    {"file":"frontmatter/abstract-en.tex","unit":"words","min":150,"max":500}
  ],
  "manual": ["逐页检查页眉、装订线和单双面", "核对声明签字、匿名要求、字体与公式编号"]
}
```

```sh
node scripts/thesis.mjs review ../paper --rules config/review.json --final
```

审查追踪显式的 `\input{...}` 与 `\include{...}`，由学校类隐式读取的文件要写入 requiredFiles。requiredText / forbiddenText 匹配去除行注释后的字面片段，order 只看主入口，minChapters 统计非星号章命令，可能包括附录。中文字数估算汉字，英文按空白分词。paperMm 使用 pdfinfo 检查 PDF 首页，容差 1 mm。日志还会检查引用、标签、缺字和排版溢出，图表题注只检查常见写法。自定义宏、扫描页、浮动体实际页序和字体字号等须对照成品人工复核。

审查报告在 build/review.md 与 build/review.json。ERROR 使进程返回 1，WARN 提醒核对，MANUAL 保留人工复核清单。--final 将示例占位、规范来源未填写、PDF 或日志缺失、PDF 过期和无法核查纸张等升级为错误。零错误只表示已配置检查通过。
