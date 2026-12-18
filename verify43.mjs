import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
const home=mkdtempSync(join(tmpdir(),'mrd43-'))
process.env.HOME=process.env.USERPROFILE=home
delete process.env.MRD_PROFILE_ID
const dir=join(home,'.model-route-doctor');mkdirSync(dir)
const hash=x=>createHash('sha256').update(x).digest('hex')
const put=(key,v)=>writeFileSync(join(dir,key+'.json'),JSON.stringify(v))
const model='test/route:free',at=Date.now()-5000
const rows=Array.from({length:10},(_,i)=>({model,kind:'math',status:200,ok:true,at:at-i,ms:20,cost:0,id:hash(String(i))}))
const health={id:model,at,status:200,until:0,pass:10,total:10}
put('health-'+hash(model),health)
put('prices42',{at,free:[model]})
put('ratings',rows)
let snapshot,signal,calls=0
const mod=await import('./src/status.mjs')
const dispose=mod.default({commands:{register(){}},events:{on(n,f){signal=f}},host:{async call(k){calls++;return k==='workspace.readContext'?{workspaceId:'a',terminals:[]}:{agents:[]}}},panels:{handle(k,f){snapshot=f}}})
try{
 const read=async()=>{await new Promise(r=>setTimeout(r,25));return (await snapshot({refresh:true})).insights[0]}
 const first=await read();assert(first.ready);assert.equal(first.successMs,200)
 const frame=await snapshot({}),before=calls
 assert((await snapshot({since:frame.revision})).unchanged);assert.equal(calls,before)
 signal();assert(!(await snapshot({since:frame.revision})).unchanged)
 put('health-'+hash(model),{...health,status:429,until:Date.now()+10000})
 assert(!(await read()).ready)
 put('health-'+hash(model),health)
 put('prices42',{at:at-300001,free:[model]});assert(!(await read()).ready)
 put('prices42',{at,free:[model]})
 put('ratings',rows.slice(0,4));assert(!(await read()).ready)
 rows[0].ok=rows[1].ok=false;put('ratings',rows)
 const drop=await read();assert(drop.drop&&!drop.ready)
 put('ratings',[{...rows[2],kind:'tools'},{...rows[3],kind:'code'}]);assert.equal(await read(),undefined)
 console.log('PASS recommendation, small sample, stale prices, cooldown, degradation, unverified tools/code, fast refresh')
}finally{dispose();rmSync(home,{recursive:true,force:true})}