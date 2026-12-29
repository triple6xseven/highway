// The actual four bundled originals, decoded through the shipping MP3
// worker/WASM without any request to a radio provider. No browser timing
// or hardware audio claims from this accelerated host test.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import vm from 'node:vm'
import {originalPlaylists} from '../src/original-radio.js'
const wasm=await readFile(new URL('../public/radio.wasm',import.meta.url))
const src=await readFile(new URL('../src/radio-worker.js',import.meta.url),'utf8')
const pins={
  'ion-oversteer':[865176,'36901dff266124f1674a4f9b782257ac90add489662443a2b6e7ce136d67adea'],
  'vector-bloom':[805616,'d2da9617c0c1d05d8c3e2fe6719a957ef7d410fff435d49679435b737c3533f4'],
  'carbon-sideslip':[734772,'5185c513dab52799f625b3d604cfddde9a04a2b60ab465d65a3886a2412e1dba'],
  'blacktop-arc':[699350,'e7f084852059dbdc65e1ee5f81d610f4d6928947c9ae7ecb118817d3af794842']
}
const sha=b=>createHash('sha256').update(b).digest('hex')
const files=new Map()
for(const playlist of Object.values(originalPlaylists))for(const track of playlist.tracks){
  const name=track.url.split('/').at(-1).replace('.mp3','')
  const b=await readFile(new URL('../public/'+track.url.slice(2),import.meta.url))
  assert.deepEqual([b.length,sha(b)],pins[name])
  // Explicit packaging contract: these are raw MPEG-1 Layer III streams,
  // not blobs with arbitrary metadata/archive headers or external sources.
  assert(b[0]===0xff&&(b[1]&0xfe)===0xfa&&(b[2]>>>4)===7)
  const url=new URL(track.url,'https://local.invalid/highway/').href
  files.set(url,b)
}
assert.equal(files.size,4)
assert.equal([...files.values()].reduce((n,b)=>n+b.length,0),3104914)
if(process.argv.includes('--dist')){
  const sw=await readFile(new URL('../dist/sw.js',import.meta.url),'utf8')
  const assets=JSON.parse(sw.match(/const ASSETS = (\[.*\])\n/)[1])
  for(const [url,b] of files){
    const path=new URL(url).pathname.replace('/highway/','')
    assert((await readFile(new URL('../dist/'+path,import.meta.url))).equals(b))
    const row=assets.find(([p])=>p===path)
    assert.deepEqual(row,[path,'sha256-'+createHash('sha256').update(b).digest('base64')])
  }
}
for(const [id,playlist] of Object.entries(originalPlaylists)){
  for(const rate of [44100,48000]){
    const urls=playlist.tracks.map(t=>new URL(t.url,'https://local.invalid/highway/').href)
    let reply,open=0,peakOpen=0,compiled=0,instances=0
    const requested=[],cues=[],metrics=[]
    const guest=vm.createContext({
      self:{postMessage(data,transfer){reply=structuredClone(data,{transfer})}},
      WebAssembly:{
        compile:async bytes=>{compiled++;return WebAssembly.compile(bytes)},
        instantiate:async module=>{instances++;return WebAssembly.instantiate(module)}
      },
      fetch:async url=>{
        if(url==='decoder')return {arrayBuffer:()=>wasm}
        assert(urls.includes(url),'Only selected bundled assets')
        requested.push(url)
        const b=files.get(url);let pos=0,done=false
        return {ok:true,body:{getReader:()=>{
          peakOpen=Math.max(peakOpen,++open)
          return {read:async()=>{
            if(pos===b.length){done=true;return {done:true}}
            const n=Math.min(b.length,pos+997),value=b.subarray(pos,n);pos=n
            return {done:false,value}
          },releaseLock(){assert(done);open--}}
        }}}
      }
    })
    vm.runInContext(src,guest)
    let input={urls,decoder:'decoder',rate},samples=0
    for(let block=0;cues.length<3&&block<600;block++){
      await guest.self.onmessage({data:input})
      assert(reply,'Original MP3 must decode continuously')
      const {l,r,changes}=reply
      assert(l.length===16384&&r.length===16384)
      let k=0
      for(let i=0;i<l.length;i++){
        if(changes[k]?.offset===i){
          cues.push({index:changes[k++].index,at:samples+i})
          metrics.push({n:0,sum:0,peak:0,stereo:0})
        }
        const m=metrics.at(-1),a=l[i],b=r[i]
        assert(Number.isFinite(a)&&Number.isFinite(b))
        m.n++;m.sum+=(a*a+b*b)*.5;m.peak=Math.max(m.peak,Math.abs(a),Math.abs(b))
        if(a!==b)m.stereo++
      }
      samples+=l.length
      input=structuredClone({l,r},{transfer:[l.buffer,r.buffer]})
    }
    assert.deepEqual(cues.map(c=>c.index),[0,1,0])
    assert.equal(cues[0].at,0)
    for(let i=0;i<2;i++){
      const length=(cues[i+1].at-cues[i].at)/rate,m=metrics[i]
      // Exact duration from raw decoded MPEG CBR frame count (using the
      // header bytes to avoid confusing MP3 padding with source trims).
      assert(Math.abs(length-files.get(urls[i]).length*8/96000)<.002)
      assert(m.peak>.1&&m.peak<1,'audible, not clipped after shipping decoder')
      assert(m.stereo>m.n*.3,'actual stereo programme')
      assert(Math.sqrt(m.sum/m.n)>.05)
    }
    assert.deepEqual(requested,[...urls,urls[0]])
    assert.equal(compiled,1);assert.equal(instances,3);assert.equal(peakOpen,1)
    console.log(JSON.stringify({id,rate,cues,peakOpen,compiled,instances,
      songs:metrics.slice(0,2).map(m=>({seconds:m.n/rate,peak:m.peak,rms:Math.sqrt(m.sum/m.n)}))}))
  }
}
