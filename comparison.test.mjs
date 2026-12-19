import assert from 'node:assert/strict'
import {cases,stats} from './comparison.mjs'
import {choose} from './auto.mjs'
const g='google/gemini-3.1-flash-lite',o='openrouter/nvidia/nemotron-3.5-lightning:free',at=Date.now()
const rows=[g,o].flatMap(route=>cases.map((_,i)=>({route,i,pass:true,ms:[90,10,50][i%3]})))
const report={schema:1,at,rows}
const data={'paired-v1':report,'google-free':{tier:'free',at},'google-catalog':{at,models:[{id:g.slice(7),eligible:true,input:['text']}]},prices42:{at,free:[o.slice(11)]}}
const pick=()=>choose('calculate',[g,o],at,k=>data[k],at)[0]
assert.deepEqual(stats(report,g,'math',at),{passed:3,median:50})
assert.equal(pick().route,g)
for(const x of rows)if(x.route===o)x.ms*=3
data.ratings=Array(3).fill({at,kind:'text',model:o,ok:true,cost:0})
assert.equal(choose('extract',[g,o],at,k=>data[k],at)[0].route,g)
for(const x of rows)if(x.route===o)x.ms/=3
rows[0].pass=false
assert.equal(pick().route,o)
assert.equal(stats(report,g,'text',at).passed,3)
for(const bad of [{at:at+1},{at:at-604800000},{rows:rows.slice(1)},{rows:[rows[1],...rows.slice(1)]},{rows:[null,...rows.slice(1)]},{rows:rows.map(x=>({...x,ms:-1}))}])assert.equal(stats({...report,...bad},g,'math',at),null)
data.prices42.free=[]
assert.equal(pick().route,g)
console.log('PASS paired quality, median, expiry, invalid reports and tariff gate')
