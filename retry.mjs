export async function readOnceMore(fn,emit){
 try{return await fn()}catch(e){
  if(!['EBUSY','EAGAIN','EINTR'].includes(e.code))throw e
  emit({event:'tool_repair',reason:'Повтор чтения после временной блокировки'})
  await new Promise(resolve=>setTimeout(resolve,150))
  return fn()
 }
}