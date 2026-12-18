import {strict as a} from 'node:assert'
import {outcome,byTask} from './src/outcomes.mjs'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const cfg=fs.mkdtempSync(join(tmpdir(),'mrd42-'))
const target=join(cfg,'plugins','model-route-doctor.js')
function run(cmd,status=0){
 const r=spawnSync(process.execPath,[fileURLToPath(new URL('./setup.mjs',import.meta.url)),cmd,'--yes'],{env:{...process.env,OPENCODE_CONFIG_DIR:cfg},encoding:'utf8',windowsHide:true,timeout:8000})
 a.equal(r.status,status,r.stderr)
}
try{
 run('install');const current=fs.readFileSync(target)
 run('install');run('rollback');a(!fs.existsSync(target))
 fs.writeFileSync(target,'existing user adapter')
 run('install');a.deepEqual(fs.readFileSync(target),current)
 fs.writeFileSync(target,'local edits')
 run('rollback',1);a.equal(fs.readFileSync(target,'utf8'),'local edits')
 fs.writeFileSync(target,current);run('rollback')
 a.equal(fs.readFileSync(target,'utf8'),'existing user adapter')
 fs.writeFileSync(join(cfg,'plugins','model-route-doctor.ts'),'duplicate')
 run('install',1)
 console.log('PASS install, idempotence, fresh rollback, upgrade, changed file protection, duplicate refusal')
}finally{
 for(const dir of ['plugins','.mrd-backups']){
  const p=join(cfg,dir)
  if(!fs.existsSync(p)||!fs.lstatSync(p).isDirectory())continue
  for(const f of fs.readdirSync(p))if(/^(model-route-doctor\.(js|ts)|\d{13}-[a-f0-9-]{36}\.json)$/.test(f))fs.unlinkSync(join(p,f))
  fs.rmdirSync(p)
 }
 fs.rmdirSync(cfg)
}
const code={id:'a'.repeat(64),kind:'code',completed:true,at:Date.now(),model:'demo/example:free',requested:'demo/example:free',boundary:'PASS',status:200,cost:0,ms:40,passed:3,total:3,exit:0,skipped:0}
const read={...code,id:'b'.repeat(64),kind:'tools',tool:'read',calls:1,authorized:true,observedHash:'1'.repeat(64),expectedHash:'1'.repeat(64)}
a(outcome(code).ok);a(!outcome({...code,exit:1}).ok);a(outcome(read).ok)
a(!outcome({...read,observedHash:'2'.repeat(64)}).ok)
for(const change of [{cost:null},{cost:1},{total:0},{passed:4},{completed:false},{skipped:1},{requested:'another'},{boundary:'FAIL'}])a.equal(outcome({...code,...change}),null)
for(const change of [{calls:2},{authorized:false},{tool:'write'},{expectedHash:null}])a.equal(outcome({...read,...change}),null)
a.deepEqual(byTask([code,code,read]).map(x=>x.n),[1,1])
a.equal(byTask([code,{...code,exit:1},read]).length,1)
console.log('PASS preparation: test verdict, read receipt, conflict exclusion, task groups')