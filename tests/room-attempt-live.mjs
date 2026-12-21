// Run: node tests/room-attempt-live.mjs
// Test the production round gate in Chromium with native frames and timers,
// independent of WebGL startup or network discovery.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {chromium} from 'playwright'

const moduleSource=await readFile(new URL('../src/room-attempt.js',import.meta.url))
const server=createServer((req,res)=>{
  if(req.url==='/room-attempt.js'){
    res.writeHead(200,{'Content-Type':'text/javascript'})
    res.end(moduleSource)
  }else if(req.url==='/'){
    res.writeHead(200,{'Content-Type':'text/html'})
    res.end('<!doctype html><script type="module">import {roomAttempt} from "/room-attempt.js";globalThis.makeRoom=roomAttempt</script>')
  }else{res.writeHead(404);res.end()}
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--disable-background-networking']})
  const page=await browser.newPage(),errors=[]
  page.setDefaultTimeout(15000)
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto('http://127.0.0.1:'+server.address().port)
  await page.waitForFunction(()=>typeof makeRoom==='function')
  const result=await page.evaluate(async()=>{
    const sameId=17,oldEvents=[],newEvents=[]
    const frames=[]
    const room=makeRoom({next(fn){frames.push(fn);return requestAnimationFrame(fn)}})
    const a=room.reserve(sameId,1000,()=>oldEvents.push('timeout'),{link:{},host:false,revision:0})
    room.warm(a,()=>false,()=>oldEvents.push('ack'))
    const delayed=frames[0]
    room.cancel()
    const b=room.reserve(sameId,3000,()=>newEvents.push('timeout'),{link:{},host:false,revision:1})
    let warm=false
    const completed=new Promise((resolve,reject)=>{
      const deadline=setTimeout(()=>reject(Error('Warm-up did not reach the next animation frame')),5000)
      room.warm(b,()=>warm,()=>{
        clearTimeout(deadline)
        resolve(room.acknowledge(b,()=>{newEvents.push('ack');return true}))
      })
    })
    delayed() // The previous callback was already dequeued before cancel().
    const before=room.phase
    const early=room.claimStart(b)
    warm=true
    const ack=await completed
    const stale=room.claimStart(a)
    const approved=room.claimStart(b)
    const duplicate=room.claimStart(b)
    room.cancel()
    return {before,early,ack,stale,approved,duplicate,oldEvents,newEvents,final:room.phase}
  })
  assert.deepEqual(result,{before:'warming',early:false,ack:true,stale:false,
    approved:true,duplicate:false,oldEvents:[],newEvents:['ack'],final:'idle'})
  assert.deepEqual(errors,[])
  console.log('Round handoff: late frame, early start and reused ID did not replace the only approved guest start.')
}finally{
  await browser?.close()
  await new Promise(resolve=>server.close(resolve))
}
