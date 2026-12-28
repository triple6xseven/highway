// A conservative continuous source proof, not a guessed cap or a mere
// maximum of admitted examples. Called only against pinned original source.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
export async function proveFourTileClear(work,grid,biomes,pockets,probes) {
 const text=async p=>readFile(join(work,p),'utf8')
 const [air,bio,atlas,g,pocket]=await Promise.all(['src/city/air.js','src/city/biomes.js','src/city/atlas.js','src/city/grid.js','src/city/pockets.js'].map(text))
 // These exact source expressions establish the real function being bounded;
 // fail on coefficient, periodic blend, mask, reef or smoothing drift.
 const source=(s,...clauses)=>{for(const clause of clauses)assert(s.includes(clause),`source proof drift: ${clause}`)}
 source(air,'const waterTint=[.37,0,0,0,0,.21,0,0,.77]','const ax=skyAxis(wrap(p.x+warpX(p.x,p.z))),az=skyAxis(wrap(p.z+warpZ(p.x,p.z)))','const col0=Math.floor(ax),row0=Math.floor(az)','const fx=smooth(.105,.895,ax-col0),fz=smooth(.105,.895,az-row0)','const n=(col0+i%2+4)%3+3*((row0+(i>>1)+4)%3)','const w=(i%2?fx:1-fx)*(i>1?fz:1-fz)','wet+=w*waterTint[n]','const strength=influence(p.x,p.z,900,-660+720*q,238,270)','wet=Math.max(wet,depth)','return Math.abs(x)<=district?x/district:Math.sign(x)*(1+.5*(Math.abs(x)-district)/(half-district))')
 source(bio,'const tau=Math.PI*2/size','40*Math.sin(z*tau*3)+23*Math.sin((x*2+z*5)*tau)','51*Math.sin(x*tau*2+1.4)+14*Math.cos((z*4-x*5)*tau)','rx=220,rz=286','if(Math.abs(dx)>rx+43||Math.abs(dz)>rz+43)return 0')
 source(atlas,'export const reefCenter=840','reefX=352,reefZ=550,reefCorner=32','const b=Math.abs(wrap(z+reefCenter))-reefZ+reefCorner','return 1-smooth(-20,5,reefBoundary(x,z))','const t=clamp((n-a)/(b-a),0,1)','return t*t*(3-2*t)')
 source(g,'export const wrap=n=>n-size*Math.floor((n+half)/size)')
 source(pocket,'if(Math.abs(dx)>=b.rx||Math.abs(dz)>=b.rz)return 0')
 assert.equal(grid.size,2160);assert.equal(grid.district,480);assert.equal(grid.reefCenter,840)
 const x=[-120,120],z=[0,240],period=grid.size
 // Closure proof includes the open upper-edge limits. Adjacent image
 // rectangles are included; centers within [-1080,1080] mean farther
 // images cannot yield a smaller distance for this region.
 const distance=(r,c)=>{assert(c>=-1080&&c<=1080);return Math.min(...[-1,0,1].map(n=>Math.max(r[0]-c-n*period,c+n*period-r[1],0)))}
 assert(distance(x,900)>238+43)
 for(const b of biomes.biomes)assert(distance(x,b.x)>220+43||distance(z,b.z)>286+43,`biome ${b.id}`)
 for(const b of pockets.cityPockets)assert(distance(x,b.x)>=b.rx||distance(z,b.z)>=b.rz,`pocket ${b.id}`)
 // On the closure z+840∈[840,1080]. Absolute wrapped z≥840 even
 // at the wrap discontinuity ±1080; rounded rectangle b≥322, a<0,
 // boundary≥290>5 gives exact oceanDepth=0 everywhere.
 assert(z[0]+grid.reefCenter===840&&z[1]+grid.reefCenter===1080&&840-550>5&&120-352+32<0)
 assert(120+40+23<480&&240+51+14<480&&51+14<480)
 // tau < 3/1000; Hermite slope 1.5/.79 < 19/10; the adjacent
 // bilinear palette slopes never exceed max(waterTint)-min=77/100.
 // Wrapped lattice cells join continuously because f(0)=0,f(1)=1
 // and adjacent source rows/columns reuse the exact same palette entry.
 // Each coordinate derivative bound applies across all cell boundaries.
 assert(2*Math.PI/2160<.003);assert(1.5/.79<1.9)
 // These integer products independently verify conservative outward
 // rational derivative bounds (46,235,172,56 from exact warp derivatives).
 // |dWx/dx|<=46*tau, |dWx/dz|<=235*tau,
 // |dWz/dx|<=172*tau, |dWz/dz|<=56*tau.
 const denominator=100n*10n*1000n*480n
 const dx=77n*19n*(1000n+46n*3n+172n*3n),dz=77n*19n*(235n*3n+1000n+56n*3n)
 assert(dx*10000n<51n*denominator&&dz*10000n<58n*denominator)
 // 80×80 source samples, floor to the preceding exact 3m lattice
 // sample (<3m in either axis, including points arbitrarily near open
 // upper edges); 25 actual supplementary seam/edge samples retained.
 // Use raw source Double, not a narrowed Float32 or native estimate.
 assert.equal(probes.length,6425);const lattice=probes.slice(0,6400)
 let maximum=0
 for(let i=0;i<6400;i++){const p=lattice[i];assert.equal(p.x,-120+3*(i%80));assert.equal(p.z,3*Math.floor(i/80));assert.equal(p.expected[13],0);assert(p.rawSubmerged>=0&&p.rawSubmerged<.089);maximum=Math.max(maximum,p.rawSubmerged)}
 assert(maximum>.088&&maximum<.089)
 // .089+3*(.0051+.0058)=.1217; chosen Float32 cap .122 leaves
 // .0003 slack above the outward rational envelope, far below the
 // original stock shader's >.15 shallow caustic activation threshold.
 const bound=(890n+3n*(51n+58n));assert.equal(bound,1217n)
 const cap=Math.fround(.122);assert(cap>.1217&&cap<.15)
 return {region:[-120,120,0,240],latticeCount:lattice.length,latticeMax:maximum,dxUpper:.0051,dzUpper:.0058,continuousUpper:.1217,cap,reefDepth:0,causticThreshold:.15,maskCounts:[1,biomes.biomes.length,pockets.cityPockets.length]}
}
