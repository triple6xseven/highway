// Run with Node + ffmpeg/ffprobe. Pure test tones, no internet or music.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import vm from 'node:vm'

const src=await readFile(new URL('../src/radio-worker.js',import.meta.url),'utf8')
const wasm=await readFile(new URL('../public/radio.wasm',import.meta.url))
const urls=['first.mp3','second.mp3']
function fixture(tone,rate,stereo,tag){
  const audio=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi',
    '-i','sine=frequency='+tone+':sample_rate='+rate+':duration=0.27',
    ...(stereo?['-af','pan=stereo|c0=c0|c1=-0.5*c0']:['-ac','1']),
    '-c:a','libmp3lame','-b:a','128k','-write_xing','0','-id3v2_version','0','-f','mp3','pipe:1'])
  const frames=Number(execFileSync('ffprobe',['-v','error','-f','mp3','-i','pipe:0','-count_frames',
    '-show_entries','stream=nb_read_frames','-of','default=nw=1:nk=1'],{input:audio}).toString().trim())
  assert(frames>5)
  let bytes=audio
  if(tag){
    // Exercise a >32 KiB tag like embedded artwork, plus the 128-byte
    // footer which would hide an MPEG frame from EOF synchronization.
    const size=87000
    const header=Buffer.from([73,68,51,4,0,0,(size>>21)&127,(size>>14)&127,(size>>7)&127,size&127])
    const footer=Buffer.alloc(128);footer.write('TAG')
    bytes=Buffer.concat([header,Buffer.alloc(size),audio,footer])
  }
  return {bytes,rate,frames}
}
const files=[fixture(880,44100,true,true),fixture(440,48000,false,false)]
async function run(rate,chunkSize){
  let reply,activeReaders=0,peakReaders=0,compiled=0,instances=0,allocations=0,peakPacket=0
  const opened=[],decoded=[],cues=[]
  class PCM extends Float32Array{
    constructor(...args){super(...args);if(args[0]===16384)allocations++}
  }
  const guest=vm.createContext({
    Float32Array:PCM,
    self:{postMessage(data,transfer){reply=structuredClone(data,{transfer})}},
    WebAssembly:{
      compile:async bytes=>{compiled++;return WebAssembly.compile(bytes)},
      instantiate:async module=>{
        const instance=await WebAssembly.instantiate(module),source=instance.exports,slot=instances++
        decoded[slot]=0
        return {exports:{...source,decode(offset,length){const used=source.decode(offset,length);if(source.samples())decoded[slot]++;return used}}}
      }},
    fetch:async url=>{
      if(url==='decoder')return {arrayBuffer:()=>wasm}
      const i=urls.indexOf(url)
      assert(i>=0)
      opened.push(i)
      const bytes=files[i].bytes
      let cursor=0,closed=false,done=false
      return {ok:true,body:{getReader:()=>{
        activeReaders++;peakReaders=Math.max(peakReaders,activeReaders)
        return {
          read:async()=>{
            assert(!done&&!closed)
            if(cursor===bytes.length){done=true;return {done:true}}
            const value=bytes.subarray(cursor,cursor+chunkSize)
            cursor+=value.length
            return {done:false,value}
          },
          releaseLock(){
            assert(done&&!closed,'Only a fully consumed file may hand over its reader')
            closed=true;activeReaders--
          }
        }
      }}}
    }
  })
  vm.runInContext(src,guest)
  let input={urls,decoder:'decoder',rate},samples=0
  for(let block=0;cues.length<42&&block<100;block++){
    await guest.self.onmessage({data:input})
    assert(reply,'EOF on a finite playlist must never report an interrupted live stream')
    const {l,r,changes}=reply
    assert(l.length===16384&&r.length===16384)
    peakPacket=Math.max(peakPacket,changes.length)
    let latest=cues.at(-1)?.index
    for(let i=0,k=0;i<l.length;i++){
      if(k<changes.length&&changes[k].offset===i){
        latest=changes[k].index
        cues.push({index:latest,sample:samples+i})
        k++
      }
      if(latest===1)assert.equal(l[i],r[i],'The mono song must start with a clean stereo synthesis/resampling state')
    }
    samples+=l.length
    input=structuredClone({l,r},{transfer:[l.buffer,r.buffer]})
  }
  const expected=files.map(f=>Math.ceil(f.frames*1152*rate/f.rate))
  assert(cues.length>=42,'At least twenty uninterrupted wraps through both files')
  assert.equal(cues[0].sample,0)
  for(let i=1;i<cues.length;i++){
    assert.equal(cues[i].index,i%2)
    assert.equal(cues[i].sample-cues[i-1].sample,expected[(i-1)%2],'Drain every compressed frame and keep sample-rate transitions accurate')
    assert.equal(decoded[i-1],files[(i-1)%2].frames)
  }
  assert.equal(compiled,1,'Compiled WASM module is reused for every independent MP3')
  assert.equal(instances,opened.length)
  assert.equal(peakReaders,1)
  assert.equal(allocations,2,'Only the original two transferable staging arrays')
  return {rate,chunkSize,expected,cues:cues.length,peakReaders,compiled,instances,allocations,peakPacket}
}
for(const rate of [44100,48000])for(const chunkSize of [731,16384])console.log(JSON.stringify(await run(rate,chunkSize)))
