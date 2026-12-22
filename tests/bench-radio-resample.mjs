// Actual Chromium workers + WASM decoder, identical PCM transfer/reuse and
// local input. CPU latency only: no sound device, game loop or station traffic.
// Local input MP3 must contain at least 11 s of stereo music.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const [base,next,fixture]=process.argv.slice(2)
assert(base&&next&&fixture,'Supply baseline checkout, candidate checkout, and local stereo MP3')
const files=new Map([['/', ['text/html','<title>Radio worker benchmark</title>']],['/station.mp3',['audio/mpeg',await readFile(fixture)]]])
for(const [i,path] of [base,next].entries()){
  files.set(`/worker${i}.js`,['text/javascript',await readFile(join(path,'src/radio-worker.js'))])
  files.set(`/radio${i}.wasm`,['application/wasm',await readFile(join(path,'public/radio.wasm'))])
}
const server=createServer((req,res)=>{
  const file=files.get(req.url)
  if(!file){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':file[0]});res.end(file[1])
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-gpu']})
  const p=await browser.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  await p.goto(`http://127.0.0.1:${server.address().port}/`)
  const rows=await p.evaluate(async()=>{
    async function timed(i,rate){
      const worker=new Worker(`/worker${i}.js`,{type:'module'})
      let data={url:'/station.mp3',decoder:`/radio${i}.wasm`,rate}
      async function blocks(n){for(let j=0;j<n;j++){
        data=await new Promise((resolve,reject)=>{
          worker.onmessage=({data})=>data?resolve(data):reject(Error('Fixture ended before 28 blocks'))
          worker.onerror=reject
          worker.postMessage(data,data.l?[data.l.buffer,data.r.buffer]:[])
        })
      }}
      try{await blocks(4);const t=performance.now();await blocks(24);return performance.now()-t}
      finally{worker.terminate()}
    }
    const rows=[]
    for(const rate of [44100,48000]){
      const a=[],b=[]
      for(let n=0;n<11;n++)for(const i of n%2?[1,0]:[0,1]){
        const ms=await timed(i,rate)
        if(n>1)(i?b:a).push(ms)
      }
      const median=v=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)]
      const before=median(a),after=median(b)
      rows.push({rate,blocks:24,decodedSeconds:24*16384/rate,beforeMs:before,afterMs:after,ratio:after/before})
    }
    return rows
  })
  assert.deepEqual(errors,[])
  console.log(JSON.stringify(rows))
}finally{await browser?.close();await new Promise(r=>server.close(r))}
