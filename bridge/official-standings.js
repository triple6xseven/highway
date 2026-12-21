import {officialReflexResult} from '../src/reflex-official-results.js'
import {passCourseLayout} from '../src/mountain-contract.js'
import {better,categories,forecasts,validFinish} from '../src/pass-standings.js'

const divisions=['standard','adrenaline']

function bestOfficial(board,index,layout,metric,weathers,classes){
  let best
  for(const weather of weathers)for(const division of classes){
    const source=officialReflexResult(board.kind,weather,division,index,metric)
    if(source?.table!==board.kind||source.index!==index||source.layout!==layout||source.weather!==weather||
      source.name!=='ReflexCore'||!categories.includes(source.tapeMetric))continue
    const row=validFinish(source,division)
    if(row?.[metric]&&(!best||better(row[metric],best[metric],metric)))
      best={...row,weather,division,official:true,tapeMetric:source.tapeMetric}
  }
  return best
}

// Old clients and HTTP writes never see or store this projection. An
// historical upload can match the released clip exactly. Leave that row
// and its existing recording alone, without adding a duplicate result.
function add(rows,metric,record,weather,division){
  if(!record)return rows
  const same=row=>row.name===record.name&&row.car===record.car&&row.handling===record.handling&&
    row.time===record.time&&row.drift===record.drift&&(row.weather??weather)===record.weather&&
    (row.division??division)===record.division
  if(rows.some(same))return rows
  const at=rows.findIndex(row=>better(record[metric],row[metric],metric))
  const rank=at<0?rows.length:at
  if(rank>=50)return rows
  return [...rows.slice(0,rank),record,...rows.slice(rank,49)]
}

export function withOfficialStandings(board,body,unified){
  const index=Number(board.suffix.split('/')[1]),layout=passCourseLayout(board.kind,index)
  if(!layout)return body // Legacy mixed starts and non-pass records stay untouched.
  const table=(current,weathers,classes,weather,division)=>Object.fromEntries(categories.map(metric=>[
    metric,add(current[metric],metric,bestOfficial(board,index,layout,metric,weathers,classes),weather,division)
  ]))
  const rows=table(body.rows,unified?forecasts:[board.weather],[board.physics],board.weather,board.physics)
  if(!body.overall)return {...body,rows}
  const overall=table(body.overall,forecasts,divisions)
  const ghosts={...body.ghosts}
  for(const key of categories)if(overall[key][0]?.official)delete ghosts[key]
  return {...body,rows,overall,ghosts}
}
