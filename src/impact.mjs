export function compareThree(d,now=Date.now()){
 if(!Number.isSafeInteger(d?.at)||now<d.at||now-d.at>=604800000||!Array.isArray(d.rows)||d.rows.length!==18)return null
 const routes=['google/gemini-3.1-flash-lite','openrouter/nvidia/nemotron-3.5-lightning:free','google/gemini-3.5-flash-lite']
 const arms=['auto','fixed','gemini'],out={mix:[0,0,0]}
 for(const arm of arms){
  const s=out[arm]={correct:0,ms:0,calls:0,probes:0}
  for(let i=0;i<6;i++){
   const x=d.rows.find(r=>r?.arm===arm&&r.i===i)
   if(!x||typeof x.pass!=='boolean'||!Number.isSafeInteger(x.ms)||x.ms<1||x.ms>600000||!Number.isInteger(x.probes)||x.probes<0||x.probes>3||x.calls!==1+x.probes)return null
   const id=routes.indexOf(x.route)
   if(id<0||arm==='fixed'&&id!==1||arm==='gemini'&&id!==0)return null
   if(arm==='auto')out.mix[id]++
   s.correct+=Number(x.pass);s.ms+=x.ms;s.calls+=x.calls;s.probes+=x.probes
  }
 }
 arms.sort((a,b)=>out[b].correct-out[a].correct||out[a].ms-out[b].ms)
 const [a,b]=arms
 out.pick='tie'
 if(out[a].correct>out[b].correct){out.pick=a;out.reason='quality'}
 else if(out[a].correct===6&&out[a].ms<out[b].ms*.9){
  const duplicate=out.mix[0]===6?'gemini':out.mix[1]===6?'fixed':null
  if(!duplicate||a!=='auto'&&a!==duplicate){out.pick=a;out.reason='speed'}
 }
 return out
}
export function summarize(d,now=Date.now()){
 if(!Number.isSafeInteger(d?.at)||now<d.at||now-d.at>=604800000||!Array.isArray(d.rows)||d.rows.length!==8)return null
 const fixed='openrouter/nvidia/nemotron-3.5-lightning:free'
 const out={}
 for(const arm of ['auto','fixed']){
  const s={correct:0,ms:0,calls:0,probes:0}
  for(let i=0;i<4;i++){
   const x=d.rows.find(r=>r?.arm===arm&&r.i===i)
   if(!x||typeof x.pass!=='boolean'||!Number.isSafeInteger(x.ms)||x.ms<1||x.ms>600000||!Number.isInteger(x.probes)||x.probes<0||x.probes>3||x.calls!==1+x.probes)return null
   if(x.route!==fixed&&(arm==='fixed'||!['google/gemini-3.1-flash-lite','google/gemini-3.5-flash-lite'].includes(x.route)))return null
   s.correct+=Number(x.pass);s.ms+=x.ms;s.calls+=x.calls;s.probes+=x.probes
  }
  out[arm]=s
 }
 const {auto:a,fixed:b}=out
 out.pick=a.correct!==b.correct?(a.correct>b.correct?'auto':'fixed'):a.correct===4&&Math.abs(a.ms-b.ms)>Math.max(a.ms,b.ms)*.1?(a.ms<b.ms?'auto':'fixed'):'tie'
 return out
}
