import * as T from 'three'
import {fadeBatch,put,flush} from './visibility.js'

// Vertices are in the frame of the jump lip, with positive Z toward the
// approaching driver. A single batch contains the deck, trim and running gear.
function rampGeometry(truck) {
  const pos=[],rgb=[],index=[]
  const length=truck?12:9
  const side=[-1,1]
  function quad(color,a,b,c,d,signal=0) {
    const n=pos.length/3
    pos.push(...a,...b,...c,...d)
    index.push(n,n+1,n+2,n,n+2,n+3)
    const r=(color>>16)/255,g=((color>>8)&255)/255,b0=(color&255)/255
    for(let i=0;i<4;i++)rgb.push(r,g,b0,signal)
  }
  const dark=0x100d2b, deck=0x242043, steel=0x594e83,white=0xfff8d3
  const neon=truck?0xffab29:0x36ffef
  const line=truck?0xfa4144:0x1290d9
  const cab=0xe93857,shadow=0x840f44
  function box(x,y,z,w,h,d,face,top=face,sides=face) {
    const ring=v=>[[x-w/2,v,z-d/2],[x+w/2,v,z-d/2],[x+w/2,v,z+d/2],[x-w/2,v,z+d/2]]
    const a=ring(y-h/2), b=ring(y+h/2)
    quad(top,...b)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      quad(i%2?sides:face,a[i],a[j],b[j],b[i])
    }
  }
  // Carrier wheels are baked into the body, even when multiple trucks appear.
  function wheel(s,z) {
    function ring(i){
      const theta=i*Math.PI/7
      const pt=(x,r)=>[x*s,.362+r*Math.sin(theta),z+r*Math.cos(theta)]
      return [pt(1.087,.36),pt(1.421,.36),pt(1.452,.319),
        pt(1.452,.23),pt(1.476,.217),pt(1.473,.151),pt(1.475,0)]
    }
    const colors=[dark,deck,dark,steel,0x9395b7,deck]
    let a=ring(0)
    for(let i=1;i<=14;i++){
      const b=ring(i)
      for(let j=0;j<colors.length;j++)quad(colors[j],a[j],a[j+1],b[j+1],b[j])
      a=b
    }
  }
  if(truck) {
    box(0,.39,-.488,2.52,.496,5.6,dark,deck,shadow)
    box(0,.69,-1.62,2.72,.47,3.075,cab,0xff615b,shadow)
    // Slanted cab, windscreen and roof.
    for(const s of side) {
      quad(0x302450,[0,.926,-3.14],[s*1.35,.926,-3.14],[s*1.19,1.357,-2.61],[0,1.357,-2.61])
      quad(0x302450,[s*1.35,.926,-3.14],[s*1.35,.926,-.2],[s*1.19,1.357,-.236],[s*1.19,1.357,-2.61])
      box(s*1.264,1.117,-.599,.1,.378,.14,shadow)
      box(s*1.38,.965,-2.33,.183,.118,.292,cab)
      box(s*1.192,1.403,-.932,.057,.047,1.267,white)
      box(s*1.015,.198,-1.139,.063,.042,6.21,neon)
      box(s*.931,.789,-3.171,.568,.091,.058,white)
      box(s*.917,1.24,-.16,.464,.052,.09,0xff474c)
      for(const z of [-2.471,.97,2.03])wheel(s,z)
    }
    box(0,1.371,-1.422,2.445,.091,2.451,cab,0xff7169,shadow)
    box(0,1.125,-.199,2.422,.439,.163,shadow)
    box(0,1.18,-.099,1.384,.222,.078,dark)
    box(0,1.31,-.119,.6,.046,.078,white)
    box(0,.429,-3.183,2.73,.171,.143,0x736082)
    box(0,.728,-3.18,1.189,.376,.147,deck)
  }
  const pt=(x,z,dy=0)=>[x,.017+1.15*(1-z/length)+dy,z]
  const strip=(color,a,b,z,t,dy=0,signal=0)=>
    quad(color,pt(a,z,dy),pt(b,z,dy),pt(b,t,dy),pt(a,t,dy),signal)
  strip(deck,-1.677,1.677,0,length)
  quad(dark,pt(-1.677,0),pt(1.677,0),[1.677,.022,0],[-1.677,.022,0])
  for(const s of side) {
    const a=s*1.677, inner=truck?s*1.03:a
    quad(dark,pt(inner,0),pt(inner,length),[inner,.012,length],[inner,.012,0])
    if(truck) {
      quad(deck,pt(a,0),pt(a,length*.88),pt(a,length*.88,-.114),pt(a,0,-.114))
      box(s*1.315,.331,3.737,.17,.172,3.687,dark,steel,cab)
      for(let j=0;j<5;j++)box(s*1.406,.331,2.92+j*.54,.043,.063,.272,white,white,neon)
    }
    quad(line,pt(a,0),pt(a,length*.89),pt(a,length*.89,-.082),pt(a,0,-.082))
    strip(steel,s*1.509,s*1.678,0,length,.006)
    strip(dark,s*1.284,s*1.559,0,length,.008)
    strip(neon,s*1.459,s*1.621,0,length,.012,1)
    strip(white,s*1.573,s*1.617,0,length,.014)
    strip(neon,s*1.231,s*1.263,0,length,.009)
    for(let i=0;i<length*2;i++){
      strip(i%4===0?neon:line,s*1.337,s*1.39,i*.5,i*.5+.231,.013)
      strip(0x423565,0,s*1.234,i*.5,i*.5+.027,.004)
    }
    const count=truck?5:4
    for(let j=0;j<count;j++){
      const z=length*(j+.116)/count
      const chevron=(color,top,thick,offset,pulse=0)=>{
        quad(color,pt(0,z+top,offset),pt(s*1.126,z+top+.827,offset),
          pt(s*1.126,z+top+.827+thick,offset),pt(0,z+top+thick,offset),pulse)
      }
      chevron(dark,-.113,1.103,.01)
      chevron(line,-.06,.841,.016)
      chevron(neon,.017,.552,.019,1)
      chevron(white,.131,.184,.023,1)
      chevron(neon,.761,.094,.024)
    }
    // Hazard tabs on the lip remain visible from a low cockpit camera.
    box(s*1.558,1.235,.16,.218,.204,.374,line,neon,dark)
    box(s*1.558,1.322,.354,.217,.078,.032,white)
  }
  strip(white,-1.486,1.486,.022,.132,.022)
  strip(neon,-1.343,1.343,length-.223,length,.019,1)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('tint',new T.Float32BufferAttribute(rgb,4))
  geo.setIndex(index)
  return geo
}

export function makeRamps(scene,at,visibility) {
  const clock={value:0},depthMix={value:0}
  const material=new T.ShaderMaterial({
    uniforms:{clock,depthMix},side:T.DoubleSide,
    vertexShader:`
      attribute vec4 tint;
      varying vec4 colorV;
      varying vec2 coord;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        coord=vec2(position.z,gl_Position.w);
        colorV=tint;
      }`,
    fragmentShader:`
      uniform float clock,depthMix;
      varying vec4 colorV;
      varying vec2 coord;
      void main(){
        float wave=.5+.5*cos(coord.x*1.54+clock*9.);
        vec3 col=colorV.rgb+colorV.w*wave*wave*vec3(.62,.44,.74);
        float fog=smoothstep(60.,285.,coord.y);
        vec3 mist=mix(vec3(.966,.42,.653),vec3(.12,.26,.56),depthMix);
        gl_FragColor=sRGBTransferEOTF(vec4(mix(col,mist,fog),1.));
      }`
  })
  const pools=[false,true].map(truck=>{
    const mesh=new T.InstancedMesh(rampGeometry(truck),material,6)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.count=0
    scene.add(mesh)
    return fadeBatch(mesh)
  })
  const matrix=new T.Matrix4(),lip=new T.Vector3(),foot=new T.Vector3()
  return function update(race,menu,submerged=0,rear=false) {
    clock.value=race.time%512
    depthMix.value=submerged
    for(const mesh of pools)mesh.count=0
    if(!menu)for(const ramp of race.ramps){
      const d=ramp.s-race.player.s
      const depth=rear?-d:d
      // In a solo Race the safety check schedules a fixed ramp exactly
      // 206 m ahead. Start its reveal there, even on a long draw setting.
      const end=race.roads&&!race.duel&&!ramp.truck?205:Math.min(328,visibility?.road??290)
      if(depth< -18||depth>=end)continue
      const mesh=pools[Number(ramp.truck)]
      if(mesh.count>=mesh.instanceMatrix.count)continue
      at(d,ramp.x,lip)
      at(d-ramp.length,ramp.x,foot)
      // Shear along the chord to match the road's exact lip and foot.
      const dx=(foot.x-lip.x)/ramp.length,dy=(foot.y-lip.y)/ramp.length
      matrix.set(1,0,dx,lip.x, 0,ramp.height/1.15,dy,lip.y, 0,0,ramp.length/(ramp.truck?12:9),lip.z, 0,0,0,1)
      put(mesh,matrix,depth,end)
    }
    for(const mesh of pools)flush(mesh)
  }
}
