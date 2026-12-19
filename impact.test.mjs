import assert from 'node:assert/strict'
import {summarize} from './src/impact.mjs'
const at=Date.now(),rows=['auto','fixed'].flatMap(arm=>Array.from({length:4},(_,i)=>({arm,i,pass:true,ms:arm==='auto'?100:200,route:arm==='auto'?'google/gemini-3.1-flash-lite':'openrouter/nvidia/nemotron-3.5-lightning:free',calls:i?1:2,probes:i?0:1})))
const d={at,rows}
assert.equal(summarize(d).pick,'auto')
assert.equal(summarize(d).auto.calls,5)
rows[0].pass=false
assert.equal(summarize(d).pick,'fixed')
rows[4].pass=false
assert.equal(summarize(d).pick,'tie')
assert.equal(summarize(d,at+604800000),null)
assert.equal(summarize({at,rows:rows.slice(1)}),null)
rows[5].route='paid'
assert.equal(summarize(d),null)
