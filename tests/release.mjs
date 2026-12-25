// Run against the existing dist/ bundle, mounted as it is on GitHub Pages.
import { swipeLock } from './lock-gesture.js'
import assert from 'node:assert/strict'
import { readdir } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { radioStations } from '../src/radio-stations.js'

const root = new URL('../', import.meta.url)
const dist = fileURLToPath(new URL('dist/', root))
const files = await readdir(dist, {recursive:true, withFileTypes:true})
assert(!files.some(entry => /(?:^|\/)reflex-rival-worker(?:[-.]|$)/.test(entry.name)),
  'The offline Pages bundle must not ship the retired live opponent worker')
const server = await preview({
  root:fileURLToPath(root), base:'/highway/',
  preview:{host:'127.0.0.1', port:0, strictPort:true, open:false}
})
let browser
try {
  const [url] = server.resolvedUrls.local
  browser = await chromium.launch({
    args:['--enable-webgl', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage']
  })
  const context = await browser.newContext({hasTouch:true, viewport:{width:720,height:360}})
  // Suppress automatic nearby-player discovery during the first local load.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'onLine', {value:false})
    // A real controller on a developer machine can appear after the first tap.
    // Test touch first, then hot-plug explicitly on every CI machine.
    window.testPads=[]
    Object.defineProperty(navigator,'getGamepads',{value:()=>window.testPads})
  })
  await context.route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.abort())
  const page = await context.newPage()
  page.setDefaultTimeout(90000)
  const errors = []
  function issue(message) {
    console.error(message)
    errors.push(message)
  }
  page.on('pageerror', error => issue(error.stack ?? error.message))
  page.on('console', message => {
    if (message.type() === 'error') issue(message.text())
  })
  page.on('response', response => {
    if (response.status() >= 400) issue(response.status() + ' ' + response.url())
  })
  const ready = () => page.waitForFunction(() => window.highwayReport?.().draws > 0)
  const expectedBuild = process.env.GITHUB_SHA?.slice(0,10) || 'local'
  const verifyBuild = async () => {
    const status = page.locator('#buildStatus')
    assert(await status.isHidden(), 'Fresh or current offline release must not show an update')
    assert.equal(await page.locator('#buildRevision,#buildAge').count(),0,'No public build clock')
    const id=await page.evaluate(()=>highwayReport().build)
    assert.equal(id, expectedBuild, 'Diagnostics identify the loaded bundle')
    return id
  }
  const expectedStationCards = [
    ...Object.entries(radioStations).map(([id,{label,localTrack}]) => ({id,kind:localTrack?'local':'live',label,icons:[true]})),
    {id:'classic',kind:'local',label:'Classic',icons:[true]},
    {id:'afterglow',kind:'local',label:'Afterglow',icons:[true]}
  ]
  const verifyStationCards = async () => {
    const cards = await page.locator('#rideStations > button').evaluateAll(buttons => buttons.map(button => ({
      id:button.dataset.id ?? button.dataset.track,
      kind:button.hasAttribute('data-id')&&!button.hasAttribute('data-local-track') ? 'live' : 'local',
      label:button.querySelector('b')?.textContent,
      icons:[...button.querySelectorAll('em svg path')].map(path => !!path.getAttribute('d')?.trim())
    })))
    assert.deepEqual(cards, expectedStationCards, 'Every station and local soundtrack needs one rendered icon')
  }

  console.log('Loading', url)
  await page.goto(url)
  await ready()
  const freshBuild = await verifyBuild()
  assert.equal(await page.evaluate(() => highwayReport().control), 'touch', 'Fresh touch-only profiles start with Arrows')
  assert.equal(await page.locator('#wheelSide [aria-pressed=true]').getAttribute('data-value'),'center')
  await verifyStationCards()
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated')
  const cached = await page.evaluate(async () => {
    const {scope} = await navigator.serviceWorker.ready
    const name = (await caches.keys()).find(key => key.startsWith('highway:' + scope + ':'))
    if (!name) throw new Error('No Highway cache for ' + scope)
    const cache = await caches.open(name)
    return (await cache.keys()).map(request => request.url)
  })
  const expected = files.filter(entry => entry.isFile())
    .map(entry => relative(dist, join(entry.parentPath, entry.name)))
    .filter(path => path !== 'sw.js')
    .map(path => new URL(path.split(sep).map(encodeURIComponent).join('/'), url).href)
  assert.deepEqual(cached.sort(), expected.sort(), 'Incomplete offline cache')
  console.log('Verified', cached.length, 'cached release assets')

  await context.setOffline(true)
  const response = await page.reload({waitUntil:'domcontentloaded'})
  assert(response?.ok() && response.fromServiceWorker(), 'Offline navigation must be served by the PWA')
  await ready()
  assert.equal(await verifyBuild(), freshBuild, 'Offline home must identify the same loaded bundle')
  await verifyStationCards()
  await page.locator('#openGarage').tap()
  await page.locator('#garageBody').tap()
  const clearGap = (above,below) => page.evaluate(([a,b]) =>
    document.querySelector(a).getBoundingClientRect().bottom <= document.querySelector(b).getBoundingClientRect().top,[above,below])
  assert(await clearGap('#handling','#garagePages'),'Garage tabs cover the car description')
  await page.locator('#browseCars').tap()
  assert(await clearGap('#catalog header','#catalog section'),'Collection header overlaps the grid')
  await page.keyboard.press('Escape')
  assert(await page.locator('#catalog').isHidden() && await page.locator('#workshop').isVisible())
  // The actual offline garage must expose mechanical choices and named builds.
  // Do not hydrate a tune in storage directly or bypass the mobile controls.
  await page.locator('#garageTuning').tap()
  await page.locator('.setupNav [data-page=parts]').tap()
  assert(await page.locator('#tuneSystem').isHidden())
  const gripBefore=await page.locator('#setupGrip').textContent()
  await page.locator('#tunePart-compound button[data-value=drag]').tap()
  const readGarage=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  assert.equal((await readGarage()).tuning[0].parts.compound,'drag')
  assert.notEqual(await page.locator('#setupGrip').textContent(),gripBefore)
  await page.locator('.setupNav [data-page=adjust]').tap()
  await page.getByRole('button',{name:'Help: Grip balance'}).tap()
  assert.match(await page.locator('#tuneHelp-Grip-balance').textContent(),/←.*→/)
  await page.locator('.setupNav [data-page=saved]').tap()
  await page.locator('#setupName').fill('Release build')
  await page.locator('#setupSave').tap()
  assert.equal(Object.values((await readGarage()).garageSetups[0])[0].tuning.parts.compound,'drag')
  await page.locator('#resetCar').tap()
  assert.equal((await readGarage()).tuning[0].parts,undefined)
  assert.equal(await page.locator('#setupSlot option').count(),1,'Reset must not delete the named build')
  await page.locator('#leaveGarage').tap()
  // Exercise the first-run arrow controls without selecting a preset.
  await page.locator('#arcade').tap()
  for (const id of ['left','right','gas','brake']) {
    assert(await page.locator('#'+id).isVisible(), 'Missing selected Arrow control '+id)
  }
  assert.equal(await page.evaluate(() => highwayReport().speed), 0, 'Arcade starts parked')
  assert(await page.locator('#autoDrive').isHidden(),'Gas Lock is opt-in on a fresh install')
  await page.locator('#pause').tap()
  await page.locator('#viewTab').tap()
  await page.locator('#arrangeViewHud').tap()
  for(let i=0;i<32&&await page.locator('#layoutSelection').textContent()!=='Gas lock';i++)
    await page.locator('#layoutSelection').tap()
  await page.getByRole('button',{name:'Show Gas lock while driving',exact:true}).tap()
  await page.locator('#layoutBar').getByRole('button',{name:'Save',exact:true}).tap()
  await page.locator('#resume').tap()
  await swipeLock(page)
  await page.waitForFunction(() => highwayReport().metres > 10)
  const frame = await page.evaluate(() => {
    const gl = document.querySelector('#canvas').getContext('webgl2')
    return {...highwayReport(), webgl2:!!gl && !gl.isContextLost()}
  })
  assert(frame.arcade && frame.phase === 'drive' && frame.assisted && frame.speed > 0, 'Arcade did not accelerate')
  assert(frame.webgl2 && !frame.lost, 'No active WebGL 2 context')
  assert(frame.draws > 0 && frame.triangles > 0 && frame.shaders > 0, 'Empty WebGL scene')
  await page.evaluate(()=>window.testPads.push({
    connected:true,index:0,id:'Wireless Controller',mapping:'standard',
    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))
  }))
  await page.waitForFunction(()=>highwayReport().control==='gamepad')
  assert(await page.locator('#relic').isVisible())
  await page.locator('#pause').tap()
  await page.locator('#cameraTab').click()
  await page.locator('#camera [data-value=driver]').click()
  await page.locator('#resume').click()
  await page.waitForFunction(()=>highwayReport().view==='driver'&&highwayReport().wheel?.rx>0)
  assert(await page.locator('#dash').isHidden())
  await page.locator('#switchView').click()
  await page.waitForFunction(()=>highwayReport().view==='chase')
  await page.locator('#pause').click()
  await page.locator('#controlsTab').click()
  await page.locator('#arrangeTouch').click()
  assert(await page.locator('#layoutBar').isVisible())
  assert(await page.locator('#relic.selectedControl').isVisible())
  await page.keyboard.press('Escape')
  assert(await page.locator('#layoutBar').isHidden())
  assert.deepEqual(errors, [])
  console.log('Offline Arcade running in WebGL 2:', Math.floor(frame.metres), 'm,', frame.draws, 'draws,', frame.triangles, 'triangles')
} finally {
  await Promise.all([browser?.close(), server.close()])
}
