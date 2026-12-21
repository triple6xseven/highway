import * as T from 'three'

// Standalone routes own one extra depth-tested batch beyond their detailed
// 120 m sections. These are distant landforms, never substitutes for the
// road collision, close silhouettes, lights, or City-connected geometry.
const scenes={
  8:{style:'salt',ink:[0x657a89,0x88aaad,0xb7c9b0],haze:0x9ca8a7,marks:[
    [188,-174,147,35,13],[391,244,154,56,19],[595,-206,140,56,11],[811,194,163,76,15],
    [1100,-217,179,77,16],[1385,186,165,44,14],[1643,-188,126,56,10],[1956,210,177,70,19],[2224,-181,163,49,12]]},
  9:{style:'crag',ink:[0x52667e,0x748ba1,0xabc0c9],haze:0x9cabc0,marks:[
    [205,179,104,75,47],[438,-220,129,91,67],[687,180,118,86,57],[957,-205,144,82,72],
    [1211,226,137,88,68],[1490,-222,110,103,71],[1727,192,103,68,46],[2120,-226,151,108,67],[2258,192,97,57,38]]},
  10:{style:'relay',ink:[0x303a69,0x535586,0x8e88aa],haze:0x655f88,marks:[
    [229,-169,124,71,29],[487,200,124,67,36],[773,-210,155,90,25],[954,164,92,55,26],
    [1218,-217,133,66,33],[1496,191,122,61,24],[1750,-183,102,72,29],[2055,228,163,108,41],[2290,-161,103,59,25]]},
  11:{style:'sunline',ink:[0x544364,0x8f6485,0xc18ba6],haze:0xb888ae,marks:[
    // Offshore Art Deco districts and their tide-dark foundations. Tall
    // capstones alternate sides; long lower banks leave breaks around them.
    [235,-158,113,102,56],[324,182,127,81,34],[457,-117,117,91,36],[645,222,140,104,50],
    [763,-184,188,94,35],[1055,72,93,76,30],[1144,72,79,79,57],[1213,60,117,84,37],
    [1460,-172,125,83,52],[1602,190,126,101,43],[1800,-204,179,93,26],[1964,192,132,88,48],
    [2140,-176,147,71,55],[2292,188,140,94,34]]},
  12:{style:'rest',ink:[0x26373e,0x3e5551,0x607271],haze:0x52665f,marks:[
    [203,-158,96,63,12],[425,187,115,84,20],[711,-205,144,68,13],[901,164,99,66,14],
    [1198,-197,116,75,12],[1435,181,125,66,17],[1676,-205,129,85,11],[1974,196,116,91,15],[2259,-180,114,49,15]]},
  13:{style:'caldera',ink:[0x252839,0x434259,0x666477],haze:0x58546b,marks:[
    [181,-159,106,82,26],[415,204,124,100,28],[641,-193,120,67,29],[865,176,112,92,29],
    [1173,-194,131,72,29],[1427,184,106,82,30],[1656,-212,132,77,31],[1851,168,113,74,27],[2200,-181,102,57,24]]}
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
  const color=new T.Color(),origin=new T.Vector3(),waterPoint=new T.Vector3()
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
        color.setHex(c)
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
  function plateau(y,w,d,h,x=0,z=0,tilt=0){
    const lowest=ring(outline,y-h*.28,w,d,x,z,ink)
    const middle=ring(outline,y+h*.17,w*.98,d*.9,x,z,shade,tilt*.23)
    const upper=ring(outline,y+h*.77,w*.56,d*.61,x-w*.09,z+d*.05,edge,tilt)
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
    const [s,x,w,d,h]=marks[i];at(s,x)
    const y=origin.y,k=Math.sign(x),turn=i%3
    if(spec.style==='salt'){
      plateau(y-10,w,d,h,0,0,k*5)
      terrace(y-4,w*.78,d*.19,2.1,-w*.16,-d*.13,shade,edge)
    }else if(spec.style==='crag'){
      plateau(y-17,w,d,h,0,0,k*10)
      plateau(y-9,w*.47,d*.64,h*.68,-w*.31,d*.12,-k*8)
    }else if(spec.style==='relay'){
      plateau(y-15,w,d,h)
      // A transmitter skyline: sill, narrow mast and a tilted panel dish.
      const a=y+h*.58-15,lean=k*3
      terrace(a,w*.23,d*.21,4.2,-w*.12,-d*.04)
      tri(p(-8,a,0,ink),p(1,a+35,5,edge),p(5,a,0,shade))
      tri(p(-12,a+23,-9,shade),p(12,a+27,4,edge),p(9,a+16,3,ink))
      tri(p(-12,a+23,-9,shade),p(9,a+16,3,ink),p(-8,a+16,-9,shade))
      tri(p(12,a+28,7,ink),p(lean,a+42,9,edge),p(15,a+24,10,shade))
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

export function makeFarPass(parent){
  const eye={value:new T.Vector3()},lap={value:new T.Vector3()},mist={value:new T.Color()},reach={value:maxReach}
  const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false})
  material.customProgramCacheKey=()=> 'highway-pass-far-1'
  material.onBeforeCompile=shader=>{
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
      shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float d=length(farView);
        float rings=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(d>390. && smoothstep(390.,farReach,d)>rings)discard;
        if(farWet<.5 && d<167. && smoothstep(126.,167.,d)<rings)discard;
        diffuseColor.rgb=mix(diffuseColor.rgb,farMist,smoothstep(126.,farReach,d)*.58);
      `)
  }
  let mesh=null,route=-1
  function release(){
    if(!mesh)return
    mesh.removeFromParent()
    mesh.geometry.dispose()
    material.dispose()
    mesh=null
    route=-1
  }
  return {update(index,sampler,translation,observer,lapOffset){
    if(index!==route){
      release()
      route=index
      const geometry=buildFarPass(index,sampler)
      if(!geometry)return
      mist.value.setHex(scenes[index].haze)
      mesh=new T.Mesh(geometry,material)
      // The vertices shift to the nearest lap via the same route basis as
      // the detailed sections, so unshifted CPU bounds are not applicable.
      mesh.frustumCulled=mesh.matrixAutoUpdate=false
      mesh.renderOrder=90
      parent.add(mesh)
    }
    if(!mesh)return
    mesh.matrix.copy(translation)
    mesh.matrixWorldNeedsUpdate=true
    eye.value.copy(observer)
    lap.value.copy(lapOffset)
  },release,parkGPU(){mesh?.geometry.dispose()},lost(){
    // Restorable Three objects keep all their CPU data and replay only the
    // buffer/program upload; detach renderer-generation callbacks on loss.
    if(!mesh)return
    mesh.geometry.dispose()
    material.dispose()
  }}
}
