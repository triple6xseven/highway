import * as T from 'three'

// Both meshes swim along local +X. The unwrapped angle around the torso
// gives the whale shark its rows of glowing dots without a texture atlas.
function animal(large) {
  const pos = [], skin = [], pigment = [], indices = []
  function point(x,y,z,color,u=0,v=0) {
    const index = pos.length/3
    pos.push(x,y,z)
    skin.push(u,v)
    pigment.push(...color)
    return index
  }
  const quad = (a,b,c,d) => indices.push(a,b,d,b,c,d)
  const blue=[.06,.21,.4], cyan=[.16,.94,1], ice=[.76,1,1]
  function hull(profile,n,colors,spots=false) {
    let last
    for (const [x,y,r,w,z=0] of profile) {
      const first=pos.length/3
      for (let j=0;j<=n;j++) {
        const a=j/n*Math.PI*2
        const c=colors[Math.floor((Math.sin(a)*.5+.5)*(colors.length-1)+.5)]
        point(x,y+r*Math.sin(a),z+w*Math.cos(a),c,spots?1:0,j/n)
        if (j&&last!==undefined) quad(last+j-1,last+j,first+j,first+j-1)
      }
      last=first
    }
  }
  // Cambered fins with a light leading edge and trailing tip.
  function blade(profile,top,bottom,edge) {
    let last
    for(let i=0;i<profile.length;i++) {
      const [x,y,z,width]=profile[i]
      const a=point(x,y,z,edge)
      point(x-width*.125,y,z,top)
      point(x-width*.56,y+width*.057,z,bottom)
      point(x-width,y,z,i===profile.length-1?edge:top)
      if(last!==undefined)for(let k=0;k<3;k++)quad(last+k,last+k+1,a+k+1,a+k)
      last=a
    }
  }
  if(large){
    // Blunt head, horizontal shoulder ridges and slender caudal peduncle.
    hull([
      [7.62,.11,.015,.73],[7.54,.12,.27,1.22],[7.25,.16,.53,1.55],
      [6.63,.18,.84,1.78],[5.41,.2,1.08,1.85],[4.28,.2,1.24,1.79],
      [2.83,.21,1.37,1.69],[1.24,.23,1.39,1.53],[-.46,.21,1.27,1.31],
      [-1.72,.17,1.11,1.12],[-3.34,.12,.88,.87],[-4.5,.1,.68,.64],
      [-5.7,.09,.48,.46],[-6.58,.08,.36,.33],[-7.55,.07,.29,.26],
      [-8.19,.08,.25,.23],[-8.56,.04,.16,.18],[-8.76,.05,.01,.018]
    ],28,[[.68,.88,.95],[.42,.78,.9],[.11,.52,.7],[.048,.255,.49],
      [.035,.133,.326],[.06,.24,.42],[.04,.45,.6]],true)
    for (const sign of [-1,1]) {
      blade([[3.57,.14,.95*sign,3.8],[3.16,-.05,1.84*sign,3.12],
        [2.29,-.29,2.95*sign,2.46],[1.14,-.7,4.35*sign,1.56],
        [-.06,-.95,5.25*sign,.81],[-1.21,-.97,5.97*sign,.045]],blue,[.16,.6,.77],cyan)
      blade([[-2.8,-.4,.51*sign,1.77],[-3.56,-.52,1.37*sign,1.12],
        [-4.94,-.66,2.03*sign,.023]],blue,[.14,.55,.68],cyan)
      // A dark eye with a cyan ring and a catchlight on either side.
      hull([[6.65,.23,.004,.004,sign*1.72],[6.5,.23,.156,.148,sign*1.764],
        [6.32,.23,.004,.004,sign*1.75]],10,[cyan])
      hull([[6.6,.24,.003,.003,sign*1.83],[6.49,.24,.118,.121,sign*1.849],
        [6.37,.24,.004,.005,sign*1.84]],10,[[.006,.018,.053]])
      hull([[6.57,.28,.006,.003,sign*1.93],[6.54,.28,.048,.045,sign*1.94],
        [6.48,.28,.004,.006,sign*1.93]],6,[ice])
    }
    const ink=[.052,.124,.324]
    blade([[1.08,1.17,0,3.69],[.43,1.94,0,2.55],[-.68,2.99,0,1.28],
      [-1.61,3.47,0,.62],[-2.14,3.53,0,.023]],ink,blue,cyan)
    blade([[-4.2,.64,0,1.96],[-5,1.21,0,.94],[-6.15,1.57,0,.028]],blue,ink,cyan)
    blade([[-4.65,-.38,0,1.36],[-5.47,-.83,0,.64],[-6.11,-.99,0,.009]],blue,ink,cyan)
    // The upper lobe of a whale shark's caudal fin is longer than the lower.
    blade([[-7.45,.02,0,1.47],[-7.68,.83,0,1.65],[-8.31,1.94,0,1.41],
      [-9.36,3.01,0,1.02],[-10.35,3.65,0,.61],[-11.26,3.95,0,.022]],blue,ink,cyan)
    blade([[-7.54,.06,0,1.6],[-8.29,-.89,0,1.52],[-9.3,-1.81,0,.97],
      [-10.54,-2.62,0,.03]],blue,ink,cyan)
    for(let i=-9;i<=9;i++){
      const z=i*.14
      const x=7.645-z*z*.084
      const y=.083-.044*z*z
      const a=point(x,y+.046,z,ink)
      point(x,y-.054,z,[.014,.046,.16])
      if(i>-9)quad(a-2,a-1,a+1,a)
    }
  }else{
    hull([[.67,0,.014,.026],[.28,.037,.228,.13],[-.06,.044,.238,.115],
      [-.44,0,.057,.032]],6,[[1,.99,.7],[1,.54,.16],[.09,.49,.79],[.09,.96,.93]])
    const gold=[1,.72,.16]
    for(const sign of [-1,1]){
      const a=point(-.43,.05*sign,0,gold)
      const b=point(-.84,.305*sign,0,ice)
      const c=point(-.636,.006*sign,0,gold)
      const d=point(-.43,-.035*sign,0,cyan)
      quad(a,b,c,d)
      indices.push(point(-.46,.41*sign,0,ice),point(.09,.1*sign,0,cyan),point(-.27,.1*sign,0,blue))
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(skin,2))
  geometry.setAttribute('pigment',new T.Float32BufferAttribute(pigment,3))
  geometry.setIndex(indices)
  return geometry
}

const varyings=`
  uniform float clock, depthMix;
  varying vec3 vPaint, local;
  varying vec2 skin;
  varying float horizonFade;
`

function group(scene,uniforms,large,count){
  const material=new T.ShaderMaterial({
    uniforms,
    defines:large?{WHALE:1}:{},
    side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:true,
    vertexShader:varyings+`
      attribute vec3 pigment;
      void main(){
        float n=float(gl_InstanceID);
        vec3 p=position;
        local=p;
        skin=uv;
        vPaint=pigment;
        #ifdef WHALE
          float t=clamp(.41-p.x*.0535,0.,1.);
          float phase=clock*2.15 + p.x*.235 + instanceMatrix[3].x*.032;
          p.z+=t*t*(2.44*sin(phase)+.31*sin(phase*1.7));
          p.x+=t*t*.6*cos(phase)*cos(phase);
          p.y+=smoothstep(1.75,6.,abs(p.z))*.73*sin(clock*1.64);
          vPaint+=.095*vec3(.2,.8,1.)*sin(clock*1.32+p.x*1.14+p.z*2.1);
        #else
          float t=clamp(.45-p.x*.7,0.,1.);
          p.z+=t*t*.27*sin(n*3.2+p.x*3.1+clock*12.);
          vPaint=mix(vPaint,vPaint.brg,fract(n*.618)*.74);
          vPaint*=1.+.32*cos(n+clock*3.);
        #endif
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);
        horizonFade=(1.-smoothstep(46.,158.,length(mv.xyz)))*smoothstep(.05,.76,depthMix);
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader:varyings+`
      void main(){
        if(horizonFade<.003)discard;
        vec3 c=vPaint;
        #ifdef WHALE
          if(skin.x>.5){
            // Fine dotted rows bend with the body instead of sliding over it.
            vec2 grid=vec2(1.87*local.x,skin.y*18.);
            grid.y+=.21*sin(local.x*1.04+grid.y*.25);
            grid.x+=.32*floor(grid.y)+.11*sin(grid.y*2.);
            vec2 d=fract(grid)-.5;
            float radius=.148+.042*cos(floor(grid.x)*4.7+floor(grid.y)*1.46);
            float aa=min(.24,.54*length(fwidth(grid)));
            float dots=1.-smoothstep(radius-aa,radius+aa+.015,length(d));
            float back=smoothstep(-.76,.26,local.y);
            float shine=.85+.15*sin(clock*2.+.72*local.x);
            c+=back*shine*(dots*vec3(.76,1.,1.)+exp(-dot(d,d)*19.)*vec3(.0,.32,.43));
            float line=abs(fract(local.x*.95+.1*local.y)-.5);
            c+=back*(1.-smoothstep(.0,.058,line))*vec3(.03,.11,.14);
            float slit=abs(fract((local.x-3.68)*3.04-local.y*local.y*.29)-.5);
            float gillMask=step(3.68,local.x)*step(local.x,5.31)*(1.-smoothstep(.54,.93,abs(local.y)));
            c=mix(c,vec3(.015,.07,.19),gillMask*(1.-smoothstep(.056,.2,slit)));
          }
        #endif
        gl_FragColor=sRGBTransferEOTF(vec4(c,horizonFade));
      }
    `
  })
  const mesh=new T.InstancedMesh(animal(large),material,count)
  mesh.frustumCulled=false
  mesh.count=0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.renderOrder=-5
  scene.add(mesh)
  return mesh
}

export function makeFauna(scene,u,at,reef=false){
  const uniforms={clock:u.clock,depthMix:{value:0}}
  const whales=group(scene,uniforms,true,reef?9:3)
  const shoals=group(scene,uniforms,false,160)
  const batches=[whales,shoals]
  const dummy=new T.Object3D()
  let scatter=0,lastTime=0
  function place(mesh,d,x,y,yaw,roll,size){
    at(d,x,dummy.position)
    dummy.position.y+=y
    dummy.rotation.set(0,yaw,roll,'YXZ')
    dummy.scale.setScalar(size)
    dummy.updateMatrix()
    mesh.setMatrixAt(mesh.count++,dummy.matrix)
  }
  return function update(player,submerged,eco,menu){
    const t=u.clock.value, dt=Math.min(.1,Math.max(0,t-lastTime))
    if(t<lastTime||t-lastTime>.5)scatter=0
    lastTime=t
    whales.visible=shoals.visible=submerged>.05
    if(!whales.visible){scatter=0;return}
    uniforms.depthMix.value=submerged
    whales.count=shoals.count=0
    const action=Math.min(1,(player.nitro||0)+.56*(player.airY||0))
    scatter=T.MathUtils.damp(scatter,action,action>scatter?6:1.75,dt)
    const s=player.s
    if(menu){
      place(whales,63,18+6*Math.sin(t*.36),9+1.1*Math.cos(t*.56),.05,.14,1.04)
    }
    if(reef){
      // Three migration channels, evaluated in world space even when
      // approaching from the opposite shore. Reuse the same instanced mesh.
      for(let lane=-1;lane<=1;lane++){
        const crossing=lane>0?1075:lane<0?955:960
        const nearest=6+Math.round((s-crossing)/192)
        for(let n=nearest-1;n<=nearest+1;n++){
          const phase=t*.093+n*2.4+lane*1.71
          // Cross the open junctions between roofs at windscreen height.
          const station=crossing+(n-6)*192
          const d=station+13*Math.cos(phase)-s
          if(Math.abs(d)>212)continue
          const giant=n%2===0
          const lateral=lane*79+23*Math.sin(phase)
          // The shader is fully transparent beyond 158 m. Include the
          // complete tail sweep and the camera's chase offset in the test.
          if((lateral*1.52-player.x)**2+d*d>224**2)continue
          const altitude=lane<0?(n===6?13:29):lane>0?10:giant?14:12
          place(whales,d,lateral,altitude+3*Math.sin(phase*2),
            Math.atan2(-.49*Math.sin(phase),Math.cos(phase)),.11*Math.sin(phase*3),giant?3.75:1.75)
        }
      }
    }else for(let n=Math.floor((s-55)/134);n*134<s+209;n++){
      const a=t*.22+n*2.399
      const d=n*134+14*Math.cos(a)-s
      if(menu||d< -30 || d>195)continue
      place(whales,d,17*Math.sin(a),12.8+1.54*Math.sin(a*2.2),
        Math.atan2(-.68*Math.sin(a),Math.cos(a)),.078*Math.sin(t*.74+n),1.35+.19*Math.sin(n*2))
    }
    const members=eco?13:24
    for(let n=Math.floor((s-27)/43);n*43<s+174;n++){
      const d=n*43-s
      if(d< -19 || d>166)continue
      const side=n%2===0?1:-1
      const wave=t*.62+n*2.36
      const x=side*(11+4.4*Math.cos(wave))
      if(reef&&(x*1.52-player.x)**2+d*d>190**2)continue
      const y=6.9+1.9*Math.sin(wave)
      const burst=scatter*(1-T.MathUtils.smoothstep(d,5,74))
      for(let i=0;i<members;i++){
        const phase=i*2.4+n*1.77
        const spread=(.16+.84*i/members)*(1+burst*.8)
        const drift=Math.sin(wave+phase*.57)
        const fx=side*(spread*3.43*Math.sin(phase)+burst*6.2)+x
        const fy=y+spread*1.77*Math.cos(phase)+drift*.56+burst*(2.3+drift)
        place(shoals,d+spread*5.2*drift,fx,fy,1.57+side*(.8*Math.sin(wave)-burst*.8)+drift*.16,
          Math.cos(phase+t*2.)*.18+burst*.52,.66+.26*Math.cos(i*13.47+n)+u.flow.value*.15)
      }
    }
    for(const mesh of batches){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      const attr=mesh.instanceMatrix
      attr.clearUpdateRanges()
      attr.addUpdateRange(0,mesh.count*16)
      attr.needsUpdate=true
    }
  }
}
