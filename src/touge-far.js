import * as T from 'three'
import {eclipseBranchBounds} from './course-design/eclipse-cathedral.js'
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
  16:{style:'bassline',ink:[0x080a24,0x16123c,0x392275],haze:0x201152,marks:[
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
      // Architectural skyline mass, not another road or solid wall at its
      // draw-range edge. Each city block has an asymmetric three-stack
      // silhouette, a few pale strips and an elevated deck below the road.
      // Reuse the fourth anchor channel for facade/crown/trim on this
      // dedicated route16 material. No new vertex buffer or triangles.
      wet=0
      terrace(y-37,w,d,21,0,0,ink,shade)
      for(let j=0;j<3;j++){
        const X=(j-1)*w*.31,Z=(j===1?-1:1)*d*.14,H=h*[.57,.96,.72][(j+turn)%3],W=w*.25,D=d*.37
        const hue=(i+j)%3===0?0xb535ae:(i+j)%3===1?0x208ccd:0x703acf
        wet=1
        terrace(y-16,W,D,H,X,Z,shade,edge)
        wet=2
        terrace(y-16+H,W*.74,D*.81,3.8,X,Z,ink,hue)
        wet=3
        for(const z of [-1,1]){
          const face=Z+D*z*.488,y0=y-3,y1=y0+H*.52
          quad(p(X-W*.34,y0,face,hue),p(X-W*.12,y0,face,hue),p(X-W*.12,y1,face,hue),p(X-W*.34,y1,face,hue))
        }
      }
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
  geometry.setIndex(new T.BufferAttribute(new Uint16Array(faces),1))
  return geometry
}

export function makeFarPass(parent,u={}){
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
  bassline.customProgramCacheKey=()=> 'highway-pass-far-bassline-city-1'
  bassline.onBeforeCompile=shader=>{
    baseCompile(shader)
    Object.assign(shader.uniforms,music)
    shader.vertexShader='varying vec3 bassLocal; varying float bassSeed;\n'+shader.vertexShader.replace(
      'farWet=farAnchor.w;',`farWet=farAnchor.w;
      bassLocal=transformed-farAnchor.xyz;
      bassSeed=fract(sin(dot(farAnchor.xz,vec2(.1271,.3117)))*43758.5453);`)
    shader.fragmentShader=`${basslineMusicGLSL}
      varying vec3 bassLocal;
      varying float bassSeed;
      float cityHash(float n){n=fract(n*.1031);n*=n+33.33;n*=n+n;return fract(n);}
      `+shader.fragmentShader.replace(
      'diffuseColor.rgb=mix(diffuseColor.rgb,farMist,.40+.49*smoothstep(115.,farReach,d));',`
      vec4 energy=basslineEnergy();
      vec3 hue=bassSeed<.48?vec3(.035,.76,1.):vec3(1.,.04,.42);
      float facade=step(.5,farWet)*(1.-step(1.5,farWet));
      float trim=step(1.5,farWet);
      // The procedural window lattice uses metres on the individual wall,
      // not screen coordinates. Roofs/platforms remain unlit, and a
      // distant window naturally antialiases out instead of flickering.
      vec3 dx=dFdx(bassLocal),dy=dFdy(bassLocal);
      vec3 n=cross(dx,dy);n/=max(length(n),.00001);
      vec2 along=vec2(-n.z,n.x)/max(.001,length(n.xz));
      vec2 lattice=vec2(dot(bassLocal.xz,along)*.175,bassLocal.y*.204);
      vec2 cell=floor(lattice),small=abs(fract(lattice)-.5);
      float lit=step(.42,cityHash(cell.x+cell.y*13.+bassSeed*177.));
      float vertical=smoothstep(.22,.62,1.-abs(n.y));
      float windows=lit*(1.-smoothstep(.17,.28+fwidth(lattice.x),small.x))
        *(1.-smoothstep(.12,.22+fwidth(lattice.y),small.y))*facade*vertical;
      float resolve=1.-smoothstep(.30,.87,max(fwidth(lattice.x),fwidth(lattice.y)));
      float district=.34+.66*cityHash(cell.y+bassSeed*29.);
      float intensity=.54+.25*energy.y*district+.15*energy.z+.04*energy.w;
      // Fine tinted mullions and periodic floor slabs give silent towers
      // depth before the radio starts. Stay quieter than the lit windows.
      float ribs=(1.-smoothstep(.018,.075+fwidth(lattice.x),abs(fract(lattice.x*.5)-.08)))*facade*vertical;
      float cornice=(1.-smoothstep(.018,.065+fwidth(lattice.y),abs(fract(lattice.y*.25)-.03)))*facade*vertical;
      float crownFlow=.5+.5*sin(bassLocal.y*.065+bassSeed*9.);
      float rim=trim*(.13+.16*energy.x*(.52+.48*crownFlow)+.06*basslinePulse());
      // An alluvial platform catches the city's coloured light. This
      // reflected wash means the landscape itself can breathe even if a
      // tight portrait frame sees foundations rather than upper windows.
      float ground=1.-step(.5,farWet);
      float reflection=ground*(.016+.036*energy.x+.020*energy.y)*(.63+.37*district);
      vec3 midnight=mix(vec3(.006,.007,.038),vec3(.024,.009,.071),bassSeed);
      vec3 building=diffuseColor.rgb*.47+midnight+hue*(windows*intensity*resolve+rim+reflection+.025*ribs+.042*cornice);
      diffuseColor.rgb=mix(building,farMist,.09+.49*smoothstep(145.,farReach,d));`)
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
