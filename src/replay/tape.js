import {recoveryLifetime} from '../recovery-pulse.js'
import {GatePulses} from './gate-pulses.js'
import {StreetReplay} from '../city/street.js'
import {activities,wrap,angle,gates} from '../city/atlas.js'
import {versions} from '../physics/version.js'
import {replayRouteCode,poseFromReplay,prototypeFromReplay} from '../mountain-contract.js'
import {sampleWeather} from '../conditions.js'
import {kitValue} from '../body-kit-code.js'
import {isPrint} from '../vinyl-book.js'
import {FilmPrints} from './print.js'

// Disposable visual samples. This is deliberately separate from a validated
// competitive ghost. No method on a playback frame can send, score or save.
export const replayVersion=9
const sampleTicks=6,rate=120/sampleTicks,seconds=30
const slots=seconds*rate+1,filmBudget=2*1024*1024-1
const head=26,carFields=[
  's','x','z','altitude','azimuth','yaw','heading','slip','v','vx','mx','mz',
  'steer','brake','handbrake','boost','nitro','rpm','gear','roll','tumbleRoll','tumblePitch','pitch','bank',
  'airY','airV','airPitch','grade','strut','landings','impact','impactSpeed',
  'invulnerable','tank','airborne','hits','passes','closePasses',
  'crestLoad','shift','flight','slipRate','recovery','landAt','flightLength','afterglow'
]
const dataFields=['wheelAngle','frontWheel','rearWheel','yawRate','rpm','ax','ay']
const width=carFields.length+dataFields.length+2
const length=8,traffic=72,ramps=9
const skyFields=['rain','snow','wet','dusk','fog','thunder','flash','direction','weight','boltAge','delay','bolt']
// The player's history is always present. Allocate each remote/bot lane on
// its first real sample, and traffic in independent banks of eight cars.
// Never grow and copy a previous ring on the driving thread.
const cityStart=head+width,bankCars=8,bankWidth=length*bankCars,rampWidth=ramps*5
// City traffic is analytic; City and Downhill do not populate the ordinary
// 72-car window. Keep the 30 s timeline, but buy its traffic ring only if
// an actual car is sampled (including a first rear-only look-back).
const cityWeather=cityStart+1,cityReturn=cityWeather+skyFields.length
const cityFields=cityReturn+1-cityStart
const codes=['','Air time','Close pass','Drift chain','Transition','Contact','Tandem','Finish','Recovery','New district','Speed trap','Nitro','Afterglow','Street break']
const weights=[0,5,4,6,6,2,7,5,5,2,4,3,7,4]
const ints=new Set(['gear','landings','hits','passes','closePasses'])
const angles=new Set(['azimuth','yaw','heading','slip','bank','tumbleRoll','tumblePitch'])
// Classify the wire fields once. Replay decodes this schema for up to four
// cars each frame; naming a field should not require repeated Set lookups.
const fieldKind={linear:0,integer:2,angle:3,world:4,driveFlags:5,nitro:6}
const blendKinds=Uint8Array.from(carFields,name=>
  name==='airborne'?fieldKind.driveFlags:name==='nitro'?fieldKind.nitro:ints.has(name)?fieldKind.integer:angles.has(name)?fieldKind.angle:
  name==='x'||name==='z'?fieldKind.world:fieldKind.linear)
const mix=(a,b,t)=>a+(b-a)*t
const unit=(v)=>Number.isFinite(v)?v:0
const pool=(n,fn)=>Array.from({length:n},fn)
const stops=new Map(activities.map((spot,i)=>[spot.id,i]))
const inputFields=['steer','throttle','brake','handbrake','nitro']
// Only bounded visual primitives cross into film. Do not retain the live
// profile, editor canvas, print payload, or physics setup.
const identityFields=['nick','variant','paint','coat','rim','rimColor','stripe','hero','plate','kit','ink']
const wireInk=id=>isPrint(id)?id:undefined
const sampleValue=(friend,key)=>key==='kit'?(friend.kit==null?undefined:kitValue(friend.kit)):key==='ink'?wireInk(friend.ink):friend[key]
function sameFinish(copy,friend,print){
  if((copy.replayInk??null)!==print)return false
  const next=friend.nitroLook
  if(copy.nitroLook?.effect!==next?.effect||copy.nitroLook?.color!==next?.color)return false
  for(const key of identityFields)if(copy[key]!==sampleValue(friend,key))return false
  return true
}
function copyFinish(friend,print){
  const copy={}
  for(const key of identityFields){
    const value=sampleValue(friend,key)
    if(key!=='rimColor'||value!==undefined)copy[key]=value
  }
  // Explicit null means no accepted image at this sample. The renderer
  // must not use a later garage design or a newly arrived packet instead.
  if(copy.ink)copy.replayInk=print
  if(friend.nitroLook)copy.nitroLook=Object.freeze({color:friend.nitroLook.color,effect:friend.nitroLook.effect})
  return Object.freeze(copy)
}
const peers=()=>({remote:{},friend:null,gap:0,lastReceived:0,previous:true})
const mod=(n)=>((n%slots)+slots)%slots
const direction=(a,b,t)=>angle(a+angle(b-a)*t)
function paintCar(dst,i,p,ref){
  dst[i++]=ref
  for(const key of carFields){
    // Three discrete flags use the same held sample. Packing them leaves
    // full precision for two continuous angles in the existing seat ring.
    const val=key==='airborne'?(p.airborne?1:0)|(p.reverse?2:0)|(p.alive!==false?4:0)|((Math.round(Math.max(0,Math.min(recoveryLifetime,p.recoveryFx||0))*1000))<<3):key==='strut'?p.dynamics?.deflection??p.strut:p[key]
    dst[i++]=typeof val==='boolean'?+val:unit(val)
  }
  // Style (2 bits), route (4) and centimetres (18) fit the exact integer
  // range of one float. Keep the four-driver tape below two MiB.
  const style=p.adrenaline?2:p.dynamics?1:0
  const route=replayRouteCode(p.ridge,p.prototype),extended=route>=15
  const word=style+4*(extended?route-15:route)+(p.ridge?64*Math.round(p.climb*100):0)
  // Negative words give new City roads their own 16 exact slots. Existing
  // positive samples, hangar codes, centimetres and ring size are unchanged.
  dst[i++]=extended?-1-word:word
  for(const key of dataFields)dst[i++]=unit(p.dynamics?.[key])
}
function readCar(data,a,b,t,car,city,sameDriver=false){
  const meta=a+carFields.length+1,raw=data[meta],nextRaw=data[b+carFields.length+1]
  const word=raw<0?-1-raw:raw,next=nextRaw<0?-1-nextRaw:nextRaw
  if(!sameDriver&&data[a]!==data[b]||city&&((raw<0)!==(nextRaw<0)||((word^next)&60))||Math.abs(data[a+1]-data[b+1])>32)t=0
  const route=((word>>2)&15)+(raw<0?15:0)
  car.prototype=prototypeFromReplay(route)
  car.ridge=poseFromReplay(route)
  car.climb=car.ridge?mix(word>>6,next>>6,t)*.01:0
  a++;b++
  for(let i=0;i<carFields.length;i++){
    const name=carFields[i],u=data[a++],v=data[b++]
    switch(blendKinds[i]){
      case fieldKind.driveFlags:{
        car.airborne=!!(u&1);car.reverse=!!(u&2);car.alive=!!(u&4)
        const left=u>>>3,right=v>>>3
        // Never leak a future recovery backwards into the preceding shot.
        car.recoveryFx=(right>left?left:mix(left,right,t))*.001
      }break
      // A seek just before a recorded ignition is still a non-firing car;
      // blend intensity only after the nozzle is actually seen firing.
      case fieldKind.nitro: car.nitro=u===0&&v>0?0:mix(u,v,t);break
      case fieldKind.integer: car[name]=u;break
      case fieldKind.angle: car[name]=direction(u,v,t);break
      case fieldKind.world: car[name]=city?wrap(u+wrap(v-u)*t):mix(u,v,t);break
      default: car[name]=mix(u,v,t)
    }
  }
  const style=word&3
  a++
  car.adrenaline=style===2
  if(style){
    b++
    car.dynamics??={}
    for(const k of dataFields)car.dynamics[k]=mix(data[a++],data[b++],t)
  }else car.dynamics=null
  return car
}
function baseScene(game){
  // Keep the vehicle registry and track definition read-only. Renderers need
  // the mode identity but must not receive the simulation or its arrays.
  const scene={
    city:!!game.city,setup:game.setup,course:game.course,seed:game.seed,roads:!!game.roads,
    duel:!!game.duel,trial:!!game.trial,bestChain:game.bestChain,player:{variant:game.player.variant},
    lesson:!!game.lesson,trialRoute:!!game.pass?.event&&game.pass.event!=='practice',
    traffic:[],ramps:[],bots:[],match:null,ghost:null,warps:0,cinematic:true,
    controls:{},weather:game.weather?{...game.weather}:null
  }
  scene.freeway=!game.city&&'prisms' in game
  return scene
}

export class ReplayTape{
  drivers=[]
  filmPrints=new FilmPrints()
  constructor(localFinish=null){this.localFinish=localFinish;this.clear()}
  clear(){
    this.size=this.next=this.ticks=this.elapsed=0
    this.owner=this.scene=this.result=null
    this.gatePulses=this.data=this.stations=this.riderData=this.flowBanks=this.rampData=null
    this.extraBytes=0
    this.cars=this.jumps=this.bots=this.peers=this.rivals=null
    this.drivers.length=0
    this.filmPrints.clear()
    this.freeRefs=[]
    this.actorSeed=0
    this.lastRef=[0,0,0,0]
    this.lastSource=[null,null,null,null]
    this.highlights=[]
    this.generation=0
    this.cursor=-1
  }
  // The recorded scene contains immutable model/track definitions and the
  // film's own data. A parked film must never keep the replaced simulation,
  // network driver objects or mutable event-result reference alive.
  park(){
    this.owner=this.result=null
    this.lastSource.fill(null)
  }
  get duration(){return Math.max(0,(this.size-1)/rate)}
  get bytes(){return this.ringBytes+this.filmPrints.bytes}
  get ringBytes(){return this.data?this.data.byteLength+this.stations.byteLength+this.extraBytes+(this.gatePulses?.bytes||0):0}
  offset(index){return mod(this.next-this.size+index)}
  begin(game){
    this.clear()
    this.stride=cityStart+(game.city?cityFields:0)
    this.data=new Float32Array(this.stride*slots)
    this.stations=new Float64Array(slots)
    this.riderData=new Array(3)
    this.flowBanks=new Array(Math.ceil(traffic/bankCars))
    this.owner=game
    this.scene=baseScene(game)
    this.sceneVariant=game.player.variant
    // Highway and Arcade can resume between ramps. Keep their allocation
    // at ride setup instead of moving it into a later driving frame.
    if(this.scene.roads||this.scene.freeway)this.reserveRamps()
    if(game.city){
      this.scene.streets=new StreetReplay()
      this.gatePulses=new GatePulses(slots,gates.length)
    }
    this.scene.anchor={}
    this.cars=pool(traffic,()=>({}))
    this.bots=pool(3,()=>({}))
    this.peers=pool(3,peers)
    this.rivals={...this.peers[0],extras:[],drivers:[],rules:{length:0}}
    this.rivals.drivers.push(this.rivals)
    this.peers[0]=this.rivals
    const p=game.player
    this.hits=p.hits||0
    this.broken=game.streets?.total||0
    this.jumpsMade=p.landings||0
    this.misses=p.closePasses||0
    this.links=game.switches||0
    this.area=game.district
    this.warps=game.warps||0
    this.sustained=0
    this.sliding=false
    this.boosting=false
    this.team=false
    this.recovery=0
    this.result=null
  }
  reserveRamps(){
    this.rampData=new Float32Array(slots*rampWidth)
    this.extraBytes+=this.rampData.byteLength
    this.jumps=pool(ramps,()=>({}))
  }
  // Every positive ref owns one immutable appearance. A float already
  // reserved in each seat points to it; release it when that ring cell is
  // overwritten. Even nonstop profile changes cost at most 4 × 601 live
  // revisions plus one temporary during replacement, never the whole ride.
  referenceFor(friend,seat,old){
    let ref=0
    if(friend){
      const last=this.lastRef[seat],row=last&&this.drivers[last-1]
      const print=friend.ink?this.filmPrints.capture(friend.ink,filmBudget-this.ringBytes):null
      if(row&&this.lastSource[seat]===friend&&sameFinish(row.copy,friend,print))ref=last
      else{
        ref=this.freeRefs.pop()??(this.drivers.length+1)
        // Cosmetic changes in place must not freeze motion for 50 ms.
        // But never blend across different drivers who share a seat.
        const actor=row&&this.lastSource[seat]===friend?row.actor:++this.actorSeed
        this.drivers[ref-1]={copy:copyFinish(friend,print),uses:0,actor}
      }
    }
    if(ref!==old){
      if(ref)this.drivers[ref-1].uses++
      if(old>0&&!--this.drivers[old-1].uses){
        this.drivers[old-1]=null
        this.freeRefs.push(old)
      }
    }
    this.lastRef[seat]=ref
    this.lastSource[seat]=friend||null
    return ref
  }
  note(code,weight=weights[code]){
    const at=this.elapsed
    const previous=this.highlights.at(-1)
    if(previous&&at-previous.at<1.6){
      if(previous.weight>weight)return
      this.highlights.pop()
    }
    if(this.highlights.length>=16)this.highlights.shift()
    this.highlights.push({at,code,weight,title:codes[code]})
  }
  observe(g){
    const p=g.player
    if((g.warps||0)!==this.warps){
      this.warps=g.warps||0
      this.sliding=false
      this.sustained=this.recovery=0
      this.area=g.district
    }
    if(Math.max(p.hits||0,g.hits||0)>this.hits||p.alive===false){
      this.note(5)
      this.recovery=this.elapsed+1.55
    }
    if(this.recovery&&this.elapsed>=this.recovery){
      if(p.v>12&&Math.abs(p.slip||0)<.24)this.note(8)
      this.recovery=0
    }
    if(g.streets?.total>this.broken){
      this.note(13)
      this.broken=g.streets.total
    }
    if(p.landings>this.jumpsMade)this.note(1,5+Math.min(3,p.flight||0))
    if(p.closePasses>this.misses)this.note(2)
    if((g.line?.links??g.switches)>this.links)this.note(4)
    if(g.district!==this.area&&this.area!==undefined)this.note(9)
    if(g.events?.result!==this.result&&g.events?.result?.local&&g.events.result.kind==='radar')this.note(10)
    if(p.nitro>.72&&!this.boosting)this.note(p.afterglow>.5?12:11)
    this.boosting=p.nitro>.42
    const slide=Math.abs(p.slip||0)>.19&&p.v>11&&!p.airborne&&p.impact<.15
    if(slide){
      if(!this.sliding)this.sustained=this.elapsed
      if(this.elapsed-this.sustained>1.3){this.note(3);this.sustained=this.elapsed+2}
    }
    this.sliding=slide
    const pair=g.match?.tandem&&g.match.team?.score>0&&slide
    if(pair&&!this.team)this.note(6)
    this.team=!!pair
    this.hits=Math.max(p.hits||0,g.hits||0)
    this.misses=p.closePasses||0
    this.jumpsMade=p.landings||0
    this.links=g.line?.links??g.switches??0
    this.area=g.district
    this.result=g.events?.result??null
  }
  tick(game,input,flow=0,abyss=false,view='chase'){
    if(this.owner!==game)this.begin(game)
    if(this.ticks++%sampleTicks!==0&&game.player.alive!==false)return
    this.elapsed=Math.ceil((this.ticks-1)/sampleTicks)/rate
    const src=this.data,i=this.next*this.stride,p=game.player
    const others=game.match??game.ghost,riders=game.localRiders
    this.observe(game)
    this.scene.streets?.record(game.streets,game.time)
    while(this.highlights[0]?.at<this.elapsed-seconds)this.highlights.shift()
    this.stations[this.next]=p.s||0
    src[i]=game.time
    src[i+1]=game.warps||0
    src[i+2]=flow
    src[i+3]=abyss==='crown'?2:Number(!!abyss)
    src[i+4]=game.score||0
    src[i+5]=game.hits||0
    src[i+6]=game.district||0
    src[i+7]=game.weather?.offset||0
    src[i+8]=riders?(riders.length?1:0):game.match?1:game.ghost?2:0
    src[i+9]=others?.rules?.length??0
    src[i+10]=view==='driver'?2:view==='cockpit'?1:0
    src[i+11]=+!!game.lookBack
    src[i+12]=game.chain||0
    const flick=game.bestChain!=null&&input?.handbrake==null
    src[i+13]=unit(input?.steer)
    src[i+14]=Number(input?.throttle??input?.boost)||0
    src[i+15]=Number(input?.brake)||0
    src[i+16]=Number(flick?input?.nitro:input?.handbrake)||0
    src[i+17]=+!!(!flick&&input?.nitro)
    src[i+24]=0 // three-bit mask of parked or braking online drivers
    const local=this.localFinish?.()
    const ownRef=this.referenceFor(local&&local.variant===p.variant?local:null,0,Math.max(0,src[i+head]-1))
    const ownWord=ownRef?ownRef+1:p.variant===this.sceneVariant?1:-(p.variant+1)
    paintCar(src,i+head,p,ownWord)
    for(let n=0;n<3;n++){
      // Match may contain only network drivers while the actual screen
      // also shows the second local driver (and the remote passenger).
      const other=riders?riders[n]:n?others?.extras?.[n-1]:others
      const car=riders||others?other?.remote:game.bots[n]
      const visible=!!car&&(!game.city||other?.previous&&performance.now()-other.lastReceived<1700)
      let lane=this.riderData[n]
      const ref=this.referenceFor(visible?other?.friend:null,n+1,Math.max(0,lane?.[this.next*width]||0))||(visible?-1:0)
      if(other?.away)src[i+24]|=1<<n
      if(ref){
        if(!lane){
          lane=this.riderData[n]=new Float32Array(slots*width)
          this.extraBytes+=lane.byteLength
        }
        paintCar(lane,this.next*width,car,ref)
      }else if(lane)lane[this.next*width]=0
    }
    const rear=game.lookBack&&game.rearTraffic?game.rearTraffic:null
    const count=Math.min(traffic,game.traffic.length+(rear?.length??0))
    src[i+18]=count
    for(let first=0;first<count;first+=bankCars){
      const bank=first/bankCars
      let flowData=this.flowBanks[bank]
      if(!flowData){
        flowData=this.flowBanks[bank]=new Float32Array(slots*bankWidth)
        this.extraBytes+=flowData.byteLength
      }
      const end=Math.min(first+bankCars,count)
      for(let n=first,j=this.next*bankWidth;n<end;n++,j+=length){
        const c=n<game.traffic.length?game.traffic[n]:rear[n-game.traffic.length]
        flowData[j]=c.id
        flowData[j+1]=c.s-p.s
        flowData[j+2]=c.x
        flowData[j+3]=c.yaw||0
        flowData[j+4]=c.brake||0
        flowData[j+5]=c.airY||0
        flowData[j+6]=c.airPitch||0
        flowData[j+7]=c.alive===false?-2:c.lane??-1
      }
    }
    const lips=Math.min(ramps,game.ramps.length)
    // Analytic City traffic, gate pulses and changing weather use a compact lane.
    if(game.city){
      this.gatePulses.write(this.next,count?null:game.events)
      src[i+cityStart]=game.trafficOffset||0
      for(let j=0;j<skyFields.length;j++)src[i+cityWeather+j]=game.weather?.[skyFields[j]]??0
      src[i+cityReturn]=game.returnAt??-1
    }
    src[i+19]=lips
    src[i+20]=game.events?.enabled?1:0
    src[i+21]=game.events?.seeds||0
    src[i+22]=game.events?.seals||0
    src[i+23]=game.multiplier||1
    src[i+25]=game.city?stops.get(game.lastStop)??-1:-1
    // These are moving highway ramps; City ramps live in the static map,
    // and a mountain run has none. Keep their history only when sampled.
    if(lips){
      if(!this.rampData)this.reserveRamps()
      const lane=this.rampData
      for(let n=0,j=this.next*rampWidth;n<lips;n++,j+=5){
        const c=game.ramps[n]
        lane[j]=c.s-p.s
        lane[j+1]=c.x
        lane[j+2]=c.length
        lane[j+3]=c.height
        lane[j+4]=Number(!!c.truck)
      }
    }
    // New traffic/seat/gate lanes always take priority over optional art.
    // Charge two bytes per JS string code unit, including for ASCII wires.
    if(this.filmPrints.bytes)this.filmPrints.trim(filmBudget-this.ringBytes)
    this.next=(this.next+1)%slots
    this.size=Math.min(slots,this.size+1)
  }
  read(time,cut=false){
    if(!this.size)return null
    const f=Math.min(Math.max(0,time*rate),this.size-1)
    const n=Math.floor(f),index=this.offset(n),next=this.offset(Math.min(this.size-1,n+1))
    const a=index*this.stride,b=next*this.stride,data=this.data,g=this.scene
    const t=data[a+1]!==data[b+1]?0:f-n
    if(cut||this.cursor<0||this.cursor>time||Math.abs(this.cursor-time)>.28)this.generation++
    this.cursor=time
    // Lock a roadside camera to the middle of a short continuous shot.
    // Re-select the anchor on a warp, never interpolate through the map.
    const middle=Math.floor(f/40)*40+20
    let site=this.offset(Math.min(this.size-1,middle))
    if(data[site*this.stride+1]!==data[a+1])site=index
    const location=site*this.stride+head+1
    const anchor=g.anchor
    anchor.s=this.stations[site]
    anchor.x=data[location+1]
    anchor.z=data[location+2]
    anchor.altitude=data[location+3]
    anchor.azimuth=data[location+4]
    g.presentAt=time
    g.time=mix(data[a],data[b],t)
    g.streets?.seek(g.time,cut)
    g.warps=this.generation*1000000+data[a+1]
    g.flow=mix(data[a+2],data[b+2],t)
    g.abyss=data[a+3]===2?'crown':!!data[a+3]
    g.score=data[a+4]
    g.hits=data[a+5]
    g.district=data[a+6]
    if(g.city){
      g.weather??={}
      for(let j=0;j<skyFields.length;j++){
        const key=skyFields[j],k=cityWeather+j
        g.weather[key]=j<7?mix(data[a+k],data[b+k],t):data[a+k]
      }
      g.returnAt=data[a+cityReturn]
    }else if(g.weather){
      g.weather.offset=data[a+7]
      sampleWeather(g.weather,g.time)
    }
    const ownWord=data[a+head],nextWord=data[b+head]
    g.replayFinish=ownWord>1?this.drivers[ownWord-2].copy:null
    const model=g.replayFinish?.variant??(ownWord<0?-ownWord-1:this.sceneVariant)
    const nextModel=nextWord===ownWord?model:nextWord>1?this.drivers[nextWord-2].copy.variant:
      nextWord<0?-nextWord-1:this.sceneVariant
    const p=readCar(data,a+head,b+head,t,g.player,g.city,model===nextModel)
    p.variant=model
    p.s=mix(this.stations[index],this.stations[next],t)
    g.view=data[a+10]===2?'driver':data[a+10]?'cockpit':'chase'
    g.lookBack=!!data[a+11]
    g.chain=data[a+12]
    g.multiplier=data[a+23]
    for(let i=0;i<inputFields.length;i++)g.controls[inputFields[i]]=data[a+13+i]
    const group=this.rivals
    group.rules.length=data[a+9]
    group.drivers.length=group.extras.length=g.bots.length=0
    g.match=g.ghost=null
    for(let i=0;i<3;i++){
      const lane=this.riderData[i]
      if(!lane)continue
      const u=index*width,v=next*width
      const ref=lane[u]
      if(ref<0){
        g.bots.push(readCar(lane,u,v,t,this.bots[i],false))
      }else if(ref){
        const driver=this.peers[group.drivers.length]
        driver.friend=this.drivers[ref-1].copy
        driver.away=!!(data[a+24]&(1<<i))
        const nextRef=lane[v]
        const sameDriver=nextRef===ref||nextRef>0&&this.drivers[nextRef-1].actor===this.drivers[ref-1].actor
        const remote=readCar(lane,u,v,t,driver.remote,g.city,sameDriver)
        group.drivers.push(driver)
        if(driver!==group)group.extras.push(driver)
        if(g.city){
          driver.gap=Math.hypot(wrap(remote.x-p.x),wrap(remote.z-p.z))
          driver.lastReceived=performance.now()
        }
      }
    }
    if(group.drivers.length){
      if(data[a+8]===2)g.ghost=group
      else g.match=group
    }
    const cars=data[a+18]
    g.traffic.length=cars
    for(let first=0;first<cars;first+=bankCars){
      const flowData=this.flowBanks[first/bankCars],end=Math.min(cars,first+bankCars)
      for(let i=first,u=index*bankWidth,v=next*bankWidth;i<end;i++,u+=length,v+=length){
        const o=this.cars[i]
        const k=i<data[b+18]&&flowData[u]===flowData[v]&&Math.abs(flowData[v+1]-flowData[u+1])<19?t:0
        o.id=flowData[u]
        o.s=p.s+mix(flowData[u+1],flowData[v+1],k)
        o.x=mix(flowData[u+2],flowData[v+2],k)
        o.yaw=mix(flowData[u+3],flowData[v+3],k)
        o.brake=mix(flowData[u+4],flowData[v+4],k)
        o.airY=mix(flowData[u+5],flowData[v+5],k)
        o.airPitch=mix(flowData[u+6],flowData[v+6],k)
        o.lane=flowData[u+7]
        o.alive=o.lane!==-2
        g.traffic[i]=o
      }
    }
    g.ramps.length=data[a+19]
    const lane=this.rampData
    for(let i=0,u=index*rampWidth,v=next*rampWidth;i<g.ramps.length;i++,u+=5,v+=5){
      const o=this.jumps[i]
      const same=i<data[b+19]&&Math.abs(lane[v]-lane[u])<18&&lane[u+1]===lane[v+1]
      o.s=same?p.s+mix(lane[u],lane[v],t):this.stations[index]+lane[u]
      o.x=lane[u+1]
      o.length=lane[u+2]
      o.height=lane[u+3]
      o.truck=!!lane[u+4]
      g.ramps[i]=o
    }
    if(g.city){
      g.trafficFlow??={clock:0}
      g.trafficFlow.clock=g.time+mix(data[a+cityStart],data[b+cityStart],t)
      g.events??={pulses:new Float32Array(gates.length).fill(-100),focus:()=>null}
      this.gatePulses.read(index,g.events.pulses)
      g.lastStop=activities[data[a+25]]?.id
      g.events.enabled=!!data[a+20]
      g.events.seeds=data[a+21]
      g.events.seals=data[a+22]
    }
    return g
  }
  marks(){
    const t0=this.elapsed-this.duration
    return this.highlights.filter(hit=>hit.at>=t0).map(hit=>({...hit,at:hit.at-t0}))
  }
  report(){
    return {version:replayVersion,physics:versions.physics,samples:this.size,seconds:this.duration,bytes:this.bytes,
      streetEvents:this.scene?.streets?.log.length||0,highlights:this.marks()}
  }
}
