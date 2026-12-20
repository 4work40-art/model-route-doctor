export const providers=['auto','google','openrouter']
export function attachment(m){
 if(m==null)return true
 if(typeof m.data!=='string'||!m.data.length||m.data.length>1048576||!['image/png','image/jpeg','application/pdf'].includes(m.mime))return false
 const b=Buffer.from(m.data,'base64')
 if(b.toString('base64')!==m.data)return false
 return m.mime==='image/png'?b.subarray(0,8).toString('hex')==='89504e470d0a1a0a':m.mime==='image/jpeg'?b.subarray(0,3).toString('hex')==='ffd8ff':b.subarray(0,5).toString()==='%PDF-'
}
export function quota(q,now){
 if(!Number.isSafeInteger(q?.at)||now<q.at||now-q.at>=120000||!Number.isSafeInteger(q.limit)||q.limit<1||!Number.isInteger(q.remaining)||q.remaining<0||q.remaining>q.limit||Math.floor(now/86400000)!==Math.floor(q.at/86400000))return 'unknown'
 return q.remaining<2?'reserve':q.remaining/q.limit<=.1?'low':'ok'
}
export function rank(list,text,get,now){
 const state=quota(get('daily'),now)
 const complex=text.length>850||/debug|refactor|analy[sz]e|обосну|сравни|отлад|оптимиз|проанализ|архитектур/iu.test(text)
 const rows=get('ratings')
 return list.filter(x=>!x.route.startsWith('openrouter/')||state!=='reserve').map(x=>{
  const samples=(Array.isArray(rows)?rows:[]).filter(r=>r?.kind===x.kind&&[x.route,x.route.replace(/^openrouter\//,'')].includes(r.model)&&r.cost===0&&typeof r.ok==='boolean'&&Number.isSafeInteger(r.at)&&now>=r.at&&now-r.at<604800000).slice(-20)
  const rate=(1+samples.filter(s=>s.ok).length)/(2+samples.length)
  const scarce=x.route.startsWith('openrouter/')&&state==='low'
  const weight=complex&&samples.length>=5?2*(rate-.5):0
  return {...x,score:x.score+weight-(scarce?3:0),complex,quota:state,personal:samples.length,advantage:scarce?'остаток квоты ≤10%':weight>0?'личная точность для сложной задачи':x.advantage}
 }).sort((a,b)=>b.score-a.score)
}
