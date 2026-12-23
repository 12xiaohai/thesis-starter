import fs from 'node:fs'
import path from 'node:path'
import {join,read,local,exists,run,write,fail,clean,mkdir,privateDir,resolve} from './core.mjs'

// Pandoc sandbox can't read files implicitly. Resolve explicit local images
// inside the project and hand the sandbox a self-contained document tree.
function embedImages(root,node){
 if(!node||typeof node!=='object')return
 if(node.t==='Image'){
   const pair=node.c[2],name=decodeURIComponent(pair[0])
   if(name.includes('\\')||name.startsWith('//'))fail('请先将外部图片转为工程内图片')
   const types={'.png':'png','.jpg':'jpeg','.jpeg':'jpeg','.svg':'svg+xml','.gif':'gif'}
   for(const prefix of ['','figures/','figures/论文图片/']){
     for(const ext of path.extname(name)?['']:Object.keys(types)){
       const file=local(root,prefix+name+ext),mime=types[path.extname(file).toLowerCase()]
       if(!mime||!exists(file)||!fs.statSync(file).isFile())continue
       pair[0]='data:image/'+mime+';base64,'+fs.readFileSync(file,'base64')
       return
     }
   }
   fail('找不到可导出的图片，请提供 PNG、JPEG、GIF 或 SVG '+name)
 }
 for(const v of Object.values(node))embedImages(root,v)
}
export function word(root,cfg,command,opts){
 if(command==='import'){
   if(!opts.from||!/\.docx$/i.test(opts.from))fail('请用 --from 指定 docx 文件')
   const from=resolve(opts.from)
   if(!fs.statSync(from).isFile())fail('输入不是文件')
   const folder=opts.to||'chapters/import-'+Date.now()
   if(!/^[\p{L}\p{N}_/-]+$/u.test(folder))fail('导入目录请使用文字、数字、下划线与短横线')
   const out=local(root,folder)
   if(exists(out))fail('导入目录已存在，请使用新目录')
   mkdir(out)
   const tex=folder+'/content.tex'
   run('pandoc',['--sandbox','-f','docx','-t','latex','--top-level-division=chapter','--wrap=none',
      '--extract-media='+folder+'/assets','-o',tex,from],root)
   const f=local(root,tex)
   const data=read(f)
   // Keep images relative to the root TeX file. Supply common Pandoc helpers.
   const header=['% !TeX root = '+path.relative(out,join(root,cfg.main)).replaceAll('\\','/'),
    '\\providecommand{\\tightlist}{\\setlength{\\itemsep}{0pt}\\setlength{\\parskip}{0pt}}',
    '\\providecommand{\\pandocbounded}[1]{#1}',''].join('\n')
   write(f,header+data,true)
   console.log('已导入',f,'\\input{'+tex.slice(0,-4)+'}')
   if(/\\begin\{longtable\}/.test(data))console.log('表格需要核对 longtable、array、booktabs、calc 宏包与版宽')
   console.log('请复核图表、公式、域代码、文献和标题层级，再将章节接入主文件')
   return
 }
 const dest=local(root,opts.to||'build/body.docx')
 if(!/\.docx$/i.test(dest)||exists(dest))fail('请使用不存在的工程内 .docx 输出文件')
 const optsPandoc=['--sandbox','-f','json','-t','docx']
 if(opts.reference)optsPandoc.push('--reference-doc='+resolve(opts.reference))
 if(opts.bib){
   const bibliography=local(root,opts.bib)
   if(!exists(bibliography))fail('缺少引用库')
   optsPandoc.push('--citeproc','--bibliography='+bibliography)
 }
 function body(n,stack=[]){
   if(stack.length>30||stack.includes(n))fail('章节循环引用 '+n)
   const raw=read(local(root,n.endsWith('.tex')?n:n+'.tex'))
   const s=clean(raw).split('\\begin{document}').at(-1).split('\\end{document}')[0]
   return s.replace(/\\(?:include|input)\s*\{([^{}\\]+)\}/g,(_,p)=>'\n'+body(p,[...stack,n])+'\n')
 }
 const main=clean(read(local(root,cfg.main))).split('\\begin{document}').at(-1)
 const section=main.split('\\mainmatter').at(-1).split(/\\(?:(?:appendix|backmatter|bibliographystyle|bibliography|printbibliography)\b|end\{document\})/)[0]
 const includes=Array.from(section.matchAll(/\\(?:include|input)\s*\{([^{}\\]+)\}/g),m=>m[1])
 const files=main.includes('\\mainmatter')?includes:includes.filter(n=>/^(?:chapters?|content|body|sections?)\//.test(n))
 const list=opts.from?[opts.from]:cfg.bodyFiles||files
 if(!Array.isArray(list)||!list.length)fail('未发现正文，请用 --from 指定单章或在 thesis.json 填写 bodyFiles 数组')
 if(!opts.from&&!cfg.bodyFiles&&includes.length!==list.length)fail('正文范围不明确，请在 thesis.json 的 bodyFiles 中按顺序列出正文路径，或用 --from 选择单章')
 console.log('导出范围',list.join(', '))
 const tex=list.map(n=>body(n)).join('\n')
 const ast=JSON.parse(run('pandoc',['--sandbox','-f','latex','-t','json'],root,{input:tex}))
 embedImages(root,ast)
 mkdir(path.dirname(dest))
 run('pandoc',[...optsPandoc,'--log='+join(privateDir(root),'word-log.json'),'-o',dest],root,{input:JSON.stringify(ast)})
 const log=read(join(privateDir(root),'word-log.json'))
 if(/WARNING|ERROR/.test(log))console.warn('Pandoc 有警告，见 .thesis-local/word-log.json')
 console.log('已导出正文',dest,'请核对自定义公式、题注与引用。')
}
