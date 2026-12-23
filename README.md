# Thesis Starter

面向中文学位论文的跨校 LaTeX 工程与 Codex Skill。可以从学校发放的模板开始，也可以接入已有论文。共用的工具负责目录、编译、文献、备份、审查和正文转换，封面、学位类型、版式与引用规范由学校模板决定。

| 场景 | 入口 |
| --- | --- |
| 还没拿到学校模板，先写正文 | `--template universal`，基于 ctexbook |
| 西安电子科技大学研究生 | `--template xduts`，基于 xdupgthesis，默认专业硕士 |
| 上海交通大学 | `--template sjtu`，基于 sjtuthesis，默认硕士 |
| 其他学校、其他学位或有指定版本 | `--from` 导入完整模板，或 `adopt` 接入已有工程 |

这些示例方便开始写作。提交前请核对学院当年发布的文件。[学校适配说明](references/schools.md) 包含学硕设置、学校模板接入和可复制的规则示例。

## 先生成第一份 PDF

下载并解压本项目，在包含 SKILL.md 的目录打开终端。需要 Node.js 20+，编译需要含 XeLaTeX、中文支持、BibTeX 和 latexmk 的 TeX 发行版。无需 npm install。

```sh
node scripts/thesis.mjs init ../my-thesis --template universal
node scripts/thesis.mjs doctor ../my-thesis
node scripts/thesis.mjs build ../my-thesis
node scripts/thesis.mjs review ../my-thesis
code ../my-thesis
```

打开 `../my-thesis/build/main.pdf`。在 `config/thesis-info.tex` 填写信息，在 `chapters/` 写正文。打开 `build/review.md` 查看审查结果。模板带有示例引用和待填内容，首次审查出现提醒属正常情况。

**已有学校模板**时，用下面的流程替换 init 步骤。把 school 和 thesis.tex 换成实际路径与主文件名。只有一个入口时可以省略 --main。

```sh
node scripts/thesis.mjs inspect ../school --main thesis.tex
node scripts/thesis.mjs init ../my-thesis --from ../school --main thesis.tex
```

**已有论文**可先备份再运行 `node scripts/thesis.mjs adopt ../my-thesis --main main.tex`。接入只补缺失目录和配置。学校文件保留原有布局，正文仍按原主文件编译。新建工程拒绝覆盖已有目录。仅编译可信模板。

## 环境与编辑器

- Windows 使用 PowerShell。运行 `powershell -NoProfile -File .\scripts\setup.ps1` 检查环境。根据需要追加 `-InstallExtension` 安装 LaTeX Workshop，或 `-Install` 通过 WinGet 尝试安装缺少的 Node.js、Git、Pandoc、VS Code 和扩展。检测不到 TeX 时尝试 MiKTeX 和 Perl。可附加 `-Project ..\my-thesis -Template universal -Open` 新建并打开工程。若组织限制脚本执行，可直接使用上方 Node 命令。
- macOS 和 Debian/Ubuntu 使用 `sh scripts/setup.sh`。显式追加 `--install` 才会使用 Homebrew 或 apt 安装依赖。Linux 需另装 VS Code。可用 `sh scripts/setup.sh --extension` 安装扩展。检查发行版提供的 Node 版本。安装后可能需要重开终端。
- 已有 TeX 环境可通过其包管理器补齐学校文档类、字体和宏包。doctor 的 MISSING 表示命令不可用，FAILED 表示命令存在但版本检查失败。需要核对 PDF 纸张时安装 Poppler 的 pdfinfo。Git、Pandoc 和 Zotero 分别用于对应功能。
- 新建工程提供 LaTeX Workshop 保存编译配方。VS Code 中用 **终端 → 运行任务** 选择 Thesis · build、review、watch、backup 或 log。默认构建任务用 Ctrl+Shift+B。常规保存只执行 latexmk，需持续同步和自动备份时另启 watch。接入已有工程不覆盖原任务，可以在本工具目录运行 CLI。
- 想用 Codex 时，将本目录放在 `~/.codex/skills/thesis-starter/`，确保 SKILL.md 位于该目录第一层。重新加载技能后，输入「$thesis-starter 用我校的模板建一个论文工程，检查环境并生成第一份 PDF」。不使用 Codex 也可独立运行所有命令。

## 目录约定

内置模板默认提供六章与按章对应的代码目录，题名和章数都可以改。空目录在本地创建。自定义模板不会被强行改为六章。

```text
my-thesis/
├── main.tex                     入口
├── thesis.json                  引擎、文献后端、审查规则
├── 论文架构.md                    章节导航
├── config/                      封面与学位信息
├── frontmatter/                 中英文摘要、符号与缩略语
├── chapters/                    01-introduction … 06-conclusions
├── backmatter/                  附录、致谢、个人简介
├── code/chapter01 … chapter06/  各章复算代码
├── data/{raw,processed,templates}/
├── figures/{原始图片,论文图片,论文vision,matlab绘图代码}/
├── references/{thesis.bib,papers/中文文献,papers/英文文献}/
├── docs/{manuals,school-templates}/
├── notes/  results/  archive/  scripts/
├── .vscode/                     编辑器设置
├── .thesis-local/               本机绑定、备份和转换日志
└── build/                       PDF、中间文件与审查报告
```

## Zotero 自动同步

1. 在 Zotero 中安装 [Better BibTeX](https://retorque.re/zotero-better-bibtex/exporting/auto/)，右键论文分类，导出为 Better BibTeX 或 Better BibLaTeX，匹配学校的后端。勾选 **Keep updated**，排除 file 附件路径字段。把 UTF-8 文件保存至工程外，例如 `../zotero-export.bib`。
2. 运行一次绑定。默认目标是 `references/thesis.bib`。学校模板使用其他库时，追加 `--target refs/school.bib`，同时核实主文件实际引用这个库。
3. 后续 CLI build 会先同步。要在写作期间自动刷新，运行 watch。定时任务在当前终端前台运行，按 Ctrl+C 停止。

```sh
node scripts/thesis.mjs zotero ../my-thesis --from ../zotero-export.bib
node scripts/thesis.mjs watch ../my-thesis --seconds 300
```

同步方向为 Zotero → 自动导出的 .bib → 工程中的标记区。手工条目写在标记区外。不会读取 Zotero 密码、直接改动数据库或同步 PDF。常见的空文件、非完整导出、重复键、附件路径和同步区手改都会触发保护。程序在更新前将旧库保存在 .thesis-local。恢复到新机器后需重新绑定，已有同步区必须与输入匹配，冲突时先对比两份文献库。复杂 BibTeX 语法仍应通过实际编译检查。

## Git 自动备份和找回旧稿

```sh
node scripts/thesis.mjs backup ../my-thesis --enable
node scripts/thesis.mjs build ../my-thesis
node scripts/thesis.mjs log ../my-thesis
node scripts/thesis.mjs restore ../my-thesis --rev a1b2c3d --to ../recovered
```

把 a1b2c3d 换成历史中的提交号。恢复只写入工程外的新目录，核对后再选取需要的章节。单次备份用 `backup ../my-thesis --message "开题前"`，关闭构建备份用 `backup ../my-thesis --disable`。watch 独立执行定期同步与备份，默认 300 秒，无变化不会重复提交。

历史存放于 `.thesis-local/history.git`，不更改用户仓库、暂存区或远端。按 [脚本中的扩展名列表](scripts/history.mjs) 保存常见正文、配置、代码、图表与文献库。跳过符号链接、构建目录、原始数据、文献 PDF 目录、归档、学校模板资料、多数隐藏文件和大于 20 MiB 的文件。单独保存重要原始资料并做异地备份。删除 .thesis-local 会丢失本地历史。公开项目前自行检查论文、图片、路径和隐私。

## 论文格式审查

先将学校文件版本和具体条款写入 thesis.json 的 rules。支持主文件结构、必要文件、禁用内容、章节数、摘要长度、PDF 首页大小、引用日志、重复标签、图表题注与占位内容。学校自定义文献库可设置 rules.bibliography。详见 [规则示例与覆盖范围](references/schools.md)。

```sh
node scripts/thesis.mjs review ../my-thesis
node scripts/thesis.mjs review ../my-thesis --rules config/review.json --final
```

第二条需要先创建规则文件。`build/review.md` 便于阅读，`build/review.json` 可由脚本处理。交稿检查要求有规则来源和可核对的编译结果。封面签章、字号、页边距、匿名要求等仍需对照学校规范人工核查。

## Word 与 LaTeX 互转

安装 [Pandoc](https://pandoc.org/installing.html)，建议 3.x。命令中的 --from 文档、模板目录、--reference 和恢复目录相对于终端。--target、--rules、导入目录、导出文件、导出单章和 --bib 相对于论文工程。

```sh
node scripts/thesis.mjs import ../my-thesis --from ../old.docx --to chapters/imported
node scripts/thesis.mjs export ../my-thesis --to build/body.docx --bib references/thesis.bib
node scripts/thesis.mjs export ../my-thesis --from chapters/01-introduction.tex --to build/intro.docx --reference ../style.docx
```

- 导入创建 `chapters/imported/content.tex` 与媒体文件。检查 Word 标题样式、表格宏包、公式和图片后，在主文件合适位置加入 `\input{chapters/imported/content}`。不覆盖现有正文。旧版 .doc 请先另存为 .docx。
- 导出读取正文区内的显式章节命令。可在 thesis.json 顶层按顺序设置 `"bodyFiles": ["text/a.tex", "text/b.tex"]`。路径不明确时请指定清单或导出单章。正文内的本地 PNG、JPEG、GIF、SVG 可嵌入，PDF 图和 TikZ 建议另备 Word 版本。输出名须未被占用。
- 转换侧重正文。校方封面、复杂表格、自定义公式、交叉引用和 Zotero 域代码需复核。--bib 生成排版后的引文文本，无法还原可编辑的 Zotero 引用域。遇到转换警告请查 .thesis-local/word-log.json。

## 开发验证与许可

```sh
node tests/smoke.mjs
node tests/smoke.mjs --tex
```

基础测试使用临时工程，需 Git，有 Pandoc 时附加 Word 回读。--tex 还需要三套文档类及依赖。Windows 端可用 TeX Live 安装相应宏包。模板不包含学校的 .cls、校徽或第三方软件。项目原创脚本及示例按 [MIT](LICENSE) 发布，第三方模板、字体、软件和用户资料沿用各自许可。
