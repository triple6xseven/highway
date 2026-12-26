import {remoteSession,labRoutes} from './remote-lab-protocol.js'

const routeNames=Object.fromEntries(labRoutes.map(r=>[r.index,r.name]))
const node=(tag,id,label)=>{const n=document.createElement(tag);if(id)n.id=id;if(label)n.textContent=label;return n}
const button=(id,label)=>{const n=node('button',id,label);n.type='button';return n}
const option=(select,text,value)=>select.add(new Option(text,String(value)))

export function installRemoteLab({build,world,settings,phone,available,repaint}){
  const host=document.getElementById('developerMenu')
  const box=node('div','remoteLab'),heading=node('strong',null,'Live device lab')
  const explanation=node('p',null,'Temporary solo benchmark using the existing renderer and physics, without the normal HUD or audio. Controls only a disposable in-game car. No saves, records, screenshots or device access. Start on the controller, then paste its code on the test device. Commands expire after five minutes.')
  const create=button('remoteLabCreate','Create controller code')
  const invite=node('textarea','remoteLabInvite');invite.readOnly=true;invite.rows=2;invite.hidden=true;invite.setAttribute('aria-label','One-time controller code')
  const copy=button('remoteLabCopy','Copy code');copy.hidden=true
  const code=node('input','remoteLabCode');code.type='text';code.autocomplete='off';code.spellcheck=false;code.autocapitalize='none';code.maxLength=72;code.placeholder='One-time controller code';code.setAttribute('aria-label','Controller code')
  const join=button('remoteLabJoin','Join test session')
  const allow=button('remoteLabAllow','Allow test control');allow.hidden=true
  const stop=button('remoteLabDisconnect','Disconnect');stop.hidden=true
  const state=node('p','remoteLabState','Disconnected');state.setAttribute('role','status')
  const actions=node('div','remoteLabActions');actions.hidden=true
  const mode=node('select','remoteLabMode');mode.setAttribute('aria-label','Test mode');option(mode,'City Downhill','city');option(mode,'Standalone Downhill','standalone')
  const route=node('select','remoteLabRoute');route.setAttribute('aria-label','Test route');labRoutes.forEach(r=>option(route,r.name,r.index));route.value='4'
  const station=node('select','remoteLabStation');station.setAttribute('aria-label','Test start');for(const s of [220,1500,2100])option(station,s+' m',s);station.value='1500'
  const prepare=button('remoteLabPrepare','Teleport to test section')
  const run=button('remoteLabRun','Run benchmark (220 m × 2)')
  const query=button('remoteLabQuery','Device status')
  const result=node('pre','remoteLabResult');result.setAttribute('aria-label','Test result')
  actions.append(mode,route,station,prepare,run,query,result)
  box.append(heading,explanation,create,invite,copy,code,join,allow,stop,state,actions);host.append(box)

  const overlay=node('div','remoteLabOverlay');overlay.hidden=true;overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','remoteLabOverlayTitle')
  const hud=node('div','remoteLabOverlayBar'),title=node('strong','remoteLabOverlayTitle','LIVE DEVICE TEST')
  const status=node('span','remoteLabOverlayStatus','Waiting for commands')
  status.setAttribute('role','status')
  const emergency=button('remoteLabStop','STOP TEST')
  hud.append(title,status,emergency);overlay.append(hud);document.body.append(overlay)
  let drive,releaseWorld,hidden=[],controllerBusy=false,epoch=0,suppressClickUntil=0
  function restore(){
    if(overlay.hidden)return
    overlay.hidden=true
    for(const [el,was] of hidden)el.hidden=was
    hidden=[];repaint()
  }
  function show(){
    for(const id of ['menu','options','veil','hud']){
      const el=document.getElementById(id)
      if(el){hidden.push([el,el.hidden]);el.hidden=true}
    }
    overlay.hidden=false;status.textContent='Waiting for the controller';emergency.focus({preventScroll:true})
  }
  function setOperatorBusy(busy){
    controllerBusy=busy
    prepare.disabled=run.disabled=query.disabled=busy
  }
  const link=remoteSession({build,
    canAllow:()=>available(),
    onState(s){
      state.textContent=s.reason||({connecting:'Connecting controller…',waiting:'Waiting for test device',pairing:'Connecting…',authenticating:'Checking both pairing proofs…',consent:s.role==='device'?'Controller verified. Allow it to control a disposable test car.':'Waiting for permission on the test device',active:'Connected · expires in five minutes',closed:'Disconnected'}[s.state]||s.state)
      const idle=s.state==='closed'||s.state==='idle'
      create.disabled=join.disabled=code.disabled=!idle
      invite.hidden=copy.hidden=!(s.role==='operator'&&s.state==='waiting')
      if(s.code)invite.value=s.code
      else invite.value=''
      allow.hidden=!(s.role==='device'&&s.state==='consent')
      stop.hidden=idle
      actions.hidden=!(s.role==='operator'&&s.state==='active')
      if(s.state==='active'&&s.role==='device')show()
      if(idle){
        epoch++
        try{drive?.stop();releaseWorld?.()}finally{drive=null;releaseWorld=null;restore();setOperatorBusy(false);code.value=''}
      }
    },
    onCommand(cmd){if(!drive){link.receipt(cmd.seq,'rejected',{reason:'Test not initialized'});return}drive.apply(cmd)},
    onMessage(msg){
      if(msg.type==='progress'){state.textContent='Running · '+String(msg.data?.meters??0)+' m';return}
      if(['complete','rejected','aborted','duplicate'].includes(msg.status))setOperatorBusy(false)
      state.textContent='Device: '+msg.status
      // Render as text only. It never becomes markup, navigation, or code.
      result.textContent=JSON.stringify(msg.data??{},null,2).slice(0,8000)
    }
  })
  create.onclick=()=>{if(!available()){state.textContent='Open Settings from Solo Home first.';return}link.operator()}
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(invite.value);state.textContent='Code copied; send it to the test device.'}catch{invite.select();state.textContent='Select and copy the code manually.'}}
  join.onclick=()=>{
    if(!available()){state.textContent='Open Settings from Solo Home first.';return}
    const value=code.value;code.value=''
    if(!link.join(value))state.textContent='Invalid controller code.'
  }
  allow.onclick=async()=>{
    if(!available()){link.stop('Local conditions changed');return}
    const ticket=epoch;allow.disabled=true
    try{
      const {createLabDrive}=await import('./remote-lab-drive.js')
      if(epoch!==ticket||link.state!=='consent'||!available())return
      releaseWorld=world().beginDeviceLab()
      drive=createLabDrive({world,settings,phone,build,
        receipt:(seq,state,data)=>link.receipt(seq,state,data),
        progress:(seq,data)=>{link.progress(seq,data);status.textContent='Driving · '+data.meters+' m'},
        status:(stage,cfg)=>{status.textContent=stage==='idle'?'Waiting for commands':stage+' · '+routeNames[cfg.route]}})
      if(!link.allow()){drive=null;link.stop('Permission expired')}
    }catch{link.stop('Test initialization failed')}finally{allow.disabled=false}
  }
  function issue(action){
    if(controllerBusy)return
    const cfg={mode:mode.value,route:+route.value,station:+station.value}
    if(link.issue(action,cfg)){setOperatorBusy(true);state.textContent='Command sent…';result.textContent='Waiting for device…'}
  }
  prepare.onclick=()=>issue('prepare');run.onclick=()=>issue('run');query.onclick=()=>issue('status')
  stop.onclick=emergency.onclick=()=>link.stop('Stopped locally')
  // Only an active device can have control. Any local input revokes it
  // synchronously before ordinary game handlers see the event.
  function interrupt(e){
    if(link.role!=='device'||!link.active)return
    e.preventDefault();e.stopImmediatePropagation()
    suppressClickUntil=performance.now()+600
    link.stop('Local input stopped the test')
  }
  window.addEventListener('pointerdown',interrupt,{capture:true})
  window.addEventListener('keydown',interrupt,{capture:true})
  window.addEventListener('click',e=>{if(performance.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation()}},{capture:true})
  window.addEventListener('blur',()=>{if(link.role==='device'&&link.active)link.stop('Device lost focus')})
  window.addEventListener('pagehide',()=>link.stop('Page closed'))
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&link.role==='device')link.stop('Device backgrounded')})
  let width=innerWidth,height=innerHeight
  window.addEventListener('resize',()=>{if((width!==innerWidth||height!==innerHeight)&&link.role==='device'&&link.active)link.stop('Viewport changed');width=innerWidth;height=innerHeight})
  document.getElementById('canvas').addEventListener('webglcontextlost',()=>{if(link.role==='device')link.stop('Graphics context lost')})
  return {
    frame(now){if(link.role!=='device'||!link.active)return false
      if(!available()){link.stop('Local conditions changed');return false}
      try{drive?.draw(now)}catch{link.stop('Test rendering failed')}
      return true
    },
    close(){if(link.state!=='idle'&&link.state!=='closed')link.stop('Left Settings')},
    get active(){return link.role==='device'&&link.active}
  }
}
