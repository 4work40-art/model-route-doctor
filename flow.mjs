import {actionJob} from './actions.mjs'
import {prepare} from './tools.mjs'
const listOps=new Set(['duplicates','sort'])
const numbers=new Set(['sum','lines','unique_count','catalog'])
const reference=String.raw`(?:результат(?:ы|у|а)?(?:\s+(?:из\s+)?шага\s*№?\s*(\d+))?|полученный список|их|его|полученную сумму|итог)`
const re=s=>new RegExp('^'+s.replace('@',reference)+'$','iu')
const save=re('(?:сохрани|запиши) @ в (?:новый )?(?:файл )?[«"]?([\\p{L}\\d_-]{1,72}\\.txt)[»"]?')
const transform=re('(отсортируй|упорядочь|найди дубликаты(?: в)?|посчитай уникальные(?: значения)?(?: в)?|сложи|просуммируй) @')
const math=re('(прибавь|добавь|вычти) (?:к |из )?@ (?:ещё |еще )?([+−-]?\\d{1,20}(?:[.,]\\d{1,2})?)')
const reversed=re('(прибавь|добавь|вычти) ([+−-]?\\d{1,20}(?:[.,]\\d{1,2})?) (?:к|из) @')
function prior(n,jobs){
 const index=n===undefined?jobs.length-1:Number(n)-1
 if(index<0||index>=jobs.length)throw Error('Укажите существующий предыдущий шаг. Ничего не выполнено.')
 return index
}
export function dependency(line,jobs){
 const s=line.trim().replace(/[.!?]+$/u,'')
 const file=save.exec(s),op=transform.exec(s),add=math.exec(s),rev=reversed.exec(s)
 if(!file&&!op&&!add&&!rev){
  if(/^(?:сохрани|запиши|добавь|прибавь|вычти|просуммируй) |^(?:отсортируй|упорядочь|найди дубликаты|посчитай уникальные|сложи) .*результат/iu.test(s))throw Error('Не удалось определить результат или операцию. Ничего не выполнено.')
  return null
 }
 const from=prior(file?file[1]:rev?rev[3]:(op||add)[2],jobs)
 const source=jobs[from].expected
 if(file){
  const name=file[2]
  actionJob('/file создать | '+name+' | check')
  return {from,files:[name],expected:'create',action:'создать',bind(r){
   if(!r.answer||r.answer.length>5500||/[\p{Cc}\p{Cf}|]/u.test(r.answer))throw Error('Нельзя сохранить этот результат')
   return actionJob('/file создать | '+name+' | '+r.answer)
  }}
 }
 const verb=(op||add||rev)[1].toLowerCase()
 const expected=!op||/сложи|просуммируй/.test(verb)?'sum':verb.startsWith('найди')?'duplicates':verb.startsWith('посчитай')?'unique_count':'sort'
 if(op?!listOps.has(source):!numbers.has(source))throw Error('Тип результата не подходит для этого действия. Ничего не выполнено.')
 return {from,expected,action:expected==='sum'?'сумма':expected,bind(r){
  let values=r.values
  if(!op){
   let n=(add?add[3]:rev[2]).replace('−','-').replace(/^\+/,'')
   if(verb==='вычти')n=n.startsWith('-')?n.slice(1):'-'+n
   values=[r.answer,n]
  }
  if(!values?.length)throw Error('Нет значений для следующего действия')
  if(values.some(x=>/[;|\p{Cc}\p{Cf}]/u.test(x)))throw Error('Недопустимое значение')
  return prepare('/tools '+expected+' | '+values.join(';'))
 }}
}
export function normalize(line){
 if(!/^(?:сложи|посчитай сумму|подсчитай сумму|вычисли сумму|сумма|суммируй)\s*[:\s]/iu.test(line))return line
 return line.replace(/−(?=\d)/gu,'-').replace(/(\d)\s*(?:₽|руб\.?)(?=\s*(?:;|, |$))/giu,'$1').replace(/(\d)[\u00a0\u202f](?=\d{3}(?:[.,; ]|$))/gu,'$1')
}
