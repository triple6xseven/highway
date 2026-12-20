import {tougeCourse} from '../src/touge-track.js'

export const sectorTargets=Object.freeze({early:385,middle:1185,late:2115})

export function authoredStart(index,sector){
 const course=tougeCourse(1,index),target=sectorTargets[sector]
 let best=Infinity,station=target
 // The native check does not supply a steering pilot. Pick a lane with
 // mild authored curvature and at least 36 m before the next hard bend.
 for(let s=target-65;s<=target+65;s+=5){
  const heading=course.heading(s)
  let deviation=0
  for(let d=5;d<=40;d+=5)deviation=Math.max(deviation,Math.abs(course.heading(s+d)-heading))
  const cost=deviation+.00022*Math.abs(s-target)
  if(cost<best){best=cost;station=s}
 }
 return {station,section:course.section(station).name}
}
