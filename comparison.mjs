import {writeFileSync,renameSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
export const cases=[
 ['math','Calculate total stock after receiving 46 units and shipping 29 from initial 125. Output only the integer.',125+46-29],
 ['math','Calculate net invoice in cents: three items at 1250 cents, delivery 240, discount 190. Output only the integer.',3*1250+240-190],
 ['math','Calculate minutes of downtime from 09:48 to 11:12 on the same day. Output only the integer.',72+12],
 ['text','Extract the latest paid ID. A17 paid Monday, B39 paid Tuesday, D44 cancelled Wednesday. Return only the ID.','B39'],
 ['text','Sort shipment IDs by numeric suffix ascending: SH10 SH3 SH22 SH1. Output IDs joined with commas without spaces.','SH1,SH3,SH10,SH22'],
 ['text','Identify the only duplicated ticket: QA17 QA18 QB17 QA18 QC55. Output just the ticket.','QA18']
]
export function stats(report,route,kind,now){
 const group=report?.rows
 if(report?.schema!==1||!Number.isSafeInteger(report.at)||report.at>now||now-report.at>=604800000||!Array.isArray(group)||group.length!==12)return null
 const routes=new Set(group.map(x=>x?.route))
 if(routes.size!==2||!routes.has(route)||!routes.has('openrouter/nvidia/nemotron-3.5-lightning:free')||!['google/gemini-3.1-flash-lite','google/gemini-3.5-flash-lite'].some(r=>routes.has(r))||!['math','text'].includes(kind))return null
 for(const r of routes)for(const [i] of cases.entries()){
  const rows=group.filter(x=>x?.route===r&&x.i===i)
  if(rows.length!==1||typeof rows[0].pass!=='boolean'||!Number.isSafeInteger(rows[0].ms)||rows[0].ms<1||rows[0].ms>65000)return null
 }
 const rows=group.filter(x=>x.route===route&&cases[x.i][0]===kind)
 return {passed:rows.filter(x=>x.pass).length,median:rows.map(x=>x.ms).sort((a,b)=>a-b)[1]}
}
export function save(path,report){
 const tmp=path+'.'+randomUUID()+'.tmp'
 writeFileSync(tmp,JSON.stringify(report),{flag:'wx',mode:0o600})
 renameSync(tmp,path)
}
