// Browser's real Worker, WebAssembly and Web Audio scheduling, with locally
// generated neutral MP3 test tones and no network outside loopback.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const tone=(frequency,rate,channels,duration)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi',
  '-i','sine=frequency='+frequency+':sample_rate='+rate+':duration='+duration,'-ac',String(channels),
  '-c:a','libmp3lame','-b:a','128k','-write_xing','0','-id3v2_version','0','-f','mp3','pipe:1'])
const sounds={'a.mp3':tone(880,44100,2,.29),'b.mp3':tone(440,48000,1,.29)}
const calls=[]
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false},
  plugins:[{name:'finite-radio-fixtures',configureServer(v){
    v.middlewares.use('/__playlist/',(req,res,next)=>{
      const name=req.url.slice(1)
      if(name==='test'){
        res.setHeader('content-type','text/html')
        res.end('<!doctype html><meta charset="utf-8"><base href="/"><title>Finite MP3 test</title>')
        return
      }
      if(name==='slow.mp3'){
        calls.push(name)
        // The worker is terminated during this in-flight fetch.
        const delayed=setTimeout(()=>res.end(sounds['a.mp3']),2000)
        res.on('close',()=>clearTimeout(delayed))
        return
      }
      const bytes=sounds[name]
      if(!bytes)return next()
      calls.push(name)
      res.setHeader('content-type','audio/mpeg')
      // Split downloads to exercise the network reader, not arrayBuffer().
      let cursor=0
      const nextChunk=()=>{
        if(res.destroyed)return
        if(cursor===bytes.length){res.end();return}
        const chunk=bytes.subarray(cursor,cursor+731);cursor+=chunk.length
        res.write(chunk);setTimeout(nextChunk,1)
      }
      nextChunk()
    })
  }}]})
let browser
try{
  await server.listen()
  const origin=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--autoplay-policy=no-user-gesture-required','--mute-audio','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({serviceWorkers:'block'})
  await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort())
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(origin+'__playlist/test')
  const result=await page.evaluate(async()=>{
    const {playMp3}=await import('/src/radio-mp3.js')
    const nativeWorker=window.Worker,pulls=[],workers=[],starts=[],labels=[],received=[]
    window.Worker=class extends nativeWorker{
      constructor(...args){
        super(...args);workers.push({terminated:0})
        this.slot=workers.length-1
        this.addEventListener('message',e=>{
          if(this.slot!==0)return
          if(!e.data)received.push(null)
          else received.push({n:e.data.l.length,changes:e.data.changes??[]})
        })
      }
      postMessage(data,transfer){
        pulls.push({slot:this.slot,init:!!data?.urls})
        super.postMessage(data,transfer)
      }
      terminate(){workers[this.slot].terminated++;super.terminate()}
    }
    const audio=new AudioContext({sampleRate:48000})
    await audio.resume()
    const master=audio.createGain()
    master.gain.value=0
    master.connect(audio.destination)
    const source=audio.createBufferSource.bind(audio)
    audio.createBufferSource=()=>{
      const n=source(),start=n.start.bind(n)
      n.start=when=>{starts.push(when);start(when)}
      return n
    }
    const url=name=>new URL('/__playlist/'+name,location.href).href
    const signal=new AbortController(),stats={until:0,underruns:0}
    let news=0,broken=false
    const pending=playMp3([url('a.mp3'),url('b.mp3')],audio,master,signal.signal,
      ()=>news++,stats,(index,track)=>labels.push({index,track,time:audio.currentTime})).catch(()=>{broken=true})
    await new Promise(resolve=>{
      const check=setInterval(()=>{
        if(labels.length>=22||broken||audio.currentTime>15){clearInterval(check);resolve()}
      },25)
    })
    const buffered=stats.until-audio.currentTime,under=stats.underruns,decoded=received.length,started=starts.length
    const expected=[]
    for(let i=0;i<started;i++)for(const cue of received[i]?.changes??[])
      expected.push({index:cue.index,time:starts[i]+cue.offset/audio.sampleRate})
    const differences=labels.map((row,i)=>row.time-expected[i]?.time)
    signal.abort();await pending
    const delivered=labels.length
    await new Promise(r=>setTimeout(r,200))
    // Abort a second station while its first file is waiting on the network.
    const slow=new AbortController()
    let stale=0,slowErr=false
    const wait=playMp3([url('slow.mp3')],audio,master,slow.signal,()=>stale++,{until:0,underruns:0},()=>stale++).catch(()=>{slowErr=true})
    await new Promise(r=>setTimeout(r,250))
    slow.abort()
    await wait
    await new Promise(r=>setTimeout(r,250))
    await audio.close()
    return {broken,receivedNull:received.includes(null),news,under,buffered,decoded,started,
      labels:labels.map(x=>x.index),correct:labels.every((row,i)=>row.index===expected[i]?.index&&row.track.endsWith(row.index===0?'a.mp3':'b.mp3')),
      minDelay:Math.min(...differences),maxDelay:Math.max(...differences),
      workers,starts,init:pulls.filter(x=>x.init).length,delivered,stale,slowErr}
  })
  assert(!result.broken&&!result.receivedNull,JSON.stringify(result))
  assert(result.labels.length>=22&&result.correct)
  assert(result.labels.every((n,i)=>n===i%2),'Archived track sequence must not jump')
  assert(result.minDelay>=-1e-8&&result.maxDelay<.1,'The Now Playing label follows the audio clock: '+JSON.stringify([result.minDelay,result.maxDelay]))
  assert.equal(result.under,0)
  assert(result.buffered<=3&&result.buffered>=0)
  assert.deepEqual(result.workers,[{terminated:1},{terminated:1}])
  assert.equal(result.init,2,'One worker init per station, not per file')
  assert.equal(result.labels.length,result.delivered)
  assert.equal(result.stale,0)
  assert.equal(result.slowErr,false)
  assert(calls.includes('slow.mp3'),'The abort fixture actually started a network request')
  assert(calls.filter(v=>v==='a.mp3'||v==='b.mp3').length>=22)
  assert.deepEqual(errors,[])
  delete result.starts
  console.log(JSON.stringify({...result,requests:calls.length}))
}finally{await browser?.close();await server.close()}
