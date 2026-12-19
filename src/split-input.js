import {axis,padBindings,rawLayout,normalizePad} from './pad-controls.js'
import {createKeymap,keyEditor} from './keyboard.js'
import {PadFeedback} from './pad-feedback.js'

const left=['KeyW','KeyS','KeyA','KeyD','Space','ShiftLeft','KeyC','KeyR','KeyH','KeyX']
const right=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyM','ShiftRight','Period','Comma','Slash','KeyL']
const slots=[left,right]
const actions=['Throttle','Brake / reverse','Steer left','Steer right','Handbrake','Nitro','Camera','Rear view','Horn','Recover']
export const splitKeys=slots.map((codes,seat)=>[seat?'P2 · Right':'P1 · Left',codes.map((code,i)=>[actions[i],code])])
splitKeys.push(['Shared radio',[['Previous station','BracketLeft'],['Next station','BracketRight']]])

// Explicit pad numbers refer to browser slots, never to the position in a
// filtered list. Unplugging P1 must not reroute P2's gas into P1's car.
export function assignPads(devices,choices,assigned){
  const valid=p=>p?.connected&&p.mapping!=='xr-standard'&&(p.mapping==='standard'||p.axes.length>=2&&p.buttons.length>=4)
  const find=n=>devices.find(p=>valid(p)&&p.index===n)
  for(let i=0;i<2;i++){
    const n=choices[i]
    if(n!=='auto')assigned[i]=n<0?null:find(n)??null
    else if(assigned[i])assigned[i]=assigned[i].index===choices[1-i]?null:find(assigned[i].index)??null
  }
  for(let i=0;i<2;i++)if(choices[i]==='auto'&&!assigned[i])assigned[i]=devices.find(p=>valid(p)&&p.index!==assigned[1-i]?.index)??null
}

export function splitOptions(saved){
  const opt=saved.split&&typeof saved.split==='object'&&!Array.isArray(saved.split)?saved.split:{}
  const choice=n=>Number.isInteger(n)&&n>=-1&&n<4?n:'auto'
  opt.pads=[choice(opt.pads?.[0]),choice(opt.pads?.[1])]
  if(opt.pads[1]>=0&&opt.pads[1]===opt.pads[0])opt.pads[1]='auto'
  opt.usePads=opt.usePads!==false
  return saved.split=opt
}

export function installSplitControls(saved,save){
  const opt=splitOptions(saved),keys=createKeymap(opt.keys,splitKeys)
  const root=document.getElementById('splitControls')
  root.innerHTML=`<div class="seatSetup"><button type="button">Allow gamepads</button>
    <label>P1 <select aria-label="P1 controller"></select></label>
    <label>P2 <select aria-label="P2 controller"></select></label></div>
    <p class="keyNote">Both keyboard layouts stay active. Auto uses one controller per seat. Gamepad bindings, dead zones and vibration follow the Gamepad tab. Esc pauses both screens.</p>`
  const toggle=root.querySelector('button')
  const rows=[...root.querySelectorAll('select')]
  function refresh(){
    toggle.setAttribute('aria-pressed',String(opt.usePads))
    rows.forEach((s,i)=>{s.value=String(opt.pads[i]);s.disabled=!opt.usePads})
  }
  toggle.onclick=()=>{opt.usePads=!opt.usePads;refresh();save()}
  rows.forEach((s,i)=>{
    for(const [key,name] of [['auto','Auto'],[-1,'Keyboard'],[0,'Pad 1'],[1,'Pad 2'],[2,'Pad 3'],[3,'Pad 4']])s.add(new Option(name,key))
    s.onchange=()=>{
      const next=s.value==='auto'?'auto':+s.value
      if(next>=0&&opt.pads[1-i]===next)opt.pads[1-i]=opt.pads[i]
      opt.pads[i]=next
      refresh()
      save()
    }
  })
  refresh()
  keyEditor(root,splitKeys,keys,bindings=>{opt.keys=bindings;save()})
  return keys
}

export function splitInput(saved,keys,action){
  const held=new Set(),pads=[null,null],feedback=[new PadFeedback(),new PadFeedback()]
  const layout=rawLayout(saved),normalize=[normalizePad(layout),normalizePad(layout)],bindings=padBindings(saved)
  const states=slots.map(()=>({steer:0,throttle:0,brake:0,handbrake:0,nitro:false,rear:false}))
  const last=[-1,-1],previous=[0,0]
  function key(e){
    const id=keys.code(e.code)
    if(!id)return false
    if(e.type==='keyup')held.delete(id)
    else if(!e.repeat&&!held.has(id)){
      held.add(id)
      if(id==='BracketLeft'||id==='BracketRight')action(0,id==='BracketLeft'?'prev':'next')
      for(let i=0;i<2;i++){
        const n=slots[i].indexOf(id)
        if(n===6||n===8||n===9)action(i,actions[n])
      }
    }
    return true
  }
  function poll(now,games,phase){
    const opt=saved.split
    assignPads(opt.usePads?Array.from(navigator.getGamepads?.()??[]):[],opt.pads,pads)
    for(let i=0;i<2;i++){
      const device=pads[i],pad=device&&device.mapping!=='standard'?normalize[i](device):device
      feedback[i].bind(device)
      feedback[i].frame(now,phase==='drive'?games[i].player:null,saved.padRumble*.01)
      const value=j=>pad?.buttons[bindings[j]]?.value||0
      let flags=0
      for(let b=0;b<16;b++)if(pad?.buttons[b]?.pressed)flags|=1<<b
      const changed=last[i]!==(device?.index??-1)
      const edge=changed?0:flags&~previous[i]
      last[i]=device?.index??-1
      previous[i]=flags
      if(edge){
        if(phase==='drive'){
          const down=j=>edge&(1<<bindings[j])
          if(down(9))action(i,'pause')
          else{
            if(down(3))action(i,'Camera')
            if(down(12))action(i,'Recover')
            if(down(14))action(i,'Horn')
            if(down(1)||down(15))action(i,down(1)?'prev':'next')
          }
        }else if(phase==='setup'||phase==='pause'){
          if(edge&2)action(i,'back')
          else if(edge&513)action(i,edge&512?'start':'ok')
          else if(edge&240)action(i,edge&160?'car+':'car-')
          else if(edge&12)action(i,edge&4?'route-':'route+')
          else if(edge&0xf000)action(i,edge&4096?'up':edge&8192?'down':edge&16384?'left':'right')
        }
      }
      const s=states[i],k=slots[i]
      s.steer=Number(held.has(k[3]))-Number(held.has(k[2]))||axis(pad?.axes[0],(saved.padDead??12)/100)
      s.brake=held.has(k[1])?1:value(6)
      s.nitro=!s.brake&&(held.has(k[5])||value(0)>.5)
      s.handbrake=held.has(k[4])?1:value(2)
      s.throttle=held.has(k[0])?1:value(7)
      s.boost=s.throttle>.15||s.nitro
      s.rear=held.has(k[7])||value(4)>.5
    }
    return states
  }
  function release(){held.clear();for(const f of feedback)f.stop()}
  return {poll,key,pads,release}
}
