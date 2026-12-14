import {angle,clamp,wrap} from './atlas.js'

// Street lines have no fixed markers. The wheels recharge the exit motor
// even with the score HUD disabled. Posting a result is strictly optional.
export class StreetLine{
  constructor(){this.clear()}
  clear(){
    this.points=this.distance=this.leg=this.time=this.links=this.bend=this.ready=0
    this.side=this.last=this.deadline=this.reward=this.lastHeading=this.lastAward=0
    this.charged=this.surge=false
    this.pressed=false
  }
  reset(p){
    this.clear()
    p.afterglow=0
    if(p.dynamics)p.dynamics.breakaway=0
  }
  tick(game,dt,command,x,z){
    const p=game.player,t=game.time
    const events=game.events?.enabled&&!game.settle?game.events:null
    const hot=p.adrenaline
    const speed=p.v,slip=Math.abs(p.slip)
    const ds=Math.hypot(wrap(p.x-x),wrap(p.z-z))
    if(p.impact>.02||p.invulnerable>0||p.reverse||ds>2||game.settle){
      this.reset(p)
      return
    }
    const pressed=!!command.nitro
    const tap=pressed&&!this.pressed
    this.pressed=pressed
    this.ready=Math.max(0,this.ready-dt)
    p.afterglow=Math.max(0,p.afterglow-dt/1.14)
    // Keep a moving window for a clean, deliberate exit. Holding nitro
    // through every corner cannot automatically fire the second stage.
    if(this.ready&&tap&&hot&&!p.airborne&&p.tank>.025&&!command.brake&&speed>9&&slip<.19){
      p.afterglow=1
      this.ready=0
      this.surge=true
      this.reward=t+1.06
      this.points+=135
      events?.play([57,69,76,81],.064,.042)
    }
    if(this.time&&(slip>1.31||speed<5||p.airborne&&p.flight>.34)){
      this.clear()
      return
    }
    if(!p.airborne&&speed>10&&slip>.181&&slip<1.17&&ds>.049){
      const side=Math.sign(p.slip)
      if(!this.time){
        this.startX=x;this.startZ=z
        this.lastHeading=p.heading
        this.side=side
      }
      if(side!==this.side){
        this.side=side
        this.leg=this.bend=0
        this.charged=false
      }
      this.leg+=ds
      this.bend+=Math.abs(angle(p.heading-this.lastHeading))
      this.lastHeading=p.heading
      this.ready=0
      // Stop paying for a circular skid or a stationary burnout. A new
      // link needs both a genuine opposite slide and forward travel.
      if(this.bend>3.64){this.clear();return}
      if(this.leg>5.5&&this.last!==side){
        const moved=Math.hypot(wrap(p.x-this.startX),wrap(p.z-this.startZ))
        if(this.last&&moved>=13&&t-this.lastAward>.52){
          this.links=Math.min(8,this.links+1)
          this.points+=90+this.links*35
          this.surge=false;this.reward=t+.8
          events?.play([60+this.links,67+this.links],.056,.048)
        }
        this.startX=x;this.startZ=z
        this.lastAward=t
        this.last=side
      }
      this.deadline=t+1.34
      this.distance+=ds
      this.time+=dt
      this.points+=ds*(1+Math.min(slip,.79)*4.1)*(.78+clamp(speed/55,.12,1))*(1+.25*this.links)
      if(hot&&this.leg>=9&&this.time>.36){
        this.charged=true
        if(!pressed)p.tank=Math.min(1,p.tank+.13*dt)
      }
    }else if(this.time){
      if(this.charged&&slip<.145&&speed>9&&!p.airborne){
        this.charged=false
        this.ready=.87
        events?.play([71,78],.038,.052)
      }
      if(t>this.deadline){
        if(this.time>.6&&this.distance>=15&&!p.airborne&&slip<.18){
          const value=Math.min(999999,Math.round(this.points))
          if(events&&value>=85){
            events.post(game,'flow',value)
            game.score=Math.max(game.score,value)
          }
        }
        this.clear()
      }
    }
  }
}
