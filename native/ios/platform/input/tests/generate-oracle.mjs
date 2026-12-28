// Exercise original input.js and gas-lock.js with deterministic native-like
// touch lifetimes. No browser/GPU/gameplay, no network, no derived drive.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {createInput} from '../../../../../src/input.js'
import {gasLock} from '../../../../../src/gas-lock.js'
import {firstRunTouchOptions} from '../../../../../src/analog.js'
import {fitHudCenter} from '../../../../../src/hud-layout-registry.js'

const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const generated=new URL('../LandscapeArrowData.generated.swift',import.meta.url)
const lockPath=new URL('oracle-lock.json',import.meta.url)
const revision='2bb35b1ea71b80acae63d5effbf8e616adc08274'
const sources=[
  'src/input.js','src/gas-lock.js','src/main.js','src/touch-layout.js','src/analog.js','src/preferences.js',
  'src/hud-layout-registry.js','src/hud-layout-scale.js','src/pass-restart-input.js',
  'src/free-look.js','src/pad-controls.js','src/gamepad.js','src/browser-gamepads.js','src/cockpit-prompts.js',
  'src/pad-feedback.js','src/burnout-control.js','src/physics/version.js','src/physics/profiles.js',
  'src/physics/upgrade-parts.js','src/collection.js'
]
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const sourceHashes=Object.fromEntries(sources.map(p=>[p,sha(readFileSync(root+p))]))
assert.equal(firstRunTouchOptions(null,null,true).control,'touch')
const layout=readFileSync(root+'src/touch-layout.js','utf8')
const declaration=layout.match(/const landscape=\{([^}]+)\}/)[1]
const names=['left','right','gas','brake','handbrake','nitro']
const anchors=Object.fromEntries(names.map(name=>{
  const m=declaration.match(new RegExp(name+String.raw`:\[([.0-9]+),([.0-9]+)\]`))
  assert(m,'Missing anchor '+name)
  return [name,[Number(m[1]),Number(m[2])]]
}))
assert(Object.values(anchors).flat().every(v=>v>=0&&v<=1))
assert(layout.includes("wide&&profile==='touch'&&area.w>=730?landscape:{}"))
const swift='// Generated from pinned src/touch-layout.js by tests/generate-oracle.mjs.\n'+
  'enum LandscapeArrowData {\n'+
  '    static let sourceRevision = "'+revision+'"\n'+
  '    static let anchors: [NativeArrowControl: NativeInputPoint] = [\n'+
  names.map(name=>'        .'+name+': NativeInputPoint(x: '+anchors[name][0]+', y: '+anchors[name][1]+')').join(',\n')+'\n    ]\n}\n'
const main=readFileSync(root+'src/main.js','utf8')
// Only the modern Gas Lock overlay is modeled outside createInput.sample;
// fail if the exact available source branch or its semantics changed.
const nativeOverlay=main.match(/  if\(assisted\)\{\n    if\(state\.brake\|\|state\.handbrake\)\{showAssist\(false\);celebrate\('Manual'\)\}\n    else if\(race\.handling\)state\.throttle=1\n    else assist\(race,state,arcade\(\),drift\(\)\)\n  \}/)?.[0]
assert(nativeOverlay,'Main Gas Lock overlay changed')
const lock=JSON.stringify({schemaVersion:1,sourceRevision:revision,sourceHashes,
  layoutDataSHA256:sha(swift),modernGasLockSourceSHA256:sha(nativeOverlay)},null,2)+'\n'
const action=process.argv[2],output=process.argv[3]
if(action==='--write'){
  for(const path of sources)assert.equal(sha(execFileSync('git',['show',revision+':'+path],{cwd:root,maxBuffer:4e6})),sourceHashes[path],path)
  writeFileSync(generated,swift);writeFileSync(lockPath,lock)
}else if(action==='--check'){
  assert.equal(readFileSync(generated,'utf8'),swift,'Layout regenerated differently')
  assert.equal(readFileSync(lockPath,'utf8'),lock,'Reference source changed; qualify explicitly')
}else throw Error('Use generate-oracle.mjs --check [oracle.json] or --write on pinned source')

const O={x:100,y:100},point=(x=100,y=100)=>({x,y})
const neutral={steer:0,throttle:0,brake:0,handbrake:0,nitro:false}
const scenarios=[]
function run(label,handling,ops){
  let playing=true,phase='driving',assisted=false,hit=null
  const cls=()=>{const names=new Set();return {contains:k=>names.has(k),toggle(k,v){if(v)names.add(k);else names.delete(k)},add:k=>names.add(k),remove:k=>names.delete(k)}}
  const style=()=>{const props=new Map();return {setProperty:(k,v)=>props.set(k,String(v)),removeProperty:k=>props.delete(k),read:k=>props.get(k)}}
  const nodes=Object.fromEntries(['hud','thumbGuide','stick',...names,'burnout','autoDrive'].map(id=>{
    const node=Object.assign(new EventTarget(),{id,nodeType:1,classList:cls(),style:style(),
      setPointerCapture(){},getBoundingClientRect:()=>({width:0,height:0})})
    node.closest=selector=>selector==='button'?node:null
    return [id,node]
  }))
  const win=Object.assign(new EventTarget(),{innerWidth:896,innerHeight:414})
  const doc=Object.assign(new EventTarget(),{getElementById:id=>nodes[id],hidden:false,elementFromPoint:()=>hit?nodes[hit]:null})
  nodes.hud.contains=node=>Object.values(nodes).includes(node)
  const prior=new Map()
  for(const [key,value] of Object.entries({window:win,screen:{},document:doc})){
    prior.set(key,Object.getOwnPropertyDescriptor(globalThis,key))
    Object.defineProperty(globalThis,key,{value,configurable:true})
  }
  try{
    const driver={x:0,v:0,alive:true,gear:1,dynamics:{longitudinal:0,lateral:0}}
    const input=createInput(()=>playing,()=>{},()=>{},()=>driver,()=> 'touch',()=>true,()=>false,()=>handling,{},null,null,()=>false)
    const resetLock=gasLock(nodes.autoDrive,()=>assisted,()=>{if(playing)assisted=!assisted})
    const owners=new Map()
    const event=(type,id,at,primary=false)=>Object.assign(new Event(type,{cancelable:true}),{
      pointerId:id,button:0,pointerType:'touch',isPrimary:primary,clientX:at?.x??100,clientY:at?.y??100
    })
    function down(op){
      win.dispatchEvent(event('pointerdown',op.id,op.point,op.primary))
      const owner=op.control==='gasLock'?'autoDrive':op.control
      owners.set(op.id,owner)
      if(owner==='autoDrive')nodes[owner].dispatchEvent(event('pointerdown',op.id,op.point))
      else nodes[owner].onpointerdown(event('pointerdown',op.id,op.point))
    }
    function move(op){
      const owner=owners.get(op.id)
      if(!owner)return
      hit=op.over==='gasLock'?'autoDrive':op.over??null
      if(owner==='autoDrive')nodes[owner].dispatchEvent(event('pointermove',op.id,op.point))
      else nodes[owner].onpointermove(event('pointermove',op.id,op.point))
      hit=null
    }
    function end(op){
      const owner=owners.get(op.id)
      const type=op.terminal==='ended'?'pointerup':op.terminal==='cancelled'?'pointercancel':'lostpointercapture'
      if(type!=='lostpointercapture')win.dispatchEvent(event(type,op.id,op.point))
      if(owner==='autoDrive')nodes[owner].dispatchEvent(event(type,op.id,op.point))
      else if(owner)nodes[owner]['on'+type]?.(event(type,op.id,op.point))
      owners.delete(op.id)
    }
    const result=[]
    for(const op of ops){
      let command
      switch(op.kind){
        case 'begin':down(op);break
        case 'move':move(op);break
        case 'end':end(op);break
        case 'newPrimary':win.dispatchEvent(event('pointerdown',op.id??999,O,true));break
        case 'allEnded':win.dispatchEvent(Object.assign(new Event(op.terminal==='ended'?'touchend':'touchcancel'),{touches:{length:0}}));owners.clear();break
        case 'sample':{
          // Do not sample physics while paused; source run() is not entered.
          if(!playing)command={...neutral}
          else{
            const raw={...input.sample(1/60)}
            // Exact modern branch checked against main.js above.
            if(assisted){
              if(raw.brake||raw.handbrake)assisted=false
              else raw.throttle=1
            }
            command=raw
          }
          if(op.expect)assert.deepEqual(command,{...neutral,...op.expect},label)
          break
        }
        case 'pause':{
          if(op.park)input.pauseHeldPedals();else input.clear()
          playing=false;phase='paused';resetLock();break
        }
        case 'resume':input.clear();playing=true;phase='driving';resetLock();break
        case 'retry':{
          const ok=input.withHeldPedalRestart(()=>{
            if(!op.success)return false
            playing=true;phase='driving';input.clear();input.restart();assisted=false;resetLock();return true
          })
          assert.equal(ok,op.success,label);break
        }
        case 'restart':input.restart();assisted=false;resetLock();break
        case 'recover':input.recover();assisted=false;resetLock();break
        case 'blur':win.dispatchEvent(new Event('blur'));playing=false;phase='paused';break
        case 'background':doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));playing=false;phase='paused';doc.hidden=false;break
        case 'resize':win.dispatchEvent(new Event(op.invalidated?'orientationchange':'resize'));break
        case 'leave':input.clear();playing=false;phase='inactive';assisted=false;resetLock();break
        case 'ride':input.clear();playing=true;phase='driving';assisted=false;resetLock();break
        default:throw Error(op.kind)
      }
      const d=input.diagnostics()
      const expected={phase,gasLocked:assisted,liveCount:d.held,manual:d.manual,
        arming:nodes.autoDrive.classList.contains('arming'),progress:Number(nodes.autoDrive.style.read('--progress')??0)}
      result.push({...op,...(command?{command}:{}),expected})
    }
    scenarios.push({label,handling,steps:result})
  }finally{
    for(const [key,descriptor] of prior)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]
  }
}

const begin=(id,control,p=O,primary=false)=>({kind:'begin',id,control,point:p,primary})
const move=(id,p,over)=>({kind:'move',id,point:p,...over?{over}:{}})
const end=(id,p=O,terminal='ended')=>({kind:'end',id,point:p,terminal})
const sample=(expect={})=>({kind:'sample',expect})
const op=(kind,more={})=>({kind,...more})
const swipe=(id,to,terminal='ended')=>[begin(id,'gasLock',O,true),move(id,to),end(id,to,terminal)]
const sequences=[
  ['arrow-pairs-and-tap-precedence',[
    begin(1,'left',O,true),sample({steer:-1}),
    begin(2,'right'),sample(),end(1),sample({steer:1}),
    begin(3,'left'),end(3),sample({steer:-1}),sample({steer:1}),
    end(2),sample(),
    begin(4,'left'),end(4),begin(5,'right'),end(5),sample({steer:1}),sample(),
    begin(6,'left'),move(6,point(600,300),'gas'),sample({steer:-1}),end(6),sample()
  ]],
  ['pressure-slide-and-independent-pedals',[
    begin(10,'gas',O,true),move(10,point(100,70)),sample({throttle:.5}),
    begin(11,'gas'),move(11,point(100,85)),sample({throttle:.75}),
    begin(12,'brake'),sample({throttle:.75,brake:1}),
    move(12,point(100,80)),sample({throttle:.75,brake:1-20/60}),
    end(11),sample({throttle:.5,brake:1-20/60}),end(12),sample({throttle:.5}),
    move(10,point(300,220),'handbrake'),sample({handbrake:1}),
    move(10,point(300,190)),sample({handbrake:.5}),
    move(10,point(360,220),'nitro'),sample({throttle:1,nitro:true}),
    begin(13,'brake'),sample({brake:1}),end(13),sample({throttle:1,nitro:true}),
    move(10,point(430,240),'gas'),sample({throttle:1}),
    move(10,point(430,180)),sample(),end(10),sample()
  ]],
  ['complete-versus-cancel-and-lost-capture',[
    begin(20,'gas',O,true),move(20,point(100,70)),end(20),sample({throttle:.5}),sample(),
    begin(21,'brake'),end(21),sample({brake:1}),sample(),
    begin(22,'nitro'),end(22),sample(),begin(23,'handbrake'),end(23),sample(),
    begin(24,'gas'),end(24,O,'cancelled'),sample(),
    begin(25,'right'),end(25,O,'lostCapture'),sample(),
    begin(26,'gas'),begin(27,'left'),sample({throttle:1,steer:-1}),
    end(26,O,'cancelled'),sample({steer:-1}),end(27),sample()
  ]],
  ['primary-sequence-and-last-touch',[
    begin(30,'brake',O,true),sample({brake:1}),
    begin(31,'gas',O,true),sample({throttle:1}),
    end(30),sample({throttle:1}),begin(32,'right'),sample({throttle:1,steer:1}),
    op('allEnded',{terminal:'cancelled'}),sample(),
    begin(33,'gas',O,true),op('allEnded',{terminal:'ended'}),sample({throttle:1}),sample(),
    begin(34,'left',O,true),begin(35,'right'),op('allEnded',{terminal:'ended'}),sample({steer:1}),sample()
  ]],
  ['gas-lock-thresholds-and-release',[
    ...swipe(40,O),sample(),...swipe(41,point(100,141.9)),sample(),
    ...swipe(42,point(144,142)),sample(),...swipe(43,point(130,100)),sample(),
    ...swipe(44,point(100,142),'cancelled'),sample(),
    ...swipe(45,point(143.9,142)),sample({throttle:1}),
    begin(46,'gasLock',O,true),sample(),end(46),sample(),
    ...swipe(47,point(100,58)),sample({throttle:1}),
    begin(48,'brake'),move(48,point(100,99)),sample({brake:1-1/60}),end(48),sample(),
    ...swipe(49,point(100,155)),sample({throttle:1}),
    begin(50,'gas'),begin(51,'handbrake'),sample({throttle:1,handbrake:1}),
    end(50),end(51),sample()
  ]],
  ['lock-owner-and-resize',[
    begin(60,'gasLock',O,true),move(60,point(100,121)),begin(61,'gasLock'),
    end(61,point(100,155)),sample(),move(60,point(100,155)),end(60,point(100,155)),sample({throttle:1}),
    begin(62,'gasLock',O,true),end(62),sample(),
    begin(63,'gasLock',O,true),move(63,point(100,155)),op('resize',{invalidated:false}),
    end(63,point(100,155)),sample(),
    begin(64,'gas',O,true),op('resize',{invalidated:false}),sample({throttle:1}),
    op('resize',{invalidated:true}),sample(),end(64),sample()
  ]],
  ['solo-lifecycle-keeps-only-deliberate-latch',[
    ...swipe(70,point(100,155)),sample({throttle:1}),
    begin(71,'left'),sample({throttle:1,steer:-1}),op('blur'),sample(),end(71),
    op('resume'),sample({throttle:1}),op('background'),sample(),
    op('resume'),sample({throttle:1}),op('pause',{park:false}),sample(),
    op('resume'),sample({throttle:1}),op('leave'),sample(),op('ride'),sample()
  ]],
  ['retry-preserves-real-gas-only',[
    begin(80,'gas',O,true),move(80,point(100,70)),begin(81,'left'),begin(82,'nitro'),sample({steer:-1,throttle:1,nitro:true}),
    op('pause',{park:true}),sample(),op('retry',{success:true}),sample({throttle:.5}),
    end(80),sample(),
    begin(83,'gas',O,true),op('pause',{park:true}),end(83,O,'cancelled'),op('retry',{success:true}),sample(),
    begin(84,'gas',O,true),op('pause',{park:true}),op('resume'),sample(),end(84),sample(),
    begin(85,'gas',O,true),op('pause',{park:true}),op('newPrimary'),op('retry',{success:true}),sample(),
    begin(86,'gas',O,true),op('pause',{park:true}),op('retry',{success:false}),sample(),op('retry',{success:true}),sample()
  ]],
  ['active-hot-retry-and-recover',[
    ...swipe(90,point(100,155)),
    begin(91,'gas'),move(91,point(100,70)),begin(92,'left'),begin(93,'brake'),begin(94,'nitro'),begin(95,'handbrake'),
    op('restart'),sample({steer:-1,throttle:.5}),end(94),end(93),end(95),
    op('recover'),sample({steer:-1}),end(91),end(92),sample()
  ]]
]
for(const handling of ['sport','pro','noobies'])for(const [label,ops] of sequences)run(label,handling,ops)

const layouts=[]
for(const size of [{width:896,height:414,safe:{left:44,top:8,right:852,bottom:390}},{width:844,height:390,safe:{left:36,top:0,right:808,bottom:374}}]){
  for(const name of names){
    const button={width:72,height:name==='gas'?90:66},[x,y]=anchors[name]
    const center=fitHudCenter(x*size.width,y*size.height,button,size.safe)
    layouts.push({...size,control:name,buttonWidth:button.width,buttonHeight:button.height,center:{x:center[0],y:center[1]}})
  }
}
const result={schemaVersion:1,sourceRevision:revision,scenarios,layouts}
const bytes=JSON.stringify(result)
if(output)writeFileSync(output,bytes)
console.log(JSON.stringify({scenarios:scenarios.length,events:scenarios.reduce((n,s)=>n+s.steps.length,0),
  samples:scenarios.reduce((n,s)=>n+s.steps.filter(x=>x.command).length,0),layouts:layouts.length,oracleSHA256:sha(bytes)}))
