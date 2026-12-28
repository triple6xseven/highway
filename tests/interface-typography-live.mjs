// Built game assets only. Exercise the same relative URLs at the Pages
// subpath and at the native bundle's root. The DOM is inert in this fixture:
// no game loop, shader work, network sessions or physical-iOS claim.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {createServer} from 'node:http'
import {fileURLToPath} from 'node:url'
import {join,extname} from 'node:path'
import {chromium,devices} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),dist=join(root,'dist')
const assets=await readdir(join(dist,'assets'))
for(const weight of [400,500,600,700])for(const format of ['woff2','woff']){
  const stem=`space-grotesk-latin-${weight}-normal`
  const matches=assets.filter(name=>name.startsWith(stem+'-')&&name.endsWith('.'+format))
  assert.equal(matches.length,1,`Packaged genuine ${weight} face / ${format}`)
  assert.deepEqual(await readFile(join(dist,'assets',matches[0])),
    await readFile(join(root,'node_modules','@fontsource','space-grotesk','files',stem+'.'+format)))
}
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname.replace(/^\/highway(?=\/)/,'')
  const relative=path.replace(/^\//,'')||'index.html'
  const type={'.html':'text/html','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff'}[extname(relative)]
  if(!type||!/^([\w.-]+\/)*[\w.-]+$/.test(relative)||relative.includes('..')){res.writeHead(404);res.end();return}
  try{const body=await readFile(join(dist,relative));res.writeHead(200,{'Content-Type':type});res.end(body)}catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try{
  const origin=`http://127.0.0.1:${server.address().port}`
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-gpu','--disable-dev-shm-usage']})
  for(const base of ['/', '/highway/']){
    const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max']
    const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
    try{
      await ctx.route('**/*',r=>{
        const url=r.request().url(),kind=r.request().resourceType()
        return url.startsWith(origin+'/')&&['document','stylesheet','font'].includes(kind)?r.continue():r.abort()
      })
      const page=await ctx.newPage()
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('response',r=>{if(r.request().resourceType()==='font'&&r.status()!==200)errors.push('Font '+r.status()+': '+r.url())})
      await page.goto(origin+base)
      const loaded=await page.evaluate(async()=>{
        const result=[]
        for(const n of [400,500,600,700]){
          const matches=await document.fonts.load(n+' 16px "Space Grotesk"','Handling garage route')
          result.push(matches.map(face=>[face.weight,face.status]))
        }
        await document.fonts.ready
        return result
      })
      assert.deepEqual(loaded,[400,500,600,700].map(n=>[[String(n),'loaded']]))
      for(const size of [{width:896,height:414},{width:414,height:896}]){
        await page.setViewportSize(size)
        const results=await page.evaluate(()=>{
          const root=document.documentElement
          const show=id=>document.getElementById(id).hidden=false
          const sample=sel=>{
            const node=document.querySelector(sel),style=getComputedStyle(node),rect=node.getBoundingClientRect()
            return {weight:style.fontWeight,family:style.fontFamily,size:Number.parseFloat(style.fontSize),height:rect.height}
          }
          show('garage');show('hud');show('veil');show('options');show('pauseButtons')
          // Typographic styles must not alter the preference scale or the
          // render canvas. Sample visible menu, garage, options and HUD.
          const scale=n=>{
            if(n===100){delete root.dataset.interfaceSize;root.style.removeProperty('--interface-scale')}
            else{root.dataset.interfaceSize=String(n);root.style.setProperty('--interface-scale',String(n/100))}
            return ['#events','#resetCar','#resume','#gas','#canvas','#arcade'].map(sample)
          }
          const results={textScale:getComputedStyle(root).getPropertyValue('-webkit-text-size-adjust'),
            base:scale(100),small:scale(80),large:scale(110)}
          scale(100)
          return results
        })
        const {base:normal,small,large}=results
        assert.equal(results.textScale,'100%')
        for(const row of [normal,small,large]){
          for(let index=0;index<4;index++){
            const item=row[index]
            assert(item.family.includes('Space Grotesk'),JSON.stringify(item))
            assert.equal(item.weight,index<2?'600':'700')
            assert(item.height>0,JSON.stringify(item))
            assert.equal(item.size,normal[index].size)
          }
          assert.equal(row[4].height,size.height)
        }
        // The ride card still scales, while compact actions honor their
        // minimum touch target even at the smallest selected UI scale.
        for(const [row,factor] of [[small,.8],[large,1.1]]){
          assert(row[0].height>=43.5)
          assert(Math.abs(row[5].height/normal[5].height-factor)<.03,JSON.stringify([size,factor,normal[5],row[5]]))
        }
        console.log(base,size,normal.slice(0,4))
      }
      assert.deepEqual(errors,[])
    }finally{await ctx.close()}
  }
}finally{await browser?.close();await new Promise(r=>server.close(r))}
