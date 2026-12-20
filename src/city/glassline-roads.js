import {block,roofs} from './atlas.js'

// A normal ground-level connection around both authored stunt routes.
// Head south at either end of the interrupted east/west street. Keep its
// short sections between buildings available for local access and stunts.
const blockedZ=0,bypassZ=block,westX=3*block,eastX=6*block
export const glasslineBypass=Object.freeze({
  blockedZ,bypassZ,westX,eastX,
  points:Object.freeze([[westX,blockedZ],[westX,bypassZ],[eastX,bypassZ],[eastX,blockedZ]].map(Object.freeze)),
  junctions:Object.freeze([
    Object.freeze({x:westX,z:blockedZ,heading:Math.PI*.5,turn:1}),
    Object.freeze({x:eastX,z:blockedZ,heading:-Math.PI*.5,turn:-1})
  ])
})

// Break atlas through-lines and inlays only at the ground-level footprint;
// the elevated Skyglass frame and playable roof decks are not deletions.
function groundGaps(){
  const gaps=[]
  for(const {x,z,w,d,y=0} of roofs){
    if(y>0)continue
    for(const [axis,across,side,along,length] of [['x',z,d,x,w],['z',x,w,z,d]]){
      const half=side*.5,start=along-length*.5,end=along+length*.5
      for(let lane=Math.ceil((across-half)/block);lane*block<=across+half;lane++)
        gaps.push(Object.freeze({axis,road:lane*block||0,start,end}))
    }
  }
  return Object.freeze(gaps)
}
export const glasslineRoadGaps=groundGaps()
export const glasslineBlockedCrossings=Object.freeze(glasslineRoadGaps.filter(({axis})=>axis==='x')
  .map(({road,start,end})=>Object.freeze({z:road,fromX:start,toX:end})))
