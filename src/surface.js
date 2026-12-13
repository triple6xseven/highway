import * as T from 'three'

// Single repeating, trilinear noise field for the asphalt grain, puddles,
// streak reflections and mist. All channels use different spatial scales.
function asphalt() {
  const N=512, size=N*N
  const pixels=new Uint8Array(size*4)
  let seed=147
  function noise(){
    seed = (Math.imul(seed,1664525)+1013904223)>>>0
    return seed / 4294967296
  }
  function octave(n, channel, amp){
    const grid=Float32Array.from({length:n*n},noise)
    const at=(x,y)=>grid[(x%n)+(y%n)*n]
    for(let i=0;i<size;i++){
      const x=i%N*n/N, y=(i>>9)*n/N, a=x|0, b=y|0
      const u=x-a,v=y-b
      pixels[i*4+channel] += amp * (
        (at(a,b)*(1-u)+at(a+1,b)*u)*(1-v)
        +(at(a,b+1)*(1-u)+at(a+1,b+1)*u)*v)
    }
  }
  octave(512,0,255)
  octave(16,1,87); octave(32,1,60); octave(64,1,46); octave(128,1,32); octave(256,1,30)
  octave(4,2,123); octave(11,2,70); octave(32,2,42); octave(64,2,20)
  const tex=new T.DataTexture(pixels,N,N)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

const common=`
  uniform sampler2D sea;
  uniform sampler2D rough;
  uniform float horizon, sun, scale, aspect, clock, distanceM, flow, dusk;
  uniform vec2 resolution;
  uniform vec3 tail;
  vec3 horizonColor=vec3(.97,.42,.63);
  // Keep the solar disc circular. Wide-angle compression toward portrait edges
  // keeps the hanging waves visible even on tall screens.
  vec3 sky(vec2 screen){
    float x=(screen.x-sun)*aspect/scale;
    float stretch=1.-smoothstep(.48,.79,aspect/scale);
    float y=(screen.y-horizon)/scale;
    x*=1.+.58*stretch*smoothstep(.096,.28,abs(x));
    vec2 samplePt=vec2(.5+x,.217+y*2.4005);
    samplePt.y-=stretch*smoothstep(.5,1.3,samplePt.y)*.164;
    float water=1.-smoothstep(-.003,0.,y);
    samplePt.x+=water*sin(y*360.+clock*1.6)*.003;
    samplePt.y+=water*.002*sin(x*120.+clock*.8);
    vec3 col=texture2D(sea,clamp(samplePt,0.,1.)).rgb;
    col=mix(col,vec3(.055,.032,.205),smoothstep(.97,1.14,samplePt.y));
    col=mix(col,vec3(.075,.035,.23),1.-smoothstep(-.13,.05,samplePt.y));
    col=mix(col,vec3(col.r*.52+col.b*.32,col.g*.7+col.b*.21,col.b*.99+col.r*.75),dusk*.78);
    return col;
  }
`

const roadShader=common+`
  varying vec2 crossSection;
  varying vec3 local;
  float stripe(float x,float width){
    float aa=.0005+fwidth(x)*.64;
    return 1.-smoothstep(width-aa,width+aa,abs(x));
  }
  void main(){
    float x=crossSection.x;
    float h=crossSection.y;
    float a=abs(x);
    float d=-local.z;
    float s=d+distanceM;
    vec2 scr=gl_FragCoord.xy/resolution;
    vec3 neon=mix(vec3(1.,.045,.4),vec3(.035,.87,1.),float(x>0.));
    float beat=sin(.327249235*s-clock*4.5);
    neon=mix(neon,vec3(.18,1.,.84),flow*(.63+.32*beat));
    float fog=smoothstep(52.,350.,d);
    vec3 col;
    if (a>8.3999 && h>.0001){
      float seam=stripe(mod(s,4.)-2.,.044);
      col=vec3(.105,.077,.202)+.048*sin(h*31.);
      col+=vec3(.34,.18,.25)*smoothstep(.76,.80,h);
      col+=stripe(h-.325,.02)*vec3(.5,.32,.6);
      col+=neon*(.15+.16*flow)*exp(-abs(h-.64)*6.);
      col*=1.-seam*.82;
      col+=(.85*neon+.26)*stripe(h-.675,.04);
      col+=stripe(h-.11,.048)*stripe(mod(s,6.)-3.,.36)*vec3(.85,.55,.49);
    }else{
      vec2 uv=vec2(x,s);
      vec3 grain=texture2D(rough,uv*vec2(.137,.1125)).rgb;
      vec3 grit=texture2D(rough,uv*vec2(.32,.55)).rgb;
      vec3 puddles=texture2D(rough,uv*vec2(.064,.0375)).rgb;
      float grooves=sin((x+grain.b*.045)*3.30693);
      float wet=smoothstep(.22,.75,puddles.b*.57+puddles.g*.38+grain.g*.22-.08*grooves*grooves);
      float fleck=(grain.r-.5)*.8+(grit.r-.5)+(grain.g-.5);
      float glare=exp(-abs(scr.x-sun)*aspect*5.);
      vec2 reflected=vec2(scr.x+(grit.g-.5)*.12+(grain.g-.5)*.047,
        2.*horizon-scr.y+.084*fleck);
      vec3 reflection=sky(reflected);
      col=vec3(.069,.065,.139)+vec3(.073,.071,.105)*grain.g;
      col+=vec3(.06,.046,.09)*(grooves*.27+fleck+grit.g);
      float gleam=.085+.33*wet+.285*max(.0,1.-(horizon-scr.y)*5.);
      col+=reflection*gleam*vec3(.93,.73,1.)*(.76+fleck*.55);
      col+=glare*vec3(.73,.18,.08)*(.12+wet*.28+fleck*.18);
      col+=neon*exp(-abs(a-8.06)*1.12)*(.27+.67*wet+.35*fleck);
      float lane=abs(a-3.8);
      float dash=stripe(mod(s+5.,10.)-5.,1.89);
      float marks=max(stripe(min(a,lane),.072)*dash,stripe(a-7.66,.08));
      col=mix(col,vec3(.97,.82,.8)+.22*fleck+.16*neon,marks*(.84+.16*wet));
      col+=neon*stripe(a-7.99,.052)*.95;
      col+=neon*flow*exp(-abs(lane-1.10)*5.)*max(beat,0.)*.29;
      // Wet tarmac catches the two tail lamps and the underbody.
      float back=local.z-1.65;
      float lamp=abs(x-tail.x+tail.y*back+.13*fleck)-.64;
      float bounce=exp(-lamp*lamp*7.-abs(back)*.45)*smoothstep(-.6,.68,back);
      col+=vec3(1.,.03,.095)*bounce*(.66+.48*wet+.52*fleck+tail.z*.54);
      col+=vec3(.05,.76,.95)*flow*exp(-abs(abs(x-tail.x)-1.)*6.-abs(back)*.24);
    }
    gl_FragColor=vec4(mix(col,horizonColor,fog),1.);
  }
`

export function surface(scene,wasm,skyMap){
  const u={}
  for(const [name,value] of Object.entries({
    rough:asphalt(),sea:skyMap,resolution:new T.Vector2(),aspect:1,clock:0,horizon:.5,sun:.5,
    scale:1,distanceM:0,flow:0,tail:new T.Vector3(),dusk:0
  }))u[name]={value}
  const atmosphere=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:u,depthWrite:false,
    vertexShader:`void main(){gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:common+`
    void main(){
      vec2 scr=gl_FragCoord.xy/resolution;
      vec3 color=sky(scr);
      float veil=exp(-abs(scr.y-horizon)*40.);
      gl_FragColor=vec4(mix(color,horizonColor,.15*veil),1.);
    }`
  }))
  atmosphere.frustumCulled=false
  atmosphere.renderOrder=10 // early depth rejection behind road and opaque geometry
  scene.add(atmosphere)

  const n=wasm.columns(), rows=wasm.rows()
  const data=new Float32Array(wasm.memory.buffer,wasm.update(0,0),n*rows*5)
  const strip=new T.InterleavedBuffer(data,5).setUsage(T.DynamicDrawUsage)
  const ribbon=new T.BufferGeometry()
  ribbon.setAttribute('position',new T.InterleavedBufferAttribute(strip,3,0))
  ribbon.setAttribute('uv',new T.InterleavedBufferAttribute(strip,2,3))
  const indices=[]
  for(let i=0;i<rows-1;i++){
    for(let j=0;j<n-1;j++){
      const k=i*n+j
      indices.push(k,k+1,k+n,k+n,k+1,k+n+1)
    }
  }
  ribbon.setIndex(indices)
  const road=new T.Mesh(ribbon,new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,
    vertexShader:`
      varying vec2 crossSection;
      varying vec3 local;
      void main(){
        crossSection=uv;
        local=position;
        gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,fragmentShader:roadShader
  }))
  road.frustumCulled=false
  scene.add(road)

  function at(d,x,out){
    const row=(d+32)*.5
    const a=Math.max(0,Math.min(rows-2,Math.floor(row)))
    const i=5*(a*n+n/2), j=i+n*5, t=row-a
    return out.set(x-data[i+3]+data[i]+(data[j]-data[i])*t,data[i+1]+(data[j+1]-data[i+1])*t,-d)
  }
  return {u,at,update(s,seed){
    wasm.update(s,seed)
    strip.needsUpdate=true
    // 960 is a common multiple of the longitudinal texture and stripe periods.
    u.distanceM.value=s%960
  }}
}
