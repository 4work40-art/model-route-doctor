import {parentPort} from 'node:worker_threads'
import {run} from '../auto.mjs'
let calls=0
const send=run(()=>calls++,null,true)
let idle
parentPort.on('message',async ({text,provider,media})=>{
 clearTimeout(idle)
 const start=Date.now()
 calls=0
 try{
  const {answer,receipt,why}=await send(text,provider==='auto'?undefined:provider+'/',media)
  parentPort.postMessage({answer:answer.slice(0,12000),receipt,why,calls,ms:Date.now()-start})
 }catch{parentPort.postMessage({error:'unavailable',calls})}
 idle=setTimeout(()=>parentPort.close(),120000)
})
