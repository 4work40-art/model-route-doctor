import test from 'node:test'
import assert from 'node:assert/strict'
import {guard} from './resilience.mjs'
import {rank} from './src/policy45.mjs'
test('P26 isolate cooldown, no replay, recovery at boundary',()=>{
 let t=0,n=0
 const g=guard(()=>t)
 assert.throws(()=>g.execute('a',()=>{n++;throw {status:429}}))
 assert.equal(g.check('b',()=> 'OK',true),null)
 t=299999
 assert.ok(g.check('a',()=>{n++;return 'OK'},true))
 assert.equal(n,1)
 t++
 assert.equal(g.check('a',()=>{n++;return 'OK'},true),null)
 assert.equal(n,2)
})
test('P27 quota reserve dominates high recommendation score',()=>{
 const t=1797771000000
 const a=[{route:'openrouter/a:free',score:2,kind:'text'},{route:'google/b',score:0,kind:'text'}]
 const choose=(remaining,at=t)=>rank(a,'analyze',k=>k==='daily'?{at,limit:100,remaining}:[],t)
 assert.deepEqual(choose(1).map(x=>x.route),['google/b'])
 assert.equal(choose(10)[0].route,'google/b')
 assert.equal(choose(11)[0].route,'openrouter/a:free')
 assert.equal(choose(1,t-120000)[0].quota,'unknown')
 assert.equal(choose(1,t+1)[0].quota,'unknown')
})