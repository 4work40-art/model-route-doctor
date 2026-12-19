import assert from 'node:assert/strict'
import {guard} from './resilience.mjs'
import {catalogue} from './switch.mjs'
let now=1000,refreshes=0,probes=0
const g=guard(()=>now)
const load=catalogue(async()=>{refreshes++;return ['test']},async()=>now,()=>now)
for(let step=0;step<8640;step++){
 const x=await load()
 assert.equal(x.reused,step%3!==0)
 const reason=g.check('test',()=>{probes++;return 'OK'},true)
 assert.equal(reason,null)
 now+=10000
}
assert.equal(refreshes,2880)
assert.equal(probes,288)
console.log('PASS simulated day only, 8640 requests, 2880 refreshes, 288 probes')
