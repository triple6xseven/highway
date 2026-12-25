import {directionSlip} from './observed-drift.js'
import {driverFinish} from './plate.js'
import { profile } from './duel.js'
import { models } from './garage.js'

// One fixed 1 km Arcade sprint. The storage and wire version includes the
// course, so a later track revision can never challenge an incompatible lap.
const storageKey='highway.afterglow.v1.ghost.314159'
const format=1, stride=9, capacity=480, limit=24
const valid=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id)
const clean=n=>Math.max(0,Math.min(1,n||0))
const ticksPerSecond=120
const clock=ticks=>{
  const ms=Math.round(1000*ticks/ticksPerSecond)
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}

// A frame uses nine bytes. Bound both storage and wire size even if the
// driver takes long breaks. Fold alternate frames when the buffer fills.
function write(view,index,p){
  const i=index*stride
  view.setUint16(i,Math.round(Math.min(1000,p.s)*64))
  view.setInt16(i+2,Math.round(p.x*128))
  view.setInt8(i+4,Math.round(p.yaw*100))
  view.setUint8(i+5,Math.round(clean(p.airY/10)*255))
  view.setInt8(i+6,Math.round(p.airPitch*100))
  view.setInt8(i+7,Math.round(p.steer*120))
  view.setUint8(i+8,Math.round(clean(p.nitro)*127)+(p.brake>.25?128:0))
}

export class GhostRun{
  constructor(player){
    this.buf=new Uint8Array(capacity*stride)
    this.view=new DataView(this.buf.buffer)
    this.ticks=0
    this.interval=6
    this.frames=1
    write(this.view,0,player)
  }
  step(p){
    if(!this.ticks&&!p.s)return false
    this.ticks++
    if(this.ticks%this.interval===0||p.s>=1000){
      if(this.frames===capacity){
        for(let i=1;i<capacity/2;i++)this.buf.copyWithin(i*stride,2*i*stride,(2*i+1)*stride)
        this.frames=capacity/2
        this.interval*=2
        if(this.ticks%this.interval&&p.s<1000)return false
      }
      write(this.view,this.frames++,p)
    }
    return p.s>=1000
  }
  pack(driver){
    return {format,ticks:this.ticks,interval:this.interval,driver:profile(driver),
      route:btoa(String.fromCharCode(...this.buf.subarray(0,this.frames*stride)))}
  }
}

export function readGhost(data){
  if(data?.format!==format)return null
  const {ticks,interval,route}=data
  if(!Number.isSafeInteger(ticks)||ticks<1428||ticks>1e9||
    !Number.isSafeInteger(interval)||interval<6||interval>1e7||!Number.isInteger(Math.log2(interval/6))||
    typeof route!=='string'||route.length>capacity*12)return null
  const frames=Math.ceil(ticks/interval)+1
  if(frames>capacity||frames<200||route.length!==frames*12)return null
  let binary
  try{binary=atob(route)}catch{return null}
  if(binary.length!==frames*stride)return null
  const view=new DataView(Uint8Array.from(binary,ch=>ch.charCodeAt(0)).buffer)
  let last=0,x=-1.9
  for(let n=0;n<frames;n++){
    const i=n*stride,s=view.getUint16(i)/64,next=view.getInt16(i+2)/128
    const elapsed=Math.min(interval,ticks-(n-1)*interval)/ticksPerSecond
    if((n===0&&s!==0)||s<last||s>1000||s-last>84*elapsed+.02||
      Math.abs(next)>15.1||Math.abs(x-next)>12*elapsed+.02||
      Math.abs(view.getInt8(i+7))>120)return null
    last=s
    x=next
  }
  if(last!==1000)return null
  return {view,frames,ticks,interval,data:{format,ticks,interval,route,driver:profile(data.driver)}}
}

export function sampleGhost(run,ticks,p){
  const {view,interval,frames}=run
  const frame=Math.min(frames-2,Math.floor(ticks/interval))
  const span=Math.min(interval,run.ticks-frame*interval)
  const u=clean((ticks-frame*interval)/span),a=frame*stride,b=a+stride
  p.s=((1-u)*view.getUint16(a)+u*view.getUint16(b))/64
  p.v=ticks>=run.ticks?0:(view.getUint16(b)-view.getUint16(a))/64*ticksPerSecond/span
  p.x=((1-u)*view.getInt16(a+2)+u*view.getInt16(b+2))/128
  p.yaw=((1-u)*view.getInt8(a+4)+u*view.getInt8(b+4))/100
  // Legacy exchanged sprint films already have body yaw and independent
  // position knots. Use those, not steering/brake, and abstain on very
  // sparse intervals where a bend/slide cannot be distinguished.
  const lateral=(view.getInt16(b+2)-view.getInt16(a+2))/128*ticksPerSecond/span
  const heading=Math.atan2(lateral,p.v)
  const mid=directionSlip((view.getInt8(a+4)+view.getInt8(b+4))/200,heading)
  const local=directionSlip(p.yaw,heading)
  p.observedDrift=ticks>=run.ticks||span>48||p.v<.5||local*mid<=0?0:
    Math.sign(local)*Math.min(Math.abs(local),Math.abs(mid))
  p.airY=((1-u)*view.getUint8(a+5)+u*view.getUint8(b+5))*10/255
  p.airPitch=((1-u)*view.getInt8(a+6)+u*view.getInt8(b+6))/100
  p.steer=((1-u)*view.getInt8(a+7)+u*view.getInt8(b+7))/120
  const state=view.getUint8((u<.5?a:b)+8)
  p.nitro=((1-u)*(view.getUint8(a+8)&127)+u*(view.getUint8(b+8)&127))/127
  p.brake=state>>7
  p.roll=.04*p.steer
  p.pitch=0
  p.alive=true
}

export function ghostBook(id,storage,notify){
  const runs=new Map()
  const list=()=>[...runs.entries()].sort((a,b)=>a[1].ticks-b[1].ticks||a[0].localeCompare(b[0]))
  const trim=()=>{
    const friends=list().filter(([key])=>key!==id)
    for(const [key] of friends.slice(limit))runs.delete(key)
  }
  function refresh(){
    try{
      const cache=JSON.parse(storage.getItem(storageKey))
      if(cache?.id===id&&Array.isArray(cache.entries)){
        for(const row of cache.entries.slice(0,limit+1)){
          if(!valid(row?.id))continue
          const run=readGhost(row.data)
          if(run&&!(runs.get(row.id)?.ticks<run.ticks))runs.set(row.id,run)
        }
      }
    }catch{}
    trim()
  }
  refresh()
  function keep(key,data){
    if(!valid(key))return false
    const run=readGhost(data)
    if(!run)return false
    // Rebase sequential writes by stale tabs; localStorage is not a
    // transaction across processes. Keep the fastest independent record
    // for every driver, even when the new packet is for someone else.
    refresh()
    if(runs.get(key)?.ticks<=run.ticks)return false
    runs.set(key,run)
    trim()
    if(!runs.has(key))return false
    try{storage.setItem(storageKey,JSON.stringify({id,entries:list().map(([id,run])=>({id,data:run.data}))}))}
    catch{notify?.('Ghost saved for this session only.')}
    return true
  }
  return {list,keep,refresh,get:key=>runs.get(key)}
}

const get=id=>document.getElementById(id)
function add(parent,tag,value,cls){
  const n=document.createElement(tag)
  n.textContent=value
  if(cls)n.className=cls
  parent.append(n)
  return n
}

export function createGhost(saved,notify,launch,{schedule=setTimeout,cancel=clearTimeout}={}){
  let peer=null,book,driverId,board,open,go,rows,hud,timer,lead,target,selection,run,personal
  let connected=false
  function ready(){
    if(!book){
      let storage
      try{storage=localStorage}catch{}
      driverId=saved.driverId
      book=ghostBook(driverId,storage,notify)
    }
  }
  function back(){
    if(!board||board.hidden)return false
    board.hidden=true
    get('lobby').classList.remove('ghostMode')
    get('statsToggle').hidden=false
    get('roomSetup').hidden=false
    return true
  }
  function render(){
    book.refresh()
    const list=book.list()
    if(!book.get(selection))selection=list[0]?.[0]
    rows.replaceChildren()
    const time=book.get(driverId)
    get('ghostBest').textContent=time?'Your best   '+clock(time.ticks):'Set your first time'
    if(!list.length)add(rows,'p','Finish a sprint to record your ghost. Connect with a friend to exchange personal bests.')
    for(const [i,[id,replay]] of list.entries()){
      const button=add(rows,'button','')
      button.type='button'
      button.setAttribute('aria-pressed',String(selection===id))
      const nick=id===driverId?'You':replay.data.driver.nick
      add(button,'b',String(i+1).padStart(2,'0'))
      add(button,'span',nick)
      add(button,'em',models[replay.data.driver.variant][0])
      add(button,'strong',clock(replay.ticks))
      button.onclick=()=>{selection=id;render()}
    }
    go.textContent=!list.length?'Start sprint':selection===driverId?'Race your best':'Race ghost'
  }
  function install(){
    ready()
    open=add(get('roomTools'),'button','Ghost · 1 km')
    open.id='ghostOpen'
    open.setAttribute('aria-controls','ghostBoard')
    board=add(get('lobby'),'section','')
    board.id='ghostBoard'
    board.hidden=true
    board.innerHTML=`<div class="ghostTitle"><b>Ghost sprint</b><span id="ghostBest"></span></div>
      <p>1 km · Eight lanes · No traffic. The clock starts when you move. Choose a ghost to chase.</p>
      <div id="ghostRows"></div>
      <p>Saved here. Only your fastest run is shared with friends you connect to. No MMR changes.</p>
      <footer><button id="ghostBack">Back</button><button id="ghostGo" class="primary">Start sprint</button></footer>`
    go=get('ghostGo')
    rows=get('ghostRows')
    get('ghostBack').onclick=back
    open.onclick=()=>{
      if(connected)return
      get('statsToggle').hidden=true
      get('roomSetup').hidden=true
      board.hidden=false
      get('lobby').classList.add('ghostMode')
      selection=undefined
      render()
      get('room').scrollTop=0
    }
    go.onclick=()=>{
      if(connected)return
      back()
      launch()
    }
    hud=add(get('hud'),'div','')
    hud.id='ghostHud'
    hud.hidden=true
    timer=add(hud,'b','')
    lead=add(hud,'span','')
  }
  function room(paired,stats){
    connected=paired
    if(!open)return
    open.hidden=paired||stats
    if(paired)back()
    else if(!board.hidden)get('roomSetup').hidden=true
  }
  function connect(id,who,send){
    ready()
    if(!valid(id)||id===driverId||peer)return
    const attempt=peer={id,who,received:false,timer:null}
    book.refresh()
    if(!book.get(driverId))return
    const delays=[120,300,700,1400]
    let retry=0
    function offer(){
      if(peer!==attempt)return
      attempt.timer=null
      // A refused enqueue is neither a delivery nor a reason to exchange
      // somebody else's recording. Refresh the latest personal best.
      if(retry)book.refresh()
      const record=book.get(driverId)
      if(!record||send({type:'ghost',data:record.data})!==false||peer!==attempt||retry===delays.length)return
      attempt.timer=schedule(offer,delays[retry++])
    }
    offer()
  }
  function disconnect(){
    if(peer?.timer!=null)cancel(peer.timer)
    peer=null
  }
  function receive(m){
    if(!peer||peer.received||m?.type!=='ghost')return false
    peer.received=true
    const data=m.data
    if(!data)return false
    const updated=book.keep(peer.id,{...data,driver:{...data.driver,nick:peer.who.nick}})
    if(updated)notify?.('Ghost saved · '+peer.who.nick+' · '+clock(data.ticks))
    return updated
  }
  function start(race){
    ready()
    book.refresh()
    target=book.get(selection)
    run=new GhostRun(race.player)
    race.trial=true
    race.ghost=null
    if(target){
      const remote={}
      sampleGhost(target,0,remote)
      const friend={...target.data.driver}
      if(selection===driverId)friend.nick='Your ghost'
      race.ghost={remote,friend,rules:{length:1000}}
    }
    hud.hidden=false
    get('hud').classList.add('trial')
    timer.textContent=clock(0)
    lead.textContent=target?'vs '+race.ghost.friend.nick:'1 km sprint'
  }
  function step(race){
    const done=run.step(race.player)
    if(target)sampleGhost(target,run.ticks,race.ghost.remote)
    if(run.ticks&&(done||!(run.ticks%4))){
      timer.textContent=clock(run.ticks)
      if(!target)lead.textContent=Math.ceil(Math.max(0,1000-race.player.s))+' m left'
      else {
        const d=Math.round(race.player.s-race.ghost.remote.s)
        lead.textContent=!d?'Side by side':Math.abs(d)+(d>0?' m ahead':' m behind')
      }
    }
    if(!done)return false
    const variant=race.player.variant
    personal=book.keep(driverId,run.pack({nick:saved.nick,hero:saved.hero,variant,...driverFinish(saved,variant)}))
    return true
  }
  function results(){
    get('ratingChange').hidden=true
    get('cause').textContent='Ghost sprint · 1 km'
    get('resultsTitle').textContent=personal?'Personal best':target&&target.ticks>run.ticks?'Ghost beaten':'Finish'
    get('scorecard').textContent='Your best  '+clock(book.get(driverId)?.ticks??run.ticks)
    const standings=get('standings')
    standings.replaceChildren()
    const local=add(standings,'div','You','you')
    add(local,'b',clock(run.ticks))
    if(target){
      const rival=add(standings,'div',selection===driverId?'Your ghost':target.data.driver.nick)
      const d=target.ticks-run.ticks
      add(rival,'em',!d?'Tie':(Math.abs(d)/120).toFixed(3)+' s '+(d>0?'behind':'ahead'))
      add(rival,'b',clock(target.ticks))
      if(d<0)standings.prepend(rival)
    }
    get('retry').textContent='Try again'
    get('back').textContent='Lobby'
    if(!selection)selection=driverId
  }
  function exit(){
    hud.hidden=true
    get('hud').classList.remove('trial')
    target=run=null
  }
  return {install,room,back,connect,receive,disconnect,start,step,results,exit}
}
