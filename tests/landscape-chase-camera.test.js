import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {MountainChaseLead,mountainChaseAllowed,mountainDepth,mountainZoom,mountainYaw} from '../src/mountain-camera.js'
import {downhill,uphill,mountainRibbon,passIndex,selectPass} from '../src/touge-track.js'
import {commitCityProjection,passChase} from '../src/city/pass-camera.js'
import {climbs,crest} from '../src/city/climbs.js'
import {sampleRoad} from '../src/city/ridge-road.js'

function run(rate,course,station,speed,slip,seconds,lead=new MountainChaseLead(),advance=false){
  for(let i=1;i<=rate*seconds;i++){
    const s=station+(advance?i/rate*speed:0)
    const now=course.heading(s),near=course.heading(s+14)-now
    lead.update(course.heading,s,now,near,speed,slip,1/rate,false)
    assert.ok(Math.abs(lead.yaw)<=.151&&Math.abs(lead.shoulder)<=.324)
    assert.ok(lead.opening>=0&&lead.opening<=1)
  }
  return lead
}

test('landscape Chase is solo and exterior only, never on a protected camera',()=>{
  const normal=[downhill,'chase',844/390,1,null,null,false,null,{}]
  assert.equal(mountainChaseAllowed(...normal),true)
  for(const [index,value] of [[0,null],[1,'close'],[1,'bonnet'],[1,'driver'],[1,'cockpit'],[2,.82],[3,0],
    [4,{}],[5,{yaw:0,pitch:0}],[6,true],[7,{}],[8,{match:{}}],[8,{openLAN:{}}],[8,{cinematic:true}],[8,{localRiders:[{}]}]]){
    const args=normal.slice()
    args[index]=value
    assert.equal(mountainChaseAllowed(...args),false)
  }
})

test('from 30 to 120 Hz a real curve has bounded, mirroring lead and smooth decay',()=>{
  const prior=passIndex
  selectPass(2)
  try{
    const values=[30,60,120].map(rate=>run(rate,downhill,474,34,.28,.8,new MountainChaseLead(),true))
    for(const lead of values){
      assert.ok(Math.abs(lead.yaw)>.035)
      assert.equal(Math.sign(lead.yaw),-Math.sign(lead.shoulder),'eye drifts toward the outside while looking through the turn')
    }
    for(const key of ['yaw','shoulder','opening'])assert.ok(Math.abs(values[0][key]-values[2][key])<.01,key)
    const uphillLead=run(60,uphill,2400-500,34,.28,1)
    assert.ok(Math.abs(uphillLead.yaw)>.03,'reverse drive also reads the next bend')
    const slide=run(60,downhill,500,34,Math.PI,1)
    const straight=run(60,downhill,500,34,0,1)
    assert.ok(Math.abs(slide.yaw)<Math.abs(straight.yaw)*.4,'a spin must not swing the preview around')
    const a=straight.yaw
    run(60,downhill,500,0,0,.5,straight)
    assert.ok(Math.abs(straight.yaw)<.02*Math.abs(a),'no idle target movement after settling')
    straight.update(downhill.heading,500,downhill.heading(500),0,49,.15,.1,true)
    assert.deepEqual([straight.yaw,straight.shoulder,straight.opening],[0,0,0])
  }finally{selectPass(prior)}
})

test('at parking speeds the preview decays without a far road query',()=>{
  const lead=new MountainChaseLead()
  lead.yaw=.12;lead.shoulder=-.23;lead.opening=.1
  const unused=()=>{throw new Error('near-stationary camera requested a far heading')}
  for(let i=0;i<30;i++)lead.update(unused,450,0,0,i%2?10:4,0,1/60,false)
  assert.ok(Math.abs(lead.yaw)<.003&&Math.abs(lead.shoulder)<.017&&lead.opening<.014)
})

// Project the real ribbon, with its native bends and grade, in the same
// landscape chase framing at two matching curve-entry stations.
function layout(course,s,width,height,enhanced){
  const v=34,slip=.38,grade=Math.atan(course.grade(s)),heading=course.heading
  const bend=heading(s+14)-heading(s),yaw=mountainYaw(0,slip,bend)
  const lead=enhanced?run(60,course,s,v,slip,1):new MountainChaseLead()
  const camera=new PerspectiveCamera(54,width/height,.1,520)
  const depth=mountainDepth(false,false,false,false,1,0,0)+.32*lead.opening
  camera.position.set(-(depth-.32*lead.opening)*Math.sin(yaw)*.76+lead.shoulder,2.74+.10*lead.opening-depth*Math.tan(grade)*.89,depth)
  camera.rotation.set(grade*.81,-yaw-lead.yaw,0,'YXZ')
  camera.fov=2*Math.atan(.493*mountainZoom(slip,(v-25)/49,0,0,0,1))*180/Math.PI
  camera.setViewOffset(width,height,0,(.101+.012*lead.opening)*height,width,height)
  camera.updateMatrixWorld()
  const ribbon=mountainRibbon([],0,0)
  ribbon.update(s,course)
  const shot=p=>{const q=p.project(camera);return {x:(1+q.x)/2,y:(1-q.y)/2}}
  return {car:shot(new Vector3(0,.68,0)),next:shot(ribbon.at(v,0,new Vector3()))}
}

test('landscape phone Chase keeps the car lower and brings the upcoming road toward centre',()=>{
  const prior=passIndex
  selectPass(2)
  try{
    for(const [width,height] of [[667,375],[844,390]])for(const pose of [330,500]){
      const a=layout(downhill,pose,width,height,false),b=layout(downhill,pose,width,height,true)
      assert.ok(.60<b.car.y&&b.car.y<.76,`body stays low: ${b.car.y}`)
      assert.ok(b.next.y<b.car.y-.12,'one second of scoped road is visible above the car')
      assert.ok(.1<b.next.x&&b.next.x<.9,'curve entry stays inside the middle 80% of width')
      assert.ok(Math.abs(b.next.x-.5)+.013<Math.abs(a.next.x-.5),'look-ahead centres the curve without chasing the car yaw')
    }
  }finally{selectPass(prior)}
})

test('connected passes share the lead only in their optional solo landscape Chase',()=>{
  const gate=climbs[2],station=crest-500,road=sampleRoad(gate,station,{})
  function record({dir=-1,view=null,comfort=1,rear=false,enabled=true,look=null,split=false}={}){
    const camera=new PerspectiveCamera(54,844/390,.23,915),steer=passChase()
    const p={ridge:gate.index+1,climb:station,x:road.x,z:road.z,v:34,slip:.38,nitro:0,airY:0,strut:0,roll:0,
      azimuth:Math.atan2(dir*road.fx,-dir*road.fz)}
    const g={player:p,ground:{side:0},lookBack:rear,...(split?{splitTags:{}}:{})}
    for(let i=0;i<60;i++){
      camera.position.set(1,3,7);camera.rotation.set(0,0,0);camera.fov=54
      const offset=steer(g,camera,844,390,look,false,false,1/60,comfort,0,i===0,enabled,0,view)
      commitCityProjection(camera,844,390,offset)
    }
    return {pos:camera.position.toArray(),rot:camera.rotation.toArray(),fov:camera.fov,view:camera.view}
  }
  for(const dir of [-1,1]){
    const a=record({dir}),b=record({dir,view:'chase'})
    const delta=b.rot[1]-a.rot[1],yaw=Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))
    assert.ok(yaw>.03&&yaw<=.152)
    assert.equal(a.rot[2],b.rot[2],'the connected camera adds no roll')
    assert.equal(a.fov,b.fov,'no animated FOV pulse')
  }
  for(const opt of [{comfort:0},{rear:true},{enabled:false},{look:{yaw:.22,pitch:.10}},{split:true}]){
    assert.deepEqual(record({...opt,view:'chase'}),record(opt),'the guarded connected path retains exact framing')
  }
  assert.deepEqual(record({view:'driver'}),record(),'a presentation request outside Chase adds nothing')
})
