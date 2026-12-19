import test from 'node:test'
import assert from 'node:assert/strict'
import {mockHost,mountWorker} from 'orca/testing'
import * as mod from './src/status.mjs'
test('SDK status, workspace filter, ambiguity, cleanup',async()=>{
 const context={branch:'main',displayName:'Alpha',workspaceId:'alpha',terminals:[{id:'term1'}]}
 const a={terminalId:'term1',sessionId:'ses_39Test',title:'Example',agent:'opencode',state:'done',stateStartedAt:1}
 const host=mockHost({results:{'workspace.readContext':context,'agents.list':{agents:[a]},'statusBar.update':{ok:true}}})
 const worker=await mountWorker(mod,{host,commands:['models.open'],events:['agent.status.changed','workspace.changed']})
 try{
  await worker.command('models.open')
  const read=()=>worker.request('snapshot',{refresh:true},{panel:'models'})
  const first=await read()
  const ask=input=>worker.request('autoText',input,{panel:'models'})
  assert.equal((await ask({text:'unsafe'})).error,'input')
  if(process.env.MRD_PANEL_LIVE==='1'){
   const x=await ask({consent:true,text:'Calculate 189 minus 46. Return only the integer.'})
   console.log('Panel result',x.receipt?.route,x.answer,x.ms)
   assert.equal(x.answer,'143')
   assert.ok(x.receipt?.route)
  }
  assert.equal(first.tabs.length,1,JSON.stringify([first.status,host.calls,worker.refusals]))
  assert.equal(first.tabs[0].model,'—')
  assert.equal(first.tabs[0].key.length,64);assert.equal(first.scope.length,64)
  assert(!JSON.stringify(first).includes(a.sessionId))
  host.respond('agents.list',{agents:[a,a]})
  assert.equal((await read()).tabs.length,0)
  host.respond('workspace.readContext',{branch:'main',displayName:'Beta',workspaceId:'beta',terminals:[]})
  await worker.emit('workspace.changed',{context:null})
  assert.equal((await read()).tabs.length,0)
  await new Promise(resolve=>setTimeout(resolve,30))
  assert(worker.posts.some(p=>p.event==='recordsChanged'&&Number.isInteger(p.payload.revision)))
  assert(worker.posts.some(p=>p.event==='recordsChanged'&&p.payload.frame?.tabs?.length===0))
  assert(!JSON.stringify(worker.posts).includes(a.sessionId))
  assert(host.callsOf('statusBar.update').length)
  assert.deepEqual(worker.refusals,[])
 }finally{await worker.deactivate()}
})
