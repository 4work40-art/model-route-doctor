import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join,dirname,resolve} from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,renameSync,lstatSync,realpathSync,unlinkSync,readdirSync} from 'node:fs'
const valid=/^[a-f0-9]{16}$/
const ttl=1800000
function protect(mode,data){
 const exe=join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe')
 const r=spawnSync(exe,['-NoLogo','-NoProfile','-NonInteractive','-File',fileURLToPath(new URL('./protect.ps1',import.meta.url)),mode],{input:data.toString('base64'),encoding:'utf8',windowsHide:true,shell:false,timeout:30000,maxBuffer:524288,env:{SystemRoot:process.env.SystemRoot,USERPROFILE:process.env.USERPROFILE,TEMP:process.env.TEMP,TMP:process.env.TMP,LOCALAPPDATA:process.env.LOCALAPPDATA,APPDATA:process.env.APPDATA}})
 if(r.status!==0||!r.stdout||!/^[A-Za-z0-9+/]+=*$/.test(r.stdout))throw Error('Защита Windows недоступна')
 return Buffer.from(r.stdout,'base64')
}
function checkDir(p){
 const parent=dirname(p)
 if(parent!==p)checkDir(parent)
 const s=lstatSync(p)
 if(!s.isDirectory()||s.isSymbolicLink()||realpathSync.native(p).toLowerCase()!==p.toLowerCase())throw Error('Небезопасная папка памяти')
}
export function vault(base,handle,profile='',clock=Date.now){
 if(!/^term_[a-z0-9-]{8,100}$/i.test(handle||''))throw Error('Нет идентификатора вкладки')
 const digest=x=>createHash('sha256').update(x).digest('hex').slice(0,16)
 const id=digest(handle),dir=resolve(base,'mrd-context-v1-'+digest(profile))
 checkDir(dirname(dir))
 try{mkdirSync(dir,{mode:0o700})}catch(e){if(e.code!=='EEXIST')throw e}
 checkDir(dir)
 function path(key){
  if(!valid.test(key))throw Error('Неверный код памяти')
  checkDir(dir)
  const p=join(dir,key+'.bin')
  try{
   const s=lstatSync(p)
   if(!s.isFile()||s.nlink!==1||s.size>262144)throw Error('Недопустимый файл памяти')
  }catch(e){if(e.code!=='ENOENT')throw e}
  return p
 }
 function remove(key=id){
  try{unlinkSync(path(key))}catch(e){if(e.code!=='ENOENT')throw e}
 }
 function load(key=id){
  const p=path(key)
  let data
  try{data=readFileSync(p)}catch(e){if(e.code==='ENOENT')return null;throw e}
  const record=JSON.parse(protect('open',data).toString('utf8'))
  if(record.id!==key||record.profile!==digest(profile)||record.version!==1||!Number.isSafeInteger(record.last)||!Array.isArray(record.steps)||record.steps.length>5||!Array.isArray(record.chat)||record.chat.length>3)throw Error('Контекст не подтверждён')
  if(clock()<record.last||clock()-record.last>=ttl){remove(key);return null}
  return record
 }
 function save(state){
  const p=path(id),tmp=p+'.'+randomUUID()+'.tmp'
  const bytes=Buffer.from(JSON.stringify({...state,id,profile:digest(profile),version:1}))
  if(bytes.length>190000)throw Error('Контекст слишком велик')
  const ciphertext=protect('seal',bytes)
  writeFileSync(tmp,ciphertext,{flag:'wx',mode:0o600})
  try{renameSync(tmp,p)}catch(e){unlinkSync(tmp);throw e}
 }
 for(const name of readdirSync(dir)){
  if(!/^[a-f0-9]{16}\.bin$/.test(name))continue
  try{const key=name.slice(0,16);if(clock()-lstatSync(path(key)).mtimeMs>=ttl)remove(key)}catch{}
 }
 return {id,save,load,remove}
}
