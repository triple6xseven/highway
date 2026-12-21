import {createReflexDrive} from './reflex-rival-physics.js'
let drive,ticks=0
self.onmessage=({data})=>{
  if(data.init){drive=createReflexDrive(data.init);ticks=0}
  if(!drive)return
  if(data.launch&&ticks===0)drive.launch(data.launch)
  const end=Math.min(ticks+32,data.target)
  while(ticks<end&&!drive.finished){drive.step(data.other);ticks++}
  self.postMessage({ticks,pose:drive.pose()})
}
