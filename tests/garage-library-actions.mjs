// Fast isolated browser coverage of the real library, using the production
// preference transaction in two same-origin tabs. No renderer or GPU needed;
// garage-workshop-ui.mjs separately enters the full game via Home → Garage.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const fixture=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main id="tunePanel"></main>
<script type="module">
import {installSetupLibrary,savedSetupSection} from '/src/garage-setup-library.js'
import {selectPreset,tuneAdvanced,tuneParts} from '/src/physics/profiles.js'
import {loadPreferences,writePreferences,rememberPreferenceDefaults} from '/src/preferences.js'
import '/src/tuning.css'
const panel=document.querySelector('#tunePanel');panel.innerHTML=savedSetupSection+'<p class="setupNotice" role="status"></p>'
const q=s=>panel.querySelector(s),io=()=>localStorage,state=loadPreferences(io);state.variant=0
state.tuning??=[];state.tuning[0]??=selectPreset(null,'street');rememberPreferenceDefaults(state)
q('section').hidden=false
const current=()=>state.tuning[0],commit=action=>writePreferences(io,state,action)
function change(t,action){const old=current();state.tuning[0]=t;if(commit(action)!==false)return true;state.tuning[0]=old;q('.setupNotice').textContent='Not saved';return false}
const library=installSetupLibrary(q,state,current,change,commit,text=>q('.setupNotice').textContent=text,'Not saved')
library.syncLibrary()
window.fixture={current,fit:(p,engine,gear)=>change(tuneAdvanced(tuneParts(selectPreset(null,p),{engine}),{gear2:gear}))}
</script>`
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'})
await server.listen();const origin=server.resolvedUrls.local[0],browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--disable-gpu','--disable-dev-shm-usage']})
const errors=[]
try{
  const c=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:896,height:414},serviceWorkers:'block'})
  await c.route('**/library-fixture',r=>r.fulfill({contentType:'text/html',body:fixture}))
  const open=async()=>{const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));await p.goto(origin+'library-fixture');await p.waitForFunction(()=>window.fixture);return p}
  const a=await open(),rows=async p=>p.locator('#setupSlot option').allTextContents(),disk=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  const fit=(p,key,eng,gear)=>p.evaluate(([k,e,g])=>{if(!window.fixture.fit(k,e,g))throw Error('fit failed');return window.fixture.current()},[key,eng,gear])
  const manage=async p=>{if(!await p.locator('#setupManage').evaluate(n=>n.open))await p.locator('#setupManage summary').tap()}
  async function save(p,key){await p.getByLabel('Save current build as a new setup').fill(key);await p.locator('#setupName').press('Enter')}
  async function beginRename(p){await manage(p);await p.getByRole('button',{name:'Rename',exact:true}).tap();return p.getByLabel('New name',{exact:true})}
  const first=await fit(a,'drift',2,3);await save(a,'Wet');const second=await fit(a,'highway',1,-2);await save(a,'Dry')
  assert.deepEqual(await rows(a),['Wet','Dry']);const original=await disk(a),byName=(d,name)=>Object.entries(d.garageSetups[0]).find(([,v])=>v.name===name)
  assert.deepEqual(byName(original,'Wet')[1].tuning,first);assert.deepEqual(byName(original,'Dry')[1].tuning,second)
  await a.getByLabel('Choose a saved setup').selectOption({label:'Wet'})
  assert.deepEqual((await disk(a)).tuning[0],second,'browsing must not fit');assert.match(await a.locator('#setupChoice').innerText(),/Drift.*1 upgraded part$/)
  assert.equal(await a.locator('#setupRename').isVisible(),false,'secondary edits off the main path')
  await a.locator('#setupName').fill('Unrelated new copy')
  const rn=await beginRename(a);assert.equal(await rn.inputValue(),'Wet');assert.equal(await rn.evaluate(n=>document.activeElement===n&&n.selectionStart===0&&n.selectionEnd===n.value.length),true)
  await rn.fill('Dry');await rn.press('Enter');assert.equal(await rn.getAttribute('aria-invalid'),'true');assert.match(await a.locator('#setupRenameError').innerText(),/already in use/)
  assert.deepEqual(await disk(a),original)
  await rn.fill('Harbor');await rn.press('Escape');assert.equal(await a.locator('#setupConfirm').isVisible(),false);assert.equal(await a.locator('#setupRename').evaluate(n=>document.activeElement===n),true)
  assert.deepEqual(await disk(a),original,'editing and cancelling never writes')
  await beginRename(a);await rn.fill('Harbor');await rn.press('Enter')
  const renamed=await disk(a);assert.equal(byName(renamed,'Harbor')[0],byName(original,'Wet')[0]);assert.deepEqual(byName(renamed,'Harbor')[1].tuning,first);assert.deepEqual(renamed.tuning[0],second);assert.equal(await a.locator('#setupName').inputValue(),'Unrelated new copy');assert.deepEqual(await rows(a),['Harbor','Dry'])
  await a.getByRole('button',{name:'Apply to car'}).tap();assert.deepEqual((await disk(a)).tuning[0],first)
  await a.locator('#setupSlot').selectOption({label:'Dry'});await manage(a);await a.getByRole('button',{name:'Replace',exact:true}).tap()
  await a.locator('#setupSlot').selectOption({label:'Harbor'});assert.equal(await a.locator('#setupConfirm').isVisible(),false);assert.deepEqual(byName(await disk(a),'Dry')[1].tuning,second)
  await a.locator('#setupSlot').selectOption({label:'Dry'});await manage(a);await a.locator('#setupReplace').tap();await a.getByRole('button',{name:'Replace setup',exact:true}).tap();assert.deepEqual(byName(await disk(a),'Dry')[1].tuning,first)
  const b=await open();await b.locator('#setupSlot').selectOption({label:'Harbor'});const concurrent=await beginRename(b);await concurrent.fill('Stale')
  await a.locator('#setupSlot').selectOption({label:'Harbor'});await beginRename(a);await rn.fill('Harbor night');await rn.press('Enter')
  await concurrent.press('Enter');assert.equal(await b.locator('.setupNotice').innerText(),'Not saved');assert.equal(byName(await disk(b),'Stale'),undefined);assert.deepEqual(byName(await disk(b),'Harbor night')[1].tuning,first)
  await manage(a);await a.locator('#setupDelete').tap();await a.locator('#setupCancel').tap();assert.equal(await rows(a).then(x=>x.length),2)
  await a.locator('#setupDelete').tap();await a.getByRole('button',{name:'Delete setup',exact:true}).tap();assert.deepEqual(await rows(a),['Dry']);assert.deepEqual((await disk(a)).tuning[0],first)
  await a.reload();await a.waitForFunction(()=>window.fixture);assert.deepEqual(await rows(a),['Dry']);assert.deepEqual((await disk(a)).tuning[0],first)
  // The fitted tune changed in another tab, but A still sees the same
  // local values as the selected slot. This must not report a no-op success.
  const newer=await open();await fit(newer,'highway',1,-2)
  await a.getByRole('button',{name:'Apply to car'}).tap()
  assert.equal(await a.locator('.setupNotice').innerText(),'Not saved','do not report a selected build as durably fitted on a stale no-op')
  assert.deepEqual((await disk(a)).tuning[0],second)
  // Prepare a confirmation, then update the same slot elsewhere. Even if
  // replacing it would be a no-op in the first tab, don't claim success.
  await manage(a);await a.locator('#setupReplace').tap()
  await manage(newer);await newer.locator('#setupReplace').tap();await newer.locator('#setupConfirm').tap()
  await a.locator('#setupConfirm').tap();assert.equal(await a.locator('.setupNotice').innerText(),'Not saved')
  assert.deepEqual(byName(await disk(a),'Dry')[1].tuning,second)
  await fit(newer,'drift',2,3)
  const stale=await open()
  await manage(newer);await newer.locator('#setupDelete').tap();await newer.locator('#setupConfirm').tap()
  await stale.getByRole('button',{name:'Apply to car'}).tap()
  assert.equal(await stale.locator('.setupNotice').innerText(),'Not saved','do not fit a snapshot removed after the tab rendered')
  assert.deepEqual((await disk(newer)).tuning[0],first);assert.equal((await disk(stale)).garageSetups,undefined)
  assert.deepEqual(errors,[])
  console.log('PASS touch and keyboard: save, preview without fitting, rename in place, duplicate, cancel, exact apply, safe replace/delete, conflicting second tab, stale apply/replace, reload')
}finally{await browser.close();await server.close()}
