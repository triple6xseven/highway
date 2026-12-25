import {nitroLook} from './nitro-looks.js'
import {garagePlate} from './plate.js'
import {driftGauge} from './drift-gauge.js'
import {models,rims} from './garage.js'
import {paints,paintOf,swatch} from './paint.js'
import {rideCameras,drivingView,inCabin} from './cabin.js'
import {oceanDepth,districtName} from './city/atlas.js'
import {ridgeOf,sameRoad} from './city/climbs.js'
import {wrap} from './city/grid.js'
import {depthAt,magicAt} from './districts.js'
import {Race} from './race.js'
import {FreeLook} from './free-look.js'
import {splitKeys} from './split-input.js'

const views=Object.keys(rideCameras)
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value}
export function localTime(ms){
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(Math.floor(ms)%1000).padStart(3,'0')
}
const stamps=['P1','P2']
const label=i=>'Player '+(i+1)

export function createSeat(i,node,world,saved,keys,profile,sound){
  const first=i===0,stamp=stamps[i]
  let variant=Number.isInteger(profile?.variant)&&models[profile.variant]?profile.variant:first?saved.variant:(saved.variant+1)%models.length
  let paint=Number.isInteger(profile?.paint)&&paints[profile.paint]?profile.paint:-1
  let view=drivingView(profile?.view??saved.view),rear=false
  const scene=new Race()
  const showroom={split:true,body:true,lift:0,turn:first?-.83:.83,angle:0,tilt:0}
  showroom.angle=showroom.turn
  const wrapIndex=(n,list)=>(n+list.length)%list.length
  node.insertAdjacentHTML('beforeend',`
    <div class="seatLabel"><b>${stamp}</b><input maxlength="16" spellcheck="false" autocomplete="off" placeholder="${label(i)}" aria-label="${label(i)} nickname">
      <label class="seatDevice"><select aria-label="${stamp} input"></select><span class="seatKeys"></span></label></div>
    <div class="seatBuild">
      <div class="seatCar">
        <button type="button" aria-label="Previous car for ${stamp}">‹</button>
        <label><strong></strong><span></span><select aria-label="${label(i)} vehicle"></select></label>
        <button type="button" aria-label="Next car for ${stamp}">›</button>
      </div>
      <div class="seatColour" role="group" aria-label="Paint"></div>
    </div>
    <div class="seatStats">
      <div class="seatPilot"><small></small><b></b><span></span></div>
      <div class="duoTags"><i hidden></i><i hidden></i><i hidden></i></div>
      <div class="seatGauge"><em></em><small>KM/H</small><span></span><div><i></i></div></div>
      <div class="seatAngle" hidden><span>0°</span><i><b class="slipMotion"><em></em></b></i></div>
      <div class="seatRace"><strong></strong><small></small></div>
      <div class="seatArrow" hidden><span>↑</span><b></b></div>
      <div class="seatBanner" hidden></div>
    </div>`)
  const q=sel=>node.querySelector(sel)
  const name=q('input'),controls=q('.seatKeys'),list=q('.seatBuild select'),color=q('.seatColour')
  name.value=(typeof profile?.nick==='string'?profile.nick:first&&typeof saved.nick==='string'?saved.nick:'').slice(0,16)||label(i)
  for(const [model] of models)list.add(new Option(model,list.length))
  const profileOf=()=>({variant,paint,nick:name.value.trim().slice(0,16)||label(i),view})
  function driver(){
    const d={...saved.tunes[variant],variant,plate:garagePlate(saved),nick:profileOf().nick}
    const look=nitroLook(saved,variant)
    if(look)d.nitroLook=look
    else delete d.nitroLook
    if(paint>=0){d.paint=paint;delete d.coat}
    return d
  }
  function refresh(){
    scene.player.variant=variant
    const d=driver()
    world.customize(variant,paintOf(d),d.stripe,rims[d.rim][1],d.plate,d.kit,d.ink,d.nitroLook)
    list.value=String(variant)
    text(q('strong'),models[variant][0])
    text(q('.seatCar span'),models[variant][1])
    color.children[0].style.setProperty('--swatch',swatch(paintOf(saved.tunes[variant])))
    for(const [n,b] of [...color.children].entries())b.setAttribute('aria-pressed',String(n-1===paint))
  }
  function changeCar(step){variant=wrapIndex(variant+step,models);refresh()}
  function changePaint(step){paint=wrapIndex(paint+1+step,color.children)-1;refresh()}
  list.onchange=()=>{variant=+list.value;refresh()}
  q('.seatCar button').onclick=()=>changeCar(-1)
  q('.seatCar button:last-child').onclick=()=>changeCar(1)
  for(const [n,[title,value]] of [['Garage finish',0],...paints].entries()){
    const b=document.createElement('button')
    b.title=title
    b.setAttribute('aria-label',stamp+' · '+title)
    b.style.setProperty('--swatch',swatch(value))
    b.onclick=()=>{paint=n-1;refresh()}
    color.append(b)
  }
  const source=q('.seatDevice select'),look=new FreeLook(saved)
  keys.populate(source,i)
  const keyHint=[0,2,1,3].map(n=>keys.label(splitKeys[i][1][n][1])).join(' ')
  function showPad(device){
    const value=saved.split.usePads?saved.split.pads[i]:-1
    if(source.value!==String(value))source.value=String(value)
    const kind=device?/dualsense|0ce6|0df2/i.test(device.id)?'DualSense':/dualshock|054c|wireless controller/i.test(device.id)?'DualShock':'Pad':''
    text(controls,device?kind+' '+(device.index+1):value>=0?'Press a button':keyHint)
  }
  showPad(null)
  const pilot=q('.seatPilot b'),pilotNo=q('.seatPilot small'),location=q('.seatPilot span')
  const speedo=q('.seatGauge'),gauge=q('.seatGauge em'),gear=q('.seatGauge span'),boost=q('.seatGauge i')
  const showAngle=driftGauge(q('.seatAngle'),saved)
  const counter=q('.seatRace strong'),progress=q('.seatRace small'),banner=q('.seatBanner')
  const arrow=q('.seatArrow'),pointer=q('.seatArrow span'),marker=q('.seatArrow b')
  const tags=[...node.querySelectorAll('.duoTags i')]
  let alertUntil=0,previousHits=0,hit=null,previousPass=0,flow=0
  function announce(message,now=performance.now()){
    text(banner,message)
    banner.hidden=false
    alertUntil=now+1250
  }
  function bind(race){
    look.clear()
    text(pilotNo,stamp)
    text(pilot,race.profiles[i].nick)
    const g=race.games[i]
    g.splitTags=tags
    for(const tag of tags)tag.hidden=true
    previousHits=previousPass=flow=alertUntil=0
    hit=null
    arrow.hidden=banner.hidden=true
    text(location,race.road)
  }
  function camera(){
    look.clear()
    view=views[(views.indexOf(view)+1)%views.length]
    announce(rideCameras[view])
  }
  function preview(now,dt){
    if(view==='driver')world.warmCockpit(view)
    const target=first?-.95:.95
    showroom.turn=target+(saved.smooth?0:Math.sin(now*.00032)*.22)
    world.adapt(dt,false)
    world.draw(scene,true,'chase',dt,0,saved.smooth,saved.abyss,true,false,saved.dashboard,null,null,null,showroom)
  }
  function draw(race,now,dt){
    const g=race.games[i],p=g.player,finish=race.finished[i]
    world.adapt(dt,true,!!(g.course||p.ridge))
    const pan=rear?null:look.tick(dt,saved.smooth,p.v,inCabin(view)||view==='bonnet')
    world.draw(g,false,view,dt,flow,saved.smooth,saved.abyss,false,rear,saved.dashboard,null,null,pan,null,race.secondLine?.())
    if(!g.city)world.markers(tags)
    showAngle(g,race.mode==='drift')
    const dials=inCabin(view)&&!rear
    if(speedo.hidden!==dials)speedo.hidden=dials
    text(gauge,String(Math.round(p.v*3.6)))
    text(gear,p.reverse?'R':String(p.gear||1))
    boost.style.transform='scaleX('+Math.min(1,Math.max(0,p.tank??1))+')'
    if(!banner.hidden&&now>alertUntil)banner.hidden=true
    if(g.city){
      const other=g.match.remote
      const meters=Math.round(g.match.gap)
      arrow.hidden=!sameRoad(p,other)||meters<12
      if(!arrow.hidden){
        const angle=Math.atan2(wrap(other.x-p.x),-wrap(other.z-p.z))-p.azimuth
        pointer.style.transform='rotate('+angle+'rad)'
        text(marker,meters+' m')
      }
      text(location,ridgeOf(p)?.name??districtName(p.x,p.z))
      const run=g.localPass
      const onPass=p.ridge&&run.active&&!run.waiting
      const completed=p.ridge&&run.result&&run.displayUntil>g.time
      const drift=saved.hideCityDrift?0:g.line.points
      text(counter,onPass?localTime(run.elapsed):completed?localTime(run.result.time):drift>0?Math.round(drift).toLocaleString('en-US'):'')
      text(progress,onPass||completed?'Drift · '+(completed?run.result.drift:run.score):drift>0?'Street drift':Number.isFinite(meters)?'':'Separate roads')
    }else if(!race.rules.seconds&&!race.rules.distance){
      const run=g.localPass
      text(counter,run?localTime(run.elapsed):race.mode==='drift'?Math.round(g.score).toLocaleString('en-US')+' pts':(p.s/1000).toFixed(2)+' km')
      text(progress,run?'Drift · '+run.score:race.mode==='drift'?'Free drift':'Highway')
    }else if(race.rules.seconds){
      text(counter,Math.floor(g.score).toLocaleString('en-US'))
      text(progress,'Drift points')
    }else{
      const remain=Math.max(0,Math.ceil(race.rules.distance-p.s))
      text(counter,finish?localTime(finish):remain.toLocaleString('en-US')+' m')
      text(progress,finish?'Finished':g.course?'Drift · '+(g.localResult?.drift??g.localPass.score):'To finish')
    }
  }
  function audio(g,dt,active){
    const p=g.player
    rear=g.lookBack
    if(active){
      if(g.hits>previousHits)sound.crash(Math.min(1,.17+(p.impactSpeed||0)*.05))
      if(g.streets?.audio&&g.streets.audio!==hit)sound.debris(hit=g.streets.audio)
      previousHits=g.hits
      if(p.closePasses>previousPass)sound.pass(1)
      previousPass=p.closePasses||0
    }
    const sea=g.city?(p.ridge?0:oceanDepth(p.x,p.z)):g.course?0:depthAt(p.s,saved.abyss)
    const magic=g.city?(!p.ridge&&g.district===8?1:sea):g.course?0:magicAt(p.s,saved.abyss)
    flow+=((g.drifting?Math.min(1,.22+.17*g.multiplier):0)-flow)*(1-Math.exp(-dt*3))
    sound.tick(dt,p,flow,active,sea,magic,g.weather?.rain,g.weather)
  }
  refresh()
  return {look,changeCar,changePaint,showPad,profileOf,driver,bind,draw,preview,announce,camera,audio,
    horn(){sound.horn()},get view(){return view}}
}
