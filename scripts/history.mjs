import fs from 'node:fs'
import path from 'node:path'
import {join,run,walk,fail,local,privateDir,write,exists,resolve} from './core.mjs'

// A private Git object store, independent of the user's HEAD, index and remotes.
export function history(root,operation,opts={}){
 privateDir(root)
 const dir=local(root,'.thesis-local/history.git')
 const env={...process.env}
 for(const k of Object.keys(env))if(k.startsWith('GIT_'))delete env[k]
 Object.assign(env,{GIT_AUTHOR_NAME:'Thesis Backup',GIT_AUTHOR_EMAIL:'backup@localhost',
  GIT_COMMITTER_NAME:'Thesis Backup',GIT_COMMITTER_EMAIL:'backup@localhost',GIT_TERMINAL_PROMPT:'0'})
 const git=(args,extra={})=>run('git',['--git-dir='+dir,'-c','core.hooksPath='+join(dir,'empty-hooks'),...args],root,{env,...extra})
 const ref='refs/heads/snapshots'
 if(!exists(dir)){
   if(operation!=='backup')fail('未建立备份')
   run('git',['init','--bare',dir],root,{env})
   git(['symbolic-ref','HEAD',ref])
 }
 if(operation==='log'){console.log(git(['log','--oneline','--date=iso','--format=%h %ad %s',ref]));return}
 if(operation==='restore'){
   const rev=opts.rev
   if(!opts.to||!/^[0-9a-f]{4,64}$/i.test(rev||''))fail('需要 --rev 提交号 --to 新目录')
   const dest=resolve(opts.to)
   const rel=path.relative(root,dest)
   if(exists(dest)||(!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel)))fail('恢复到工程外尚不存在的新目录')
   const commit=git(['rev-parse','--verify',rev+'^{commit}'])
   git(['merge-base','--is-ancestor',commit,ref])
   const names=git(['ls-tree','-r','-z',commit]).split('\0').filter(Boolean)
   for(const row of names){
     const [,id,n]=row.match(/^100644 blob ([a-f0-9]+)\t(.+)$/)||[]
     if(!id||n.split('/').includes('.git'))fail('遇到未知文件类型')
     const data=git(['cat-file','blob',id],{encoding:'buffer'})
     write(local(dest,n),data)
   }
   console.log('已恢复到',dest)
   return
 }
 let parent=''
 const refs=git(['for-each-ref','--format=%(objectname)',ref])
 if(refs)parent=refs
 const entries=[]
 for(const n of walk(root,'',['build','archive','slprj','papers','.cache','dist','out'])){
   if(n.startsWith('data/raw/')||n.startsWith('docs/school-templates/')||/(^|\/)\.|~\$|\r|\n|\t/.test(n)&&n!=='.gitignore')continue
   if(n!=='.gitignore'&&!/\.(tex|bib|bst|cls|sty|cfg|def|clo|bbx|cbx|md|m|slx|js|mjs|r|jl|cpp|h|c|py|ps1|sh|csv|tsv|json|ya?ml|png|jpg|jpeg|eps|svg|tikz|pdf|txt|lua|vsdx|docx)$/i.test(n))continue
   if(n===opts.pdf||/(^|\/)(credentials|secrets?|tokens?)\./i.test(n))continue
   const f=local(root,n)
   if(fs.statSync(f).size>20*1024*1024){console.warn('跳过超过 20 MiB 的文件',n);continue}
   const id=git(['hash-object','-w','--no-filters','--',f])
   entries.push('100644 '+id+'\t'+n+'\0')
 }
 if(!entries.length)fail('没有可备份的文件')
 const index=join(dir,'index-'+process.pid)
 try{
   const isolated={...env,GIT_INDEX_FILE:index}
   git(['read-tree','--empty'],{env:isolated})
   git(['update-index','-z','--index-info'],{input:entries.join(''),env:isolated})
   const tree=git(['write-tree'],{env:isolated})
   if(parent&&git(['rev-parse',parent+'^{tree}'])===tree){console.log('备份无变化',parent.slice(0,10));return}
   const commit=git(['commit-tree',tree,...(parent?['-p',parent]:[]),'-m',opts.message||'自动保存论文'])
   git(['update-ref',ref,commit,parent||''])
   console.log('本地备份',commit.slice(0,10),entries.length,'个文件')
 }finally{if(exists(index))fs.unlinkSync(index)}
}
