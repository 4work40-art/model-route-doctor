import {compareThree} from './src/impact.mjs'
import assert from 'node:assert/strict'
const g='google/gemini-3.1-flash-lite',o='openrouter/nvidia/nemotron-3.5-lightning:free'
const rows=['auto','fixed','gemini'].flatMap(arm=>Array.from({length:6},(_,i)=>({arm,i,route:arm==='fixed'?o:g,ms:arm==='auto'?100:200,calls:1,probes:0,pass:true})))
const d={rows,at:Date.now()}
assert.equal(compareThree(d).pick,'tie')
rows[0].route=o
assert.equal(compareThree(d).pick,'auto')
rows[0].pass=false
assert.equal(compareThree(d).pick,'tie')
rows[6].pass=false
assert.equal(compareThree(d).pick,'gemini')
assert.equal(compareThree(d,d.at+604800000),null)
for(const field of [{route:g},{i:2},{ms:-1},{calls:4},{pass:'true'}]){
 const broken=structuredClone(d)
 Object.assign(broken.rows[6],field)
 assert.equal(compareThree(broken),null)
}
assert.equal(compareThree({...d,rows:rows.slice(1)}),null)
