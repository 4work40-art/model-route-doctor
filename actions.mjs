import {readOnceMore} from './retry.mjs'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {join,parse,resolve} from 'node:path'
import {homedir} from 'node:os'
import {openSync,closeSync,readFileSync,writeFileSync,realpathSync,lstatSync,fstatSync,mkdirSync} from 'node:fs'
import adapter from './adapter.mjs'
export const inbox=join(homedir(),'MRD-Exchange')
function checkDir(p){
 const parent=parse(p).dir
 if(parent!==p)checkDir(parent)
 const stat=lstatSync(p)
 if(!stat.isDirectory()||stat.isSymbolicLink()||realpathSync.native(p).toLowerCase()!==p.toLowerCase())throw Error('Недопустимый каталог')
}
export function ensureInbox(){
 checkDir(homedir())
 try{mkdirSync(inbox,{mode:0o700})}catch(e){if(e.code!=='EEXIST')throw e}
 checkDir(inbox)
}
export function checkInputs(files,writing,created){
 checkDir(homedir())
 try{checkDir(inbox)}catch(e){if(e.code!=='ENOENT')throw e}
 for(const name of files){
  const key=name.toLowerCase()
  if(!writing&&created.has(key))continue
  const p=resolve(inbox,name)
  if(parse(p).dir!==inbox)throw Error('Недопустимый путь')
  let info
  try{info=lstatSync(p)}catch(e){if(e.code!=='ENOENT')throw e}
  if(writing){
   if(info||created.has(key))throw Error('Файл уже существует или указан дважды. Ничего не выполнено.')
   created.add(key)
  }else if(!info?.isFile()||info.nlink!==1||info.size>1048576||realpathSync.native(p).toLowerCase()!==p.toLowerCase())throw Error('Входной файл недоступен. Ничего не выполнено.')
 }
}
function fileJob(tool,name,body){
 if(!/^[\p{L}0-9_-]{1,72}\.(txt|csv|json|md|js|mjs)$/iu.test(name)||/^(con|prn|aux|nul|com\d|lpt\d)\./i.test(name))throw Error('Недопустимое имя файла')
 if(tool==='create'&&(!body||!name.endsWith('.txt'))||tool!=='create'&&body!==undefined)throw Error('Для записи нужен новый файл .txt и текст')
 return ()=>{
  checkDir(homedir())
  try{mkdirSync(inbox,{mode:0o700})}catch(e){if(e.code!=='EEXIST')throw e}
  checkDir(inbox)
  const p=resolve(inbox,name)
  if(parse(p).dir!==inbox)throw Error('Граница каталога')
  const create=tool==='create'
  const before=create?null:lstatSync(p,{bigint:true})
  if(before&&(!before.isFile()||before.nlink!==1n||before.size>1048576n||realpathSync.native(p).toLowerCase()!==p.toLowerCase()))throw Error('Файл недоступен')
  const fd=openSync(p,create?'wx+':'r',0o600)
  try{
   const now=fstatSync(fd,{bigint:true})
   if(!now.isFile()||now.nlink!==1n||now.size>1048576n||before&&(now.ino!==before.ino||now.dev!==before.dev))throw Error('Файл изменился')
   if(create){writeFileSync(fd,body);if(fstatSync(fd).size!==Buffer.byteLength(body))throw Error('Ошибка записи');return 'Создан '+name}
   const data=readFileSync(fd)
   if(tool==='buffer')return data
   if(tool==='sha256')return createHash('sha256').update(data).digest('hex')
   const s=new TextDecoder('utf-8',{fatal:true}).decode(data)
   return String(s?s.split(/\r\n?|\n/).length-Number(/[\r\n]$/.test(s)):0)
  }finally{closeSync(fd)}
 }
}
function version(tool){
 const git=tool==='git_version'
 const exe=git?'C:/Program Files/Git/cmd/git.exe':process.execPath
 const r=spawnSync(exe,['--version'],{shell:false,windowsHide:true,cwd:parse(resolve(exe)).dir,timeout:5000,maxBuffer:4096,encoding:'utf8',env:{SystemRoot:process.env.SystemRoot}})
 if(r.status!==0||!(git?/^git version [\w.]+\s*$/:/^v\d+\.\d+\.\d+\s*$/).test(r.stdout))throw Error('Версия не подтверждена')
 return r.stdout.trim()
}
const extended=new Map([
 ['file поиск',['search','find lines containing a literal phrase']],
 ['file сравнить',['compare','compare two files byte for byte']],
 ['file json',['json_check','validate JSON and count top-level entries']],
 ['term синтаксис',['syntax','check JavaScript syntax without executing it']],
 ['term хеш',['git_blob','compute the Git blob hash of a file']],
 ['api бесплатные',['free_list','list free OpenRouter model IDs']],
 ['api поставщики',['providers','list OpenRouter providers']]
])
function inputCommand(tool,data){
 const git=tool==='git_blob'
 const exe=git?'C:/Program Files/Git/cmd/git.exe':process.execPath
 const args=git?['hash-object','--stdin']:['--check','-']
 const r=spawnSync(exe,args,{input:data,windowsHide:true,shell:false,cwd:parse(resolve(exe)).dir,env:{SystemRoot:process.env.SystemRoot,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'NUL'},timeout:5000,maxBuffer:65536,encoding:'utf8'})
 if(!git&&r.status===1&&/SyntaxError:/.test(r.stderr))return 'Ошибка синтаксиса JavaScript'
 if(r.status!==0||git&&!/^[0-9a-f]{40}\s*$/.test(r.stdout))throw Error('Команда не подтверждена')
 return git?r.stdout.trim():'Синтаксис JavaScript корректен'
}
function extendedJob(tool,name,body){
 if(tool==='free_list'||tool==='providers'){
  if(name!==undefined)throw Error('Адрес API задаётся плагином')
  return ()=>adapter.publicCatalog(tool)
 }
 if(['compare','search'].includes(tool)?!body:body!==undefined)throw Error('Проверьте аргументы команды')
 const first=fileJob('buffer',name),second=tool==='compare'&&fileJob('buffer',body)
 return ()=>{
  const data=first()
  if(second)return data.equals(second())?'Совпадают':'Различаются'
  if(['syntax','git_blob'].includes(tool))return inputCommand(tool,data)
  const str=new TextDecoder('utf-8',{fatal:true}).decode(data)
  if(tool==='search'){
   const hits=[]
   let count=0
   for(const [i,line] of str.split(/\r\n?|\n/).entries())if(line.includes(body)){if(count++<30)hits.push(i+1)}
   return 'Найдено строк: '+count+(count?' · '+hits.join(', ')+(count>30?' …':''):'')
  }
  if(tool!=='json_check')throw Error('Неизвестная операция')
  try{
   const v=JSON.parse(str)
   return 'JSON корректен'+(v&&typeof v==='object'?' · элементов: '+Object.keys(v).length:'')
  }catch{return 'Ошибка формата JSON'}
 }
}
const commands=new Map([['строки','lines'],['sha256','sha256'],['создать','create'],['node','node_version'],['git','git_version'],['модели','catalog']])
export function actionJob(line){
 if(!/^\s*\/(file|term|api)/i.test(line))return null
 const [head,name,body,...more]=line.split('|').map(x=>x.trim())
 const parts=/^\/(file|term|api)\s+(\S+)$/i.exec(head)
 if(!parts||more.length||line.length>6000||/[\p{Cc}\p{Cf}]/u.test(line))throw Error('Формат команды')
 const group=parts[1].toLowerCase(),action=parts[2].toLowerCase(),extra=extended.get(group+' '+action),tool=extra?.[0]??commands.get(action)
 if(!extra&&(!({file:['lines','sha256','create'],term:['node_version','git_version'],api:['catalog']})[group].includes(tool)||group!=='file'&&name!==undefined))throw Error('Операция запрещена')
 const perform=extra?extendedJob(tool,name,body):group==='file'?fileJob(tool,name,body):group==='term'?()=>version(tool):()=>adapter.publicCatalog()
 const prompt=extra?'Select one matching local tool. Output only JSON {"tool":"NAME"}. Choices: '+[...extended.values()].map(([id,desc])=>id+' ('+desc+')').join(', ')+'. Task: '+extra[1]:'Select the matching tool. Reply only with JSON {"tool":"NAME"}. Options: lines (count lines), sha256 (file checksum), create (create text file), node_version (Node.js version), git_version (Git version), catalog (OpenRouter model count). Task: '+({строки:'Count file lines',sha256:'Calculate SHA256',создать:'Create a text file',node:'Get Node.js version',git:'Get Git version',модели:'Get OpenRouter model count'})[action]
 let used=false
 return {expected:tool,files:name?[name,...(tool==='compare'?[body]:[])]:[],action:['lines','catalog','json_check','search','free_list'].includes(tool)?'calculate '+action:action,prompt,async execute(raw,emit){
  if(used)throw Error('Повтор запрещён')
  used=true
  if(!/^\s*\{\s*"tool"\s*:\s*"[a-z0-9_]+"\s*\}\s*$/.test(raw)||JSON.parse(raw).tool!==tool)throw Error('Модель не подтвердила разрешённую операцию')
  emit({event:'tool_start',tool})
  const answer=['lines','search','compare','sha256','json_check'].includes(tool)?await readOnceMore(perform,emit):await perform()
  emit({event:'tool_finish',tool})
  return {tool,answer}
 }}
}
