import {boards,validScore} from './records.js'
import {forecasts} from '../pass-standings.js'

const endpoint=import.meta.env?.VITE_HIGHWAY_RECORDS||'https://highway-link.triple6xseven.workers.dev/records-v1'
export const globalBoards={...boards,daily:{title:'Daily sprint',format:n=>(n/1000).toFixed(3)+' s'}}
export async function globalRecords(kind,book,day,score,spot){
  const suffix=kind==='daily'?'/'+day:spot?'/'+spot:''
  const url=endpoint+'/'+kind+'/'+book.mode+'/'+(book.adrenaline?'adrenaline':'standard')+suffix
  const response=await fetch(url+'?scope=all',{
    ...score&&{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(score)},
    signal:AbortSignal.timeout(6000)
  })
  if(!response.ok)throw Error('Global records unavailable')
  const {rows,overall}=await response.json()
  if(!Array.isArray(rows))throw Error('Invalid records response')
  const safe=list=>list.slice(0,50).filter(row=>typeof row?.name==='string'&&row.name.length<=32&&
    (kind==='daily'?Number.isSafeInteger(row.value)&&row.value>500&&row.value<=55000:validScore(kind,row.value)))
  return {rows:safe(rows),overall:Array.isArray(overall)?safe(overall).filter(row=>forecasts.includes(row.weather)):null}
}
