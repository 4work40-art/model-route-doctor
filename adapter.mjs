import {readFileSync,readdirSync} from 'node:fs'
function verifiedRows(dir){
 const items=[]
 try{items.push(...JSON.parse(readFileSync(join(dir,'ratings.json'),'utf8')))}catch{}
 try{for(const name of readdirSync(dir).filter(n=>/^verified-[a-f0-9]{64}\.json$/.test(n))){try{const x=JSON.parse(readFileSync(join(dir,name),'utf8'));if('verified-'+x.id+'.json'===name&&Number.isFinite(x.ms)&&x.at>Date.now()-2592000000)items.push(x)}catch{}}}catch{}
 return eligible(items)
}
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
 return Array.from(seen.values(),v=>v.x).filter(x=>{if(!x||x.cost!==0||x.status!==200||typeof x.ok!=='boolean'||!Number.isFinite(x.ms)||x.ms<0||!Number.isSafeInteger(x.at)||x.at>Date.now()||Date.now()-x.at>=2592000000||!/^[-a-z0-9._]+\/[-a-z0-9._]+:free$/i.test(x.model)||!['math','text','code','media','tools','data'].includes(x.kind))return false
 return !bad.has(x.id)&&x.verified!==false&&x.boundary!==false&&(!x.boundary||x.boundary==='PASS')}).map(x=>x.source==='json-sort'?{...x,kind:'data'}:x)
}
function expected(b){
 const m=b.messages?.at(-1);if(m?.role!=='user')return
 const s=typeof m.content==='string'?m.content:Array.isArray(m.content)&&m.content.length===1?m.content[0]?.text:''
 if(typeof s!=='string')return
 const input=s.trim()
 const exact=input.match(/^(?:reply only|ответь только)\s+([\p{L}\p{N}_.-]{1,48})$/iu)
 if(exact&& !/^(ok|yes|no|number|integer|числом)$/i.test(exact[1]))return {kind:'text',value:exact[1],source:'exact'}
 const sort=input.match(/^(?:sort ascending|отсортируй по возрастанию):\s*(\d{1,6}(?:,\s*\d{1,6}){1,49})\.\s*(?:json array only|только массив json)\.?$/iu)
 if(sort)return {kind:'data',value:JSON.stringify(sort[1].split(',').map(Number).sort((a,b)=>a-b)),source:'json-sort'}
 const total=input.match(/^(?:sum amounts|сумма платежей):\s*(\d{1,7}(?:,\s*\d{1,7}){1,49})\.\s*(?:only number|только число)\.?$/iu)
 if(total)return {kind:'data',source:'sum',value:String(total[1].split(',').reduce((s,n)=>s+Number(n),0))}
 const stock=input.match(/^(?:inventory|остаток):\s*(\d{1,6})\s*[x×*]\s*(\d{1,6})\s*-\s*(\d{1,6})\.\s*(?:only number|только число)\.?$/iu)
 if(stock)return {kind:'math',source:'inventory',value:String(Number(stock[1])*Number(stock[2])-Number(stock[3]))}
 const pct=input.match(/^(?:calculate|вычисли)\s+(\d{1,5})%\s+(?:of|от)\s+(\d{1,6})[. ]+\s*(?:only number|только число)\.?$/iu)
 if(pct)return {kind:'math',value:String(+pct[1]*+pct[2]/100),source:'percent'}
 const match=s?.trim().match(/^(?:(?:calculate|вычисли|посчитай)\s*:?\s*)?(\d{1,6})\s*([+*×-])\s*(\d{1,6})\s*[?.]?\s*(?:reply only (?:with )?(?:the )?(?:integer|number)|только число|ответь только числом)\.?$/iu)
 if(!match)return
 const [,a,op,c]=match
 return {kind:'math',source:'arithmetic',value:String(op==='+'?+a + +c:op==='-'?a-c:a*c)}
}
async function observeAnswer(response,check,session){
 const reader=response.body.getReader(),decode=new TextDecoder()
 let raw='',size=0
 const timer=setTimeout(()=>reader.cancel().catch(()=>{}),60000)
 try{
 for(;;){const {value,done}=await reader.read();if(done)break
 if((size+=value.length)>131072)return
 raw+=decode.decode(value,{stream:true})}
 let model='',out='',cost,finish='',id=''
 for(const line of raw.split('\n')){
 const s=line.replace(/^data:\s*/,'').trim();if(!s.startsWith('{'))continue
 const x=JSON.parse(s),c=x.choices?.[0]
 if(x.model){if(model&&model!==x.model)return;model=x.model}
 if(x.id)id=x.id
 if(c?.delta?.tool_calls||c?.message?.tool_calls)return
 out+=c?.delta?.content||c?.message?.content||''
 if(c?.finish_reason)finish=c.finish_reason
 if(x.usage?.cost!==undefined)cost=x.usage.cost
 }
 if(check.ambiguous||!id||cost!==0||finish!=='stop'||!out.trim()||!(/^[a-z0-9._-]+\/[a-z0-9._-]+:free$/i.test(model)))return
 if(check.sent!=='openrouter/free'&&check.sent!==model)return
 const key=createHash('sha256').update(session+'|'+id).digest('hex')
 let answer=out.trim()
 if(check.expected.source==='json-sort'){try{answer=JSON.stringify(JSON.parse(answer))}catch{}}
 const row={id:key,at:Date.now(),model,ms:Date.now()-check.start,kind:check.expected.kind,source:check.expected.source,status:200,cost:0,ok:answer===check.expected.value}
 await mkdir(DIR,{recursive:true})
 await writeFile(join(DIR,'verified-'+key+'.json'),JSON.stringify(row),{flag:'wx',mode:0o600})
 }finally{clearTimeout(timer);reader.cancel().catch(()=>{})}
}
import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';

import {homedir} from 'node:os';import {randomUUID} from 'node:crypto';const HOME=homedir();
const profile37=process.env.MRD_PROFILE_ID??''
if(profile37!==''&&!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(profile37))throw Error('Invalid MRD_PROFILE_ID')
const root37=join(homedir(),'.model-route-doctor')
const directory37=profile37?join(root37,'profiles','p-'+profile37):root37
const DIR = directory37;

let daily=null,quotaAt=0,quotaPending
function forecast(q,prev){
 let samples=prev?.limit===q.limit&&Array.isArray(prev.samples)?prev.samples.filter(x=>Number.isSafeInteger(x?.at)&&Number.isSafeInteger(x.remaining)&&x.remaining<=q.limit&&x.remaining>=q.remaining&&x.at<=q.at&&q.at-x.at<=21600000&&Math.floor(x.at/86400000)===Math.floor(q.at/86400000)):[]
 if(prev?.remaining<q.remaining||prev?.at>q.at)samples=[]
 if(!samples.length||q.at-samples.at(-1).at>=60000)samples.push({at:q.at,remaining:q.remaining})
 const first=samples[0],dt=q.at-first.at,p=q.remaining/q.limit
 const rate=dt>=600000&&samples.length>=3?(first.remaining-q.remaining)*3600000/dt:0
 return {...q,samples:samples.slice(-361),hint:(p<.05?'Fallback':p<.15?'Minimum':p<.30?'Economy':'Normal')+' · '+(rate>0?rate.toFixed(1)+'/h · ≈ '+(q.remaining/rate).toFixed(1)+' h':'limited data')}
}
async function quota(auth){
 if(!auth?.startsWith('Bearer '))return
 if(quotaPending)return quotaPending
 if(Date.now()-quotaAt<1000)return
 quotaAt=Date.now();daily=null
 quotaPending=(async()=>{
 try{
 const q=await mrdGet('https://openrouter.ai/api/v1/key',{headers:{Authorization:auth},redirect:'error',signal:AbortSignal.timeout(3500),cache:'no-store'})
 if(!q.ok)return
 const d=(await q.json())?.data?.free_model_daily_requests
 if(d&&[d.remaining,d.limit].every(n=>Number.isSafeInteger(n)&&n>=0)&&d.remaining<=d.limit)daily={limit:d.limit,remaining:d.remaining,at:Date.now()}
 if(daily){
 await mkdir(DIR,{recursive:true})
 const p=join(DIR,'daily.json'),tmp=p+randomUUID()+'.tmp'
 let prev;try{prev=JSON.parse(readFileSync(p,'utf8'))}catch{}
 if(!prev?.backfilled){
  try{
   const past=readdirSync(DIR).filter(n=>/^[0-9a-f]{64}\.json$/.test(n)).slice(-256).map(n=>{try{return JSON.parse(readFileSync(join(DIR,n),'utf8')).daily}catch{}}).filter(x=>x&&x.limit===daily.limit&&Number.isSafeInteger(x.remaining)&&x.remaining>=0&&x.remaining<=x.limit&&Number.isSafeInteger(x.at)&&x.at<=daily.at&&daily.at-x.at<21600000).sort((a,b)=>a.at-b.at)
   if(past.length>=3)prev=past.reduce((p,x)=>forecast({at:x.at,remaining:x.remaining,limit:x.limit},p),undefined)
  }catch{}
 }
 const full=forecast(daily,prev);full.backfilled=true;daily.hint=full.hint
 await writeFile(tmp,JSON.stringify(full),{flag:'wx',mode:0o600})
 await rename(tmp,p)
 }
 }catch{}
 })().finally(()=>{quotaPending=null})
 return quotaPending
}
function parseRateLimitHeaders(headers){
 const number=k=>{const s=headers?.get(k);return typeof s==='string'&&/^\d{1,15}$/.test(s)?Number(s):null}
 const remaining=number('x-ratelimit-remaining'),limit=number('x-ratelimit-limit')
 return limit!==null&&remaining>limit?{remaining:null,limit:null}:{remaining,limit}
}
function evidence(prev,model,timestamp,response,id,alt,best,provider="openrouter",details={}){
 const requested=typeof id==='string'&&/^[a-z0-9._-]+\/[a-z0-9._:-]{1,120}(?:\/[a-z0-9._:-]{1,80})?$/i.test(id)?id:null
 const status=response?.status??null
 const state=status===429?'rate-limited':!status?'unknown':status>=400?'error':model?'answered':'unconfirmed'
 const event={...details,provider,timestamp,requested,model,status,state,reason:process.env.MRD_AUTO_ROUTE?('Auto · '+(['math','text','probe','tools'].includes(process.env.MRD_AUTO_KIND)?process.env.MRD_AUTO_KIND:'text')+' · '+provider):best&&model===best.id?("Auto · "+best.profile+(best.trusted?" · ":" · limited data · ")+best.hits+"/"+best.n+" · "+(best.n?Math.round(best.ms)+" ms":"no samples")):requested&&model&&requested!==model?(alt===model?'Fallback OpenRouter · exact cause unavailable':'unknown'):model&&prev?.model&&prev.model!==model&&prev.requested!==requested?'Requested model changed':null}
 const history=Array.isArray(prev?.history)?prev.history.slice(-19):[]
 return {...event,daily,...parseRateLimitHeaders(response?.headers),history:[...history,event]}
}
const writes24=new Map()
function serial24(id,fn){
 const job=(writes24.get(id)||Promise.resolve()).catch(()=>{}).then(fn)
 writes24.set(id,job)
 const clear=()=>{if(writes24.get(id)===job)writes24.delete(id)}
 job.then(clear,clear);return job
}
async function finish24(response,sessionID,token,check,provider28,model28,at28){
 const reader=response.body?.getReader()
 if(!reader)return
 let text='',bytes=0,stopped=false
 const decoder=new TextDecoder(),timeout=setTimeout(()=>{stopped=true;reader.cancel().catch(()=>{})},45000)
 try{
 for(;;){const {value,done}=await reader.read();if(done)break
 if((bytes+=value.length)>131072)return
 text+=decoder.decode(value,{stream:true})}
 if(stopped)return
 let answer='',cost=null,finish='',tools=false,host=null,seen=false
 for(const line of text.split('\n')){
 const s=line.replace(/^data:\s*/,'').trim()
 if(!s.startsWith('{'))continue
 const frame=JSON.parse(s),c=frame.choices?.[0]
 if(typeof frame.provider==='string'&&/^[a-z0-9 ._-]{1,50}$/i.test(frame.provider))host=frame.provider
 if(Number.isFinite(frame.usage?.cost)&&frame.usage.cost>=0)cost=frame.usage.cost
 if(!c)continue
 seen=true;const part=c.delta||c.message||{}
 if(part.tool_calls?.length)tools=true
 if(typeof part.content==='string')answer+=part.content
 if(c.finish_reason)finish=c.finish_reason
 }
 if(check?.source==="json-sort"){try{answer=JSON.stringify(JSON.parse(answer))}catch{}} const result=tools?'tools':!seen||finish!=='stop'?'unknown':!answer.trim()?'empty':check?answer.trim()===check.value?'verified':'wrong':'text'
 await record28(provider28,model28,at28,cost).catch(()=>{console.warn('MRD cost record unavailable')})
 await serial24(sessionID,async()=>{
 const f=join(DIR,createHash('sha256').update(sessionID).digest('hex')+'.json')
 const row=JSON.parse(await readFile(f,'utf8'))
 if(row.token!==token||row.history.at(-1)?.token!==token)return
 const patch={result,cost,host}
 Object.assign(row,patch);Object.assign(row.history.at(-1),patch)
 const tmp=f+randomUUID()+'.tmp'
 await writeFile(tmp,JSON.stringify(row),{flag:'wx',mode:0o600});await rename(tmp,f)
 })
 }finally{clearTimeout(timeout);reader.cancel().catch(()=>{})}
}
function save(model,timestamp,sessionID,response,id,alt,best,provider,details={}){
 const {check,...safe}=details,token=randomUUID()
 const retry=response?.headers?.get('retry-after')
 const delta=/^\d{1,8}$/.test(retry||'')?Number(retry)*1000:Date.parse(retry)-timestamp
 const retryAt=response.status===429&&delta>0&&Number.isFinite(delta)?timestamp+delta:null
 const copy=response?.ok&&response.body?response.clone():null
 return serial24(sessionID,()=>write24(model,timestamp,sessionID,response,id,alt,best,provider,{...safe,token,retryAt})).then(()=>{
 if(copy)finish24(copy,sessionID,token,check,provider||'openrouter',model||id,timestamp).catch(()=>{})
 })
}
async function write24(model, timestamp, sessionID,response,id,alt,best,provider,details) {
  if (typeof sessionID !== 'string' || !sessionID.length) throw new Error('invalid sessionID');
  await mkdir(DIR, { recursive: true });
  const key = createHash('sha256').update(sessionID).digest('hex');
  const p = join(DIR, `${key}.json`);
  const tmp = p + randomUUID()+'.tmp';
  let prev
  try{prev=JSON.parse(await readFile(p,'utf8'))}catch{}
  if(prev?.timestamp>timestamp)return
  await writeFile(tmp, JSON.stringify(evidence(prev,model,timestamp,response,id,alt,best,provider,details)),{flag:'wx',mode:0o600});
  await rename(tmp, p);
  const terminal=process.env.ORCA_TERMINAL_HANDLE
  if(/^term_[a-z0-9-]{8,100}$/i.test(terminal||'')){
   const dest=join(DIR,'terminal-'+createHash('sha256').update(terminal).digest('hex')+'.json')
   const tmpLink=dest+'.'+randomUUID()+'.tmp'
   await writeFile(tmpLink,JSON.stringify({key,timestamp}),{mode:0o600,flag:'wx'})
   await rename(tmpLink,dest)
  }
}

async function actual(response,external=false,meta={}){
 const r=response.clone().body?.getReader()
 if(!r)return null
 const d=new TextDecoder()
 let s='',size=0
 try{
 while(size<65536){
 const {done,value}=await r.read()
 if(done)break
 size+=value.length
 s+=d.decode(value,{stream:true})
 for(const line of s.split('\n')){
 try{const frame=JSON.parse(line.replace(/^data:\s*/, ''));meta.host=frame.provider;const m=meta.google?(frame.interaction?.model??frame.modelVersion):frame.model
 if(external&&typeof m==='string'&&/^[a-z0-9._:-]+(?:\/[a-z0-9._:-]+)?$/i.test(m))return m
 if(typeof m==='string'&&/^[a-z0-9._-]+\/[a-z0-9._:-]{1,120}$/i.test(m))return m}catch{}
 }
 }
 }finally{r.cancel().catch(()=>{})}
 return null
}
import {writeFileSync,statSync,unlinkSync,mkdirSync,renameSync} from 'node:fs'
const healthPath=id=>join(DIR,'health-'+createHash('sha256').update(id).digest('hex')+'.json')
function concrete32(id){return typeof id==='string'&&/^[a-z0-9._-]+\/[a-z0-9._-]+:free$/i.test(id)}
function health(id){
 try{const x=JSON.parse(readFileSync(healthPath(id),'utf8'));if(x.id===id&&Number.isSafeInteger(x.until)&&Number.isSafeInteger(x.at))return x}catch{}
 return {id,at:0,until:0,pass:0,total:0}
}
function delay(status,header,now){
 const seconds=/^\d{1,10}$/.test(header||'')?Number(header)*1000:Date.parse(header)-now
 return Math.max(1000,Number.isFinite(seconds)&&seconds>0?seconds:status===429?300000:60000)
}
// Prefer a confirmed fallback on the next compatible automatic turn only.
function recover32(ranked,session,now=Date.now()){
 if(!session||ranked.length<2)return ranked
 try{
  const f=join(DIR,createHash('sha256').update(session).digest('hex')+'.json')
  if(statSync(f).size>131072)return ranked
  const x=JSON.parse(readFileSync(f,'utf8'))
  if(x.provider!=='openrouter'||x.requested!=='openrouter/free'||x.mode!=='active'||x.ambiguous||x.status!==200||x.cost!==0||x.result!=='verified'||x.fallback32!==true||!Number.isSafeInteger(x.timestamp)||x.timestamp>now||now-x.timestamp>60000||ranked[0].id!==x.sent)return ranked
  const candidate=ranked.find(m=>m.id===x.model&&m.id!==x.sent&&m.id.endsWith(':free'))
  if(!candidate||health(candidate.id).until)return ranked
  return [{...candidate,profile:'Verified fallback'},...ranked.filter(m=>m!==candidate)]
 }catch{return ranked}
}
function reserve(id,now=Date.now()){
 const h=health(id)
 if(h.until>now)return false
 if(!h.until)return true
 const f=healthPath(id)+'.probe'
 try{if(now-statSync(f).mtimeMs>120000)unlinkSync(f)}catch{}
 try{writeFileSync(f,'',{flag:'wx'});return true}catch{return false}
}
function pausePair(ids,retry,now){
 for(const id of new Set(ids)){
  if(!concrete32(id))continue
  const h=health(id),file=healthPath(id),tmp=file+'.'+randomUUID()
  if(h.at>now)continue
  const until=Math.max(h.until,now+delay(429,retry,now))
  writeFileSync(tmp,JSON.stringify({...h,id,at:now,until,status:429,scope:'pair'}),{flag:'wx',mode:0o600})
  renameSync(tmp,file)
 }
}
function report(id,status,retry,now=Date.now()){
 if(!id?.endsWith(':free')||!(status===200||status===404||status===429||status===408||status>=500))return
 mkdirSync(DIR,{recursive:true})
 const h=health(id),file=healthPath(id),tmp=file+'.'+randomUUID()
 if(h.at>now)return
 const x={id,status,at:now,until:status===200?0:now+delay(status,retry,now),total:h.total+1,pass:h.pass+Number(status===200)}
 writeFileSync(tmp,JSON.stringify(x),{flag:'wx',mode:0o600});renameSync(tmp,file)
 try{unlinkSync(file+'.probe')}catch{}
}
function degraded(rows,now){
 const r=rows.slice().sort((a,b)=>b.at-a.at)
 if(r.length<3||now-r[0].at>=900000)return false
 if(r.slice(0,3).every(x=>!x.ok))return true
 if(r.length<8)return false
 const baseline=r.slice(3,8).map(x=>x.ms).sort((a,b)=>a-b)[2]
 return r.slice(0,3).every(x=>x.ms>Math.max(10000,3*baseline))
}
const strategies={
 quality:['Quality',75,15,5,5],balanced:['Balanced',40,25,20,15],fast:['Speed',20,20,55,5],
 code:['Development',55,25,10,10],review:['Review',55,35,5,5],
 research:['Research',45,20,5,30],media:['Images',45,25,10,20],
 analysis:['Analysis',60,20,10,10],writing:['Writing',35,20,35,10]
}
function validRole(s){return typeof s==='string'&&(s==='auto'||Object.hasOwn(strategies,s))}
function roleFor(e){
 const agent=process.env.MRD_AGENT_ID||e.agent?.name||(typeof e.agent==='string'?e.agent:'')
 let cfg={}
 try{cfg=JSON.parse(readFileSync(join(DIR,'profiles.json'),'utf8').replace(/^\uFEFF/,''))
 if(!cfg||cfg.version!==1||typeof cfg.agents!=='object'||!cfg.agents||Array.isArray(cfg.agents)||!validRole(cfg.default)||!Object.values(cfg.agents).every(validRole))throw Error('Invalid profiles.json')
 }catch(err){if(err.code!=='ENOENT')throw Error('Model Route Doctor: invalid profiles.json')}
 let role=process.env.MRD_PROFILE||(agent&&Object.hasOwn(cfg.agents||{},agent)?cfg.agents[agent]:cfg.default)||'auto'
 if(e.sessionID)try{const k=createHash('sha256').update(e.sessionID).digest('hex');role=readFileSync(join(DIR,'role-'+k+'.txt'),'utf8').trim()}catch(err){if(err.code!=='ENOENT')throw err}
 if(!validRole(role))throw Error('Model Route Doctor: unknown profile')
 const mode=policy28(cfg).mode
 return role==='auto'&&mode!=='free'?mode:role
}
function resolveRole(role,kind,text,tools){
 if(kind==='media')return 'media'
 if(role!=='auto')return role
 if(/review|реценз|ревью|аудит/i.test(text))return 'review'
 if(/research|исслед|источник|сравни/i.test(text))return 'research'
 if(/копирайт|перепиши|письмо|rewrite|copywriting/i.test(text))return 'writing'
 return kind==='math'?'analysis':kind==='code'?'code':tools?'balanced':'fast'
}
function rank(b,allowed,cap,records,role='auto'){
 const mods=new Set(['text']);let text=''
 for(const m of b.messages){
  if(m.role==='user')text=''
  for(const p of Array.isArray(m.content)?m.content:[m.content]){
   if(typeof p==='string'||p?.type==='text'){if(m.role==='user')text+=typeof p==='string'?p:p.text}
   else if(p?.image_url)mods.add('image')
   else if(p?.input_audio)mods.add('audio')
   else if(p?.video_url)mods.add('video')
   else if(p!==null||!m.tool_calls)throw Error('Unknown modality')
  }
 }
 const kind=mods.size>1?'media':b.tools?.length?'tools':expected(b)?.kind||(/javascript|python|typescript|sql|код|функци|debug|programming/i.test(text)?'code':/calculat|percent|вычисл|посчита|процент|сколько|\d+\s*[+*/-]\s*\d+/i.test(text)?'math':'text')
 const bytes=Buffer.byteLength(JSON.stringify([b.messages,b.tools||[]]))
 const roleId=resolveRole(role,kind,text,b.tools?.length)
 const [profile,wq,wr,ws,wc]=strategies[roleId]
 const budget=bytes+Number(b.max_completion_tokens||b.max_tokens||2048)
 const candidates=[]
 for(const id of allowed){
  const c=cap.get(id)
  if(!concrete32(id)||!c||![...mods].every(x=>c.input.includes(x))||!c.output.includes('text')||b.tools?.length&&!c.params.includes('tools')||b.response_format&&!c.params.includes('response_format'))continue
  if(!Number.isFinite(c.context)||c.context<budget||!Number.isFinite(budget))continue
  const rows=records.filter(x=>x.model===id&&x.kind===kind&&x.cost===0&&x.status===200&&typeof x.ok==='boolean'&&x.at<=Date.now()&&Date.now()-x.at<30*86400000)
  if(degraded(rows,Date.now()))continue
  const {n,hits,ms,quality,trusted}=evidence23(rows)
  const h=health(id),reliability=(h.pass+1)/(h.total+2),speed=n?3000/(3000+ms):0.4
  if(roleId==='media'&&mods.size===1&&!c.input.includes('image'))continue
  const fit=roleId==='research'?Math.min(1,c.context/Math.max(131072,budget*2)):Math.min(1,c.context/(budget*2))
  const score=(wq*quality+wr*reliability+ws*speed+wc*fit)/100
  candidates.push({id,kind,profile,n,hits,score,ms,trusted})
 }
 return candidates.sort((a,b)=>b.score-a.score||b.n-a.n||a.ms-b.ms||Number(b.id==='nvidia/nemotron-3.5-lightning:free')-Number(a.id==='nvidia/nemotron-3.5-lightning:free')||a.id.localeCompare(b.id))
}
import {gunzipSync} from 'node:zlib'
const api21={opencode:'https://opencode.ai/inference/openai/v1/chat/completions',groq:'https://api.groq.com/openai/v1/chat/completions',openrouter:'https://openrouter.ai/api/v1/chat/completions'}
function tariff(m){
 if(!Object.hasOwn(api21,m.providerID)||!/^[-a-z0-9._]+(?:\/[-a-z0-9._]+)?$/i.test(m.id)||m.cost?.length!==1)return
 const c=m.cost[0],rates=[c?.input,c?.output,c?.cache?.read,c?.cache?.write]
 if(!rates.every(x=>Number.isFinite(x)&&x>=0)||Object.keys(c).some(x=>!['input','output','cache'].includes(x))||Object.keys(c.cache).some(x=>!['read','write'].includes(x)))return
 if(m.providerID==='opencode'&&m.id.endsWith('-free')&&rates.every(x=>x===0))return {free:true}
 if(m.providerID==='groq'&&c.input>0&&c.output>0&&!/guard|whisper/.test(m.id))return {free:false,context:m.limit?.context??m.limits?.context??m.context_length,input:c.input,output:c.output,read:c.cache.read,write:c.cache.write}
}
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
import {rmdirSync as unlock28} from 'node:fs'
function add28(dir,day,route,type,amount,limits){
 const lock=join(dir,'spend.lock')
 mkdirSync(lock)
 try{
 const {file,rows}=ledger28(dir,day)
 if(type==='hold'){
 const a=totals28(rows,day)
 if(!limits||limits.mode==='free'||!limits.day||!limits.month||amount<=0||a.day+a.heldDay+amount>limits.day||a.month+a.held+amount>limits.month)throw Error('Spending limit reached')
 }
 if(!Number.isSafeInteger(amount)||amount<0)throw Error('Invalid cost')
 const row=rows.find(x=>x.route===route&&x.day===day&&x.type===type)
 if(row){row.count++;row.amount+=amount}else rows.push({day,route,type,amount,count:1})
 totals28(rows,day)
 const tmp=file+'.'+randomUUID()+'.tmp'
 writeFileSync(tmp,JSON.stringify({version:1,rows}),{flag:'wx',mode:0o600,flush:true});renameSync(tmp,file)
 }finally{unlock28(lock)}
}
async function record28(provider,model,at,cost){
 const route=[provider,model].map(v=>typeof v==='string'&&/^[a-z0-9._:/-]{1,160}$/i.test(v)?v:'unknown').join(' · ')
 const known=Number.isFinite(cost)&&cost>=0
 for(let n=0;n<8;n++)try{add28(DIR,period28(at),route,known?'actual':'unknown',known?Math.ceil(cost*1e6):0);return}catch(e){if(e.code!=='EEXIST'||n===7)throw e;await new Promise(r=>setTimeout(r,15*(n+1)))}
}
function bound28(price){
 if(!Number.isSafeInteger(price.context)||price.context<=0||price.context>10000000||!['input','output','read','write'].every(k=>Number.isFinite(price[k])&&price[k]>=0))throw Error('No safe cost bound')
 const amount=Math.ceil(price.context*(price.input+price.output+price.read+price.write))
 if(!Number.isSafeInteger(amount)||amount<=0)throw Error('Missing maximum cost')
 return amount
}
function billing(dir=DIR){
 try{const c=JSON.parse(readFileSync(join(dir,'profiles.json'),'utf8').replace(/^\uFEFF/,''));if(c.version!==1||!['free','paid',undefined].includes(c.billing))throw Error('Invalid tariff');return c}
 catch(err){if(err.code==='ENOENT')return {};throw Error('Invalid billing settings')}
}
function sameQuote(s,p){try{const q=JSON.parse(s);return q.free===false&&q.context===p.context&&['input','output','read','write'].every(k=>Number.isFinite(p[k])&&q[k]===p[k])}catch{return false}}
function approved(c,route,price,session,now=Date.now()){
 return policy28(c).mode!=='free'&&c.billing==='paid'&&c.paidRoute===route&&price&&!price.free&&sameQuote(c.quote,price)&&typeof c.nonce==='string'&&/^[0-9a-f]{32}$/.test(c.nonce)&&Number.isSafeInteger(c.approvedAt)&&now>=c.approvedAt&&now-c.approvedAt<600000&&(!session||c.paidSession===createHash('sha256').update(session).digest('hex'))
}
function claim(c,route,price,e,b,dir=DIR){
 if(!e.sessionID||!approved(c,route,price,e.sessionID)||e.kind!=='primary'||b.models||b.plugins||b.tools?.length||b.n&&b.n!==1||b.web_search_options||!Array.isArray(b.messages)||b.messages.some(m=>typeof m.content!=='string'&&!m.content?.every?.(x=>x.type==='text')))throw Error('Paid request denied')
 const bound=bound28(price)
 writeFileSync(join(dir,'used-'+c.nonce),String(Date.now()),{flag:'wx',mode:0o600})
 add28(dir,period28(Date.now()),'groq · '+route,'hold',bound,policy28(c))
}
async function readPayload(r){
 const bytes=Buffer.from(await r.clone().arrayBuffer());if(bytes.length>16777216)throw Error('Request too large')
 return JSON.parse((bytes[0]===31?gunzipSync(bytes,{maxOutputLength:16777216}):bytes).toString())
}
function liquidText(b){
 if(!Array.isArray(b.messages)||b.messages.some(m=>m.role==='tool'||m.tool_calls)||b.tools?.length)return
 b.messages=[...b.messages]
 const i=b.messages.length-1,m=b.messages[i]
 if(m?.role!=='user')return
 const rule='Text-only mode. No tools are available. Solve the task directly without code, commands or tool calls. Output only the requested result.\n'
 if(typeof m.content==='string')b.messages[i]={...m,content:rule+m.content}
 else if(Array.isArray(m.content)&&m.content.every(p=>p.type==='text'))b.messages[i]={...m,content:[{type:'text',text:rule},...m.content]}
}
const hosts22={nvidia:'nvidia/nemotron-3.5-lightning:free',liquid:'liquid/lfm-3-1.7b:free','google-ai-studio':'google/gemma-4-31b-it:free',kilo:'nvidia/nemotron-3.5-lightning:free'}
async function strict22(choice,b,r,allowed){
 if(!Object.hasOwn(hosts22,choice))throw Error('Unsupported host')
 const id=hosts22[choice], kilo=choice==='kilo'
 if(!kilo&&!allowed.has(id))throw Error('No verified free model')
 const url=kilo?'https://ai-gateway.kilo.ai/api/v1/models':'https://openrouter.ai/api/v1/models/'+id+'/endpoints'
 const res=await mrdGet(url,{redirect:'error',signal:AbortSignal.timeout(8000)})
 if(!res.ok)throw Error('No fresh rates')
 const d=(await res.json()).data
 const rows=kilo?d.filter(m=>m.id===id):d.endpoints.filter(m=>(m.tag===choice||m.tag?.startsWith(choice+'/'))&&m.status===0)
 if(!rows.length||!rows.every(({pricing:p})=>p&&p.prompt==='0'&&p.completion==='0'&&Object.values(p).every(x=>x===0||x==='0')))throw Error('Free endpoint unavailable')
 if(!Array.isArray(b.messages)||b.messages.some(m=>!['user','system','assistant','developer'].includes(m.role)||m.tool_calls||typeof m.content!=='string'&&!(Array.isArray(m.content)&&m.content.every(p=>p.type==='text'&&typeof p.text==='string'))))throw Error('Text only')
 const payload={model:id,messages:b.messages.map(({role,content})=>({role,content:typeof content==='string'?content:content.map(p=>p.text).join('\n')})),stream:!!b.stream,max_tokens:2048}
 if(choice==='liquid')liquidText(payload)
 if(payload.stream)payload.stream_options={include_usage:true}
 if(!kilo)payload.provider={only:[choice],allow_fallbacks:false,max_price:{prompt:0,completion:0}}
 const headers=new Headers({'content-type':'application/json'})
 if(!kilo)headers.set('authorization',r.headers.get('authorization'))
 return new Request(kilo?'https://ai-gateway.kilo.ai/api/v1/chat/completions':api21.openrouter,{method:'POST',redirect:'error',headers,body:JSON.stringify(payload),signal:r.signal})
}
const passive24=false
const clean24=x=>typeof x==='string'&&/^[a-z0-9._:-]+(?:\/[a-z0-9._:-]+){0,2}$/i.test(x)&&x.length<=150?x:null
async function watch24(ctx){
 await ctx.session.hook('http.response',async e=>{
  if(e.kind!=='primary'||!e.sessionID||!Object.hasOwn(api21,e.model?.providerID))return
  try{
   const p=e.model.providerID,t=Date.now(),name=e.response.ok?await actual(e.response,true):null
   const norm=x=>clean24(x)?(p==='openrouter'?x:p+'/'+x):null
   await save(norm(name),t,e.sessionID,e.response,norm(e.model.id),null,null,p,{mode:'observe',sent:null})
  }catch{}
 })
 return ()=>{}
}
// Google Free Tier is a project property, not an OpenCode price.
// Require an explicit local confirmation. Never opt in through a model name alone.
const geminiIDs=['gemini-3.1-flash-lite','gemini-3.5-flash-lite']
function googleEnabled(){
 try{
  const x=JSON.parse(readFileSync(join(DIR,'google-free.json'),'utf8'))
  return x.tier==='free'&&Number.isSafeInteger(x.at)&&Date.now()>=x.at&&Date.now()-x.at<86400000
 }catch{return false}
}
function googleWrite(name,obj){
 mkdirSync(DIR,{recursive:true})
 const p=join(DIR,name+'.json'),tmp=p+'.'+randomUUID()+'.tmp'
 writeFileSync(tmp,JSON.stringify(obj),{flag:'wx',mode:0o600});renameSync(tmp,p)
}
function googleReady(id){
 if(!geminiIDs.includes(id)||!googleEnabled())return false
 try{const x=JSON.parse(readFileSync(join(DIR,'google-'+id+'.json'),'utf8'))
 return ![403,404,429].includes(x.status)||Date.now()>=x.retryAt
 }catch(e){return e.code==='ENOENT'}
}
async function googleRequest(e,models){
 const r=e.request,id=e.model.id
 if(!models.has(id)||!googleReady(id)||r.method!=='POST'||r.url!=='https://generativelanguage.googleapis.com/v1beta/interactions')throw Error('Google route unavailable')
 const b=await readPayload(r)
 const expected=process.env.MRD_MEDIA_HASH
 if(expected){
  const mime=process.env.MRD_MEDIA_TYPE
  const last=b.input?.at(-1)
  if(!['image/png','image/jpeg','application/pdf'].includes(mime)||last?.type!=='user_input'||!Array.isArray(last.content))throw Error('Attachment missing')
  const parts=last.content.filter(p=>p?.type!=='text'),part=parts[0]
  if(parts.length!==1||part?.type!==(mime==='application/pdf'?'document':'image')||part.mime_type!==mime||typeof part.data!=='string'||part.data.length>1048576||Object.keys(part).some(k=>!['type','mime_type','data'].includes(k))||createHash('sha256').update(part.data).digest('hex')!==expected)throw Error('Unexpected attachment')
  last.content=last.content.filter(p=>p.type==='text')
 }
 const text=x=>typeof x==='string'||Array.isArray(x)&&x.every(p=>p?.type==='text'&&typeof p.text==='string'&&Object.keys(p).every(k=>k==='type'||k==='text'))
 if(!Array.isArray(b.input)||!b.input.length||!b.input.every(x=>['user_input','model_output'].includes(x.type)&&text(x.content)&&Object.keys(x).every(k=>k==='type'||k==='content'))||!text(b.system_instruction??'')||b.store!==false)throw Error('Gemini requires text only and storage off')
 if(b.model!==id||Object.keys(b).some(k=>!['model','input','stream','store','system_instruction','generation_config'].includes(k))||b.store===true)throw Error('Only direct Gemini text requests without tools are allowed')
 e.request=new Request(r,{redirect:'error'})
}
export default{
  id:'model-route-doctor',
  async publicCatalog(mode='catalog'){
    if(mode==='providers'){
     const res=await mrdGet('https://openrouter.ai/api/v1/providers',{redirect:'error',signal:AbortSignal.timeout(10000)})
     const {data}=await res.json()
     if(!Array.isArray(data)||!data.length||data.some(p=>typeof p.name!=='string'||!p.name.trim()||/[\p{Cc}\p{Cf}]/u.test(p.name)||p.name.length>120))throw Error('Invalid providers')
     const names=[...new Set(data.map(p=>p.name))].sort()
     return 'Поставщики: '+names.length+' · '+names.join(', ')
    }
    if(!['catalog','free_list','auto_prices'].includes(mode))throw Error('Unknown catalog')

    const r=await mrdGet('https://openrouter.ai/api/v1/models',{redirect:'error',signal:AbortSignal.timeout(10000)})
    const {data}=await r.json()
    if(!Array.isArray(data)||!data.length||data.some(x=>typeof x?.id!=='string'||!x.id))throw Error('Invalid catalog')
    if(mode==='free_list'||mode==='auto_prices'){
     const seen=new Set(),free=new Set()
     for(const {id,pricing:p} of data){
      if(seen.has(id)){free.delete(id);continue}
      seen.add(id)
      if(concrete32(id)&&p?.prompt==='0'&&p.completion==='0'&&Object.values(p).every(v=>v==='0'||v===0))free.add(id)
     }
     if(mode==='auto_prices'){
      const at=Date.now(),dest=join(DIR,'prices42.json'),tmp=dest+'.'+randomUUID()+'.tmp'
      mkdirSync(DIR,{recursive:true})
      writeFileSync(tmp,JSON.stringify({at,free:[...free]}),{flag:'wx',mode:0o600})
      renameSync(tmp,dest)
      return at
     }
     return 'Бесплатные: '+free.size+' · '+[...free].sort().join(', ')
    }
    return String(new Set(data.map(x=>x.id)).size)
  },
  async setup(ctx){
    if(passive24)return watch24(ctx)
    let modes=new Map(),cap=new Map()
    async function load(){
    const allowed=new Set(), nextModes=new Map(),nextCap=new Map()
    try{
      if(process.env.MRD_AUTO_ROUTE?.startsWith('google/'))return allowed
      const r=await mrdGet('https://openrouter.ai/api/v1/models',{redirect:'error',signal:AbortSignal.timeout(process.env.MRD_PREFLIGHT_FRESH==='1'?2500:10000)})
      if(!r.ok)throw''
      const d=(await r.json()).data
      if(!Array.isArray(d))throw''
      const seen35=new Set();for(const m of d){
        const id=m.id
        if(seen35.has(id)){allowed.delete(id);nextCap.delete(id);nextModes.delete(id);continue}seen35.add(id);if((concrete32(id)||id==='openrouter/free')&&m.pricing){
          const p=m.pricing
          if(p.prompt==='0'&&p.completion==='0'&&Object.values(p).every(x=>x===0||x==='0'))
            {allowed.add(id);nextCap.set(id,{context:m.context_length,input:m.architecture?.input_modalities||[],output:m.architecture?.output_modalities||[],params:m.supported_parameters||[]});nextModes.set(id,m.architecture?.input_modalities||[])}
        }
      }
    }catch{allowed.clear()}
    cap=nextCap;modes=nextModes
    if(!stopped)try{
     mkdirSync(DIR,{recursive:true})
     const dest=join(DIR,'prices42.json'),tmp=dest+'.'+randomUUID()+'.tmp'
     writeFileSync(tmp,JSON.stringify({at:Date.now(),free:[...allowed]}),{flag:'wx',mode:0o600})
     renameSync(tmp,dest)
    }catch{console.warn('MRD price evidence unavailable')}
    return allowed
    }
    let stopped=false
    let allowed=new Set(), l=0, pending=load().then(a=>{allowed=a;l=Date.now()}).finally(()=>{pending=undefined})
    // A slow price feed must not keep the filter out of the host.
    let filteredEarly38=false
    const preview=new Set()
    try{
     const snap=JSON.parse(readFileSync(join(DIR,'prices42.json'),'utf8'))
     if(Number.isSafeInteger(snap.at)&&snap.at<=Date.now()&&Date.now()-snap.at<300000)
      for(const id of snap.free)if(concrete32(id)||id==='openrouter/free')preview.add(id)
    }catch{}
    if(process.env.MRD_PREFLIGHT_FRESH==='1'){
     await pending
     preview.clear()
    }else if(!preview.size)await Promise.race([pending,new Promise(r=>{const t=setTimeout(r,700);t.unref?.()})])
    let catalog=new Map(),visible32=new Set(),googleModels=new Set()
    await ctx.model.transform(editor=>{
      if(!l)filteredEarly38=true;const routes32=new Set(),rates=new Map();let cfg;try{cfg=billing()}catch{}
      const gs=[]
      for(const m of editor.list()){
        if(m.providerID==='google'&&/^gemini-[a-z0-9.-]{1,70}$/.test(m.id)){
         if(m.enabled!==false)gs.push({id:m.id,context:m.limit?.context,output:m.limit?.output,input:m.capabilities?.input,tools:m.capabilities?.tools,eligible:geminiIDs.includes(m.id)})
         if(m.enabled!==false&&googleReady(m.id))continue
         editor.remove(m.providerID,m.id);continue
        }
        const price=tariff(m),key=m.providerID+'/'+m.id
        if(price)rates.set(key,price)
        if(m.providerID==='openrouter'&&concrete32(m.id))routes32.add(m.id)
        if(m.providerID==='openrouter'&&(allowed.has(m.id)||(!l&&preview.has(m.id)))||m.providerID!=='openrouter'&&(price?.free||cfg&&approved(cfg,key,price)))continue
        editor.remove(m.providerID,m.id)
      }
      googleModels=new Set(gs.map(g=>g.id))
      if(gs.length)googleWrite('google-catalog',{at:Date.now(),models:gs})
      catalog=rates;visible32=routes32
      if(rates.size)try{mkdirSync(DIR,{recursive:true});const p=join(DIR,'routes.json'),tmp=p+'.'+randomUUID();writeFileSync(tmp,JSON.stringify({at:Date.now(),routes:Object.fromEntries(rates)}),{flag:'wx',mode:0o600});renameSync(tmp,p)}catch{console.warn("MRD catalog cache unavailable")}
    })
    if(pending||filteredEarly38)Promise.resolve(pending).then(async()=>{
      if(!stopped&&filteredEarly38)await ctx.model.reload()
    }).catch(()=>console.warn('MRD catalog refresh unavailable'))
    async function refresh(){
      const a=await load()
      if(stopped)return
      const changed=a.size!==allowed.size||[...a].some(id=>!allowed.has(id))
      allowed=a
      l=Date.now()
      if(changed)await ctx.model.reload()
    }
    const tick=()=>pending??=refresh().finally(()=>{pending=undefined})
    await ctx.session.hook('model.request',async e=>{
      if(e.model?.providerID==='google'){
       if(!googleModels.has(e.model.id)||!googleReady(e.model.id))throw Error('Google Free Tier not confirmed')
       return
      }
      if(pending||Date.now()-l>=30000||Date.now()<l)await tick()
      const key=e.model?.providerID+'/'+e.model?.id,price=catalog.get(key)
      if(price?.free||approved(billing(),key,price,e.sessionID))return
      if(e.model?.providerID!=='openrouter'||!allowed.has(e.model.id))
        throw new Error('Model Route Doctor: unverified route')
    })
    const inflight=new Map()
    let autoSent=false
    await ctx.session.hook('http.request', async (e) => {
  if(process.env.MRD_AUTO_ROUTE){
    if(autoSent||e.kind!=='primary'||e.model?.providerID+'/'+e.model?.id!==process.env.MRD_AUTO_ROUTE)throw Error('Auto route mismatch or repeat')
    autoSent=true
  }
  if(e.model?.providerID==='google')return googleRequest(e,googleModels)
if(pending||Date.now()-l>=30000||Date.now()<l)await tick();const r = e.request;
  const provider=e.model?.providerID,route=provider+'/'+e.model?.id
  if(r.method!=='POST'||!Object.hasOwn(api21,provider)||r.url!==api21[provider])throw Error('Unsupported provider endpoint')
  const b=await readPayload(r)
  e.request=new Request(r.clone(),{redirect:'error'})
  if(provider!=='openrouter'){
   const price=catalog.get(route)
   if(!price||b.model!==e.model.id||b.models||b.plugins||b.web_search_options)throw Error('Unverified provider request')
   if(!price.free)claim(billing(),route,price,e,b)
   e.request=new Request(r,{redirect:'error'});return
  }
  if(e.kind==='primary'&&e.sessionID){
    const id=e.sessionID, previous=inflight.get(id),pending={ambiguous:!!previous,sent:clean24(b.model),auth:r.headers.get('authorization'),start:Date.now(),expected:process.env.MRD_DIRECT_TEST==='1'?undefined:expected(b)}
    pending.timer=setTimeout(()=>{if(inflight.get(id)===pending)inflight.delete(id)},90000)
    pending.timer.unref?.();inflight.set(id,pending)
  }
  if (b.models || b.plugins || b.web_search_options) throw new Error('preexisting models or extensions');
  if(!allowed.has(b.model))throw Error('Unverified model')
  const choice=(process.env.MRD_DIRECT_TEST==='1'?process.env.MRD_TEST_HOST:billing().freeHost)||'auto'
  if(choice!=='auto'&&b.model==='openrouter/free'){
   const record=inflight.get(e.sessionID)
   if(!record||e.kind!=='primary')throw Error('Primary session required')
   e.request=await strict22(choice,b,r,allowed)
   record.host=choice;record.sent=hosts22[choice];record.expected=null
   if(choice==='kilo')record.auth=null
   return
  }
  const eligible32=new Set([...allowed].filter(id=>visible32.has(id)))
  const plan=e.kind==='primary'?inflight.get(e.sessionID):undefined
  if(plan&&!b.tools?.length&&!b.messages.some(m=>m.tool_calls||m.role==='tool')&&b.model!=='openrouter/free'){
   try{plan.suggestion=rank(b,eligible32,cap,verifiedRows(DIR),roleFor(e)).find(x=>x.id!==b.model&&!health(x.id).until)?.id}catch{}
  }
  const pinned=process.env.MRD_DIRECT_TEST==='1'&&process.env.MRD_PIN?process.env.MRD_PIN:e.model?.id
  if(pinned?.endsWith(':free')&&b.model!==pinned){
   if(!allowed.has(pinned))throw Error('Unverified explicit route')
   b.model=pinned;if(plan)plan.sent=pinned
   const headers=new Headers(r.headers);headers.delete('content-length')
   e.request=new Request(r,{headers,body:JSON.stringify(b),redirect:'error'})
  }
  if(b.model==='openrouter/free'){
   const records=verifiedRows(DIR)
   let ranked=rank(b,eligible32,cap,records,roleFor(e))
   let manual=''
   if(process.env.MRD_DIRECT_TEST!=='1'){try{manual=readFileSync(join(DIR,'manual-model.txt'),'utf8').trim()}catch(e){if(e.code!=='ENOENT')throw e}}
   if(!manual&&e.kind==='primary'&&!plan?.ambiguous&&!b.tools?.length&&!b.messages.some(m=>m.tool_calls||m.role==='tool'))ranked=recover32(ranked,e.sessionID)
   const best=ranked.find(x=>(!manual||x.id===manual)&&(e.kind==='primary'&&e.sessionID?reserve(x.id):!health(x.id).until)),second=manual?null:ranked.find(x=>x!==best&&!health(x.id).until)
   if(!best)throw Error(manual?'Pinned model unavailable. Unpin in Model Route Doctor':'No compatible free model');if(manual)best.profile='Pinned'
   const pending=plan
   if(pending){pending.sent=best.id;pending.best=best;pending.alt=second?.id}
   if(best.id==='liquid/lfm-3-1.7b:free')liquidText(b)
   if(second){b.models=[best.id,second.id];delete b.model}else b.model=best.id
   const headers=new Headers(r.headers);headers.delete('content-length')
   e.request=new Request(r,{headers,body:JSON.stringify(b),redirect:'error'});return
  }
  if(e.kind==='primary'&&e.sessionID?!reserve(b.model):!!health(b.model).until)throw Error('Model Route Doctor: route cooling down')
  if(process.env.MRD_DIRECT_TEST==='1'){
   if(process.env.MRD_TEXT_PROBE==='1' && !b.messages.some(m=>m.role==='tool'||m.tool_calls)){
    delete b.tools;delete b.tool_choice;delete b.parallel_tool_calls
    if(b.model==='liquid/lfm-3-1.7b:free')liquidText(b)
    b.provider={...b.provider,allow_fallbacks:false}
    const headers=new Headers(r.headers);headers.delete('content-length')
    e.request=new Request(r,{headers,body:JSON.stringify(b),redirect:'error'})
   }
   return
  }
  if(b.model==='liquid/lfm-3-1.7b:free'&&!b.tools?.length){
   liquidText(b)
   const headers=new Headers(r.headers);headers.delete('content-length');headers.delete('content-encoding')
   e.request=new Request(r,{headers,body:JSON.stringify(b),redirect:'error'})
  }
  if(pinned?.endsWith(':free')||process.env.MRD_ENABLE_FALLBACK!=='1')return
  const alt=rank(b,eligible32,cap,verifiedRows(DIR),roleFor(e)).find(x=>x.id!==b.model&&!health(x.id).until)?.id
  if(!alt)return
  const record=inflight.get(e.sessionID);if(record&&e.kind==='primary')record.alt=alt
  b.models=[b.model,alt];delete b.model;
  const h = new Headers(r.headers); h.delete('content-length');
  e.request = new Request(r, {headers: h, body: JSON.stringify(b), redirect: 'error'});
});
    await ctx.session.hook('http.response',async e=>{
      if(e.kind!=='primary')return
      if(e.model?.providerID==='google'){
       const id=e.model.id,at=Date.now(),status=e.response.status
       if(!googleModels.has(id)||!geminiIDs.includes(id))return
       const name=e.response.ok?await actual(e.response,true,{google:true}).catch(()=>null):null
       const wait=Number(e.response.headers.get('retry-after'))
       googleWrite('google-'+id,{at,status,direct:name===id,retryAt:[403,404].includes(status)?at+86400000:status===429?at+Math.max(60000,Number.isFinite(wait)?wait*1000:0):0})
       await save(name?'google/'+name:null,at,e.sessionID,e.response,'google/'+id,null,null,'google',{mode:'active',sent:'google/'+id})
       return
      }
      if(e.model?.providerID!=='openrouter'){
       const provider=e.model.providerID,route=provider+'/'+e.model.id
       if(!catalog.has(route))return
       const name=e.response.ok?await actual(e.response,true).catch(()=>null):null
       await save(name?provider+'/'+name:null,Date.now(),e.sessionID,e.response,route,null,null,provider,{mode:"active",sent:route});return
      }
      const t=Date.now(),pending=inflight.get(e.sessionID)
      if(!pending?.ambiguous&&pending?.expected&&e.response?.status===200)observeAnswer(e.response.clone(),pending,e.sessionID).catch(()=>{})
      if(pending){clearTimeout(pending.timer);inflight.delete(e.sessionID);if(pending.auth&&!process.env.MRD_AUTO_ROUTE)await quota(pending.auth).catch(()=>{});pending.auth=null}
      const trace={suggestion:!pending?.ambiguous&&!pending?.host&&[408,429,500,502,503,504].includes(e.response.status)&&!pending?.alt&&allowed.has(pending?.suggestion)?pending.suggestion:null,mode:'active',sent:pending?.ambiguous?null:pending?.sent,ambiguous:!!pending?.ambiguous,check:pending?.ambiguous?null:pending?.expected}
      const meta={};const actualId=e.response.ok?await actual(e.response,false,meta).catch(()=>null):null
      if(pending?.host){
       const h=pending.host,expected={nvidia:'Nvidia',liquid:'Liquid','google-ai-studio':'Google AI Studio'}[h]
       const valid=actualId===hosts22[h]&&(h==='kilo'||meta.host?.toLowerCase()===expected.toLowerCase())
       await save(valid?actualId:null,t,e.sessionID,e.response,e.model.id,null,null,h,trace);return
      }
      trace.fallback32=!!(pending&&!pending.ambiguous&&actualId&&actualId===pending.alt&&actualId!==pending.sent&&allowed.has(actualId))
      const route=pending?.best?.id||e.model.id
      try{if(actualId&&allowed.has(actualId))report(actualId,200,null,t)
       else if(e.response.status===429&&pending?.alt&&!pending.ambiguous&&allowed.has(pending.sent)&&allowed.has(pending.alt))pausePair([pending.sent,pending.alt],e.response.headers.get('retry-after'),t)
       else if(!e.response.ok&&pending&&!pending.ambiguous&&!pending.alt)report(pending.sent||route,e.response.status,e.response.headers.get('retry-after'),t)
      }catch{}
      try{await save(actualId,t,e.sessionID,e.response,e.model.id,pending?.alt,pending?.best,"openrouter",trace)}catch{try{await save(null,t,e.sessionID,e.response,e.model.id,pending?.alt,pending?.best)}catch{}}
    })
    const i=setInterval(()=>tick().catch(()=>allowed.clear()),60000)
    i.unref?.()
    return ()=>{stopped=true;clearInterval(i)}
  }
}

import {request as mrdRequest} from 'node:https'
import {lookup as mrdLookup} from 'node:dns/promises'
import {isIP as mrdIP} from 'node:net'
const mrdOrigins=new Set(['https://openrouter.ai/api/v1/providers','https://openrouter.ai/api/v1/models','https://openrouter.ai/api/v1/key','https://ai-gateway.kilo.ai/api/v1/models',...Object.values(hosts22).map(id=>'https://openrouter.ai/api/v1/models/'+id+'/endpoints')])
function mrdPublic(ip){
 if(mrdIP(ip)!==4)return false
 const [a,b,c]=ip.split('.').map(Number)
 return a>0&&a<224&&a!==10&&a!==127&&!(a===100&&b>=64&&b<=127)&&!(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)&&!(a===192&&(b===168||b===0||b===88&&c===99))&&!(a===198&&(b===18||b===19||b===51&&c===100))&&!(a===203&&b===0&&c===113)
}
async function mrdGet(url,opts){
 if(!mrdOrigins.has(url)||opts.redirect!=='error'||opts.method&&opts.method!=='GET')throw Error('Endpoint refused')
 const secret=opts.headers?.Authorization
 if(secret&&url!=='https://openrouter.ai/api/v1/key')throw Error('Credential scope')
 const u=new URL(url),signal=opts.signal
 signal.throwIfAborted()
 const ips=await new Promise((resolve,reject)=>{
   const abort=()=>reject(Error('DNS timeout'))
   signal.addEventListener('abort',abort,{once:true})
   mrdLookup(u.hostname,{all:true,family:4}).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort))
 })
 if(!ips.length||!ips.every(x=>x.family===4&&mrdPublic(x.address)))throw Error('Address refused')
 signal.throwIfAborted()
 const retry=!secret&&url==='https://openrouter.ai/api/v1/models'&&ips.length>1
 const attempt=(ip,first)=>new Promise((resolve,reject)=>{
   signal.throwIfAborted()
   const req=mrdRequest({hostname:ip.address,servername:u.hostname,port:443,path:u.pathname,method:'GET',agent:false,rejectUnauthorized:true,signal,headers:{Host:u.hostname,Accept:'application/json','Accept-Encoding':'gzip',...(secret?{Authorization:secret}:{})}},res=>{
     if(res.statusCode!==200){res.destroy();reject(Error('HTTP '+res.statusCode));return}
     const chunks=[];let size=0
     res.on('error',reject).on('aborted',()=>reject(Error('Incomplete response'))).on('data',chunk=>{
       size+=chunk.length
       if(size>8388608){res.destroy();reject(Error('Response limit'));return}
       chunks.push(chunk)
     }).on('end',()=>resolve({ok:true,json:async()=>{
        const bytes=Buffer.concat(chunks)
        const encoding=res.headers?.['content-encoding']||'identity'
        if(!['gzip','identity'].includes(encoding))throw Error('Unsupported encoding')
        return JSON.parse((encoding==='gzip'&&bytes[0]===31&&bytes[1]===139?gunzipSync(bytes,{maxOutputLength:8388608}):bytes).toString('utf8'))
       }}))
   })
   let timer
   if(first&&typeof req.destroy==='function'){
    timer=setTimeout(()=>req.destroy(Object.assign(Error('Catalog connection timeout'),{code:'ETIMEDOUT'})),1200)
    req.once('response',()=>clearTimeout(timer))
    req.once('close',()=>clearTimeout(timer))
   }
   req.on('error',e=>{clearTimeout(timer);reject(e)});req.end()
 })
 try{return await attempt(ips[0],retry)}catch(e){
  if(!retry||signal.aborted||!['ETIMEDOUT','ECONNRESET','ECONNREFUSED','EHOSTUNREACH'].includes(e.code))throw e
  return attempt(ips[1],false)
 }
}
