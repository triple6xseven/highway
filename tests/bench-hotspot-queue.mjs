// node tests/bench-hotspot-queue.mjs [baseline-checkout]
// Real game senders, transport-only queue model: no real socket, OS buffer, or RTT.
import {createHash} from 'node:crypto'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

async function run(root,pressured){
  const module=path=>pathToFileURL(resolve(root,path)).href
  const {Duel}=await import(module('src/duel.js'))
  const {Peer}=await import(module('src/peer.js'))
  const wire=[],ahead=[],peer=new Peer()
  let bytes=0,attempts=0,poses=0,pings=0,peakBytes=0,wireBytes=0
  peer.channel={readyState:'open',get bufferedAmount(){return bytes},send(raw){
    const p=JSON.parse(raw),len=Buffer.byteLength(raw)
    if(p.type==='ping'){pings++;ahead.push(bytes)}
    if(p.type==='state')poses++
    wire.push(raw);wireBytes+=len;bytes+=len;peakBytes=Math.max(peakBytes,bytes)
  }}
  const m=new Duel(52,{length:-2},true,{},0,p=>{attempts++;return peer.send(p)},()=>{})
  const g={player:{s:0,v:25,alive:true,hits:0,landings:0},time:0,skipped:0,score:0,warps:0}
  for(let i=0;i<120*60;i++){
    const now=i*1000/120
    bytes=Math.max(0,bytes-(pressured?15:1000))
    g.time=now*.001;g.player.s=now/40
    m.update(g,1/120,now)
    if(i%120===119)peer.send({type:'ping',t:Math.round(now)})
  }
  ahead.sort((a,b)=>a-b)
  return {attempts,poses,pings,wireBytes,peakBytes,
    queuedBeforePingP50:ahead[Math.floor(ahead.length/2)]??null,
    queuedBeforePingP95:ahead[Math.ceil(ahead.length*.95)-1]??null,
    wireDigest:createHash('sha256').update(wire.join('\n')).digest('hex')}
}

const candidate=fileURLToPath(new URL('../',import.meta.url))
const sample=async root=>({healthy:await run(root,false),drain1800Bps:await run(root,true)})
const result={candidate:await sample(candidate)}
if(process.argv[2]){
  result.baseline=await sample(resolve(process.argv[2]))
  assert.deepEqual(result.candidate.healthy,result.baseline.healthy,'healthy traffic changed')
}
console.log(JSON.stringify(result,null,2))
