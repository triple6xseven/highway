import fs from 'node:fs';
import {snapshot,readPose,CityMatch,moveCityDriver,cityProtocol} from '../../../../../src/city/session.js';
import {RoomProbes,posePeerRtt,cityMotionRtt} from '../../../../../src/room-latency.js';
let seed=127;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const keys=['x','z','altitude','azimuth','mx','mz','slip','steer','pitch','roll','airPitch','airY','strut','airV','brake','nitro','impact','afterglow','tumbleRoll','tumblePitch'];
const ranges=[[-1080,1080],[-1080,1080],[-15,205],[-3.15,3.15],[-145,145],[-145,145],[-3.15,3.15],[-1,1],[-.8,.8],[-.8,.8],[-1,1],[0,140],[-.14,.09],[-110,110],[0,1],[0,1],[0,1],[0,1],[-Math.PI,Math.PI],[-Math.PI,Math.PI]];
const pose=()=>{const p=Object.fromEntries(keys.map((k,i)=>[k,ranges[i][0]+random()*(ranges[i][1]-ranges[i][0])]));p.adrenaline=random()<.5;return p};
const basic=p=>Object.fromEntries([...keys,'adrenaline'].map(k=>[k,p[k]??0]));
const cases=[];
for(let i=0;i<1000;i++){
 const p=pose(),parked=i%3===0,words=snapshot(p,parked),decoded=readPose(words);
 if(decoded)cases.push({p:basic(p),parked,words,decoded:basic(decoded)});
}
let now=0;
Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true});
const id=567890,peer={multi:false,primary:1,send:()=>true};
const match=new CityMatch(id,{},true,{},0,peer,new Map(),false,()=>62,undefined,()=>91);
let received=[];
const local=basic({x:4,z:5,altitude:9,azimuth:0,adrenaline:false});
for(let i=0;i<120;i++){
 now=i*50+10;let p=basic({x:(i<60?1078+i*.27:-1065+(i-60)*.25),z:10+i*.48,altitude:9+i*.01,azimuth:i%50<25?3.12:-3.12,mx:5,mz:9,slip:i%2?.1:-.1,steer:.3,brake:.5,nitro:.4,airY:0,tumbleRoll:i%30===0?.8:0,tumblePitch:.01,adrenaline:i%2===0});
 if(p.x>1080)p.x-=2160;
 const packet={type:'cityPose',id,version:cityProtocol,car:snapshot(p),seq:i+1,warp:i>=60?1:0,halo:(1+Math.floor(i/30))*1024+Math.max(1,900-(i%30)*50),tread:0};
 match.receiveCity(packet,1,{city:true,time:0,player:local});
 for(const step of [0,1,2,18]){
  now=i*50+10+step;
  moveCityDriver(match,local,1/120,now);
  received.push({packet:step===0?JSON.stringify(packet):null,now,dt:1/120,pose:basic(match.remote),s:match.remoteDistance,gap:match.gap,fx:match.remote.recoveryFx??0});
 }
}
let r=new RoomProbes(),probes=[];
function push(op){let o={...op};
 switch(op.kind){case 'foreground':r.foreground(op.now);break;case 'issue':r.issue(op.t);break;case 'reply':r.reply(op.seat,op.t,op.clock,op.now);break;case 'drop':r.drop(op.seat);break;case 'heard':r.heard(op.seat,op.now);break;}
 o.peer=posePeerRtt(r.samples,op.seat??0,true,op.now);o.motion=cityMotionRtt(r.samples,op.seat??0,true,op.now);
 o.delay=r.startDelay(op.now+1900,op.now);o.quiet=r.quiet([1,2,3],op.now);probes.push(o);
}
push({kind:'foreground',now:0});
for(let i=1;i<=60;i++){
 const t=i*3000,seat=i%4,ms=i%7===0?1200:20+i%30;
 push({kind:'issue',t,now:t,seat});push({kind:'reply',seat,t,clock:t+ms/2+100,now:t+ms});
 push({kind:'heard',seat,now:t+ms});if(i%10===0)push({kind:'drop',seat,now:t+ms+1});
}
push({kind:'foreground',now:200000});push({kind:'reply',seat:0,t:180000,clock:180500,now:200001});
fs.writeFileSync(process.argv[2],JSON.stringify({cases,received,probes,local}));
console.log('ORIGINAL_CITY_NETWORK_PASS',cases.length,received.length,probes.length);
