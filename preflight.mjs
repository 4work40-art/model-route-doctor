// Read-only preflight. No task, prompt, API key or billing change.
import {spawnSync} from 'node:child_process'
import {homedir} from 'node:os'
import {join,resolve} from 'node:path'
import {readFileSync,lstatSync} from 'node:fs'
import {isAbsolute} from 'node:path'
const cfg=process.env.OPENCODE_CONFIG_DIR||join(process.env.XDG_CONFIG_HOME||join(homedir(),'.config'),'opencode')
function check(){
 const file=join(cfg,'plugins','model-route-doctor.js')
 if(!lstatSync(file).isFile()||!readFileSync(file).equals(readFileSync(new URL('./adapter.mjs',import.meta.url))))throw Error('Install the adapter from this release in the active OpenCode config.')
 const exe=process.argv[2]|| (process.platform==='win32'?'opencode.exe':'opencode')
 if(process.argv[2]&&!isAbsolute(exe))throw Error('Supply an absolute path to the OpenCode executable.')
 const result=spawnSync(exe,['models','--standalone'],{env:{...process.env,MRD_PREFLIGHT_FRESH:'1'},encoding:'utf8',timeout:45000,windowsHide:true,shell:false})
 if(result.status!==0)throw Error('OpenCode catalog unavailable. Check the executable and account.')
 const routes=result.stdout.split(/\r?\n/).map(x=>x.trim()).filter(x=>x.startsWith('openrouter/'))
 if(!routes.length||routes.some(x=>!/^openrouter\/[\w.-]+\/[\w.-]+:free$/.test(x)&&x!=='openrouter/openrouter/free'))throw Error('Missing or mixed OpenRouter catalog. Stop before sending any task.')
 const profile=process.env.MRD_PROFILE_ID||''
 if(profile&&!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(profile))throw Error('Invalid profile')
 const dir=resolve(homedir(),'.model-route-doctor',profile?'profiles/p-'+profile:'')
 const prices=JSON.parse(readFileSync(join(dir,'prices42.json'),'utf8'))
 if(!Number.isSafeInteger(prices.at)||prices.at<start-1000||prices.at>Date.now()||!Array.isArray(prices.free)||routes.some(id=>!prices.free.includes(id.slice(11))))throw Error('No current zero price for every displayed OpenRouter route.')
 const time=lstatSync(join(dir,'routes.json')).mtimeMs
 if(time<start-1000||time>Date.now()+1000)throw Error('No fresh adapter activity.')
 console.log('PASS: adapter matches and the OpenRouter catalog contains verified zero prices ('+routes.length+'). Verify current prices before use. No task sent.')
}
const start=Date.now()
try{check()}catch(e){console.error('STOP: '+(e.code?'Check installation and permissions.':e.message));process.exitCode=1}