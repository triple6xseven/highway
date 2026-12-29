import fs from 'node:fs';
import {lightStreets,nearest,echoDrive} from '../../../../../src/city/light-course.js';
import {street,elevation,ramps} from '../../../../../src/city/atlas.js';
import {insideSolid} from '../../../../../src/city/blocks.js';
import {contactsAt} from '../../../../../src/city/street-plan.js';
const nodes=lightStreets(),out=process.argv[2];fs.mkdirSync(out,{recursive:true});
const graph=nodes.map(n=>({id:n.id,x:n.x,z:n.z,links:n.links.map(q=>q.id)}));
fs.writeFileSync(out+'/NativeLightNodes.generated.swift','// Generated from original lightStreets() BFS; preserve link order.\nimport Foundation\nextension NativeLightNodes {\n    static let original:[LightNode] = [\n'+nodes.map(q=>'        .init(id:'+q.id+',x:'+q.x+',z:'+q.z+',links:['+q.links.map(x=>x.id).join(',')+']),').join('\n')+'\n    ]\n}\n');
let seed=55;
const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const nearestTests=Array.from({length:500},(_,i)=>{const x=i%3===0?(Math.round(rng()*16)-8)*120+60:(rng()-.5)*2500,z=(rng()-.5)*2500;return {x,z,node:nearest({x,z}).id}});
const state=p=>({id:p.id,x:p.x,z:p.z,azimuth:p.azimuth,v:p.v,pace:p.pace,rank:p.rank,paired:!!p.pair,next:p.next.id,prev:p.prev.id,
 approach:p.approach?.id,required:p.required,then:p.then?.id,lastJunction:p.lastJunction?.id,olderJunction:p.olderJunction?.id,checked:p.checked?.id,turnaround:p.turnaround,
 cut:p.cut?{...p.cut,exit:p.cut.exit.id}:null});
function geometry(x,z){
 const dist=street(x,z);
 const solid=dist>=6.4&&dist<=14.2&&insideSolid(x,elevation(x,z)+.7,z,1.96);
 const prop=dist>=6.4&&dist<=14.2&&!solid&&contactsAt(x,z).some(o=>{const radius=1.84+(o.radius??o.w);return (x-o.x)**2+(z-o.z)**2<radius*radius});
 const ramp=dist>=6.4&&dist<=14.2&&!solid&&!prop&&ramps.some(r=>Math.abs(x-r.x)<r.w*.5+2&&Math.abs(z-r.z-(r.dir??1)*r.d*.5)<r.d*.5+2);
 return {streetDistance:dist,insideSolid:!!solid,propBlocked:!!prop,rampBlocked:!!ramp};
}
// Exercise the real private source route function, exported only from
// the ephemeral test module. The unchanged authored graph is rebuilt there.
const modURL=new URL('../../../../../src/city/light-course.js',import.meta.url);
const actual=fs.readFileSync(modURL,'utf8').replace(/from '\.\/([^']+)'/g,(_m,p)=>"from '"+new URL(p,modURL).href+"'");
const privateRoute=await import('data:text/javascript;base64,'+Buffer.from(actual+'\nexport {nextHop};\n').toString('base64'));
const maze=privateRoute.lightStreets(),hops=[];
for(const to of maze)for(const from of maze)for(const required of [false,true]){
 const links=from.links,id=4+(from.id+to.id)%9,prev=links[(from.id+to.id)%links.length],lastJunction=links[(from.id+to.id+1)%links.length],olderJunction=links[(from.id+to.id+2)%links.length];
 hops.push(privateRoute.nextHop({id,prev,lastJunction,olderJunction},from,to,required).id);
}
let trails=[],cuts=0,attempts=0,decisions=0;
for(let bot=0;bot<10;bot++){
 let start=nodes[Math.floor(rng()*nodes.length)],next=start.links[Math.floor(rng()*start.links.length)];
 let p={id:4+bot,x:start.x,z:start.z,azimuth:Math.atan2(next.x-start.x,start.z-next.z),v:18,pace:20.7+rng()*5.8,rank:1+bot%5,next,prev:start,pair:bot%2===0?{}:null};
 const initial=state(p),rows=[];
 let target=nodes[Math.floor(rng()*nodes.length)],required=bot%2===0;
 for(let i=0;i<2400;i++){
   if(i%300===0){target=nodes[Math.floor(rng()*nodes.length)];required=(i/300+bot)%3===0}
   const before=state(p),dt=1/120;
   echoDrive(p,target,dt,required);
   const after=state(p);let sites=[];
   if(after.checked!==undefined&&after.checked!==before.checked&&p.then){
     attempts++;
     const n=nodes[after.checked],q=p.then,ax=before.x-n.x,az=before.z-n.z,bx=(q.x-n.x)*.45,bz=(q.z-n.z)*.45;
     for(let j=8;j<=40;j++){
       const t=j/48,s=1-t,x=n.x+ax*s*s+bx*t*t,z=n.z+az*s*s+bz*t*t,g=geometry(x,z);
       sites.push({x,z,...g});
       if(g.streetDistance>=6.4&&(g.streetDistance>14.2||g.insideSolid||g.propBlocked||g.rampBlocked))break;
     }
     if(p.cut)cuts++;
   }
   if(before.next!==after.next)decisions++;
   rows.push({target:target.id,required,dt,after,sites});
 }
 trails.push({initial,rows});
}
fs.writeFileSync(out+'/oracle.json',JSON.stringify({graph,nearestTests,trails,attempts,cuts,decisions,hops}));
console.log('ORIGINAL_LIGHT_COURSE_PASS',graph.length,graph.reduce((a,b)=>a+b.links.length,0),'hopChoices',hops.length,'ticks',24000,'attempts',attempts,'cuts',cuts,'junctionChanges',decisions);
