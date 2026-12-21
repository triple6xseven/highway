import test from 'node:test'
import assert from 'node:assert/strict'
import {angle,clamp,elevation,reefBoundary,street,wrap} from '../src/city/atlas.js'
import {City} from '../src/city/drive.js'

// Test the approach and turn back onto asphalt as well as the attractive
// interior. These are independent steering targets, not renderer samples.
const passages=[
  {id:'basilica-cloister-cut',arrival:'keep',points:[
    [350,600],[336,600],[328,610],[328,633],[327,656],[325,676],
    [312,687],[316,704],[326,718],[337,720],[354,720]
  ]},
  {id:'orrery-service-cut',arrival:'giant',points:[
    [930,480],[914,480],[906,489],[906,517],[906,545],[906,574],
    [905,591],[913,600],[943,600]
  ]}
]
const step=1/120
const seeds=[173,47427,808]

// Smooth the input guide rather than commanding instantaneous turns at the
// curb. The guide never writes position, yaw, throttle rules or surface grip.
function guide(points){
  const blend=(a,b,c,d,t)=>.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)
  const samples=[]
  for(let i=0;i<points.length-1;i++){
    const b=points[i],c=points[i+1],a=points[i-1]??b,d=points[i+2]??c
    for(let j=0;j<20;j++)samples.push(b.map((v,k)=>blend(a[k],v,c[k],d[k],j/20)))
  }
  return [...samples,points.at(-1)]
}

function drive({id,arrival},samples,seed){
  const game=new City(seed,0,'sport'),p=game.player
  const [x,z]=samples[0],end=samples.at(-1)
  const azimuth=Math.atan2(samples[1][0]-x,z-samples[1][1])
  const label=`${id}, ${z} to ${end[1]}, seed ${seed}`
  const where=()=>`${label} at (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`
  assert.ok(street(x,z)<1&&street(...end)<1,label+' starts and ends on public streets')
  assert.equal(game.travel(arrival,0,{x,z,azimuth,altitude:elevation(x,z)}),true,label)
  let cursor=0,offRoad=0,maxError=0,reached=false
  for(let tick=0;tick<4500;tick++){
    let best=Infinity,nearest=cursor
    for(let i=Math.max(0,cursor-3);i<Math.min(samples.length,cursor+12);i++){
      const [u,v]=samples[i],distance=Math.hypot(wrap(u-p.x),wrap(v-p.z))
      if(distance<best){best=distance;nearest=i}
    }
    cursor=Math.max(cursor,nearest)
    maxError=Math.max(best,maxError)
    let ahead=cursor
    while(ahead<samples.length-1&&Math.hypot(samples[ahead][0]-p.x,samples[ahead][1]-p.z)<3.2+p.v*.14)
      ahead++
    const aim=samples[ahead],target=Math.atan2(wrap(aim[0]-p.x),wrap(p.z-aim[1]))
    const turn=angle(target-p.azimuth),limit=Math.abs(turn)>.5?6.6:10
    const beforeX=p.x,beforeZ=p.z
    game.step(step,{throttle:clamp((limit-p.v)*.40,0,1),brake:clamp((p.v-limit-1.6)*.25,0,.42),
      steer:clamp(turn*1.35,-1,1)})
    if(game.hits||game.streets.total||game.trafficFlow.destroyed)
      assert.deepEqual([game.hits,game.streets.total,game.trafficFlow.destroyed],[0,0,0],where())
    assert.ok(!p.airborne&&!p.ridge&&reefBoundary(p.x,p.z)>10,where())
    if(street(p.x,p.z)>13)offRoad+=Math.hypot(wrap(p.x-beforeX),wrap(p.z-beforeZ))
    if(cursor>=samples.length-2&&Math.hypot(end[0]-p.x,end[1]-p.z)<2.5){reached=true;break}
  }
  assert.ok(reached&&offRoad>82&&maxError<2.8,
    `${where()} reached=${reached}, ${offRoad.toFixed(1)} m off road, ${maxError.toFixed(2)} m error`)
  assert.ok(street(p.x,p.z)<2&&p.v>7,label+' returns to asphalt under its own power')
  assert.equal(game.warps,1,label+' no travel or recovery during the drive')
}

for(const passage of passages){
  const south=guide(passage.points),north=[...south].reverse()
  for(const [direction,samples] of [['south',south],['north',north]]){
    test(`${passage.id} is an unbroken City drive off pavement and back (${direction})`,()=>{
      for(const seed of seeds)drive(passage,samples,seed)
    })
  }
}
