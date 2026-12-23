import fs from 'node:fs'
import path from 'node:path'
import {home,local,exists,read,write,run,clean,walk,fail,join,resolve,flag,mkdir,settings,privateDir,artifact} from './core.mjs'

const presets={
 universal:['ctexbook','bibtex',['ctex','fandol','geometry']],
 xduts:['xdupgthesis','bibtex',['xduts','fandol','tex-gyre','gbt7714']],
 sjtu:['sjtuthesis','bibtex',['sjtutex','fandol']]
}
const chapters=[
 ['01-introduction','绪论','研究背景与研究问题'],
 ['02-theory','理论基础与研究方法','基本假设与理论依据'],
 ['03-model','研究设计与模型构建','研究对象与实施方案'],
 ['04-analysis','结果与分析','主要结果及其不确定性'],
 ['05-discussion','拓展研究与讨论','对比分析与适用范围'],
 ['06-conclusions','总结与展望','主要结论与不足']
]
const dirs=['config','chapters','frontmatter','backmatter','figures/原始图片/TikZ','figures/论文图片','figures/论文vision','figures/matlab绘图代码',
 'references/papers/中文文献','references/papers/英文文献','data/raw','data/processed','data/templates','results','docs/manuals',
 'docs/school-templates','notes','scripts','archive','build',...chapters.map(([k])=>'code/chapter'+k.slice(0,2))]
const ignored=['.thesis-local/','build/','archive/','references/papers/','data/raw/','docs/school-templates/','*.aux','*.log','*.out','*.toc',
 '*.blg','*.bbl','*.bcf','*.lof','*.lot','*.run.xml','*.fls','*.synctex.gz','*.fdb_latexmk','*.xdv','*.slxc','slprj/','~$*','.env*','.DS_Store']
const help='请按当前学院、学位和年份核实封面、声明、字体、页边距、单双面页序与文献样式'
export function inspect(root,opts={}){
 const docs=fs.readdirSync(root).filter(n=>/\.tex$/i.test(n)&&fs.lstatSync(join(root,n)).isFile()&&/\\documentclass\b/.test(clean(read(join(root,n)))))
 const main=opts.main||(docs.length===1?docs[0]:null)
 if(!main||!docs.includes(main)||main.startsWith('-'))fail('请在主文件所在目录用 --main 选择入口。候选 '+docs.join(', '))
 const raw=read(local(root,main)), text=clean(raw)
 const cls=text.match(/\\documentclass\s*(?:\[[^\]]*\])?\s*\{([^}]+)\}/)?.[1].trim()||''
 if(!/^[\w.-]+$/.test(cls))fail('需人工确认文档类 '+cls)
 const magic=raw.match(/^%\s*!TeX\s+(?:TS-)?program\s*=\s*(\w+)/im)?.[1]?.toLowerCase()
 const engine=opts.engine||magic||'xelatex'
 if(!flag(engine))fail('请指定 --engine xelatex、lualatex 或 pdflatex')
 const backend=opts.backend||(/(?:backend|bib-backend)\s*=\s*bibtex/.test(text)?'bibtex':/\\addbibresource|biblatex|\\printbibliography/.test(text)?'biber':/\\bibliography\b/.test(text)?'bibtex':'none')
 if(!['bibtex','biber','none'].includes(backend))fail('未知的文献后端')
 return {main,engine,backend,className:cls,template:'custom',
   packages:[],rules:{source:'请填入学校文件名称、年份和页码',requiredFiles:[main],
   requiredText:[],forbiddenText:[],order:[],minChapters:0,manual:[help]}}
}

function generate(root,name){
 const [cls,backend,packages]=presets[name], assets=join(home,'assets',name)
 const links=chapters.map(([id,title,section],i)=>{
   const file='chapters/'+id
   const sample=i?'':'本示例使用文献管理命令引用排版手册\\cite{lamport1994}。请将示例文献和本句替换为实际引用。\n'
   write(join(root,file+'.tex'),'% !TeX root = ../main.tex\n\\chapter{'+title+'}\n\\label{chap:'+id+'}\n\\section{'+section+'}\n'+sample+'待填写正文。\n')
   return '\\include{'+file+'}'
 })
 write(join(root,'main.tex'),read(join(assets,'main.tex')).replace('@@CHAPTERS@@',links.join('\n')))
 const files={
 'config/thesis-info.tex':read(join(assets,'info.tex')),
 'frontmatter/abstract-zh.tex':'待填写中文摘要。',
 'frontmatter/abstract-en.tex':'Write the abstract here.',
 'frontmatter/symbols.tex':'\\begin{tabular}{ll}\\toprule 符号 & 含义 \\\\ \\midrule $t$ & 时间（s）\\\\ \\bottomrule\\end{tabular}',
 'frontmatter/abbreviations.tex':'\\begin{tabular}{lll}\\toprule 缩写 & 英文 & 中文 \\\\ \\midrule PDF & Portable Document Format & 便携式文档格式 \\\\ \\bottomrule\\end{tabular}',
 'references/thesis.bib':read(join(home,'assets/common/thesis.bib')),
 'backmatter/appendix.tex':(name==='xduts'?'\\chapter{补充材料}\n':'')+'待填写附录。',
 'backmatter/acknowledgements.tex':'待填写致谢。',
 'backmatter/biography.tex':'待填写个人简介。',
 '论文架构.md':'# 论文架构\n\n以下为可修改的示例。请在各章下记录研究问题、证据、图表和复算入口。\n\n'+chapters.map(([id,title])=>'## '+title+'\n\n[正文](chapters/'+id+'.tex)\n').join('\n')}
 for(const [n,v] of Object.entries(files))write(join(root,n),v+'\n')
 const requiredText={universal:['\\maketitle','\\tableofcontents','\\listoffigures','\\listoftables','\\bibliography{references/thesis}'],
 xduts:['\\xdusetup','graduate-type','degree-type','supervisor','abstract*','keywords*','bib-resource','frontmatter/symbols.tex','frontmatter/abbreviations.tex'],
 sjtu:['\\sjtusetup','info/zh','info/en','\\maketitle','\\tableofcontents','\\bibliography{references/thesis}']}[name]
 return {template:name,main:'main.tex',engine:'xelatex',className:cls,backend,packages,
   rules:{source:'社区示例结构，待按学院文件核定',requiredFiles:Object.keys(files).filter(n=>!n.endsWith('.md')),requiredText,
    forbiddenText:[],minChapters:1,order:['\\input{config/thesis-info}','\\begin{document}','\\end{document}'],
    paperMm:[210,297],manual:[help,'核实学位类型、匿名送审要求和 PDF 中的图表跨页情况']}}
}
export function init(root,opts,adopt=false){
 if(adopt&&exists(join(root,'thesis.json')))fail('已有 thesis.json，不覆盖现有工程设置')
 const name=opts.template||'universal', source=opts.from?resolve(opts.from):null
 if(!Object.hasOwn(presets,name)||source&&opts.template||adopt&&(source||opts.template))fail('选择一个内置模板、--from 目录或 adopt')
 if(!adopt&&exists(root))fail('目标目录已存在，请使用新目录或 adopt')
 if(source&&(root===source||!path.relative(source,root).startsWith('..'+path.sep)&&!path.isAbsolute(path.relative(source,root))))fail('请在模板目录外创建工程')
 if(!source&&!adopt&&(opts.main||opts.backend||opts.engine))fail('内置模板使用自带入口、引擎与文献后端')
 const detected=source||adopt?inspect(source||root,opts):null
 if(!adopt)mkdir(root)
 if(source){
   for(const n of walk(source,'',['.vscode','.idea','.github','build','out','archive','node_modules','slprj'])){
     if(/(^|\/)\.|~\$|\.(?:aux|log|fls|synctex\.gz|fdb_latexmk|exe|bat|cmd|ps1|sh|pem|key)$/i.test(n)||n==='thesis.json')continue
     write(local(root,n),fs.readFileSync(join(source,n)))
   }
 }
 for(const dir of dirs){
   const d=local(root,dir)
   if(exists(d))continue
   mkdir(d)
   if(dir!=='build')write(join(d,'.gitkeep'),'')
 }
 const cfg=detected||generate(root,name)
 write(local(root,'thesis.json'),cfg)
 if(!exists(join(root,'.gitignore')))write(join(root,'.gitignore'),ignored.join('\n')+'\n')
 privateDir(root)
 const vscode=local(root,'.vscode/settings.json')
 if(!exists(vscode))write(vscode,{
  'latex-workshop.latex.outDir':'%DIR%/build',
  'latex-workshop.latex.autoBuild.run':'onSave',
  'latex-workshop.latex.tools':[{name:'thesis',command:'latexmk',args:['-norc',flag(cfg.engine),'-no-shell-escape','-synctex=1','-halt-on-error','-file-line-error','-interaction=nonstopmode','-outdir=%OUTDIR%','%DOC%']}],
  'latex-workshop.latex.recipes':[{name:'Thesis ('+cfg.engine+')',tools:['thesis']}],
  'latex-workshop.view.pdf.viewer':'tab'
 })
 if(!exists(join(root,'.vscode/extensions.json')))write(local(root,'.vscode/extensions.json'),{recommendations:['james-yu.latex-workshop']})
 // Keep task paths portable. Never replace project tasks or existing scripts.
 const tasks=local(root,'.vscode/tasks.json'),kit=local(root,'scripts/thesis-tools')
 if(!exists(tasks)&&!exists(kit)&&!adopt){
   for(const n of fs.readdirSync(join(home,'scripts')).filter(n=>n.endsWith('.mjs'))){
     write(join(kit,n),fs.readFileSync(join(home,'scripts',n)))
   }
   write(tasks,{version:'2.0.0',tasks:['build','review','watch','backup','log'].map(op=>({
     label:'Thesis · '+op,type:'process',command:'node',
     args:['scripts/thesis-tools/thesis.mjs',op,'.'],problemMatcher:[],
     ...(op==='build'?{group:{kind:'build',isDefault:true}}:{})
   }))})
 }
 console.log('工程已就绪',root,cfg.main,cfg.className,cfg.engine,cfg.backend)
 if(detected)console.log('保留学校入口。请核实依赖、thesis.json 和学校规则后再编译。')
}
export function doctor(root){
 const cfg=exists(join(root,'thesis.json'))?settings(root):null
 const bins=[cfg?.engine||'xelatex','latexmk','kpsewhich',cfg?.backend||'bibtex','pandoc','git','pdfinfo']
 for(const b of new Set(bins))if(b!=='none'){
  try{run(b,[b==='pdfinfo'?'-v':'--version']);console.log('OK',b)}
  catch(e){console.log(e.message.includes('ENOENT')?'MISSING':'FAILED',b)}
 }
 if(cfg){
  const wanted=[cfg.className+'.cls',...Array.from(clean(read(local(root,cfg.main))).matchAll(/\\usepackage\s*(?:\[[^\]]*\])?\s*\{([^}]+)\}/g),m=>m[1].split(',').map(k=>k.trim()+'.sty')).flat()]
  for(const file of new Set(wanted)){
   if(!/^[\w.-]+$/.test(file)||file.startsWith('-'))continue
   let found=exists(join(root,file))
   try{found||=!!run('kpsewhich',[file],root)}catch{}
   console.log(found?'OK':'MISSING',file)
  }
 }
}
export function compile(root,cfg){
 mkdir(local(root,'build'))
 run('latexmk',['-norc',flag(cfg.engine),'-no-shell-escape','-interaction=nonstopmode','-halt-on-error','-file-line-error','-synctex=1','-outdir=build',cfg.main],root)
 const pdf=artifact(root,cfg,'pdf')
 if(!exists(pdf))fail('未找到 '+pdf)
 console.log('PDF',pdf)
}
