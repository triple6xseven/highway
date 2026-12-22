import test from 'node:test'
import assert from 'node:assert/strict'
import {getSetup,tuneParts} from '../src/physics/profiles.js'
import {initVehicle} from '../src/physics/vehicle.js'
import {tire} from '../src/physics/tires.js'
import {loadAxles} from '../src/physics/suspension.js'
import {stepSeconds as dt} from '../src/physics/version.js'

test('straight contact skips empty lateral work, retains signed telemetry and physically releases previous scrub',()=>{
  const setup=getSetup(3,tuneParts(null,{compound:'drag'})),road={grip:.795,preset:'pro'}
  for(const modern of [false,true])for(const front of [false,true])for(const lateral of [-0,0]){
    const p=initVehicle({v:33},modern),d=p.dynamics
    loadAxles(p,d,setup,road,dt)
    const prefix=front?'front':'rear'
    if(modern){d[prefix+'Flex']=.17;d[prefix+'Slide']=.6}
    // Tread is neutral, but power and recovery must still be integrated.
    d.axleTorque=550
    const saved={},calls={}
    try{
      for(const k of ['atan2','atan','sin','exp']){
        const original=Math[k];saved[k]=original;calls[k]=0
        Math[k]=(...args)=>{calls[k]++;return original(...args)}
      }
      tire(d,p,setup,road,front,33,lateral,dt)
    }finally{Object.assign(Math,saved)}
    assert.deepEqual(calls,{atan2:0,atan:0,sin:0,exp:0})
    assert(Object.is(d[prefix+'Slip'],lateral),'keep signed axle slip')
    assert(Object.is(d[prefix+'Fy'],modern?-0:-lateral),'do not flip signed force in historical state')
    assert.ok(d[prefix+'Fx']>0&&d[prefix+'Wheel']>33)
    if(modern){
      assert(Object.is(d[prefix+'Flex'],0))
      assert.equal(d[prefix+'Slide'],.6+(0-.6)*(1-Math.exp(-4.7*dt)))
    }
  }
})

test('tiny non-zero lateral velocities keep the unmodified relaxation and cornering law, without a dead zone',()=>{
  const setup=getSetup(1),road={grip:1,preset:'sport'}
  for(const front of [false,true])for(const lateral of [-1e-14,1e-14]){
    const p=initVehicle({v:42}),d=p.dynamics
    loadAxles(p,d,setup,road,dt)
    const prefix=front?'front':'rear'
    const alpha=Math.atan2(lateral,Math.sqrt(42*42+12))
    const length=(front?.46:.68)*(.67+.33*setup.mass/1460)
    tire(d,p,setup,road,front,42,lateral,dt)
    assert.equal(d[prefix+'Slip'],alpha)
    assert.equal(d[prefix+'Flex'],(1-Math.exp(-dt*42/length))*alpha)
    assert.ok(d[prefix+'Fy']*lateral<0)
  }
})

test('scrub onset, speed gate and history decay keep the same response on either side of the boundaries',()=>{
  const setup=getSetup(0),road={grip:.795,preset:'pro'},step=1/91
  const clamp=x=>Math.max(0,Math.min(x,1))
  for(const u of [1.999999,2,2.00001,41])for(const a of [-.088,-.086999,.086999,.087001,.14])for(const history of [0,.38]){
    const p=initVehicle({v:u}),d=p.dynamics
    loadAxles(p,d,setup,road,step);d.rearSlide=history
    const scale=Math.sqrt(u*u+12),v=Math.tan(a)*scale,alpha=Math.atan2(v,scale)
    const target=clamp((Math.abs(alpha)-.087)*4.3)*clamp((Math.abs(u)-2)/8)
    const expected=history+(target-history)*(1-Math.exp(-(target>history?12:4.7)*step))
    tire(d,p,setup,road,false,u,v,step)
    assert.equal(d.rearSlide,expected)
  }
})
