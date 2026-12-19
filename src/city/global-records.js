import {boards,validScore} from './records.js'
import {forecasts} from '../pass-standings.js'

import {boardRequest} from '../leader-network.js'
export const globalBoards={...boards,daily:{title:'Daily sprint',format:n=>(n/1000).toFixed(3)+' s'}}
export async function globalRecords(kind,book,day,score,spot,tape,uploaded){
  const suffix=kind==='daily'?'/'+day:spot?'/'+spot:''
  const id=kind+'/'+book.mode+'/'+(book.adrenaline?'adrenaline':'standard')+suffix
  const {rows,overall,ghosts}=await boardRequest(id,score,tape,uploaded)
  if(!Array.isArray(rows))throw Error('Invalid records response')
  const safe=list=>list.slice(0,50).filter(row=>typeof row?.name==='string'&&row.name.length<=32&&
    (kind==='daily'?Number.isSafeInteger(row.value)&&row.value>500&&row.value<=55000:validScore(kind,row.value)))
  return {id,ghosts,rows:safe(rows),overall:Array.isArray(overall)?safe(overall).filter(row=>forecasts.includes(row.weather)):null}
}
