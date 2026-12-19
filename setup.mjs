import fs from 'node:fs'
import path from 'node:path'
import {homedir} from 'node:os'
import {createHash,randomUUID} from 'node:crypto'
import {createInterface} from 'node:readline/promises'
const ru=process.argv.includes('--ru')||(!process.argv.includes('--en')&&Intl.DateTimeFormat().resolvedOptions().locale.startsWith('ru'))
const tr=(en,r)=>ru?r:en
const cfg=process.env.OPENCODE_CONFIG_DIR||path.join(process.env.XDG_CONFIG_HOME||path.join(homedir(),'.config'),'opencode')
const folder=path.join(cfg,'plugins'),target=path.join(folder,'model-route-doctor.js'),vault=path.join(cfg,'.mrd-backups')
function inspect(p,dir=false){
 let st
 try{st=fs.lstatSync(p)}catch(e){if(e.code==='ENOENT')return false;throw e}
 if(st.isSymbolicLink()||(dir?!st.isDirectory():!st.isFile()||st.nlink!==1||st.size>2097152))throw Error('Unsafe path: '+p)
 return true
}
function safe(p){
 if(!path.isAbsolute(p)||path.resolve(p)!==path.normalize(p)||p.startsWith('\\\\')||p.slice(path.parse(p).root.length).includes(':'))throw Error('Use an absolute local folder')
 for(let a=p;path.dirname(a)!==a;a=path.dirname(a))inspect(a,true)
}
const hash=b=>createHash('sha256').update(b).digest('hex')
const read=p=>inspect(p)?fs.readFileSync(p):null
const fingerprint=b=>b===null?null:hash(b)
function replace(bytes,prev){
 safe(folder)
 if(fingerprint(read(target))!==fingerprint(prev))throw Error('Adapter changed. Stopped.')
 if(bytes===null){fs.unlinkSync(target);return}
 const tmp=target+'.'+randomUUID()+'.tmp'
 fs.writeFileSync(tmp,bytes,{flag:'wx',mode:0o600})
 try{
  if(fingerprint(read(target))!==fingerprint(prev))throw Error('Adapter changed. Stopped.')
  fs.renameSync(tmp,target)
 }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
 if(fingerprint(read(target))!==hash(bytes))throw Error('Verification failed')
}
async function main(){
 if(process.argv[2]==='google-free'){
  const id=process.env.MRD_PROFILE_ID||''
  if(id&&!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(id))throw Error('Invalid profile')
  const root=path.join(homedir(),'.model-route-doctor'),dir=id?path.join(root,'profiles','p-'+id):root
  safe(dir)
  if(!process.argv.includes('--confirmed-free-tier'))throw Error('Check the active Gemini key project in AI Studio first. Only with billing disabled, use google-free --confirmed-free-tier. Valid for 24h. Restart OpenCode.')
  fs.mkdirSync(dir,{recursive:true})
  const file=path.join(dir,'google-free.json'),tmp=file+'.'+randomUUID()+'.tmp'
  fs.writeFileSync(tmp,JSON.stringify({tier:'free',at:Date.now()}),{flag:'wx',mode:0o600})
  fs.renameSync(tmp,file)
  console.log('Free tier declared for 24h. Restart OpenCode. This does not change Google billing.')
  return
 }
 safe(folder);safe(vault)
 const src=fs.readFileSync(new URL('./adapter.mjs',import.meta.url)),current=read(target)
 console.log(target, tr('Current adapter','Текущий адаптер'),fingerprint(current)||'—')
 const menu=()=>createInterface({input:process.stdin,output:process.stdout})
 let action=process.argv.slice(2).find(x=>!x.startsWith('--'))
 if(!action){
  const rl=menu()
  try{action=({1:'install',2:'rollback',3:'status'})[await rl.question(tr('1 Install/update   2 Roll back   3 Inspect   Enter Cancel: ','1 Установить   2 Откатить   3 Проверить   Enter Отмена: '))]}finally{rl.close()}
  if(!action)return
 }
 const same=fingerprint(current)===hash(src)
 if(action==='status'||action==='install'&&same){console.log(same?'MATCH':current?'DIFFERENT':'MISSING');return}
 if(!['install','rollback'].includes(action))throw Error('install | rollback | status')
 if(inspect(folder,true)&&fs.readdirSync(folder).some(f=>/^model-route-doctor\.(ts|mjs|cjs)$/i.test(f)))throw Error('Duplicate adapter')
 const list=inspect(vault,true)?fs.readdirSync(vault).filter(f=>/^\d{13}-[a-f0-9-]{36}\.json$/.test(f)).sort().reverse():[]
 let saved
 if(action==='rollback'){
  for(const name of list){
   const row=JSON.parse(read(path.join(vault,name)).toString())
   if(row.installed===hash(src)&&!same)throw Error('Local edits detected')
   if(row.installed!==fingerprint(current))continue
   saved=row.previous===null?null:Buffer.from(row.previous,'base64')
   if(fingerprint(saved)!==row.hash)throw Error('Backup checksum mismatch')
   break
  }
  if(saved===undefined)throw Error('No matching backup. Local changes preserved.')
 }
 console.log(tr('Stop OpenCode. Install changes routing and provider requests. Rollback restores the previous file.','Остановите OpenCode. Установка меняет маршрутизацию запросов. Откат вернёт прежний файл.'),action)
 if(!process.argv.includes('--yes')){
  const rl=menu()
  try{if(await rl.question(tr('Type YES to proceed: ','Введите YES для продолжения: '))!=='YES')return}finally{rl.close()}
 }
 if(action==='install'){
  fs.mkdirSync(folder,{recursive:true});fs.mkdirSync(vault,{recursive:true,mode:0o700});safe(vault)
  const p=path.join(vault,Date.now()+'-'+randomUUID()+'.json')
  const body=JSON.stringify({installed:hash(src),previous:current?.toString('base64')??null,hash:fingerprint(current)})
  fs.writeFileSync(p,body,{flag:'wx',mode:0o600})
  if(read(p).toString()!==body)throw Error('Backup failed')
  console.log(tr('Backup','Копия'),p);replace(src,current)
 }else replace(saved,current)
 console.log('PASS',tr('Restart OpenCode','Перезапустите OpenCode'))
}
main().catch(e=>{console.error('STOP',e.message);process.exitCode=1})