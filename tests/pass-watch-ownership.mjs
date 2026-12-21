import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

const server=await createServer({root:process.env.HIGHWAY_TEST_ROOT,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-dev-shm-usage']})
  const context=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'})
  const fixture='pass-watch-fixture',film='00000000-0000-0000-0000-000000000001'
  const replacement='00000000-0000-0000-0000-000000000002'
  const headers={'access-control-allow-origin':'*'}
  let requests=[],retired=false,boardReads=0
  const tapes=new Map()
  for(const [kind,path] of [['descent2','solo-paces.hwg'],['ridgeDown2','paces.hwg']]){
    const pack=await readFile(new URL('../public/'+path,import.meta.url))
    const body=pack.subarray(pack.readUInt32BE(4),pack.readUInt32BE(8))
    const row={name:'Test Leader',time:body.readUInt32BE(8),drift:body.readUInt32BE(12),
      car:'Kaido',handling:'sport',weather:'clear',division:'standard'}
    tapes.set(kind,{body,rows:{time:[row],drift:[row]},ghosts:{time:film,drift:film}})
  }
  await context.route('**/*',r=>{
    const incoming=r.request().url()
    if(incoming.startsWith(url))return incoming===url+fixture?r.fulfill({contentType:'text/html',body:
      '<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/src/style.css"><div id="hud"></div><button id="showLeader"></button><button id="pace-time"></button><button id="pace-drift"></button><input id="nick">'}):r.continue()
    const u=new URL(incoming),[,prefix,kind]=u.pathname.split('/')
    if(prefix!=='records-v1')return r.abort()
    assert.equal(r.request().method(),'GET')
    const tape=tapes.get(kind)
    if(tape&&u.searchParams.has('ghost')){requests.push({r,tape,id:u.searchParams.get('id')});return}
    if(tape)boardReads++
    const rows=tape&&retired?Object.fromEntries(['time','drift'].map(key=>[
      key,tape.rows[key].map(entry=>({...entry,name:'New leader'}))
    ])):tape?.rows??{time:[],drift:[]}
    return r.fulfill({headers,json:{rows,overall:rows,ghosts:tape&&retired?
      {time:replacement,drift:replacement}:tape?.ghosts??{}}})
  })
  const page=await context.newPage()
  const watch=page.locator('#watchRank'),scope=page.locator('#descentScope')
  async function begin(city){
    requests=[]
    retired=false
    boardReads=0
    await page.goto(url+fixture)
    await page.evaluate(async city=>{
      const {passBoards}=await import('/src/pass-boards.js')
      const g={city,time:0,handling:'sport',player:{},weather:{mode:'clear'}}
      window.played=[]
      const board=passBoards({nick:'Driver',quickMode:'solo',showLeader:false},()=>g,()=>{},null,
        data=>played.push({kind:data.kind,key:data.key,leader:data.leader.name}))
      board.open(0)
    },city)
    assert.equal(await scope.inputValue(),'local','Solo standings should open on saved local results')
    await scope.selectOption('all')
    await watch.waitFor()
    await watch.click()
    for(let i=0;i<100&&!requests.length;i++)await new Promise(r=>setTimeout(r,15))
    assert.equal(requests.length,1,'expected one controlled tape request')
  }
  async function complete(status=200){
    const {r,tape}=requests.shift(),path=r.request().url()
    const received=page.waitForResponse(res=>res.url()===path)
    await r.fulfill({headers,status,contentType:'application/octet-stream',body:status===200?tape.body:''})
    await received
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    return page.evaluate(()=>played)
  }
  for(const city of [false,true]){
    const label=city?'City pass':'Solo mountain'
    await begin(city)
    await scope.selectOption('local')
    assert.equal(await watch.isVisible(),false)
    assert.deepEqual(await complete(),[],label+' replay started after selecting Local')

    await begin(city)
    await scope.selectOption('class')
    await scope.selectOption('all')
    assert.equal(await watch.isEnabled(),true,label+' new Global selection should own its own Watch')
    assert.deepEqual(await complete(),[],label+' old replay revived after a filter roundtrip')
    await watch.click()
    await page.waitForFunction(()=>played.length===1)
    assert.deepEqual(await page.evaluate(()=>played),[{kind:city?'ridgeDown2':'descent2',key:'time',leader:'Test Leader'}])
    assert.equal(requests.length,0,label+' verified cached tape should not download twice')

    await begin(city)
    await page.locator('#descentBoard [data-sort="drift"]').click()
    await page.locator('#descentBoard [data-sort="time"]').click()
    assert.deepEqual(await complete(),[],label+' old replay revived after a metric roundtrip')

    await begin(city)
    await page.locator('#descentBoard [data-dir="-1"]').click()
    await page.locator('#descentBoard [data-dir="1"]').click()
    assert.deepEqual(await complete(),[],label+' old replay revived after a direction roundtrip')

    await begin(city)
    await page.locator('#leaveDescent').click()
    assert.deepEqual(await complete(),[],label+' replay started after closing the standings')

    await begin(city)
    assert.equal(requests[0].id,film)
    retired=true
    assert.deepEqual(await complete(410),[],label+' played a retired recording')
    for(let i=0;i<100&&!requests.length;i++)await new Promise(r=>setTimeout(r,15))
    assert.equal(requests[0]?.id,replacement,label+' does not watch the current replacement')
    assert.deepEqual(await complete(),[{kind:city?'ridgeDown2':'descent2',key:'time',leader:'New leader'}])
    assert.equal(boardReads,2,label+' should refresh the standings exactly once')
  }
  console.log('Mountain Watch: selection ownership, verified replay and one retired-title refresh for Solo + City.')
}finally{await browser?.close();await server.close()}
