import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readdirSync,rmdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {vault} from './vault.mjs'
import {session} from './session.mjs'
test('Windows encrypted restart, profile boundary, migration, expiry, corruption and deletion',{skip:process.platform!=='win32'},()=>{
 const base=mkdtempSync(join(tmpdir(),'mrd-resume-'))
 let time=Date.now()
 const clock=()=>time,open=(handle='term_12345678',profile='A')=>vault(base,handle,profile,clock)
 const db=open(),a=session(clock,db)
 a.record({tool:'sum',answer:'90842.25'}, {},'',{})
 const path=join(base,readdirSync(base)[0],db.id+'.bin')
 const bytes=readFileSync(path)
 assert(!bytes.includes('90842.25'))
 assert.equal(session(clock,open()).begin('').steps[0].answer,'90842.25')
 assert.equal(open('term_12345678','B').load(),null)
 const other=open('term_98765432'),b=session(clock,other)
 assert.equal(b.begin('').steps.length,0)
 assert.throws(()=>b.begin('Восстанови контекст ../bad'))
 b.begin('Восстанови контекст '+db.id)
 assert.equal(db.load(),null)
 assert.equal(other.load().steps[0].answer,'90842.25')
 b.begin('Очисти контекст')
 assert.equal(other.load(),null)
 a.record({route:'google/test',answer:'violet'},null,'colour?',{})
 assert.equal(session(clock,open()).begin('Продолжи: какой?').route,'google/test')
 time+=1800000
 assert.equal(open().load(),null)
 writeFileSync(path,Buffer.from('invalid'))
 assert.equal(session(clock,open()).begin('').steps.length,0)
 db.remove()
 for(const name of readdirSync(base))rmdirSync(join(base,name))
 rmdirSync(base)
})