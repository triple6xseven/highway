import {pcCloudCanopyGLSL} from './pc-cloud-canopy.js'
import * as T from 'three'
import {passIndex} from './touge-track.js'
import {sunlineSkyGLSL} from './touge-sunline-sky.js'
import {blackSunPalette,blackSunSkyGLSL} from './touge-eclipse-sky.js'
import {orbitalSkyPalette,orbitalSkyGLSL} from './touge-orbital-sky.js'
import {cathedralSkyPalette,cathedralSkyGLSL} from './touge-cathedral-sky.js'
import {basslineSkyPalette,basslineSkyGLSL,basslineMusicUniforms} from './touge-bassline-sky.js'
import {lanternRestSky as lanternPalette} from './course-design/lantern-rest.js'

export const skies=[
  [0x443965,0xff558c,0x151342,'Moonlit shrines'],
  [0xc26c49,0xffae51,0x721955,'Sunset mesas'],
  [0x294348,0x80d8b2,0x18152e,'Firefly bamboo'],
  [0x7394a6,0xe9ddd5,0x436d98,'Pearl dawn'],
  [0x482061,0xb43cff,0x0d041b,'Crystal cathedral'],
  [0x995d90,0xffc7cf,0x575ca7,'Floating gardens'],
  [0x662337,0xf84514,0x180d20,'Foundry run'],
  [0x526d90,0x65fdd5,0x101440,'Arctic lights'],
  [0x8eafb0,0xffe6bc,0x40758d,'Salt flats · Seafront boardwalk'],
  [0x627c93,0xb7d2df,0x243b59,'Slate switchbacks · Cliff overlooks'],
  [0x304267,0x6982b6,0x0b163b,'Observatory ridge · Planet walk'],
  [0x953784,0xff8679,0x211144,'Sunline · Analog sunset'],
  lanternPalette,blackSunPalette,orbitalSkyPalette,cathedralSkyPalette,basslineSkyPalette
]

// Selected terrestrial skies retain their authored panorama. Rotate the
// local ray and solar axis through the same actual pass heading as fog.
const passCloudGLSL=pcCloudCanopyGLSL+`
  uniform vec2 pcCloudHeading;
  uniform float pcCloudTravel;
  uniform vec4 pcCloudWeather;
  vec3 cloudWorld(vec3 r){
    return vec3(pcCloudHeading.x*r.x+pcCloudHeading.y*r.z,r.y,
      pcCloudHeading.x*r.z-pcCloudHeading.y*r.x);
  }
  vec3 passCloud(vec3 base,vec3 r,vec3 axis,float clock,float night){
    return pcCloudCanopy(base,cloudWorld(r),cloudWorld(axis),clock,pcCloudTravel,night,
      max(pcCloudWeather.z,.55*pcCloudWeather.x));
  }
`

// Scene-linear multipliers for the existing painted range vertices.
// The far ridge catches the jade haze; the closest stays ink violet.
const foxRidges=[[.56,1.42,.88],[.67,1.13,.77],[.94,.76,.82]]
// First light whitens the far limestone, but the near rock stays blue.
const pearlRidges=[[1.15,1.68,1.64],[.83,1.18,1.29],[.52,.88,1.04]]

// 09–11 never use the generic dusk, moon or clouds. Link their short shader
// separately so the original eight routes keep their exact program source.
const lateSkyFragment=`
  uniform sampler2D rough;
  uniform float clock,route;
  uniform vec3 low,high;
  varying vec3 ray;
  ${passCloudGLSL}
  float hash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  void main(){
    vec3 r=normalize(ray);
    vec2 st=vec2(atan(r.x,-r.z)*.15915494,r.y);
    vec2 stars=st*vec2(638.,112.);
    float h=hash(floor(stars));
    float dotStar=1.-smoothstep(.027,.16,length(fract(stars)-.5));
    vec3 sky;
    if(route==8.){
      float sun=distance(r,normalize(vec3(-.55,.09,-.835)));
      float waterline=exp(-abs(r.y-.01)*19.);
      float disk=(1.-smoothstep(.085,.091,sun));
      sky=mix(vec3(.79,.81,.76),high,smoothstep(-.07,.42,r.y));
      sky=mix(sky,vec3(.96,.80,.62),.44*waterline);
      sky+=vec3(.95,.74,.43)*(.75*disk+.16*exp(-5.3*sun));
    }else if(route==9.){
      float n=texture2D(rough,st*vec2(7.,2.)+vec2(.0016*clock,0.)).g;
      float shelf=exp(-abs(r.y-.047)*18.)*(.46+.33*n);
      sky=mix(vec3(.53,.67,.75),high,smoothstep(-.07,.60,r.y));
      sky=mix(sky,vec3(.79,.87,.91),.47*shelf);
    }else{
      float moon=distance(r,normalize(vec3(.42,.14,-.88)));
      float shadow=distance(r,normalize(vec3(.44069,.17386,-.88066)));
      float crescent=(1.-smoothstep(.044,.049,moon))*smoothstep(.046,.052,shadow);
      float horizon=exp(-abs(r.y+.012)*14.);
      sky=mix(high,low,.57*horizon);
      sky+=vec3(.67,.81,1.)*(.94*crescent+.12*exp(-6.*moon)+step(.925,h)*dotStar*.72);
    }
    sky+=vec3(.72,.86,1.)*step(.956,h)*dotStar;
    if(route==8.)sky=passCloud(sky,r,normalize(vec3(-.55,.09,-.835)),clock,.12);
    gl_FragColor=sRGBTransferEOTF(vec4(sky,1.));
  }
`

const standaloneHash=`
  float restHash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
`

// These standalone worlds use their own analytic horizon. They don't
// inherit the mountain silhouettes, twilight haze, or moon from City passes.
const standaloneSkyFragment=`
  uniform sampler2D rough;
  uniform float clock,route;
  uniform vec3 low,high;
  varying vec3 ray;
  ${sunlineSkyGLSL}
  ${standaloneHash}
  ${passCloudGLSL}
  vec3 lanternRestSky(vec3 r){
    float angle=atan(r.x,-r.z);
    float y=r.y;
    float east=.5+.5*dot(r.xz,normalize(vec2(.28,-1.)));
    vec3 low=mix(vec3(.12,.22,.26),vec3(.39,.48,.47),east);
    vec3 sky=mix(low,vec3(.039,.065,.132),smoothstep(-.018,.33,y));
    sky=mix(sky,vec3(.019,.032,.069),smoothstep(.20,.80,y));
    // Broad, nearly still layers of valley fog with no tiled sky texture.
    float banks=sin(angle*5.+.8)*.011+sin(angle*13.)*.005;
    sky+=vec3(.093,.126,.118)*exp(-abs(y-.044-banks)*24.)*east;
    vec2 grid=vec2((angle+3.14159265)*81.48733,y*100.);
    float seed=restHash(floor(grid));
    float size=.045+.115*seed;
    float star=1.-smoothstep(size*.32,size,length(fract(grid)-.5));
    sky+=vec3(.74,.80,.71)*star*step(.938,seed)*smoothstep(.094,.22,y)*(.46+.44*seed);
    // Two distant banks, with irregular breaks and different crown sizes.
    // The local meshes carry real silhouettes; these are low-cost silhouettes
    // behind the mist, not a row of evenly repeated triangles.
    float turn=(angle+3.14159265)*.15915494;
    float g=turn*137.;
    float cell=floor(g),f=fract(g);
    float h0=restHash(vec2(mod(cell,137.),31.));
    float h1=restHash(vec2(mod(cell+1.,137.),31.));
    float fringe=mix(h0,h1,smoothstep(.04,.96,f));
    float farBank=.011+.018*sin(angle*2.0+.4)+.007*cos(angle*8.)+.013*fringe;
    float nearG=turn*91.;
    float nearCell=mod(floor(nearG),91.);
    float nearNoise=restHash(vec2(nearCell,9.));
    float crown=max(0.,1.-abs(fract(nearG)-.43-.13*nearNoise)*(1.7+1.5*nearNoise));
    float nearBank=-.005+.008*cos(angle*3.0-.6)+.012*crown*crown*nearNoise;
    vec3 water=mix(vec3(.067,.106,.129),low*.63,exp(-abs(y+.012)*19.));
    vec3 far=mix(vec3(.094,.151,.173),sky,smoothstep(farBank-.008,farBank+.005,y));
    vec3 back=mix(vec3(.052,.098,.112),far,smoothstep(nearBank-.004,nearBank+.004,y));
    return mix(water,back,smoothstep(-.017,-.004,y));
  }
  void main(){
    vec3 r=normalize(ray);
    vec3 sky=route==11.?sunlineSky(r,low,high):lanternRestSky(r);
    sky=passCloud(sky,r,route==11.?sunlineSunAxis():vec3(0.),clock,route==11.?.23:1.);
    gl_FragColor=sRGBTransferEOTF(vec4(sky,1.));
  }
`

// Black Sun only. Sunline and Lantern Rest never link the complex galaxy
// shader. All variants use the exact same mesh and single background draw.
const eclipseSkyFragment=`
  varying vec3 ray;
  ${standaloneHash}
  ${blackSunSkyGLSL}
  void main(){
    gl_FragColor=sRGBTransferEOTF(vec4(blackSunSky(normalize(ray)),1.));
  }
`

const orbitalSkyFragment=`
  varying vec3 ray;
  ${orbitalSkyGLSL}
  void main(){
    gl_FragColor=sRGBTransferEOTF(vec4(orbitalEarth(normalize(ray)),1.));
  }
`

const cathedralSkyFragment=`
  uniform sampler2D rough;
  varying vec3 ray;
  ${cathedralSkyGLSL}
  void main(){
    gl_FragColor=sRGBTransferEOTF(vec4(cathedralSky(normalize(ray)),1.));
  }
`

const basslineSkyFragment=`
  uniform sampler2D rough;
  uniform float clock;
  varying vec3 ray;
  ${basslineSkyGLSL}
  void main(){
    vec3 r=normalize(ray);
    vec3 sky=sRGBTransferEOTF(vec4(bassSky(r),1.)).rgb;
    // The existing lens resolves an 8-bit linear target. Break up its dark
    // contours by less than one *linear* output code, without alpha holes.
    float noise=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
    gl_FragColor=vec4(clamp(sky+noise*.0039*smoothstep(-.18,-.12,r.y),0.,1.),1.);
  }
`

const skyColumns=32,skyRows=18,skyColumnSize=(skyRows*2-2)*3
const skyFull=skyColumns*skyColumnSize
function skySphere(){
  // Both sky programs read position only. Keep the SphereGeometry grid
  // and pole winding, but do not build, normalize or upload unused inputs.
  const width=skyColumns+1,radius=478
  const xyz=new Float32Array(width*(skyRows+1)*3),index=new Uint16Array(skyFull*2)
  for(let col=0;col<=skyColumns;col++){
    const phi=(col/skyColumns)*(2*Math.PI),co=Math.cos(phi),sn=Math.sin(phi)
    let out=col*skyColumnSize
    for(let row=0;row<=skyRows;row++){
      const n=row*width+col,y=radius*Math.cos((row/skyRows)*Math.PI)
      const ring=Math.sqrt(radius*radius-y*y)
      xyz[3*n]=-ring*co;xyz[3*n+1]=y;xyz[3*n+2]=ring*sn
      if(col===skyColumns||row===skyRows)continue
      // Original triangle order within each meridian, then the repeated
      // longitude seam: no sort, temporary index buffer or second draw.
      if(row>0){index[out++]=n+1;index[out++]=n;index[out++]=n+width+1}
      if(row<skyRows-1){index[out++]=n;index[out++]=n+width;index[out++]=n+width+1}
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(xyz,3))
  index.copyWithin(skyFull,0,skyFull)
  g.setIndex(new T.BufferAttribute(index,1))
  g.setDrawRange(0,skyFull)
  return g
}

const N=288,full=N*24,ridgeValues=(N+1)*5*3
// Static skyline source only. Each renderer still owns its BufferAttributes,
// draw ranges, materials and GPU resources. The weak buffer cannot retain a
// discarded game; each live view's typed-array slices keep it available.
let ridgeBuffer,inkSpace,inkEnabled
function ridgeData(){
  const floats=3*2*ridgeValues,floatBytes=floats*4
  const working=T.ColorManagement.workingColorSpace,enabled=T.ColorManagement.enabled
  const live=inkSpace===working&&inkEnabled===enabled?ridgeBuffer?.deref():null
  const buffer=live??new ArrayBuffer(floatBytes+full*2*2)
  const faces=new Uint16Array(buffer,floatBytes,full*2)
  const points=[],colors=[]
  for(let l=0;l<3;l++){
    points.push(new Float32Array(buffer,l*ridgeValues*4,ridgeValues))
    colors.push(new Float32Array(buffer,(3+l)*ridgeValues*4,ridgeValues))
  }
  if(live)return {faces,points,colors}
  for(let i=0,k=0;i<N;i++)for(let row=0;row<4;row++){
    const j=i*5+row
    faces[k++]=j;faces[k++]=j+5;faces[k++]=j+1
    faces[k++]=j+1;faces[k++]=j+5;faces[k++]=j+6
  }
  faces.copyWithin(full,0,full)
  const ridge=[0x7962a0,0x443e7b,0x23284d],ledge=[0x685b92,0x3e3972,0x262956]
  const cliff=[0x614980,0x35336c,0x161b45],floor=[0xac6396,0x65558d,0x35306b]
  // Decode each of the fifteen palette entries once rather than converting
  // the same sRGB paint at all 4,335 vertices.
  const ink=new Map([...ridge,...ledge,...cliff,...floor,0x15163d,0xfac7e7,0xf194ba]
    .map(hex=>[hex,new T.Color().setHex(hex)]))
  for(let i=0;i<=N;i++){
    const t=2*Math.PI*i/N,s=Math.sin(t),c=-Math.cos(t)
    const peak=1-Math.min(1,Math.abs(Math.atan2(Math.sin(t+.26),Math.cos(t+.26)))*2.1)
    const ripple=4*Math.cos(23*t)
    for(let l=0;l<3;l++){
      const radius=355-49*l,x=s*radius,z=c*radius
      const wave=10*Math.sin(t*5+l)+7*Math.cos(t*10+3*l)+ripple+2*Math.cos(t*71+5*l)
      const top=(l===0?36+peak*48:22-l*5)+wave*(l===0?.73:.97)
      const snow=l===0&&peak>.65,p=points[l],rgb=colors[l]
      let offset=i*15
      function put(y,hex){
        p[offset]=x;p[offset+1]=y;p[offset+2]=z
        ink.get(hex).toArray(rgb,offset)
        offset+=3
      }
      put(top,snow?0xfac7e7:ridge[l])
      put(top-(snow?6+3*Math.sin(t*93):2),snow?0xf194ba:ledge[l])
      put(top-18,cliff[l]);put(-26,floor[l]);put(-200,0x15163d)
    }
  }
  if(typeof WeakRef==='function'){
    ridgeBuffer=new WeakRef(buffer)
    inkSpace=working;inkEnabled=enabled
  }
  return {faces,points,colors}
}

// A world-locked moon and stars. The pass rotates below them as the road
// changes heading. The layers of mountain silhouettes are separate 3D meshes.
export function passSky(parent,u) {
  u.pcAerialFx??={value:0}
  const pcCloudHeading={value:new T.Vector2(1,0)},pcCloudTravel={value:0}
  const horizon=new T.Color(),night=new T.Color()
  const sky=new T.Mesh(skySphere(),new T.ShaderMaterial({
    uniforms:{rough:u.rough,clock:u.clock,route:{value:0},low:{value:horizon},high:{value:night},pcAerialFx:u.pcAerialFx,pcCloudHeading,pcCloudTravel,pcCloudWeather:u.storm??{value:new T.Vector4()}},side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=gl_Position.w;
      }
    `,
    fragmentShader:`
      uniform sampler2D rough;
      uniform float clock,route;
      uniform vec3 low,high;
      varying vec3 ray;
      ${passCloudGLSL}
      float hash(vec2 p){
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      vec3 foxfire(vec3 r,vec2 st){
        float y=max(0.,r.y);
        float wind=texture2D(rough,vec2(4.*st.x+clock*.0006,2.4*r.y)).g;
        // A broad jade opening in the cloud deck, not a luminous stripe
        // around the whole road. Use periodic azimuth at the sphere seam.
        float lee=smoothstep(-.68,.94,dot(r.xz,vec2(.65,-.76)));
        vec3 horizon=mix(vec3(.23,.36,.39),low,.12+.30*lee);
        vec3 sky=mix(horizon,vec3(.225,.179,.335),smoothstep(-.04,.36,r.y));
        sky=mix(sky,high,smoothstep(.15,.80,y));
        float bank=r.y-.125-.055*r.x+.034*(wind-.5);
        sky+=vec3(.072,.129,.107)*(1.-smoothstep(.01,.12,abs(bank)))*lee*(.48+.52*wind);
        vec2 cell=st*vec2(240.,42.);
        float seed=hash(floor(cell));
        float star=1.-smoothstep(.05,.24,length(fract(cell)-.5));
        sky+=vec3(.36,.36,.42)*star*step(.977,seed)*smoothstep(.17,.43,y);
        // One off-axis crescent. Earthshine keeps its unlit face separate
        // from the sky without competing with the warm roadside lights.
        vec3 pole=normalize(vec3(.32,.276,-1.));
        float d=distance(r,pole);
        sky+=vec3(.107,.137,.129)*exp(-9.*d);
        float lit=smoothstep(.059,.064,distance(r,normalize(vec3(.346,.29,-1.))));
        vec3 moon=mix(vec3(.29,.30,.39),vec3(.96,.895,.72),lit);
        return mix(sky,moon,1.-smoothstep(.057,.061,d));
      }
      vec3 pearl(vec3 r){
        // A low dawn above the tidal bank. Sample in direction space so
        // the bank stays continuous and fixed through the rear-view seam.
        vec3 sun=normalize(vec3(.48,.16,-1.));
        float dawn=smoothstep(-.76,.97,dot(r.xz,sun.xz));
        float air=smoothstep(-.04,.59,r.y);
        vec3 sea=mix(vec3(.53,.69,.76),low,dawn*.83);
        vec3 sky=mix(sea,high,air);
        float grains=texture2D(rough,vec2(dot(r.xz,vec2(.65,-.76))*1.51,r.y*3.1)).g;
        float bank=r.y-.084-.037*r.x+.048*(grains-.5);
        float mist=1.-smoothstep(.022,.13,abs(bank));
        sky=mix(sky,mix(vec3(.63,.76,.82),vec3(.99,.88,.79),dawn),mist*(.33+.52*grains));
        float d=distance(r,sun);
        sky+=vec3(.12,.068,.018)*exp(-5.*d);
        return mix(sky,vec3(1.,.96,.84),1.-smoothstep(.037,.042,d));
      }
      void main(){
        vec3 r=normalize(ray);
        if(route==3.){
          gl_FragColor=sRGBTransferEOTF(vec4(passCloud(pearl(r),r,normalize(vec3(.48,.16,-1.)),clock,.15),1.));
          return;
        }
        float y=max(.0,r.y);
        vec2 st=vec2(atan(r.x,-r.z)*.15915494,r.y);
        // A uniform branch reuses the same draw and skips the generic
        // moon/veil texture samples on this pass, including on mobile.
        if(route==2.){
          gl_FragColor=sRGBTransferEOTF(vec4(foxfire(r,st),1.));
          return;
        }
        vec3 sky=mix(vec3(.94,.28,.52),vec3(.32,.23,.55),smoothstep(-.045,.16,r.y));
        sky=mix(sky,vec3(.039,.042,.17),smoothstep(.055,.32,y));
        sky=mix(sky,vec3(.006,.009,.054),smoothstep(.24,.84,y));
        vec2 a=st*vec2(7.,2.);
        float n=texture2D(rough,a+vec2(.0016*clock,0.)).g;
        float b=texture2D(rough,vec2(a.x,5.*a.y+.018*n)).b;
        float veil=exp(-abs(r.y-.32-.12*sin(st.x*12.5663706+clock*.033)+.08*(b-.5))*15.);
        sky+=mix(vec3(.074,.36,.51),vec3(.46,.114,.45),smoothstep(.12,.78,n))*veil*(n*.86+b*.43);
        vec2 stars=st*vec2(638.,112.);
        float h=hash(floor(stars));
        float dotStar=1.-smoothstep(.027,.16,length(fract(stars)-.5));
        sky+=vec3(.8,.92,1.)*step(.928,h)*dotStar*(.55+.45*sin(clock*1.6+120.*h))*smoothstep(.06,.3,y);
        vec3 axis=normalize(vec3(.071,.192,-1.));
        float d=distance(axis,r);
        float rim=exp(-abs(d-.113)*205.);
        sky+=vec3(.41,.44,.68)*exp(-9.*d)+vec3(.29,.12,.32)*rim;
        // Most visible sky is outside the disk. Take its two maria samples
        // only within the mask, retaining the original mip gradients.
        vec2 q=(r.xy-axis.xy)*4.45+.5;
        vec2 q1=q*.33,q2=q*.64;
        vec2 mx1=dFdx(q1),my1=dFdy(q1),mx2=dFdx(q2),my2=dFdy(q2);
        if(d<.112){
          float maria=textureGrad(rough,q1,mx1,my1).b*.7+textureGrad(rough,q2,mx2,my2).g*.3;
          vec3 moon=mix(vec3(1.,.58,.65),vec3(.91,.97,1.),q.y)*(.89+.22*maria);
          moon-=vec3(.08,.14,.08)*smoothstep(.52,.75,maria);
          sky=mix(sky,moon,1.-smoothstep(.110,.112,d));
        }
        sky+=vec3(.56,.26,.38)*exp(-abs(d-.143)*530.)*.83;
        float cloud=texture2D(rough,vec2(st.x*4.+.002*clock,st.y*2.35)).b;
        float silk=smoothstep(.57,.76,.62*cloud+.38*b)*(1.-smoothstep(.11,.34,y));
        sky=mix(sky,vec3(.61,.36,.64)+.25*cloud,silk*.69);
        if(route>.5){
          vec3 atmosphere=mix(low,high,smoothstep(-.05,.42,y));
          sky=mix(sky,atmosphere,.82)+.12*n;
          float orb=distance(r,normalize(vec3(.12,.21,sign(r.z))));
          if(route==1.){
            float bars=smoothstep(.12,.2,fract(y*54.));
            sky+=vec3(1.,.51,.18)*(bars*(1.-smoothstep(.187,.19,orb))+.6*exp(-6.*orb));
          }else if(route==4.){
            sky+=vec3(.95,.31,.78)*exp(-abs(orb-.15)*65.);
            sky*=smoothstep(.132,.149,orb);
          }else if(route==7.){
            float ribbon=abs(y-.26+.12*sin(27.*st.x+clock*.1)+.12*(n-.5));
            sky+=mix(vec3(.04,1.,.53),vec3(.6,.24,1.),b)*exp(-5.*ribbon)*(.33+.67*n);
          }else if(route==8.){
            // A low sun and pale tidal haze: no mountain-dusk cloud belt.
            float sun=distance(r,normalize(vec3(-.55,.09,-.835)));
            float waterline=exp(-abs(r.y-.01)*19.);
            float disk=(1.-smoothstep(.085,.091,sun));
            sky=mix(vec3(.79,.81,.76),high,smoothstep(-.07,.42,r.y));
            sky=mix(sky,vec3(.96,.80,.62),.44*waterline);
            sky+=vec3(.95,.74,.43)*(.75*disk+.16*exp(-5.3*sun));
          }else if(route==9.){
            // Flat cold light catches the alpine silhouette, with a thin
            // low cloud shelf rather than the old sunset gradient.
            float shelf=exp(-abs(r.y-.047)*18.)*(.46+.33*n);
            sky=mix(vec3(.53,.67,.75),high,smoothstep(-.07,.60,r.y));
            sky=mix(sky,vec3(.79,.87,.91),.47*shelf);
          }else if(route==10.){
            // Observatory dark-sky site: a cool crescent, pin stars and
            // only a narrow horizon band. Keep the antennae legible.
            float moon=distance(r,normalize(vec3(.42,.14,-.88)));
            float shadow=distance(r,normalize(vec3(.44069,.17386,-.88066)));
            float crescent=(1.-smoothstep(.044,.049,moon))*smoothstep(.046,.052,shadow);
            float horizon=exp(-abs(r.y+.012)*14.);
            sky=mix(high,low,.57*horizon);
            sky+=vec3(.67,.81,1.)*(.94*crescent+.12*exp(-6.*moon)+step(.925,h)*dotStar*.72);
          }else sky+=low*(.4*veil+exp(-abs(orb-.088)*170.));
          sky+=vec3(.72,.86,1.)*step(.956,h)*dotStar;
        }
        gl_FragColor=sRGBTransferEOTF(vec4(sky,1.));
      }
    `
  }))
  // Paint only the background pixels left by the road, trees and ridges.
  // Keep the decorative ranges behind the course even on a wide hairpin.
  sky.renderOrder=94
  parent.add(sky)
  const classic=sky.material
  const late=new T.ShaderMaterial({uniforms:classic.uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:classic.vertexShader,fragmentShader:lateSkyFragment})
  const standalone=new T.ShaderMaterial({uniforms:classic.uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:classic.vertexShader,fragmentShader:standaloneSkyFragment})
  const layers=[],corner=new T.Vector3()
  const data=ridgeData(),index=new T.BufferAttribute(data.faces,1)
  for(let l=0;l<3;l++){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(data.points[l],3))
    g.setAttribute('color',new T.BufferAttribute(data.colors[l],3))
    g.setIndex(index)
    g.setDrawRange(0,full)
    const backdrop=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false})
    backdrop.onBeforeCompile=shader=>{
      shader.uniforms.skyLayer={value:.999994-l*.000002}
      shader.vertexShader='uniform float skyLayer;\n'+shader.vertexShader.replace(
        '#include <project_vertex>', '#include <project_vertex>\n gl_Position.z=gl_Position.w*skyLayer;')
    }
    const m=new T.Mesh(g,backdrop)
    m.renderOrder=93-l
    layers.push(m)
    parent.add(m)
  }

  // Three's preparation compile visits invisible meshes. Link the short
  // shader beside the classic one without submitting a second sky draw.
  const probe=new T.Mesh(sky.geometry,late)
  probe.visible=probe.matrixAutoUpdate=probe.matrixWorldAutoUpdate=false
  sky.add(probe)

  // The palette and skyline silhouette belong to the route, not a
  // camera frame. Split screen has independent sky objects; route swaps
  // only invalidate this view's own colors and scale.
  const earthAtlas={value:null},earthReady={value:0}
  let previousRoute=-1,special,earth,earthRequest,retryEarth=false
  function releaseEarth(){
    const request=earthRequest
    earthRequest=null
    if(request){
      // Dropping a TextureLoader's wrapper doesn't stop its detached image.
      // Retire the request and its callbacks before leaving this sky.
      request.onload=request.onerror=null
      request.removeAttribute('src')
    }
    earthReady.value=0
    earthAtlas.value=null
    if(earth){
      earth.dispose()
      earth.image=null
      earth=null
    }
  }
  function loadEarth(){
    if(typeof Image==='undefined')return // Headless geometry and aperture probes use the analytic fallback.
    // The local atlas is already in the normal release service-worker
    // manifest. Load/decode only on Orbital Descent, never block steering.
    const compact=u.detail?.value===0
    const texture=new T.Texture(),image=new Image()
    texture.wrapS=T.RepeatWrapping
    earth=earthAtlas.value=texture
    earthRequest=image
    image.onload=()=>{
      if(earth!==texture||earthRequest!==image)return
      earthRequest=null
      image.onload=image.onerror=null
      texture.image=image
      if(compact){
        const canvas=document.createElement('canvas')
        canvas.width=1024
        canvas.height=512
        const ctx=canvas.getContext('2d')
        if(ctx){
          ctx.imageSmoothingQuality='high'
          ctx.drawImage(image,0,0,1024,512)
          texture.image=canvas
        }
      }
      texture.needsUpdate=true
      earthReady.value=1
    }
    image.onerror=()=>{
      if(earth===texture&&earthRequest===image)releaseEarth()
    }
    image.src='./orbital-earth.webp'
  }
  function selectSky(route){
    retryEarth=false
    previousRoute=route
    special?.dispose()
    special=null
    releaseEarth()
    const palette=skies[route]
    if(route===13||route===14||route===15||route===16){
      // Link high-detail skies only on their own route. They share exactly
      // the same mesh and single background draw.
      const orbit=route===14
      special=new T.ShaderMaterial({uniforms:orbit?{...classic.uniforms,earthAtlas,earthReady}:route===16?{...classic.uniforms,...basslineMusicUniforms(u)}:classic.uniforms,side:T.BackSide,depthWrite:false,
        vertexShader:classic.vertexShader,fragmentShader:orbit?orbitalSkyFragment:route===15?cathedralSkyFragment:route===16?basslineSkyFragment:eclipseSkyFragment})
      sky.material=special
      if(orbit)loadEarth()
    }else sky.material=route>=11?standalone:route>=8?late:classic
    sky.material.uniforms.route.value=route
    horizon.setHex(palette[1]).convertLinearToSRGB()
    night.setHex(palette[2]).convertLinearToSRGB()
    for(let i=0;i<layers.length;i++){
      const m=layers[i]
      // Saltglass stays low, Kestrel's skyline is high and serrated, and
      // the Vesper silhouette leaves the night sky open.
      m.visible=route<11
      m.scale.y=route===8?.13+i*.08:route===9?1.26:route===10?.59:1
      if(route===8)m.material.color.setHex(i===0?0xc1ddd7:i===1?0xa4ccd1:0x6695a4)
      else if(route===9)m.material.color.setHex(i===0?0xccdeed:i===1?0x9cb6cf:0x728aa8)
      else if(route===10)m.material.color.setHex(i===0?0x667bc4:i===1?0x535f9e:0x343e75)
      else if(route===2)m.material.color.fromArray(foxRidges[i])
      else if(route===3)m.material.color.fromArray(pearlRidges[i])
      else if(route)m.material.color.copy(horizon).lerp(night,.28)
      else m.material.color.setScalar(1)
    }
  }

  const nearBand=n=>Math.abs(n-Math.round(n))<1e-10
  // At an integer draw boundary, one ulp can add or remove a column.
  // Repeat the original angular convention only for these ambiguous cases.
  function exactArc(view,head){
    let arc=0
    for(let i=0;i<4;i++){
      corner.set(i&1?1:-1,i&2?1:-1,.5).applyMatrix4(view.projectionMatrixInverse).applyQuaternion(view.quaternion)
      const delta=Math.atan2(corner.x,-corner.z)-head
      arc=Math.max(arc,Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta))))
    }
    return arc>1.49?Math.PI:arc+.075
  }

  function update(camera,heading,s,view,route=passIndex){
    if(previousRoute!==route)selectSky(route)
    else if(retryEarth){retryEarth=false;loadEarth()}
    // Project the four corners to azimuth, including the cockpit's
    // asymmetric view. Leave enough arc for the 14 m parallax offsets.
    const facing=corner.set(0,0,-1).applyQuaternion(view.quaternion)
    const head=Math.atan2(facing.x,-facing.z)
    // All four offsets only feed the maximum horizontal angle. For
    // front-facing horizontal projections, |cross|/dot is monotonic in
    // that angle; a side/back ray already requires the complete ring.
    let fx=facing.x,fz=facing.z
    if(fx===0&&fz===0){fx=Math.sin(head);fz=-Math.cos(head)}
    let tangent=0
    for(let i=0;i<4;i++){
      corner.set(i&1?1:-1,i&2?1:-1,.5).applyMatrix4(view.projectionMatrixInverse).applyQuaternion(view.quaternion)
      let {x,z}=corner
      if(x===0&&z===0){const az=Math.atan2(x,-z);x=Math.sin(az);z=-Math.cos(az)}
      const dot=fx*x+fz*z
      if(dot<=0){tangent=Infinity;break}
      tangent=Math.max(tangent,Math.abs(fx*z-fz*x)/dot)
    }
    const half=Math.atan(tangent),rotation=heading+route*.83
    const phi=-head-heading-Math.PI/2,units=skyColumns/(Math.PI*2)
    let arc=half>1.49?Math.PI:half+.075
    if(Math.abs(half-1.49)<1e-12||arc!==Math.PI&&(
      nearBand((phi-arc)*units)||nearBand((phi+arc)*units)||
      nearBand((head+rotation-arc)*N/(Math.PI*2))||nearBand(arc*N/Math.PI)))arc=exactArc(view,head)
    sky.position.copy(camera.position)
    sky.rotation.y=heading
    pcCloudHeading.value.set(Math.cos(heading),Math.sin(heading));pcCloudTravel.value=s
    // All ray corners inside this less-than-half-circle wedge implies
    // all interior rays are there too (positive combinations of corners).
    // SphereGeometry's longitude runs opposite to the authored skyline.
    // Include a neighbor at each end for the seam and numerical margin;
    // steep views where the corners span a pole keep the whole sphere.
    if(arc===Math.PI)sky.geometry.setDrawRange(0,skyFull)
    else{
      const first=Math.floor((phi-arc)*units)-1,last=Math.floor((phi+arc)*units)+1
      const start=(first%skyColumns+skyColumns)%skyColumns
      sky.geometry.setDrawRange(start*skyColumnSize,Math.min(skyColumns,last-first+1)*skyColumnSize)
    }
    if(route>=11)return
    const start=Math.floor((head+rotation-arc)*N/(Math.PI*2))
    const span=Math.min(N,Math.ceil(arc*N/Math.PI)+1)
    const first=((start%N+N)%N)*24
    const travel=Math.sin(s*.00095),co=Math.cos(heading),sn=Math.sin(heading)
    for(let i=0;i<layers.length;i++){
      const m=layers[i]
      m.rotation.y=rotation
      m.geometry.setDrawRange(first,span*24)
      const offset=travel*i*7
      m.position.set(offset*co,0,-offset*sn)
    }
  }
  update.parkGPU=()=>{
    // Keep source vertices and a completed decode for fast foreground return.
    // A pending decode/downsample must not run while the caller is parked.
    sky.geometry.dispose() // The invisible compile probe shares this geometry.
    for(const layer of layers)layer.geometry.dispose()
    if(earthRequest){releaseEarth();retryEarth=true}
    else earth?.dispose()
  }
  update.release=()=>{
    retryEarth=false
    if(!special)return
    releaseEarth()
    special?.dispose()
    special=null
    sky.material=standalone
    previousRoute=-1
  }
  return update
}
