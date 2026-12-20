import {elevation,hash,meetSpots} from './atlas.js'
import {insideSolid} from './blocks.js'

export const slots=meetSpots.map((m,i)=>{
  const cars=[]
  for(let n=0;n<6;n++){
    const side=n%2?1:-1
    const x=m.x+side*4.85,z=m.z-9+Math.floor(n/2)*7.5
    const y=elevation(x,z)
    if(!insideSolid(x,y+.9,z,2.9))cars.push({x,y,z,color:(n+i)%4,angle:side*(.29+hash(i*41+n)*.58),side})
  }
  return {m,cars}
})

for(const y of [0,7,14]){
  const cars=[]
  for(const z of [147,213])for(const i of [-5,-4,-1,2,4]){
    if((i+y+z)%4===0)continue
    cars.push({x:421.75+i*3.5,y,z,color:(i+5+y+z)%4,angle:0,side:z===147?-1:1})
  }
  slots.push({m:{x:420,z:180},cars})
}
export const parked=slots.flatMap(group=>group.cars)
for(const [id,car] of parked.entries())car.id=id

// The display shell includes its wheels and lamps in these half extents.
export const parkedWidth=1.02,parkedLength=2.16
export function parkedHidden(flow,id){
  const until=flow?.parkedUntil?.[id]??0
  return until!==0&&until>flow.clock
}
