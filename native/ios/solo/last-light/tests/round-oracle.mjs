import fs from 'node:fs';
import {street,elevation,ramps} from '../../../../../src/city/atlas.js';
import {insideSolid} from '../../../../../src/city/blocks.js';
import {contactsAt} from '../../../../../src/city/street-plan.js';
const source=new URL('../../../../../src/city/light-course.js',import.meta.url),heatURL=new URL('../../../../../src/city/light-heat.js',import.meta.url);
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const absolute=(s,url)=>s.replace(/from '\.\/([^']+)'/g,(_m,p)=>"from '"+new URL(p,url).href+"'");
let sites=[];
globalThis.__recordLightSite=(id,x,z,dist)=>{
 const solid=dist>=6.4&&dist<=14.2&&insideSolid(x,elevation(x,z)+.7,z,1.96);
 const prop=dist>=6.4&&dist<=14.2&&!solid&&contactsAt(x,z).some(o=>{const radius=1.84+(o.radius??o.w);return (x-o.x)**2+(z-o.z)**2<radius*radius});
 const ramp=dist>=6.4&&dist<=14.2&&!solid&&!prop&&ramps.some(r=>Math.abs(x-r.x)<r.w*.5+2&&Math.abs(z-r.z-(r.dir??1)*r.d*.5)<r.d*.5+2);
 sites.push({id,x,z,site:{streetDistance:dist,insideSolid:!!solid,propBlocked:!!prop,rampBlocked:!!ramp}});
};
let actual=absolute(fs.readFileSync(source,'utf8'),source);
const hook='    const dist=street(x,z)';
if(actual.split(hook).length!==2)throw Error('original geometry hook changed');
const coursePath=data(actual.replace(hook,hook+'\n    globalThis.__recordLightSite(p.id,x,z,dist)'));
const heatPath=data(absolute(fs.readFileSync(heatURL,'utf8').replace("from './light-course.js'","from '"+coursePath+"'"),heatURL));
const roundURL=new URL('../../../../../src/city/last-light.js',import.meta.url);
const {LastLight}=await import(data(absolute(fs.readFileSync(roundURL,'utf8').replace("from './light-heat.js'","from '"+heatPath+"'"),roundURL)));
const {lightCue,lightEntry}=await import('../../../../../src/city/light-cue.js');
const snapshot=h=>({phase:h.phase,elapsed:h.elapsed,alive:h.alive,revision:h.revision,ringX:h.ring.x,ringZ:h.ring.z,radius:h.ring.radius,finish:h.finish?.id??null,cells:h.cells.map(q=>q.id),cars:h.cars.map(p=>({id:p.id,x:p.x,z:p.z,azimuth:p.azimuth,v:p.v,charge:p.charge,rank:p.rank,place:p.place,pickups:p.pickups,wins:p.wins,out:p.out,pairTarget:p.pair?.target?.id??null}))});
let trials=[],total=0,cues=0,queries=0;
for(const scenario of [{seed:55,bots:true,kind:'park'},{seed:901,bots:true,kind:'drive'},{seed:49,bots:false,kind:'park'},{seed:770,bots:false,kind:'cells'},{seed:12,bots:true,kind:'warp'},{seed:89,bots:false,kind:'escape'}]){
 let seed=scenario.seed;
 const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const a=new LastLight(rng),rows=[];
 const g={arena:a,player:{x:0,z:0,azimuth:0,altitude:0,ridge:false,prototype:false,tank:0,empty:true},time:0,warps:0,match:null,travel(_name,_index,p){Object.assign(this.player,p,{altitude:elevation(p.x,p.z)});this.warps++},events:{reset(){},timer:0},line:{reset(){}}};
 if(!a.enter(g,true,scenario.bots)||!a.entered||a.hold)throw Error('original entry failed');
 const getObs=()=>({point:{x:g.player.x,z:g.player.z},azimuth:g.player.azimuth,altitude:g.player.altitude,groundHeight:elevation(g.player.x,g.player.z),warp:g.warps,ridge:false,prototype:false,away:false});
 const start=getObs();
 let x=start.point.x,z=start.point.z,previousPhase=a.phase;
 for(let tick=1;tick<=28000&&a.phase;tick++){
  const t=tick/120;g.time=t;
  if(scenario.kind==='drive'){x=-3+Math.sin(t*.23)*35;z=-104-Math.min(390,t*12);}
  if(scenario.kind==='escape'){x=-3+Math.min(1030,t*25);z=-104;}
  if(scenario.kind==='cells'&&a.heat){const goal=a.heat.finish??a.heat.cells[0];if(goal){const dx=goal.x-x,dz=goal.z-z,d=Math.hypot(dx,dz),step=Math.min(.25,d);if(d>0){x+=step*dx/d;z+=step*dz/d;}}}
  g.player.x=x;g.player.z=z;g.player.azimuth=Math.sin(t*.1)*.8;g.player.altitude=elevation(x,z);
  if(scenario.kind==='warp'&&tick===480)g.warps++;
  let observation=getObs(),honk=(scenario.kind==='drive'&&tick%240===0&&a.phase==='run'&&a.entered);
  if(honk)a.honk(0);
  sites=[];g.player.tank=0;g.player.empty=true;
  const before=a.entered;
  a.update(g,t*1000);
  const release=before&&!a.entered,retired=previousPhase!==''&&!a.phase;
  previousPhase=a.phase;
  let cue=null,nav=null,readout=null;
  // Different IEEE representations of t*120 at an exact integer ceil
  // are irrelevant to the frame lifecycle. Probe mid-second text, plus
  // transition payloads separately, with actual original UI functions.
  if(a.active&&tick%23===11){
    const target=a.navigation(g.player);
    if(target)nav={kind:target===a.heat.ring?'ring':target===a.goal?'goal':'cell',point:{x:target.x,z:target.z},id:target.id??null};
    cue=lightCue(g,target);cue.info=cue.info.replace('⚑ ','');
    readout=snapshot(a.heat);cues++;
  }
  rows.push({observation,honk,sites,refill:g.player.tank,release,retired,phase:a.phase,active:!!a.active,cue,nav,readout,result:a.result??null});
  total++;queries+=sites.length;
 }
 trials.push({...scenario,start,rows});
 console.log('ORIGINAL_ROUND_SCENARIO',scenario.kind,scenario.bots,rows.length,a.phase||'retired');
}
fs.writeFileSync(process.argv[2]+'/round.json',JSON.stringify({trials}));
console.log('ORIGINAL_ROUND_PASS',total,'cueSamples',cues,'geometry',queries);
