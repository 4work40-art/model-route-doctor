import {Worker} from 'node:worker_threads'
export function dispatcher(){
 let worker,busy=false
 return async input=>{
  if(input?.consent!==true||typeof input.text!=='string'||!input.text.trim()||input.text.length>2000||input.text.includes('\0'))return {error:'input'}
  if(busy)return {error:'busy'}
  busy=true
  try{
   if(!worker){
    const w=new Worker(new URL('./runner.mjs',import.meta.url),{execArgv:[]})
    w.once('exit',()=>{if(worker===w)worker=null})
    worker=w
   }
   const w=worker
   return await new Promise(resolve=>{
    w.ref()
    function finish(result){w.off('message',finish);w.off('error',fail);w.off('exit',fail);w.unref();resolve(result)}
    function fail(){finish({error:'unavailable'})}
    w.once('message',finish);w.once('error',fail);w.once('exit',fail)
    w.postMessage(input.text)
   })
  }catch{return {error:'unavailable'}}finally{busy=false}
 }
}
