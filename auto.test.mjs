import assert from 'node:assert/strict'
import {choose} from './auto.mjs'
const at=Date.now(),g='google/gemini-3.1-flash-lite',o='openrouter/nvidia/nemotron-3.5-lightning:free'
const data={'google-free':{tier:'free',at},'google-catalog':{at,models:[{id:g.slice(7),eligible:true,input:['text']}]},prices42:{at,free:[o.slice(11)]}}
const pick=(s,extra={},list=[g,o])=>choose(s,list,at,k=>k.startsWith('health-')?extra.health:({...data,...extra})[k],at)[0]?.route
assert.equal(pick('посчитай сумму'),g)
assert.equal(pick('извлеки номер'),o)
assert.equal(pick('sum',{'google-free':{tier:'paid',at}}),o)
assert.equal(pick('sum',{'google-free':{tier:'free',at:at-86400000}}),o)
assert.equal(pick('sum',{'google-catalog':null}),o)
assert.equal(pick('sum',{['google-'+g.slice(7)]:{status:429,retryAt:at+1}}),o)
assert.equal(pick('text',{health:{until:at+1}}),g)
assert.equal(pick('text',{prices42:{at,free:[]}}),g)
assert.equal(pick('text',{prices42:null,'google-free':null}),undefined)
assert.equal(pick('text',{},['openrouter/free','google/paid']),undefined)
assert.equal(pick('text',{ratings:Array(20).fill({at,kind:'text',model:o,ok:false,cost:0}).concat(Array(20).fill({at,kind:'text',model:g,ok:true,cost:0}))}),g)
console.log('PASS selection, availability, quality, expiry, rate limits, no paid fallback')
