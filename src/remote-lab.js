import {remoteSession,labRoutes,manualDurations,physicsTests} from './remote-lab-protocol.js'
import {labComparison,comparisonSummary} from './remote-lab-matrix.js'

const routeNames=Object.fromEntries(labRoutes.map(r=>[r.index,r.name]))
const node=(tag,id,label)=>{const n=document.createElement(tag);if(id)n.id=id;if(label)n.textContent=label;return n}
const button=(id,label)=>{const n=node('button',id,label);n.type='button';return n}
const option=(select,text,value)=>select.add(new Option(text,String(value)))

export function installRemoteLab({build,world,settings,phone,deviceTier,quality,available=()=>false,operatorAvailable=available,controllerOnly=false,repaint=()=>{}}){
  const host=document.getElementById('developerMenu')
  const box=node('div','remoteLab'),heading=node('strong',null,'Live device lab')
  const explanation=node('p',null,controllerOnly?'Renderer-free controller. Open the game on the test device, join with the one-time code and grant local permission. The test device can run bounded driving bursts and physics maneuvers. This page never loads a game scene, touches a save, or grants device access.':'Temporary solo benchmark using the existing renderer and physics, without the normal HUD or audio. Controls only a disposable in-game car, including bounded manual inputs and physics tests. No saves, records, screenshots or device access. Start on the controller, then paste its code on the test device. Commands expire after five minutes.')
  const phoneDevice=phone&&!controllerOnly
  const create=button('remoteLabCreate',phoneDevice?'Create code (controller only)':'Create controller code')
  if(phoneDevice)box.classList.add('remoteLabPhone')
  const invite=node('textarea','remoteLabInvite');invite.readOnly=true;invite.rows=2;invite.hidden=true;invite.setAttribute('aria-label','One-time controller code')
  const copy=button('remoteLabCopy','Copy code');copy.hidden=true
  const code=node('input','remoteLabCode');code.type='text';code.autocomplete='off';code.spellcheck=false;code.autocapitalize='none';code.maxLength=72;code.placeholder='One-time controller code';code.setAttribute('aria-label','Controller code')
  const join=button('remoteLabJoin','Join test session');join.hidden=controllerOnly;code.hidden=controllerOnly
  const allow=button('remoteLabAllow','Allow test control');allow.hidden=true
  const stop=button('remoteLabDisconnect','Disconnect');stop.hidden=true
  const state=node('p','remoteLabState','Disconnected');state.setAttribute('role','status')
  const actions=node('div','remoteLabActions');actions.hidden=true
  const mode=node('select','remoteLabMode');mode.setAttribute('aria-label','Test mode');option(mode,'City Downhill','city');option(mode,'Standalone Downhill','standalone')
  const route=node('select','remoteLabRoute');route.setAttribute('aria-label','Test route');labRoutes.forEach(r=>option(route,r.name,r.index));route.value='4'
  const station=node('select','remoteLabStation');station.setAttribute('aria-label','Test start');for(const s of [220,1500,2100])option(station,s+' m',s);station.value='1500'
  const prepare=button('remoteLabPrepare','Teleport to test section')
  const run=button('remoteLabRun','Run benchmark (220 m × 2)')
  const sweep=button('remoteLabSweep','Sweep route · 15 positions')
  const pairRun=button('remoteLabPairRun','Compare City and standalone')
  const query=button('remoteLabQuery','Device status')
  const maneuverPanel=node('fieldset','remoteLabManeuvers'),legend=node('legend',null,'Driving & physics')
  const hint=node('p',null,'Teleport first. Each driving burst stops after its fixed time. No input carries into the next burst. Physics tests start a fresh disposable car and abort on a collision or departure.')
  const pedals={}
  for(const [key,label,min,max,initial] of [['steer','Steering',-1,1,0],['throttle','Throttle',0,1,.65],['brake','Brake',0,1,0],['handbrake','Handbrake',0,1,0]]){
    const line=node('label',null,label),slider=node('input','remoteLabControl'+key);slider.type='range';slider.min=min;slider.max=max;slider.step=.05;slider.value=initial;slider.setAttribute('aria-label',label)
    const value=node('output',null,String(initial));slider.oninput=()=>value.textContent=slider.value;line.append(slider,value);maneuverPanel.append(line);pedals[key]=slider
  }
  const duration=node('select','remoteLabDuration');duration.setAttribute('aria-label','Burst duration');for(const ms of manualDurations)option(duration,ms+' ms',ms);duration.value='1000'
  const manual=button('remoteLabManual','Drive burst')
  const physics=node('select','remoteLabPhysicsTest');physics.setAttribute('aria-label','Physics test');physicsTests.forEach(k=>option(physics,({brake:'Acceleration / braking',slalom:'Alternating steering',drift:'Handbrake & drift',pulse:'Throttle / brake stress','city-drift':'Controlled City drift'})[k],k))
  const runPhysics=button('remoteLabPhysicsRun','Run physics test')
  function syncPhysicsMode(){const city=physics.querySelector('option[value="city-drift"]');city.disabled=mode.value!=='city';if(city.disabled&&physics.value==='city-drift')physics.value='drift'}
  mode.addEventListener('change',syncPhysicsMode);syncPhysicsMode()
  maneuverPanel.prepend(legend,hint);maneuverPanel.append(duration,manual,physics,runPhysics)
  const copyResult=button('remoteLabCopyResult','Copy benchmark JSON');copyResult.hidden=true
  const result=node('pre','remoteLabResult');result.setAttribute('aria-label','Test result')
  actions.append(mode,route,station,prepare,run,sweep,pairRun,query,maneuverPanel)
  box.append(heading,explanation,...(phoneDevice?[code,join,allow,create,invite,copy]:[create,invite,copy,code,join,allow]),stop,state,actions,copyResult,result);host.append(box)

  const overlay=node('div','remoteLabOverlay');overlay.hidden=true;overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','remoteLabOverlayTitle')
  const hud=node('div','remoteLabOverlayBar'),title=node('strong','remoteLabOverlayTitle','LIVE DEVICE TEST')
  const status=node('span','remoteLabOverlayStatus','Waiting for commands')
  status.setAttribute('role','status')
  const emergency=button('remoteLabStop','STOP TEST')
  hud.append(title,status,emergency);overlay.append(hud);document.body.append(overlay)
  let drive,releaseWorld,hidden=[],controllerBusy=false,epoch=0,suppressClickUntil=0,exportValue=null
  result.hidden=true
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
    prepare.disabled=run.disabled=sweep.disabled=pairRun.disabled=query.disabled=manual.disabled=runPhysics.disabled=physics.disabled=duration.disabled=busy
    for(const pedal of Object.values(pedals))pedal.disabled=busy
    mode.disabled=route.disabled=station.disabled=busy
  }
  function showResult(display,raw=display){
    exportValue=raw;result.textContent=JSON.stringify(display,null,2);result.hidden=false;copyResult.hidden=false
  }
  function clearResult(){exportValue=null;result.textContent='';result.hidden=true;copyResult.hidden=true}
  const comparison=labComparison((action,cfg)=>link.issue(action,cfg),value=>{
    setOperatorBusy(false);showResult(comparisonSummary(value),value);state.textContent='Comparison: '+value.reason
  })
  const link=remoteSession({build,
    canAllow:()=>!controllerOnly&&available(),
    onState(s){
      state.textContent=s.reason||({connecting:'Connecting controller…',waiting:'Waiting for test device',pairing:'Connecting…',authenticating:'Checking both pairing proofs…',consent:s.role==='device'?'Controller verified. Allow it to control a disposable test car.':'Waiting for permission on the test device',active:'Connected · expires in five minutes',closed:'Disconnected'}[s.state]||s.state)
      const idle=s.state==='closed'||s.state==='idle'
      create.disabled=!idle;join.disabled=code.disabled=controllerOnly||!idle
      invite.hidden=copy.hidden=!(s.role==='operator'&&s.state==='waiting')
      if(s.code)invite.value=s.code
      else invite.value=''
      allow.hidden=controllerOnly||!(s.role==='device'&&s.state==='consent')
      stop.hidden=idle
      actions.hidden=!(s.role==='operator'&&s.state==='active')
      if(s.state==='active'&&s.role==='device')show()
      if(idle){
        comparison.cancel(s.reason||'Disconnected')
        epoch++
        try{drive?.stop();releaseWorld?.()}finally{drive=null;releaseWorld=null;restore();setOperatorBusy(false);code.value=''}
      }
    },
    onCommand(cmd){if(!drive){link.receipt(cmd.seq,'rejected',{reason:'Test not initialized'});return}drive.apply(cmd)},
    onMessage(msg){
      if(msg.type==='progress'){state.textContent=msg.data?.completed?'Sweep · '+msg.data.completed+'/'+msg.data.total:msg.data?.phase?msg.data.phase+' · '+msg.data.ticks+'/'+msg.data.total+' ticks':'Running · '+String(msg.data?.meters??0)+' m';return}
      if(comparison.receive(msg))return
      if(['complete','rejected','aborted','duplicate'].includes(msg.status))setOperatorBusy(false)
      state.textContent='Device: '+msg.status
      // Render as text only. It never becomes markup, navigation, or code.
      showResult(msg.data??{})
    }
  })
  create.onclick=()=>{if(!operatorAvailable()){state.textContent='Open Settings from Solo Home first.';return}clearResult();link.operator()}
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(invite.value);state.textContent='Code copied; send it to the test device.'}catch{invite.select();state.textContent='Select and copy the code manually.'}}
  join.onclick=()=>{
    if(controllerOnly||!available()){state.textContent='A real game scene in Solo Home is required to join.';return}
    const value=code.value;code.value='';clearResult()
    if(!link.join(value))state.textContent='Invalid controller code.'
  }
  allow.onclick=async()=>{
    if(controllerOnly||!available()){link.stop('Local conditions changed');return}
    const ticket=epoch;allow.disabled=true
    try{
      const {createLabDrive}=await import('./remote-lab-drive.js')
      if(epoch!==ticket||link.state!=='consent'||!available())return
      releaseWorld=world().beginDeviceLab()
      drive=createLabDrive({world,settings,phone,deviceTier,quality,build,
        receipt:(seq,state,data)=>link.receipt(seq,state,data),
        progress:(seq,data)=>{link.progress(seq,data);status.textContent=data.completed?'Sweeping · '+data.completed+'/'+data.total:data.phase?data.phase+' · '+data.ticks+'/'+data.total+' ticks':'Driving · '+data.meters+' m'},
        status:(stage,cfg)=>{status.textContent=stage==='idle'?'Waiting for commands':stage+' · '+routeNames[cfg.route]}})
      if(!link.allow()){drive=null;link.stop('Permission expired')}
    }catch{link.stop('Test initialization failed')}finally{allow.disabled=false}
  }
  const selected=()=>({mode:mode.value,route:+route.value,station:+station.value})
  function issue(action,parameters){
    if(controllerBusy)return
    if(link.issue(action,selected(),parameters)){clearResult();setOperatorBusy(true);state.textContent='Command sent…'}
  }
  prepare.onclick=()=>issue('prepare');run.onclick=()=>issue('run');query.onclick=()=>issue('status');sweep.onclick=()=>issue('sweep')
  manual.onclick=()=>issue('manual',{durationMs:+duration.value,control:Object.fromEntries(Object.entries(pedals).map(([k,v])=>[k,+v.value]))})
  runPhysics.onclick=()=>issue('physics',{test:physics.value})
  pairRun.onclick=()=>{if(controllerBusy)return;clearResult();setOperatorBusy(true);state.textContent='Comparing City and standalone…';if(!comparison.start(selected()))setOperatorBusy(false)}
  copyResult.onclick=async()=>{if(exportValue===null)return;const json=JSON.stringify(exportValue,null,2);try{await navigator.clipboard.writeText(json);state.textContent='Benchmark JSON copied'}catch{result.textContent=json;const range=document.createRange();range.selectNodeContents(result);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range)}}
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
  document.getElementById('canvas')?.addEventListener('webglcontextlost',()=>{if(link.role==='device')link.stop('Graphics context lost')})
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
