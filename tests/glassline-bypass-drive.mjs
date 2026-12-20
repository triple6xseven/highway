import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'

// Input-only route pilot for the exact four City intersections. This is
// the shipping City.travel/City.step, not teleport or wall-only clearance.
// Run on either checkout with --root=/checkout; --baseline=report.json
// compares geometry/handling stability separately from wayfinding visuals.
// --north runs both Roof Runner approaches through the northern circuit.
// --rear enters from the north, takes the last east turn and rejoins past the roofs.
const arg=k=>process.argv.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3)
const root=resolve(arg('root')??fileURLToPath(new URL('../',import.meta.url)))
const city=name=>import(pathToFileURL(resolve(root,'src/city/'+name+'.js')).href)
const [{City},{elevation,street}]=await Promise.all(['drive','atlas'].map(city))
const rear=process.argv.includes('--rear'),north=rear||process.argv.includes('--north')
const stock=north?{blockedZ:-120,bypassZ:-360,westX:480,eastX:720}:
  {blockedZ:0,bypassZ:120,westX:360,eastX:720}
let signed
try{
  const path=resolve(root,'src/city/glassline-roads.js')
  await readFile(path)
  const routes=await import(pathToFileURL(path).href)
  signed=north?routes.glasslineNorthBypass:routes.glasslineBypass
}catch(e){if(e.code!=='ENOENT')throw e}
if(signed){
  for(const k of Object.keys(stock))if(!north||k!=='blockedZ')assert.equal(signed[k],stock[k],k+' differs from user-facing bypass')
  const {westX,eastX,blockedZ,bypassZ}=stock
  assert.deepEqual(signed.points,[[westX,blockedZ],[westX,bypassZ],[eastX,bypassZ],[eastX,blockedZ]],
    'The atlas points must match the four physically traversed junctions')
}
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(x,hi))
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
const round=x=>{const n=Number(x.toFixed(2));return n===0?0:n}
const dt=1/120
const lane=3.15,radius=8.7,turnSpeed=6.9

function makeRoute(eastbound,road){
  const sign=eastbound?1:-1
  const turnSide=Math.sign(stock.bypassZ-road)
  const pointsThrough=[stock.westX-30,stock.westX,stock.eastX,stock.eastX+30]
  const side=eastbound?pointsThrough:pointsThrough.reverse()
  // Only the northbound approach has a ramp. Southbound cars turn left
  // onto the north bypass, then use the east avenue and return west.
  const points=rear?[[600-lane,stock.bypassZ-108],[600-lane,stock.bypassZ+lane],
    [stock.eastX-lane,stock.bypassZ+lane],[stock.eastX-lane,120-lane],[600,120-lane]]:
    [[side[0],road+sign*lane],[side[1]-turnSide*lane,road+sign*lane],
    [side[1]-turnSide*lane,stock.bypassZ+sign*lane],[side[2]+turnSide*lane,stock.bypassZ+sign*lane],
    [side[2]+turnSide*lane,road+sign*lane],[side[3],road+sign*lane]]
  const path=[],turns=[]
  function append(x,z){
    const p=path.at(-1),s=p?p.s+Math.hypot(x-p.x,z-p.z):0
    if(!p||s-p.s>1e-8)path.push({x,z,s})
  }
  function line(a,b){
    const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.45)
    for(let i=1;i<=n;i++)append(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n)
  }
  append(...points[0])
  let start=points[0]
  for(let i=1;i<points.length-1;i++){
    const [x,z]=points[i],a=points[i-1],b=points[i+1]
    const lenA=Math.hypot(x-a[0],z-a[1]),lenB=Math.hypot(x-b[0],z-b[1])
    const inX=(x-a[0])/lenA,inZ=(z-a[1])/lenA,outX=(b[0]-x)/lenB,outZ=(b[1]-z)/lenB
    const entry=[x-radius*inX,z-radius*inZ],exit=[x+radius*outX,z+radius*outZ]
    line(start,entry)
    const begin=path.at(-1).s
    for(let j=1;j<=32;j++){
      const t=j*Math.PI/(2*32)
      append(entry[0]+radius*(inX*Math.sin(t)+outX*(1-Math.cos(t))),
        entry[1]+radius*(inZ*Math.sin(t)+outZ*(1-Math.cos(t))))
    }
    turns.push({begin,end:path.at(-1).s,x,z})
    start=exit
  }
  line(start,points.at(-1))
  const [x,z]=points[0],heading=Math.atan2(points[1][0]-x,z-points[1][1])
  return {path,turns,start:points[0],finish:points.at(-1),heading,sign}
}
function onboard(city,route,cursor){
  const p=city.player,d=p.dynamics,path=route.path
  let best=Infinity,at=cursor
  for(let i=Math.max(0,cursor-8);i<=Math.min(path.length-1,cursor+50);i++){
    const rx=path[i].x-p.x,rz=path[i].z-p.z,delta=rx*rx+rz*rz
    if(delta<best){at=i;best=delta}
  }
  const along=path[at].s
  const speed=Math.hypot(p.mx,p.mz)
  let look=at
  while(look<path.length-1&&path[look].s<along+3.1+speed*.19)look++
  const px=path[look].x-p.x,pz=path[look].z-p.z
  const error=angle(Math.atan2(px,-pz)-p.azimuth)
  const tyre=Math.atan2(2*city.setup.wheelbase*Math.sin(error),Math.max(1.7,Math.hypot(px,pz)))
  const scale=.86*(1-.91*speed*speed/(135+speed*speed))
  const steer=clamp((tyre+.54*p.slip+.020*d.yawRate)/(city.setup.lock*scale),-1,1)
  let target=24
  for(const arc of route.turns){
    if(along>arc.end+2.7)continue
    target=Math.min(target,Math.sqrt(turnSpeed**2+2*3.25*Math.max(0,arc.begin-along-3.5)))
    break
  }
  return {cursor:Math.max(at,cursor),at,along,offset:Math.sqrt(best),
    command:{steer,throttle:clamp(.17+.42*(target-speed)),brake:clamp((speed-target-.25)*.41)}}
}
function drive(eastbound,seed,variant,road){
  const route=makeRoute(eastbound,road)
  const run=new City(seed,variant,'sport')
  const [x,z]=route.start,[endX,endZ]=route.finish
  assert(run.travel('glass',0,{x,z,azimuth:route.heading,altitude:elevation(x,z)}))
  const p=run.player,checkpoints=route.turns.map(()=>null)
  let cursor=0,cross=0,tracking=0,straightMax=0,peak=0,air=0,leftRoad=0,ticks=0,complete=false
  for(;ticks<(north?120:80)/dt;ticks++){
    const sample=onboard(run,route,cursor)
    cursor=sample.cursor
    tracking=Math.max(tracking,sample.offset)
    const fromCurb=street(p.x,p.z)
    cross=Math.max(cross,fromCurb)
    if(fromCurb>9.2)leftRoad++
    const onTurn=route.turns.some(c=>sample.along>=c.begin-2.7&&sample.along<c.end+2.7)
    if(!onTurn)straightMax=Math.max(straightMax,sample.offset)
    for(let j=0;j<route.turns.length;j++)if(!checkpoints[j]&&sample.along>=route.turns[j].end)
      checkpoints[j]={x:round(p.x),z:round(p.z),speed:round(p.v),offset:round(sample.offset)}
    if(p.airborne)air++
    peak=Math.max(peak,p.v)
    if(route.sign*(p.x-endX)>=-1&&Math.abs(p.z-endZ)<2&&sample.along>route.path.at(-1).s-2){
      complete=true
      break
    }
    if(run.hits||run.streets.total||cross>12||sample.offset>6)break
    run.step(dt,sample.command)
  }
  return {dir:rear?'southbound-rear':eastbound?'eastbound':'westbound',seed,variant,car:run.setup.name,start:route.start,finish:[round(p.x),round(p.z)],
    complete,turns:checkpoints,peakKmh:round(3.6*peak),metres:round(p.s),seconds:round(ticks*dt),
    maxDeviation:round(tracking),maxStraightDeviation:round(straightMax),maxDistanceToStreet:round(cross),
    timeBeyondLaneSeconds:round(leftRoad*dt),airSeconds:round(air*dt),hits:run.hits,props:run.streets.total}
}
function direct({id,x,z,azimuth,spot,limit,air}){
  const g=new City(47427,0,'sport')
  g.travel(spot,0,{x,z,azimuth,altitude:elevation(x,z)})
  const p=g.player
  let airborne=0,prior
  for(let i=0;i<30/dt&&p.s<limit&&!g.hits;i++){
    prior=p.v
    g.step(dt,{throttle:1})
    if(p.airborne)airborne++
  }
  const result={id,hit:g.hits,x:round(p.x),z:round(p.z),metres:round(p.s),
    contactKmh:g.hits?round(3.6*prior):null,airSeconds:round(airborne*dt)}
  if(air)assert(g.hits===0&&p.s>=limit&&airborne*dt>.5,id+' no longer reproduces intentional ramp')
  return result
}
const runs=[]
for(const road of rear?[stock.bypassZ]:north?[-120,-240]:[0])for(const [seed,variant] of [[47427,0],[23,1],[887,6]])
  for(const east of rear?[false]:[true,false])runs.push(drive(east,seed,variant,road))
const controls=[
  direct({id:'through-from-west',spot:'glass',x:330,z:0,azimuth:Math.PI/2,limit:300}),
  direct({id:'through-from-east',spot:'roofs',x:750,z:0,azimuth:-Math.PI/2,limit:300}),
  direct({id:'skyglass-ramp',spot:'glass',x:480,z:225,azimuth:0,limit:238,air:true}),
  direct({id:'roof-runner-ramp',spot:'roofs',x:600,z:225,azimuth:0,limit:238,air:true})
]
if(rear)for(const lane of [-7,-3.3,0,3.3,7]){
  const wall=direct({id:'roof-rear-wall-'+lane,spot:'roofs',x:600+lane,z:-468,azimuth:Math.PI,limit:300})
  assert(wall.hit&&wall.z<-245&&wall.z>-255,'Reverse Roof Runner is a solid facade, not an ordinary road')
  controls.push(wall)
}
console.log(JSON.stringify({routeMetadata:!!signed,runs,controls},null,2))
for(const row of runs){
  const label=row.dir+' seed '+row.seed
  assert(row.complete,label+' did not finish')
  assert.equal(row.turns.filter(Boolean).length,rear?3:4,label+' missed a junction')
  assert.equal(row.hits+row.props,0,label+' hit scenery')
  assert(row.maxDeviation<3.1&&row.maxStraightDeviation<2.8&&row.maxDistanceToStreet<8.8,label+' left its track')
  assert(row.airSeconds===0,label+' should remain at grade rather than borrow a stunt ramp')
}
if(arg('baseline')){
  const old=JSON.parse(await readFile(arg('baseline'),'utf8'))
  assert.deepEqual({runs,controls},{runs:old.runs,controls:old.controls},'Signed bypass should not alter route, contacts, or stunt behavior')
  console.error('MATCH: before/after route and challenge simulations are identical')
}
