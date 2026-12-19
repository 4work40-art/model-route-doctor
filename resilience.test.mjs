import assert from 'node:assert/strict'
import {guard} from './resilience.mjs'
let now=0,n=0
const g=guard(()=>now),ok=()=>{n++;return 'OK'}
assert.equal(g.check('a',()=>{throw {status:429}},true),'лимит 429')
now=299999
assert.equal(g.check('a',ok,true),'лимит 429')
assert.equal(n,0)
now++
assert.equal(g.check('a',ok,true),null)
assert.equal(g.check('a',ok,true),null)
assert.equal(n,1)
assert.equal(g.check('b',()=>{now+=21000;return 'OK'},true),'медленный ответ')
assert.equal(g.check('c',()=> 'wrong',true),'нет подтверждения')
assert.equal(g.check('d',()=>{throw Error()},true),'нет подтверждения')
assert.equal(g.execute('a',()=>{now+=31000;return 41}),41)
assert.equal(g.check('a',ok,true),'медленный ответ')
let sent=0
assert.throws(()=>g.execute('z',()=>{sent++;throw {status:429}}))
assert.equal(sent,1)
assert.equal(g.check('z',ok,true),'лимит 429')
console.log('PASS cooldown, slow probe, cache, no replay, recovery')
