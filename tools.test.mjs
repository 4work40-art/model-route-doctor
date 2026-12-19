import assert from 'node:assert/strict'
import {prepare} from './tools.mjs'
for(const [name,input,expected] of [['sum','10000000000000000,12; -0.11','10000000000000000.01'],['duplicates','D9; V3; D9','D9'],['unique_count','A; A; B','2'],['sort','z10; z2','z2; z10']]){
 const x=prepare('/tools test | '+input),events=[]
 assert(!x.prompt.includes(input))
 const run=()=>x.execute(JSON.stringify({tool:name}),e=>events.push(e.event))
 assert.equal(run().answer,expected)
 assert.deepEqual(events,['tool_start','tool_finish'])
 assert.throws(run)
}
for(const tool of ['shell','read','write','fetch','mcp','task','constructor','__proto__','../control','https://localhost']){
 const x=prepare('/tools test | canary')
 assert.throws(()=>x.execute(JSON.stringify({tool}),()=>assert.fail()))
}
for(const raw of ['{"tool":"sum","args":[]}','{"tool":"sum","tool":"sort"}','OK','<tool>sum</tool>']){
 assert.throws(()=>prepare('/tools test | 2').execute(raw,()=>{}))
}
assert.throws(()=>prepare('/tools sum | 1; 2e5').execute('{"tool":"sum"}',()=>{}))
assert.throws(()=>prepare('/tools |'))
assert.equal(prepare('ordinary text'),null)
console.log('PASS local tools, no data in prompt, exact amounts, single execution, denied capabilities')
assert.throws(()=>prepare('/tool sum | local-only'))
