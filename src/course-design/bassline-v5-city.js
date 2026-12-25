import * as T from 'three'

// station, side offset (metres), prototype, heading offset, scale. Locations
// are independent of the old backlit ridge: these buildings belong to the
// middle distance between the carriageway and the distant organ skyline.
export const citySites=[
  [171,-94,0,.24,1.10],[325,104,1,1.42,1.12],[487,-105,2,-.55,1.05],
  [701,108,0,-.92,.94],[872,-113,1,-1.30,1.15],[1027,101,2,.56,1.19],
  [1261,-102,1,-.42,1.12],[1437,98,0,.68,1.14],[1635,-104,2,-.68,1.05],
  [1820,112,1,1.27,1.12],[2047,-109,0,-.41,1.12],[2256,106,2,.61,1.20]
]
export const cityAssetURL=new URL('./bassline-v5-city.bin',import.meta.url).href
export function decodeCity(bytes){
  const dv=new DataView(bytes);let n=4
  if(dv.getUint32(0)!==0x42434432)throw Error('Unknown Bassline district mesh')
  function mesh(){
    const V=dv.getUint32(n,true),I=dv.getUint32(n+4,true);n+=8
    if(!V||V>65535||!I||I%3||I>100000)throw Error('Invalid Bassline geometry')
    const center=new T.Vector3(dv.getFloat32(n,true),dv.getFloat32(n+4,true),dv.getFloat32(n+8,true)),radius=dv.getFloat32(n+12,true);n+=16
    if(!Number.isFinite(center.lengthSq())||!(radius>0&&radius<200))throw Error('Invalid district bounds')
    const p=new Int16Array(bytes,n,3*V);n+=p.byteLength
    const c=new Uint8Array(bytes,n,3*V);n+=c.byteLength
    const m=new Int8Array(bytes,n,4*V);n+=m.byteLength;n+=(n%2)
    const ix=new Uint16Array(bytes,n,I);n+=ix.byteLength
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(p,3))
    g.setAttribute('color',new T.BufferAttribute(c,3,true))
    g.setAttribute('cityHinge',new T.BufferAttribute(m,4))
    g.setIndex(new T.BufferAttribute(ix,1))
    // Shader units are 5 cm. Real-space bounds also reserve all animated
    // poses, so no shutter pops in/out of camera frustum on its first beat.
    g.boundingSphere=new T.Sphere(center,radius)
    return g
  }
  const bank=Array.from({length:3},()=>[mesh(),mesh()])
  if(n!==bytes.byteLength)throw Error('Trailing Bassline district geometry')
  return bank
}
function citySurface(u){
  const z=()=>({value:new T.Vector3()})
  return new T.ShaderMaterial({
    uniforms:{energy:u.musicEnergy??z(),phase:u.musicPhase??z(),accent:u.musicAccent??z(),
      spectrum:u.musicBands??{value:new Float32Array(16)}},
    vertexColors:true,transparent:true,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
    attribute vec4 cityHinge;
    uniform vec3 energy,phase,accent;uniform float spectrum[16];
    varying vec3 pigment,local,viewPos;varying float distanceToEye,accentLight,paintCode,lightLane;
    void main(){
      vec3 p=.05*position;
      paintCode=floor(cityHinge.w*.25);float b=mod(cityHinge.w,4.);
      float e=b<.5?energy.x:b<1.5?energy.y:energy.z;
      float ph=b<.5?phase.x:b<1.5?phase.y:phase.z;
      float hit=b<.5?accent.x:b<1.5?accent.y:accent.z;
      // Acoustic iris opens (low), pinned hotel louvers pitch (mid), inner
      // exchange arch tension changes (high). Fixed hinges have zero vector.
      float gate=clamp(e*(.66+.34*cos(6.2831853*(ph-.15)))+.48*hit,0.,1.);
      p+=cityHinge.xyz*(gate*.125);
      vec4 mv=modelViewMatrix*vec4(p,1.);local=p;viewPos=mv.xyz;distanceToEye=length(mv.xyz);
      pigment=color;
      float window=paintCode==10.?1.:0.;
      float signLight=step(.02,dot(abs(cityHinge.xyz),vec3(1.)));
      float lane=fract(position.y*.00091+position.x*.00048-phase.y);
      float lead=pow(max(0.,1.-2.*abs(lane-.5)),3.);
      lightLane=lead*(energy.x*.22+energy.y*.56+energy.z*.22)+.4*dot(accent,vec3(.3,.4,.3));
      accentLight=window*(.09*energy.y+.34*lead*energy.y+.16*spectrum[7])+
        signLight*(.32*gate+.20*hit);
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`
    varying vec3 pigment,local,viewPos;varying float distanceToEye,accentLight,paintCode,lightLane;
    void main(){
      float a=1.-smoothstep(312.,398.,distanceToEye);
      if(a<=.007)discard;
      vec3 c=sRGBTransferEOTF(vec4(pigment,1.)).rgb*(1.+accentLight);
      vec3 N=normalize(cross(dFdx(local),dFdy(local))),V=normalize(cross(dFdx(viewPos),dFdy(viewPos)));
      float east=dot(N,normalize(vec3(-.69,.55,.47)));
      float sky=clamp(.27+.67*normalize(reflect(normalize(viewPos),V)).y,0.,1.);
      float ink=floor(.5+paintCode);
      c*=.81+.22*max(0.,east)+.10*abs(N.y);
      // Recessed windows wrap all four faces, also on the silhouette LOD.
      // Bands below a pixel dissolve into steady exposure, not glitter.
      float u=abs(N.x)>abs(N.z)?local.z:local.x;
      vec2 uv=vec2(u/4.55,local.y/4.45),w=max(fwidth(uv),vec2(.01)),f=fract(uv);
      float ribbon=.5+.5*cos(.13*u+local.y*.064+east*3.1);
      // Inset glass reflects sunset and the cool opposite bank. Electroplated
      // parapets catch one side of that gradient rather than reading as grey.
      if(ink>=3.&&ink<=5.){
        float spec=pow(max(0.,.50+.50*dot(V,normalize(vec3(-.60,.63,.49)))),4.);
        vec3 tint=mix(vec3(.46,.19,.61),vec3(.13,.60,.69),.5+.5*east);
        c=mix(c,c*(.57+.32*sky)+tint*(.16+.48*spec),.84);
        c+=mix(vec3(.39,.052,.18),vec3(.082,.27,.39),ribbon)*(.32+.68*spec)*(.27+.66*lightLane);
      }
      if(ink>=7.&&ink<=9.){
        vec2 pane=smoothstep(vec2(.07)-w,vec2(.16)+w,f)*(1.-smoothstep(vec2(.88)-w,vec2(.96)+w,f));
        vec2 cell=floor(uv);
        float lights=fract(sin(dot(cell,vec2(23.51,67.17)))*2461.13);
        float panes=pane.x*pane.y*(1.-smoothstep(.21,.55,max(w.x,w.y)));
        float sunset=pow(max(0.,1.-abs(local.y*.018+.17*sin(u*.07)-.61)),5.);
        vec3 mirror=mix(vec3(.014,.019,.106),vec3(.19,.035,.28),sky)+vec3(.09,.18,.20)*ribbon*ribbon
          +vec3(.36,.059,.12)*sunset;
        c=mix(c*.63,mirror,.56)+panes*(.016+step(.75,lights)*.11)*mix(vec3(.49,1.55,1.72),vec3(2.40,.81,.26),step(.85,lights));
      }
      c=mix(c,vec3(.024,.012,.074),.06+.55*smoothstep(180.,390.,distanceToEye));
      gl_FragColor=vec4(c,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  })
}
async function loadCity(signal){
  const reply=await fetch(cityAssetURL,{signal})
  if(!reply.ok)throw Error('Bassline district mesh HTTP '+reply.status)
  return reply.arrayBuffer()
}
export function makeBasslineCityLayer(parent,u={},load=loadCity){
  let bank,material,job,failed=false,sites
  const transform=new T.Matrix4(),pt=new T.Vector3()
  function release(){
    job?.abort();job=null;failed=false
    if(sites)for(const {mesh} of sites){mesh.removeFromParent()}
    if(bank)for(const pair of bank)for(const g of pair)g.dispose()
    material?.dispose();material=null;bank=null;sites=null
  }
  function update(sampler,translation,eye,lap){
    if(!bank){
      if(!job&&!failed){
        const owner=job=new AbortController()
        load(owner.signal).then(buf=>{
          // Leaving the route while its own asset was in flight cannot
          // attach anything to a different race or resurrect retired buffers.
          if(job!==owner)return
          bank=decodeCity(buf);job=null
        }).catch(()=>{if(job===owner){job=null;failed=true}})
      }
      return
    }
    if(!sites){
      material=citySurface(u)
      sites=citySites.map(([s,x,id,angle,scale])=>{
        const anchor=sampler.point(s,x,new T.Vector3());anchor.y-=17
        const local=new T.Matrix4().makeRotationY(-sampler.heading(s)+angle).scale(pt.setScalar(scale))
        const mesh=new T.Mesh(bank[id][0],material);mesh.name='Bassline district: '+['Exchange','Nocturne Baths','Switchyard'][id]
        mesh.matrixAutoUpdate=false;mesh.renderOrder=-99;parent.add(mesh)
        return {id,anchor,local,mesh,near:false}
      })
    }
    const l2=lap.lengthSq()
    if(!l2)return
    // Preserve the city silhouette at every quality; only move its
    // detailed facade threshold inward under device pressure.
    const detail=u.detail?.value??2,nearReach=detail<.5?112:detail<1.5?145:164
    for(const site of sites){
      const {id,anchor,local,mesh}=site
      const k=Math.round(pt.copy(eye).sub(anchor).dot(lap)/l2)
      pt.copy(anchor).addScaledVector(lap,k)
      const dx=pt.x-eye.x,dz=pt.z-eye.z,dd=dx*dx+dz*dz
      mesh.visible=dd<450*450
      if(!mesh.visible)continue
      // Hysteresis prevents LOD thrashing along a contour. Both tiers have
      // the same authored mass, floor heights, kinetic pivot and target pose.
      site.near=dd<(nearReach+(site.near?24:0))**2
      mesh.geometry=bank[id][+site.near]
      transform.copy(local).setPosition(pt);mesh.matrix.multiplyMatrices(translation,transform);mesh.matrixWorldNeedsUpdate=true
    }
  }
  const parkGPU=()=>{if(bank)for(const pair of bank)for(const g of pair)g.dispose()}
  return {update,release,parkGPU,lost(){parkGPU();material?.dispose()}}
}
