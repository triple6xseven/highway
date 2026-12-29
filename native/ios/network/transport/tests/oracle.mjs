import fs from 'node:fs';
import {Bridge} from '../../../../../src/link/bridge.js';
let now=0,timer,seq=0;
Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true});
globalThis.setTimeout=(fn,delay)=>{timer={fn,at:now+delay,id:++seq};return seq};
globalThis.clearTimeout=id=>{if(timer?.id===id)timer=undefined};
const result=[];
for(const channels of [1,3]){
  now=0;timer=undefined;let writes=[],ops=[];
  const b={open:true,socket:{bufferedAmount:0,send:x=>writes.push(x)},batch:[],bytes:0,next:0,inFlight:0,channels:new Map(Array.from({length:channels},(_,i)=>[i,{}])),flush:Bridge.prototype.flush,fail:()=>{throw Error('unexpected fail')}};
  const key='7'.repeat(24);
  const poll=at=>{while(timer&&timer.at<=at){const t=timer;now=t.at;timer=undefined;t.fn();ops.push({type:'poll',now,writes:writes.splice(0)})}now=at};
  for(let i=0;i<200;i++){
    poll(i*2+(i%7===0?0:1));
    const peer='gtest'+(i%channels),opcode=i%23===0?'bye':'data',payload=opcode==='bye'?'':Buffer.alloc(i%19===0?35000:16+i%71,i%256).toString('base64'),urgent=i%17===0;
    Bridge.prototype.post.call(b,{dst:peer,key},opcode,payload,urgent);
    ops.push({type:'post',now,peer,key,opcode,payload,urgent,writes:writes.splice(0)});
  }
  poll(now+100);if(timer)throw Error('incomplete flush');
  result.push({channels,ops});
}
fs.writeFileSync(process.argv[2],JSON.stringify(result));
console.log('ORIGINAL_RELAY_BATCH_PASS',result.map(x=>[x.channels,x.ops.length,x.ops.reduce((n,x)=>n+x.writes.length,0)]));
