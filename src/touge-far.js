import * as T from 'three'
import {eclipseBranchBounds} from './course-design/eclipse-cathedral.js'
import {makeBasslineCityLayer} from './course-design/bassline-v5-city.js'
import {basslineMusicUniforms,basslineMusicGLSL} from './touge-bassline-sky.js'

// Standalone routes own one extra depth-tested batch beyond their detailed
// 120 m sections. These are distant landforms, never substitutes for the
// road collision, close silhouettes, lights, or City-connected geometry.
// A bend can put a station's radial offset behind the chase camera, or
// inside the far layer's 126 m exclusion from a *different* section.
// Place the existing silhouettes across the approach sightlines, keeping
// their palette, geometry, lap wrap and single draw unchanged.
const scenes={
  8:{style:'salt',ink:[0x657a89,0x88aaad,0xb7c9b0],haze:0x9ca8a7,marks:[
    [188,-174,147,35,13],[391,244,154,56,19],[595,-206,140,56,11],[811,194,163,76,15],
    [1100,-217,179,77,16],[1385,186,165,44,14],[1643,-188,126,56,10],[1956,210,177,70,19],[2224,-181,163,49,12]]},
  9:{style:'crag',ink:[0x52667e,0x748ba1,0xabc0c9],haze:0x9cabc0,marks:[
    [154,114,104,75,47],[455,-239,129,91,67],[653,235,118,86,57],[940,-188,144,82,72],
    [1177,161,137,88,68],[1558,-229,110,103,71],[1727,223,103,68,46],[2205,-161,151,108,67],[2258,192,97,57,38]]},
  10:{style:'relay',ink:[0x303a69,0x535586,0x8e88aa],haze:0x655f88,marks:[
    [297,-104,124,71,29],[470,135,124,67,36],[722,-145,155,90,25],[920,123,92,55,26],
    [1303,-152,133,66,33],[1564,126,122,61,24],[1750,-118,102,72,29],[2055,163,163,108,41],[2273,-96,103,59,25]]},
  11:{style:'sunline',ink:[0x544364,0x8f6485,0xc18ba6],haze:0xb888ae,marks:[
    // Offshore Art Deco districts and their tide-dark foundations. Tall
    // capstones alternate sides; long lower banks leave breaks around them.
    [150,-105,113,102,56],[273,117,127,81,34],[491,-100,117,91,36],[645,157,140,104,50],
    [797,-131,188,94,35],[1055,72,93,76,30],[1144,72,79,79,57],[1213,94,117,84,37],
    [1511,-107,125,83,52],[1602,149,126,101,43],[1800,-139,179,93,26],[1964,127,132,88,48],
    [2157,-111,147,71,55],[2309,123,140,94,34]]},
  12:{style:'rest',ink:[0x26373e,0x3e5551,0x607271],haze:0x52665f,marks:[
    [203,-93,96,63,12],[425,122,115,84,20],[711,-140,144,68,13],[986,99,99,66,14],
    [1181,-132,116,75,12],[1503,116,125,66,17],[1761,-140,129,85,11],[1974,131,116,91,15],[2208,-115,114,49,15]]},
  15:{style:'cathedral',ink:[0x161323,0x35283f,0x5d456c],haze:0x382951,marks:[
    [170,-178,80,71,86],[420,185,91,91,80],[730,-185,103,84,108],
    [995,205,120,106,98],[1585,195,104,96,116],[1880,-199,105,95,119]]},
  16:{style:'bassline',ink:[0x091225,0x1a294d,0x513773],haze:0x241857,marks:[
    [120,-148,78,66,100],[290,170,102,72,86],[510,-161,112,86,117],[710,178,106,82,102],[892,-166,108,74,128],[1100,164,94,83,98],[1272,-177,116,83,108],[1475,186,95,86,114],[1670,-174,92,76,108],[1880,172,111,85,134],[2075,-156,112,91,105],[2280,172,114,82,100]]},
  13:{style:'caldera',ink:[0x252839,0x434259,0x666477],haze:0x58546b,marks:[
    [147,-94,106,82,26],[347,139,124,100,28],[556,-128,120,67,29],[865,111,112,92,29],
    [1207,-129,131,72,29],[1495,119,106,82,30],[1639,-147,132,77,31],[1851,103,113,74,27],[2149,-116,102,57,24]]}
}
const sea=-49,seaInk=[0x6a587d,0x59446e,0x53315f,0x5c376b,0x523368,0x55436e,0x6a587d]
const offsets=[-583,-247,-111,0,111,247,583]
const outline=[[-.54,-.27],[-.23,-.52],[.26,-.46],[.55,-.15],[.44,.36],[.12,.52],[-.37,.47]]
const ledges=[[-.50,-.50],[.50,-.50],[.50,.50],[-.50,.50]]
const maxReach=505
export const farPassLimit=1000

export function buildFarPass(route,sampler){
  const spec=scenes[route]
  if(!spec)return null
  const positions=[],colors=[],anchors=[],faces=[],slots=new WeakMap()
  // Only Bassline has hinged acoustic fins. A normalized, signed-byte
  // rest-to-open offset keeps their mounts fixed without matrix buffers.
  const folds=route===16?[]:null
  // These facades use only a handful of authored paints. Decode each hex
  // once per bake, respecting the current Three color-management settings.
  const palette=new Map(),origin=new T.Vector3(),waterPoint=new T.Vector3()
  const [ink,shade,edge]=spec.ink
  let cos=1,sin=0,wet=0
  function at(s,x){
    sampler.point(s,x,origin)
    const theta=sampler.heading(s)
    cos=Math.cos(theta);sin=Math.sin(theta)
  }
  function p(x,y,z,c){return [origin.x+x*cos-z*sin,y,origin.z+x*sin+z*cos,c]}
  function tri(...vs){
    for(const vertex of vs){
      let slot=slots.get(vertex)
      if(slot===undefined){
        const [x,y,z,c]=vertex
        slot=positions.length/3
        slots.set(vertex,slot)
        if(folds)for(let j=4;j<7;j++)folds.push(Math.round(127*Math.max(-1,Math.min(1,(vertex[j]??0)/24))))
        positions.push(x,y,z)
        anchors.push(origin.x,origin.y,origin.z,wet)
        let color=palette.get(c)
        if(!color){color=new T.Color().setHex(c);palette.set(c,color)}
        colors.push(color.r,color.g,color.b)
      }
      faces.push(slot)
    }
  }
  function quad(a,b,c,d){tri(a,b,c);tri(a,c,d)}
  function ring(shape,y,w,d,x,z,col,lean=0){
    return shape.map(([a,b],i)=>p(x+w*a+lean*(i%2?.46:1),y,z+d*b,col))
  }
  function wall(a,b){
    for(let i=0;i<a.length;i++){const j=(i+1)%a.length;quad(a[i],a[j],b[j],b[i])}
  }
  function cap(a){for(let i=1;i<a.length-1;i++)tri(a[0],a[i],a[i+1])}
  function plateau(y,w,d,h,x=0,z=0,tilt=0,crag=-1){
    const lowest=ring(outline,y-h*.28,w,d,x,z,ink)
    const middle=ring(outline,y+h*.17,w*.98,d*.9,x,z,shade,tilt*.23)
    const upper=ring(outline,y+h*.77,w*.56,d*.61,x-w*.09,z+d*.05,edge,tilt)
    if(crag>=0){
      // A broken glacier crest, not the flat cap used for tidal islands.
      // Keep exactly seven rim vertices: the lit seracs and dark saddles
      // belong to the same rock, not an extra layer of far geometry.
      const heights=[.30,.88,.15,.57,.07,.68,.34]
      for(let j=0;j<upper.length;j++){
        const cut=heights[(j+crag)%7]
        upper[j][1]+=h*(cut-.44)
        middle[j][1]+=h*(cut-.55)*.34
        upper[j][3]=cut>.57?edge:cut<.3?ink:shade
      }
    }
    wall(lowest,middle);wall(middle,upper);cap(upper)
  }
  function terrace(y,w,d,h,x,z,base=shade,lip=edge,balcony=0){
    const low=ring(ledges,y,w,d,x,z,base),roof=ring(ledges,y+h,w*.94,d*.94,x,z,lip)
    wall(low,roof);cap(roof)
    if(balcony){
      // Small opening band wrapping the visible terrace corner. No lit
      // sprites or repeated windows at this viewing scale.
      const a=y+h*.38,b=y+h*.49,span=w*.44,deep=d*.44,ink=0x74546f
      for(const sign of [-1,1]){
        const face=z+sign*d*.492
        quad(p(x-span,a,face,ink),p(x+span,a,face,ink),p(x+span,b,face,ink),p(x-span,b,face,ink))
      }
      const face=x-balcony*w*.492
      quad(p(face,a,z-deep,ink),p(face,a,z+deep,ink),p(face,b,z+deep,ink),p(face,b,z-deep,ink))
    }
  }
  const marks=spec.marks
  for(let i=0;i<marks.length;i++){
    const [s,sourceX,w,d,h]=marks[i]
    let x=sourceX
    if(route===15){const side=Math.sign(x),road=eclipseBranchBounds(s,side);x=(side<0?road.min:road.max)+sourceX-15*side}
    at(s,x)
    const y=origin.y,k=Math.sign(x),turn=i%3
    if(spec.style==='salt'){
      plateau(y-10,w,d,h,0,0,k*5)
      terrace(y-4,w*.78,d*.19,2.1,-w*.16,-d*.13,shade,edge)
    }else if(spec.style==='crag'){
      plateau(y-17,w,d,h,0,0,k*10,i)
      plateau(y-9,w*.47,d*.64,h*.68,-w*.31,d*.12,-k*8,i+3)
    }else if(spec.style==='relay'){
      plateau(y-15,w,d,h)
      // A tipped parabolic reflector with a visible pedestal and feed.
      // The broad side faces toward the road instead of reading as a mast
      // end-on. Fourteen triangles, the same allowance as the old tower.
      const a=y+h*.61-15,R=14+turn*1.6,Y=a+20
      const rear=p(4*k,Y-2,-2,ink),disc=p(2*k,Y-.8,-1,shade),rim=[]
      for(let j=0;j<6;j++){
        const t=(j+.5)*Math.PI/3,u=R*Math.cos(t),v=R*Math.sin(t)
        rim.push(p(.65*u+.40*k*v,Y+.82*v,.76*k*u-.34*v,j%3?edge:shade))
      }
      for(let j=0;j<6;j++){
        const next=rim[(j+1)%6]
        tri(disc,rim[j],next)
        if(j%2===0)tri(rear,next,rim[j])
      }
      const foot=p(0,a-.8,.5,ink),L=p(-8,a-3,1,shade),B=p(5,a-3,-6,shade),C=p(6,a-3,8,ink)
      tri(L,B,rear);tri(B,C,rear);tri(C,L,rear)
      const focus=p(-8*k,Y+9,8,edge)
      tri(rim[1],focus,rim[2]);tri(foot,focus,disc)
    }else if(spec.style==='cathedral'){
      // Long-range skyline, distinct from the facade-scale Blender models:
      // elevated black masonry islands, tall paired steeples and crystalline
      // pyramid complexes. One immutable vertex-color batch.
      plateau(y-30,w,d,21,0,0,k*5)
      const floor=y-14
      if(x<0){
        terrace(floor,w*.66,d*.58,h*.50,0,0,shade,edge)
        for(const side of [-1,1]){
          const X=side*w*.26,Z=-d*.19
          terrace(floor,w*.19,d*.21,h*.75,X,Z,ink,shade)
          const base=ring(ledges,floor+h*.75,w*.25,d*.26,X,Z,shade)
          for(let j=0;j<4;j++)tri(base[j],base[(j+1)%4],p(X,floor+h,Z,edge))
        }
        // The large far masses still show a few architectural landmarks:
        // pointed lancets in both elevations and smaller belfry openings.
        // Tessellate them onto the sloped wall, not as floating sprites.
        function lancet(X,Y,W,H,Z,depth,height,side,paint){
          const wallZ=q=>Z+side*(depth*.5*(1.-.06*(q-floor)/height)+.09)
          const a=p(X-W*.5,Y,wallZ(Y),paint),b=p(X+W*.5,Y,wallZ(Y),paint)
          const shoulder=Y+H*.69,top=Y+H
          const c=p(X+W*.5,shoulder,wallZ(shoulder),paint),e=p(X-W*.5,shoulder,wallZ(shoulder),paint)
          quad(a,b,c,e);tri(e,c,p(X,top,wallZ(top),paint))
        }
        for(const side of [-1,1]){
          for(const j of [-1,1]){
            lancet(j*w*.135,floor+h*.12,w*.17,h*.29,0,d*.58,h*.50,side,ink)
            lancet(j*w*.26,floor+h*.47,w*.086,h*.19,-d*.19,d*.21,h*.75,side,ink)
          }
          // The side wall remains articulated as the road bends around it.
          const wallX=q=>side*(w*.33*(1.-.06*(q-floor)/(h*.50))+.09)
          const Y=floor+h*.11,H=h*.29,Z=d*.14,S=Y+H*.69
          const a=p(wallX(Y),Y,-Z,ink),b=p(wallX(Y),Y,Z,ink)
          const c=p(wallX(S),S,Z,ink),e=p(wallX(S),S,-Z,ink)
          quad(a,b,c,e);tri(e,c,p(wallX(Y+H),Y+H,0,ink))
        }
        const roof=ring(ledges,floor+h*.50,w*.7,d*.62,0,0,shade)
        tri(roof[0],roof[1],p(0,floor+h*.72,-d*.31,edge))
        tri(roof[2],roof[3],p(0,floor+h*.72,d*.31,edge))
        quad(roof[1],roof[2],p(0,floor+h*.72,d*.31,edge),p(0,floor+h*.72,-d*.31,edge))
        quad(roof[3],roof[0],p(0,floor+h*.72,-d*.31,edge),p(0,floor+h*.72,d*.31,edge))
      }else{
        const base=ring(ledges,floor,w*.82,d*.82,0,0,shade)
        const cap=p(0,floor+h*.81,0,edge)
        for(let j=0;j<4;j++){
          const next=(j+1)%4
          tri(base[j],base[next],cap)
          // Two inset bands on each pyramid face give the stepped temple
          // a deliberate scale reference, rather than a bare triangle.
          const [a,b]=ledges[j],[c,e]=ledges[next]
          const face=(t,r,paint)=>p((a+(c-a)*t)*w*.82*(1.-r)*1.002,
            floor+h*.81*r,(b+(e-b)*t)*d*.82*(1.-r)*1.002,paint)
          for(const [low,high] of [[.23,.260],[.64,.661]]){
            quad(face(.035,low,edge),face(.965,low,edge),face(.965,high,edge),face(.035,high,edge))
          }
        }
        const top=ring(ledges,floor+h*.87,w*.13,d*.13,0,0,edge)
        const crystal=p(0,floor+h,0,0xc58a7b)
        for(let j=0;j<4;j++)tri(top[j],top[(j+1)%4],crystal)
      }
    }else if(spec.style==='bassline'){
      // An organ-city set into the bank, not a row of illuminated boxes:
      // each district has a foot buried below the valley, two staggered
      // shafts and a distinct instrument that changes the skyline itself.
      // Authored in local metres. The bridge and both towers share the
      // same anchored transformation; bridge ends cannot pull free.
      const pent=[[-.50,-.29],[-.20,-.5],[.50,-.41],[.38,.50],[-.50,.34]]
      const diamond=[[-.50,-.06],[-.07,-.50],[.50,.03],[.09,.50]]
      const style=i%4,centre=y-23,sign=i%2?-1:1
      // Integer part = surface/register; the uninterrupted quarter fraction
      // encodes this district's longitudinal place in the musical score.
      // All rhythms close around the 2400 m lap, with no fourth GPU stream.
      const stationFraction=.25*s/2400
      const tag=(kind,bin)=>{wet=kind*16+(bin+16)%16+stationFraction}
      tag(0,i)
      const floor=ring(pent,centre,w*.94,d*.98,0,0,shade)
      const rock=ring(pent,centre-56,w*1.03,d*1.24,2*k,d*.025,ink)
      // Taper landforms down to the valley, not flat floating block plinths.
      // Cut ledges and an uneven toe keep the five planes legible from both
      // approaches; the load-bearing top under the buildings stays level.
      for(let j=0;j<rock.length;j++)rock[j][1]-=[8,31,16,24,3][(j+i)%5]
      if(style===0){
        const ledge=ring(pent,centre-18,w*1.03,d*1.09,-2*k,d*.012,0x263552)
        for(let j=0;j<ledge.length;j++)ledge[j][1]+=[0,5,-4,8,-3][(j+i)%5]
        wall(rock,ledge);wall(ledge,floor)
      }else wall(rock,floor)
      cap(floor)
      const xa=-w*.235,xb=w*.235,za=-.12*d*sign,zb=.13*d*sign
      const ha=h*[.99,.78,1.08,.61][style],hb=h*[.56,.94,.71,1.03][style]
      const wa=w*[.43,.34,.36,.48][style],wb=w*[.35,.41,.42,.33][style]
      const da=d*[.54,.40,.48,.54][style],db=d*[.47,.56,.40,.54][style]
      function tier(shape,Y,W,D,X,Z,col,twist){
        const co=Math.cos(twist),sn=Math.sin(twist)
        return shape.map(([a,b])=>p(X+a*W*co-b*D*sn,Y,Z+a*W*sn+b*D*co,col))
      }
      function loft(X,Z,H,W,D,side,bin){
        const shape=side>0?diamond:pent,turn=sign*(side>0?.29:-.15)
        const shoulder=[.79,.49,.64,.59][style],lip=[.49,.78,.65,.42][style]
        const lean=side*W*[.34,-.16,.25,-.29][style],crownX=X+lean,crownZ=Z+side*D*.11
        tag(1,bin)
        const foot=tier(shape,centre,W,D,X,Z,ink,0)
        const rib=tier(shape,centre+H*shoulder,W*(style===1?.71:1.04),D*.90,X+lean*.34,Z,side>0?0x35224c:0x264561,turn*.35)
        const capstone=tier(shape,centre+H,W*lip,D*.68,crownX,crownZ,edge,turn)
        wall(foot,rib);wall(rib,capstone);cap(capstone)
        return [crownX,centre+H,crownZ]
      }
      const A=loft(xa,za,ha,wa,da,-1,(i*3+1)%16),B=loft(xb,zb,hb,wb,db,1,(i*3+7)%16)
      const C=ha>hb?A:B
      // Triangular transit deck, its glass sides catch the station light.
      tag(2,(i*5+5)%16)
      const crossY=centre+Math.min(ha,hb)*[.43,.68,.36,.57][style],bridge=[]
      for(const [x,z] of [[xa,za],[xb,zb]])bridge.push([
        p(x,crossY,z-d*.11,0x423a72),p(x,crossY+h*.066,z,0x626e92),p(x,crossY,z+d*.11,0x192940)])
      wall(bridge[0],bridge[1]);cap(bridge[0]);cap(bridge[1])
      // A three-sided folded baffle. Its hinge is fixed at the rib;
      // outer corners unfold toward a second, authored pose. The small
      // packed vectors are world-oriented once, while baking the batch.
      function blade(X,Y,Z,span,drop,reach,dx,dy,dz,accent,wide){
        const a=p(X-2.1,Y+2,Z-2.4,0x383052),b=p(X+2.1,Y-2,Z+2.4,0x2a3049)
        const t=p(X+span,Y+drop,Z+reach,accent),rib=p(X+span*.49,Y+drop*.52+2.5,Z+reach*.49+3.1,0x6593a5)
        const shift=(v,m)=>v.push((dx*cos-dz*sin)*m,dy*m,(dx*sin+dz*cos)*m)
        shift(t,1);shift(rib,.49)
        tri(a,b,rib)
        if(wide){
          // Broad, folded copper leaves alternate with slender reeds.
          // Their shoulders and keel leave an actual notch in silhouette.
          const L=p(X+span*.57-2.8,Y+drop*.57+4,Z+reach*.57-5.3,accent)
          const R=p(X+span*.62+3.3,Y+drop*.62-3,Z+reach*.62+4.4,0x7284a9)
          shift(L,.57);shift(R,.62)
          tri(a,rib,L);tri(L,rib,t);tri(b,R,rib);tri(R,t,rib)
        }else{tri(b,t,rib);tri(t,a,rib)}
      }
      const [cx,cy,cz]=C
      if(style===0||style===2){
        // A fan of organ reeds on the roadward face, in two terraces:
        // the lower registers remain legible even when the crown is cropped.
        for(let j=0;j<4;j++){
          const level=j/3
          tag(3,10+(i*3+j)%6)
          blade(cx,centre+(cy-centre)*(.36+.19*j),cz,
            -k*w*(.26+.10*level),h*(.06+.19*level),sign*d*(.22-.10*level),
            -k*(6+j*1.9),10+3*j,-sign*3.2,0xdfae78,j%2===0)
        }
      }else{
        // Celestial folded sails: an asymmetrical fork with a real void.
        // The tall vanes and shoulder fins have independent pinned roots.
        for(const hand of [-1,1]){
          tag(3,10+(i+hand+6)%6)
          blade(cx+hand*2,cy-4,cz,hand*w*.20,h*(hand<0?.29:.21),sign*d*.13,
            hand*11.7,7,-sign*5,0xd1939d,true)
          tag(3,10+(i+hand+9)%6)
          blade(cx,centre+(cy-centre)*.49,cz,hand*w*.26,h*.12,-sign*d*.17,
            hand*8.4,11,sign*4.6,0x70b6ba)
        }
      }
      // A slim copper-edged suspended canopy crowns the space between
      // shafts. Different anchoring and rise make a harp or a flying vault.
      tag(2,5+i%5)
      const left=p(A[0],A[1]-ha*.18,A[2],0x52668a),right=p(B[0],B[1]-hb*.13,B[2],0x394467)
      const mid=p((xa+xb)*.5,centre+Math.min(ha,hb)*.80+style*2,0,0x9b796f)
      const ridge=p((xa+xb)*.5,mid[1]+4,sign*d*.11,0x9489b0)
      tri(left,mid,ridge);tri(ridge,mid,right)
      wet=0
    }else if(spec.style==='sunline'){
      plateau(sea+16+(y*.26),w,d,h,0,0,k*6)
      const summit=sea+16+y*.26+h*.74,step=w*k*(turn===2?.11:-.08)
      const windows=i===2||i===6||i===10?k:0
      terrace(summit,w*.68,d*.65,h*.25,step,-d*.05,shade,edge,i===2?windows:0)
      if(i%3===1){
        terrace(summit+h*.24,w*.47,d*.35,h*.22,step+w*.08,-d*.09,ink,edge,windows)
      }else{
        const tall=i%4===0||i===6||i===12
        terrace(summit+h*.24,w*(tall?.29:.46),d*.38,h*(tall?.64:.29),step+w*.10,-d*.06,ink,edge,i===2?0:windows)
        terrace(summit+h*(tall?.87:.52),w*(tall?.17:.32),d*.22,h*.14,step+w*.13,-d*.08,shade,edge)
      }
    }else if(spec.style==='rest'){
      plateau(y-10,w,d,h,0,0,k*4)
      // A quiet broken crown, concentrated at the wetland bank,
      // rather than adding illuminated distant forests or lamp batches.
      for(let j=0;j<3;j++){
        const X=(j-1)*w*.17,Y=y-4+h*.58,Z=j*d*.09
        tri(p(X-8,Y,Z,ink),p(X-2+k*j,Y+10+j*3,Z+4,shade),p(X+7,Y,Z,ink))
        tri(p(X-2,Y,Z-5,ink),p(X-2+k*j,Y+10+j*3,Z+4,shade),p(X+3,Y,Z+9,ink))
      }
    }else{
      plateau(y-18,w,d,h,0,0,k*8)
      terrace(y+h*.38-18,w*.66,d*.54,h*.27,-w*.07,7,shade,edge)
    }
  }
  if(route===15){
    // Back ridge underlaps the near terrain, then climbs into the hazed
    // horizon. Its longitudinal profile follows the actual branch edge, so
    // a fork never opens a view straight into the end of a shared platform.
    // 240 additional triangles, still one immutable depth-tested batch.
    const water=new T.Vector3(),f=(s,k,t)=>Math.sin(Math.PI*2*s/2400*k+t)
    for(const sign of [-1,1]){
      for(let s=0;s<2400;s+=120){
        at(s+60,0)
        const row=t=>{
          const road=eclipseBranchBounds(t,sign),outer=sign<0?road.min:road.max
          const crest=39+13*f(t,4,sign*.91)+18*f(t,7,sign*.7)
          return [[90,-21,ink],[118,5+crest*.48,shade],[181,crest+22,edge],[247,4+crest*.40,ink]].map(([r,Y,C])=>{
            sampler.point(t,outer+sign*r,water)
            return [water.x,water.y+Y,water.z,C]
          })
        }
        const a=row(s),b=row(s+120)
        for(let i=0;i<3;i++)quad(a[i],b[i],b[i+1],a[i+1])
      }
    }
  }
  if(route===11){
    wet=1
    // This sheet meets the existing local waves from below. Camera-space
    // mist takes over before its outer edge; there is no visible end cap.
    for(let s=0;s<2400;s+=200){
      at(s+100,0)
      const row=d=>offsets.map((offset,i)=>{
        const v=sampler.point(d,offset,waterPoint)
        return [v.x,sea-.14,v.z,seaInk[i]]
      })
      const a=row(s),b=row(s+200)
      for(let i=0;i<a.length-1;i++)quad(a[i],a[i+1],b[i+1],b[i])
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('farAnchor',new T.Float32BufferAttribute(anchors,4))
  if(folds)geometry.setAttribute('bassFold',new T.Int8BufferAttribute(folds,3,true))
  geometry.setIndex(new T.BufferAttribute(new Uint16Array(faces),1))
  return geometry
}

export function makeFarHorizon(parent,u={}){
  const eye={value:new T.Vector3()},lap={value:new T.Vector3()},mist={value:new T.Color()},reach={value:maxReach}
  const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false})
  // Cathedral's far landmarks never approach the drivable deck. They can
  // stay solid at their closest point, with a continuous twilight haze at
  // their far limit rather than peppering the horizon with discarded pixels.
  // The forced single transparent pass draws *after* the opaque sky and
  // uses ordinary depth to remain behind all local roads and arches.
  const twilight=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false,transparent:true,forceSinglePass:true})
  function configure(mat,cathedral){
    mat.customProgramCacheKey=()=>cathedral?'highway-pass-far-cathedral-2':'highway-pass-far-1'
    mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{farEye:eye,farLap:lap,farMist:mist,farReach:reach})
    shader.vertexShader=`attribute vec4 farAnchor; uniform vec3 farEye,farLap; varying vec3 farView; varying float farWet;\n`+
      shader.vertexShader.replace('#include <project_vertex>',`
        float cycle=floor(dot(farEye-farAnchor.xyz,farLap)/dot(farLap,farLap)+.5);
        vec4 mvPosition=modelViewMatrix*vec4(transformed+cycle*farLap,1.);
        farView=mvPosition.xyz;
        farWet=farAnchor.w;
        gl_Position=projectionMatrix*mvPosition;
      `)
    shader.fragmentShader=`uniform vec3 farMist; uniform float farReach; varying vec3 farView; varying float farWet;\n`+
      shader.fragmentShader.replace('#include <color_fragment>',cathedral?`#include <color_fragment>
        float d=length(farView);
        if(d>=farReach)discard;
        diffuseColor.rgb=mix(diffuseColor.rgb,farMist,.40+.49*smoothstep(115.,farReach,d));
        diffuseColor.a*=1.-smoothstep(392.,farReach,d);
      `:`#include <color_fragment>
        float d=length(farView);
        float rings=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(d>390. && smoothstep(390.,farReach,d)>rings)discard;
        if(farWet<.5 && d<167. && smoothstep(126.,167.,d)<rings)discard;
        diffuseColor.rgb=mix(diffuseColor.rgb,farMist,smoothstep(126.,farReach,d)*.58);
      `)
    }
  }
  configure(material,false);configure(twilight,true)
  // Bassline's city is the same one transparent horizon batch, but owns
  // a separate facade program so no other route acquires music uniforms,
  // changes its shader key or pays per-fragment band work.
  const bassline=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false,transparent:true,forceSinglePass:true})
  configure(bassline,true)
  const baseCompile=bassline.onBeforeCompile,music=basslineMusicUniforms(u)
  // New analyser vectors are optional for isolated fixtures and old hosts.
  // Their phase is supplied by the actual music clock, never wall time.
  const farEnergy=u.musicEnergy??{value:new T.Vector3()},farPhase=u.musicPhase??{value:new T.Vector3()}
  const farAccent=u.musicAccent??{value:new T.Vector3()}
  bassline.customProgramCacheKey=()=> 'highway-pass-far-resonator-city-3'
  bassline.onBeforeCompile=shader=>{
    baseCompile(shader)
    Object.assign(shader.uniforms,music,{farEnergy,farPhase,farAccent})
    shader.vertexShader=`attribute vec3 bassFold;
      uniform vec3 farEnergy,farPhase,farAccent;
      uniform float musicPulse,musicBands[16];
      varying vec3 bassLocal; varying float bassSeed;
      `+shader.vertexShader.replace(
      'vec4 mvPosition=modelViewMatrix*vec4(transformed+cycle*farLap,1.);',`
      bassLocal=transformed-farAnchor.xyz;
      bassSeed=fract(sin(dot(farAnchor.xz,vec2(.1271,.3117)))*43758.5453);
      vec3 e=clamp(farEnergy,0.,1.),hit=clamp(farAccent,0.,1.);
      // A propagating district wave, rather than twelve unsynchronised
      // oscillators: bass follows the road, mids answer in the opposite
      // direction and the high registers fold at a shorter spatial scale.
      float station=4.*fract(farAnchor.w);
      vec3 p=6.2831853*fract(farPhase-vec3(4.,-3.,6.)*station);
      float H=clamp(bassLocal.y+23.,0.,184.);
      // All three motions are driven by the measured spectrum/phase.
      // One shared district pivot keeps glass floors, mounts and bridges
      // attached. Quiet gives exactly the static authored city.
      // Independent, measured transients give a quick mechanical attack.
      // Clip to the original travel envelope, never to screen brightness.
      float lift=H*(min(.158,e.x*(.082+.076*cos(p.x))+.038*hit.x)+.035*clamp(musicPulse,0.,1.));
      vec2 lean=vec2(cos(6.2831853*bassSeed),sin(6.2831853*bassSeed));
      vec2 excursion=lean*(H*.041*clamp(e.y*sin(p.y)+.32*hit.y,-1.,1.));
      float key=clamp(musicBands[int(mod(floor(farAnchor.w+.5),16.))],0.,1.);
      float unfold=min(1.,max(e.z*.68,key)*(.57+.43*cos(p.z))+.25*hit.z);
      vec3 stage=transformed+vec3(excursion.x,lift,excursion.y)+24.*bassFold*unfold;
      vec4 mvPosition=modelViewMatrix*vec4(stage+cycle*farLap,1.);`)
    shader.fragmentShader=`${basslineMusicGLSL}
      uniform vec3 farEnergy,farPhase;
      varying vec3 bassLocal;
      varying float bassSeed;
      float cityHash(float n){n=fract(n*.1031);n*=n+33.33;n*=n+n;return fract(n);}
      float cityLine(float a,float width,float aa){return 1.-smoothstep(width,width+max(.003,aa),abs(a));}
      `+shader.fragmentShader.replace(
      'diffuseColor.rgb=mix(diffuseColor.rgb,farMist,.40+.49*smoothstep(115.,farReach,d));',`
      vec4 envelope=basslineEnergy();
      vec3 energy=max(envelope.xyz,clamp(farEnergy,0.,1.));
      vec3 phase=fract(farPhase);
      float kind=floor((farWet+.01)*.0625),bin=mod(floor(farWet+.5),16.);
      float slot=clamp(musicBands[int(bin)],0.,1.);
      float district=cityHash(bassSeed*131.);
      vec3 indigo=vec3(.11,.08,.28),teal=vec3(.025,.43,.70),magenta=vec3(.55,.055,.32);
      vec3 hue=mix(teal,magenta,smoothstep(.27,.73,district));
      vec3 copper=vec3(.68,.28,.055),silver=vec3(.20,.36,.55);
      // Position derivatives give the actual oriented wall, including the
      // bevels and slanted lofts. This is stable in world metres and does
      // not turn a facade into a screen-aligned equalizer rectangle.
      vec3 dx=dFdx(bassLocal),dy=dFdy(bassLocal);
      vec3 n=cross(dx,dy);n/=max(length(n),.00001);
      vec2 along=vec2(-n.z,n.x)/max(.001,length(n.xz));
      float forward=dot(bassLocal.xz,along);
      vec2 lattice=vec2(forward*.26,bassLocal.y*.23);
      vec2 fw=max(vec2(.003),fwidth(lattice));
      vec2 cell=floor(lattice),local=fract(lattice)-.5;
      float resolve=1.-smoothstep(.38,1.04,max(fw.x,fw.y));
      float vertical=smoothstep(.24,.69,1.-abs(n.y));
      float facade=step(.5,kind)*(1.-step(1.5,kind))*vertical;
      float connector=step(1.5,kind)*(1.-step(2.5,kind));
      float beacon=step(2.5,kind);
      float floorDeck=1.-step(.5,kind);
      // Glass bays have their own dark glazing, mullions and warm/cool
      // window occupancy. Less saturated blue-grey glass separates the
      // luminous interiors from the building's violet edge accents.
      float bay=cityLine(local.x,.345,fw.x)*cityLine(local.y,.265,fw.y)*facade;
      float occupancy=cityHash(cell.x*1.73+cell.y*13.9+bassSeed*117.+bin*21.);
      float window=cityLine(local.x,.265,fw.x)*cityLine(local.y,.178,fw.y)*facade*step(.40,occupancy)*resolve;
      float frame=bay*(1.-cityLine(local.x,.284,fw.x)*cityLine(local.y,.213,fw.y));
      float glass=.48+.31*cityHash(floor(cell.x*.5)+bassSeed*61.)+.14*cos(cell.y*.61);
      float facing=.64+.36*abs(dot(n,normalize(vec3(.48,.32,.82))));
      vec3 midnight=mix(vec3(.007,.012,.036),vec3(.022,.012,.078),district);
      vec3 body=diffuseColor.rgb*.61+midnight+indigo*.055*glass;
      body*=facing;
      body=mix(body,mix(vec3(.009,.028,.064),vec3(.027,.011,.061),district)*glass,bay*.76);
      body+=silver*frame*.085;
      // Different rows answer different real bins. Phase never advances in
      // this material; no fake time animation when audio is stopped.
      float rowBin=mod(bin+floor(cell.y*.4)+floor(cell.x*.37),16.);
      float rowBand=clamp(musicBands[int(rowBin)],0.,1.);
      vec3 lamp=mix(mix(silver,hue,.70),copper,step(.87,occupancy));
      float floorWave=cityLine(fract(bassLocal.y*.027-phase.y+bassSeed*.38)-.5,.045,.18)*energy.y;
      float room=.36+.17*slot+.26*rowBand+.21*floorWave;
      body+=lamp*window*room;
      // Treble can still trace a few glass lintels when the actual antenna
      // is hidden by the road or camera. No random flash or exposure change.
      float lintel=window*step(.72,occupancy)*cityLine(local.y+.14,.034,fw.y);
      float glint=cityLine(fract(forward*.052+bassLocal.y*.009-phase.z+bassSeed)-.5,.065,.14)*energy.z;
      body+=mix(hue,silver,.46)*lintel*(.06+.24*glint);
      // Extruded ribs, service floors and split luminous spines visually
      // articulate the canted glass towers without new polygons.
      float column=fract(lattice.x*.25);
      float rib=cityLine(column-.09,.035,fw.x*.25)*facade;
      float course=cityLine(fract(lattice.y*.20)-.08,.036,fw.y*.20)*facade;
      float seam=cityLine(fract(lattice.x*.5)-.08,.014,fw.x*.5)*facade;
      // A low-band express elevator runs along the vertical conduit; the
      // mid-band glass floor wave is independent of it. Both are visible
      // to a parked observer, including on the larger silhouettes.
      float scan=cityLine(fract(bassLocal.y*.027-phase.x+bassSeed*.6)-.5,.065,.18)*energy.x;
      float bandRail=cityLine(fract(lattice.y*.20)-.08,.014,fw.y*.20)*facade;
      float leanTrack=cityLine(fract(lattice.x*.19+(district-.5)*lattice.y*.042)-.29,.018,.012+fw.x*.19)*facade;
      body+=hue*(rib*(.105+.32*scan)+bandRail*(.12+.18*floorWave)+leanTrack*(.046+.15*scan)+.022*seam);
      body+=silver*course*.055;
      // The suspended transit deck has its own moving mid-band tracers,
      // independent of the vertical towers and treble crown fin.
      float bridgeEdge=cityLine(fract(bassLocal.y*.30)-.11,.095,.075)*connector;
      float bridgeGlass=cityLine(fract(bassLocal.y*.22)-.5,.27,.12)*connector*vertical;
      float posts=cityLine(fract(forward*.19)-.5,.13,.07);
      float transit=cityLine(fract(forward*.065-phase.y+bassSeed)-.5,.075,.18)*energy.y;
      body+=mix(hue,teal,.68)*(bridgeEdge*(.20+.28*transit+.10*slot)+bridgeGlass*(1.-posts)*(.055+.18*transit));
      float beaconStrip=cityLine(fract(bassLocal.y*.22-phase.z)-.5,.12,.17)*energy.z;
      body+=mix(hue,copper,.26)*beacon*(.115+.28*beaconStrip+.12*slot);
      // Distant terraces collect an understated bass reflection, extending
      // the glow beyond the road but never flashing the whole landscape.
      float reflected=floorDeck*(.012+.036*energy.x)*(.55+.45*district);
      // Acoustic bronze fins have folded seams and three offset flutes;
      // the far plinth is a cut-rock bank carrying a tiered service arcade.
      // These follow rest coordinates, so the detail travels with the metal.
      if(beacon>.5){
        float flute=cityLine(fract(forward*.105+bassLocal.y*.065)-.5,.072,fw.x*.42);
        float patina=.5+.5*dot(n,normalize(vec3(.39,.73,-.56)));
        body+=mix(copper,hue,.28)*(.095+.19*patina)+silver*flute*(.095+.18*glint);
      }else if(floorDeck>.5){
        float bench=cityLine(fract((bassLocal.y+23.)*.110)-.07,.052,fw.y*.46);
        float buttress=cityLine(fract(forward*.074)-.5,.065,fw.x*.30);
        float grade=bassLocal.y+23.+3.3*cos(forward*.071+bassSeed*6.);
        float stratum=cityLine(fract(grade*.082)-.34,.10,fw.y*.35);
        float cleft=cityLine(fract(forward*.068+.032*grade)-.13,.052,fw.x*.33);
        float seamWave=cityLine(fract(forward*.023+grade*.011-phase.x+bassSeed)-.5,.075,.15)*energy.x;
        body=mix(body,body*(.59+.20*stratum)+indigo*.055,vertical);
        body+=vertical*(silver*.048*bench+hue*buttress*(.028+.045*scan)+mix(copper,hue,.69)*stratum*(.046+.13*seamWave)+silver*.043*cleft);
      }
      body+=hue*reflected;
      diffuseColor.rgb=mix(body,farMist,.07+.55*smoothstep(135.,farReach,d));`)
  }
  const materialFor=index=>index===16?bassline:index===15?twilight:scenes[index]?material:null
  let mesh=null,route=-1,materialOwned=null
  function release(next){
    // Adjacent authored passes use the *same* program and uniforms. Drop
    // old vertex buffers now, but don't unlink the shared program merely
    // to re-link it on the next pass. A parked/abandoned selection owns
    // no route geometry and an ordinary release always retires the program.
    if(mesh){
      mesh.removeFromParent()
      mesh.geometry.dispose()
      mesh=null
    }
    route=-1
    if(materialOwned&&materialOwned!==materialFor(next)){
      materialOwned.dispose()
      materialOwned=null
    }
  }
  return {update(index,sampler,translation,observer,lapOffset){
    if(index!==route){
      release(index)
      route=index
      const geometry=buildFarPass(index,sampler)
      if(!geometry)return
      mist.value.setHex(scenes[index].haze)
      materialOwned=materialFor(index)
      mesh=new T.Mesh(geometry,materialOwned)
      // The vertices shift to the nearest lap via the same route basis as
      // the detailed sections, so unshifted CPU bounds are not applicable.
      mesh.frustumCulled=mesh.matrixAutoUpdate=false
      mesh.renderOrder=index===15||index===16?-100:90
      parent.add(mesh)
    }
    if(!mesh)return
    mesh.matrix.copy(translation)
    mesh.matrixWorldNeedsUpdate=true
    eye.value.copy(observer)
    lap.value.copy(lapOffset)
  },release,parkGPU(){
    if(mesh)mesh.geometry.dispose()
    else release()
  },lost(){
    // Restorable Three objects keep all their CPU data and replay only the
    // buffer/program upload; detach renderer-generation callbacks on loss.
    if(mesh){mesh.geometry.dispose();mesh.material.dispose()}
    else release()
  }}
}

// Keep the original sub-1000-triangle horizon independently measurable. The
// three Blender districts and their LOD bank exist only while on pass 16.
export function makeFarPass(parent,u={}){
  const horizon=makeFarHorizon(parent,u)
  let city
  return {update(index,sampler,translation,eye,lap){
    horizon.update(index,sampler,translation,eye,lap)
    if(index===16)(city??=makeBasslineCityLayer(parent,u)).update(sampler,translation,eye,lap)
    else if(city){city.release();city=null}
  },release(next){horizon.release(next);city?.release();city=null},
  parkGPU(){horizon.parkGPU();city?.parkGPU()},lost(){horizon.lost();city?.lost()}}
}
