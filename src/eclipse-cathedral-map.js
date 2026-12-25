// The branch diagram is a read-only projection of the exact route geometry.
// Stretch the two map axes independently for clarity at tiny menu sizes;
// neither topology nor lateral branch centres are invented by the UI.
import {mountainSampler,tougeLength} from './touge-track.js'
import {eclipseIndex,eclipseForks,eclipseBranchCenter} from './course-design/eclipse-cathedral-contract.js'
const palette=['#e9b789','#ff81d6','#78eaff']
const names=['Gothic','Neon','Astral']
const cache=new Map()
const clip=t=>Math.max(0,Math.min(1,t))

export function cathedralDiagram(width=480,height=130,gutterX=16,gutterY=17,step=5){
  if(![width,height,gutterX,gutterY,step].every(Number.isFinite)||width<=2*gutterX||
    height<=2*gutterY||gutterX<0||gutterY<0||step<1)throw RangeError('Invalid route diagram dimensions')
  const key=[width,height,gutterX,gutterY,step].join('/')
  if(cache.has(key))return cache.get(key)
  const track=mountainSampler(eclipseIndex),markers=[0,600,1200,1800,tougeLength]
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity
  function point(s,lateral){
    const p=track.point(s,lateral,{})
    minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x)
    minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z)
    return p
  }
  function line(from,to,lateral,extra=[]){
    // Include every actual fork boundary even on a compact 20m card.
    const stations=new Set([from,to,...extra])
    for(let s=from;s<to;s+=step)stations.add(s)
    return [...stations].sort((a,b)=>a-b).map(s=>point(s,lateral(s)))
  }
  const main=line(0,tougeLength,()=>0,markers)
  const branches=[]
  for(const [widen,split,full,merge,join,narrow] of eclipseForks){
    for(let lane=-1;lane<=1;lane++){
      const branch=line(widen,narrow,s=>{
        // On the common, physically connected deck a traveller can move
        // from the centre into the chosen strip before its fork. Once
        // separated, the diagram follows that exact independent centre.
        const blend=clip(Math.min((s-widen)/(split-widen),(narrow-s)/(narrow-join)))
        return eclipseBranchCenter(s,lane)*blend
      },[split,full,merge,join])
      branches.push({lane,color:palette[lane+1],name:names[lane+1],branch})
    }
  }
  const stops=markers.map(s=>point(s,0))
  function project(p){
    return [gutterX+(width-2*gutterX)*(maxZ-p.z)/Math.max(1,maxZ-minZ),
      gutterY+(height-2*gutterY)*(maxX-p.x)/Math.max(1,maxX-minX)].map(n=>n.toFixed(2)).join(',')
  }
  const result=Object.freeze({
    line:main.map(project).join(' '),
    branches:Object.freeze(branches.map(({lane,color,name,branch})=>Object.freeze({lane,color,name,points:branch.map(project).join(' ')}))),
    markers:Object.freeze(stops.map(project))
  })
  // Only the two shipping menu sizes normally appear; keep the helper
  // bounded if a diagnostic requests a series of other dimensions.
  if(cache.size>=4)cache.delete(cache.keys().next().value)
  cache.set(key,result)
  return result
}
