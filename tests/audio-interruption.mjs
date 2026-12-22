import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Actual Web Audio clock and statechange delivery, no game rendering, network
// radio or speakers required. Native OS interruption itself needs device QA.
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--autoplay-policy=no-user-gesture-required','--disable-gpu']})
  const page=await browser.newPage()
  await page.route('**/audio-interruption',route=>route.fulfill({contentType:'text/html',body:'Audio lifecycle'}))
  await page.goto(url+'audio-interruption')
  const result=await page.evaluate(async()=>{
    const {Radio}=await import('/src/audio.js')
    const sleep=ms=>new Promise(r=>setTimeout(r,ms))
    const until=async(test,label)=>{
      for(let n=0;n<100;n++){if(test())return;await sleep(20)}
      throw Error(label)
    }
    const radio=new Radio()
    radio.unlock()
    const seats=Radio.splitEffects({},true)
    const result=[]
    try{
      for(const [owner,hide,show] of [
        [radio,()=>radio.setPageSound(false,false),()=>{radio.setPageSound(true,false);radio.unlock()}],
        [seats.voices[0],()=>seats.suspend(),()=>seats.resume()]
      ]){
        const {ctx}=owner
        await ctx.resume()
        await until(()=>ctx.state==='running','visible clock did not start')
        hide()
        await until(()=>ctx.state==='suspended','hide did not suspend')
        // Simulate a platform-owned restart without Radio.resumeContext or
        // changing the app's output policy. No further lifecycle event follows.
        await ctx.resume()
        await until(()=>ctx.state==='suspended','suspended output left a silently running context')
        const t=ctx.currentTime
        await sleep(200)
        result.push(ctx.currentTime-t)
        show()
        await until(()=>ctx.state==='running'&&ctx.currentTime>t,'visible restore did not tick')
      }
      const [left,right]=seats.voices,{ctx}=left
      const primary=radio.ctx
      const create=ctx.createOscillator.bind(ctx)
      let allocated=0
      ctx.createOscillator=()=>{allocated++;return create()}
      left.chord([43,55]);right.horn()
      if(allocated!==4)throw Error('real transient voices were not started')
      seats.close()
      await until(()=>ctx.state==='closed','retired shared audio did not close')
      seats.resume();seats.suspend();seats.close()
      left.chord([44,56]);right.horn()
      if(allocated!==4||left.ctx||right.ctx||left.g||right.g||primary.state!=='running')
        throw Error('retired local seat changed after close')
    }finally{seats.close();radio.close()}
    return result
  })
  assert.deepEqual(result,[0,0])
  console.log('Primary and two-seat contexts: both audio clocks stopped for the full 200ms after unsolicited resume, then advanced after restore. Closing both seats released one shared context and ignored stale calls.')
}finally{
  await browser?.close()
  await server.close()
}
