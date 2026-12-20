import assert from 'node:assert/strict'
import {rank,quota,attachment} from './src/policy45.mjs'
import {dispatcher} from './src/dispatch.mjs'
const at=1760123456789,q={remaining:1,limit:100,at}
assert.equal(quota(q,at),'reserve')
assert.equal(quota(q,at+120000),'unknown')
assert.equal(quota(q,at-1),'unknown')
const list=['google/a','openrouter/b'].map((route,i)=>({route,score:i*.5,kind:'text'}))
const rows=Array(6).fill({kind:'text',model:'google/a',at,ok:true,cost:0})
const pick=(text,remaining)=>rank(list,text,k=>k==='daily'?{...q,remaining}:rows,at)
assert.equal(pick('short',1).length,1)
assert.equal(pick('short',9)[0].route,'google/a')
assert.equal(pick('short',90)[0].route,'openrouter/b')
assert.equal(pick('analyze',90)[0].route,'google/a')
const send=dispatcher()
for(const m of [{mime:'image/png',data:'file:///x'},{mime:'application/pdf',data:'a'.repeat(1048577)},{mime:'image/svg+xml',data:'AAAA'}])assert.equal(attachment(m),false)
for(const provider of ['invalid','openrouter','auto'])assert.equal((await send({provider,text:'test',consent:true,media:{mime:'application/pdf',data:'JVBERi0='}})).error,'input')
console.log('PASS quota, profiles, expiry, file types, consent, provider isolation')
