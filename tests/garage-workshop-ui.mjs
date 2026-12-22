// Run against `npm run dev`. Exercises the production Garage, not an isolated form.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
const local=!process.argv[2]||process.argv[2]==='--local',server=local?await (await import('vite')).createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'}):null
if(server)await server.listen();const base=server?.resolvedUrls.local[0]??process.argv[2],out=process.argv[3]??'.local/garage-workshop'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const errors=[]
async function test(label,w,h,mobile){
  const c=await browser.newContext({hasTouch:mobile,isMobile:mobile,viewport:{width:w,height:h},deviceScaleFactor:1,serviceWorkers:'block'}),origin=new URL(base).origin
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await c.routeWebSocket('**/*',s=>s.close())
  await c.addInitScript(()=>{Object.defineProperty(navigator,'onLine',{value:false});if(!localStorage.getItem('highway.afterglow.v1'))localStorage.setItem('highway.afterglow.v1',JSON.stringify({variant:0,quickMode:'solo',quality:'eco',muted:true,graphics:{adaptiveQuality:false,aa:'none',target:'30'}}))})
  const p=await c.newPage();p.setDefaultTimeout(75000);p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  const at=s=>p.locator(s),click=s=>mobile?at(s).tap():at(s).click(),notice=()=>at('.setupNotice').textContent(),choose=(selector,key)=>at(selector).selectOption(key),parts=()=>click('.setupNav [data-page=parts]'),adjust=()=>click('.setupNav [data-page=adjust]'),library=()=>click('.setupNav [data-page=saved]')
  const manage=async()=>{if(!await at('#setupManage').evaluate(n=>n.open))await click('#setupManage > summary')}
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  const checkpoint=step=>console.log(label,step)
  const readNote=async(pattern)=>assert.match(await notice(),pattern)
  const garage=async()=>{await p.waitForFunction(()=>window.highwayReport?.().draws>0);await click('#openGarage');await click('#garageTuning')}
  async function auditHelp(){
    const covered=new Set()
    for(const section of ['parts','adjust']){
      await (section==='parts'?parts:adjust)()
      const groups=section==='parts'?['tires','powertrain','brakes','chassis','weight']:['tires','powertrain','brakes','chassis']
      for(const group of groups){
        await choose('#tuneSystem',group)
        const rows=await at('#tuneFittings .setupCard').evaluateAll(cards=>cards.map(card=>{
          const help=card.querySelector('.setupHelp'),control=card.querySelector('input,select'),hint=document.getElementById(help.getAttribute('aria-controls'))
          return {key:control.id,label:help.getAttribute('aria-label'),sentences:[...hint.children].map(p=>p.textContent),
            options:control.tagName==='SELECT'?[...control.options].map(o=>o.textContent):[],described:document.getElementById(control.getAttribute('aria-describedby'))?.textContent}
        }))
        for(const row of rows){
          assert.ok(!covered.has(row.key)&&row.label.startsWith('Help: ')&&row.described?.length>5)
          assert.ok(row.sentences[0].length>15)
          if(row.options.length)assert.deepEqual(row.sentences.slice(1).map(text=>text.split(': ')[0]),row.options)
          else{assert.ok(row.sentences[1].startsWith('← '));assert.ok(row.sentences[2].startsWith('→ '))}
          covered.add(row.key)
        }
      }
    }
    assert.equal(covered.size,23,'six parts, seven offsets and ten advanced calibrations')
  }
  async function layout(){const bad=await p.evaluate(()=>{const panel=document.querySelector('.setupScroll'),s=document.querySelector('#workshop'),r=s.getBoundingClientRect(),width=document.documentElement.clientWidth,violations=[];if(panel.scrollWidth>panel.clientWidth+1||r.left<-.5||r.right>width+.5||r.bottom>innerHeight+1||r.top<-.5)violations.push([panel.scrollWidth,panel.clientWidth,r.x,r.y,r.right,r.bottom,width,innerHeight]);for(const n of document.querySelectorAll('#tunePanel button,#tunePanel select,#tunePanel input,#tunePanel summary')){if(!n.checkVisibility())continue;const box=n.getBoundingClientRect();if(box.height<43||box.width<39||box.left<r.left-1||box.right>r.right+1)violations.push([n.id||n.textContent,box.width,box.height,box.left,box.right])}return violations});assert.deepEqual(bad,[],label+' control sizing and overflow')}
  try{
    await p.goto(base);await garage();await layout()
    assert.equal(await at('#tunePresets [data-preset=street]').getAttribute('aria-pressed'),'true')
    assert.match(await at('#setupActive').textContent(),/Street/i)
    assert.match(await at('#setupInstalled').textContent(),/Stock/i)
    checkpoint('Factory build visible, Quick setup accessible')
    await click('#tunePresets [data-preset=drift]')
    const original=(await saved()).tuning[0]
    assert.equal(original.preset,'drift')
    await auditHelp()
    assert.deepEqual((await saved()).tuning[0],original,'Browsing every part and adjustment must not modify the car')
    await parts();await choose('#tuneSystem','tires');await choose('#tunePart-compound','drift')
    await adjust();assert.equal(await at('#tuneSystem').inputValue(),'tires')
    await click('#tuneFittings button[aria-label="Help: Grip balance"]')
    assert.match(await at('#tuneHelp-Grip-balance').textContent(),/←.*→/)
    assert.equal(await at('#tuneHelp-Grip-balance').isVisible(),true)
    await layout();checkpoint('Compound and balance help')
    await parts();await choose('#tuneSystem','powertrain');await choose('#tunePart-engine','2')
    await adjust();assert.equal(await at('#tuneSystem').inputValue(),'powertrain')
    await click('button[aria-label="Increase Final drive"]');await click('#tuneFittings summary')
    await click('button[aria-label="Increase Gear 2 ratio"]')
    const t=(await saved()).tuning[0]
    assert.equal(t.parts.engine,2);assert.equal(t.parts.compound,'drift');assert.equal(t.advanced.gear2,1);assert.equal(t.preset,'custom')
    assert.match(await at('#setupActive').textContent(),/Custom/i)
    assert.match(await at('#setupInstalled').textContent(),/2 upgrades/i)
    assert.equal(await at('#setupMetrics').isVisible(),false,'Build details should not crowd first launch')
    await click('.setupSummary > summary')
    assert.equal(await at('#setupMetrics').isVisible(),true)
    assert.notEqual(await at('#setupMetrics small').first().textContent(),'Stock')
    await click('.setupSummary > summary')
    assert.match(await at('output[for=tuneFine-gear2]').textContent(),/:1 \(\+1%\)/)
    await layout();checkpoint('Powertrain and gear calibration')
    await parts()
    for(const [group,part] of [['brakes','brakes'],['chassis','suspension'],['weight','weight']]){
      await choose('#tuneSystem',group);assert.equal(await at('#tunePart-'+part).isVisible(),true);await layout()
    }
    await adjust();assert.equal(await at('#tuneSystem').inputValue(),'tires')
    await parts();assert.equal(await at('#tuneSystem').inputValue(),'weight')
    await choose('#tuneSystem','tires');await p.screenshot({path:out+'/'+label+'-parts.png'})
    await library();checkpoint('All five systems')
    await at('#setupName').fill('Mountain drift');await click('#setupSave');await readNote(/Saved/)
    await at('#setupName').fill('Mountain drift');await click('#setupSave');await readNote(/already in use/)
    const protectedBook=(await saved()).garageSetups
    await manage();await click('#setupReplace');assert.equal(await at('#setupConfirm').isVisible(),true)
    await click('#resetCar');assert.equal(await at('#setupConfirm').isVisible(),false);assert.deepEqual((await saved()).garageSetups,protectedBook);assert.equal((await saved()).tuning[0].preset,'street');await click('#resetCar');assert.deepEqual((await saved()).tuning[0],t);await click('#resetCar');assert.equal(await at('#setupSlot option').count(),1);await click('#setupLoad');assert.deepEqual((await saved()).tuning[0],t)
    await manage();await click('#setupDelete');await click('#setupCancel');assert.equal(await at('#setupSlot option').count(),1);await layout();await p.screenshot({path:out+'/'+label+'-saved.png'});
    // Real storage refusal: never claim success, lose the current tune or remove a slot.
    await p.evaluate(()=>{window._write=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('Full','QuotaExceededError')}})
    await at('#setupName').fill('Not stored');await click('#setupSave');await readNote(/Not saved/);assert.equal(await at('#setupSlot option').count(),1)
    await click('#resetCar');await readNote(/Not saved/);await p.evaluate(()=>{Storage.prototype.setItem=window._write;delete window._write})
    checkpoint('Library edits & undo');await click('#select');await p.reload();await garage();await library();assert.equal(await at('#setupSlot option').count(),1);assert.deepEqual((await saved()).tuning[0],t);assert.deepEqual((await saved()).garageSetups,protectedBook);await click('#next');assert.equal(await at('#setupLibrary').isVisible(),false);await click('#prev');assert.equal(await at('#setupLibrary').isVisible(),true);await manage();await click('#setupDelete');await click('#setupConfirm');assert.equal(await at('#setupLibrary').isVisible(),false);assert.equal((await saved()).tuning[0].parts.engine,2);console.log('PASS',label,w+'×'+h,'garage, parts, live figures, help, advanced ratios, save/load, reset/undo, reload, per-car slots, safe deletion, no horizontal overflow')
  }catch(e){try{await p.screenshot({path:out+'/'+label+'-error.png',timeout:12000});console.error(label,await p.locator('#tunePanel').innerText({timeout:2000}))}catch{}throw e}finally{await c.close()}
}
try{const cases=[['landscape',896,414,true],['portrait',390,844,true],['desktop',1280,800,false]];for(const c of cases.filter(c=>!process.env.WORKSHOP_SIZE||c[0]===process.env.WORKSHOP_SIZE))await test(...c);assert.deepEqual(errors,[])}finally{await browser.close();await server?.close()}
