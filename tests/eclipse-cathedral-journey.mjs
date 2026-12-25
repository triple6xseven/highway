// Local, isolated Chromium. Does not launch radio, use user's saves, submit
// records, relocate a car, or step the world with synthetic pose/velocity.
// --root=/path/to/integrated-tree --out=/tmp/eclipse-proof
// --physics-only: real routes, opposite second choices, divider/plaza and split without rendering. --final-review:
// unchanged physics, one centre-lane input run per orientation for final visuals.
// --lod-recheck: one landscape run, 3 fixed frames plus the same moving window.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,realpath,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
const args=Object.fromEntries(process.argv.slice(2).map(s=>s.slice(2).split('=')))
const root=resolve(args.root||fileURLToPath(new URL('../',import.meta.url)))
const source=()=>{try{return execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim()}catch{return null}}
const out=resolve(args.out||await mkdtemp(join(tmpdir(),'cathedral-journey-'))),route=15
await mkdir(out,{recursive:true})
const modules=await realpath(join(root,'node_modules')),cache=await mkdtemp(join(tmpdir(),'cathedral-vite-cache-'))
const server=await createServer({root,cacheDir:cache,configFile:false,logLevel:'error',appType:'custom',server:{
  fs:{allow:[root,modules]},watch:null,hmr:false,host:'127.0.0.1',port:0}})
server.middlewares.use('/cathedral-lab',(_req,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas></canvas><div id="dash"></div>')})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const summary=[]
  for(const orientation of ((Object.hasOwn(args,'physics-only')||Object.hasOwn(args,'lod-recheck'))?['landscape']:['landscape','portrait'])){
    const sourceAtStart=source()
    const viewport=orientation==='portrait'?{width:375,height:667}:{width:667,height:375}
    const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max']
    const ctx=await browser.newContext({...phone,screen:viewport,viewport,deviceScaleFactor:1,serviceWorkers:'block'})
    const errors=[]
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
    await ctx.routeWebSocket('**/*',s=>s.close())
    try{
      const p=await ctx.newPage()
      p.on('pageerror',e=>errors.push(e.message))
      p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
      await p.goto(origin+'/cathedral-lab')
      const data=await p.evaluate(async({route,quality,control,physicsOnly,review,sideFrames,lod,orientation})=>{
        const [{makeWorld},{Drift},{selectPass,passes},{startPass,activatePass,passCommand,stepPass,encodePass,verifyPass,tougeKey},
          {normalizeGraphics},{stepSeconds},{setWeather},{SplitGame},{ReplayTape},
          {eclipseBranchCenter,eclipseSeparated,eclipseForks}]=await Promise.all([
          import('/src/world.js'),import('/src/drift.js'),import('/src/touge-track.js'),import('/src/touge-run.js'),
          import('/src/graphics.js'),import('/src/physics/version.js'),import('/src/conditions.js'),
          import('/src/split-game.js'),import('/src/replay/tape.js'),control===null?import('/src/course-design/eclipse-cathedral-contract.js'):Promise.resolve({})])
        const index=control!==null?control:route,strict=control===null
        const options={adaptiveQuality:false,target:'60',resolution:100,effects:'auto'}
        const canvas=document.querySelector('canvas'),world=physicsOnly?null:await makeWorld(canvas,document.querySelector('#dash'),null,
          {ios:true,android:false,tier:'standard'},normalizeGraphics(options),quality)
        const gl=world?.renderer.getContext(),stats=[],runs=[],pixel=new Uint8Array(4)
        const complete=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        const quant=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
        const ease=t=>{t=quant(t);return t*t*t*(10+t*(-15+6*t))}
        const forks=dir=>dir===1?eclipseForks:[...eclipseForks].reverse().map(f=>[...f].reverse().map(q=>2400-q))
        function target(s,dir,[first,second]){
          if(!strict)return 0
          const fork=forks(dir),merge=fork[0][4]+15,split=fork[1][1]-45
          const blend=ease((s-merge)/(split-merge))
          const lane=(first+(second-first)*blend)*ease(s/(fork[0][1]-40))
          return eclipseBranchCenter(dir===1?s:2400-s,lane)
        }
        // Same input-only controller as the route's physics qualification.
        // Look-ahead follows the actual branch tangent, not a lane ID or
        // a prewritten pose. On the shared deck it can choose another road.
        function input(race,choice,override,speed=strict?24:16){
          const p=race.player,d=p.dynamics,t=typeof override==='function'?override:
            Number.isFinite(override)?()=>override:s=>target(s,race.course.direction,choice)
          const k=race.course.curvature(p.s+5),factor=Math.max(.5,1-k*p.x),along=p.v/factor
          const x=t(p.s),dx=(t(p.s+.25)-t(p.s-.25))/.5,dd=(t(p.s+.25)-2*x+t(p.s-.25))/.0625
          const turn=k*p.v*p.v/factor+dd*along*along-1.10*(p.x-x)-3.4*(p.vx-dx*along)
          const angle=turn*race.setup.wheelbase/Math.max(100,p.v*p.v)
          const steering=(angle+(p.slip+.13*d.yawRate)*.65)/(race.setup.lock*.86*(1-.91*p.v*p.v/(135+p.v*p.v)))
          return {steer:quant(steering,-1,1),throttle:quant(.13+.5*(speed-p.v)),brake:quant(.3*(p.v-speed-.25),0,.5),handbrake:0,nitro:false}
        }
        const sceneReady=()=>new Promise(r=>requestAnimationFrame(()=>r()))
        async function render(g,id){
          const draw=()=>world.draw(g,false,'chase',stepSeconds,0,false,false,false,false)
          for(let n=0;n<3;n++){draw();await sceneReady()}
          // Short distribution at a reproducible real driving pose; includes
          // CPU submission AND forced completion using a software GPU here.
          const durations=[]
          for(let n=0;n<5;n++){
            const start=performance.now();draw();complete();durations.push(performance.now()-start)
          }
          durations.sort((a,b)=>a-b)
          const report=world.report(),[w,h]=report.resolution,bytes=new Uint8Array(w*h*4)
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
          let low=255,high=0,mean=0
          for(let i=0;i<bytes.length;i+=16){const v=(bytes[i]+bytes[i+1]+bytes[i+2])/3;low=Math.min(low,v);high=Math.max(high,v);mean+=v}
          if(high-low<28||mean<=0||gl.getError()!==0||gl.isContextLost())throw Error('Missing/invalid scene: '+id)
          const png=canvas.toDataURL('image/png').split(',')[1]
          stats.push({id,s:g.player.s,x:g.player.x,width:w,height:h,draws:report.draws,triangles:report.triangles,
            geometries:report.geometries,textures:report.textures,shaders:report.shaders,submitAndReadbackMs:{n:5,min:durations[0],median:durations[2],max:durations[4]},
            heapBytes:performance.memory?.usedJSHeapSize??null,png})
        }
        const choices=sideFrames?[[-1,-1],[1,1]]:strict&&!review?[[-1,1],[0,0],[1,-1]]:[[0,0]]
        for(const choice of choices){
          const [side]=choice
          selectPass(index)
          const race=new Drift(668,strict?2:0),main=side===0,timed=main||strict&&!sideFrames
          if(!startPass(race,timed?'attack':'practice',1,{index,preset:'sport'})||race.course.index!==index)throw Error('Route did not launch: '+index)
          race.quickStart=true;activatePass(race,{throttle:1});setWeather(race,'clear')
          if(strict&&passes[race.course.index]?.[0]!=='Eclipse Cathedral')throw Error('Wrong route: '+passes[race.course.index]?.[0])
          const stations=lod?[[30,'entrance'],[610,'first'],[1170,'middle']]:
            main?[[30,'entrance'],...(review?[[150,'approach'],[330,'first-fork']]:[]),
              [610,'first'],[1170,'middle'],...(review?[[1490,'second-fork']]:[]),[1760,'last'],[2350,'finish']]:
              sideFrames?[[610,side<0?'left':'right']]:[[610,side<0?'left':'right'],[1760,side<0?'right-second':'left-second']]
          const p=race.player,checks=[],film=new ReplayTape(),moving=[]
          const visits=[0,0],reached=[0,0]
          let samples=0,worst=0,entered=0,contacts=race.hits,warps=race.warps??0,ticks=0,steerSteps=0
          for(;ticks<30000&&!(timed?race.pass.finished:p.s>=race.course.length);ticks++){
            const u=input(race,choice);if(Math.abs(u.steer)>.02)steerSteps++
            race.step(stepSeconds,passCommand(race,u));stepPass(race);film.tick(race,u)
            if(!Number.isFinite(p.x+p.v+p.s))throw Error('Nonfinite pose')
            const bounds=race.course.corridorBounds?.(p.s,p.x)??{min:-race.course.halfWidth,max:race.course.halfWidth},physical=race.course.station(p.s)
            if(p.x<bounds.min-1e-6||p.x>bounds.max+1e-6)throw Error('Pose left actual road')
            worst=Math.max(worst,Math.abs(p.x-target(p.s,race.course.direction,choice)))
            if(strict){
              for(const [i,row] of forks(race.course.direction).entries())if(p.s>row[2]+10&&p.s<row[3]-10){
                if(!eclipseSeparated(physical))throw Error('Expected real divided deck')
                samples++;visits[i]++
                if(bounds.lane===choice[i])entered++
                reached[i]=Math.max(reached[i],Math.abs(p.x))
              }
            }else if(p.s>=535&&p.s<=1855){samples++;if(Math.abs(p.x)<5)entered++}
            if(!physicsOnly&&main&&p.s>=570&&moving.length<28&&ticks%4===0){
              const start=performance.now()
              world.draw(race,false,'chase',4*stepSeconds,0,false,false,false,false)
              complete()
              const {draws,triangles,geometries,textures}=world.report()
              moving.push({s:p.s,ms:performance.now()-start,draws,triangles,geometries,textures})
              await sceneReady()
            }
            if(stations[checks.length]&&p.s>=stations[checks.length][0]){
              const [,label]=stations[checks.length];checks.push({label,s:p.s,x:p.x,v:p.v})
              if(!physicsOnly)await render(race,label)
              if(sideFrames)break
            }
          }
          const summary={side,choice,ticks,steerSteps,crossedFinish:p.s>=race.course.length,eventFinished:race.pass.finished,metres:p.s,hits:race.hits-contacts,warps:(race.warps??0)-warps,samples,entered,worst,visits,reached,checks,
            replayIndex:film.read(film.duration)?.course?.index}
          const completed=sideFrames||(timed?race.pass.finished&&!race.pass.invalid:summary.crossedFinish)
          const branchTravel=!strict||visits[0]>0&&(sideFrames||visits[1]>0)&&choice.every((lane,i)=>
            (sideFrames&&i===1)||(lane?reached[i]>63:reached[i]<1))
          if(!completed||!samples||!steerSteps||race.hits!==contacts||summary.warps||
            entered!==samples||worst>5||!branchTravel||summary.replayIndex!==index)
            throw Error('Input-only run failed: '+JSON.stringify(summary))
          if(main&&!physicsOnly){
            const measured=moving.slice(4),time=measured.map(x=>x.ms).sort((a,b)=>a-b)
            if(time.length!==24)throw Error('Missing moving-frame samples')
            const span=k=>[Math.min(...measured.map(x=>x[k])),Math.max(...measured.map(x=>x[k]))]
            summary.movingWindow={frames:time.length,station:span('s'),median:time[11],p95:time[22],max:time[23],draws:span('draws'),triangles:span('triangles'),geometries:span('geometries'),textures:span('textures')}
          }
          if(timed){
            const pack=encodePass(race,{paint:0,rim:0})
            summary.ghostVerified=verifyPass(pack,1,index)
            summary.ghostForeign=verifyPass(pack,1,index===14?0:14)
            summary.keysSeparate=tougeKey('attack',1,index)!==tougeKey('attack',1,0)
          }
          runs.push(summary);film.clear()
        }
        let separator=null
        if(strict&&!review&&!sideFrames){
          // Counterexample: three offsets can also be driven on one painted
          // plane. Try crossing a solid divider; repeat on the merged deck.
          const g=new Drift(668,2)
          startPass(g,'practice',1,{index,preset:'sport'});activatePass(g,{throttle:1})
          const p=g.player;let wallX=-Infinity,openX=-Infinity,attempts=0,ticks=0,wallHits=0
          for(;ticks<30000&&p.s<2350;ticks++){
            const barrier=p.s>530&&p.s<690,merged=p.s>1030&&p.s<1300,before=g.hits
            const u=input(g,[0,0],barrier?65:merged?11.8:0,18)
            g.step(stepSeconds,u);stepPass(g)
            if(barrier){
              wallX=Math.max(wallX,p.x);attempts++;wallHits+=g.hits-before
              if(g.course.corridorBounds(p.s,p.x).lane!==0)throw Error('Crossed a closed median')
            }
            if(merged&&!eclipseSeparated(g.course.station(p.s)))openX=Math.max(openX,p.x)
          }
          separator={ticks,hits:g.hits,wallHits,warps:g.warps??0,wallX,openX,attempts,station:p.s}
          if(!attempts||wallX>=9.5||wallHits===0||separator.hits!==wallHits||openX<=9.5||p.s<2350||separator.warps)
            throw Error('Divider behaves like paint or persists after merge: '+JSON.stringify(separator))
        }
        const profiles=[{variant:0,nick:'P1',paint:0,rim:0},{variant:1,nick:'P2',paint:1,rim:0}]
        const pair=new SplitGame('downhill',index,profiles,{tunes:[],handling:'sport',weather:'clear'},668)
        const splitVisits=[[0,0],[0,0]],splitStartWarps=pair.games.map(g=>g.warps??0)
        if(strict&&!review&&!sideFrames)for(let frame=0;frame<9000&&pair.games.some(g=>g.player.s<1790);frame++){
          const states=pair.games.map((g,seat)=>{
            const sign=seat?1:-1
            return input(g,[sign,sign],s=>sign*Math.max(2,Math.abs(target(s,g.course.direction,[sign,sign]))),20)
          })
          if(!pair.advance(4*stepSeconds,states,frame*(4000/120)))throw Error('Split clock overflow')
          for(const [seat,g] of pair.games.entries())for(const [i,row] of eclipseForks.entries())
            if(g.player.s>row[2]+10&&g.player.s<row[3]-10){
              if(g.course.corridorBounds(g.player.s,g.player.x).lane!==(seat?1:-1))throw Error('Split seat left branch')
              splitVisits[seat][i]++
            }
        }
        const split=pair.games.map(g=>({index:g.course.index,side:g.course.direction,name:passes[g.course.index][0],variant:g.player.variant,
          peer:g.match.friend.nick,metres:g.player.s,x:g.player.x,remoteX:g.match.remote.x,hits:g.hits,warps:(g.warps??0)-splitStartWarps[g.match.seat],visits:splitVisits[g.match.seat]}))
        if(strict&&!review&&!sideFrames&&!(split[0].x< -63&&split[1].x>63&&split[0].remoteX===split[1].x&&split[1].remoteX===split[0].x&&split.every(g=>g.metres>=1790&&!g.hits&&!g.warps&&g.visits.every(n=>n>0))))throw Error('Split seats: '+JSON.stringify(split))
        world?.dispose()
        return {stats,runs,split,separator}
      },{route,orientation,quality:args.quality||'high',physicsOnly:Object.hasOwn(args,'physics-only'),review:Object.hasOwn(args,'final-review')||Object.hasOwn(args,'lod-recheck'),lod:Object.hasOwn(args,'lod-recheck'),sideFrames:Object.hasOwn(args,'side-frames'),control:args.control===undefined?null:Number(args.control)})
      assert.deepEqual(errors,[])
      for(const row of data.stats){
        const raw=Buffer.from(row.png,'base64');delete row.png
        assert(raw.byteLength>15000&&row.draws>0&&row.triangles>1000&&row.geometries>0&&row.textures>0)
        row.sha256=createHash('sha256').update(raw).digest('hex')
        await writeFile(join(out,orientation+'-'+row.id+'.png'),raw)
      }
      if(!Object.hasOwn(args,'side-frames')){
        const timed=args.control===undefined?data.runs:data.runs.filter(r=>r.side===0)
        for(const run of timed){
          assert.equal(run.ghostVerified,true);assert.equal(run.ghostForeign,false);assert.equal(run.keysSeparate,true)
        }
      }
      assert(data.split.every(r=>r.index===(args.control===undefined?route:Number(args.control))))
      summary.push({orientation,quality:args.quality||'high',sourceAtStart,sourceAtEnd:source(),browser:browser.version(),...data});console.log(orientation, data.runs.map(r=>[r.side,r.ticks,+r.worst.toFixed(2)]),data.stats.length,'frames')
      await writeFile(join(out,'report.json'),JSON.stringify(summary,null,2))
    }finally{await ctx.close()}
  }
  console.log('PASS',out)
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
