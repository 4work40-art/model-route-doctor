import {actionJob} from './actions.mjs'
import {prepare} from './tools.mjs'
const fail=()=>{throw Error('Уточните одно действие и его данные. Например: «Сколько строк в отчёт.txt?» или «Найди дубликаты: A, B, A». Ничего не отправлено.')}
function local(cmd,...args){
 if(args.some(x=>!x||x.includes('|')))fail()
 return actionJob([cmd,...args].join(' | '))
}
const names=String.raw`(?:файл(?:е|а|у|ом|ы)?\s+)?[«"]?([\p{L}\d_-]{1,72}\.(?:txt|md|json|csv|m?js))[»"]?`
const pattern=s=>new RegExp('^(?:'+s.replaceAll('@',names)+')$','iu')
const rules=[
 [pattern('(?:сколько строк (?:в|у)|сколько строчек в|(?:посчитай|подсчитай|покажи) (?:количество |число )?строк(?:и)? (?:в|у)) @'),'/file строки'],
 [pattern('(?:проверь |вычисли |покажи |посчитай )?(?:хеш |хэш )?sha-?256 (?:для |у |от )?@'),'/file sha256'],
 [pattern('(?:сравни|сопоставь) (?:файлы )?@(?: и | с |, ?| )@'),'/file сравнить'],
 [pattern('(?:проверь|провалидируй) (?:формат )?json (?:в |у )?@|проверь @ на (?:валидность |корректность )?json'),'/file json'],
 [pattern('проверь (?:синтаксис|код) (?:javascript |js )?(?:в |у )?@'),'/term синтаксис'],
 [pattern('(?:вычисли |покажи |посчитай )?git[ -](?:хеш|хэш|hash) (?:для )?@'),'/term хеш'],
 [/^(?:какая у меня |какая |покажи |узнай |проверь )?(?:у меня )?верси[яю] (?:у )?git(?: установлена)?$/iu,'/term git'],
 [/^(?:какая у меня |какая |покажи |узнай |проверь )?(?:у меня )?верси[яю] (?:у )?node(?:\.?js)?(?: установлена)?$/iu,'/term node'],
 [/^(?:сколько (?:всего )?моделей|покажи количество моделей)(?: (?:в |на |у )?openrouter)?$/iu,'/api модели'],
 [/^(?:(?:покажи|перечисли|найди|выведи|какие есть|какие|дай) )?(?:список )?бесплатны[ех] модел(?:и|ей)(?: доступны)?(?: (?:в |на |у )?openrouter)?$/iu,'/api бесплатные'],
 [/^(?:(?:покажи|перечисли|выведи|какие есть|какие|дай) )?(?:список )?(?:поставщик|провайдер)(?:ов|и)(?: (?:в |на |у )?openrouter)?$/iu,'/api поставщики']
]
const create=pattern('создай (?:новый )?@(?: с текстом| с содержимым| со строкой)?(?: *: *| +)[«"]([^"«»]+)[»"]')
const createColon=pattern('создай (?:новый )?@(?:(?: с текстом| с содержимым)(?: *: *| +)| *: *)([^"«»]+)')
const search=pattern('(?:найди|поищи|ищи) (?:слово |фразу |текст )?(?:[«"]([^"«»]+)[»"]|([^\\s"«»]+)) в @')
const reverse=pattern('(?:найди|поищи|ищи) в @ (?:слово |фразу |текст )?(?:[«"]([^"«»]+)[»"]|([^\\s"«»]+))')
const lists=[
 [/^(?:сложи|суммируй|(?:посчитай|подсчитай|вычисли|найди) сумму|сумма)(?: платежей| оплат| чисел)?/iu,'сумма','sum'],
 [/^(?:найди|покажи|выведи) (?:дубликаты|дубли|повторы)(?: заказов| номеров)?/iu,'дубликаты','duplicates'],
 [/^(?:сколько|посчитай|подсчитай) (?:разных|уникальных)(?: клиентов| значений| номеров| заказов| элементов)?/iu,'число уникальных','unique_count'],
 [/^(?:отсортируй|упорядочь)(?: номера| значения| список)?/iu,'сортировка','sort']
]
export function natural(text){
 if(/^\s*\/(?:tools|term|api|file)/i.test(text))return null
 if(/[\p{Cc}\p{Cf}]/u.test(text)||text.includes('|'))fail()
 const raw=text.trim().replace(/^(?:пожалуйста[, ]+|можешь |давай |подскажи[,]? )/iu,'').trim()
 const s=raw.replace(/[.!?]+$/u,'').replace(/,\s*пожалуйста$/iu,'').trim()
 if(/^создай /iu.test(raw)){
  const quoted=create.exec(raw)||create.exec(s)
  const m=quoted||createColon.exec(raw)
  if(!m||!quoted&&/^(?:не |.*(?: затем | потом | и (?:удали|запусти|создай|отправь|перезапиши|открой) ))/iu.test(m[2]))fail()
  return local('/file создать',m[1],m[2])
 }
 for(const [re,cmd] of rules){
  const match=re.exec(s)
  if(match)return local(cmd,...match.slice(1).filter(Boolean))
 }
 let m=search.exec(s)
 if(m)return local('/file поиск',m[3],m[1]||m[2])
 m=reverse.exec(s)
 if(m)return local('/file поиск',m[1],m[2]||m[3])
 for(const [re,label,expected] of lists){
  const head=re.exec(s)
  if(!head)continue
  const rest=s.slice(head[0].length)
  if(!/^(?:\s*:|\s+)/.test(rest))continue
  const payload=rest.replace(/^\s*:?\s*/,'')
  if(expected==='sum'&&/^\d+,\d{3,}$/.test(payload))fail()
  const values=payload.split(expected==='sum'?/\s*;\s*|,\s+|\s+и\s+|\s+(?=-?\d)/iu:/\s*[,;]\s*|\s+и\s+/iu)
  if(values.some(v=>!v||v.length>160||expected==='sum'&&!/^-?\d{1,20}([.,]\d{1,2})?$/.test(v)))fail()
  const job=prepare('/tools '+label+' | '+values.join(';'))
  return {...job,expected,execute(raw,emit){
   if(JSON.parse(raw).tool!==expected)throw Error('Выбор модели не совпал с запросом')
   return job.execute(raw,emit)
  }}
 }
 if(/^(?:помощь|что ты умеешь|что умеешь|какие инструменты доступны)$/iu.test(s))return {help:true}
 if(/(?:\.(?:txt|csv|json|md|m?js)\b|файл|папк|терминал|команд[уы]|удали|перезапиш|запусти|запиши|скачай|отправь|создай|дубликат|отсортируй|https?:|[\\/]|openrouter|git\b|node\.?js|sha-?256|провайдер|поставщик|бесплатны.+модел)/iu.test(raw))fail()
 return null
}
