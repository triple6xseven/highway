import {block,half,size,glass,roofLane,eventById,gates,meetSpots,wrap,distance,clamp} from './atlas.js'
import {trailAt} from './trails.js'
import {timedStreet,timedStreetLimits,gateReady} from './challenge-entry.js'
import {savedVista} from './pockets.js'
import {carAt,cityScoring,validScore,boards} from './records.js'
import {cityProtocol} from './session.js'

// The maximum accepted step is two metres. Include the collection radius
// and both wrap edges in the row index, built only once per course.
const rows=Array.from({length:size/block},(_,i)=>gates.filter(g=>
  Math.abs(wrap(g.z-((i+.5)*block-half)))<=block*.5+10))
const notes=[50,57,65,72,76]
const scales=[57,60,64,69,72,76,81,84,88]
const radians=180/Math.PI
const flat=(p)=>!p.airborne&&!p.reverse&&p.impact<.1&&p.invulnerable<=0
const gateCount=id=>eventById[id].gates.length
const bit=i=>1<<i
const recorded=(match,seq,kind,value,adrenaline,sky)=>({adrenaline,sky,type:'cityEvent',v:cityScoring,version:cityProtocol,id:match.id,seq,kind,value})

// The visual markers use the same metre-wide apertures as this judge.
// All timing is fixed-step game time. Local scores are social and unranked.
export class CityChallenges{
  enabled=true
  seq=0
  pulses=new Float32Array(gates.length)
  pulseRevision=0
  markPulse(index){this.pulses[index]=this.now;this.pulseRevision++}
  touched=new Float32Array(gates.length)
  goal='glass'
  result=null
  status=''
  timer=0
  constructor(book,nick,enabled,play){
    this.book=book
    this.nick=nick
    this.enabled=enabled
    this.play=play
  }
  reset(game){
    const p=game.player
    game.line?.reset(p)
    this.now=game.time
    this.hits=game.hits
    this.landings=p.landings
    this.inFlight=p.airborne
    this.flightOK=false
    this.clearLines()
    this.chime=null
    this.keep=this.roofs=this.lyra=this.choir=this.seeds=this.seals=0
    this.parkedAt=null
    this.glass=false
    this.touched.fill(-100)
    this.pulses.fill(-100)
    this.pulseRevision++
    this.timer=this.resultUntil=0
    this.result=null
    if(!p.ridge&&savedVista(game.lastStop,game.lastVista)){this.goal=this.status=''}
    else this.target(game.lastStop)
  }
  clearLines(){
    this.trail=null
    this.crests=0
    this.slalom=this.drift=this.score=this.turn=this.lastDrift=0
    this.slalomAt=0
    this.pulse=this.pulseAt=0
  }
  toggle(game,on){
    this.enabled=on
    this.reset(game)
  }
  target(id){
    if(!Object.hasOwn(eventById,id))return
    this.goal=this.enabled?id:''
    this.status=timedStreet(id)?gateReady:eventById[id].help
    this.timer=this.now+3.1
  }
  focus(){
    const a=eventById[this.goal]
    if(!this.enabled||!a)return null
    if(a.trail)return a.trail.flags[this.trail===a.trail?this.crests:0]
    if(a.biome)return a.gates[this.chime?.id===a.id?this.chime.count:0]
    if(a.id==='lyra'&&this.lyra===7)return a
    if(a.id==='seeds'||a.id==='seals')return a.gates.find(g=>!(this[a.id]&bit(g.order)))??a.gates[0]
    if(a.id==='drift'&&this.drift)return a.gates[this.drift-1+this.turn]??a.gates[0]
    if(a.gates.length)return a.gates[this[a.id]||0]??a.gates[0]
    return a
  }
  hint(text,duration=1.5){
    this.status=text
    this.timer=this.now+duration
  }
  prize(id,title){
    const first=this.book.discover(id)
    this.hint((first?'✦ ':'')+title,2.4)
    this.play([62,69,74,81],.064,.083)
    if(this.goal===id)this.goal=''
  }
  podium(kind,name,value,local,car){
    const best=local&&kind==='jump'&&value>this.book.flight
    if(!this.book.put(kind,name,value,local,car))return
    if(local||this.now>this.resultUntil||!this.result?.local){
      this.result={kind,name,value,local,best}
      this.resultUntil=this.now+(local?4.7:3.1)
    }
  }
  post(game,kind,value,spot){
    if(!validScore(kind,value))return
    if(spot){
      this.book.discover(spot)
      if(this.goal===spot)this.goal=''
    }
    this.podium(kind,this.nick,value,true,carAt(game.player?.variant))
    if(!this.book.noobies)this.submitGlobal?.(kind,value,undefined,spot)
    this.play(kind==='flow'?[55,67,74]:kind==='drift'?[60,67,72,79]:[62,69,76],.064,.075)
    const m=game.match
    if(m?.city&&!this.book.noobies)m.send(recorded(m,++this.seq,kind,value,this.book.adrenaline,game.front?.rev))
  }
  receive(link,m,now,match){
    if(typeof m.adrenaline!=='boolean'||m.v!==cityScoring||!validScore(m.kind,m.value)||!Number.isSafeInteger(m.seq)||
      m.seq<1||m.seq<=(link.lastScore??0)||now-(link.lastEvent??-1000)<160)return
    link.lastEvent=now
    link.lastScore=m.seq
    // Rebuild using the admitted driver's seat. A host with challenges off
    // still relays clean packets to other drivers. No local UI or writes.
    if(match.host&&match.extras.length)match.send({...recorded(match,m.seq,m.kind,m.value,m.adrenaline,m.sky),via:link.remoteSeat},link.remoteSeat)
    if(this.enabled&&!this.book.noobies&&m.adrenaline===this.book.adrenaline)this.podium(m.kind,link.friend.nick,m.value,false,carAt(link.friend.variant))
  }
  tick(game,x,z,dt){
    if(!this.enabled)return
    const p=game.player,t=this.now=game.time
    if(game.settle){
      if(p.v>16||p.airborne){
        this.hint('Slow below 58 km/h to rearm records',.25)
        return
      }
      game.settle=false
      this.reset(game)
    }
    const dx=wrap(p.x-x),dz=wrap(p.z-z)
    if(dx*dx+dz*dz>4){this.reset(game);return}
    if(game.hits!==this.hits){
      this.hits=game.hits
      if(this.pulse||this.slalom||this.score)this.hint(this.pulse||this.slalom?'Contact · Return to gate 1':'Impact · Run reset',2.4)
      this.clearLines()
      this.chime=null
      this.flightOK=this.glass=false
      this.keep=this.roofs=this.lyra=0
    }
    if(p.altitude>=13.9&&!p.airborne&&p.x>394&&p.x<446&&p.z>140&&p.z<220&&(this.goal==='deck'||!this.book.found.has('deck')))this.prize('deck','Prism Parking · Rooftop')
    if(this.pulse&&t-this.pulseAt>timedStreetLimits.pulse){this.pulse=0;this.hint('Time expired · Return to gate 1',2.4)}
    if(this.slalom&&t-this.slalomAt>timedStreetLimits.slalom){this.slalom=0;this.hint('Time expired · Return to gate 1',2.4)}
    if(this.score&&t-this.lastDrift>7)this.bank(game)
    if(p.airborne!==this.inFlight){
      this.inFlight=p.airborne
      if(p.airborne)this.flightOK=!p.impact&&p.launch&&p.launch!=='Drop'
    }
    if(p.landings!==this.landings){
      this.landings=p.landings
      if(this.flightOK&&p.impact===0&&p.flight>=.25&&p.flightLength>=8){
        this.post(game,'jump',Math.round(p.flightLength*10),p.launch==='Long jump'?'long':p.launch==='Sunrise'?'sunrise':null)
        if(p.launch==='Moonshot'&&this.lyra===7)this.prize('lyra','Lantern run · Seven flames')
      }
      this.flightOK=false
    }
    if(Math.abs(wrap(p.x-glass.x))<9&&p.altitude>=8.35&&p.altitude<23.6&&z>=glass.z+glass.d*.5&&p.z<glass.z+glass.d*.5&&!p.impact)this.glass=true
    if(this.glass&&z>=glass.z-glass.d*.5&&p.z<glass.z-glass.d*.5){
      if(Math.abs(p.x-glass.x)<10&&p.altitude>8.3&&!p.impact)this.prize('glass','Through the glass')
      this.glass=false
    }
    const slab=game.ground.structure
    if(slab?.kind==='roof'&&!p.airborne&&p.mz<0&&!p.impact){
      const n=slab.stage
      if(n===this.roofs+1){
        this.roofs=n
        if(n===3)this.prize('roofs','Three rooftops · Clean line')
        else this.hint(`Rooftops · ${n}/3`)
      }
    }
    if(this.roofs&&Math.abs(wrap(p.x-roofLane))>36)this.roofs=0
    // Meeting lots are saved as discoveries as soon as the driver parks.
    // Nearby stationary players can earn the same mark by driving there.
    if(p.v<.7&&!p.airborne&&(!game.daily||game.daily.status==='done'||game.daily.status==='failed')){
      const meet=meetSpots.find(m=>distance(p.x,p.z,m.x,m.z)<12)
      if(!meet)this.parkedAt=null
      else if(this.parkedAt?.id!==meet.id)this.parkedAt={id:meet.id,at:t}
      else if(t-this.parkedAt.at>1.3&&!this.book.found.has(meet.id))this.prize(meet.id,meet.title+' · Checked in')
    }else this.parkedAt=null
    if(Math.abs(dx)+Math.abs(dz)<1e-7)return
    const trail=trailAt(p.x,p.z)
    if(this.trail&&this.trail!==trail){this.trail=null;this.crests=0}
    if(trail&&dz<0){
      const i=Math.floor((trail.z-p.z)/block),flag=trail.flags[i]
      if(flag&&z>=flag.z&&p.z<flag.z&&(i===0||this.trail===trail&&i===this.crests)){
        if(Math.abs(x+dx*((flag.z-z)/dz)-flag.x)>7.7||p.impact||p.reverse||p.v<4){
          if(this.crests)this.hint('Missed crest · Retry '+trail.title)
          this.trail=null
          this.crests=0
        }else{
          this.goal=trail.id
          this.trail=trail
          this.crests=i+1
          p.tank=Math.min(1,p.tank+(p.airborne?.26:.14))
          if(p.tank>=.18)p.empty=false
          if(this.crests===trail.flags.length){
            this.prize(trail.id,trail.title+' · Clean sweep')
            this.trail=null
            this.crests=0
          }else{
            this.hint(this.crests+'/'+trail.flags.length+(p.airborne?' · Flight +26%':' · Nitro +14%'),1.2)
            this.play([scales[i],scales[i]+12],.063,.043)
          }
        }
      }
    }
    for(const g of rows[Math.floor((wrap(p.z)+half)/block)]){
      const id=g.event
      const diff=wrap(g.z-z)
      if(id==='seeds'||id==='seals'){
        if(Math.abs(diff)<8&&distance(p.x,p.z,g.x,g.z)<g.width*.5&&flat(p))this.collect(g)
        continue
      }
      if(!dz||(dz<0?diff>0||diff<=dz:diff<0||diff>=dz))continue
      const fraction=diff/dz
      const offset=wrap(x-g.x+dx*fraction)
      const passed=Math.abs(offset)<=g.width*.5
      if(id==='slalom'&&this.slalom===g.order&&this.slalom>0&&dz<0&&!passed){
        this.slalom=0
        this.hint('Missed gate · Return to gate 1',2.4)
      }
      if(id==='pulse'&&this.pulse>0&&this.pulse===g.order&&dz<0&&!passed){
        this.pulse=0
        this.hint('Missed gate · Return to gate 1',2.4)
      }
      const eligible=id==='pulse'?p.airY<4.2&&!p.reverse&&p.impact<.1:flat(p)
      if(!passed||!eligible||t-this.touched[g.index]<1.1)continue
      this.touched[g.index]=t
      this.cross(game,g,dz<0?1:-1,t-dt*(1-fraction),offset)
    }
  }
  collect(g){
    const id=g.event
    if(this[id]&bit(g.order))return
    if(!this.keep||id!=='seals')this.goal=id
    this[id]|=bit(g.order)
    this.markPulse(g.index)
    const count=gateCount(id)
    if(this[id]===(1<<count)-1){
      this.prize(id,id==='seals'?'Black sun · Eclipse awakened':'Moon garden · Full bloom')
    }else{
      const n=this[id].toString(2).split('1').length-1
      this.play([scales[n],scales[n]+7],.07,.08)
      this.hint(`${id==='seals'?'Eclipse seals':'Moon seeds'} · ${n}/${count}`)
    }
  }
  cross(game,g,dir,t,offset){
    const {event:id,order:i}=g,p=game.player
    const area=eventById[id]?.biome
    if(area){
      if(dir<0||p.v<3||(i>0&&(this.chime?.id!==id||this.chime.count!==i)))return
      this.chime={id,count:i+1}
      this.goal=id
      this.play([area.notes[i],area.notes[i]+12],.073,.04)
      if(i===2){
        this.prize(id,area.title+' · Harmony')
        this.chime=null
        p.tank=Math.min(1,p.tank+.3)
        p.empty=false
      }else this.hint(area.title+' · '+(i+1)+'/3',1.2)
    }else if(id==='pulse'||id==='slalom'){
      if(dir<0||p.v<(id==='pulse'?4:1)){
        if(!i&&!this[id]&&this.goal===id)this.hint(dir<0?'Wrong direction · Cross gate 1 northbound':'Too slow · Build speed before gate 1',2.4)
        return
      }
      if(i&&i!==this[id])return
      if(!i)this[id+'At']=t
      this.goal=id
      this[id]=i+1
      if(id==='pulse'){
        const clean=Math.abs(offset)<g.width*.29
        p.tank=Math.min(1,p.tank+(clean ? .18 : .09))
        if(p.tank>=.18)p.empty=false
        if(this.pulse<gateCount(id)){
          this.hint(clean?'Clean gate · +18% nitro':'+9% nitro',.85)
          this.play([scales[i%scales.length]],.081)
        }
      }else if(this.slalom<gateCount(id))this.play([scales[i]],.054)
      if(this[id]===gateCount(id)){
        const ms=Math.round((t-this[id+'At'])*1000)
        this.post(game,id,ms,id)
        this[id]=0
        this.hint(eventById[id].title+' finished · '+boards[id].format(ms),3.1)
      }
    }else if(id==='drift'){
      const degrees=Math.abs(p.slip)*radians
      if(degrees<10||degrees>72||p.v<9||Math.abs(p.mz)<6){
        if(this.score)this.bank(game)
        this.hint(degrees<10?'Slide at 10° or more':'Hold the line above 33 km/h')
        return
      }
      if(this.score&&(this.turn!==dir||i!==this.drift-1+dir))this.bank(game)
      const addition=Math.round(Math.min(55,degrees)*clamp(p.v,9,80)*(1-.55*Math.abs(offset)/g.width))
      this.score+=addition
      this.lastDrift=t
      this.goal=id
      this.drift=i+1
      this.turn=dir
      this.hint(`${Math.round(degrees)}° · +${addition} · ${boards.drift.format(this.score)}`,2)
      if(!eventById.drift.gates[i+dir])this.bank(game)
      else this.play([60+i*3,67+i*3],.056,.04)
    }else if(id==='keep'){
      if(dir<0||i>0&&i!==this.keep)return
      this.keep=i+1
      this.goal=id
      this.markPulse(g.index)
      const bell=[45,52,59,64,62,69,76][i]
      this.play([bell,bell+12,bell+19],.059,.063)
      if(this.keep===gateCount(id)){
        this.prize('keep','Drowned Court · Seven bells')
        this.keep=0
      }else this.hint(`Seven bells · ${this.keep}/7`,.93)
    }else if(id==='choir'||id==='lyra'){
      if(dir<0||(i&&i!==this[id]))return
      this.goal=id
      this[id]=i+1
      this.play([id==='choir'?notes[i]:scales[i]],.1)
      this.hint(id==='choir'?`Abyss Choir · ${i+1}/5`:`Lantern run · ${i+1}/7`)
      if(id==='choir'&&i===4){this.prize('choir','Abyss Choir · Chord complete');this.choir=0}
    }else{
      if(p.v<10/3.6||Math.abs(p.mz)<p.v*.5)return
      this.post(game,'radar',Math.round(p.v*36),id)
      this.hint(eventById[id].title)
    }
    this.markPulse(g.index)
  }
  bank(game){
    this.post(game,'drift',this.score,'drift')
    this.score=this.drift=this.turn=0
  }
}
