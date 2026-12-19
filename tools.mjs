// Model chooses one operation. Only the local dispatcher receives the values.
const ops=new Map([
 ['sum',xs=>{
  let n=0n
  for(const x of xs){
   if(!/^-?\d{1,20}([.,]\d{1,2})?$/.test(x))throw Error('Нужны суммы с точностью до копеек.')
   const [a,b='']=x.replace('-','').split(/[.,]/)
   n+=(BigInt(a)*100n+BigInt(b.padEnd(2,'0')))*(x.startsWith('-')?-1n:1n)
  }
  const v=n<0n?-n:n
  return (n<0n?'-':'')+v/100n+'.'+String(v%100n).padStart(2,'0')
 }],
 ['duplicates',xs=>{
  const seen=new Set(),out=new Set()
  for(const x of xs){if(seen.has(x))out.add(x);seen.add(x)}
  return [...out]
 }],
 ['unique_count',xs=>String(new Set(xs).size)],
 ['sort',xs=>[...xs].sort(new Intl.Collator('ru',{numeric:true}).compare)]
])
export function prepare(line){
 if(!/^\s*\/tools/i.test(line)){
  if(line.includes('|'))throw Error('Для локальных данных используйте /tools операция | значения')
  return null
 }
 const match=/^\s*\/tools\s+([^|\r\n]{1,180})\|([^|\r\n]+)$/i.exec(line)
 if(!match||!match[1].trim()||line.length>6000||/[\p{Cc}\p{Cf}]/u.test(line))throw Error('Формат: /tools сумма | 15,50; 20; -2')
 const xs=match[2].split(';').map(x=>x.trim())
 if(xs.length>500||xs.some(x=>!x||x.length>160))throw Error('Нужно от 1 до 500 непустых значений до 160 символов.')
 const action=match[1].trim()
 const prompt='Select one local tool for the instruction below. Respond ONLY with one JSON object {"tool":"NAME"}. Allowed names: sum (add amounts), duplicates (find repeated IDs), unique_count (count distinct values), sort (natural ascending sort). For other tasks use none. No arguments. Instruction: '+JSON.stringify(action)
 let used=false
 return {action,prompt,execute(raw,emit){
  if(used)throw Error('Повторный вызов заблокирован')
  used=true
  if(!/^\s*\{\s*"tool"\s*:\s*"[a-z_]+"\s*\}\s*$/.test(raw))throw Error('Недопустимый формат вызова')
  const {tool}=JSON.parse(raw)
  if(!ops.has(tool))throw Error('Инструмент недоступен')
  emit({event:'tool_start',tool,count:xs.length})
  const result=ops.get(tool)(xs)
  const answer=Array.isArray(result)?result.join('; ')||'Нет повторов':result
  emit({event:'tool_finish',tool,count:xs.length})
  return Array.isArray(result)?{tool,answer,values:result}:{tool,answer}
 }}
}
