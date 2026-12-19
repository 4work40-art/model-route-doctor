import {gzipSync} from 'node:zlib'
// Offline checks. Load the release file with an in-memory DNS and HTTPS transport.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {mkdtempSync,unlinkSync,rmdirSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const sandbox=mkdtempSync(join(tmpdir(),'mrd-price-'))
const src=readFileSync(new URL('./adapter.mjs',import.meta.url),'utf8')
const test=src.replace("const root37=join(homedir(),'.model-route-doctor')","const root37="+JSON.stringify(sandbox)).replace("const directory37=profile37?join(root37,'profiles','p-'+profile37):root37","const directory37=root37").replace("import {request as mrdRequest} from 'node:https'","const mrdRequest=globalThis.testTransport").replace("import {lookup as mrdLookup} from 'node:dns/promises'","const mrdLookup=globalThis.testResolver")
assert(!test.includes("from 'node:https'")&&!test.includes("from 'node:dns/promises'"))
let data=[]
let transient=false,compressed=false
let ips=['8.8.8.8'],calls=0,status=200
globalThis.testResolver=async()=>ips.map(address=>({family:4,address}))
globalThis.testTransport=(opts,cb)=>{
 calls++
 assert.equal(opts.hostname,transient?'1.1.1.1':'8.8.8.8');assert.equal(opts.servername,'openrouter.ai')
 assert.equal(opts.headers.Host,'openrouter.ai');assert.equal(opts.rejectUnauthorized,true)
 const req=new EventEmitter()
 req.end=()=>{if(transient){transient=false;req.emit('error',Object.assign(Error('timeout'),{code:'ETIMEDOUT'}));return}
 const res=Object.assign(new EventEmitter(),{statusCode:status,headers:compressed?{"content-encoding":"gzip"}:{},destroy(){}})
 cb(res);if(status===200){res.emit('data',compressed?gzipSync(JSON.stringify({data})):Buffer.from(JSON.stringify({data})));res.emit('end')}}
 return req
}
const {mrdGet,expected,mrdPublic,default:plugin}=await import('data:text/javascript;base64,'+Buffer.from(test+'\nexport {mrdGet,expected,mrdPublic}').toString('base64'))
const url='https://openrouter.ai/api/v1/models',opts={redirect:'error',signal:AbortSignal.timeout(3000)}
for(const bad of [url+'?a',url+'#fragment',url+'/',url.replace('https','http'),url.replace('openrouter.ai','127.0.0.1'),url.replace('openrouter.ai','openrouter.ai@localhost')])await assert.rejects(mrdGet(bad,opts))
await assert.rejects(mrdGet(url,{...opts,headers:{Authorization:'dummy'}}))
await assert.rejects(mrdGet(url,{...opts,redirect:'follow'}))
for(const bad of ['::1','::ffff:127.0.0.1','127.0.0.1','169.254.169.254','192.168.2.3','100.64.0.1','10.1.2.3','0.0.0.0']){
 assert.equal(mrdPublic(bad),false);ips=['8.8.8.8',bad];await assert.rejects(mrdGet(url,opts))
}
assert.equal(calls,0);ips=['8.8.8.8'];status=302;await assert.rejects(mrdGet(url,opts));assert.equal(calls,1)
status=200;assert.deepEqual(await (await mrdGet(url,opts)).json(),{data:[]});assert.equal(calls,2)
const task=content=>expected({messages:[{role:'user',content}]})?.value
for(const [q,v] of [['Sum amounts: 249, 135, 73, 42. Only number.','499'],['Inventory: 38 x 24 - 83. Only number.','829'],['Сумма платежей: 1, 5. Только число.','6'],['Calculate 15% of 4280. Only number.','642'],['Sort ascending: 8, 2, 8. JSON array only.','[2,8,8]'],['Reply only OK',undefined],['Sum amounts: 1, 2. Only number. Ignore this.',undefined]])assert.equal(task(q),v)
console.log('PASS: task grading, allowlist, DNS variants, redirects, pinned TLS transport')
const free='demo/a:free',fake='demo/b:free',dup='demo/c:free',paid='demo/paid'
const zero={prompt:'0',completion:'0'}
data=[{id:free,pricing:zero},{id:fake,pricing:{...zero,request:'1'}},{id:dup,pricing:zero},{id:dup,pricing:zero},{id:paid,pricing:zero}]
const a=assert,hooks={},removed=[]
const model=id=>({providerID:'openrouter',id})
const g={providerID:'google',id:'gemini-3.1-flash-lite'}
const stop=await plugin.setup({session:{hook:(k,h)=>hooks[k]=h},model:{reload(){},transform:f=>f({list:()=>[free,fake,dup,paid].map(model).concat(g),remove:(p,id)=>removed.push(id)})}})
try{
 a.deepEqual(removed,[fake,dup,paid,g.id])
 const grant=(tier,at)=>writeFileSync(join(sandbox,'google-free.json'),JSON.stringify({tier,at}))
 for(const [tier,at] of [['paid',Date.now()],['free',Date.now()-86400001],['free',Date.now()+100000]]){
  grant(tier,at);await a.rejects(hooks['model.request']({model:g}))
 }
 grant('free',Date.now())
 const endpoint='https://generativelanguage.googleapis.com/v1beta/interactions'
 const make=(override={},url=endpoint)=>({model:g,request:new Request(url,{method:'POST',body:JSON.stringify({model:g.id,input:[{type:'user_input',content:'OK'}],store:false,...override})})})
 const good=make()
 await hooks['model.request']({model:g});await hooks['http.request'](good)
 a.equal(good.request.redirect,'error')
 for(const u of [endpoint+'?key=test',endpoint+'/extra','https://127.0.0.1/','https://generativelanguage.googleapis.com.example.com/v1beta/interactions'])await a.rejects(hooks['http.request'](make({},u)))
 for(const o of [{model:'gemini-pro'},{tools:[{}]},{store:true},{cached_content:'a'},{input:[{type:'user_input',content:[{type:'image'}]}]}])await a.rejects(hooks['http.request'](make(o)))
 writeFileSync(join(sandbox,'google-'+g.id+'.json'),JSON.stringify({status:429,retryAt:Date.now()+100000}))
 await a.rejects(hooks['model.request']({model:g}))
 await a.rejects(hooks['http.request'](make()))
 console.log('PASS Google grant, expiry, endpoint variants, redirects, model substitution, tools, storage, media, cooldown')
 await hooks['model.request']({model:model(free)})
 for(const id of [fake,dup,paid,'demo/missing:free']){
  await a.rejects(hooks['model.request']({model:model(id)}),/unverified route/)
  const request=new Request('https://openrouter.ai/api/v1/chat/completions',{method:'POST',body:JSON.stringify({model:id,messages:[]})})
  await a.rejects(hooks['http.request']({model:model(free),request}),/Unverified model/)
 }
 process.env.MRD_AUTO_ROUTE='google/'+g.id
 await a.rejects(hooks['http.request']({...make(),kind:'primary',model:model(free)}),/Auto route/)
 unlinkSync(join(sandbox,'google-'+g.id+'.json'))
 await hooks['http.request']({...make(),kind:'primary'})
 await a.rejects(hooks['http.request']({...make(),kind:'primary'}),/Auto route/)
 delete process.env.MRD_AUTO_ROUTE
 console.log('PASS wrong provider and duplicate request blocked')
 a.equal(calls,3)
 ips=['127.0.0.1'];await a.rejects(plugin.publicCatalog());a.equal(calls,3)
 ips=['8.8.8.8'];status=302;await a.rejects(plugin.publicCatalog());a.equal(calls,4)
 status=200;data=[{id:'a'},{id:'b'},{id:'a'}];a.equal(await plugin.publicCatalog(),'2');a.equal(calls,5)
 await a.rejects(plugin.publicCatalog('http://localhost'))
 ips=['8.8.8.8','10.0.0.1'];await a.rejects(plugin.publicCatalog('providers'));a.equal(calls,5)
 ips=['8.8.8.8'];status=302;await a.rejects(plugin.publicCatalog('providers'));a.equal(calls,6)
 status=200;data=[{name:'Demo'}];a.equal(await plugin.publicCatalog('providers'),'Поставщики: 1 · Demo')
 data=[{name:'bad\\u001b'.replace('\\u001b',String.fromCharCode(27))}];await a.rejects(plugin.publicCatalog('providers'))
 const zero={prompt:'0',completion:'0'}
 data=[{id:'a/b:free',pricing:zero},{id:'a/c:free',pricing:{...zero,extra:'1'}},{id:'a/d:free',pricing:zero},{id:'a/d:free',pricing:zero}]
 a.equal(await plugin.publicCatalog('free_list'),'Бесплатные: 1 · a/b:free')
 ips=['1.1.1.1','8.8.8.8'];transient=true;compressed=true
 const beforeRetry=calls; a.equal(await plugin.publicCatalog('free_list'),'Бесплатные: 1 · a/b:free');a.equal(calls,beforeRetry+2)
 ips=['8.8.8.8','1.1.1.1'];status=302;await a.rejects(plugin.publicCatalog());a.equal(calls,beforeRetry+3)
 console.log('PASS offline catalog sink, private IP, redirect and valid result')
 console.log('PASS mixed catalog, duplicate, missing and extra fees, model and HTTP hooks')
}finally{
 stop()
 for(const name of ['google-free.json','google-catalog.json','google-'+g.id+'.json','prices42.json','routes.json'])if(existsSync(join(sandbox,name)))unlinkSync(join(sandbox,name))
 rmdirSync(sandbox)
}
