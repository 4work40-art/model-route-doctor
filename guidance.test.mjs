import assert from 'node:assert/strict'
import {trend,report} from './src/guidance.mjs'
import {dispatcher} from './src/dispatch.mjs'
const samples=Array.from({length:10},(_,i)=>({ms:i<5?3000:1000,ok:true}))
assert.equal(trend(samples),'slow')
assert.equal(trend(samples.slice(1)),null)
samples[0].ok=samples[1].ok=false
assert.equal(trend(samples),'quality')
assert.deepEqual(report(null),[])
const auto={ms:2000,calls:7,correct:6}
assert.equal(report({auto,gemini:{...auto,ms:1000},fixed:auto})[0].seconds,-1)
const ask=dispatcher()
for(const text of ['','x'.repeat(2001),'x\0',{}])assert.equal((await ask({consent:true,text})).error,'input')
assert.equal((await ask({text:'test'})).error,'input')
