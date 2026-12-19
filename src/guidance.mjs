export function trend(rows){
 const valid=rows.slice(0,10)
 if(valid.length<10||valid.some(x=>!Number.isFinite(x.ms)||x.ms<=0||typeof x.ok!=='boolean'))return null
 const median=a=>a.map(x=>x.ms).sort((a,b)=>a-b)[2]
 const recent=valid.slice(0,5),older=valid.slice(5)
 if(older.filter(x=>x.ok).length-recent.filter(x=>x.ok).length>=2)return 'quality'
 if(median(recent)>=1.5*median(older)&&median(recent)-median(older)>=1000)return 'slow'
 return null
}
export function report(r){
 if(!r?.gemini)return []
 return ['gemini','fixed'].map(key=>({key,seconds:Math.round((r[key].ms-r.auto.ms)/100)/10,calls:r[key].calls-r.auto.calls,comparable:r[key].correct===r.auto.correct&&r.auto.correct===6}))
}
