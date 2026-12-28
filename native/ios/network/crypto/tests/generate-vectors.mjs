// Fixed offline fixtures only. Calls the actual private Channel through
// Bridge.dial/route, replacing socket routing, randomness and initial keys.
// Never connects to a server or uses actual player credentials.
import assert from 'node:assert/strict'
import {createECDH} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFile,writeFile} from 'node:fs/promises'
import {Bridge} from '../../../../../src/link/bridge.js'
const original=globalThis.crypto,subtle=original.subtle
const curve={name:'ECDH',namedCurve:'P-256'}
const fixtureURL=new URL('./Vectors.json',import.meta.url)
const hex=bytes=>Buffer.from(bytes).toString('hex')
const b64=bytes=>Buffer.from(bytes).toString('base64')
const url64=bytes=>Buffer.from(bytes).toString('base64url')
const event=(emitter,name)=>new Promise(resolve=>emitter.on(name,resolve))

function scalar(n){const data=Buffer.alloc(32);data.writeUInt32BE(n,28);return data}
async function pair(n){
  const secret=scalar(n),ecdh=createECDH('prime256v1')
  ecdh.setPrivateKey(secret)
  const point=ecdh.getPublicKey(null,'uncompressed')
  const publicKey=await subtle.importKey('raw',point,curve,true,[])
  const privateKey=await subtle.importKey('jwk',{kty:'EC',crv:'P-256',
    x:url64(point.subarray(1,33)),y:url64(point.subarray(33)),d:url64(secret),ext:false,key_ops:['deriveBits']},curve,false,['deriveBits'])
  return {secret:hex(secret),public:b64(point),keys:{privateKey,publicKey}}
}
function installKeys(keys,key){
  const old=Object.getOwnPropertyDescriptor(globalThis,'crypto')
  const patchedSubtle=new Proxy(subtle,{get(target,name){
    if(name==='generateKey')return async (algorithm,extractable,usages)=>{
      assert.deepEqual(algorithm,curve);assert.equal(extractable,false);assert.deepEqual(usages,['deriveBits'])
      assert(keys.length,'unexpected Channel key generation')
      return keys.shift()
    }
    const value=Reflect.get(target,name,target)
    return typeof value==='function'?value.bind(target):value
  }})
  Object.defineProperty(globalThis,'crypto',{configurable:true,value:{
    subtle:patchedSubtle,getRandomValues(bytes){assert.equal(bytes.length,12);bytes.set(Buffer.from(key,'hex'));return bytes}
  }})
  return ()=>Object.defineProperty(globalThis,'crypto',old)
}
function routed(tag,wire,frames,peers){
  const bridge=Object.assign(Object.create(Bridge.prototype),{scope:{tag},wire,label:'offline fixture',
    listeners:new Map(),channels:new Map(),expand:x=>x,open:true,closed:false})
  bridge.post=(channel,op,value)=>{
    frames.push({from:wire,to:channel.dst,key:channel.key,op,value})
    queueMicrotask(()=>peers.get(channel.dst).route([wire,channel.key,op,value]))
  }
  peers.set(wire,bridge)
  return bridge
}
async function channels(tag,key,leftID,rightID,leftPair,rightPair){
  const frames=[],peers=new Map(),keys=[leftPair.keys,rightPair.keys],restore=installKeys(keys,key)
  try{
    const sender=routed(tag,leftID,frames,peers),receiver=routed(tag,rightID,frames,peers)
    const received=event(receiver,'connection'),left=sender.dial(rightID),leftOpen=event(left,'open')
    const right=await received
    await Promise.all([event(right,'open'),leftOpen])
    assert.equal(keys.length,0)
    assert.deepEqual(frames.map(f=>[f.from,f.op,f.value]),[[leftID,'hi',leftPair.public],[rightID,'ack',rightPair.public]])
    return {left,right,frames,restore}
  }catch(e){restore();throw e}
}
async function transfer(from,to,message,frames){
  const read=event(to,'data')
  from.send(message)
  const decoded=await read
  const frame=frames.at(-1)
  assert.equal(frame.op,'data');assert.equal(frame.from,from.parent.wire)
  assert.equal(decoded,new TextDecoder('utf-8',{fatal:true}).decode(new TextEncoder().encode(message)))
  return {message,decoded,ciphertext:frame.value}
}
const nonce=n=>{
  const iv=new Uint8Array(12);new DataView(iv.buffer).setUint32(8,n);return iv
}
// Additional malformed/over-limit plaintexts use the ACTUAL derived
// WebCrypto transmit key from Channel.agree, not a second KDF implementation.
const sealRaw=async (key,counter,bytes)=>b64(await subtle.encrypt({name:'AES-GCM',iv:nonce(counter)},key,bytes))
async function fixture(tag,key,leftID,rightID,a,b,rawCases=false){
  const leftPair=await pair(a),rightPair=await pair(b)
  const bits=await subtle.deriveBits({name:'ECDH',public:rightPair.keys.publicKey},leftPair.keys.privateKey,256)
  assert.equal(bits.byteLength,32)
  const link=await channels(tag,key,leftID,rightID,leftPair,rightPair)
  const {left,right,frames,restore}=link
  try{
    const leftMessages=['{"type":"ping","n":1}','Привет 🚗 — 夜','\uFEFF\uFEFFsecond BOM remains','']
    const rightMessages=['{"type":"pong","n":1}','🌇 обратный','\uFEFFone BOM','']
    const leftToRight=[],rightToLeft=[]
    for(let i=0;i<leftMessages.length;i++){
      leftToRight.push(await transfer(left,right,leftMessages[i],frames))
      rightToLeft.push(await transfer(right,left,rightMessages[i],frames))
    }
    assert.equal(await sealRaw(left.tx,1,new TextEncoder().encode(leftMessages[0])),leftToRight[0].ciphertext)
    assert.equal(await sealRaw(right.tx,1,new TextEncoder().encode(rightMessages[0])),rightToLeft[0].ciphertext)
    // Explicit max-counter fixtures (these counter positions are never set
    // by shipped JS; the test jumps straight to the final legal position).
    left.encrypted=right.decrypted=0xfffffffe
    const finalLeft=await transfer(left,right,'last transmit counter',frames)
    right.encrypted=left.decrypted=0xfffffffe
    const finalRight=await transfer(right,left,'last receive counter',frames)
    assert.equal(left.encrypted,0xffffffff);assert.equal(right.encrypted,0xffffffff)
    assert.equal(finalLeft.ciphertext,await sealRaw(left.tx,0xffffffff,new TextEncoder().encode(finalLeft.message)))

    const result={scopeTag:tag,channelKey:key,leftID,rightID,leftScalar:leftPair.secret,rightScalar:rightPair.secret,
      leftPublic:leftPair.public,rightPublic:rightPair.public,sharedLeadingZero:new Uint8Array(bits)[0]===0,
      leftToRight,rightToLeft,finalLeft,finalRight}
    if(rawCases){
      const oversize=await sealRaw(left.tx,1,new TextEncoder().encode('A'.repeat(8193)))
      const afterOversize=await sealRaw(left.tx,2,new TextEncoder().encode('next authenticated frame'))
      const invalidUTF8=await sealRaw(left.tx,1,Uint8Array.of(0xc0,0xaf))
      let delivered=[]
      right.on('data',data=>delivered.push(data))
      // Reset only this offline synthetic test peer to inspect the exact
      // source Channel.accept behavior. Never rewind a live key/counter.
      right.decrypted=0
      right.accept('data',oversize);await right.incoming
      assert.equal(right.decrypted,1);assert.equal(right.closed,false);assert.deepEqual(delivered,[])
      right.accept('data',afterOversize);await right.incoming
      assert.deepEqual(delivered,['next authenticated frame'])
      right.decrypted=0;right.accept('data',invalidUTF8);await right.incoming
      assert.equal(right.closed,true,'fatal TextDecoder must close the original JS channel')
      result.rawWitnesses={oversize,afterOversize,invalidUTF8}
    }else{
      const dataCount=()=>frames.filter(f=>f.op==='data').length,before=dataCount(),closed=event(left,'close')
      left.send('would wrap nonce');await closed
      assert.equal(dataCount(),before);assert.equal(left.closed,true,'max nonce cannot wrap in JS')
    }
    return result
  }finally{left.close(true);right.close(true);restore()}
}
const vectors={
  schema:1,
  sourceBlob:execFileSync('git',['rev-parse','HEAD:src/link/bridge.js'],{encoding:'utf8'}).trim(),
  cases:[
    await fixture('a'.repeat(32),'77'.repeat(12),'gnative1','r0',1,379,true),
    await fixture('device-lab-v1:'+'b'.repeat(32),'19'.repeat(12),'gfixture','r11',2,3,false)
  ]
}
assert.equal(vectors.cases[0].sharedLeadingZero,true)
const json=JSON.stringify(vectors,null,2)+'\n'
if(process.argv.includes('--check')){
  assert.equal(await readFile(fixtureURL,'utf8'),json,'vector fixture drift from actual JS Bridge')
  console.log('2 deterministic contexts × both directions; leading-zero ECDH, max counter and UTF-8 witnesses verified against original JS.')
}else{
  assert(process.argv.includes('--write'),'Use --check or explicit --write for fixed offline vectors')
  await writeFile(fixtureURL,json)
  console.log('Wrote fixed test-only WebCrypto vectors.')
}
