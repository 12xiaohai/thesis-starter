#!/usr/bin/env node
import {resolve,local,fail,settings,json,write,exists,privateDir} from './core.mjs'
import {init,inspect,doctor,compile} from './project.mjs'
import {sync} from './library.mjs'
import {history} from './history.mjs'
import {review} from './review.mjs'
import {word} from './word.mjs'

const options={
 init:'template from main engine backend', inspect:'main engine backend',adopt:'main engine backend',
 doctor:'',build:'backup',zotero:'from target',review:'rules final',backup:'message enable disable',
 log:'',restore:'rev to',watch:'seconds once',import:'from to',export:'from to reference bib'
}
function usage(){
 console.log('node scripts/thesis.mjs <命令> <论文目录> [选项]\n'+
  Object.entries(options).map(([op,flags])=>('  '+op).padEnd(12)+flags.split(' ').filter(Boolean).map(k=>'--'+k).join(' ')).join('\n')+
  '\n新建请选择 --template universal|xduts|sjtu 或 --from 学校模板目录。示例见 README.md。')
}
function main([op,folder,...args]){
 if(!op||['help','-h','--help'].includes(op))return usage()
 if(!Object.hasOwn(options,op)||!folder||folder.startsWith('--'))fail('请指定命令与工程目录。查看用法请用 --help')
 const root=resolve(folder),opts={}
 while(args.length){
   const flag=args.shift(),k=flag.slice(2)
   if(!flag.startsWith('--')||!k||Object.hasOwn(opts,k)||!options[op].split(' ').includes(k))fail('错误或重复选项 '+flag)
   const val=['final','once','backup','enable','disable'].includes(k)?true:args.shift()
   if(!val||String(val).startsWith('--'))fail('缺少参数 '+flag)
   opts[k]=val
 }
 if(op==='init'||op==='adopt')return init(root,opts,op==='adopt')
 if(op==='inspect')return console.log(JSON.stringify(inspect(root,opts),null,2))
 if(op==='doctor')return doctor(root)
 if(!exists(root))fail('工程目录不存在')
 // Restoration and snapshots must still work when the TeX entry is broken.
 if(op==='log'||op==='restore')return history(root,op,opts)
 const auto=local(root,'.thesis-local/auto.json')
 if(op==='backup'){
   if(opts.enable&&opts.disable)fail('自动备份开关冲突')
   if(!exists(local(root,'thesis.json')))fail('请先 init 或 adopt')
   if(!opts.disable)history(root,'backup',opts)
   if(opts.enable||opts.disable){
     privateDir(root)
     write(auto,{backup:!!opts.enable},true)
     console.log(opts.enable?'已启用 build 时自动备份':'已关闭 build 时自动备份')
   }
   return
 }
 const cfg=settings(root)
 if(op==='zotero')return sync(root,opts)
 if(op==='build'){
   const save=opts.backup||exists(auto)&&json(auto).backup
   try{sync(root,{},true)}finally{if(save)history(root,'backup')}
   return compile(root,cfg)
 }
 if(op==='review')return review(root,cfg,opts)
 if(op==='import'||op==='export')return word(root,cfg,op,opts)
 if(op==='watch'){
   const seconds=Number(opts.seconds||300)
   if(!Number.isInteger(seconds)||seconds<10||seconds>86400)fail('间隔应为 10 至 86400 秒')
   const tick=()=>{
     try{sync(root,{},true)}finally{history(root,'backup')}
   }
   if(opts.once)return tick()
   console.log('前台同步与本地备份，每',seconds,'秒检查一次，Ctrl+C 结束')
   function loop(){
     try{tick()}catch(e){console.error('本次检查有误',e.message)}
     setTimeout(loop,seconds*1000)
   }
   loop()
 }
}
try{main(process.argv.slice(2))}catch(e){console.error('thesis-starter',e.message);process.exitCode=1}
