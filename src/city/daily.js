import {eventById,wrap} from './atlas.js'

const dayMs=86400000
const schedule=[
  ['pulse','Pink Circuit',5],['choir','Reef Relay',4],['slalom','Signal Sprint',5],
  ['keep','Midnight Bells',4],['keep','Drowned Court Dash',5],['pulse','Helios Dash',6],
  ['slalom','Neon Switchback',6]
]
export function dailyRide(now=Date.now()){
  const day=Math.floor(now/dayMs)
  const [spot,title,count]=schedule[((day%7)+7)%7]
  return {day,spot,title,gates:eventById[spot].gates.slice(0,count)}
}

const validTime=ms=>Number.isSafeInteger(ms)&&ms>500&&ms<=55000
export function dailyBook(storage,noobies=false){
  const key='highway.city.daily.1'+(noobies?'.noobies':''),capacity=14
  let rows=[]
  function refresh(){
    try{
      const raw=storage?.getItem(key)
      const parsed=typeof raw==='string'&&raw.length<4096?JSON.parse(raw):null
      if(!Array.isArray(parsed))return
      // Retain the recent storage order but never replace a faster time.
      const merged=new Map()
      for(const row of [...parsed,...rows]){
        if(!Array.isArray(row)||!Number.isSafeInteger(row[0])||!validTime(row[1]))continue
        const [day,ms]=row,best=merged.get(day)
        if(best!==undefined)merged.set(day,Math.min(best,ms))
        else if(merged.size<capacity)merged.set(day,ms)
      }
      rows=[...merged]
    }catch{}
  }
  const timeFor=day=>rows.find(row=>row[0]===day)?.[1]??null
  return {
    best(day){refresh();return timeFor(day)},
    record(day,ms){
      if(!Number.isSafeInteger(day)||!validTime(ms))return false
      refresh()
      const best=timeFor(day)
      if(best!=null&&best<=ms)return false
      rows=[[day,ms],...rows.filter(row=>row[0]!==day)].slice(0,capacity)
      try{storage?.setItem(key,JSON.stringify(rows))}catch{}
      return true
    }
  }
}

export class DailyAttempt{
  next=0
  started=null
  status='ready'
  finishedAt=-Infinity
  elapsed=0
  constructor(route,game,book,submit){
    this.submit=submit
    this.route=route
    this.book=book
    this.hits=game.hits
    this.warps=game.warps
    this.armAt=game.time
  }
  get target(){return this.route.gates[this.next]}
  fail(now,reason){
    if(this.status==='done'||this.status==='failed')return
    this.status='failed'
    this.reason=reason
    this.finishedAt=now
  }
  tick(game,x,z,dt){
    if(this.status==='done'||this.status==='failed')return
    const time=game.time,p=game.player
    if(game.warps!==this.warps){this.fail(time,'Route changed');return}
    if(game.hits!==this.hits){this.fail(time,'Contact');return}
    if(this.started!==null){
      this.elapsed=time-this.started
      if(this.elapsed>55){this.fail(time,'Time expired');return}
    }else if(time-this.armAt>90){this.fail(time,'Start missed');return}
    const dz=wrap(p.z-z)
    if(dz>=0)return
    const target=this.target
    const offset=wrap(target.z-z)
    if(offset>0||offset<=dz)return
    const fraction=offset/dz
    const crossing=time-dt*(1-fraction)
    const lateral=wrap(x-target.x+wrap(p.x-x)*fraction)
    if(Math.abs(lateral)>target.width*.5||p.airY>4.2||p.v<2.5||p.reverse){
      this.fail(time,'Missed gate')
      return
    }
    if(this.started===null){this.started=crossing;this.status='running'}
    this.next++
    this.elapsed=crossing-this.started
    if(this.next===this.route.gates.length){
      const ms=Math.round(this.elapsed*1000)
      this.status='done'
      this.finishedAt=time
      this.record=ms>500&&this.book.record(this.route.day,ms)
      if(ms>500&&ms<=55000)this.submit?.(ms,this.route.day)
    }
  }
}
