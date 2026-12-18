// Local preparation for stages 55–57. No execution or ingestion from model output.
// Caller must supply observations from a trusted runner with independent expectations.
export function outcome(run){
 if(!run||run.boundary!=='PASS'||run.cost!==0||run.status!==200||
   !/^[a-f0-9]{64}$/.test(run.id||'')||!/^[-\w.]+\/[-\w.]+:free$/.test(run.model||'')||
   run.model!==run.requested||!Number.isSafeInteger(run.at)||run.at<1||
   !Number.isFinite(run.ms)||run.ms<0||run.completed!==true)return null
 const {id,model,at,ms,kind}=run
 let ok
 if(kind==='code'){
  if(![run.total,run.passed,run.exit].every(Number.isSafeInteger)||run.total<=0||run.passed<0||run.passed>run.total||run.skipped!==0||run.exit<0)return null
  ok=run.total===run.passed&&run.exit===0
 }else if(kind==='tools'){
  if(run.calls!==1||run.tool!=='read'||run.authorized!==true||
    ![run.expectedHash,run.observedHash].every(v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)))return null
  ok=run.expectedHash===run.observedHash
 }else return null
 return {id,at,ms,kind,model,ok,verified:true,boundary:'PASS',status:200,cost:0,source:'runner'}
}
export function byTask(rows){
 const groups=new Map(),seen=new Map()
 for(const row of rows){
  const current=outcome(row)
  if(!current)continue
  const old=seen.get(current.id)
  if(old===null)continue
  seen.set(current.id,old&&JSON.stringify(old)!==JSON.stringify(current)?null:current)
 }
 for(const x of seen.values()){
  if(!x)continue
  const key=x.kind+'|'+x.model
  const a=groups.get(key)||{kind:x.kind,model:x.model,n:0,hits:0}
  a.n++;a.hits+=Number(x.ok);groups.set(key,a)
 }
 return [...groups.values()].sort((a,b)=>a.kind.localeCompare(b.kind)||b.hits/b.n-a.hits/a.n||b.n-a.n)
}