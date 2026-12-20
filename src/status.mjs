import {trend,report as deltaReport} from './guidance.mjs'
import {dispatcher} from './dispatch.mjs'
import {summarize,compareThree} from './impact.mjs'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {homedir} from 'node:os'
import {resolve} from 'node:path'
import fs from 'node:fs'
const profile37=process.env.MRD_PROFILE_ID??''
if(profile37!==''&&!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(profile37))throw Error('Invalid MRD_PROFILE_ID')
const root37=join(homedir(),'.model-route-doctor')
const directory37=profile37?join(root37,'profiles','p-'+profile37):root37
function read(id){try{return JSON.parse(fs.readFileSync(resolve(directory37,createHash('sha256').update(id).digest('hex')+'.json'),'utf8'))}catch{return null}}
function connections29(tabs,q){
 const providers=new Set(),modes=new Set()
 for(const tab of tabs)for(const e of tab.events||[]){
 if(e.status>=200&&e.status<300&&e.model&&Number.isFinite(e.timestamp)&&Date.now()-e.timestamp>=0&&Date.now()-e.timestamp<86400000)providers.add(({openrouter:'OpenRouter',opencode:'Zen',groq:'Groq',nvidia:'NVIDIA',liquid:'Liquid','google-ai-studio':'Google AI Studio',kilo:'Kilo'})[e.provider]||tab.provider)
 if(['observe','active'].includes(e.mode))modes.add(e.mode)
 }
 const flags=[]
 if(!tabs.length)flags.push('No OpenCode session here. Start OpenCode or review local usage and scores.')
 else if(!tabs.some(t=>t.events?.length))flags.push('No response records. Install the OpenCode adapter and restart OpenCode.')
 if(modes.has('observe'))flags.push('Observation only for monitored sessions · no spending protection in Observe mode.')
 return {flags,providers:[...providers].filter(p=>p&&p!=='Unknown'),hasQuota:q.label!=='—/—'}
}
const digest=s=>createHash('sha256').update(s).digest('hex')
let stop39
export function deactivate(){stop39?.();stop39=null}
export default function activate(orca){
 deactivate()
function wilson(w,n){if(!n)return 0;const p=w/n,z=1.96;return Math.max(0,(p+z*z/(2*n)-z*Math.sqrt((p*(1-p)+z*z/(4*n))/n))/(1+z*z/n))}
function evidence23(rows,now=Date.now()){
 const sorted=rows.slice().sort((a,b)=>b.at-a.at).slice(0,100)
 const n=sorted.length,hits=sorted.filter(x=>x.ok).length
 const times=sorted.map(x=>x.ms).sort((a,b)=>a-b)
 const ms=n?(times[(n-1)>>1]+times[n>>1])/2:Infinity
 const age=n?now-sorted[0].at:Infinity
 const trusted=n>=5&&age<=14*86400000
 const weight=n/(n+5)*Math.exp(-age/1209600000)
 const lower=wilson(hits,n)
 return {n,hits,ms,lower,trusted,quality:.25+(lower-.25)*weight}
}
function eligible(items){
 const seen=new Map(),bad=new Set()
 for(const x of items){if(!x||typeof x.id!=="string"||!x.id.trim())continue;const key=JSON.stringify([x.kind,x.model,x.ok,x.cost,x.status,x.at,x.ms,x.boundary,x.verified,x.source]);if(seen.has(x.id)&&seen.get(x.id).key!==key)bad.add(x.id);seen.set(x.id,{key,x})}
 return Array.from(seen.values(),v=>v.x).filter(x=>{if(!x||x.cost!==0||x.status!==200||typeof x.ok!=='boolean'||!Number.isFinite(x.ms)||x.ms<0||!Number.isSafeInteger(x.at)||x.at>Date.now()||Date.now()-x.at>=2592000000||!/^[-a-z0-9._]+\/[-a-z0-9._]+:free$/i.test(x.model)||!['math','text','code','media','tools','data','research','writing','analysis'].includes(x.kind))return false
 return !bad.has(x.id)&&x.verified!==false&&x.boundary!==false&&(!x.boundary||x.boundary==='PASS')}).map(x=>x.source==='json-sort'?{...x,kind:'data'}:x)
}
let scoreCache,scoreAt=0,panelAt=0
function availability23(id){
 try{
 const h=JSON.parse(readFileSync(resolve(directory37,'health-'+digest(id)+'.json'),'utf8'))
 if(h.id===id&&h.at<=Date.now()&&Date.now()-h.at<86400000&&Number.isInteger(h.total)&&h.total>0&&Number.isInteger(h.pass)&&h.pass>=0&&h.pass<=h.total)return (h.until>Date.now()?'Cooldown':'HTTP')+' '+h.pass+'/'+h.total
 }catch{}
 return 'Health unknown'
}
function grade27(rows,availability,now=Date.now()){
 const v=evidence23(rows,now),age=Math.max(0,now-Math.max(...rows.map(r=>r.at)))
 const match=/^(HTTP|Cooldown) (\d+)\/(\d+)$/.exec(availability)
 const reliability=match?(Number(match[2])+1)/(Number(match[3])+2):.5
 const speed=3000/(3000+v.ms)
 const score=.7*v.lower+.15*reliability+.1*speed+.05*Math.exp(-age/1209600000)
 return {...v,score,availability,age:Math.floor(age/86400000),paused:match?.[1]==='Cooldown'}
}
let adviceCache,adviceAt=0
function impact(){
 try{
  const path=join(directory37,'impact3.json'),st=fs.lstatSync(path)
  if(st.isFile()&&st.size<8192){
   const report=compareThree(JSON.parse(readFileSync(path,'utf8')))
   if(report)return {...report,deltas:deltaReport(report)}
  }
 }catch{}
 try{
  const path=join(directory37,'impact.json')
  const st=fs.lstatSync(path)
  if(st.isFile()&&st.size<8192)return summarize(JSON.parse(readFileSync(path,'utf8')))
 }catch{}
 return null
}
function insights(){
 if(adviceCache&&adviceCache.rows===cachedChecks&&Date.now()>=adviceAt&&Date.now()-adviceAt<1000)return adviceCache.value
 adviceAt=Date.now()
 const value=computeInsights()
 adviceCache={rows:cachedChecks,value}
 return value
}
function computeInsights(){
 const now=Date.now(), groups=new Map(),catalog=new Set(), health=new Map()
 try{
  const p=JSON.parse(readFileSync(join(directory37,'prices42.json'),'utf8'))
  if(Number.isSafeInteger(p.at)&&p.at<=now&&now-p.at<=300000&&Array.isArray(p.free))for(const id of p.free)catalog.add(id)
 }catch{}
 for(const x of cachedChecks){
  if(x.at>now||now-x.at>=2592000000)continue
  const key=x.kind+'|'+x.model
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(x)
 }
 return [...groups.values()].map(rows=>{
  const {model,kind}=rows[0]
  if(!health.has(model)){
   let ready=false
   try{const h=JSON.parse(readFileSync(join(directory37,'health-'+digest(model)+'.json'),'utf8'))
    ready=h.id===model&&Number.isSafeInteger(h.at)&&h.at<=now&&now-h.at<=86400000&&h.status===200&&h.until<=now&&catalog.has(model)
   }catch{}
   health.set(model,ready)
  }
  rows.sort((a,b)=>b.at-a.at)
  const recent=rows.slice(0,5),prior=rows.slice(5,10)
  const hits=a=>a.filter(x=>x.ok).length
  const drop=prior.length===5&&hits(prior)-hits(recent)>=2,warning=trend(rows)
  const g=grade27(rows,availability23(model),now)
  return {kind,model,n:g.n,hits:g.hits,ms:Math.round(g.ms),successMs:rows.slice(0,100).reduce((n,x)=>n+(x.ok?x.ms:0),0),score:g.score,drop,warning,ready:health.get(model)&&g.trusted&&!warning&&g.hits/g.n>=.6}
 }).sort((a,b)=>b.score-a.score||b.n-a.n||a.model.localeCompare(b.model))
}
function scores(){if(scoreCache&&Date.now()-scoreAt<30000)return scoreCache;scoreAt=Date.now()
 try{
 const rows=cachedChecks
 const groups=new Map()
 for(const x of rows){
 if(x.cost!==0||x.status!==200||typeof x.ok!=='boolean'||x.at>Date.now()||!(Date.now()-x.at<2592000000))continue
 const label=({math:'Math',code:'Code',text:'Text',media:'Media',tools:'Tools',data:'Data',research:'Research',writing:'Writing',analysis:'Analysis'})[x.kind]
 const key=x.kind+'|'+x.model
 const a=groups.get(key)||{key:label+' · '+pretty(x.model),rows:[]};a.rows.push(x);groups.set(key,a)
 }
 return scoreCache=[...groups.values()].map(a=>{const v=grade27(a.rows,availability23(a.rows[0].model));return {...v,key:a.key,model:a.rows[0].model}}).sort((a,b)=>Number(a.paused===true)-Number(b.paused===true)||Number(b.trusted)-Number(a.trusted)||b.score-a.score||b.n-a.n||a.model.localeCompare(b.model)).map(a=>a.key+'    '+a.hits+'/'+a.n+' · Score '+Math.round(100*a.score)+'/100|'+Math.round(100*a.hits/a.n)+'% correct · '+(a.ms/1000).toFixed(1)+'s · '+a.availability+' · '+a.age+'d · $0'+(a.trusted?'':' · limited'))
 }catch{return []}
}
function pretty(m){return !m||m==='—'?'No active model':m.split('/').pop().replace(':free','').replace('nemotron-3.5-lightning','Lightning').replace('nemotron-3.5-super-vl','Super VL').replace('nemotron-3-nano-omni-30b-a3b-reasoning','Nano Omni').replace('nemotron-3-ultra-550b-a55b','Ultra')}
const releaseAdapter=new URL('../adapter.mjs',import.meta.url)
let expectedHash,setupCache,setupAt=0
function googleCatalog(){
 const read=name=>{try{return JSON.parse(readFileSync(join(directory37,name+'.json'),'utf8'))}catch{return null}}
 const snap=read('google-catalog'),grant=read('google-free'),now=Date.now()
 if(!Array.isArray(snap?.models)||!Number.isSafeInteger(snap.at)||snap.at>now)return null
 const fresh=at=>Number.isSafeInteger(at)&&at<=now&&now-at<86400000
 return {at:snap.at,active:grant?.tier==='free'&&fresh(grant.at)&&fresh(snap.at),
 models:snap.models.filter(m=>typeof m?.id==='string'&&/^gemini-[a-z0-9.-]{1,70}$/.test(m.id)).slice(0,80).map(m=>{
 const x=m.eligible||m.id==='gemini-2.5-flash-lite'?read('google-'+m.id):null
 return {id:m.id,eligible:m.eligible===true,context:Number.isSafeInteger(m.context)?m.context:null,output:Number.isSafeInteger(m.output)?m.output:null,input:Array.isArray(m.input)?m.input.filter(v=>['text','audio','video','image','pdf'].includes(v)):[],tools:m.tools===true,status:fresh(x?.at)?x.status:null,direct:fresh(x?.at)&&x.direct===true&&x.status===200,limited:x?.status===429&&x.retryAt>now}
 }).sort((a,b)=>Number(b.eligible)-Number(a.eligible)||a.id.localeCompare(b.id))}
}
function setupState(force){
 const now=Date.now()
 if(!force&&setupCache&&now>=setupAt&&now-setupAt<2000)return {...setupCache,results:cachedChecks.length}
 const path=join(process.env.OPENCODE_CONFIG_DIR||join(process.env.XDG_CONFIG_HOME||join(homedir(),'.config'),'opencode'),'plugins','model-route-doctor.js')
 let adapter='missing',prices='unknown',count=0
 try{
  const stat=fs.lstatSync(path)
  adapter='different'
  if(stat.isFile()&&stat.size<1048576){
   expectedHash??=digest(readFileSync(releaseAdapter))
   if(expectedHash===digest(readFileSync(path)))adapter='matched'
  }
 }catch(e){if(e.code!=='ENOENT')adapter='unreadable'}
 try{
  const p=JSON.parse(readFileSync(join(directory37,'prices42.json'),'utf8'))
  const age=Date.now()-p.at
  count=Array.isArray(p.free)?p.free.length:0
  prices=!Number.isSafeInteger(p.at)||age<0||age>300000?'stale':count?'recent':'failed'
 }catch{}
 setupAt=now
 const cli=!!process.env.APPDATA&&fs.existsSync(join(process.env.APPDATA,'npm/node_modules/@opencode/cli/bin/opencode.exe'))
 return setupCache={cli,adapter,prices,count,installed:adapter==='matched',seen:prices==='recent',results:cachedChecks.length}
}
let cachedChecks=[],cachedHealth=[],cacheTime=0
function policy28(c){
 const mode=c.spendMode??'free'
 if(!['free','balanced','quality'].includes(mode))throw Error('Invalid budget mode')
 const limits=[c.dayCents??0,c.monthCents??0]
 if(limits.some(n=>!Number.isSafeInteger(n)||n<0||n>100000000))throw Error('Invalid USD limits')
 return {mode,day:limits[0]*10000,month:limits[1]*10000}
}
function period28(now){const d=new Date(now);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function ledger28(dir,day){
 const file=join(dir,'spend-'+day.slice(0,7)+'.json')
 let db
 try{db=JSON.parse(readFileSync(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;db={version:1,rows:[]}}
 if(db?.version!==1||!Array.isArray(db.rows)||db.rows.some(r=>!r||typeof r.day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(r.day)||r.day.slice(0,7)!==day.slice(0,7)||typeof r.route!=='string'||!['actual','hold','unknown'].includes(r.type)||![r.amount,r.count].every(n=>Number.isSafeInteger(n)&&n>=0)||r.count<1))throw Error('Invalid usage ledger')
 return {file,rows:db.rows}
}
function totals28(rows,day){
 const a={day:0,month:0,held:0,heldDay:0,unknown:0,count:0}
 for(const r of rows){
 if(r.type==='unknown'){a.unknown+=r.count;continue}
 const k=r.type==='hold'?'held':'month'
 const used=k==="held"?Math.max(0,r.amount-(rows.find(x=>x.type==="actual"&&x.route===r.route&&x.day===r.day)?.amount||0)):r.amount;a[k]+=used;if(r.day===day)a[k==='held'?'heldDay':'day']+=used
 if(k==='month')a.count+=r.count
 }
 if(!Object.values(a).every(Number.isSafeInteger))throw Error('Usage overflow')
 return a
}
function threshold28(amount,limit){return !limit?0:amount>=limit?100:amount*10>=limit*9?90:amount*10>=limit*8?80:0}
let cache28
function usage28(){
 const now=Date.now()
 if(cache28&&now>=cache28.at&&now-cache28.at<3000)return cache28
 try{
 const dir=resolve(directory37),day=period28(now)
 let cfg={}
 try{cfg=JSON.parse(readFileSync(join(dir,'profiles.json'),'utf8').replace(/^\uFEFF/,''))}catch(e){if(e.code!=='ENOENT')throw e}
 const p=policy28(cfg),{rows,file}=ledger28(dir,day),a=totals28(rows,day)
 const usd=n=>'$'+(n/1e6).toFixed(n%10000?6:2)
 const show=(name,spent,held,max)=>name+'  '+usd(spent)+' / '+usd(max)+(held?' · reserved '+usd(held):'')
 const level=Math.max(threshold28(a.day+a.heldDay,p.day),threshold28(a.month+a.held,p.month))
 const alert=level?'Budget '+level+'%'+(level===100?' · closed':''):''
 const sums=new Map()
 for(const r of rows)if(r.type==='actual'){const s=sums.get(r.route)||{n:0,cost:0};s.n+=r.count;s.cost+=r.amount;sums.set(r.route,s)}
 const lines=[({free:'Free only',balanced:'Balanced',quality:'Quality'})[p.mode]+' · '+day.slice(0,7)+' · USD',show('Today',a.day,a.heldDay,p.day),show('Month',a.month,a.held,p.month),alert,fs.existsSync(file)?a.count+' priced responses · '+a.unknown+' unknown':'No cost records yet · restart OpenCode',...[...sums].sort((a,b)=>b[1].cost-a[1].cost).map(([id,v])=>id+' · '+v.n+' × total '+usd(v.cost))].filter(Boolean)
 return cache28={at:now,lines,alert}
 }catch{return {lines:['Usage unavailable · check local ledger and settings'],alert:'Check budget'}}
}
let generation14=0,reading14=false
function invalidate14(){
 generation14++;cacheTime=0;scoreAt=0;adviceCache=null;
}
let pending14
function notify(){
 if(closed)return
 const message={revision}
 if(published===revision&&current.tabs.length<=8){
  const frame={...current,at:Date.now()}
  if(Buffer.byteLength(JSON.stringify(frame))<48000)message.frame=frame
 }
 try{orca.panels.post?.('recordsChanged',message)?.catch?.(()=>{})}catch{}
}
function refresh14(dir){
 if(!pending14)pending14=load14(dir).finally(()=>{pending14=null;if(!closed&&!cacheTime)void refresh14(dir)})
 return pending14
}
async function load14(dir){
 if(closed||reading14||cacheTime&&Date.now()>=cacheTime&&Date.now()-cacheTime<5000)return
 reading14=true
 const epoch=generation14,items=[],health=[]
 const read14=async name=>JSON.parse(await fs.promises.readFile(join(dir,name),'utf8'))
 try{
  try{items.push(...await read14('ratings.json'))}catch{}
  for(const name of await fs.promises.readdir(dir)){
   if(closed||generation14!==epoch)return
   if(!/^(verified|health)-[a-f0-9]{64}\.json$/.test(name))continue
   try{
    const x=await read14(name)
    if(name.startsWith('verified-')){
     if('verified-'+x.id+'.json'===name&&Number.isFinite(x.ms)&&x.at>Date.now()-2592000000)items.push(x)
    }else health.push(pretty(x.id)+' · '+(x.until>Date.now()?'cooldown until '+new Date(x.until).toLocaleTimeString('en-US'):x.until?'check needed':'HTTP '+x.status+' in '+new Date(x.at).toLocaleTimeString('en-US')))
   }catch{}
  }
  if(closed||epoch!==generation14)return
  cachedChecks=eligible(items.filter(x=>x&&(!['code','tools'].includes(x.kind)||(x.source==='runner'&&x.verified===true&&x.boundary==='PASS'))));cachedHealth=health;cacheTime=Date.now();scoreAt=0;scoreCache=null;
  
 }catch{if(epoch===generation14)cacheTime=Date.now()}
 finally{reading14=false;}
}
function threshold(){
 try{const cfg=JSON.parse(readFileSync(resolve(directory37,'profiles.json'),'utf8').replace(/^\uFEFF/,''));if([5,10,15,20,25,30].includes(cfg.warningPercent))return cfg.warningPercent}catch{}
 return 10
}
function quotaLabel(){
 try{
 const q=liveFile('daily.json')
 if(!q)return {label:'—/—',at:'no data'}
 const age=Date.now()-q.at
 if([q.remaining,q.limit,q.at].every(Number.isSafeInteger)&&age>=0&&q.limit>0&&q.remaining>=0&&q.remaining<=q.limit&&age<86400000&&new Date(q.at).toISOString().slice(0,10)===new Date().toISOString().slice(0,10))
 return {hint:age>120000?"Stale forecast":q.hint,label:(age>120000?'~':q.remaining<=q.limit*threshold()/100?'!':'')+q.remaining+'/'+q.limit,at:q.at}
 }catch{}
 return {label:'—/—',at:'no data'}
}

let queuedStatus,writingStatus=false
async function publishStatus(payload,key){
 queuedStatus={payload,key}
 if(writingStatus)return
 writingStatus=true
 try{
  while(queuedStatus&&!closed){
   const job=queuedStatus;queuedStatus=null
   if(job.key===last)continue
   try{await orca.host.call('statusBar.update',job.payload);last=job.key}catch{last=''}
  }
 }finally{writingStatus=false}
}
let published=0, closed=false, revision=0, pending, last='', timer
const empty=()=>({tabs:[],alerts:[],status:'Waiting',q:{label:'—/—'},integration:{providers:[]}})
let current=empty()
const recentFiles=new Map()
function liveFile(name){
 const now=Date.now(),prev=recentFiles.get(name)
 if(prev&&now>=prev.at&&now-prev.at<1000)return prev.value
 let value=null
 try{value=JSON.parse(readFileSync(join(directory37,name),'utf8'))}catch{}
 if(recentFiles.size>=128)recentFiles.clear()
 recentFiles.set(name,{at:now,value})
 return value
}
let confirmed=null,hostEpoch=0
async function collect(){
 const epoch=hostEpoch
 const context=await orca.host.call('workspace.readContext',{})
 if(!context?.workspaceId){confirmed=null;return empty()}
 const {agents}=await orca.host.call('agents.list',{workspaceId:context.workspaceId})
 const after=await orca.host.call('workspace.readContext',{})
 if(epoch!==hostEpoch||after?.workspaceId!==context.workspaceId||JSON.stringify(after.terminals)!==JSON.stringify(context.terminals)){confirmed=null;return empty()}
 confirmed={context,agents,at:Date.now()}
 return assemble(context,agents)
}
function assemble(context,agents){
 const allowed=new Set(context.terminals.map(t=>t.id))
 const byTerminal=new Map()
 for(const a of agents){
  if(!a.terminalId||!allowed.has(a.terminalId)||!/^ses_[a-z0-9]+$/i.test(a.sessionId))continue
  byTerminal.set(a.terminalId,byTerminal.has(a.terminalId)?null:a)
 }
 for(const t of context.terminals){
  if(byTerminal.has(t.id)||!/^term_[a-z0-9-]{8,100}$/i.test(t.id))continue
  try{
   const link=liveFile('terminal-'+digest(t.id)+'.json')
   if(!link||!/^[a-f0-9]{64}$/.test(link.key)||!Number.isSafeInteger(link.timestamp)||link.timestamp>Date.now()||Date.now()-link.timestamp>86400000)continue
   const record=liveFile(link.key+'.json')
   if(!record||record.timestamp!==link.timestamp||record.ambiguous)continue
   byTerminal.set(t.id,{terminalId:t.id,title:(!t.title||/[\\/]/.test(t.title)?'Terminal':t.title.slice(0,64))+' · '+t.id.slice(-6),localRecord:record,localKey:link.key})
  }catch{}
 }
 const tabs=[]
 for(const a of byTerminal.values()){
  if(!a)continue
  const d=a.localRecord||liveFile(digest(a.sessionId)+'.json')
  const id=typeof d?.model==='string'&&/^[a-z0-9._-]+\/[a-z0-9._:/-]{1,160}$/i.test(d.model)&&Number.isFinite(d.timestamp)&&!d.ambiguous?d.model:'—'
  const events=Array.isArray(d?.history)?d.history.slice(-20).filter(Boolean).map(({timestamp,requested,model,status,reason,cost,mode,provider,ambiguous})=>({timestamp,requested,model,status,reason,cost,mode,provider,ambiguous})):[]
  tabs.push({recorded:!!a.localRecord,key:digest(JSON.stringify([context.workspaceId,a.terminalId,a.localKey||a.sessionId])),ambiguous:!!d?.ambiguous,title:String(a.title||'OpenCode').slice(0,80),model:id,time:d?.timestamp,status:d?.status,provider:String(d?.provider||'Unknown'),events})
 }
 const q=quotaLabel(),integration=connections29(tabs,q),alerts=[...integration.flags]
 if([...byTerminal.values()].includes(null))alerts.unshift('Multiple session records for one terminal. Uncertain matches are hidden.')
 if(tabs.length>1)alerts.push('Open Sessions to compare responses. The SDK does not report tab focus.')
 if(q.label.startsWith('!'))alerts.push('Free quota running low')
 const status=tabs.length===1?'One session':tabs.length+' sessions'
 return {scope:digest(context.workspaceId),agents:agents.length,terminals:allowed.size,tabs,q,integration,alerts,status}
}
async function drain(){
 while(!closed){
  const ticket=revision
  let frame
  try{frame=await collect()}catch{confirmed=null;frame={...empty(),status:'Workspace unavailable'}}
  if(closed)return
  if(ticket!==revision)continue
  published=ticket;current=frame
  const only=frame.tabs.length===1?frame.tabs[0]:null
  const text=(only?.model&&only.model!=='—'?pretty(only.model):frame.tabs.length?frame.status:'Models').slice(0,32)
  const tooltip=[frame.status,only?.model,only?.status?'HTTP '+only.status:'',frame.integration.hasQuota?'OpenRouter · '+frame.q.label:'','Refresh · see Models panel'].filter(Boolean).join('\n').slice(0,256)
  if(writingStatus||last!==JSON.stringify([text,tooltip])){
   void publishStatus({id:'actual',text,tooltip,icon:'activity',tone:only?.status>=400?'danger':only?.status===200?'success':'neutral'},JSON.stringify([text,tooltip]))
  }
  if(ticket===revision)return
 }
}
function refresh(){
 if(!pending)pending=drain().finally(()=>{pending=null})
 return pending
}
function changed(){
 hostEpoch++;confirmed=null;clearTimeout(timer);timer=null
 scheduleChange()
}
function scheduleChange(){
 if(closed)return
 revision++;current=empty()
 if(!timer)timer=setTimeout(()=>{
  timer=null
  if(closed)return
  void refresh().then(notify)
 },0)
}
orca.commands.register('models.open',async()=>{invalidate14();cache28=null;await refresh()})
const dispatch=dispatcher()
orca.panels.handle('autoText',input=>dispatch(input))
orca.panels.handle('snapshot',async input=>{
 if(!input?.refresh&&input?.since===revision&&published===revision&&!pending)return {unchanged:true}
 if(input?.refresh){recentFiles.clear();invalidate14();cache28=null}
 if(!input?.refresh){
  if(published!==revision||pending||!input?.live)await refresh()
  if(!cacheTime||Date.now()-cacheTime>=5000){
   if(!pending14)void refresh14(directory37).then(()=>{
    if(!closed&&cacheTime){
     // A metadata change does not invalidate terminal membership.
     try{orca.panels.post?.('recordsChanged',{metadata:true})?.catch?.(()=>{})}catch{}
    }
   })
  }
 }else await Promise.all([refresh(),refresh14(directory37)])
 return JSON.parse(JSON.stringify({...current,impact:impact(),google:googleCatalog(),revision:published,insights:insights(),setup:setupState(input?.refresh),scores:scores(),usage:usage28().lines,at:Date.now()}))
})
const subs=['workspace.changed','agent.status.changed'].map(n=>orca.events.on(n,changed))
let watcher,metadataTimer,warmTimer
// Refresh membership while the adapter is resolving a route, before the answer arrives.
function warmMembership(){
 if(warmTimer||closed)return
 const end=Date.now()+45000
 const step=()=>{
  warmTimer=null
  if(closed||Date.now()>=end)return
  if(!confirmed||Date.now()-confirmed.at>=1200)void refresh()
  warmTimer=setTimeout(step,900)
  warmTimer.unref?.()
 }
 step()
}
function scheduleMetadata(){
 invalidate14();setupAt=0
 clearTimeout(metadataTimer)
 metadataTimer=setTimeout(()=>{
  if(closed)return
  try{orca.panels.post?.('recordsChanged',{metadata:true})?.catch?.(()=>{})}catch{}
 },150)
}
try{
 watcher=fs.watch(directory37,{persistent:false},(_event,name)=>{
  if(closed||!name||!name.endsWith('.json'))return
  recentFiles.delete(name);cache28=null
  if(name==='prices42.json'||name==='routes.json')warmMembership()
  if(/^(health-|verified-|google-|prices42|impact|ratings|daily|usage)/.test(name))scheduleMetadata()
  if(/^(terminal-)?[a-f0-9]{64}\.json$/.test(name)){
   if(!name.startsWith('terminal-')&&confirmed&&confirmed.agents.length===0){
    // The adapter atomically replaces the terminal link after the record.
    // Avoid reloading the old link while its replacement is being written.
    if(!timer)timer=setTimeout(()=>{timer=null;if(!closed)void refresh().then(notify)},16)
    return
   }
   // Use only a recently confirmed membership, cleared on any host event.
   if(name.startsWith('terminal-')&&confirmed&&Date.now()>=confirmed.at&&Date.now()-confirmed.at<2500&&confirmed.context.terminals.some(t=>'terminal-'+digest(t.id)+'.json'===name)){
    try{
     const frame=assemble(confirmed.context,confirmed.agents)
     if(frame.tabs.some(t=>t.recorded)){
      clearTimeout(timer);timer=null
      current=frame;published=++revision;notify()
      if(!timer)timer=setTimeout(()=>{timer=null;if(!closed)void refresh()},0)
      return
     }
    }catch{confirmed=null}
   }
   clearTimeout(timer);timer=null
   scheduleChange()
  }
 })
 watcher.on('error',()=>watcher.close())
}catch{}
const interval=setInterval(refresh,5000)
void refresh()
interval.unref?.();stop39=()=>{closed=true;watcher?.close();clearTimeout(metadataTimer);clearTimeout(timer);clearInterval(interval);for(const s of subs)s?.dispose?.()}
 return stop39
}
