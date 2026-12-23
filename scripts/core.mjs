import fs from 'node:fs'
import path from 'node:path'
import {homedir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {randomUUID} from 'node:crypto'
export const home = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
export const {join,resolve,dirname,basename,extname} = path
export const exists=fs.existsSync, read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'')
export const json=f=>JSON.parse(read(f)), mkdir=f=>fs.mkdirSync(f,{recursive:true})
export const fail=m=>{throw Error(m)}
export function local(root,rel) {
  if(typeof rel!=='string'||!rel||path.isAbsolute(rel)||rel.includes(':')||/[\0\r\n]/.test(rel))fail('需要工程相对路径 '+rel)
  const f=resolve(root,rel), r=path.relative(root,f)
  if(!r || r==='..'||r.startsWith('..'+path.sep)||path.isAbsolute(r))fail('路径超出工程 '+rel)
  let cur=root
  for(const part of r.split(path.sep)){
    cur=join(cur,part)
    if(fs.lstatSync(cur,{throwIfNoEntry:false})?.isSymbolicLink())fail('拒绝经由符号链接写入或读取 '+cur)
  }
  return f
}
export function write(f,s,replace=false){
  mkdir(dirname(f))
  const data=typeof s==='string'||Buffer.isBuffer(s)?s:JSON.stringify(s,null,2)+'\n'
  if(!replace)return fs.writeFileSync(f,data,{flag:'wx'})
  const temp=f+'.'+randomUUID()+'.tmp'
  try{fs.writeFileSync(temp,data,{flag:'wx'});fs.renameSync(temp,f)}
  finally{if(exists(temp))fs.unlinkSync(temp)}
}
export function run(cmd,args,cwd,extra={}){
  const options={cwd,encoding:'utf8',windowsHide:true,maxBuffer:32*1024*1024, ...extra}
  let p=spawnSync(cmd,args,options)
  if(cmd==='pandoc'&&p.error?.code==='ENOENT'&&process.platform==='win32'){
    const portable=join(homedir(),'.local','share','thesis-starter','pandoc','pandoc.exe')
    if(exists(portable))p=spawnSync(portable,args,options)
  }
  if(p.error || p.status!==0)fail([cmd,p.error?.message||p.stderr,p.stdout].filter(Boolean).join('\n').slice(-1400))
  return Buffer.isBuffer(p.stdout)?p.stdout:p.stdout?.trim()||''
}
export function has(cmd){try{run(cmd,[cmd==='pdfinfo'?'-v':'--version']);return true}catch{return false}}
export function* walk(root,prefix='',skip=[]){
 for(const d of fs.readdirSync(join(root,prefix),{withFileTypes:true})){
   const rel=prefix+ d.name
   if(d.isSymbolicLink()||['.git','node_modules','.thesis-local',...skip].includes(d.name))continue
   if(d.isDirectory()) yield* walk(root,rel+'/',skip)
   else if(d.isFile())yield rel
 }
}
export function settings(root){
 const cfg=json(local(root,'thesis.json'))
 if(!['xelatex','lualatex','pdflatex'].includes(cfg.engine))fail('不支持的编译引擎')
 if(!/^[^/\\"%:<>|?*\r\n]+\.tex$/i.test(cfg.main)||cfg.main.startsWith('-')||!exists(local(root,cfg.main)))fail('请在主文件所在目录选择一个 .tex 入口')
 if(!['bibtex','biber','none'].includes(cfg.backend))fail('请核对 backend')
 return cfg
}
export function privateDir(root){
 const dir=local(root,'.thesis-local')
 mkdir(dir)
 const ig=local(root,'.thesis-local/.gitignore')
 if(!exists(ig))write(ig,'*\n')
 return dir
}
export const flag=engine=>({__proto__:null,xelatex:'-xelatex',lualatex:'-lualatex',pdflatex:'-pdf'})[engine]
export function clean(s){return s.replace(/(^|[^\\])%.*$/gm,'$1')}
export const artifact=(root,cfg,ext)=>local(root,'build/'+cfg.main.slice(0,-4)+'.'+ext)
