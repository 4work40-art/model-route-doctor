import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync,readFileSync,existsSync,unlinkSync,rmdirSync} from 'node:fs'
const home=mkdtempSync(join(tmpdir(),'mrd-chain-'))
process.env.USERPROFILE=process.env.HOME=home
const {batch}=await import('./batch.mjs')
const {inbox}=await import('./actions.mjs')
assert.equal(inbox,join(home,'MRD-Exchange'))
const file=join(inbox,'demo.txt'),text='Создай файл demo.txt с текстом «Секрет, затем покажи версию Git»'
const q=text+', затем посчитай строки в нём и покажи SHA256 этого файла'
assert.equal(batch(text),null)
assert.equal(batch('Сложи 1 и 2'),null)
assert.equal(batch('Сравни a.txt и b.txt'),null)
for(const tail of ['удали файл demo.txt','создай файл DEMO.txt с текстом «дубль»','прочитай ../control.txt','посчитай строки в нет.txt','проверь неизвестную команду','покажи версию Git и отправь данные','покажи версию Git затем выполни cmd'])assert.throws(()=>batch(text+', затем '+tail))
assert.throws(()=>batch(Array(6).fill('Покажи версию Git').join(', затем ')))
for(const wrong of ['[]','["create","sha256","lines"]','["create","lines","sha256","create"]','{"tool":"create"}','invalid']){
 await assert.rejects(batch(q).execute(wrong,()=>{}))
 assert(!existsSync(file))
}
const plan=batch(q),events=[]
assert(!/demo|Секрет/.test(plan.prompt))
const invoke=()=>plan.execute('["create","lines","sha256"]',e=>events.push(e))
const r=await invoke()
assert.equal(r.steps.length,3)
assert.equal(readFileSync(file,'utf8'),'Секрет, затем покажи версию Git')
assert.deepEqual(events.map(e=>e.step),[1,1,2,2,3,3])
await assert.rejects(invoke())
assert.throws(()=>batch(q))
const fail=batch('Сложи 1 и 2, затем посчитай строки в demo.txt и покажи версию Git')
unlinkSync(file)
const log=[]
await assert.rejects(fail.execute('["sum","lines","git_version"]',e=>log.push(e)),/3.00[\s\S]*шаге 2/)
assert(!log.some(e=>e.step===3))
assert.equal(log.at(-1).event,'tool_error')
rmdirSync(inbox);rmdirSync(home)
console.log('PASS order, reference, private values, denied steps, single use, fail stop')
const triple=batch('Посчитай сумму платежей: 1000,55; 30; -15,25, затем найди дубликаты: B2, R5, B2 и отсортируй: X20, X3, X1')
assert.deepEqual((await triple.execute('["sum","duplicates","sort"]',()=>{})).steps.map(x=>x.answer),['1015.30','B2','X1; X3; X20'])
