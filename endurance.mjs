import {dispatcher} from './src/dispatch.mjs'
import assert from 'node:assert/strict'
const send=dispatcher()
const tests=[
 ['Calculate remaining seats for 780 capacity, 432 booked and 15 released. Return only integer.','363'],
 ['Extract the failed build ID only: B42 passed, B47 failed, B49 pending.','B47'],
 ['JavaScript code review: what does [2,5,8].filter(x=>x>3).reduce((a,b)=>a+b,0) return? Only the number.','13'],
 ['Document: Contract AC-721 expires 2028-07-10. Return only the ISO date.','2028-07-10'],
 ['Calculate minutes between 07:46 and 09:13. Output only number.','87'],
 ['Analyze shipment delays: AX 17 min, BB 12 min, CK 26 min. Output only ID of most delayed shipment.','CK']
]
for(let i=0;i<12;i++){
 const [text,want]=tests[i%6]
 const r=await send({text,consent:true})
 console.log(JSON.stringify({i,ms:r.ms,route:r.receipt?.route,calls:r.calls,ok:r.answer===want,error:r.error}))
 assert.equal(r.answer,want)
}
process.exitCode=0
