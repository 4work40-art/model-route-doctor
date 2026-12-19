import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import {mkdtempSync,unlinkSync,rmdirSync,readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
const home=mkdtempSync(join(tmpdir(),'mrd-flow-'))
process.env.HOME=process.env.USERPROFILE=home
const {batch}=await import('./batch.mjs')
const {readOnceMore}=await import('./retry.mjs')
const {inbox}=await import('./actions.mjs')
assert.equal(inbox,join(home,'MRD-Exchange'))
const path=join(inbox,'demo.txt')
for(const bad of ['Сложи 1 и 2, затем сохрани результат шага 2 в demo.txt','Сложи 1 и 2 и отсортируй результат','Сложи 1 и 2, затем сохрани результат в ../demo.txt','Найди дубликаты: X, X и добавь 5 к результату','Сложи 1 и 2 и сохрани результат в demo.txt и сохрани результат в demo.txt'])assert.throws(()=>batch(bad),bad)
const q='Посчитай сумму: 1250,50 ₽; −50,25 ₽, затем прибавь к результату 10 и сохрани результат шага 1 в demo.txt'
let job=batch(q)
assert(!/demo|1250/.test(job.prompt))
await assert.rejects(job.execute('["sum","create","sum",]',()=>{}))
assert(!existsSync(path))
const events=[]
job=batch(q)
const r=await job.execute('["sum","sum","create",]',e=>events.push(e))
assert.equal(r.repairs.length,2)
assert.equal(r.steps[1].answer,'1210.25')
assert.equal(readFileSync(path,'utf8'),'1200.25')
assert.equal(events.filter(e=>e.tool==='create'&&e.event==='tool_start').length,1)
assert.throws(()=>batch(q))
unlinkSync(path)
const lists=batch('Найди дубликаты: B2, A1, B2, A1, затем отсортируй их и сохрани результат шага 1 в demo.txt')
const sorted=await lists.execute('["duplicates","sort","create"]',()=>{})
assert.equal(sorted.steps[1].answer,'A1; B2')
assert.equal(readFileSync(path,'utf8'),'B2; A1')
unlinkSync(path)
const calc=batch('Сложи 100 и 25, затем вычти из результата 10, затем добавь 5 к результату шага 1, затем сохрани результат шага 2 в demo.txt и посчитай строки в нём')
const back=await calc.execute('["sum","sum","sum","create","lines"]',()=>{})
assert.deepEqual(back.steps.map(x=>x.answer),['125.00','115.00','130.00','Создан demo.txt','1'])
unlinkSync(path)
for(const code of ['EBUSY','EAGAIN','EINTR','EPERM','ENOENT']){
 let calls=0
 const read=()=>{if(!calls++)throw Object.assign(Error(),{code});return 'ok'}
 if(['EPERM','ENOENT'].includes(code)){await assert.rejects(readOnceMore(read,()=>{}));assert.equal(calls,1)}
 else{assert.equal(await readOnceMore(read,()=>{}),'ok');assert.equal(calls,2)}
}

console.log('PASS typed transfer, numbered steps, plan and amount repair, bounded read recovery, no overwrite')
assert.throws(()=>batch('Сохрани результат шага 1 в итог.txt'))
assert.throws(()=>batch('Отсортируй их'))
const blocked=batch('Найди дубликаты: X2, X1 и отсортируй их и сохрани результат в demo.txt')
await assert.rejects(blocked.execute('["duplicates","sort","create"]',()=>{}),/Нет значений/)
assert(!existsSync(path))

rmdirSync(inbox);rmdirSync(home)
