import assert from 'node:assert/strict'
import {session} from './session.mjs'
import {batch} from './batch.mjs'
let now=1000
const one=session(()=>now),other=session(()=>now)
const initial={tool:'batch',steps:[{tool:'sum',answer:'175.00'},{tool:'sum',answer:'95.00'}],file:'private.txt'}
one.record(initial,{},'',{})
initial.steps[0].answer='999.00'
const use=async (q,answer)=>{
 const job=batch(q,one.begin(q))
 assert(!/175|95|private/.test(job.prompt))
 const r=await job.execute('["sum"]',()=>{})
 assert.equal(r.steps[0].answer,answer)
}
await use('Прибавь 5 к результату шага 1','180.00')
await use('Вычти 10','85.00')
assert.throws(()=>batch('Вычти 10',other.begin('Вычти 10')))
assert.throws(()=>batch('Сколько строк в нём?',other.begin('Сколько строк в нём?')))
assert.throws(()=>batch('Прибавь 5 к результату шага 3',one.begin('')))
await use('Прибавь 5','100.00')
assert.throws(()=>one.begin('Продолжи: текст'))
one.record({route:'google/test',answer:'alpha'},null,'q',{})
const c=one.begin('Продолжи: повтори')
assert.equal(c.route,'google/test')
assert(c.prompt.includes('alpha')&&!c.prompt.includes('private'))
assert.throws(()=>other.begin('Продолжи: повтори'))
one.begin('Очисти контекст')
assert.throws(()=>one.begin('Продолжи: повтори'))
one.record(initial,{},'',{})
now+=1800000
assert.equal(one.begin('').steps.length,0)
assert.equal(one.begin('').file,undefined)
console.log('PASS session isolation, TTL, explicit clear, tool privacy, text pin, error preservation and references')
assert.equal(batch('Для чего?',{}),null)
assert.equal(batch('Создай файл secret.txt с текстом: для него',{file:'old.txt'}),null)
assert.throws(()=>batch('Вычти 1',{}))
