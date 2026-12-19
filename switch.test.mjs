import assert from 'node:assert/strict'
import {catalogue,deadline} from './switch.mjs'
let now=100,loads=0,prices=0
const load=catalogue(async()=>{loads++;return ['x']},async()=>{prices++;return now},()=>now)
assert.equal((await load()).reused,false)
now+=29999
assert.equal((await load()).reused,true)
assert.equal(prices,1)
now++
assert.equal((await load()).reused,false)
now-=5
assert.equal((await load()).reused,false)
assert.equal(loads,3)
const bad=catalogue(async()=>['x'],async()=>{throw Error('offline')})
await bad()
assert.equal((await bad()).reused,false)
await assert.rejects(catalogue(async()=>[],async()=>0))
assert.equal(deadline('probe',true),15000)
assert.equal(deadline('probe',false),60000)
assert.equal(deadline('math',true),60000)
