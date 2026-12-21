import {mountainRoute,passCourseLayout} from './mountain-contract.js'
import {authoredRaces} from './reflex-official-results-data.js'

const slots=['time','drift']
// Only finish cards emitted by the local pack compiler may identify the
// official AI. Never derive this property from a community driver's name.
export function officialReflexResult(table,weather,division,index,metric='time',car=null){
  if(weather!=='clear'||division!=='standard'||!slots.includes(metric)||!Object.hasOwn(authoredRaces,table))return null
  const race=authoredRaces[table][index]
  const layout=passCourseLayout(table,index)
  if(!race||!layout||race[0]!==layout)return null
  const value=metric==='time'?1:2
  const sign=value===1?1:-1
  let chosen=null,tapeMetric
  for(let i=1;i<=2;i++){
    const run=race[i]
    if((car!==null&&run[0]!==car)||!run[value])continue
    // Resolve equal figures by the title the driver attempted; do not
    // override the exact other metric, model or recording from that run.
    const order=chosen?sign*(run[value]-chosen[value]):-1
    if(order<0||order===0&&slots[i-1]===metric){
      chosen=run
      tapeMetric=slots[i-1]
    }
  }
  if(!chosen)return null
  const [recordedCar,time,drift]=chosen
  return Object.freeze({name:'ReflexCore',official:true,source:'official-ai',car:recordedCar,time,drift,
    handling:'sport',weather,division,table,index,layout,course:mountainRoute(index).name,
    city:table.startsWith('ridge'),direction:table==='ascent2'||table==='ridgeUp2'?-1:1,metric,tapeMetric})
}
