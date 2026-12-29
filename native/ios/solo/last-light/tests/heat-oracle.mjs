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
const {LightHeat,observeDriver}=await import(data(absolute(fs.readFileSync(heatURL,'utf8').replace("from './light-course.js'","from '"+coursePath+"'"),heatURL)));
const snapshot=h=>({phase:h.phase,elapsed:h.elapsed,alive:h.alive,revision:h.revision,ringX:h.ring.x,ringZ:h.ring.z,radius:h.ring.radius,finish:h.finish?.id??null,cells:h.cells.map(q=>q.id),cars:h.cars.map(p=>({id:p.id,x:p.x,z:p.z,azimuth:p.azimuth,v:p.v,charge:p.charge,rank:p.rank,place:p.place,pickups:p.pickups,wins:p.wins,out:p.out,pairTarget:p.pair?.target?.id??null}))});
let trials=[],total=0,queries=0;
for(const scenario of [{seed:55,bots:true,kind:'park'},{seed:901,bots:true,kind:'drive'},{seed:49,bots:false,kind:'park'},{seed:770,bots:false,kind:'cells'},{seed:12,bots:true,kind:'warp'}]){
 let seed=scenario.seed;
 const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const h=new LightHeat(1,rng,scenario.bots),initial=snapshot(h),rows=[];
 let x=-3,z=-104;
 for(let i=0;i<6500&&h.phase!=='done';i++){
  const t=i/30;
  if(scenario.kind==='drive'){x=-3+Math.sin(t*.23)*35;z=-104-Math.min(390,t*12);}
  if(scenario.kind==='cells'){
   const goal=h.finish??h.cells[0];
   if(goal){const dx=goal.x-x,dz=goal.z-z,d=Math.hypot(dx,dz),step=Math.min(1,d);if(d>0){x+=step*dx/d;z+=step*dz/d;}}
  }
  const altitude=elevation(x,z),azimuth=Math.sin(t*.1)*.8,warp=scenario.kind==='warp'&&i>=120?1:0;
  let observation={point:{x,z},azimuth,altitude,groundHeight:altitude,warp,ridge:false,prototype:false,away:false};
  const g={player:{x,z,azimuth,altitude,ridge:false,prototype:false},warps:warp,match:null};
  sites=[];
  let previous=h.revision,challenge=false,accepted=false;
  if(scenario.kind==='drive'&&i%60===0){challenge=true;accepted=h.challenge(0);}
  h.advance(1/30,(p,heat)=>observeDriver(g,heat,p,t*1000));
  const result=(i%15===0||h.revision!==previous||h.phase==='done')?snapshot(h):null;
  rows.push({observation,sites,result,challenge,accepted});
  total++;queries+=sites.length;
 }
 trials.push({...scenario,initial,rows});
 console.log('ORIGINAL_HEAT_SCENARIO',scenario.kind,scenario.bots,rows.length,h.phase,h.revision,h.cars.map(p=>[p.id,p.place,p.out,p.pickups,p.wins]));
}
fs.writeFileSync(process.argv[2]+'/heat.json',JSON.stringify({trials}));
console.log('ORIGINAL_HEAT_PASS',total,'geometry',queries);
