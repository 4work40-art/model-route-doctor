import {cases,stats,save} from './comparison.mjs'
import {vault} from './vault.mjs'
import {session} from './session.mjs'
import adapter from './adapter.mjs'
import {batch} from './batch.mjs'
import {natural} from './natural.mjs'
import {actionJob,inbox,ensureInbox} from './actions.mjs'
import {prepare} from './tools.mjs'
import {spawnSync,execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {catalogue,deadline} from './switch.mjs'
import {createHash} from 'node:crypto'
import {mkdtempSync,mkdirSync,readFileSync,copyFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {homedir,tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline/promises'
const dir=join(homedir(),'.model-route-doctor')
const hash=s=>createHash('sha256').update(s).digest('hex')
const read=k=>{try{return JSON.parse(readFileSync(join(dir,k+'.json'),'utf8'))}catch{return null}}
const ids=['google/gemini-3.1-flash-lite','google/gemini-3.5-flash-lite','openrouter/nvidia/nemotron-3.5-lightning:free']
export function choose(text,available,start,get=read,now=Date.now()){
 const kind=/итог|сумм|посчита|остаток|вычисл|сколько|inventory|total|sum\b|calculate|\d\s*[+*/-]\s*\d/i.test(text)?'math':'text'
 const fresh=(x,age)=>Number.isSafeInteger(x?.at)&&x.at<=now&&now-x.at<age
 const tier=get('google-free'),catalog=get('google-catalog'),price=get('prices42'),ratings=get('ratings')
 const candidates=[],report=get('paired-v1')
 for(const route of ids){
  if(!available.includes(route))continue
  const google=route.startsWith('google/'),id=route.slice(google?7:11)
  const h=get(google?'google-'+id:'health-'+hash(id))
  if(google){
   if(tier?.tier!=='free'||!fresh(tier,86400000)||!fresh(catalog,60000)||catalog.at<start-1000||!catalog.models.some(m=>m.id===id&&m.eligible===true&&m.input.includes('text')))continue
   if(h&&(h.retryAt>now||h.status===401||h.status===200&&!h.direct))continue
  }else if(!fresh(price,60000)||price.at<start-1000||!Array.isArray(price.free)||!price.free.includes(id)||h?.until>now||h?.status===401)continue
  const samples=(Array.isArray(ratings)?ratings:[]).filter(x=>x.kind===kind&&[route,id].includes(x.model)&&x.cost===0&&typeof x.ok==='boolean'&&fresh(x,604800000)).slice(-20)
  const quality=(1+samples.filter(x=>x.ok).length)/(2+samples.length)
  candidates.push({route,kind,bench:stats(report,route,kind,now),score:quality+(google===(kind==='math')?.55:0)+(h?.status===200?.05:0)})
 }
 const paired=candidates.filter(x=>x.bench).length===2
 if(paired){
  const [a,b]=candidates.filter(x=>x.bench)
  for(const x of [a,b]){
   const y=x===a?b:a
   x.score+= (x.bench.passed-y.bench.passed)*0.9
   if(x.bench.passed>y.bench.passed)x.advantage='больше точных ответов в сравнении'
   if(x.bench.passed===3&&y.bench.passed===3&&x.bench.median<y.bench.median*.8){
    x.score+=.65
    if(y.route.startsWith('google/')===(kind==='math'))y.score-=.5
    x.advantage='быстрее при равной точности 3/3'
   }
  }
 }
 return candidates.sort((a,b)=>b.score-a.score)
}
import {rank,attachment} from './src/policy45.mjs'
import {writeFileSync} from 'node:fs'
import {guard} from './resilience.mjs'
export function run(count=()=>{},simulate=null,panel=false){

 let receipt
 const trace=panel||process.argv[2]?.startsWith('--verify')
 const log=record=>{if(trace&&!panel)console.log(JSON.stringify(record))}
 const exe=join(process.env.APPDATA,'npm/node_modules/@opencode/cli/bin/opencode.exe')
 const root=mkdtempSync(join(tmpdir(),'MRD-auto-')),cfg=join(root,'config','opencode'),plugins=join(cfg,'plugins')
 mkdirSync(plugins,{recursive:true})
 const file=join(plugins,'model-route-doctor.js')
 copyFileSync(new URL('./adapter.mjs',import.meta.url),file)
 const env={...process.env,XDG_CONFIG_HOME:join(root,'config'),OPENCODE_CONFIG_DIR:cfg,OPENCODE_DISABLE_PROJECT_CONFIG:'true',OPENCODE_DISABLE_DEFAULT_PLUGINS:'true',OPENCODE_DISABLE_CLAUDE_CODE:'true',OPENCODE_DISABLE_AUTOUPDATE:'true',OPENCODE_DISABLE_EXTERNAL_SKILLS:'true',OPENCODE_DISABLE_LSP_DOWNLOAD:'true',OPENCODE_CONFIG_CONTENT:JSON.stringify({enabled_providers:['google','openrouter'],permission:{'*':'deny'},agent:{'b8-review':{mode:'primary',permission:{'*':'deny'},prompt:'Solve only the supplied text. No tools, files or delegation. B8 B8.1 B10 ssrf-safe-outbound.'}},share:'disabled',autoupdate:false}),MRD_TEXT_PROBE:'1',MRD_ENABLE_FALLBACK:'0',MRD_PREFLIGHT_FRESH:'1'}
 for(const key of ['MRD_PROFILE_ID','MRD_DIRECT_TEST','MRD_PIN','OPENCODE_CONFIG','OPENCODE_SERVER_PASSWORD'])delete env[key]
 process.on('exit',()=>{for(const p of [file,plugins,cfg,join(root,'config'),root])try{p===file?unlinkSync(p):rmdirSync(p)}catch{}})
 const call=(args,extra={},timeout=60000)=>spawnSync(exe,args,{env:{...env,...extra},cwd:root,encoding:'utf8',timeout,windowsHide:true,shell:false})
 const load=catalogue(async()=>{
  const {stdout}=await promisify(execFile)(exe,['models','--standalone'],{env:{...env,MRD_PREFLIGHT_FRESH:'0'},cwd:root,encoding:'utf8',timeout:60000,windowsHide:true,shell:false})
  return stdout.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
 },()=>adapter.publicCatalog('auto_prices'))
 let disk=null
 if(!trace&&process.platform==='win32'&&process.env.ORCA_TERMINAL_HANDLE){
  try{disk=vault(process.env.LOCALAPPDATA,process.env.ORCA_TERMINAL_HANDLE,process.env.ORCA_USER_DATA_PATH||'default')}catch{console.error('Хранилище недоступно. Контекст останется только в памяти.')}
 }
 const safety=guard(),memory=session(Date.now,disk)
 if(!trace){
  console.log(memory.status())
  console.log('Только бесплатные маршруты. Пробы расходуют квоту. Google Free Tier проверяется по локальному подтверждению, сверяйте статус оплаты в AI Studio.')
 }
 function ask({route,kind,alternative},text,media){
  count(kind)
  const start=Date.now(),google=route.startsWith('google/'),id=google?route:route.slice(11)
  let res
  const path=media&&join(root,'attachment.'+({'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'})[media.mime])
  if(media)writeFileSync(path,Buffer.from(media.data,'base64'),{flag:'wx',mode:0o600})
  try{
   res=call(['run','--standalone','--agent','b8-review','--model',route+(google?'#high':''),'--archived','--title','MRD Auto',...(media?['--file',path]:[]),'--format','json','--',text],{MRD_MEDIA_HASH:media?hash(media.data):"",MRD_MEDIA_TYPE:media?.mime||"",MRD_AUTO_ROUTE:route,MRD_AUTO_KIND:kind,MRD_PREFLIGHT_FRESH:'0'},deadline(kind,alternative))
  }finally{if(path)unlinkSync(path)}
  if(res.error?.code==='ETIMEDOUT'&&kind==='probe')throw Object.assign(Error('Проба превысила лимит времени'),{status:'slow'})
  const rows=(res.stdout||'').split(/\r?\n/).filter(Boolean).map(s=>{try{return JSON.parse(s)}catch{return {type:'error'}}})
  const stops=rows.filter(r=>r.type==='step_finish'),sid=stops[0]?.sessionID,d=sid&&read(hash(sid))
  const answer=rows.filter(r=>r.type==='text').map(r=>r.part.text).join('').trim()
  const cost=stops[0]?.part.cost
  const ok=res.status===0&&stops.length===1&&stops[0].part.reason==='stop'&&rows.every(r=>r.sessionID===sid&&!['error','tool_use'].includes(r.type))&&answer&&d?.timestamp>=start&&!d.ambiguous&&d.status===200&&d.model===id&&d.sent===id&&d.requested===id&&d.provider===(google?'google':'openrouter')&&(google||cost===0)
  log({route,kind,actual:d?.model,status:d?.status,cost,ms:Date.now()-start,ok:!!ok,events:rows.map(r=>r.type).slice(0,8)})
  if(!ok)throw Object.assign(Error('Маршрут не подтверждён. Повторной отправки нет.'),{status:d?.status})
  receipt={route,ms:Date.now()-start,tariff:google?'Google Free Tier, списание отдельно не проверено':'OpenRouter, cost=0'}
  return answer
 }
 return async (text,forced,media)=>{
  if(media&&(!panel||forced!=='google/'||!attachment(media)))throw Error('Invalid attachment')
  if(!text.trim()||text.length>6000||text.includes('\0'))throw Error('Допустимо 1–6000 символов.')
  const ctx=panel?{question:text,prompt:text}:memory.begin(text)
  if(ctx.local)return {answer:ctx.local+'\n'+memory.status()}
  const job=ctx.question?null:batch(text,ctx)??natural(text)??actionJob(text)??prepare(text),intent=job?.action||text
  if(job?.help)return {answer:[
   'При запуске в той же вкладке память восстанавливается автоматически. В новой напишите «Восстанови контекст КОД».',
   'Следующим запросом: «Прибавь 5», «Сохрани результат шага 1 в ответ.txt», «Сколько строк в нём?»',
   '«Контекст» — сводка. «Очисти контекст» — сброс. «Продолжи: вопрос» отправит недавний текст той же модели.',
   'Сложи 100 и 25, затем вычти из результата 10 и сохрани результат в итог.txt',
   'Найди дубликаты: X2, X1, X2, X1, затем отсортируй их и сохрани результат шага 1 в список.txt',
   'До пяти действий в одной строке. Разделяйте их словами «затем» или «и». Файлы берутся из '+inbox,
   'Создай файл отчёт.txt с текстом «Заказ оплачен», затем посчитай строки в нём и покажи SHA256 этого файла',
   'Сколько строк в отчёт.txt? · Найди «Заказ» в файле отчёт.txt · Покажи SHA256 файла отчёт.txt',
   'Сравни файлы a.txt и b.txt · Проверь JSON в data.json',
   'Какая версия Git? · Покажи версию Node.js · Проверь синтаксис code.js · Вычисли Git-хеш code.js',
   'Сколько моделей в OpenRouter? · Покажи бесплатные модели · Перечисли провайдеров OpenRouter',
   'Посчитай сумму: 25,50; 12; -3 · Найди дубликаты: A, B, A · Сколько уникальных клиентов: А, Б, А · Отсортируй: Z2, Z1'
  ].join('\n')}
  const beforeLoad=Date.now()
  let catalog
  try{catalog=await load()}catch{catalog=await load()}
  const {list,start,reused}=catalog
  log({catalogMs:Date.now()-beforeLoad,reused})
  const options=rank(choose(intent,list,start,job?k=>k==='paired-v1'?null:read(k):read),intent,read,Date.now())
  const skipped=[]
  const eligible=options.filter(x=>(!forced||x.route.startsWith(forced))&&(!ctx.route||x.route===ctx.route)&&(!media||read('google-catalog')?.models?.some(m=>m.id===x.route.slice(7)&&m.input.includes(media.mime==='application/pdf'?'pdf':'image'))))
  if(!trace&&!eligible.length)console.warn('Возможны расходы или исчерпана квота. Отправка заблокирована.')
  for(const item of eligible){
   const reason=safety.check(item.route,()=>{
    simulate?.(item.route)
    return ask({...item,kind:'probe',alternative:item!==eligible.at(-1)},'Reply only OK')
   },item!==eligible.at(-1))
   if(reason){skipped.push(item.route+' — '+reason);continue}
   if(!rank(choose(intent,list,start),intent,read,Date.now()).some(x=>x.route===item.route)){skipped.push('допуск истёк');continue}
   const once=(model,prompt)=>safety.execute(item.route,()=>ask(model,prompt,media))
   const explain=result=>{
    const reason=ctx.route?'продолжение на той же модели':options.length===1?'единственный допущенный маршрут':options[0]!==item?'резерв после проверки доступности':item.advantage||'по рейтингу и профилю задачи'
    const sample=item.bench?' · контроль '+item.bench.passed+'/3, медиана '+item.bench.median+' мс':' · нет свежего сравнения'
    const context=(item.complex?' · сложная задача':'')+(item.personal?' · личных проверок '+item.personal:'')+(item.quota==='low'||item.quota==='reserve'?' · бережём квоту OpenRouter':'')
    return {...result,receipt,first:options[0].route,why:(skipped.length?skipped.join(', ')+' → ':'')+(forced?'выбран провайдер':reason)+' · '+(job?'локальные действия':item.kind==='math'?'расчёт':'текст')+context+sample}
   }
   if(job){
    const result=await job.execute(once({...item,kind:'tools'},job.prompt),event=>log({...event,route:item.route}))
    return explain(memory.record({route:item.route,...result},job,text,ctx))
   }
   const response={route:item.route,answer:once(item,ctx.prompt||text)}
   return explain(panel?response:memory.record(response,job,text,ctx))
  }
  if(ctx.route)throw Error('Предыдущая модель недоступна. История не передана другой модели.')
  throw Error([...skipped,'Нет подтверждённых бесплатных маршрутов. Задача не отправлена.'].join(' · '))
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const send=run()
 if(process.argv[2]==='--verify-slow'){
  let initial,tasks=0
  const client=run(k=>{if(k!=='probe')tasks++},r=>{
   if(!initial){initial=r;throw Object.assign(Error('simulated timeout'),{status:'slow'})}
  })
  const start=Date.now()
  const result=await client('Calculate units to pack from 12 crates of 24 minus 17 damaged. Return only the integer.')
  console.log({initial,route:result.route,answer:result.answer,tasks,total:Date.now()-start,why:result.why})
  if(!initial||initial===result.route||result.answer!=='271'||tasks!==1||!result.why.includes('медленный ответ'))throw Error('Slow recovery failed')
 }else if(process.argv[2]==='--verify-switch'){
  let tasks=0,probes=0
  const client=run(k=>k==='probe'?probes++:tasks++)
  const began=Date.now()
  for(const [route,prompt,want] of [
   [ids[0],'Calculate stock remaining from 840 after 216 sold and 13 returned. Reply only with the integer.','637'],
   [ids[2],'Extract just the unpaid invoice ID: H18 paid, H42 unpaid, H31 cancelled.','H42'],
   [ids[0],'Calculate minutes between 11:35 and 13:02. Return only the integer.','87'],
   [ids[2],'Return just the SKU with lowest stock: AX3 17, BX7 6, CX4 11.','BX7']
  ]){
   const start=Date.now(),before=tasks
   const result=await client(prompt,route)
   console.log(JSON.stringify({route,answer:result.answer,total:Date.now()-start,elapsed:Date.now()-began,tasks,probes}))
   if(tasks!==before+1||result.route!==route||result.answer!==want)throw Error('Switch verification failed')
  }
 }else if(process.argv[2]==='--verify-resilience'){
  for(const [blocked,prompt,want] of [
   ['google/','Calculate remaining order quantity after shipping 83 and 49 of 360 units. Reply only with the integer.','228'],
   ['openrouter/','Extract only the returned parcel ID: RX8 delivered, RX5 returned, RX3 delayed.','RX5']
  ]){
   let tasks=0,blockedCount=0
   const client=run(k=>{if(k!=='probe')tasks++},r=>{
    if(r.startsWith(blocked)){blockedCount++;throw Object.assign(Error('simulated'),{status:429})}
   })
   const result=await client(prompt)
   console.log({blocked,blockedCount,tasks,answer:result.answer,route:result.route,why:result.why})
   if(!blockedCount||tasks!==1||result.answer!==want||result.route.startsWith(blocked))throw Error('Recovery failed')
  }
 }else if(process.argv[2]==='--verify-three'){
  const rows=[],arms=['auto','fixed','gemini'],agents={}
  const targets={fixed:ids[2],gemini:ids[0]}
  for(const arm of arms){
   const meter={calls:0,probes:0}
   agents[arm]={meter,send:run(k=>{meter.calls++;if(k==='probe')meter.probes++})}
  }
  const tasks=[
   ['Calculate units to reorder: target 600, on hand 248, inbound 115. Output just the integer.',600-248-115],
   ['Extract only the incident ID requiring escalation (priority P1 and open): INC71 P2 open, INC38 P1 closed, INC63 P1 open.','INC63'],
   ['Calculate minutes billed for a shift 08:35 to 15:20 with 35 minutes unpaid break. Return only the integer.',405-35],
   ['Return just the SKU missing from the warehouse scan. Manifest: Z11 Z12 Z14 Z21. Scan: Z21 Z11 Z14.','Z12'],
   ['Calculate net receipts in cents: 18 tickets at 450 cents each, 2 fully refunded. Output only the integer.',16*450],
   ['Return only the carrier code offering lowest price with delivery within two days: C3 39 USD 3 days, C8 52 USD 1 day, C5 47 USD 2 days.','C5']
  ]
  for(const [i,[prompt,want]] of tasks.entries()){
   for(let j=0;j<3;j++){
    const arm=arms[(i+j)%3],{send,meter}=agents[arm],before={...meter},start=Date.now()
    const {route,answer,receipt}=await send(prompt,targets[arm])
    if(receipt.route!==route||targets[arm]&&route!==targets[arm])throw Error('Unexpected route')
    const row={i,arm,route,ms:Date.now()-start,calls:meter.calls-before.calls,probes:meter.probes-before.probes,pass:answer===String(want)}
    rows.push(row);console.log(JSON.stringify(row))
   }
  }
  save(join(dir,'impact3.json'),{at:Date.now(),rows})
  if(rows.some(r=>!r.pass))throw Error('Wrong answer')
 }else if(process.argv[2]==='--verify-impact'){
  const rows=[],agents={}
  for(const arm of ['auto','fixed']){
   const meter={calls:0,probes:0}
   agents[arm]={meter,send:run(k=>{meter.calls++;if(k==='probe')meter.probes++})}
  }
  for(const [i,[prompt,want]] of [
   ['Calculate available seats for a conference: capacity 420, booked 318, cancellations 17. Return only the integer.','119'],
   ['Extract the overdue invoice ID only: BA82 paid, BC47 overdue, BG34 pending.','BC47'],
   ['Calculate how many full boxes of 12 can ship from 157 units. Output only the integer.','13'],
   ['Return only the earliest ticket ID by time: TT7 14:20, TT9 13:52, TT2 14:02.','TT9']
  ].entries()){
   for(const arm of i%2?['fixed','auto']:['auto','fixed']){
    const {send,meter}=agents[arm],before={...meter},start=Date.now()
    const {route,answer,receipt,first}=await send(prompt,arm==='fixed'?ids[2]:undefined)
    if(receipt.route!==route||arm==='fixed'&&route!==ids[2])throw Error('Unexpected route')
    const row={i,arm,route,ms:Date.now()-start,calls:meter.calls-before.calls,probes:meter.probes-before.probes,pass:answer===want,primary:first===route}
    rows.push(row);console.log(JSON.stringify(row))
   }
  }
  save(join(dir,'impact.json'),{at:Date.now(),rows})
  if(rows.some(r=>!r.pass))throw Error('Wrong answer')
 }else if(process.argv[2]==='--verify-pair'){
  const rows=[],routes=new Map()
  for(const [i,[kind,prompt,expected]] of cases.entries()){
   const order=['google/','openrouter/']
   if(i%2)order.reverse()
   for(const provider of order){
    const {route,receipt,answer}=await send(prompt,routes.get(provider)||provider)
    if(!route.startsWith(provider)||receipt.route!==route)throw Error('provider mismatch')
    routes.set(provider,route)
    const pass=answer===String(expected)
    rows.push({route,i,pass,ms:receipt.ms})
    console.log(JSON.stringify({i,kind,route,pass,ms:receipt.ms}))
   }
  }
  const report={schema:1,at:Date.now(),rows}
  for(const route of routes.values())for(const kind of ['math','text'])console.log(route,kind,stats(report,route,kind,report.at))
  save(join(dir,'paired-v1.json'),report)
  if(rows.some(x=>!x.pass))throw Error('Incorrect answer')
 }else if(process.argv[2]==='--verify-session'){
  const {unlinkSync,existsSync}=await import('node:fs')
  ensureInbox()
  const name='memory-'+Date.now()+'.txt',path=join(inbox,name)
  if(existsSync(path))throw Error('Existing fixture')
  const routes=new Set()
  try{
   for(const [q,want] of [
    ['Сложи 150 и 35, затем вычти из результата 10',['185.00','175.00']],
    ['Прибавь 5 к результату шага 1',['190.00']],
    ['Сохрани результат в '+name,['Создан '+name]],
    ['Сколько строк в нём?',['1']],
    ['Найди дубликаты: Z3, A1, Z3, A1',['Z3; A1']],
    ['Отсортируй их',['A1; Z3']]
   ]){
    const r=await send(q),out=(r.steps||[r]).map(x=>x.answer)
    console.log(out)
    if(JSON.stringify(out)!==JSON.stringify(want))throw Error('Context mismatch')
    routes.add(r.route.split('/')[0])
   }
   if(readFileSync(path,'utf8')!=='190.00'||routes.size!==2)throw Error('Missing evidence')
   await send('Очисти контекст')
   if(!(await send('Контекст')).answer.includes('задачи: 0'))throw Error('Clear failed')
   console.log('PASS 6 requests, 7 actions, two providers, clear')
  }finally{if(existsSync(path)&&readFileSync(path,'utf8')==='190.00')unlinkSync(path)}
 }else if(process.argv[2]==='--verify-flow'){
  const {unlinkSync,existsSync}=await import('node:fs')
  ensureInbox()
  const tag='flow-'+Date.now(),routes=new Set()
  for(const [num,phrase,expected,saved] of [
   [1,'Посчитай сумму: 1250,50 ₽; −50,25 ₽, затем прибавь к результату 10 и сохрани результат в @, затем покажи SHA256 этого файла',['1200.25','1210.25','Создан @',hash('1210.25')],'1210.25'],
   [2,'Найди дубликаты: B2, A1, B2, A1, затем отсортируй их и сохрани результат шага 1 в @',['B2; A1','A1; B2','Создан @'],'B2; A1'],
   [3,'Сложи 100 и 25, затем вычти из результата 10, затем добавь 5 к результату шага 1, затем сохрани результат шага 2 в @ и посчитай строки в нём',['125.00','115.00','130.00','Создан @','1'],'115.00']
  ]){
   const name=tag+'-'+num+'.txt',path=join(inbox,name)
   if(existsSync(path))throw Error('Fixture exists')
   try{
    const r=await send(phrase.replace('@',name))
    console.log(r.answer)
    if(r.steps.length!==expected.length||r.steps.some((step,i)=>step.answer!==expected[i].replace('@',name))||readFileSync(path,'utf8')!==saved||num===1&&!r.repairs.length)throw Error('Wrong result transfer')
    routes.add(r.route.split('/')[0])
   }finally{if(existsSync(path)&&readFileSync(path,'utf8')===saved)unlinkSync(path)}
  }
  if(routes.size!==2)throw Error('Both providers required')
  console.log('PASS 3 chains 12 steps')
 }else if(process.argv[2]==='--verify-batch'){
  const {unlinkSync}=await import('node:fs')
  ensureInbox()
  const name='chain-'+Date.now()+'.txt',value='Счёт 205 оплачен',p=join(inbox,name)
  const routes=new Set()
  try{
   for(const [q,tools,want] of [
    ['Создай файл '+name+' с текстом «'+value+'», затем посчитай строки в нём и покажи SHA256 этого файла',['create','lines','sha256'],['Создан '+name,'1',hash(value)]],
    ['Какая версия Git установлена? Затем покажи версию Node.js и перечисли провайдеров OpenRouter',['git_version','node_version','providers'],[/^git version [0-9]/,process.version,/^Поставщики: [1-9]/]],
    ['Посчитай сумму платежей: 1000,55; 30; -15,25, затем найди дубликаты: B2, R5, B2 и отсортируй: X20, X3, X1',['sum','duplicates','sort'],['1015.30','B2','X1; X3; X20']]
   ]){
    const r=await send(q)
    if(r.steps?.length!==tools.length||r.steps.some(({tool,answer},i)=>tool!==tools[i]||(typeof want[i]==='string'?answer!==want[i]:!want[i].test(answer))))throw Error('Wrong batch result')
    if(readFileSync(p,'utf8')!==value)throw Error('Readback failed')
    console.log(r.steps.map(x=>[x.tool,x.answer.slice(0,42)]))
    routes.add(r.route.split('/')[0])
   }
   if(routes.size!==2)throw Error('Expected two providers')
   console.log('PASS 3 chains 9 steps')
  }finally{try{if(readFileSync(p,'utf8')===value)unlinkSync(p)}catch(e){if(e.code!=='ENOENT')throw e}}
 }else if(process.argv[2]==='--verify-natural'){
  const {unlinkSync}=await import('node:fs')
  const name='test-'+Date.now()+'.txt',body='Заказ 524 оплачен'
  const providers=new Set()
  let created=false
  try{
   for(const [line,tool,want] of [
    ['Создай файл '+name+' с текстом «'+body+'»','create','Создан '+name],
    ['Сколько строк в '+name+'?','lines','1'],
    ['Найди «Заказ 524» в файле '+name,'search','Найдено строк: 1 · 1'],
    ['Какая версия Git установлена?','git_version',/^git version [0-9]/],
    ['Посчитай сумму платежей: 1250,50; 349; -20,25','sum','1579.25'],
    ['Найди дубликаты заказов: X7, B8, X7','duplicates','X7'],
    ['Покажи бесплатные модели OpenRouter','free_list',/^Бесплатные: [1-9]/]
   ]){
    const r=await send(line)
    if(r.tool==='create')created=true
    console.log(r.tool,r.answer.slice(0,70))
    if(r.tool!==tool||(typeof want==='string'?r.answer!==want:!want.test(r.answer)))throw Error('Wrong natural result')
    providers.add(r.route.split('/')[0])
    if(readFileSync(join(inbox,name),'utf8')!==body)throw Error('Wrong file contents')
   }
   if(providers.size!==2)throw Error('Expected two providers')
   console.log('PASS 7/7 natural')
  }finally{if(created&&readFileSync(join(inbox,name),'utf8')===body)unlinkSync(join(inbox,name))}
 }else if(process.argv[2]==='--verify-expanded'){
  const {writeFileSync,unlinkSync}=await import('node:fs')
  ensureInbox()
  const tag='test160-'+Date.now(),names=[tag+'.txt',tag+'.json',tag+'.js']
  const body='["A","B","A"]',files=[]
  const blob=createHash('sha1').update('blob '+Buffer.byteLength(body)+'\0'+body).digest('hex')
  const seen=new Set()
  try{
   for(const name of names){
    const path=join(inbox,name),value=name.endsWith('.js')?'throw new Error("never execute")':body
    writeFileSync(path,value,{flag:'wx'});files.push([path,value])
   }
   for(const [command,expect] of [
    ['/file поиск | '+names[0]+' | "A"','Найдено строк: 1 · 1'],
    ['/file сравнить | '+names[0]+' | '+names[1],'Совпадают'],
    ['/file json | '+names[1],'JSON корректен · элементов: 3'],
    ['/term синтаксис | '+names[2],'Синтаксис JavaScript корректен'],
    ['/term хеш | '+names[0],blob],
    ['/api бесплатные',/^Бесплатные: [1-9]\d* · [\w./-]+:free/],
    ['/api поставщики',/^Поставщики: [1-9]\d* · .+/]
   ]){
    const {answer,route,tool}=await send(command)
    console.log(tool,answer.slice(0,100))
    if(typeof expect==='string'?answer!==expect:!expect.test(answer))throw Error('Unexpected action result')
    seen.add(route.split('/')[0])
   }
   if(seen.size!==2)throw Error('Both branches required')
   console.log('PASS 7/7')
  }finally{for(const [p,value] of files)if(readFileSync(p,'utf8')===value)unlinkSync(p)}
 }else if(process.argv[2]==='--verify-actions'){
  const name='check-'+Date.now()+'.txt',value='Invoice 2026: 2340.50'
  const routes=new Set()
  for(const [cmd,expected] of [
   ['/file создать | '+name+' | '+value,'Создан '+name],
   ['/file строки | '+name,'1'],
   ['/file sha256 | '+name,hash(value)],
   ['/term git',/^git version [0-9]/],
   ['/term node',process.version],
   ['/api модели',/^[1-9][0-9]*$/]
  ]){
   const result=await send(cmd)
   if(typeof expected==='string'?result.answer!==expected:!expected.test(result.answer))throw Error('Wrong action result')
   routes.add(result.route.split('/')[0])
   console.log(result.tool,result.answer)
   if(result.tool==='create'&&readFileSync(join(inbox,name),'utf8')!==value)throw Error('Readback failed')
  }
  if(routes.size!==2)throw Error('Both providers required')
  console.log('PASS 6/6')
 }else if(process.argv[2]==='--verify-tools'){
  for(const [line,tool,want,prefix] of [
   ['/tools Сумма оплат с учётом возврата | 1850,50; 960; -315,75','sum','2494.75','google/'],
   ['/tools Найди дубликаты заказов | AB21; AC17; AV42; AC17','duplicates','AC17','openrouter/'],
   ['/tools Посчитай число уникальных клиентов | C1; C1; C2; C3; C2','unique_count','3','google/'],
   ['/tools Отсортируй номера накладных | INV12; INV3; INV2','sort','INV2; INV3; INV12','openrouter/']
  ]){
   const result=await send(line)
   console.log(result)
   if(result.tool!==tool||result.answer!==want||!result.route.startsWith(prefix))throw Error('Tool verification failed')
  }
 }else if(process.argv[2]==='--verify-ranked'){
  for(const [text,want,kind] of [['Calculate the invoice after refund: 952 minus 187. Output just the number.','765','math'],['Extract only the tracking ID from this notification: parcel ZX-408 delivered Tuesday.','ZX-408','text']]){
   const {route,answer,receipt,why,first}=await send(text)
   const sample=stats(read('paired-v1'),route,kind,Date.now())
   console.log(route,why,receipt.tariff,answer)
   if(!sample||first!==route||receipt.route!==route||answer!==want||!why.includes('медиана '+sample.median+' мс'))throw Error('Ranked verification failed')
  }
 }else if(process.argv[2]==='--verify'){
  for(const [text,want,prefix] of [['Calculate total invoice amount: 175 + 24 + 63 + 16. Reply only with the number.','278','google/'],['Extract only the invoice ID from: Invoice INV-2207 paid. Return just the ID.','INV-2207','openrouter/']]){
   const {route,answer,receipt,why}=await send(text)
   if(!why||receipt.route!==route||!receipt.tariff)throw Error('Missing route evidence')
   console.log(why,receipt.tariff)
   console.log(answer)
   if(answer!==want||!route.startsWith(prefix))throw Error('Verification failed')
  }
 }else{
  const rl=createInterface({input:process.stdin,output:process.stdout})
  console.log('Автовыбор · Пишите обычными фразами. До пяти действий через «затем». Напишите «Помощь» для примеров, «Выход» для завершения.')
  console.log('Например: Сколько строк в отчёт.txt? · Какая версия Git? · Покажи бесплатные модели OpenRouter')
  console.log('Память вкладки: 30 минут бездействия. «Контекст» · «Очисти контекст» · «Продолжи: вопрос».')
  console.log('Папка:',inbox,'· Прочие вопросы могут передаваться модели. Не вводите секреты.')
  for await(const line of rl){if(line==='/exit'||/^выход$/iu.test(line.trim()))break;try{
   const began=Date.now(),result=await send(line)
   console.log(result.answer)
   if(result.receipt)console.log(result.why+'\nМаршрут подтверждён · '+result.receipt.tariff+' · запрос '+result.receipt.ms+' мс · всего '+(Date.now()-began)+' мс · правильность ответа не оценивалась')
   if(result.notice)console.log(result.notice)
   if(result.route)console.log('Модель: '+result.route+(result.tool?' · Выполнено локально':''))
  }catch(e){console.error(e.code==='EEXIST'?'Файл уже существует. Выберите другое имя.':e.code==='ENOENT'?'Файл не найден в папке обмена.':e.message)}}
  rl.close()
 }
}
