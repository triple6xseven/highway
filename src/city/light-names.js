import {Vector3} from 'three'
import {captain,fieldSize} from './light-heat.js'

// Project the poses actually used by the renderer. The camera, human cars
// and interpolated AI can all move between two room snapshots.
export function lightNames(projectOptics=()=>{}){
  const anchor=new Vector3()
  const layer=document.getElementById('lightNames')
  const visible=[],slots=[]
  let game,cam,width,height,field,opponent=-1
  function clear(){
    // The overlay is owned by the reusable City scene. Its last match and
    // field are not; explicit exit can happen before the next City draw.
    game=cam=null
    if(field)for(const s of slots){
      s.driver=null
      s.shown=false
      if(!s.tag.hidden)s.tag.hidden=true
    }
    field=null
    visible.length=0
    opponent=-1
    if(layer&&!layer.hidden)layer.hidden=true
  }
  function begin(g,camera,w,h){
    const a=g.arena
    game=layer&&a?.driving&&a.field&&!g.player.ridge?g:null
    if(!game){clear();return false}
    cam=camera
    width=w
    height=h
    const pair=a.mine.pair
    opponent=pair?(pair.a===a.mine?pair.b:pair.a).id:-1
    if(!slots.length){
      // Three other seats plus the nine possible AI identities.
      for(let id=0;id<fieldSize+3;id++){
        const tag=document.createElement('i')
        tag.hidden=true
        layer.append(tag)
        slots.push({id,tag,shown:false})
      }
    }
    if(field!==a.field){
      field=a.field
      for(const s of slots)s.driver=null
      for(const driver of field.cars)slots[driver.id].driver=driver
    }
    for(const s of visible)s.shown=false
    visible.length=0
    return true
  }
  function mark(id,x,y,z,range){
    if(!game||range>(id===opponent?155:captain(id)?111:81))return false
    const s=slots[id],c=s?.driver
    if(!c||c.place)return false
    anchor.set(x,y,z).project(cam)
    projectOptics(anchor)
    if(!(anchor.z>0&&anchor.z<1&&Math.abs(anchor.x)<1.07&&Math.abs(anchor.y)<1))return false
    const name=game.arena.name(game,id)
    const type=id===opponent?'vs':captain(id)?'driver':'ai'
    if(s.name!==name||type!==s.type){
      const label=(type==='vs'?'VS  ':type==='ai'?'AI  ':'')+name
      s.name=name
      s.type=type
      s.tag.textContent=label
      s.tag.dataset.role=type
      s.half=Math.min(88,10+label.length*4.25)
    }
    s.x=(1+anchor.x)*width*.5
    s.y=(1-anchor.y)*height*.5
    s.order=(type==='vs'?0:type==='driver'?200:400)+range
    visible.push(s)
    return true
  }
  function finish(){
    if(!game)return
    if(layer.hidden)layer.hidden=false
    visible.sort((a,b)=>a.order-b.order)
    const wide=width>height
    // Keep the focus car closest to its roof. Spread the others around it
    // without measuring DOM bounds in the rendering loop.
    for(let i=0;i<visible.length;i++){
      const s=visible[i]
      if(i>=6)break
      const side=wide?Math.min(56,width*.046):6
      const crowded=wide?s.y<height*.43:s.y<228
      const left=side+(crowded?wide?Math.min(121,height*.28):99:0)
      const right=width-side-(crowded?wide?83:71:0)
      const x=Math.max(left+s.half,Math.min(right-s.half,s.x))
      const y=Math.max(wide?91:157,s.y)
      for(let row=0;row<4;row++){
        const ty=y-row*24
        if(ty<(wide?91:157))break
        let overlap=false
        for(let j=0;j<i;j++){
          const q=visible[j]
          if(q.shown&&Math.abs(ty-q.py)<23&&Math.abs(x-q.px)<s.half+q.half){overlap=true;break}
        }
        if(overlap)continue
        s.shown=true
        const px=Math.round(x*2)*.5,py=Math.round(ty*2)*.5
        if(s.px!==px||s.py!==py){
          s.tag.style.transform='translate('+px+'px,'+py+'px) translate(-50%,-100%)'
          s.px=px
          s.py=py
        }
        break
      }
    }
    for(const s of slots)if(s.tag.hidden===s.shown)s.tag.hidden=!s.shown
  }
  return {begin,mark,finish,clear}
}
