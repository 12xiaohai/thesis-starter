import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {privateDir,read,local,exists,write,json,fail,resolve,join} from './core.mjs'

const begin='% thesis-starter: Zotero BEGIN',end='% thesis-starter: Zotero END'
const digest=s=>createHash('sha256').update(s.replace(/\r\n/g,'\n')).digest('hex')
export function bibKeys(s){
 return Array.from(s.matchAll(/(?:^|[})])\s*@(?!comment\b|string\b|preamble\b)[\w-]+\s*[({]\s*([^\s,{}()]+)\s*,/gim),m=>m[1])
}
function validate(s){
 if(!bibKeys(s).length||!/[})]\s*$/.test(s)||s.includes('\uFFFD')||s.includes(begin)||s.includes(end))fail('Zotero 导出为空、编码错误或写入未完成')
 if(/(?:^|,)\s*file\s*=/im.test(s))fail('导出包含附件路径。请在 Better BibTeX 导出设置中排除 file 字段')
 let level=0
 for(const ch of s.replace(/\\[{}%]/g,'').replace(/^\s*%.*$/gm,'')){
  if(ch==='{')level++
  if(ch==='}'&&--level<0)break
 }
 if(level!==0)fail('BibTeX 花括号未闭合')
}
export function sync(root,opts={},optional=false){
 privateDir(root)
 const state=local(root,'.thesis-local/zotero.json')
 const old=exists(state)?json(state):{}
 if(!opts.from&&!old.from){if(optional)return;fail('首次使用请指定 --from 指向 Zotero 自动导出的 .bib 文件')}
 const from=opts.from?resolve(opts.from):old.from
 const target=opts.target||old.target||'references/thesis.bib'
 const f=local(root,target)
 if(old.target&&old.target!==target)fail('已绑定其他文献库，请先检查现有同步块')
 if(!/\.bib$/i.test(f)||!/\.bib$/i.test(from)||fs.realpathSync(from)===(exists(f)?fs.realpathSync(f):f))fail('请使用两个不同的 .bib 文件')
 const stat=fs.statSync(from),data=read(from).trim()
 if(!stat.isFile()||stat.mtimeMs!==fs.statSync(from).mtimeMs)fail('文献库正在变化，请稍后重试')
 validate(data)
 const raw=exists(f)?read(f):'', a=raw.indexOf(begin),b=raw.indexOf(end)
 if(a!==raw.lastIndexOf(begin)||b!==raw.lastIndexOf(end)||(a<0)!==(b<0)||b<a)fail('同步块标记异常，已停止')
 if(a<0&&old.hash)fail('原同步块缺失，请核对备份后重新绑定')
 if(a>=0&&digest(raw.slice(a+begin.length,b).trim())!==(old.hash||digest(data)))fail('同步块曾被手改或与导出文件不一致，已保留原文')
 const prefix=a<0?raw.trimEnd()+(raw.trim()?'\n\n':''):raw.slice(0,a)
 const suffix=a<0?'\n':raw.slice(b+end.length)
 const merged=prefix+begin+'\n'+data+'\n'+end+suffix
 const seen=new Set()
 for(const key of bibKeys(merged)){
   if(seen.has(key))fail('重复引用键 '+key+'，原库未变')
   seen.add(key)
 }
 if(merged!==raw){
  if(raw)write(join(privateDir(root),'bibliography-'+Date.now()+'.bib'),raw)
  write(f,merged,true)
 }
 if(old.from!==from||old.hash!==digest(data))write(state,{from,target,hash:digest(data)},true)
 console.log('Zotero',bibKeys(data).length,'条 →',target,merged===raw?'无变化':'已同步')
}
