import {dependency,normalize} from './flow.mjs'
import {natural} from './natural.mjs'
import {checkInputs} from './actions.mjs'
const labels={
 lines:'Строки',create:'Новый файл',search:'Поиск',compare:'Сравнение',sha256:'SHA-256',json_check:'JSON',git_blob:'Git-хеш',git_version:'Git',node_version:'Node.js',syntax:'Синтаксис',free_list:'Бесплатные модели',providers:'Поставщики',catalog:'Каталог',sum:'Сумма',sort:'Сортировка',duplicates:'Дубликаты',unique_count:'Уникальных значений'
}
const separator=/(?:[,;.?!]?\s*(?:а\s+|и\s+)?(?:затем|далее|потом|после этого)\s+|(?:[,;.!?]\s*(?:и\s+)?|\s+и\s+)(?=(?:сохрани|добавь|прибавь|вычти|просуммируй|создай|сравни|сопоставь|проверь|покажи|посчитай|сколько|подсчитай|вычисли|сложи|отсортируй|упорядочь|найди|поищи|узнай|перечисли|какая|выведи|удали|отправь|запусти|скачай|перезапиши|открой|запиши|выполни|переименуй|не)[\s:]))/giu
function split(line){
 const parts=[]
 let quote='',start=0,mask=''
 for(const c of line){
  if(quote){mask+='_'.repeat(c.length);if(c===quote)quote=''}
  else if(c==='«'||c==='"'||c==='„'){quote=c==='«'?'»':c==='„'?'“':'"';mask+='_'}
  else mask+=c
 }
 for(const m of mask.matchAll(separator)){
  if(m.index===0||(!/^[,;.?!\s]/u.test(m[0])&&!/\s/u.test(line[m.index-1])))continue
  parts.push(line.slice(start,m.index).trim())
  start=m.index+m[0].length
 }
 parts.push(line.slice(start).trim())
 return parts
}
export function batch(text,context={}){
 if(/^\s*\//.test(text))return null
 const parts=split(text.trim())
 const history=context.steps||[]
 const fileRef=/^(?:сколько|посчитай|подсчитай|покажи|найди|проверь|вычисли|поищи|ищи)\s+.*(?:в (?:нём|нем|этом файле)|этого файла|для него|\sего)[.!?]?$|^найди в (?:нём|нем|этом файле) /iu
 const first=parts[0].replace(/^(прибавь|добавь|вычти) ([+−-]?\d+(?:[.,]\d{1,2})?)[.!?]?$/iu,(_,verb,n)=>verb+' '+n+(/вычти/iu.test(verb)?' из результата':' к результату'))
 const continued=/^(?:сохрани|запиши|прибавь|добавь|вычти|отсортируй|упорядочь|сложи|просуммируй|найди дубликаты|посчитай уникальные) .*(?:результат|полученн|итог| их\b| его\b)/iu.test(first)||/^(?:отсортируй|упорядочь|сложи|просуммируй|сохрани|запиши) (?:их|его)(?:\s|$|[.!?])/iu.test(first)
 if(parts.length===1&&!continued&&!fileRef.test(first)){
  if(/^(?:сохрани|запиши|прибавь|добавь|вычти|отсортируй|упорядочь|сложи|просуммируй|найди дубликаты|посчитай уникальные)\s+(?:(?:к|из|в)\s+)?(?:результат[ыуа]?|их|его|полученную сумму|итог|полученный список)(?:\s|$|[.!?])/iu.test(parts[0]))throw Error('Уточните предыдущий результат.')
  return null
 }
 if(parts.length>5||text.length>6000||/[\p{Cc}\p{Cf}|]/u.test(text))throw Error('Допустимо от двух до пяти действий в одной строке.')
 const jobs=[],created=new Set()
 let previous=context.file
 for(const [i,part] of parts.entries()){
  let line=normalize(i===0?first:part)
  const fromHistory=i===0&&continued
  let job=dependency(line,fromHistory?history.map(r=>({expected:r.tool})):jobs)
  if(fromHistory&&job)job.historical=true
  if(!job&&fileRef.test(line)&&!previous)throw Error('В этом сеансе нет однозначного файла. Укажите его имя.')
  if(previous&&!job&&fileRef.test(line)){
   line=line.replace(/в (?:нём|нем|этом файле)(?=[.!?]?$)/iu,'в '+previous)
    .replace(/(?:этого файла|для него|его)(?=[.!?]?$)/iu,previous)
    .replace(/^найди в (?:нём|нем|этом файле) /iu,'Найди в '+previous+' ')
  }
  if(!job)try{job=natural(line)}catch{}
  if(job&&normalize(part)!==part)job.repair="Исправлен формат суммы"
  if(!job?.expected||!Object.hasOwn(labels,job.expected))throw Error('Не распознано действие '+(i+1)+'. Ничего не отправлено и не выполнено.')
  if(job.from===undefined&&job.expected==='create'&&!/[«"][^"«»]+[»"]\.?$/u.test(line))throw Error('В цепочке заключите текст нового файла в кавычки «…».')
  if(job.files?.length){
   checkInputs(job.files,job.expected==='create',created)
   previous=job.files.length===1?job.files[0]:undefined
  }
  jobs.push(job)
 }
 const expected=jobs.map(j=>j.expected)
 const prompt='Validate this local action plan. All actions are authorized only in the given order. Reply with the following JSON array unchanged, on one line, without Markdown: '+JSON.stringify(expected)
 let used=false
 return {action:jobs.map(j=>j.action).join(' '),prompt,async execute(raw,emit){
  if(used)throw Error('Повтор цепочки запрещён')
  used=true
  let plan,repaired=false
  try{plan=JSON.parse(raw.trim().replace(/^```(?:json)?\s*(\[[^`]+\])\s*```$/iu,'$1'))}catch{
   const m=/^\s*(\[\s*"[a-z0-9_]+"(?:\s*,\s*"[a-z0-9_]+")*)\s*,\s*\]\s*$/u.exec(raw)
   if(m){plan=JSON.parse(m[1]+']');repaired=true}
  }
  if(!Array.isArray(plan)||plan.length!==jobs.length||plan.some((op,i)=>op!==expected[i]))throw Error('План модели не совпал с запросом. Действий не выполнено.')
  const steps=[],out=[],repairs=repaired?['Исправлена лишняя запятая в плане']:[]
  for(const [i,job] of jobs.entries()){
   try{
    const active=job.bind?job.bind((job.historical?history:steps)[job.from]):job
    const record=e=>{
     if(e.event==='tool_repair')repairs.push('Шаг '+(i+1)+': '+e.reason)
     emit({...e,step:i+1})
    }
    if(job.repair)record({event:'tool_repair',reason:job.repair})
    const r=await active.execute(JSON.stringify({tool:plan[i]}),record)
    steps.push(r)
    out.push((i+1)+'. '+labels[r.tool]+' — '+r.answer)
   }catch(e){
    emit({event:'tool_error',tool:plan[i],step:i+1})
    const reason=e.code==='EEXIST'?'Файл уже существует':e.code==='ENOENT'?'Файл не найден':e.code?'Ошибка доступа':e.message
    throw Error([...out,'Остановка на шаге '+(i+1)+' из '+jobs.length+' ('+labels[plan[i]]+'). '+reason+'. Выполненные действия сохранены.'].join('\n'))
   }
  }
  return {tool:'batch',file:previous,repairs,answer:[...out,...repairs].join('\n'),steps}
 }}
}
