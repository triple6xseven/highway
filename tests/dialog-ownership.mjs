// The browser queues HTMLDialogElement's close event. A replacement can
// already be open when its predecessor's event is delivered.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {motifs,typeMark} from '../src/vinyl.js'

// The catalog is append-only. Every published non-text motif must have
// its own stable canvas, including stickers introduced after this probe.
const stickerNames=motifs.filter((_,index)=>index!==typeMark)

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,appType:'custom',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
server.middlewares.use('/__dialog_ownership',(_req,res)=>{
  res.setHeader('content-type','text/html')
  res.end(`<!doctype html><div id="garage"><button id="mixPaint">Paint</button><button id="garageVinyl">Vinyl</button></div>
    <div id="hud"></div><button id="showLeader"></button><button id="pace-time"></button><button id="pace-drift"></button><input id="nick">
    <script type="module">
    import {paintPicker} from '/src/paint-picker.js'
    import {vinylLab} from '/src/vinyl-lab.js'
    import {passBoards} from '/src/pass-boards.js'
    const get=id=>document.getElementById(id)
    const saved={variant:0,tunes:[{paint:1}],nick:'Driver',quickMode:'solo',showLeader:false}
    const showroom={body:false,turn:.79,tilt:.42,dragging:false}
    const g={city:false,time:0,handling:'sport',player:{},weather:{mode:'clear'}}
    const board=passBoards(saved,()=>g,()=>{})
    paintPicker(saved,()=>{},()=>{})
    get('garageVinyl').onclick=vinylLab(saved,showroom,()=>{},()=>{})
    window.diagnostics={saved,showroom,board}
    </script>`)
})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const results=[]
  for(const kind of ['paint','vinyl','standings']){
    const page=await browser.newPage({serviceWorkers:'block'}),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    try{
      await page.goto(origin+'/__dialog_ownership')
      await page.waitForFunction(()=>!!window.diagnostics)
      const result=await page.evaluate(async ({kind,stickerNames})=>{
        const {saved,showroom,board}=diagnostics,get=id=>document.getElementById(id)
        const waitClose=d=>new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(new Error('Missing close event: '+d.id)),5000)
          d.addEventListener('close',()=>{clearTimeout(timer);resolve()},{once:true})
        })
        if(kind==='paint'){
          const open=()=>get('mixPaint').click()
          open()
          const d=get('paintStudio'),prior=waitClose(d)
          d.querySelector('#leavePaint').click()
          open()
          await prior
          const active=d.open&&get('garage').classList.contains('mixing')
          const code=get('paintCode');code.value='#123456';code.dispatchEvent(new Event('input'))
          const closed=waitClose(d)
          d.querySelector('.primary').click();await closed
          return active&&saved.tunes[0].coat===0x123456
        }
        if(kind==='vinyl'){
          const open=()=>get('garageVinyl').click()
          open()
          const d=get('vinylLab')
          const shelf=k=>[...d.querySelectorAll('[data-do='+k+'] canvas')]
          const bytes=canvases=>canvases.reduce((v,c)=>v+c.width*c.height*4,0)
          const art=shelf('art'),looks=shelf('looks'),packs=[...d.querySelector('[data-do=packs]').children]
          const click=k=>d.querySelector('[data-do='+k+']').click()
          const sameShelf=(key,canvases)=>{
            const current=shelf(key)
            return current.length===canvases.length&&current.every((c,i)=>c===canvases[i]&&c.isConnected)
          }
          if(new Set(art).size!==stickerNames.length||
            !art.every((c,i)=>c.parentElement.textContent===stickerNames[i]))throw Error('Studio sticker catalog mismatch')
          // Compare every cover and sticker across a native close/reopen without
          // depending on a machine-specific font rasterizer for a golden image.
          async function digest(canvases){
            return Promise.all(canvases.map(async c=>{
              const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data
              return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('')
            }))
          }
          const shots=[]
          for(let round=0;round<3;round++){
            const start={covers:bytes(looks),art:bytes(art)}
            const packsPixels=[]
            for(const b of packs){b.click();packsPixels.push(await digest(looks))}
            click('stickers')
            const stickers=await digest(art)
            const hot=bytes(art)+bytes(looks)
            const closed=waitClose(d);d.close();await closed
            shots.push({start,hot,closed:bytes(art)+bytes(looks),packsPixels,stickers})
            open()
            if(packs.at(-1).getAttribute('aria-pressed')!=='true')throw Error('Studio lost selected pack')
            if(!d.open||!sameShelf('art',art)||!sameShelf('looks',looks))throw Error('Studio gallery did not reopen')
          }
          diagnostics.gallery=shots
          const prior=waitClose(d)
          d.close() // native close, rather than the studio's Cancel button
          open();await prior
          const active=d.open&&get('garage').classList.contains('printing')&&showroom.body
          d.querySelector('[data-do=text]').click()
          d.querySelector('[data-do=save]').click()
          if(d.open)return false
          await waitClose(d)
          return active&&!!saved.tunes[0].ink&&!showroom.body&&showroom.turn===.79&&showroom.tilt===.42
        }
        board.open(8)
        const d=get('descentBoard'),prior=waitClose(d)
        board.close();board.open(9);await prior
        d.querySelector('[data-dir="-1"]').click()
        return d.open&&d.querySelector('[data-dir="-1"]').getAttribute('aria-pressed')==='true'&&
          get('descentTitle').textContent==='Kestrel Shelf'
      },{kind,stickerNames})
      if(kind==='vinyl'){
        const rows=await page.evaluate(()=>diagnostics.gallery)
        const old=process.env.VINYL_GALLERY_BASELINE==='1'
        assert.equal(rows[0].packsPixels.flat().length,24);assert.equal(rows[0].stickers.length,stickerNames.length)
        assert.equal(new Set(rows[0].packsPixels.flat()).size,24);assert.equal(new Set(rows[0].stickers).size,stickerNames.length)
        for(const row of rows){
          assert.deepEqual(row.packsPixels,rows[0].packsPixels);assert.deepEqual(row.stickers,rows[0].stickers)
          assert.deepEqual(row.start,{covers:6*288*72*4,art:old?stickerNames.length*108*62*4:0})
          assert.equal(row.hot,6*288*72*4+stickerNames.length*108*62*4)
          assert.equal(row.closed,old?row.hot:0)
        }
        const {createHash}=await import('node:crypto')
        console.log('Vinyl gallery:',JSON.stringify({open:rows[0].start,hot:rows[0].hot,closed:rows[0].closed,
          cycles:rows.length,pixels:createHash('sha256').update(JSON.stringify([rows[0].packsPixels,rows[0].stickers])).digest('hex')}))
      }
      results.push({kind,result,errors})
    }finally{await page.close()}
  }
  assert.deepEqual(results,results.map(({kind})=>({kind,result:true,errors:[]})))
  console.log('Reopened paint saves the new colour; vinyl saves the new layer and restores the camera; mountain standings still change direction.')
}finally{await browser?.close();await server.close()}
