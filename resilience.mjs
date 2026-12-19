export function guard(now=Date.now){
 const held=new Map(),ready=new Map()
 function fail(r,status){
  ready.delete(r)
  const reason=status===429?'лимит 429':status==='slow'?'медленный ответ':'нет подтверждения'
  held.set(r,{reason,until:now()+(status===429?300000:60000)})
  return reason
 }
 function check(r,probe,alternate){
  const h=held.get(r)
  if(h?.until>now())return h.reason
  if(ready.get(r)>now())return null
  const start=now()
  try{
   if(probe()!=='OK')return fail(r)
  }catch(e){return fail(r,e?.status)}
  if(alternate&&now()-start>20000)return fail(r,'slow')
  held.delete(r)
  ready.set(r,now()+300000)
  return null
 }
 function execute(r,send){
  const start=now()
  try{
   const answer=send()
   if(now()-start>30000)fail(r,'slow')
   return answer
  }catch(e){fail(r,e?.status);throw e}
 }
 return {check,execute}
}
