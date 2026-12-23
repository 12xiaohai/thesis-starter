import {clean,local,artifact,exists,read,write,run,json} from './core.mjs'
import fs from 'node:fs'
import {bibKeys} from './library.mjs'

// Follow literal includes only. A class may also load files via metadata.
export function sources(root,cfg,missing=()=>{}){
 const files=new Map()
 function visit(n){
   if(!n.endsWith('.tex'))n+='.tex'
   if(files.has(n))return
   const file=local(root,n)
   if(!exists(file)){missing(n);return}
   const src=clean(read(file))
   files.set(n,src)
   for(const m of src.matchAll(/\\(?:input|include)\s*\{([^{}\\#$]+)\}/g))visit(m[1])
 }
 visit(cfg.main)
 for(const n of cfg.rules.requiredFiles||[])if(n.endsWith('.tex')&&exists(local(root,n)))visit(n)
 return files
}
export function review(root,cfg,opts){
 const rules=opts.rules?json(local(root,opts.rules)):cfg.rules
 const issues=[]
 const add=(level,msg)=>issues.push({level,msg})
 const err=s=>add('ERROR',s),warn=s=>add('WARN',s)
 const files=sources(root,{...cfg,rules},n=>err('找不到输入文件 '+n))
 const main=files.get(cfg.main), body=[...files.values()].join('\n')
 const actual=main.match(/\\documentclass\s*(?:\[[^\]]*\])?\s*\{([^}]+)\}/)?.[1]
 if(actual!==(rules.className||cfg.className))err('文档类不匹配 '+actual)
 const classOptions=(main.match(/\\documentclass\s*\[([^\]]*)\]/)?.[1]||'').split(',').map(s=>s.replace(/\s/g,''))
 for(const option of rules.documentOptions||[]){
   if(!classOptions.includes(option.replace(/\s/g,'')))err('文档类缺少规定选项 '+option)
 }
 for(const f of rules.requiredFiles||[])if(!exists(local(root,f)))err('缺少必备文件 '+f)
 for(const s of rules.requiredText||[])if(!body.includes(s))err('缺少规定内容 '+s)
 for(const s of rules.forbiddenText||[])if(body.includes(s))err('含禁用内容 '+s)
 let i=-1
 for(const key of rules.order||[]){
  const k=main.indexOf(key,i+1)
  if(k<0)err('主文件顺序不符或缺少 '+key)
  else i=k
 }
 const count=[...body.matchAll(/\\chapter\s*(?:\[[^\]]*\])?\s*\{/g)].length
 if(count<(rules.minChapters||0))err('章节数量不足，实际 '+count)
 for(const limit of rules.lengths||[]){
   const f=local(root,limit.file)
   if(!exists(f)){err('无法检查字数 '+limit.file);continue}
   const text=clean(read(f)).replace(/\\[a-zA-Z@]+\*?|[{}]/g,'')
   const len=(text.match(limit.unit==='words'?/\S+/g:/\p{Script=Han}/gu)||[]).length
   if(len<(limit.min??0)||len>(limit.max??Infinity))err(limit.file+' 估算字数 '+len+'，请核对要求')
 }
 const labels=new Set()
 for(const [n,s] of files){
  if(/待填写|00000000000|Write the abstract here|TODO\b|请将示例文献和本句替换为实际引用/i.test(s))add(opts.final?'ERROR':'WARN','有占位或示例内容 '+n)
  for(const m of s.matchAll(/\\label\s*\{([^}]+)\}/g)){
   if(labels.has(m[1]))err('重复标签 '+m[1]+' @ '+n)
   labels.add(m[1])
  }
  for(const m of s.matchAll(/\\begin\{(figure\*?|table\*?)\}([\s\S]*?)\\end\{\1\}/g)){
   const cap=m[2].indexOf('\\caption'),lbl=m[2].indexOf('\\label')
   if(cap<0||lbl<cap)warn(n+' 图表缺少题注、标签或标签在题注之前')
  }
 }
 const state=local(root,'.thesis-local/zotero.json')
 const bib=local(root,rules.bibliography||(exists(state)?json(state).target:null)||'references/thesis.bib')
 if(exists(bib)){
   const keys=bibKeys(read(bib))
   if(new Set(keys).size!==keys.length)err('文献库存在重复键')
 }
 const pdf=artifact(root,cfg,'pdf'),log=artifact(root,cfg,'log')
 const pending=opts.final?err:warn
 if(!exists(pdf)||!exists(log))pending('缺少 PDF 或日志，请先编译')
 else{
   const stamp=fs.statSync(pdf).mtimeMs
   if([...files.keys()].some(n=>fs.statSync(local(root,n)).mtimeMs>stamp)||
     exists(bib)&&fs.statSync(bib).mtimeMs>stamp)pending('源文件比 PDF 新，请重新编译')
   for(const line of read(log).split(/\r?\n/)){
    if(/^! |LaTeX Error|undefined (?:references|citations)|(?:Citation|Reference).*undefined|multiply defined|Missing character:/.test(line))err(line)
    if(/^Overfull /.test(line))warn(line)
   }
   if(rules.paperMm){
    try{
     const m=run('pdfinfo',[pdf],root).match(/Page size:\s*([\d.]+)\s*x\s*([\d.]+)/i)
     if(!m)throw Error()
     const mm=[+m[1]*25.4/72,+m[2]*25.4/72]
     if(mm.some((v,i)=>Math.abs(v-rules.paperMm[i])>1))err('PDF 首页纸张尺寸不符 '+mm.map(v=>v.toFixed(1)).join(' × ')+' mm')
    }catch{pending('未核实 PDF 首页纸张，请检查 pdfinfo')}
   }
 }
 if(!rules.source||/待按|请填/.test(rules.source))pending('尚未提供学校规范来源与年份')
 for(const t of rules.manual||[])add('MANUAL',t)
 const report={source:rules.source||'未指定',className:actual,chapterCount:count,issues}
 const path=local(root,'build/review.md')
 write(path,['# 论文格式审查','',report.source,'','文档类 '+actual+'，检测到章节命令 '+count+' 处。','',
  ...issues.map(({level,msg})=>'- **'+level+'** '+msg),'','仅覆盖配置的规则。未检查的学校要求仍需人工确认。',''].join('\n'),true)
 write(local(root,'build/review.json'),report,true)
 console.log('审查报告',path,issues.filter(x=>x.level==='ERROR').length,'项错误')
 if(issues.some(x=>x.level==='ERROR'))process.exitCode=1
}
