import {axis,padBindings,rawLayout,normalizePad,controllerLabels} from './pad-controls.js'
import {createKeymap,keyEditor} from './keyboard.js'
import {onPass} from './pass-run.js'
import {readGamepads} from './browser-gamepads.js'
import {PadFeedback} from './pad-feedback.js'
import {burnoutContact,burnoutRide,DonutGesture} from './burnout-control.js'

const left=['KeyW','KeyS','KeyA','KeyD','Space','ShiftLeft','KeyC','KeyV','KeyH','KeyX','KeyF','KeyB','KeyG','KeyT','KeyR','KeyE']
const right=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyM','ShiftRight','Period','Comma','Slash','KeyL','KeyJ','KeyP','KeyO','KeyU','KeyI','KeyN']
const slots=[left,right]
const actions=['Throttle','Brake / reverse','Steer left','Steer right','Handbrake','Nitro','Camera','Rear view · hold','Horn','Recover','Gas lock','Center view','Map','Meet up','Restart pass','Burnout / donut · hold']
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
  opt.custom=[0,1].map(i=>{
    const item=opt.custom?.[i]
    if(!item||typeof item!=='object'||Array.isArray(item))return null
    return {padVersion:2,padKeys:padBindings(item)}
  })
  return saved.split=opt
}

const controls=[[7,'Throttle'],[6,'Brake'],[2,'Handbrake'],[0,'Nitro'],[3,'Camera'],[4,'Rear · hold'],[12,'Recover'],[14,'Horn'],[8,'Map'],[13,'Meet up / Retry pass'],[5,'Gas lock'],[11,'Center view'],[9,'Pause'],[1,'Radio −'],[15,'Radio +']]
export const deviceOptions=[['auto','Auto'],[-1,'Keyboard'],[0,'Pad 1'],[1,'Pad 2'],[2,'Pad 3'],[3,'Pad 4']]
export function selectDevice(opt,i,value){
  const next=deviceOptions.find(([id])=>String(id)===String(value))?.[0]??'auto'
  if(next>=0&&opt.pads[1-i]===next)opt.pads[1-i]=opt.pads[i]
  opt.pads[i]=next
  if(next!==-1)opt.usePads=true
}
export function installSplitControls(saved,save){
  const opt=splitOptions(saved),keys=createKeymap(opt.keys,splitKeys)
  const root=document.getElementById('splitControls')
  root.innerHTML=`<div class="seatSetup"><button type="button">Allow gamepads</button>
    <label>P1 <select aria-label="P1 controller"></select></label>
    <label>P2 <select aria-label="P2 controller"></select></label></div>
    <div class="splitPresets"><button>Keys + Pad</button><button>Pad + Keys</button><button>Keys + Keys</button><button>Swap keys</button><button title="Assign two separate controllers automatically">Two pads</button></div>
    <p class="keyNote">Auto accepts keys and an available pad. Pick a pad to give that player exclusive control. On a pass, D-pad Down restarts only your car. Esc pauses both drivers.</p>
    <div class="padPair"></div>`
  const toggle=root.querySelector('button')
  const rows=[...root.querySelectorAll('select')]
  const controlsFor=[[],[]]
  const ids=['','']
  function refresh(){
    toggle.setAttribute('aria-pressed',String(opt.usePads))
    rows.forEach((s,i)=>{s.value=String(opt.pads[i]);s.disabled=!opt.usePads})
    const assigned=[null,null]
    const devices=opt.usePads?readGamepads():null
    assignPads(devices??[],opt.pads,assigned)
    toggle.title=opt.usePads&&devices===null?'Gamepads unavailable here. Both keyboards remain active.':''
    for(let i=0;i<2;i++){
      const device=assigned[i],bindings=opt.custom[i]?.padKeys??padBindings(saved)
      const labels=controllerLabels(device)
      for(const [key,field] of controlsFor[i]){
        if(ids[i]!==device?.id)labels.forEach((label,j)=>field.options[j].text=label)
        field.selectedIndex=bindings[key]
      }
      ids[i]=device?.id
      const tag=root.querySelectorAll('.padPair summary span')[i]
      tag.textContent=opt.custom[i]?'Custom':'Shared'
    }
  }
  keys.refresh=refresh
  document.querySelector('[aria-controls="splitControls"]').addEventListener('click',refresh)
  keys.setDevice=(i,value)=>{
    selectDevice(opt,i,value)
    refresh()
    save()
  }
  keys.populate=(s,i)=>{
    for(const [key,name] of deviceOptions)s.add(new Option(name,key))
    s.value=String(opt.usePads?opt.pads[i]:-1)
    s.onchange=()=>keys.setDevice(i,s.value)
  }
  toggle.onclick=()=>{opt.usePads=!opt.usePads;refresh();save()}
  rows.forEach(keys.populate)
  for(let i=0;i<2;i++){
    const panel=document.createElement('details')
    panel.innerHTML='<summary>P'+(i+1)+' · Gamepad <span></span></summary>'
    root.querySelector('.padPair').append(panel)
    panel.ontoggle=()=>{if(panel.open)refresh()}
    for(const [index,name] of controls){
      const label=document.createElement('label')
      label.textContent=name
      const s=document.createElement('select')
      s.setAttribute('aria-label','P'+(i+1)+' · '+name)
      for(const name of controllerLabels())s.add(new Option(name))
      s.onchange=()=>{
        const map=opt.custom[i]??={padVersion:2,padKeys:padBindings(saved)}
        const a=map.padKeys,j=a.indexOf(s.selectedIndex)
        ;[a[index],a[j]]=[a[j],a[index]]
        refresh()
        save()
      }
      label.append(s)
      panel.append(label)
      controlsFor[i].push([index,s])
    }
    const reset=document.createElement('button')
    reset.textContent='Use shared bindings'
    reset.onclick=()=>{opt.custom[i]=null;refresh();save()}
    panel.append(reset)
  }
  for(const name of ['gamepadconnected','gamepaddisconnected'])window.addEventListener(name,refresh)
  const editor=keyEditor(root,splitKeys,keys,bindings=>{opt.keys=bindings;save()})
  const buttons=root.querySelectorAll('.splitPresets button')
  function pair(i){
    const connected=readGamepads()?.find(p=>p?.connected&&p.index<4&&p.mapping!=='xr-standard')
    opt.usePads=true
    opt.pads=[-1,-1]
    if(i!==null)opt.pads[i]=connected?.index??0
    refresh()
    save()
  }
  buttons[4].onclick=keys.twoPads=()=>{
    opt.pads=['auto','auto']
    opt.usePads=true
    refresh()
    save()
  }
  buttons[0].onclick=()=>pair(1)
  buttons[1].onclick=()=>pair(0)
  buttons[2].onclick=()=>pair(null)
  buttons[3].onclick=()=>{
    for(let i=0;i<left.length;i++)keys.swap(left[i],keys.key(right[i]))
    opt.keys=keys.serialize()
    editor.refresh('Player keyboard layouts swapped.')
    save()
  }
  refresh()
  return keys
}

export function splitInput(saved,keys,action,devices=readGamepads){
  const held=new Set(),pads=[null,null],feedback=[new PadFeedback(),new PadFeedback()]
  const layout=rawLayout(saved),normalize=[normalizePad(layout),normalizePad(layout)]
  let defaults=padBindings(saved)
  const states=slots.map(()=>({steer:0,throttle:0,brake:0,handbrake:0,nitro:false,rear:false}))
  const last=[-1,-1],previous=[0,0]
  // Each keyboard seat has a separate owner and a separate gesture. A
  // reconnect, reset, role/warp or handling change cannot re-arm a key
  // that was originally pressed at speed or by the other player.
  const stuntSlot=15,stuntOwners=[null,null],donuts=[new DonutGesture(),new DonutGesture()]
  let seatGames=[],seatPhase='',lastPoll=null
  function cutStunt(i){stuntOwners[i]=null;donuts[i].reset()}
  function armStunt(i){
    const game=seatGames[i],p=game?.player
    if(seatPhase==='drive'&&acceptsKeys(i)&&burnoutRide(game)&&burnoutContact(p))
      stuntOwners[i]={game,p,preset:game.handling,match:game.match,warp:game.warps??0,host:game.match?.host,seat:game.match?.seat}
  }
  let available=saved.split.usePads&&devices()!==null
  // A browser restriction is not a disconnect. If the context cannot use
  // pads, keep both keyboard layouts working without rewriting preferences.
  const acceptsKeys=i=>!available||!saved.split.usePads||saved.split.pads[i]==='auto'||saved.split.pads[i]===-1
  function key(e){
    const id=keys.code(e.code)
    if(!id)return false
    if(e.type==='keyup'){
      held.delete(id)
      for(let i=0;i<2;i++)if(id===slots[i][stuntSlot])cutStunt(i)
    }
    else if(!e.repeat&&!held.has(id)){
      held.add(id)
      if(id==='BracketLeft'||id==='BracketRight')action(0,id==='BracketLeft'?'prev':'next')
      for(let i=0;i<2;i++){
        const n=slots[i].indexOf(id)
        if(n===stuntSlot)armStunt(i)
        else if(acceptsKeys(i)&&(n===6||n>=8))action(i,actions[n])
      }
    }
    return true
  }
  function poll(now,games,phase){
    const interval=phase==='drive'&&seatPhase==='drive'&&lastPoll!==null?(now-lastPoll)/1000:0
    lastPoll=now;seatPhase=phase;seatGames=phase==='drive'?games:[]
    if(phase!=='drive')for(let i=0;i<2;i++)cutStunt(i)
    const opt=saved.split
    const snapshot=opt.usePads?devices():null
    available=snapshot!==null
    assignPads(snapshot??[],opt.pads,pads)
    for(let i=0;i<2;i++){
      const device=pads[i],pad=device&&device.mapping!=='standard'?normalize[i](device):device
      feedback[i].bind(device)
      feedback[i].frame(now,phase==='drive'?games[i].player:null,saved.padRumble*.01)
      const bindings=opt.custom?.[i]?.padKeys??defaults
      const value=j=>pad?.buttons[bindings[j]]?.value||Number(!!pad?.buttons[bindings[j]]?.pressed)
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
            if(down(8))action(i,'Map')
            if(down(13))action(i,onPass(games[i])?'Restart pass':'Meet up')
            if(down(5))action(i,'Gas lock')
            if(down(11))action(i,'Center view')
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
      const s=states[i],k=slots[i],keyboard=acceptsKeys(i)
      s.steer=(keyboard?Number(held.has(k[3]))-Number(held.has(k[2])):0)||axis(pad?.axes[0],(saved.padDead??12)/100)
      s.brake=keyboard&&held.has(k[1])?1:value(6)
      s.nitro=!s.brake&&(keyboard&&held.has(k[5])||value(0)>.5)
      s.handbrake=keyboard&&held.has(k[4])?1:value(2)
      if(s.brake||s.handbrake)s.lock=false
      s.throttle=s.lock||keyboard&&held.has(k[0])?1:value(7)
      // No new wire flag or split physics. This is the seat's own
      // physical pedal chord, after independent gas lock is resolved.
      const owner=stuntOwners[i],game=seatGames[i]
      if(owner&&(!keyboard||phase!=='drive'||!held.has(k[stuntSlot])||
        owner.game!==game||owner.p!==game?.player||owner.preset!==game.handling||
        owner.match!==game.match||owner.warp!==(game.warps??0)||owner.host!==game.match?.host||
        owner.seat!==game.match?.seat||!burnoutRide(game)||!burnoutContact(game.player,true)))cutStunt(i)
      if(stuntOwners[i]&&!s.nitro&&s.handbrake<.08){
        if(!donuts[i].apply(s,()=>game.player,true,s.throttle,interval,()=>burnoutRide(game)))
          s.throttle=s.brake=1
      }else donuts[i].reset()
      s.boost=s.throttle>.15||s.nitro
      s.rear=keyboard&&(held.has(k[7])||held.has(k[14])&&phase==='drive'&&!onPass(games[i]))||value(4)>.5
      const dead=(saved.padLookDead??16)/100
      s.panX=saved.padLook===false?0:axis(pad?.axes[2],dead)
      s.panY=saved.padLook===false?0:axis(pad?.axes[3],dead)
    }
    return states
  }
  function release(){
    defaults=padBindings(saved);held.clear()
    seatGames=[];seatPhase='';lastPoll=null
    for(let i=0;i<2;i++){cutStunt(i);Object.assign(states[i],{steer:0,throttle:0,brake:0,handbrake:0,nitro:false,boost:false,lock:false,rear:false})}
    for(const f of feedback)f.stop()
  }
  return {poll,key,pads,release,states}
}
