// Offline checks. Load the release file with an in-memory DNS and HTTPS transport.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
const src=readFileSync(new URL('./adapter.mjs',import.meta.url),'utf8')
const test=src.replace("import {request as mrdRequest} from 'node:https'","const mrdRequest=globalThis.testTransport").replace("import {lookup as mrdLookup} from 'node:dns/promises'","const mrdLookup=globalThis.testResolver")
assert(!test.includes("from 'node:https'")&&!test.includes("from 'node:dns/promises'"))
let ips=['8.8.8.8'],calls=0,status=200
globalThis.testResolver=async()=>ips.map(address=>({family:4,address}))
globalThis.testTransport=(opts,cb)=>{
 calls++
 assert.equal(opts.hostname,'8.8.8.8');assert.equal(opts.servername,'openrouter.ai')
 assert.equal(opts.headers.Host,'openrouter.ai');assert.equal(opts.rejectUnauthorized,true)
 const req=new EventEmitter()
 req.end=()=>{const res=Object.assign(new EventEmitter(),{statusCode:status,destroy(){}})
 cb(res);if(status===200){res.emit('data',Buffer.from('{"data":[]}'));res.emit('end')}}
 return req
}
const {mrdGet,expected,mrdPublic}=await import('data:text/javascript;base64,'+Buffer.from(test+'\nexport {mrdGet,expected,mrdPublic}').toString('base64'))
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