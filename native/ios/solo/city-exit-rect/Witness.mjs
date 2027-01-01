// Source execution of the authenticated original JS. Instrumentation only
// classifies the exact selected wall branch; final physics also runs untouched.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve,dirname} from 'node:path'
import {pathToFileURL} from 'node:url'
const [repo,out]=process.argv.slice(2).map(p=>resolve(p))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim()
assert.equal(process.versions.node,'24.24.0')
assert.equal(git('rev-parse',pin+':src'),tree)
const temp=await mkdtemp(join(tmpdir(),'hwy-exit-witness-'))
try{
 const tar=join(temp,'source.tar');git('archive','-o',tar,pin,'src')
 execFileSync('tar',['-xf',tar,'-C',temp]);await writeFile(join(temp,'package.json'),'{"type":"module"}')
 const load=n=>import(pathToFileURL(join(temp,'src',n+'.js')).href)
 const [{chunks,chunkIndex,insideSolid},{elevation},{City,floorAt},{setWeather},{walls},{mouthRailTopAt},{climbs,approach},{mountainSampler,tougeLength}]=await Promise.all(['city/blocks','city/atlas','city/drive','conditions','city/walls','city/mouth-rails','city/climbs','touge-track'].map(load))
 const wallURL=join(temp,'src','city','walls.js')
 let code=await readFile(wallURL,'utf8')
 // Only two exact branch witnesses, without recomputing source geometry.
 function edit(a,b){assert.equal(code.split(a).length,2,a);code=code.replace(a,b)}
 code=code.replace(/(from\s+['"])(\.[^'"]+)(['"])/g,(_,a,p,b)=>a+pathToFileURL(resolve(dirname(wallURL),p)).href+b)
 code+='\nexport const observed=[];\n'
 edit('if(shallow&&Math.abs(rounded.nx*nz-rounded.nz*nx)>1e-7){',
      'if(shallow&&Math.abs(rounded.nx*nz-rounded.nz*nx)>1e-7){\n      observed.push({kind:"rounded",serial:b.serial})')
 const face='    strike(game,rail?nx*rail.c+nz*rail.s:nx,rail?nz*rail.c-nx*rail.s:nz,\n      depth,s*nx-c*nz,c*nx+s*nz,corner?pin:centre-span,corner?pin:centre+span,length,width,b,bottom,top)'
 edit(face,'    observed.push({kind:"face",serial:b.serial,nx:rail?nx*rail.c+nz*rail.s:nx,nz:rail?nz*rail.c-nx*rail.s:nz,depth,forward:s*nx-c*nz,right:c*nx+s*nz,low:corner?pin:centre-span,high:corner?pin:centre+span,bottom,top})\n'+face)
 const trace=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
 const games=[new City(668,31,'sport'),new City(668,31,'sport')]
 for(const g of games)setWeather(g,'clear')
 function state(g){
  const p=g.player,d=p.dynamics
  return {body:{x:p.x,z:p.z,altitude:p.altitude,mx:p.mx,mz:p.mz,azimuth:p.azimuth,s:p.s,yawRate:d.yawRate,rollRate:p.rollRate,pitchRate:p.pitchRate,airV:p.airV,airborne:!!p.airborne,reverse:!!p.reverse,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,bankRate:d.bankRate,endRate:d.endRate},
   history:{hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm,hitSide:p.hitSide}}
 }
 function install(g,x,z,a,mx,mz,yaw){
  const p=g.player,d=p.dynamics
  Object.assign(p,{x,z,altitude:elevation(x,z),mx,mz,azimuth:a,s:17,rollRate:0,pitchRate:0,airV:0,airborne:false,reverse:false,tumbleRoll:0,tumblePitch:0,hits:0,invulnerable:0,impact:0,impactSpeed:0,scrape:0,hitArm:null,hitSide:null})
  Object.assign(d,{yawRate:yaw,bankRate:0,endRate:0})
  g.hits=0;g.bump=-1;g.time=5
  return state(g)
 }
 const floorRows=[],contactRows=[],mouthRows=[],owners=[184,205,207],members={}
 function floor(owner,x,z,alt){
  if(chunkIndex(x,z)!==owner || alt< -100||alt>500)return
  const f=floorAt(x,z,alt,{})
  assert(!f.ramp && (!f.structure || Number.isInteger(f.structure.serial)),'unadmitted special floor')
  const kind=f.structure?(f.structure.mouthRail?'mouthRail':'solid'):'terrain'
  floorRows.push({owner,x,z,altitude:alt,y:f.y,gx:f.gx,gz:f.gz,kind,serial:f.structure?.serial??-1,
                  inside:insideSolid(x,alt,z),insideMargin:insideSolid(x,alt,z,2.5)})
 }
 for(const owner of owners){
  const t=chunks[owner]
  assert.equal(t.floorRamps?.length??0,0);assert(!t.heliosPool)
  members[owner]=t.nearby.map(b=>b.serial)
  for(const dx of [-59.75,-45,-20,0,20,45,59.75])for(const dz of [-59.75,-45,-20,0,20,45,59.75]){
   const x=t.x+dx,z=t.z+dz,y=elevation(x,z);floor(owner,x,z,y);floor(owner,x,z,y+0.6)
  }
  for(const b of t.nearby){
   const r=b.mouthRail,c=r?.c??1,s=r?.s??0,hw=r?.hw??b.w/2,hd=r?.hd??b.d/2
   const world=(u,v)=>[b.x+u*c+v*s,b.z-u*s+v*c]
   // Top/inside and strict oriented corners. Include source broad AABB
   // negative corners, tiny either-side offsets, and periodic images.
   for(const u of [-hw-.01,-hw,-hw+.01,0,hw-.01,hw,hw+.01])for(const v of [-hd-.01,-hd,-hd+.01,0,hd-.01,hd,hd+.01]){
    const [x,z]=world(u,v)
    if(chunkIndex(x,z)!==owner)continue
    const top=r?mouthRailTopAt(b,x,z):b.top
    if(r)mouthRows.push({owner,serial:b.serial,x,z,top})
    for(const h of [elevation(x,z),b.y-.001,b.y+.001,top-1.31001,top-1.30999,top-.27001,top-.26999,top-.001,top,top+.001])floor(owner,x,z,h)
   }
   if(r){
    for(const x of [b.x-b.w*.49,b.x+b.w*.49])for(const z of [b.z-b.d*.49,b.z+b.d*.49]){
     if(chunkIndex(x,z)!==owner)continue
     const top=mouthRailTopAt(b,x,z)
     floor(owner,x,z,top-.4)
     floor(owner,x+2160,z-2160,top-.4)
    }
   }
   const radius=.135,L=2.38-radius,W=1.14-radius
   for(const a of [0,.37,-1.2,Math.PI/2,-2.6]){
    const sn=Math.sin(a),cs=Math.cos(a),ls=sn*c+cs*s,lc=cs*c-sn*s
    const ex=radius+L*Math.abs(ls)+W*Math.abs(lc),ez=radius+L*Math.abs(lc)+W*Math.abs(ls)
    for(const side of [-1,1])for(const gap of [-.35,-.18,-.045,.04]){
     // Face, diagonal and corner false positives. Actual source predicate
     // determines which rows are rounded; they are refusal, not activation.
     for(const [u,v] of [[side*(hw+ex+gap),0],[0,side*(hd+ez+gap)],[side*(hw+ex+gap),side*(hd+ez+gap)],[side*(hw+ex+gap),.82*hd]]){
      const [x,z]=world(u,v)
      if(chunkIndex(x,z)!==owner)continue
      const floor=floorAt(x,z,elevation(x,z),{})
      if(floor.structure||floor.ramp)continue // grounded terrain-only response
      const d=Math.hypot(x-b.x,z-b.z),ux=(x-b.x)/(d||1),uz=(z-b.z)/(d||1)
      for(const speed of [0,5]){
       const mx=-ux*speed,mz=-uz*speed
       const input=install(games[0],x,z,a,mx,mz,speed>0?.16:0)
       install(games[1],x,z,a,mx,mz,speed>0?.16:0)
       trace.observed.length=0
       walls(games[0],input.body.altitude,[b]);trace.walls(games[1],input.body.altitude,[b])
       const expected=state(games[0]);assert.deepEqual(state(games[1]),expected,"source instrumentation changed result")
       assert(trace.observed.length<=1)
       contactRows.push({owner,serial:b.serial,input,expected,observation:trace.observed[0]??null})
      }
     }
    }
   }
  }
 }
 let constants={}
 for(const i of [1,11]){
  const g=climbs.find(g=>g.index===i);constants[i]={base:elevation(g.x,g.z),slope:-mountainSampler(g.index).grade(tougeLength)*approach}
 }
 console.log('ASHLEY_EXIT_ORIGINAL_WITNESS',JSON.stringify({floorRows:floorRows.length,mouthRows:mouthRows.length,contactRows:contactRows.length,faces:contactRows.filter(r=>r.observation?.kind==='face').length,rounded:contactRows.filter(r=>r.observation?.kind==='rounded').length,owners,members,constants}))
 await writeFile(out,JSON.stringify({sourceRevision:pin,sourceTree:tree,floorRows,mouthRows,contactRows,members,constants})+'\n',{flag:'wx'})
}finally{await rm(temp,{recursive:true,force:true})}
