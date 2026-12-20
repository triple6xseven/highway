import test from 'node:test'
import assert from 'node:assert/strict'
import {createInput} from '../src/input.js'

function controls(t){
  const nodes=Object.fromEntries(['hud','thumbGuide','stick','left','right','gas','brake','handbrake','nitro'].map(id=>{
    const classes=new Set()
    return [id,Object.assign(new EventTarget(),{id,closest:()=>null,setPointerCapture(){},
      classList:{toggle:(c,on)=>on?classes.add(c):classes.delete(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)},
      style:{setProperty(){}}})]
  }))
  const win=Object.assign(new EventTarget(),{innerWidth:390,innerHeight:844})
  const orientation=new EventTarget()
  for(const [name,value] of Object.entries({window:win,screen:{orientation},document:{getElementById:id=>nodes[id]}})){
    const old=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name])
  }
  const input=createInput(()=>true,()=>{},()=>{},()=>({x:0,v:0}),()=>'touch',()=>false,()=>false,()=>'downhill')
  return {
    keyboard:(code,type='keydown')=>win.dispatchEvent(Object.assign(new Event(type),{code})),
    pedal:(name,type='down',id=7)=>nodes[name]['onpointer'+type]({button:0,pointerId:id,pointerType:'touch',clientY:100,preventDefault(){}}),
    resize:(w,h)=>{win.innerWidth=w;win.innerHeight=h;win.dispatchEvent(new Event('resize'))},
    native:()=>win.dispatchEvent(new Event('orientationchange')),screen:()=>orientation.dispatchEvent(new Event('change')),
    blur:()=>win.dispatchEvent(new Event('blur')),lit:id=>nodes[id].classList.contains('active'),
    read:()=>({...input.sample(1/60)})
  }
}
const neutral={steer:0,brake:0,throttle:0,nitro:false,handbrake:0}

for(const variant of ['native','screen','resize'])test(variant+' rotation retires the captured downhill brake but preserves physical throttle',t=>{
  const c=controls(t)
  c.keyboard('KeyW');c.pedal('brake')
  assert.deepEqual(c.read(),{...neutral,brake:1,throttle:1})
  if(variant==='resize')c.resize(844,390)
  else c[variant]()
  assert.deepEqual(c.read(),{...neutral,throttle:1})
  assert.equal(c.lit('brake'),false)
  assert.equal(c.lit('gas'),true)
  c.pedal('brake','up')
  assert.deepEqual(c.read(),{...neutral,throttle:1},'late pointerup cannot replay the brake after rotation')
  c.keyboard('KeyW','keyup')
  assert.deepEqual(c.read(),neutral)
  c.pedal('brake','down',8)
  assert.equal(c.read().brake,1,'fresh presses still work')
})

test('in-aspect resize preserves held pedals; true focus loss still clears both sources',t=>{
  const c=controls(t)
  c.keyboard('ArrowRight');c.pedal('gas')
  c.resize(390,775)
  assert.deepEqual(c.read(),{...neutral,steer:1,throttle:1})
  c.blur()
  assert.deepEqual(c.read(),neutral)
})
