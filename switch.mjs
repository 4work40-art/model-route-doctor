export function catalogue(loadModels,refreshPrices,now=Date.now){
 let cached
 return async function load(){
  const start=now()
  if(cached&&start>=cached.start&&start-cached.start<30000)return {...cached,reused:true}
  cached=null
  const [models,prices]=await Promise.allSettled([loadModels(),refreshPrices()])
  if(models.status!=='fulfilled'||!models.value.length)throw Error('Каталог недоступен')
  const result={list:models.value,start,reused:false}
  if(prices.status==='fulfilled'&&Number.isSafeInteger(prices.value)&&prices.value>=start)cached=result
  return result
 }
}
export const deadline=(kind,alternative)=>kind==='probe'&&alternative?15000:60000
