import {passTable} from './pass-standings.js'
import {officialReflexResult} from './reflex-official-results.js'

// Only the current Global API can mark an entry as official. The published
// manifest independently binds the name and exact result to one bundled run.
export function rankedReflexResult(board,row,metric,division=row?.division){
  if(board.archive||board.previous||row?.official!==true)return null
  const kind=passTable(board.direction,board.city)
  const result=officialReflexResult(kind,row.weather,division,board.index,metric)
  return result&&row.name===result.name&&row.car===result.car&&row.handling===result.handling&&
    row.time===result.time&&row.drift===result.drift&&
    (row.tapeMetric===undefined||row.tapeMetric===result.tapeMetric)?result:null
}

export function rankedReflexId(result){
  return ['reflex',result.table,result.index,result.layout,result.weather,result.division,
    result.tapeMetric,result.time,result.drift,result.handling,result.car].join('/')
}

export function rankedReflexFilm(board,row,metric,lines){
  const result=rankedReflexResult(board,row,metric)
  if(!result)return null
  const tape=lines?.[result.tapeMetric]
  if(!tape?.reference||tape.kind!==result.table||tape.index!==board.index||tape.direction!==board.direction||
      tape.weather!==result.weather||tape.leader.name!==result.name||tape.leader.car!==result.car||
      tape.leader.handling!==result.handling||tape.duration!==result.time||tape.points!==result.drift)return null
  const id=rankedReflexId(result)
  return {...tape,id,key:metric,reference:false,official:true}
}
