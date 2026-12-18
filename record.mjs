// Trusted local test/tool runner only. Never pass a model-generated report.
import {outcome} from './src/outcomes.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
export function record(run){
 const p=process.env.MRD_PROFILE_ID||''
 if(p&&!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(p))throw Error('profile')
 const dir=join(homedir(),'.model-route-doctor',p?'profiles/p-'+p:'')
 if(!/^[a-f0-9]{64}$/.test(run.sessionKey)||run.clientCost!==0)throw Error('receipt')
 const d=JSON.parse(readFileSync(join(dir,run.sessionKey+'.json'),'utf8'))
 if(d.ambiguous||d.provider!=='openrouter'||d.sent!==d.model||d.model!==run.model||d.timestamp!==run.timestamp||!Number.isSafeInteger(d.timestamp)||d.timestamp>Date.now()||Date.now()-d.timestamp>=2592000000)throw Error('route')
 const id=createHash('sha256').update(run.sessionKey+'|'+d.timestamp).digest('hex')
 const x=outcome({...run,id,at:d.timestamp,status:d.status,cost:d.cost,model:d.model,requested:d.requested})
 if(!x)throw Error('missing evidence')
 writeFileSync(join(dir,'verified-'+id+'.json'),JSON.stringify(x),{flag:'wx',mode:0o600})
 return x
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{console.log(JSON.stringify(record(JSON.parse(readFileSync(0,'utf8')))))}catch{console.error('Invalid or duplicate local receipt');process.exitCode=1}
}