import {lacquerGLSL} from './car-lacquer.js'
import {localLightGLSL,localLightUniforms} from './pc-local-light.js'
import {printMaterial} from './print-material.js'
import {tailoredBody,kitValue,partAt} from './body-kit.js'
import {buildSpecial} from './coachworks.js'
import {appendZxcGlass,zxcGlassMaterial} from './zxc-glass.js'
import {hasStampings,stampCoachwork} from './coachwork-stampings.js'
import {ioneCooling,ioneTail} from './ione-coachwork.js'
import {collection,ramanchikId} from './collection.js'
import {buildTaxi} from './taxi-appearance.js'
import {ocean} from './city/ocean.js'
import { lampAnchor, optics } from './illumination.js'
import {fadeBatch,put,flush} from './visibility.js'
import {ChangedRows,uploadPrefix} from './buffer-prefix.js'
import {trafficRoadPose} from './traffic-road-pose.js'
import { belowDeck } from './arcade-track.js'
import * as THREE from 'three'
import {alphabet,writeGlyphs} from './plate.js'
import {contact} from './car-contact.js'

// The models are swept sections in metres. Bake their trim into a single
// buffer per silhouette, sharing it between every instance of that model.
const signs = [-1, 1]
const taxiSedan=21
const lerp = THREE.MathUtils.lerp
const tau = Math.PI * 2
const users=new Map()
const bank = new Map()
// Each display keeps a small independent working set. Shared buffers live
// until the last city, highway or garage instance releases the shape.
const lastSelection=new WeakMap()
export function trimCars(cache,current){
  const previous=lastSelection.get(cache)
  if(previous===current)return
  lastSelection.set(cache,current)
  for(let i=0;i<cache.length;i++){
    if(i===current||i===previous||!cache[i])continue
    cache[i].userData.release()
    cache[i]=null
  }
}

// Negative finishes are body paint. Ranges [0,1], (1,2], and (2,3]
// distinguish fixed trim, the brake circuit and configurable rim metals.
// Tags 4, 5 and 6 are plate glyphs, glazing and printed factory lacquer.
const paint = (light = 1, gloss = .42) => [light, light, light, -gloss]
const alloy = (light,gloss) => [light,light,light,2+gloss]
function trim(hex, gloss = 0) {
  return [...new THREE.Color(hex).toArray(), gloss]
}
const black = trim(0x0b0517)
const carbon = trim(0x130e26, .04)
const glass = trim(0x080d1b, 5)
const silver = trim(0xa6b6bf, .43)
const steel = trim(0x343055, .39)
const red = trim(0xff1320, 2)
const filament = trim(0xff6147, 2)
const lamp = trim(0xffefd7)
const tire = trim(0x0d0a1c, .012)

let letters
function letterTexture(){
  if(letters||typeof document==='undefined')return letters??null
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=384
  const ctx=canvas.getContext('2d')
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillStyle='white'
  ctx.font='900 38px Arial,sans-serif'
  for(let i=1;i<alphabet.length;i++){
    ctx.fillText(alphabet[i],(i%16)*32+16,(i>>4)*48+25,26)
  }
  letters=new THREE.CanvasTexture(canvas)
  letters.flipY=false
  return letters
}

function bodyMaterial(color, sky, solid=false, periodCoat=false, lacquerUniforms=null, liveEnvironment=false, directOnly=false) {
  const paintDepth=solid&&sky.paintDepth
  return new THREE.ShaderMaterial({
    defines:{...(solid?(paintDepth?{SOLID_COAT:1,PAINT_DEPTH:1}:{SOLID_COAT:1}):{}),...(periodCoat?{PERIOD_COAT:1}:{}),...(liveEnvironment?{PC_ENVIRONMENT:1}:{})},
    uniforms: lacquerUniforms ?? {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      ...(paintDepth?{paintDepth}:{}),
      paintColor: { value: new THREE.Color(color) },
      rimColor: { value: new THREE.Color(0xa6b6bf) },
      stripe: { value: 0 },
      signs: { value: new Float32Array(8) },
      plateLength: { value: 7 },
      plateFont: { value: letterTexture() },
      paneRain: sky.paneRain ?? { value: 0 },
      inked: { value:0 },printMap: { value:null },
      braking: { value: 0 },
      coverage: { value: new THREE.Vector2(0,1) },
      passRoad: sky.passRoad ?? { value: 0 },
      abyss:sky.abyss??{value:0},tideTime:sky.tideTime??{value:0},tideMap:sky.tideMap??{value:null},
      submerged: sky.submerged ?? { value: 0 },
      distanceM: sky.distanceM ?? { value: 0 },
      detail: sky.detail ?? { value: 0 },
      clock: sky.clock ?? { value: 0 }
    },
    fog: true,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec4 finish;
      #ifdef USE_INSTANCING
        #ifndef SOLID_COAT
          attribute vec4 livery;
        #endif
      #else
        uniform vec3 paintColor;
        uniform float braking;
        uniform float signs[8],plateLength;
      #endif
      varying vec3 printPanel;
      uniform vec3 rimColor;
      varying vec4 coat;
      varying vec2 panel;
      varying vec3 eye;
      varying vec3 n;
      void main(){
        vec4 p = vec4(position,1.);
        vec3 axis = normal;
        #ifdef USE_INSTANCING
          #ifndef SOLID_COAT
            vec3 paintColor = livery.rgb;
            float braking = livery.a;
          #endif
          p = instanceMatrix * p;
          axis = mat3(instanceMatrix) * axis;
        #endif
        #ifndef USE_INSTANCING
        printPanel=vec3(position.z,abs(normal.yz));
        if(finish.w==4.){
          // Give short tags a readable pitch without expanding the backing.
          float pitch=min(.068,.392/max(1.,plateLength));
          p.x=finish.x<plateLength?(finish.x+finish.y-plateLength*.5)*pitch:0.;
        }
        #endif
        vec4 mvPosition = modelViewMatrix * p;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        n = mat3(modelMatrix) * axis;
        eye = (modelMatrix * p).xyz - cameraPosition;
        #if defined(SOLID_COAT) && defined(USE_INSTANCING)
        // The only instances on a solid car are its four wheels.
        panel=vec2(0.);
        coat=finish.w>2.?vec4(finish.rgb*rimColor,finish.w-2.):finish;
        #else
        panel = vec2(position.x, finish.w < 0. ? position.y : 0.);
        vec3 base = finish.w < 0. ? finish.rgb * paintColor : finish.rgb;
        if(finish.w < 0.) {
          float facing = abs(n.y);
          base *= (.56+.5*facing) * smoothstep(-.075,.75,position.y);
          base += paintColor * .089;
          #ifdef PERIOD_COAT
          // The E46 uses a neutral silver metallic substrate. Keep a little
          // blue/pink bounce for Highway, but no permanently magenta primer.
          base += vec3(.020,.022,.025) * (1.-facing);
          base += vec3(.042,.044,.047) * facing;
          #else
          base += vec3(.038,.002,.023) * (1.-facing);
          base += vec3(.052,.031,.003) * facing;
          #endif
        }
        if(finish.w > 1. && finish.w <= 2.) base += braking * vec3(.6,.21,.095);
        coat = vec4(base, finish.w > 1. ? 0. : abs(finish.w));
        if(finish.w > 2.) coat = vec4(finish.rgb * rimColor, finish.w-2.);
        if(finish.w == 5.){
          // Reproject a shallow, dark interior behind the pane. It shares
          // the plate/stripe varying and never needs a transparent pass.
          vec3 local=normalize(eye)*mat3(modelMatrix);
          bool sideLight=abs(normal.x)>.7;
          float span=sideLight?position.z+.31*local.z:position.x+.38*local.x;
          panel=vec2(span,-position.y-.26*local.y);
          coat=vec4(finish.rgb,-2.);
        }
        #ifndef USE_INSTANCING
        // Factory graphics share the body clearcoat. Keep positive panel.y
        // so the owner's stripes and vinyl project over them like bare paint.
        if(finish.w==6.){
          panel.y=position.y;
          #ifdef PERIOD_COAT
          coat=vec4(finish.rgb*(.78+.22*abs(n.y)),.38);
          #else
          coat=vec4(finish.rgb,.36);
          #endif
        }
        if(finish.w==4.){
          // A single atlas for every plate. Each character has one quad
          // in the existing body mesh and a per-driver uniform glyph ID.
          float glyph=signs[int(finish.x)];
          vec2 uv=mix(vec2(.02,.035),vec2(.98,.965),finish.yz);
          panel=(vec2(mod(glyph,16.),floor(glyph/16.))+uv)/vec2(16.,8.);
          coat=vec4(0.,0.,0.,-1.);
        }
        #endif
        #endif
      }
    `,
    fragmentShader: ocean+(lacquerUniforms?(directOnly?'':lacquerGLSL)+localLightGLSL:'')+`
      #include <fog_pars_fragment>
      varying vec4 coat;
      varying vec2 panel;
      uniform float stripe, submerged, distanceM, detail, clock, passRoad;
      uniform vec2 coverage;
      #if defined(PAINT_DEPTH) && !defined(USE_INSTANCING)
      uniform float paintDepth;
      #endif
      #ifndef USE_INSTANCING
      uniform sampler2D plateFont, printMap;
      uniform float paneRain;
      uniform float inked;
      varying vec3 printPanel;
      #endif
      varying vec3 eye;
      varying vec3 n;
      void main(){
        #ifndef SOLID_COAT
        if(coverage.x>0.||coverage.y<1.){
          float sampleAt=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          if(sampleAt<coverage.x||sampleAt>=coverage.y)discard;
        }
        #endif
        // Analytic reflections keep the wet-road horizon and warm sky in
        // the paint without a cube map, second camera or offscreen pass.
        // Interpolation across a folded panel can still cancel opposing
        // unit normals. In HDR a zero normalization can poison the resolve.
        vec3 N = dot(n,n)>1.e-12 ? normalize(n) : vec3(0.,1.,0.);
        vec3 V = dot(eye,eye)>1.e-12 ? normalize(eye) : vec3(0.,0.,1.);
        vec3 R = reflect(V,N);
        float sky = smoothstep(.015,.39,R.y);
        float band = max(0., 1.-abs(R.y-.12)*8.);
        float rim = 1.-abs(dot(N,V));
        float glare = max(0., dot(R, normalize(vec3(-.32,.21,-1.))));
        glare *= glare;
        glare *= glare;
        glare *= glare;
        float horizon = abs(R.y-.37)+.19*abs(R.x+.28);
        float streak = 1.-smoothstep(.0,.06,abs(horizon-.31));
        vec3 rail = mix(vec3(1.,.04,.42),vec3(.13,.74,1.),smoothstep(-.1,.3,R.x));
        float beam = abs(R.y+.08);
        vec3 env = mix(vec3(.061,.007,.076),vec3(.24,.062,.27),sky);
        env += vec3(.81,.29,.07)*band*band;
        env += rail * (.51*streak + .87*(1.-smoothstep(.0,.105,beam)));
        env += vec3(.99,.33,.13)*glare*glare*glare;
        // Carry the reflected skyline across the glass as the car dives.
        if(submerged>0.){
          vec3 city = mix(vec3(.019,.011,.09),vec3(.025,.25,.5),sky);
          city += vec3(.08,.72,1.) * (band*band+.82*glare*glare);
          city += rail * (.66*streak+.9*(1.-smoothstep(.0,.105,beam)));
          env = mix(env,city,submerged);
        }
        if(detail>.5){
          float s = distanceM - eye.z - cameraPosition.z;
          float phase = (s + 16.*R.z + 8.*R.x)*.19634954 + .23*clock;
          float strip = pow(.5+.5*cos(phase),8.);
          float wash = (1.-smoothstep(.18,.95,abs(R.y)))*strip;
          env += rail*wash*(.18+.71*submerged);
          if(submerged>0.)env += vec3(.08,.58,.86)*sky*pow(.5+.5*sin(phase+12.*R.y),5.)*.46*submerged;
        }
        #ifdef PERIOD_COAT
        // Layer a broad, neutral overhead reflection over the racing
        // environment. This exposes rolled panel curvature instead of
        // saturating the whole flank; submerged reflections stay intact.
        vec3 studio=mix(vec3(.022,.028,.039),vec3(.47,.52,.59),sky);
        float box=1.-smoothstep(.06,.19,abs(R.y-.19+.13*R.x));
        float window=1.-smoothstep(.08,.24,abs(R.y-.61-.09*R.z));
        studio+=vec3(.90,.95,1.)*box*box+vec3(.63,.67,.73)*window;
        studio+=vec3(.76,.80,.85)*band*band+vec3(.36,.40,.45)*streak;
        studio+=vec3(.86,.89,.92)*glare*glare*glare;
        env=mix(env,studio,.61*(1.-submerged));
        #endif
        vec3 base = coat.rgb * mix(vec3(1.),vec3(.83,.96,1.08),submerged);
        float gloss=max(0.,coat.a);
        #if !defined(SOLID_COAT) || !defined(USE_INSTANCING)
        // Broad sky bounce and a narrow clear-coat strip trace the
        // actual shoulder normals. Both share the existing reflection.
        // Interpolated material IDs can differ by an ulp on mobile GPUs.
        // Glyph UVs can be positive too. Never treat them as body paint.
        bool painted=panel.y>0. && coat.a>=0.;
        #if defined(PAINT_DEPTH) && !defined(USE_INSTANCING)
        vec3 paintRelief=vec3(0.);
        #endif
        if(painted){
          float fresnel=rim*rim;
          float roll=1.-smoothstep(.0,.085,abs(R.y-.54+.17*R.x));
          env+=mix(vec3(.48,.62,.91),rail,.34)*(roll*.68+sky*(.16+.42*fresnel));
          #if defined(PAINT_DEPTH) && !defined(USE_INSTANCING)
          if(paintDepth>.5){
            // Separate upright flanks from the lit shoulder and let the
            // lower skirt fall into shade. No extra texture or thin bands.
            float shoulder=smoothstep(.10,.82,abs(N.y));
            float bodyHeight=smoothstep(.22,.80,panel.y);
            vec3 exposure=mix(vec3(.75,.80,.91),vec3(1.13,1.10,1.05),shoulder)*mix(.83,1.02,bodyHeight);
            paintRelief=base*(exposure-1.)+vec3(.010,.016,.026)*(roll+.55*sky*fresnel)*bodyHeight;
          }
          #endif
        }
        if(painted && stripe != 0. && panel.y > .26) {
          float x = abs(panel.x);
          float aa = max(.001, fwidth(panel.x)*.65);
          float bands = 1.-smoothstep(.087-aa,.087+aa,abs(x-.112));
          float edge = 1.-smoothstep(.008-aa,.008+aa,abs(x-.222));
          vec3 ink = stripe < 0. ? vec3(.007,.005,.015) : vec3(.78,.86,1.);
          float stripeCoverage=max(bands,edge);
          base = mix(base,ink * (.63+.37*abs(N.y)),stripeCoverage*.966);
          #if defined(PAINT_DEPTH) && !defined(USE_INSTANCING)
          paintRelief*=1.-stripeCoverage;
          #endif
        }
        #ifndef USE_INSTANCING
        // Project in vehicle metres onto the two flanks, upper body
        // and bumper faces. Paint only. Glass, seals and lamps stay clear.
        if(inked>.5 && painted){
          float z=printPanel.x;
          vec2 uv;
          if(printPanel.z>.63 && abs(z)>1.86){
            uv=vec2((z>0.?.75:.25)+sign(z)*panel.x/4.64,
                    .875+.125*clamp((1.05-panel.y)/.97,.012,.988));
          }else if(printPanel.y>.59 && panel.y>.33){
            uv=vec2(.5+z/4.9,.6875-.375*panel.x/2.36);
          }else{
            uv=vec2(.5-sign(panel.x)*z/4.9,(panel.x<0.?0.:.25)
                    +.25*clamp((1.28-panel.y)/1.2,.008,.992));
          }
          vec4 ink=texture2D(printMap,uv);
          base=mix(base,ink.rgb*(.64+.34*abs(N.y)),ink.a);
          #ifdef PAINT_DEPTH
          paintRelief*=1.-ink.a;
          #endif
        }
        if(coat.a<-.5 && coat.a>-1.5){
          float ink=smoothstep(.15,.79,texture2D(plateFont,panel).a);
          base=mix(vec3(1.,.865,.68),vec3(.004,.002,.014),ink);
          env=vec3(0.);
        }
        #endif
        if(coat.a< -1.5){
          float fresnel=rim*rim;
          float y=-panel.y;
          // Seat silhouettes through the tint, with a silk-screened
          // border at the sun strip. The moving highlight is reflected
          // sky, so both panes respond to a camera orbit or a bank.
          float seat=abs(abs(panel.x)-.365);
          float shoulders=.126*(1.-smoothstep(.915,.962,y));
          vec2 head=max(vec2(0.),vec2(seat-.081-shoulders,y-1.026));
          float chair=1.-smoothstep(.034,.083,length(head));
          float shade=smoothstep(.70,1.18,y)*(1.-smoothstep(1.16,1.4,y));
          vec3 inside=mix(vec3(.073,.037,.13),vec3(.024,.116,.19),submerged);
          base=coat.rgb+inside*shade*(.51-.43*chair);
          float sweep=R.x+.38*R.y-.27*R.z;
          float daylight=smoothstep(.74,1.37,y+.08*R.x);
          float gleam=1.-smoothstep(.003,.051,abs(sweep-.41));
          float fringe=1.-smoothstep(.002,.016,abs(sweep-.482));
          vec3 dusk=mix(vec3(.033,.063,.17),vec3(.094,.16,.29),sky);
          env=env*.45+dusk*(.34+.42*R.y)+daylight*vec3(.11,.29,.45)
            +mix(rail,vec3(.8,.96,1.),.72)*(.32*gleam+.14*fringe);
          gloss=.38+.49*fresnel;
          #ifndef USE_INSTANCING
          // Rain follows the local car surface. A film and a few soft
          // rivulets catch the light without masking the cabin in dry air.
          if(paneRain>.01 && submerged<.5 && abyss<.5){
            float lane=panel.x*15.+.42*printPanel.x;
            float seed=fract(floor(lane)*.618034);
            float run=fract(y*3.1+printPanel.x*.32+seed*3.+clock*(.32+.27*seed));
            vec2 drop=vec2(fract(lane)-.5,run-.5);
            float bead=(1.-smoothstep(.0,.017,dot(drop,drop)))*smoothstep(.19,.62,seed);
            float film=paneRain*(1.-smoothstep(4.,14.,length(eye)));
            env+=film*(.09*dusk+(.20+.32*gleam)*bead*vec3(.62,.85,1.));
            gloss+=.085*film;
          }
          #endif
        }
        #endif
        #if defined(PAINT_DEPTH) && !defined(USE_INSTANCING)
        // The extra shaping belongs to bare paint only, not stripe or ink.
        if(paintDepth>.5 && painted)base+=paintRelief;
        #endif
        if(passRoad>.5){
          float l=pow(.5+.5*cos(.392699*(distanceM-eye.z-cameraPosition.z+5.*R.z)),6.);
          env=mix(env,vec3(.026,.075,.27)+vec3(.10,.22,.46)*sky+.33*rail,.68);
          env+=vec3(.91,.34,.08)*l*smoothstep(.04,.79,abs(R.x));
          base*=vec3(.76,.80,.97)+vec3(.19,.084,.013)*l;
        }
        if(abyss>.01){
          float shimmer=filteredSun(eye+cameraPosition);
          vec3 wash=vec3(.16,.76,.98)*shimmer*(.23+.72*max(0.,N.y));
          base=mix(base,base*vec3(.64,.89,1.04)+wash*(.19+.57*max(0.,coat.a)),abyss);
          env+=abyss*(.55*wash+vec3(.02,.13,.15)*sky);
        }
        gl_FragColor = vec4(base + gloss * env * (.31+rim*rim),1.);
        ${lacquerUniforms&&!directOnly?'gl_FragColor.rgb = pcCarLacquer(gl_FragColor.rgb,base,env,N,-V,eye,panel,printPanel,painted,gloss);':''}
        ${lacquerUniforms?'if(painted&&abyss<.1&&localLightNear(cameraPosition+eye)) gl_FragColor.rgb+=localDirectLight(base,cameraPosition+eye,N*(dot(N,-V)<0.?-1.:1.),-V,mix(.55,.28,clamp(gloss,0.,1.)),.12);':''}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `
  })
}

function normal(a,b,c) {
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
  const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
  const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
  const inv=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1)
  return [nx*inv,ny*inv,nz*inv]
}

const samePoint=(a,b)=>a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2]

// Build directly in the packed vertex formats. A sweep can need at
// most six indices per vertex. Only the used prefix is copied into a
// finished mesh, so recycling the scratch space cannot alter a live car.
const half=THREE.DataUtils.toHalfFloat
let sparePanels
function panelBuffer(capacity,old){
  const next={
    capacity,positions:new Float32Array(3*capacity),normals:new Int16Array(3*capacity),
    finishes:new Uint16Array(4*capacity),
    indices:capacity<65536?new Uint16Array(6*capacity):new Uint32Array(6*capacity)
  }
  if(old){
    next.positions.set(old.positions)
    next.normals.set(old.normals)
    next.finishes.set(old.finishes)
    next.indices.set(old.indices)
  }
  return next
}

class Panels {
  count=0
  used=0
  constructor(){
    this.data=sparePanels??panelBuffer(2048)
    sparePanels=null
  }

  strip(mat,vertices){
    let size=this.data.capacity
    if(this.count+vertices>size){
      while(this.count+vertices>size)size*=2
      this.data=panelBuffer(size,this.data)
    }
    // A finish is constant across the whole strip, including both rails.
    this.r=half(mat[0])
    this.g=half(mat[1])
    this.b=half(mat[2])
    this.tag=half(mat[3])
  }

  vertex(x,y,z,nx,ny,nz){
    const {positions,normals,finishes}=this.data
    const i=this.count++,j=3*i,k=4*i
    positions[j]=x
    positions[j+1]=y
    positions[j+2]=z
    normals[j]=Math.round(nx*32767)
    normals[j+1]=Math.round(ny*32767)
    normals[j+2]=Math.round(nz*32767)
    finishes[k]=this.r
    finishes[k+1]=this.g
    finishes[k+2]=this.b
    finishes[k+3]=this.tag
  }

  triangle(a,b,c){
    const indices=this.data.indices
    indices[this.used++]=a
    indices[this.used++]=b
    indices[this.used++]=c
  }

  // Mask out factory aero in the index buffer when fitting a new wing.
  // This also keeps the unmodified stock geometry shared between cars.
  beginWing(){(this.wingCuts??=[]).push(this.used)}
  endWing(){this.wingCuts.push(this.used)}

  quad(mat, a, b, c, d, n1 = normal(a, b, d), n2 = n1) {
    // At a collapsed corner, the first normal may be zero despite a
    // non-zero second triangle. Recover from the surviving actual face.
    if(!n1.some(Boolean)){
      const fallback=normal(a,b,c)
      n1=fallback.some(Boolean)?fallback:normal(a,c,d)
    }
    if(!n2.some(Boolean))n2=n1
    const i=this.count
    this.strip(mat,4)
    this.vertex(a[0],a[1],a[2],n1[0],n1[1],n1[2])
    this.vertex(b[0],b[1],b[2],n1[0],n1[1],n1[2])
    this.vertex(c[0],c[1],c[2],n2[0],n2[1],n2[2])
    this.vertex(d[0],d[1],d[2],n2[0],n2[1],n2[2])
    this.triangle(i,i+1,i+2)
    this.triangle(i,i+2,i+3)
  }

  // Curve through the existing seals. Only broad glass strips need
  // extra rails. The mirrored centre tangent remains horizontal, and
  // the outer lips and pillars keep their exact attachment positions.
  glazing(rows,j){
    const first=rows[0][j]
    const pane=first[0]===0
    const steps=pane?4:2
    const stride=steps+1
    this.strip(glass,rows.length*stride)
    let index=this.count
    for(let i=0;i<rows.length;i++){
      const left=rows[i][j],right=rows[i][j+1]
      const dx=right[0]-left[0],dy=right[1]-left[1]
      const bow=pane?0:Math.sign(left[0])*Math.min(.005,Math.abs(dy)*.016)
      for(let k=0;k<=steps;k++){
        const t=k/steps,q=pane?t*t:t
        const x=left[0]+t*dx+4*bow*t*(1-t),y=left[1]+q*dy
        const a=rows[Math.max(0,i-1)],b=rows[Math.min(rows.length-1,i+1)]
        const alongX=lerp(b[j][0]-a[j][0],b[j+1][0]-a[j+1][0],t)
        const alongY=lerp(b[j][1]-a[j][1],b[j+1][1]-a[j+1][1],q)
        const alongZ=b[j][2]-a[j][2]
        const acrossX=dx+4*bow*(1-2*t),acrossY=pane?dy*2*t:Math.min(dy,-.02)
        const nx=acrossY*alongZ,ny=-acrossX*alongZ,nz=acrossX*alongY-acrossY*alongX
        const len=(Math.sign(pane?ny:nx*left[0])||1)/Math.max(1e-8,Math.hypot(nx,ny,nz))
        this.vertex(x,y,left[2],nx*len,ny*len,nz*len)
        if(i&&k){
          this.triangle(index-stride-1,index-stride,index)
          this.triangle(index-stride-1,index,index-1)
        }
        index++
      }
    }
  }

  // Two indexed rails per strip. Blend only shallow clearcoat joins,
  // leaving the glass seals, pressed edges and wheel wells sharp.
  sweep(rows, materials) {
    const across=[0,0,0]
    const normals=materials.map((mat,j)=>mat&&rows.map((row,i)=>{
      const before=rows[Math.max(i-1,0)],after=rows[Math.min(i+1,rows.length-1)]
      const a=before[j],b=after[j]
      for(let k=0;k<3;k++)across[k]=row[j+1][k]-row[j][k]+a[k]
      const n=normal(a,across,b)
      if(n.some(Boolean))return n
      // A sweep's first rail can be the centre of a circular fan.
      // Its longitudinal tangent is zero, while the other rail is valid.
      const outer=before[j+1]
      for(let k=0;k<3;k++)across[k]=row[j+1][k]-row[j][k]+outer[k]
      return normal(outer,across,after[j+1])
    }))
    for(let j=0;j<materials.length;j++){
      const mat=materials[j]
      if(!mat)continue
      if(mat===glass&&!this.distant&&(rows[0][j][0]===0||rows.some(r=>Math.abs(r[j][1]-r[j+1][1])>.17))){
        this.glazing(rows,j)
        continue
      }
      this.strip(mat,2*rows.length)
      for(let i=0;i<rows.length;i++){
        const start=this.count
        let n=normals[j][i]
        // Repeated stations may collapse both local tangent estimates.
        // Borrow only the same strip's neighbouring valid orientation.
        if(!n.some(Boolean)){
          const previous=normals[j][i-1],next=normals[j][i+1]
          if(previous?.some(Boolean))n=previous
          else if(next?.some(Boolean))n=next
        }
        for(let side=0;side<2;side++){
          const other=j+2*side-1
          const t=normals[other]?.[i]
          const v=rows[i][j+side]
          if(mat[3]<0&&materials[other]?.[3]<0&&n[0]*t[0]+n[1]*t[1]+n[2]*t[2]>.69){
            const x=n[0]+t[0],y=n[1]+t[1],z=n[2]+t[2],d=Math.sqrt(x*x+y*y+z*z)
            this.vertex(v[0],v[1],v[2],x/d,y/d,z/d)
          }else this.vertex(v[0],v[1],v[2],n[0],n[1],n[2])
        }
        // A sweep ending at a hub or lamp centre only needs one
        // triangle per step. Avoid uploading the collapsed half.
        if(i){
          const before=rows[i-1],row=rows[i]
          if(!samePoint(before[j+1],row[j+1]))this.triangle(start-2,start-1,start+1)
          if(!samePoint(before[j],row[j]))this.triangle(start-2,start+1,start)
        }
      }
    }
  }

  box(mat, x, y, z, w, h, l) {
    const ring = h => [[x-w/2,h,z-l/2],[x+w/2,h,z-l/2],[x+w/2,h,z+l/2],[x-w/2,h,z+l/2]]
    const a = ring(y-h/2), b = ring(y+h/2)
    this.quad(mat, ...a)
    this.quad(mat, ...b)
    for (let i=0; i<4; i++) {
      const j = (i+1)%4
      this.quad(mat, a[i], a[j], b[j], b[i])
    }
  }

  recycle(){
    // Retain at most one 608 KiB work area. Never keep oversized designs.
    if(this.data.capacity<=16384)sparePanels=this.data
    this.data=null
  }

  geometry() {
    const g = new THREE.BufferGeometry()
    const {positions,normals,finishes,indices}=this.data
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions.subarray(0,this.count*3),3))
    g.setAttribute('normal',new THREE.Int16BufferAttribute(normals.subarray(0,this.count*3),3,true))
    g.setAttribute('finish',new THREE.Float16BufferAttribute(finishes.subarray(0,this.count*4),4))
    const Index=indices.BYTES_PER_ELEMENT===2?THREE.Uint16BufferAttribute:THREE.Uint32BufferAttribute
    g.setIndex(new Index(indices.subarray(0,this.used),1))
    this.recycle()
    if(this.wingCuts)g.userData.wingCuts=this.wingCuts
    g.computeBoundingSphere()
    return g
  }
}

// The experimental city fleet shares the garage's finish and shadow shaders.
export const vehicleParts={Panels,bodyMaterial,paint,alloy,trim,contact,black,carbon,steel,glass,silver,tire,red,lamp}

// Half-width and shoulder height at each longitudinal station.
const shoulder = [
  [-2.18,.86,.54],[-2.08,.93,.59],[-1.88,.97,.698],[-1.64,.985,.754],
  [-1.4,.986,.766],[-1.16,.969,.746],[-.89,.944,.716],[-.42,.921,.723],
  [.15,.932,.744],[.62,.983,.786],[1.08,1.016,.826],[1.4,1.029,.846],
  [1.71,1.023,.848],[1.98,1.009,.832],[2.12,.978,.815]
]

function station(z,profile=shoulder) {
  const j = profile.findIndex(p => p[0] >= z)
  if (j <= 0) return profile[j === 0 ? 0 : profile.length-1].slice(1)
  const [a, u, v] = profile[j-1], [b, w, h] = profile[j]
  const t = (z-a)/(b-a)
  return [lerp(u,w,t), lerp(v,h,t)]
}

function shell(p, s,style='strakes') {
  const stations = shoulder.map(([z]) => z).concat([-.72,-.18,.38,.84])
  const arches = [[-1.38,.365],[1.38,.377]]
  for (const [center,r] of arches) {
    for (let i=0;i<=22;i++) stations.push(center-r*Math.cos(i*Math.PI/22))
    stations.push(center-r-.008, center+r+.008)
  }
  const rows = stations.sort((a,b) => a-b).map(z => {
    const [w,h] = station(z)
    const [center,r] = arches[z<0 ? 0 : 1]
    const dz = z-center
    const cut = Math.abs(dz) <= r+.00001
    const y = cut ? .34 + Math.sqrt(Math.max(0,r*r-dz*dz)) : .142
    const x = cut ? w+.014 : w-.052
    const belt = Math.max(y+.022, h-.167)
    const q = (x,y) => [s*x,y,z]
    return [
      q(x-.255,.139), q(x-.255,y), q(x,y), q(x+.006,y+.016),
      q(w-.002,lerp(y+.016,belt,.78)), q(w,belt),
      q(w-.006,lerp(belt,h,.55)), q(w-.024,lerp(belt,h,.80)),
      q(w-.067,h-.006), q(w-.126,h+.008), q(.765,h-.021),
      q(0,h-.021)
    ]
  })
  p.sweep(rows, [black,black,paint(.31,.1),paint(.34,.14),paint(.47,.35),
    paint(.72,.27),paint(.92,.44),paint(1.09,.62),paint(1,.6),paint(.88),paint(.82)])

  // Deep triangular side intake, rocker lip and horizontal strakes.
  const panel = (mat, corners) => p.quad(mat,...corners.map(([z,y,offset]) => [s*(station(z)[0]+offset),y,z]))
  panel(paint(.31), [[-.995,.157,-.025],[.984,.157,-.032],[.978,.231,.01],[-.999,.201,.01]])
  panel(paint(.85), [[-.996,.201,.01],[.978,.231,.01],[.878,.251,.005],[-.998,.218,-.002]])
  panel(black, [[-.991,.107,-.013],[.984,.107,-.012],[.984,.145,.012],[-.996,.145,.012]])
  panel(paint(.7), [[-.996,.145,.012],[.984,.145,.012],[.978,.168,-.004],[-.996,.168,-.006]])
  if(style==='wagon'){
    for(const z of [-.78,.13,.86]){
      const [w,h]=station(z)
      panel(carbon,[[z,.24,.005],[z+.008,.24,.005],[z+.062,h-.055,.008],[z+.054,h-.055,.008]])
      if(z>0)p.box(steel,s*(w+.006),h-.092,z-.114,.022,.023,.163)
    }
    panel(steel,[[-.99,.23,.016],[.96,.26,.024],[.93,.285,.017],[-.98,.24,.013]])
  }else if(style==='blade'){
    panel(black,[[.02,.29,.012],[.96,.262,.015],[.92,.687,.021],[.63,.628,.014]])
    panel(paint(1.02),[[-.79,.258,.012],[.17,.303,.032],[.76,.66,.05],[.61,.62,.025]])
    panel(carbon,[[.15,.297,.033],[.26,.295,.042],[.781,.664,.053],[.76,.66,.05]])
  }else{
    panel(black, [[-.33,.243,.004],[.96,.264,.006],[.868,.619,.017],[.038,.534,.004]])
    panel(paint(.55), [[.87,.619,.019],[.96,.264,.009],[.992,.248,.007],[.947,.653,.012]])
    for (let i=0;i<5;i++) {
      const a=-.30+i*.071, b=.958-i*.021, y=.253+i*.062
      panel(paint(.59), [[a,y,.016],[b,y+.045,.032],[b,y+.07,.033],[a,y+.012,.018]])
      panel(paint(.96,.62), [[a,y+.012,.018],[b,y+.07,.033],[b,y+.082,.012],[a,y+.015,.006]])
    }
  }
  panel(carbon, [[-.824,.219,-.018],[-.814,.219,-.018],[-.879,.567,.011],[-.889,.567,.011]])
  panel(carbon, [[-.889,.567,.011],[-.879,.567,.011],[-.893,.684,-.005],[-.903,.684,-.005]])
  if(style!=='wagon'){
    panel(carbon, [[.388,.636,.003],[.544,.648,.003],[.546,.68,.001],[.392,.669,.001]])
    panel(silver, [[.403,.656,.006],[.53,.665,.006],[.536,.675,.005],[.413,.666,.005]])
  }
  panel(trim(0xff7623,1), [[-2.105,.381,.012],[-1.995,.408,.006],[-1.995,.444,.008],[-2.105,.419,.012]])
}

function cabin(p, s) {
  const profile = [
    // z, window top x/y, roof crown, sill x/y
    [-1.104,.749,.733,.735,.762,.729],[-.863,.72,.865,.88,.764,.72],
    [-.265,.633,1.143,1.166,.767,.729],[-.164,.618,1.17,1.197,.769,.731],
    [.031,.615,1.182,1.21,.77,.737],[.35,.618,1.175,1.202,.775,.749],
    [.499,.629,1.145,1.172,.777,.756],[.836,.681,1.046,1.052,.782,.782],
    [1.383,.746,.897,.866,.794,.812],[1.633,.775,.847,.835,.797,.818]
  ]
  const sections = profile.map(([z,x,y,h,b,t]) => [
    [0,h,z],[s*(x-.06),h-.004,z],[s*(x-.028),y+.008,z],[s*x,y,z],
    [s*(x+.004),y-.016,z],[s*b,t,z],[s*(b+.012),t-.014,z],[s*b,t-.051,z]
  ])
  p.sweep(sections.slice(0,4),[glass,black,paint(1),paint(.59),glass,carbon,paint(.67)])
  p.sweep(sections.slice(3,7),[paint(1),paint(1.08),paint(.92),black,glass,carbon,paint(.7)])
  p.sweep(sections.slice(6),[carbon,paint(.92),paint(1),paint(.86),paint(.73),paint(.68),paint(.54)])
  const side = (m,a,b,c,d) => p.quad(m,...[a,b,c,d].map(([x,y,z])=>[s*x,y,z]))
  side(carbon,[.624,1.167,.25],[.626,1.161,.305],[.782,.746,.413],[.781,.741,.359])
  side(paint(.9),[.627,1.157,.405],[.632,1.14,.508],[.78,.754,.614],[.782,.749,.49])
  side(paint(.84),[.617,1.146,.486],[.638,1.138,.505],[.795,.82,1.6],[.594,.823,1.542])
  // A-pillar mirror, including the reflective inset seen from the chase view.
  side(carbon,[.766,.737,-.652],[.942,.785,-.634],[.946,.83,-.587],[.756,.789,-.586])
  const mirror = [
    [-.693,.913,1.035,.822,.855],[-.643,.897,1.096,.796,.875],
    [-.548,.897,1.112,.787,.874],[-.505,.917,1.096,.796,.855]
  ].map(([z,a,b,u,v]) => [[s*a,v,z],[s*b,v,z],[s*b,u,z],[s*a,u,z],[s*a,v,z]])
  p.sweep(mirror,[paint(1),paint(.68),carbon,paint(.5)])
  p.quad(paint(.69),...mirror[0].slice(0,4))
  p.quad(carbon,...mirror[3].slice(0,4))
  side(trim(0x6a8e9d,.86),[.929,.845,-.503],[1.078,.845,-.503],[1.079,.8,-.503],[.923,.806,-.503])

  for(let i=0; i<9; i++) {
    const z=.509+i*.115, y=1.177-i*.0369, x=.576+i*.007
    side(trim(0x110e2a,.32),[.008,y,z],[x,y-.017,z],[x+.009,y-.024,z+.125],[.008,y-.01,z+.125])
    side(black,[.008,y-.01,z+.125],[x+.009,y-.024,z+.125],[x+.009,y-.044,z+.127],[.008,y-.031,z+.127])
    side(steel,[.008,y-.012,z+.126],[x+.009,y-.025,z+.126],[x+.009,y-.028,z+.128],[.008,y-.015,z+.128])
  }
}

// Rounded fascia corners and a recessed black panel behind the lamps.
function fascia(p,s,front) {
  const z = front ? -2.18 : 2.12
  const [w,h] = station(z)
  const dir = front ? -1 : 1
  const height = front ? .54/.815 : 1
  const end = front ? -2.251 : 2.219
  const rows = [
    [w-.027,z-dir*.018], [w-.014,z], [w-.045,end-dir*.029],
    [w-.104,end], [0,end]
  ].map(([x,t],i) => {
    const at = (out,y) => [s*(x+(i===4 ? 0 : out)), y*height, t+dir*out]
    return [
      at(-.041,.16),at(-.032,.257),at(.012,.281),at(.025,.403),
      at(.024,.452),at(.007,.493),at(.002,.501),at(.001,.543),
      at(-.012,.548),at(-.012,.74),at(.001,.749),
      at(.002,.773),at(-.013,.807),[s*(i===4 ? 0 : x-.06),h,t-dir*.033],
      [s*(i===4 ? 0 : x-.073),h-.022,z-dir*.047]
    ]
  })
  p.sweep(rows,[carbon,paint(.31),paint(.48),paint(.71),paint(.84),paint(.51,.08),black,
    steel,black,carbon,paint(.58),paint(.91),paint(1.02),paint(.87)])
  // Return over the rounded corner where fascia and fender meet.
  p.quad(paint(.93),[s*(w-.246),h-.022,z-dir*.129],
    [s*(w-.04),h-.022,z-dir*.129],[s*(w-.04),h-.022,z+dir*.06],[s*(w-.246),h-.022,z+dir*.06])
  if(front) {
    p.box(carbon,s*.432,.116,-2.217,.87,.045,.138)
    p.box(paint(.49),s*.432,.143,-2.227,.856,.015,.092)
    p.box(black,s*.316,.216,-2.278,.609,.085,.015)
    for(let i=0;i<3;i++) p.box(carbon,s*.316,.193+i*.023,-2.288,.613,.008,.004)
    p.box(lamp,s*.559,.423,-2.246,.274,.06,.011)
    p.box(trim(0xff9d41),s*.741,.423,-2.245,.069,.061,.009)
    for (let i=0;i<5;i++) p.box(steel,s*(.432+.061*i),.424,-2.253,.006,.064,.004)
    p.box(steel,s*.352,.423,-2.243,.016,.096,.008)
    // Flush headlight covers on the bonnet, following the profile.
    const cover=[-2.051,-2.039,-1.88,-1.827,-1.814].map(z=>{
      const y=station(z)[1]-.016
      return [.398,.409,.737,.748].map(x=>[s*x,y,z])
    })
    p.sweep(cover.slice(0,2),[carbon,carbon,carbon])
    p.sweep(cover.slice(1,4),[carbon,paint(.85),carbon])
    p.sweep(cover.slice(3),[carbon,carbon,carbon])
    for(let i=0;i<4;i++) {
      const z=-1.426+i*.047,y=station(z)[1]-.017
      p.quad(carbon,[s*.117,y,z],[s*.367,y,z],[s*.366,y-.001,z+.025],[s*.117,y-.001,z+.025])
    }
    return
  }
  // Diffuser, strakes, twin pipes and small reversing lamps.
  p.box(carbon,s*.431,.173,2.13,.862,.143,.152)
  for(const x of [.084,.241,.414,.846]) {
    p.box(black,s*x,.16,2.126,.024,.139,.243)
    p.box(steel,s*x,.182,2.249,.013,.087,.003)
  }
  p.box(black,s*.66,.226,2.208,.345,.148,.059)
  for(const x of [.587,.737]) {
    const rings = []
    for(let i=0; i<=24; i++) {
      const t=tau*i/24
      const pt = (r,z) => [s*(x+r*Math.cos(t)),.213+r*Math.sin(t),z]
      rings.push([pt(.062,2.219),pt(.065,2.27),pt(.06,2.28),pt(.051,2.28),pt(.047,2.242),pt(0,2.239)])
    }
    p.sweep(rings,[steel,silver,trim(0x718496,.56),trim(0x282f3e,.18),black])
  }
  const face = (m,a,b,y,h,z,lean=0) => p.quad(m,[s*a,y,z],[s*b,y,z],[s*(b+lean),y+h,z],[s*(a+lean),y+h,z])
  face(trim(0x730d16),.753,.871,.346,.033,2.249)
  face(trim(0xff3e22),.761,.865,.36,.011,2.25)
  face(trim(0x5c0610),.276,.862,.568,.153,2.21,.018)
  for(let i=0;i<5;i++) {
    const x=.281+i*.117
    face(red,x,x+.105,.581,.13,2.213,.019)
    face(filament,x+.01,x+.101,.62,.074,2.214,.015)
    face(trim(0xffdfae,2),x+.019,x+.1,.661,.022,2.216)
    face(trim(0xb91413),x+.002,x+.107,.608,.007,2.215,.001)
  }
  p.quad(red,[s*.866,.58,2.211],[s*.934,.58,2.17],[s*.947,.71,2.165],[s*.881,.71,2.211])
  face(trim(0xffe6c4),.214,.247,.608,.066,2.212,.008)
  for(let i=0;i<6;i++) face(carbon,0,.209,.563+i*.031,.011,2.21)
  face(red,0,.278,.724,.008,2.211)
}

function deck(p) {
  for(const s of signs) {
    for(let i=0;i<6;i++) {
      const z=1.67+i*.047
      const y=station(z)[1]-.017
      p.quad(carbon,[s*.12,y,z],[s*.608,y,z],[s*.608,y,z+.03],[s*.12,y,z+.03])
    }
    p.beginWing()
    p.box(carbon,s*.681,.865,1.975,.037,.103,.188)
    p.box(paint(.79),s*.705,.873,1.965,.025,.086,.173)
    const wing = [[0,.922],[.641,.919],[.866,.919],[.956,.951]].map(([x,y])=>[
      [s*x,y-.018,1.854],[s*x,y,1.878],[s*x,y+.017,2.059],
      [s*x,y+.011,2.079],[s*x,y-.012,2.08],[s*x,y-.036,1.95],[s*x,y-.018,1.854]
    ])
    p.sweep(wing,[paint(.97),paint(.93,.56),paint(1.17,.54),paint(.66,.23),carbon,carbon])
    p.quad(paint(.84),wing[3][0],wing[3][1],wing[3][3],wing[3][4])
    p.endWing()
  }
  badge(p,.61,2.224)
  plate(p,.384,2.245)
}

// Enamel emblem and a backlit, geometry-only plate.
function badge(p,y,z) {
  for(let i=-1;i<=1;i++) {
    const x=i*.042
    p.quad(silver,[x-.029,y,z],[x-.003,y,z],[x+.029,y+.062,z],[x+.003,y+.062,z])
  }
}

function plate(p,y0,z0) {
  p.box(black,0,y0,z0,.502,.187,.021)
  p.box(steel,0,y0,z0+.012,.438,.137,.011)
  p.box(lamp,0,y0,z0+.019,.421,.123,.007)
  for(let i=0;i<8;i++){
    const u=(i-4)*.049,v=u+.049,z=z0+.024
    const a=p.count*4
    p.quad([i,0,1,4],[u,y0-.054,z],[v,y0-.054,z],[v,y0+.054,z],[u,y0+.054,z])
    const uv=p.data.finishes
    uv[a+5]=uv[a+9]=half(1)
    uv[a+10]=uv[a+14]=0
  }
}

// Both coupes share the same wheelbase and collision envelope as the wedge.
// Stations encode Z, body half-width, and height of the shoulder crease.
const tunerProfile = [
  [-2.117,.932,.689],[-1.95,.961,.728],[-1.67,.982,.797],[-1.36,.98,.828],
  [-1.12,.956,.845],[-.86,.92,.839],[.22,.921,.858],[.78,.939,.887],
  [1.046,.975,.909],[1.365,1.008,.929],[1.72,.995,.942],[2.114,.949,.936]
]
const muscleProfile = [
  [-2.117,.948,.774],[-1.84,.981,.788],[-1.381,1.013,.825],[-1.109,.986,.82],
  [-.726,.948,.826],[.018,.932,.846],[.531,.957,.873],[.971,1.002,.95],
  [1.206,1.035,.989],[1.42,1.048,.991],[1.75,1.023,.958],[2.114,.987,.928]
]

// A removable metal flare follows the stock wheel cut. The rolled mouth and
// flush fasteners face out; its inner return never protrudes into a tyre.
function kaidoFlares(p,s){
  for(const hub of [-1.38,1.38]){
    const pt=(a,r,lip)=>{
      const z=hub+r*Math.cos(a)
      // Flatten the projection at the two feet where the skirt picks it up.
      return [s*(station(z,tunerProfile)[0]+lip*(.76+.24*Math.sin(a))),.342+r*Math.sin(a),z]
    }
    const arch=Array.from({length:12},(_,i)=>{
      const a=i*Math.PI/11
      return [pt(a,.38,.008),pt(a,.381,.057),pt(a,.399,.063),pt(a,.438,.019),pt(a,.448,.007)]
    })
    // Taper into the bumper/rocker below the axle; a bare semicircle would
    // leave the flare looking like a half-ring glued onto the body.
    const foot=row=>row.map((v,i)=>{
      const z=v[2]+Math.sign(v[2]-hub)*.014
      return [s*(station(z,tunerProfile)[0]+[-.051,-.032,-.029,-.035,-.047][i]),.153+i*.007,z]
    })
    arch.unshift(foot(arch[0]))
    arch.push(foot(arch.at(-1)))
    // Reverse the mirrored sweep so the paired clearcoats catch light equally.
    p.sweep(s<0?arch:arch.reverse(),[carbon,paint(.87,.41),paint(1.02,.52),carbon])
    for(let i=1;i<12;i+=2){
      const a=Math.PI*i/12
      const [x,y,z]=pt(a,.419,.049),n=[s,0,0]
      p.quad(steel,[x,y-.012,z],[x,y,z+.014],[x,y+.012,z],[x,y,z-.014],n)
    }
  }
}

function coupeBody(p,s,gt) {
  const shape=gt ? tunerProfile:muscleProfile
  // Between the GT's wheel cuts the waist is already piecewise linear.
  // Keep the five extra stations needed by the muscle car's different pressings.
  const stations=shape.map(row=>row[0])
  if(!gt)stations.push(-.63,-.31,.1,.44,.69)
  for(const z of [-1.38,1.38]) {
    for(let i=0;i<=18;i++) stations.push(z-.38*Math.cos(i*Math.PI/18))
    stations.push(z-.39,z+.39)
  }
  const belt=stations.sort((a,b)=>a-b).map(z=>{
    const [w,h]=station(z,shape)
    const dz=Math.abs(Math.abs(z)-1.38)
    const cut=dz<=.38001
    const base=cut ? .342+Math.sqrt(Math.max(0,.38*.38-dz*dz)):.14
    const edge=cut ? w+.019:w-.052
    const pt=(x,y)=>[x*s,y,z]
    const fold=Math.max(base+.094,h-(gt ? .116 : .082))
    const flare=cut ? w+.02:w-.024
    return [
      pt(edge-.258,.149),pt(edge-.258,base),pt(edge,base),
      pt(edge+.001,base+.023),pt(flare,lerp(base,fold,.256)),
      pt(w-.032,lerp(base,fold,.5)),pt(w-.017,fold-.076),pt(w,fold-.032),
      pt(w+.004,fold-.007),pt(w,fold),pt(w-.024,h-.024),
      pt(w-.092,h),pt(.788,h-.018),pt(.738,h-.033),pt(0,h-.033)
    ]
  })
  const finish=[black,black,gt ? carbon : paint(.64),paint(.84),paint(.38,.28),
    paint(.52,.36),paint(.77,.44),paint(.91),paint(1.13,.66),paint(.85),
    paint(1.07,.6),paint(.95),paint(.79),paint(.96)]
  if(gt){
    // The two broad hood/deck strips are independent of the wheel cuts:
    // widths are constant and their height follows only tunerProfile.
    // Avoid tracing every arch station across two flat panels.
    p.sweep(belt,finish.slice(0,12))
    const deck=belt.filter(row=>shape.some(([z])=>z===row[0][2])).map(row=>row.slice(12))
    p.sweep(deck,finish.slice(12))
  }else p.sweep(belt,finish)
  const side=(mat,...pts)=>p.quad(mat,...pts.map(([z,y,off=0])=>[s*(station(z,shape)[0]+off),y,z]))
  // Lower carbon skirt with a polished edge, joined to the wheel arches.
  side(carbon,[-1.006,.115,.04],[1.005,.115,.04],[1.006,.205,.034],[-1.006,.185,.021])
  side(paint(.95),[-1.006,.182,.027],[1.003,.202,.04],[.995,.262,-.013],[-1.006,.222,-.012])
  side(steel,[-.993,.117,.042],[1,.117,.043],[1,.133,.043],[-.993,.128,.043])
  const cut=gt?.548:.624
  const y=station(cut,shape)[1]
  side(carbon,[cut,.232,-.009],[cut+.013,.232,-.009],[cut+.078,y-.063],[cut+.066,y-.063])
  side(carbon,[-.892,.228,-.017],[-.88,.228,-.017],[-.724,.788,.003],[-.735,.788,.003])
  side(carbon,[cut-.179,y-.094,.006],[cut+.004,y-.093,.006],[cut+.004,y-.052,.006],[cut-.18,y-.053,.006])
  side(silver,[cut-.15,y-.074,.009],[cut-.018,y-.074,.009],[cut-.018,y-.062,.01],[cut-.15,y-.062,.01])
  if(gt) {
    kaidoFlares(p,s)
    // A single rearward-facing extractor behind the front tyre: a recessed
    // black throat, a painted leading edge, and two folded, satin blades.
    // The outlet is forward of the door shut line, not on the door handle.
    const n=[s,0,0],section=(x,y,z)=>[s*(station(z,shape)[0]+x),y,z]
    const mouth=[section(.023,.367,-.986),section(.037,.456,-.916),
      section(.034,.65,-.855),section(.013,.655,-.993)]
    p.quad(black,...mouth,n)
    for(const [a,b] of [[.382,.492],[.494,.598]]){
      const z=-.98+(a-.38)*.36
      p.quad(paint(.93),section(.025,a,z-.012),section(.05,a+.007,z+.029),
        section(.05,b+.006,z+.067),section(.024,b,z+.019),n)
      p.quad(steel,section(.05,a+.007,z+.029),section(.024,a+.005,z+.043),
        section(.024,b,z+.08),section(.05,b+.006,z+.067),n)
    }
  }else{
    // Sculpted air inlet ahead of the rear wheels.
    side(carbon,[.768,.259],[.966,.318,.012],[.97,.693,.012],[.675,.654,.013])
    side(paint(.96),[.724,.255],[.76,.265,.013],[.683,.648,.018],[.56,.618,.013])
    for(let i=0;i<3;i++){
      const y=.38+i*.094
      side(steel,[.75,y,.013],[.948,y+.015,.014],[.955,y+.039,.014],[.75,y+.012,.014])
    }
    // Raised power bulge down the length of the hood.
    const scoop=[-2.117,-1.84,-1.381,-1.109,-.726].map((z,i)=>{
      const h=station(z,shape)[1]-.03
      const r=[.008,.024,.062,.074,.057][i]
      return [[0,h+r,z],[s*.31,h+r,z],[s*.376,h+.004,z]]
    })
    p.sweep(scoop,[paint(1.06),paint(.63)])
    p.quad(carbon,[0,.751,-2.116],[s*.313,.751,-2.116],[s*.31,.797,-2.116],[0,.797,-2.116])
  }
}

function coupeRoof(p,s,gt) {
  const shape=gt?tunerProfile:muscleProfile
  // Different greenhouse profiles, pillar widths and glass rake.
  const stations=gt ? [
    [-1.088,.76,.831],[-.758,.699,1.07],[-.349,.635,1.323],[-.217,.632,1.358],
    [.15,.627,1.383],[.578,.646,1.359],[.741,.65,1.302],[1.46,.771,.934]
  ] : [
    [-.891,.78,.821],[-.427,.683,1.102],[-.116,.637,1.254],[.055,.634,1.293],
    [.282,.629,1.301],[.478,.645,1.283],[.77,.674,1.201],[1.774,.773,.945]
  ]
  const sections=stations.map(([z,x,y])=>{
    const sill=station(z,shape)[1]-.016
    const outer=gt?.805:.832
    const pt=(width,h)=>[s*width,h,z]
    return [pt(0,y),pt(x-.075,y-.013),pt(x-.064,y-.018),pt(x-.017,y-.028),
      pt(x,y-.05),pt(x+.009,y-.066),pt(outer-.009,sill+.019),
      pt(outer,sill+.004),pt(outer+.015,sill-.067)]
  })
  p.sweep(sections.slice(0,4),[glass,black,paint(.78),paint(.91),carbon,glass,carbon,paint(.67)])
  p.sweep(sections.slice(3,6),[paint(1),paint(.97),paint(.93),paint(.8),black,glass,carbon,paint(.67)])
  p.sweep(sections.slice(5,7),[glass,black,paint(.83),paint(.91),black,glass,carbon,paint(.67)])
  p.sweep(sections.slice(6),[glass,black,paint(.91),paint(.83),paint(.84),paint(.85),paint(.91),paint(.67)])
  const q=(mat,...pts)=>p.quad(mat,...pts.map(([x,y,z])=>[x*s,y,z]))
  const y=gt?1.325:1.248, x=gt?.804:.832
  q(black,[.646,y,.195],[.648,y,.263],[x,.842,.35],[x,.842,.252])
  q(paint(.89),[.642,y,.226],[.644,y,.24],[x,.842,.318],[x,.842,.296])
  // Small far-side quarter window and thick rear pillar.
  q(glass,[.682,gt?1.204:1.157,.647],[.689,gt?1.204:1.154,.727],
    [x-.02,gt?.937:.985,gt?1.122:1.087],[x,.878,.557])
  const [z0,w0,h0]=stations[6], [z1,w1,h1]=stations[7]
  for(let i=1;i<=7;i++){
    const t=i/8,z=lerp(z0,z1,t), width=lerp(w0,w1,t)-.074, y=lerp(h0,h1,t)+.006
    if(gt)q(trim(0x39263e),[0,y,z],[width,y-.013,z],[width,y-.016,z+.006],[0,y-.003,z+.006])
    else{
      // Deep rear window louvers, painted endplates and inset dark blades.
      q(carbon,[0,y+.021,z-.047],[width,y+.011,z-.047],[width,y+.004,z+.043],[0,y+.013,z+.043])
      q(steel,[0,y+.013,z+.043],[width,y+.004,z+.043],[width,y-.011,z+.044],[0,y-.002,z+.044])
    }
  }
  q(carbon,[0,h1,z1],[w1-.07,h1-.009,z1],[.731,h1-.071,z1],[0,h1-.068,z1])
  q(red,[0,h1-.001,z1+.004],[.241,h1-.005,z1+.004],[.24,h1+.018,z1+.008],[0,h1+.019,z1+.008])
  // Aerodynamic mirror stalk, casing and inset glass.
  p.box(carbon,s*.864,.881,-.593,.219,.039,.081)
  const mirror=[[-.718,.917,1.041,.889,.933],[-.646,.902,1.102,.865,.959],
    [-.572,.907,1.114,.868,.966],[-.529,.924,1.107,.877,.949]].map(([z,u,v,a,b])=>
    [[s*u,b,z],[s*v,b,z],[s*v,a,z],[s*u,a,z],[s*u,b,z]])
  p.sweep(mirror,[paint(1.05),paint(.78),black,paint(.54)])
  p.quad(paint(.75),...mirror[0].slice(0,4))
  p.quad(black,...mirror[3].slice(0,4))
  q(trim(0x777e9b,.71),[.935,.939,-.526],[1.094,.939,-.526],[1.094,.884,-.526],[.935,.884,-.526])
}


// Lathed concentric lamp lenses and polished exhaust pipes face along Z.
// A cut reflector sits behind the coloured lens. Its alternating light and
// dark faces live in the existing vertex colours: even a fleet of nearby
// cars shares one bake, with no new shader, triangles, texture or draw.
function reflectorPalette(mat){
  const rgb=[]
  for(let i=0;i<16;i++){
    const t=i/15, light=.30+.70*t, glint=t*t*t
    rgb.push(half(mat[0]*light),half(mat[1]*light+.12*glint),half(mat[2]*light+.035*glint))
  }
  return rgb
}
let rubyCuts,filamentCuts

function lens(p,x,y,profile,materials,steps=24) {
  const ring=[]
  for(let i=0;i<=steps;i++){
    const a=tau*i/steps, u=Math.cos(a), v=Math.sin(a)
    ring.push(profile.map(([r,z])=>[x+r*u,y+r*v,z]))
  }
  const first=p.count
  p.sweep(ring,materials)
  if(profile[0][1]<=0)return // headlamps keep their own prescribed optics
  for(let j=0;j<materials.length;j++){
    const mat=materials[j]
    if(mat!==red&&mat!==filament)continue // housings, bright pin rings and exhaust tips stay stock
    const palette=mat===red?(rubyCuts??=reflectorPalette(red)):(filamentCuts??=reflectorPalette(filament))
    const rgb=p.data.finishes,teeth=steps>=24?6:4,outer=profile[0][0]
    // lens() uses two vertices per angular step in each coloured strip.
    // Offsetting the inner and outer cuts traces a shallow moulded prism,
    // not pie slices extending all the way to a polar singularity.
    for(let i=0,k=4*(first+j*2*ring.length);i<=steps;i++){
      for(let edge=0;edge<2;edge++,k+=4){
        const radius=profile[j+edge][0]/outer
        const phase=(1+(i%steps)*teeth/steps+(1-radius)*.88)%1
        const facet=radius===0?.52:1-Math.abs(2*phase-1)
        const c=3*Math.round(15*facet)
        rgb[k]=palette[c];rgb[k+1]=palette[c+1];rgb[k+2]=palette[c+2]
        // Keep finish.w unchanged: the brake circuit adds exactly the same light.
      }
    }
  }
}

function coupeEnd(p,s,gt,front) {
  const dir=front?-1:1, z=dir*(front?2.117:2.114)
  const [w,h]=station(z,gt?tunerProfile:muscleProfile)
  const end=dir*2.236
  const corner=[[w-.024,z-dir*.073],[w,z],[w-.032,end-dir*.058],
    [w-.092,end-dir*.012],[w-.172,end],[0,end]]
  const cap=corner.map(([x,t],i)=>{
    const pt=(d,y)=>[s*(i===5?0:x+d*.52),y,t+dir*d]
    return [
      pt(-.117,.114),pt(-.053,.145),pt(-.031,.252),pt(.004,.295),
      pt(.012,h*.451),pt(.013,h*.56),pt(-.012,h*.596),pt(-.041,h*.63),
      pt(-.042,h*.867),pt(-.014,h*.898),pt(-.002,h*.933),pt(-.017,h-.027),
      [s*(i===5?0:x-.09),h-.022,t-dir*.065],
      [s*(i===5?0:x-.095),h-.034,z-dir*.051]
    ]
  })
  p.sweep(cap,[carbon,black,paint(.51),paint(.67),paint(.78),paint(.74),carbon,
    front||!gt?black:paint(.49,.19),carbon,paint(.85),paint(.99),paint(1.05),paint(.93)])
  p.quad(paint(.88),[s*(w-.224),h-.011,z-dir*.112],[s*(w-.035),h-.017,z-dir*.112],
    [s*(w-.056),h-.022,z+dir*.049],[s*(w-.224),h-.011,z+dir*.049])
  const face=(m,a,b,bottom,top,z,lean=0)=>p.quad(m,[s*a,bottom,z],[s*b,bottom,z],
    [s*(b+lean),top,z],[s*(a+lean),top,z])
  if(front) {
    // Splitter and slotted radiator surround.
    p.box(carbon,s*.446,.115,-2.208,.895,.041,.19)
    p.box(black,s*.36,.263,-2.254,.708,.178,.017)
    for(let i=0;i<5;i++)face(steel,0,.7,.21+i*.027,.217+i*.027,-2.264)
    if(gt) {
      // Square two-bay projectors replace the former flat cream panel. The
      // smoked cassette wraps around the nose; silver reflector blades and
      // an amber corner lens sit behind a stepped graphite gasket.
      const contour=[[.461,.472],[.479,.456],[.827,.464],[.866,.486],
        [.878,.553],[.865,.586],[.509,.592],[.484,.574]]
      const pt=(x,y,depth)=>[s*x,y,-2.221+.18*Math.max(0,x-.68)+depth]
      const surround=[...contour,contour[0]].map(([x,y])=>{
        const ix=.670+.926*(x-.670),iy=.524+.82*(y-.524)
        return [pt(x,y,.017),pt(x,y,-.007),pt(ix,iy,-.01),pt(ix,iy,.001)]
      })
      p.sweep(s>0?surround:surround.reverse(),[carbon,steel,black])
      const front=(m,...pts)=>p.quad(m,...pts.map(([x,y,d])=>pt(x,y,d)),[0,0,-1])
      front(carbon,[.475,.472,.007],[.855,.476,.007],[.86,.576,.007],[.495,.584,.007])
      // A silver return around the faceted low beam leaves actual dark space
      // between the inner high beam, the projector and the side indicator.
      lens(p,s*.574,.527,[[.048,-2.219],[.047,-2.228],[.036,-2.231],[.029,-2.231],[0,-2.235]],
        [steel,silver,trim(0x7396b7,.42),lamp],12)
      for(let j=0;j<3;j++){
        const x=.642+j*.055
        front(trim(0xb9cfe0,.39),[x,.483,-.002],[x+.038,.484,-.002],[x+.046,.563,-.003],[x+.019,.561,-.003])
        front(lamp,[x+.008,.505,-.003],[x+.032,.505,-.003],[x+.035,.536,-.004],[x+.017,.534,-.004])
      }
      front(trim(0xc45c21,.13),[.814,.48,-.004],[.847,.487,-.004],[.853,.56,-.004],[.824,.564,-.004])
      for(let i=0;i<3;i++)front(trim(0xffaf54),[.821,.488+i*.022,-.005],[.845,.492+i*.021,-.005],
        [.846,.499+i*.021,-.005],[.822,.495+i*.022,-.005])
    }else{
      for(const x of [.523,.748])
        lens(p,s*x,.581,[[.104,-2.188],[.099,-2.222],[.082,-2.226],[.059,-2.229],[0,-2.232]],
          [black,silver,lamp,trim(0xd0eeff)],18)
    }
    return
  }
  // Diffuser, centre reverse lamp and lower corner reflectors.
  p.box(carbon,s*.412,.178,2.142,.825,.145,.153)
  for(const x of [.083,.24,.397,.846]){
    p.box(black,s*x,.176,2.105,.024,.139,.264)
    p.box(steel,s*x,.181,2.239,.016,.072,.005)
  }
  face(trim(0xff3333,2),0,.09,.158,.206,2.236)
  face(carbon,.619,.824,.364,.416,2.251,.009)
  face(red,.636,.81,.372,.398,2.254,.012)
  if(gt) {
    // One scalloped casting locates both lamps. Lens locations and depth
    // remain untouched, including the surrounding stock optical sockets.
    const cheek=[[.308,.654],[.366,.578],[.54,.574],[.576,.584],
      [.666,.554],[.785,.565],[.841,.622],[.853,.736],[.812,.815],
      [.748,.851],[.644,.85],[.557,.81],[.392,.827],[.329,.784]]
    const surround=[...cheek,cheek[0]].map(([x,y])=>{
      const ix=.582+.944*(x-.582),iy=.703+.88*(y-.703)
      return [[s*x,y,2.184],[s*x,y,2.203],[s*ix,iy,2.209],[s*ix,iy,2.198]]
    })
    p.sweep(s<0?surround:surround.reverse(),[black,paint(.75,.44),carbon])
    // Turbine-like round lamps with a bright outer filament and a dark core.
    for(const [x,r] of [[.444,.111],[.701,.132]]){
      const shape=[[1.03,2.19],[1,2.222],[.937,2.23],[.883,2.237],[.782,2.24],
        [.701,2.24],[.614,2.238],[.546,2.236],[.455,2.235],[.263,2.237],[0,2.24]]
      lens(p,s*x,.707,shape.map(([scale,z])=>[scale*r,z]),
        [carbon,steel,trim(0xb6001e),red,trim(0xffddbe,2),filament,red,
          trim(0x760724,.11),trim(0x290d21,.23),x<.5?lamp:trim(0x570920,.32)],32)
    }
    for(let i=0;i<4;i++)face(steel,0,.243,.642+i*.032,.651+i*.032,2.198)
    face(carbon,.344,.53,.369,.436,2.253)
    face(lamp,.354,.52,.382,.425,2.258)
    if(s<0){
      // A single folded recovery strap hangs from a recessed clevis. Its
      // opening is real negative space, never a solid red sticker.
      face(black,.453,.548,.272,.319,2.251)
      const web=trim(0xdb633a,.04),stitch=trim(0xffbb79)
      const loop=[[.474,.303,2.253],[.476,.217,2.273],[.493,.19,2.287],
        [.51,.195,2.287],[.527,.226,2.278],[.525,.303,2.255]]
      p.sweep(loop.map(([x,y,z])=>[[s*(x-.009),y,z],[s*(x+.009),y,z]]),[web])
      face(stitch,.467,.481,.275,.282,2.266)
    }
    // Anodized blue lip on the wide bore outlets.
    p.box(black,s*.716,.233,2.184,.259,.196,.063)
    lens(p,s*.716,.222,[[.084,2.163],[.095,2.241],[.098,2.282],[.093,2.29],[.079,2.29],[.074,2.242],[0,2.227]],
      [steel,trim(0x31589e,.71),trim(0x60b1ed,.61),silver,trim(0x433458,.29),black])
  }else{
    // Three deep, raked light blades per side, each with a separate reflector.
    for(let i=0;i<3;i++){
      const x=.307+.166*i
      face(steel,x-.012,x+.125,.564,.823,2.231,.075)
      face(trim(0x710717),x-.003,x+.118,.572,.815,2.235,.075)
      face(red,x+.008,x+.106,.584,.806,2.24,.075)
      face(filament,x+.01,x+.054,.593,.798,2.243,.069)
      face(trim(0xffd5a5,2),x+.016,x+.039,.606,.786,2.246,.065)
      face(trim(0xff9a70,2),x+.066,x+.094,.592,.798,2.244,.065)
      face(black,x+.127,x+.146,.579,.815,2.243,.074)
    }
    face(silver,.326,.56,.365,.381,2.251)
    face(carbon,.319,.545,.394,.41,2.251)
    p.box(black,s*.646,.224,2.181,.374,.163,.056)
    for(const x of [.562,.731]){
      lens(p,s*x,.221,[[.076,2.163],[.078,2.246],[.075,2.28],[.061,2.28],[.056,2.245],[0,2.236]],
        [steel,silver,trim(0x93a2af,.56),trim(0x302744,.16),black])
    }
  }
}

function coupeSpoiler(p,s,gt) {
  if(gt){
    // Separate slanted stanchions with painted feet and a curved carbon wing.
    p.box(paint(.84),s*.61,.934,1.917,.118,.074,.318)
    const upright=[[.61,.95,1.827,2.016],[.641,1.148,1.927,2.044],[.659,1.222,1.878,2.09]]
      .map(([x,y,a,b])=>[[s*(x-.027),y,a],[s*(x+.027),y,a],[s*(x+.027),y,b],[s*(x-.027),y,b],[s*(x-.027),y,a]])
    p.sweep(upright,[black,steel,carbon,carbon])
    p.box(trim(0xffaf46),s*.646,1.111,2.044,.02,.081,.013)
    const wing=[[0,1.202],[.618,1.224],[.973,1.262]].map(([x,y])=>[
      [s*x,y,1.819],[s*x,y+.023,1.86],[s*x,y+.044,2.111],
      [s*x,y+.012,2.124],[s*x,y-.018,1.883],[s*x,y,1.819]
    ])
    p.sweep(wing,[steel,carbon,paint(.97),black,carbon])
    const fin=[.964,.994].map(x=>[[s*x,1.186,1.834],[s*x,1.207,2.144],
      [s*x,1.393,2.126],[s*x,1.338,1.814],[s*x,1.186,1.834]])
    p.sweep(fin,[black,paint(1.01),paint(1.09),paint(.71)])
    for(const row of fin)p.quad(carbon,...row.slice(0,4))
    p.quad(paint(1.05),[s*.996,1.201,1.834],[s*.996,1.227,2.141],[s*.996,1.258,2.14],[s*.996,1.227,1.828])
  }else{
    // Broad ducktail blended into the trunk with a black trailing lip.
    const wing=[[0,1.018],[.632,1.024],[.846,1.042],[.939,.956]].map(([x,y])=>[
      [s*x,.874,1.916],[s*x,y,2.175],[s*x,y+.019,2.241],[s*x,y-.014,2.262],
      [s*x,.868,2.205],[s*x,.874,1.916]
    ])
    p.sweep(wing,[paint(.97),carbon,steel,paint(.74),carbon])
    p.quad(carbon,wing[3][0],wing[3][1],wing[3][3],wing[3][4])
  }
}

// Orbit carries its cabin right to the tailgate. Vesper's low canopy ends
// in a central spine between two separate power tunnels.
// Tapered mirror cap with a separate recessed reflective face.
function aeroMirror(p,s,y,z){
  const rows=[[.91,.54,0],[.964,.97,-.017],[1.063,1,.003],[1.115,.77,.013],[1.134,.25,.016]]
    .map(([x,r,d])=>[[s*x,y-.031*r,z+d+.069*r],[s*x,y-.047*r,z+d-.015*r],
      [s*x,y+.003*r,z+d-.084*r],[s*x,y+.042*r,z+d-.042*r],[s*x,y+.04*r,z+d+.066*r],
      [s*x,y-.031*r,z+d+.069*r]])
  p.sweep(rows,[carbon,paint(.64),paint(1.05),paint(1.12),black])
  p.quad(silver,[s*.955,y-.021,z+.071],[s*1.094,y-.016,z+.079],
    [s*1.092,y+.025,z+.079],[s*.958,y+.026,z+.071])
}

function concept(wagon){
  const p=new Panels()
  const tone=trim(wagon?0x5effec:0xc782ff,.08)
  const sections=wagon?[
    [-1.17,.77,.71],[-.68,.721,1.176],[-.43,.694,1.356],[-.23,.692,1.392],
    [.33,.705,1.41],[.45,.71,1.41],[1.32,.724,1.39],[1.46,.724,1.38],
    [1.73,.71,1.35],[1.84,.723,1.31],[2.09,.812,.88],[2.12,.816,.791]
  ]:[
    [-1.35,.48,.721],[-.86,.544,.94],[-.52,.55,1.053],[-.36,.537,1.089],
    [.04,.511,1.125],[.36,.482,1.104],[.63,.449,1.032],[.76,.41,.991],
    [1.12,.314,.913],[1.49,.192,.873],[1.9,.135,.841],[2.11,.115,.826]
  ]
  p.box(black,0,.159,0,1.55,.075,4.27)
  for(const s of signs){
    shell(p,s,wagon?'wagon':'blade')
    fascia(p,s,true)
    const wrap=sections.map(([z,w,h])=>{
      const y=station(z)[1]-.023
      return [[0,h,z],[s*w*.86,h-.008,z],[s*w,h-.05,z],[s*.793,y,z],[s*.8,y-.05,z]]
    })
    for(let i=1;i<wrap.length;i++){
      const cap=wagon?(i>=3&&i<=9):(i>=4&&i<=5)
      const post=wagon?[3,5,7,9,11].includes(i):i>=7
      p.sweep([wrap[i-1],wrap[i]],[cap?paint(1.05):i>7&&!wagon?carbon:glass,
        cap?paint(.96):glass,post?paint(.84):glass,carbon])
    }
    p.box(carbon,s*.892,.819,-.585,.29,.038,.052)
    aeroMirror(p,s,.86,-.59)
    p.box(tone,s*.963,.16,0,.036,.024,1.94)
    if(wagon){
      p.box(steel,s*.532,1.41,.647,.034,.037,1.92)
      p.box(carbon,s*.947,.576,.01,.038,.026,1.93)
      p.beginWing()
      p.box(black,s*.673,1.337,1.869,.083,.045,.346)
      p.endWing()
      const rail=[[.666,1.285,1.882],[.765,.947,2.088],[.802,.815,2.16]].map(([x,y,z])=>
        [[s*(x-.06),y,z],[s*(x-.028),y,z+.005],[s*(x+.024),y,z+.006],[s*(x+.058),y,z]])
      p.sweep(rail,[carbon,red,carbon])
      for(let j=0;j<3;j++)p.box(steel,s*.764,.374+j*.058,2.206,.251,.021,.054)
    }else{
      const spine=[[.563,.797,.53],[.636,1.004,1.13],[.744,1.089,1.81],[.766,.878,2.14]]
        .map(([x,y,z])=>[[s*(x-.192),.805,z],[s*(x-.057),y,z],[s*x,y+.02,z],
          [s*(x+.076),y-.014,z],[s*(x+.182),.769,z]])
      p.sweep(spine,[carbon,paint(.86),paint(1.13),paint(.93)])
      for(let j=0;j<6;j++)p.box(steel,s*.28,.943-j*.015,1.08+j*.143,.354,.026,.067)
      p.beginWing()
      p.box(black,s*.723,.968,1.976,.037,.365,.071)
      p.box(paint(1),s*.971,1.16,2.014,.042,.197,.49)
      p.box(tone,s*.971,1.234,2.018,.046,.023,.47)
      p.endWing()
      for(let j=0;j<4;j++)p.box(red,s*(.415+j*.116),.666,2.211,.056,.17,.028)
    }
    for(const offset of [0,.151]){
      const x=wagon?.575+offset:.467+offset
      lens(p,s*x,.214,[[.082,2.13],[.08,2.269],[.067,2.282],[.059,2.274],[0,2.263]],[steel,silver,carbon,black],15)
    }
    for(let j=0;j<3;j++)p.box(carbon,s*(.158+j*.102),.156,2.09,.031,.127,.416)
  }
  p.beginWing()
  p.box(wagon?paint(.94):carbon,0,wagon?1.369:1.152,wagon?1.852:2.018,wagon?1.575:1.969,.049,wagon?.35:.379)
  p.box(red,0,wagon?1.355:1.139,wagon?2.034:2.213,.785,.02,.025)
  p.endWing()
  p.box(paint(.79),0,.538,2.112,1.91,.54,.128)
  p.box(carbon,0,.672,2.179,1.841,.241,.044)
  p.box(carbon,0,.229,2.117,1.82,.169,.186)
  p.box(paint(.85),0,.328,2.18,1.897,.046,.087)
  if(wagon){
    p.box(red,0,.739,2.214,1.789,.049,.048)
    p.box(filament,0,.73,2.24,1.76,.013,.012)
    for(const s of signs)p.box(red,s*.707,.635,2.21,.38,.06,.024)
  }else{
    p.box(tone,0,.666,2.214,.65,.017,.024)
    p.box(carbon,0,.406,2.195,1.366,.122,.043)
  }
  plate(p,.429,2.241)
  badge(p,.65,2.25)
  return p.geometry()
}

// Two original silhouettes share the same wheel positions and paint
// pipeline. Their section rails define different beltlines, glass and tails.
function coachbuilt(isIone){
  const p=new Panels()
  const accent=trim(isIone?0x75fff7:0xffc475,.52)
  const sections=isIone?[
    [-2.24,.81,.41],[-2.15,.91,.495],[-1.95,.96,.58],[-1.65,1.005,.68],[-1.38,1.035,.74],
    [-1.12,1.01,.70],[-.83,.99,.65],[-.48,.962,.64],[0,.975,.68],[.58,1.02,.755],
    [1.12,1.06,.83],[1.38,1.061,.86],[1.65,1.042,.84],[1.94,1.007,.79],[2.21,.95,.75]
  ]:[
    [-2.24,.82,.59],[-2.14,.91,.68],[-1.92,.963,.75],[-1.65,.995,.77],[-1.38,.998,.78],
    [-1.12,.972,.773],[-.70,.924,.754],[-.27,.924,.752],[.21,.923,.755],[.70,.96,.78],
    [1.12,1.006,.82],[1.38,1.024,.836],[1.67,1.012,.817],[1.95,.982,.776],[2.21,.91,.695]
  ]
  const canopy=isIone?[
    [-1.13,.53,.688],[-.81,.61,.848],[-.56,.615,1.04],[-.30,.583,1.103],[.21,.542,1.096],
    [.76,.537,.981],[1.27,.521,.796],[1.97,.46,.776]
  ]:[
    [-.86,.607,.758],[-.49,.664,.97],[-.11,.687,1.209],[.20,.679,1.27],[.58,.65,1.252],
    [.88,.61,1.18],[1.24,.57,.99],[1.71,.56,.792]
  ]
  const roofTop=isIone?0x192a3a:0x1c122a
  const roof=trim(roofTop,.8)
  for(const s of signs){
    // A continuous rolled fender over both tyres with a recessed liner.
    const stations=sections.map(row=>row[0])
    for(const hub of [-1.38,1.38]){
      for(let j=0;j<=20;j++)stations.push(hub-.38*Math.cos(j*Math.PI/20))
      stations.push(hub-.393,hub+.393)
    }
    const rows=stations.sort((a,b)=>a-b).filter((z,i,a)=>!i||z-a[i-1]>.0001).map(z=>{
      const [w,y]=station(z,sections)
      const dz=Math.min(Math.abs(z+1.38),Math.abs(z-1.38))
      const cut=dz<=.38001
      const arch=cut?.34+Math.sqrt(Math.max(0,.38*.38-dz*dz)):.176
      const flare=Math.max(0,1-(dz/.64)**2)
      const shoulder=Math.max(y+.025*flare,arch+.074)
      const belt=Math.max(arch+.032,shoulder-.105)
      const edge=cut?w+.018:w-.037
      const pt=(x,h)=>[s*x,h,z]
      return [pt(0,y+.024),pt(w*.49,y+.032),pt(w*.82,shoulder-.009),
        pt(w-.032,shoulder-.019),pt(w,shoulder-.046),pt(w+.004,belt),
        pt(lerp(w-.038,edge,.57),lerp(belt,arch,.64)),pt(edge+.003,arch+.017),
        pt(edge,arch),pt(w-.26,arch),pt(w-.26,.14)]
    })
    p.sweep(rows,[paint(1.05),paint(1.02),paint(1.09,.62),paint(.93,.54),
      paint(.84),paint(.69),paint(.51),paint(.86),carbon,black])
    // Flush handle, door cut and the rising rear haunch.
    const sill=[-.79,-.56,-.27,.0,.21,.53,.74,.92].map(z=>{
      const [w,h]=station(z,sections)
      return [[s*(w+.008),h-.082,z],[s*(w+.01),h-.071,z],[s*(w+.003),h-.065,z]]
    })
    p.sweep(sill,[paint(.65),paint(1.16,.65)])
    const [width,height]=station(.49,sections)
    p.box(carbon,s*(width+.005),height-.094,.49,.024,.036,.184)
    p.box(accent,s*(width+.015),height-.09,.49,.018,.012,.142)
    // The daylight opening sits between two seals. Bow the side glass
    // outward and carry the rocker highlights into the rear quarter.
    const glassRows=canopy.map(([z,w,y])=>{
      const base=station(z,sections)[1]
      const bottom=Math.min(y-.018,base+.005)
      const window=Math.max(.001,y-bottom)
      return [[0,y,z],[s*w*.56,y-.005,z],[s*w*.875,y-.024,z],
        [s*w*.962,y-.048,z],[s*w*.978,y-.061,z],
        [s*(w+.081),bottom+window*.45,z],[s*(w+.147),bottom,z],[s*(w+.157),bottom-.014,z]]
    })
    for(let i=1;i<glassRows.length;i++){
      const solid=isIone?i===4:i>=3&&i<=5
      const cap=solid?roof:glass,side=i===6?paint(.77):glass
      p.sweep([glassRows[i-1],glassRows[i]],[cap,cap,solid?accent:glass,carbon,side,side,steel])
    }
    // Close the swept nose and tail. The lamps sit in front of this
    // fascia, so the far wheel and road cannot show through the trim.
    for(const rear of [false,true]){
      const row=rows[rear?rows.length-1:0]
      const end=rear?2.23:-2.255
      const outer=row[3]
      p.quad(paint(.93),row[0],row[1],row[2],[0,row[0][1]-.029,end])
      p.quad(paint(.79),[0,row[0][1]-.029,end],row[2],outer,[s*.88,outer[1]-.035,end])
      p.quad(paint(.54),[0,row[0][1]-.029,end],[s*.88,outer[1]-.035,end],[s*.84,.24,end],[0,.24,end])
    }
    for(const z of [-2.25,2.229]){
      const rear=z>0,h=rear?.70:isIone?.44:.64
      p.box(carbon,s*.46,h-.15,z,.91,.22,.043)
      if(rear){
        p.box(red,s*.68,isIone?.645:.698,z+.012,.46,isIone?.023:.05,.023)
        p.box(filament,s*.864,isIone?.65:.706,z+.024,.081,.073,.02)
        p.box(accent,s*.52,h-.082,z+.011,.78,.024,.027)
      }else{
        p.box(lamp,s*.68,h-.025,z-.012,.41,.035,.034)
        p.box(accent,s*.843,h-.065,z-.006,.13,.024,.028)
      }
    }
    p.box(carbon,s*.95,.166,0,.115,.065,1.84)
    p.box(accent,s*.963,.222,0,.025,.021,1.89)
    p.box(steel,s*.927,.683,-.54,.18,.04,.055)
    aeroMirror(p,s,.73,-.60)
    if(isIone){
      // Keep the factory split spine over the twin engine-cover ducts.
      p.sweep([[.34,.64,1.05],[.48,.92,1.22],[.56,1.10,1.63],[.61,.91,2.18]].map(([x,y,z])=>
        [[s*x,.78,z],[s*x,y,z],[s*(x+.067),y-.016,z],[s*(x+.067),.781,z]]),[carbon,accent,paint(.86)])
      ioneCooling(p,s,z=>station(z,sections)[0],z=>station(z,sections)[1],vehicleParts)
    }else{
      // Beaded, bronze side intake and a broad chrome tail.
      for(let i=0;i<4;i++)p.box(accent,s*.921,.465+i*.039,-.96,.049,.015,.326-i*.018)
      p.box(accent,s*.49,.395,2.234,.90,.033,.052)
      const lip=[0,.32,.61,.8,.905,.94].map(x=>{
        const z=2.193-.12*x**4,y=.783+.043*x*x
        return [[s*x,y-.09,z-.33],[s*x,y,z-.072],[s*x,y+.014,z],[s*x,y-.046,z+.017]]
      })
      p.sweep(lip,[paint(.97),paint(1.12),paint(.74)])
    }
    // Wrap the rear corners under the light housings.
    const tip=rows.at(-1)
    const corner=[[s*.887,tip[3][1]-.035,2.246],[s*.89,.49,2.247],
      [s*.885,.356,2.234],[s*.834,.205,2.221],[s*.75,.14,2.175]]
    p.sweep([[tip[3],tip[5],tip[6],tip[8],tip[9]],corner],
      [carbon,paint(.69),paint(.48),black])
    const valance=[0,.21,.36,.48,.69,.79,.87,.94].map(x=>{
      const corner=Math.max(0,(x-.72)/.22)**2
      const z=2.258-.154*corner
      const pt=(y,d)=>[s*x,y,z+d]
      return [pt(.49,-.045),pt(.43,.006),pt(.367,.011),pt(.341,.004),
        pt(.316,-.019),pt(.22,-.064),pt(.128,-.01),pt(.114,-.34)]
    })
    p.sweep(valance,[paint(.42),paint(.8),paint(.96),carbon,black,carbon,black])
    for(let i=0;i<5;i++){
      const x=.33+i*.104
      p.quad(steel,[s*x,.522,2.256],[s*(x+.021),.522,2.256],
        [s*(x+.063),.574,2.255],[s*(x+.043),.574,2.255])
    }
    if(isIone)ioneTail(p,s,vehicleParts)
    else{
      p.box(carbon,s*.59,.216,2.216,.256,.122,.134)
      p.box(accent,s*.59,.214,2.275,.221,.067,.039)
      p.box(black,s*.59,.211,2.297,.173,.038,.006)
    }
  }
  p.box(carbon,0,.155,0,1.53,.042,4.27)
  p.box(accent,0,isIone?.491:.653,-2.262,.12,.044,.035)
  plate(p,.464,2.271)
  return p.geometry()
}

function coupe(gt) {
  const p=new Panels()
  p.box(black,0,.163,0,1.557,.076,4.24)
  for(const s of signs) {
    coupeBody(p,s,gt)
    coupeRoof(p,s,gt)
    coupeEnd(p,s,gt,true)
    coupeEnd(p,s,gt,false)
    p.beginWing()
    coupeSpoiler(p,s,gt)
    p.endWing()
  }
  if(!gt)lens(p,0,.7,[[.105,2.19],[.108,2.226],[.093,2.229],[0,2.23]],[carbon,silver,black])
  badge(p,.666,gt ? 2.209 : 2.237)
  plate(p,.411,2.256)
  return p.geometry()
}


// Local axle along X. Rotate the spinning assembly separately from the
// suspended body so tyre contact stays fixed under roll and dive.
// Each edition uses its own greenhouse stations, shoulder section,
// rear light signature and functional aero or cargo surfaces.
// Sundial is a long-deck oval racer. The wing uprights sweep into the
// rear haunches. Race numbers are cut as solid vinyl geometry.
function ovalKit(p,s,h,accent){
  const plum=trim(0x261338,.24),cream=trim(0xffefd0,.12)
  const blade=(x,y,z)=>[x*s,y,z]
  p.beginWing()
  const upright=[[.845,1.34,.86],[.87,1.68,1.147],[.887,1.975,1.52],[.875,2.1,1.5],[.858,2.15,.85]]
  for(let i=1;i<4;i++){
    const [x,z,y]=upright[i],[X,Z,Y]=upright[i+1]
    p.quad(paint(.95),blade(x,y,z),blade(X,Y,Z),blade(.86,.85,Z),blade(.86,.85,z))
  }
  p.quad(paint(1.05),blade(.845,.86,1.34),blade(.87,1.147,1.68),blade(.86,.85,1.68),blade(.845,.85,1.34))
  p.box(plum,s*.899,1.274,2.024,.041,.439,.119)
  p.box(accent,s*.922,1.29,2.047,.015,.42,.045)
  p.box(plum,s*.454,1.507,1.946,.91,.056,.345)
  p.box(accent,s*.454,1.52,2.115,.91,.032,.02)
  p.box(cream,s*.454,1.54,1.823,.91,.012,.044)
  p.endWing()
  for(let j=0;j<4;j++)p.box(plum,s*(.29+j*.107),h+.019,-1.62,.043,.037,.51)
  for(let j=0;j<5;j++)p.box(plum,s*(.176+j*.112),.411,-2.238,.024,.185,.021)
  // Door pennant and twin sevens.
  const panel=(m,x,y,w,t,d,skew=0)=>{
    const at=(u,v)=>blade(1.004+d,v,-s*(u+.19*(v-.5)))
    p.quad(m,at(x,y),at(x+w,y),at(x+w+skew,y+t),at(x+skew,y+t))
  }
  panel(plum,-.47,.279,.95,.454,.014)
  panel(cream,-.47,.733,.95,.029,.017)
  panel(accent,-.47,.265,.95,.022,.018)
  for(const x of [-.266,.034]){
    panel(cream,x,.617,.232,.06,.02)
    panel(cream,x+.008,.334,.084,.287,.021,.14)
  }
  for(const z of [-.824,.69])for(let i=0;i<3;i++)for(let j=0;j<2;j++)
    panel((i+j)%2?plum:cream,z+.079*i,.354+.079*j,.08,.08,.031)
}

// Ordered as the Blender material slots. All finishes use the existing packed body shader.
const stampedFinish=[paint(.98),paint(1.13),paint(.78),trim(0x282837,.20),black,
  trim(0xa6b8bf,.50),trim(0x586776,.35),trim(0xffeed9,.32),trim(0xb0c3d0,.32),
  trim(0xee9b36,.16),red,filament,trim(0xff6330,.31),trim(0x292a32,.05),
  trim(0x3a4046,.13),lamp,trim(0x642138,.22)]

// Mirrored stampings for the second-generation cars. Their siblings keep the
// original reflector bowls. Position the face against the bumper roll, then lift
// the optic a few mm out of its bezel. Flat stampings need no hidden box faces.
const retooledFascias=new Set(['Kestrel','Carmine','Tsubaki','Parallax','Requiem','Vela','Nacre'])
const amberLens=trim(0xf4a03e,.18),smokeLens=trim(0x413744,.24),coldLens=trim(0xc9e3ed,.12)
function atelierFascia(p,name,s,dir,y){
  const rear=dir>0, emitter=rear?red:lamp
  // Heights are relative to the stock optical socket; both brake lights and
  // their glow therefore follow the original, physical lamp centre.
  const strip=(mat,x1,x2,lo1,lo2,h,lift=0)=>{
    const at=(x,v)=>[s*x,y+v,dir*(2.227-.024*x**6+lift)]
    const a=at(x1,lo1),b=at(x2,lo2),c=at(x2,lo2+h),d=at(x1,lo1+h)
    if(s===dir)p.quad(mat,a,b,c,d)
    else p.quad(mat,b,a,d,c)
  }
  if(name==='Kestrel'){
    // A snow-rally hatch: square fog bank below the two inset ice lamps;
    // upright tail cassettes with an amber cap on their outside edge.
    strip(carbon,.47,.89,-.105,-.077,.187)
    if(rear){
      for(const x of [.527,.686]){
        strip(red,x,x+.107,-.079,-.067,.135,.004)
        strip(filament,x,x+.107,-.031,-.019,.018,.006)
      }
      strip(amberLens,.816,.865,.026,.031,.048,.004)
    }else{
      strip(lamp,.498,.653,-.056,-.045,.094,.004)
      strip(coldLens,.683,.818,-.04,-.031,.096,.004)
      strip(amberLens,.833,.871,-.032,-.026,.082,.004)
      strip(steel,.038,.373,-.246,-.229,.132)
      strip(carbon,.058,.355,-.235,-.221,.107,.002)
      for(const x of [.073,.213])strip(lamp,x,x+.113,-.211,-.206,.062,.005)
    }
  }else if(name==='Carmine'){
    // A low V8 express: recessed horizontal egg-crate nose, two broad
    // outboard sealed beams, and a smoked tail mask with three slim blades.
    strip(smokeLens,rear?.095:.428,.867,-.080,-.045,.143)
    if(rear){
      for(let i=0;i<3;i++)strip(i===1?filament:red,.20+.073*i,.833,
        -.059+.032*i,-.039+.033*i,.021,.004)
    }else{
      for(const x of [.46,.65])strip(lamp,x,x+.155,-.047+(x-.46)*.08,
        -.036+(x-.46)*.08,.070,.004)
      strip(amberLens,.819,.852,-.022,-.019,.057,.004)
      strip(black,.009,.395,-.075,-.061,.132)
      for(const v of [-.045,-.012,.021])strip(steel,.017,.387,v,v+.014,.008,.003)
    }
  }else if(name==='Tsubaki'){
    // A club notchback: straight, divided 80s lenses, not Koi's twin round
    // buckets. The outer amber section is insulated from the brake circuit.
    strip(carbon,.325,.889,-.072,-.073,.143)
    strip(silver,.34,.872,-.06,-.061,.117,.002)
    strip(smokeLens,.349,.861,-.052,-.053,.103,.004)
    if(rear){
      for(const x of [.371,.575])strip(red,x,x+.181,-.039,-.040,.077,.006)
      strip(amberLens,.783,.849,-.038,-.039,.076,.006)
    }else{
      strip(lamp,.368,.572,-.036,-.036,.075,.006)
      strip(coldLens,.597,.799,-.036,-.036,.075,.006)
      strip(amberLens,.82,.850,-.035,-.035,.073,.006)
    }
  }else if(name==='Nacre'){
    // A wide, continuous train-window light above a shorter return.
    strip(smokeLens,0,.865,-.064,-.018,.102)
    strip(emitter,0,.804,-.017,.021,.022,.004)
    strip(emitter,.804,.851,.021,-.014,.022,.004)
    strip(rear?filament:coldLens,.356,.774,-.039,-.013,.018,.006)
  }else if(name==='Vela'){
    // A coastal roadster's swept boat-tail lanterns, rather than Solstice's
    // chrome circles. The bright upper lip curls into a deeper outside corner.
    strip(smokeLens,.355,.846,-.059,-.012,.084)
    strip(emitter,.376,.799,-.025,.046,.023,.004)
    strip(emitter,.799,.844,.046,-.024,.023,.004)
    strip(rear?filament:coldLens,.581,.836,-.032,-.032,.014,.006)
  }else if(name==='Parallax'){
    // Paired scissor blades leave a dark notch in the centre of each eye.
    strip(carbon,.392,.88,-.067,.017,.099)
    strip(emitter,.403,.651,.006,-.028,.028,.004)
    strip(emitter,.651,.861,-.028,.056,.028,.004)
    strip(rear?filament:coldLens,.690,.850,-.043,.021,.013,.005)
  }else{
    // Requiem's upright cathedral ribs make a crown when seen from behind.
    strip(carbon,.42,.865,-.118,-.098,.176)
    for(const [x,rise] of [[.47,.064],[.59,.099],[.71,.137],[.801,.157]])
      strip(emitter,x,x+.039,-.087,-.069,rise,.004)
    strip(rear?filament:coldLens,.454,.854,-.098,-.076,.021,.006)
  }
}

function atelier(index){
  const {name}=collection[index]
  if(name==='Emberjack'||name==='Bingo'||name==='Nightclaw'||name==='ZXC mobile'){
    return buildSpecial(name,{Panels,paint,carbon,black,steel,silver,glass,trim,lens,plate,red,filament,lamp,aeroMirror,badge})
  }
  if(index+7===ramanchikId)return buildTaxi({Panels,paint,trim,carbon,black,steel,silver,glass,red,lamp,lens,plate})
  const oval=name==='Sundial',caldera=name==='Caldera',cassette=name==='Cassette'
  const namedFace=retooledFascias.has(name),kestrel=name==='Kestrel',carmine=name==='Carmine',tsubaki=name==='Tsubaki',nacre=name==='Nacre'
  const id=oval?4:index%10
  const {belt:h,height:H,a,b,c,accent}=collection[index]
  const p=new Panels(),inlay=trim(accent,.31)
  const square=[1,5,6].includes(id),race=id===3||id===9
  // Waist inset, fore/aft flare, tail taper, deck rise and roof half-width.
  const [waist,fore,aft,taper,rake,width]=oval?[.002,.064,.076,.031,.011,.694]:[
    [.09,.04,.074,.132,-.068,.64],[.012,.068,.063,.018,.042,.75],
    [.056,.021,.054,.107,-.079,.588],[.128,.074,.081,.013,.047,.459],
    [.009,.014,.026,.057,-.045,.728],[.041,.072,.089,.012,0,.702],
    [.001,.073,.065,.001,.012,.768],[.025,.022,.052,.041,.086,.693],
    [.003,.046,.09,.003,.067,.623],[.101,.031,.103,.08,.096,.536]
  ][id]
  if(index>=10&&!oval)for(const s of signs){
    const fins=2+id%4
    for(let i=0;i<fins;i++){
      p.box(inlay,s*(.42+.061*i),.256,2.214,.032,.136,.084)
      p.box(carbon,s*.994,h*.64,-.42+.1*i,.047,.18,.043)
    }
    p.box(inlay,s*.965,.205,0,.046,.048,1.95)
    p.box(carbon,s*.46,.155,-2.16,.94,.068,.36)
    p.box(inlay,s*.91,.194,-2.22,.05,.077,.29)
  }
  const shoulderAt=z=>{
    const over=Math.max(0,Math.abs(z)-1.44)/.74
    const fender=Math.max(0,1-((Math.abs(z)-1.38)/.74)**2)
    const w=1-waist*Math.max(0,1-z*z)+fender*(z<0?fore:aft)-over**2*(z<0?square?.045:.13:taper)
    const y=h+rake*Math.max(0,z/2.18)**3+fender*(race?.09:.042)-(z<0?over**2*(square?.084:race||id===8?.29:.17):0)
    return [w,y]
  }
  const cuts=[-2.18,-2.14,-2.03,-1.89,-.95,-.74,-.45,0,.43,.69,.94,1.87,2,2.13,2.18]
  if(caldera)cuts.push(.724,.762,2.025,2.072)
  for(const hub of [-1.38,1.38]){
    for(let i=0;i<=18;i++)cuts.push(hub-.384*Math.cos(i*Math.PI/18))
    cuts.push(hub-.395,hub+.395)
  }
  cuts.sort((x,y)=>x-y)
  const start=a-[.71,.66,.82,1.05,1.03,.67,.64,.85,1.12,1.03][id]
  for(const s of signs){
    const skin=cuts.map(z=>{
      const [w,y]=shoulderAt(z)
      const dz=Math.abs(Math.abs(z)-1.38),cut=dz<.38401
      const arch=cut?.343+Math.sqrt(Math.max(0,.384**2-dz*dz)):.167
      const lip=cut?w+.018:w-.037,high=Math.max(arch+.057,y)
      const pt=(x,v)=>[s*x,v,z]
      // Drop the deck itself (not an overlay) between cab and gate. The stamped ribs
      // meet a continuous floor and the shoulders still close over the wheel wells.
      const recess=caldera&&z>.724&&z<2.072?Math.min(1,(z-.724)/.038,(2.072-z)/.047):0
      // Carmine's raised bonnet is a fold in the pressed skin, not an overlay.
      const rise=carmine&&z<start?.067*Math.sin(Math.PI*(z+2.18)/(start+2.18))**2:0
      return [pt(0,recess?lerp(y,.737,recess):y+rise),recess?pt(lerp(.58,.65,recess),lerp(y-.007,.737,recess)):pt(.58-2*rise,y-.007+.78*rise),pt(w-.129,high-.014),pt(w-.044,high-.038),
        pt(w,high-.064),pt(w+.004,Math.max(arch+.021,high-.123)),
        pt(lip,arch+.018),pt(lip-.003,arch),pt(.746,arch),pt(.746,.14)]
    })
    const skinMats=[paint(1.02),paint(.96),paint(1.12,.65),paint(.98),paint(.89),
      paint(.64),square?carbon:paint(.92),black,carbon]
    if(caldera){
      const start=cuts.indexOf(.724),end=cuts.indexOf(2.072)
      p.sweep(skin,skinMats.map((m,i)=>i<2?null:m))
      p.sweep(skin.slice(0,start+1),skinMats.slice(0,2))
      p.sweep(skin.slice(start,end+1),[stampedFinish[13],stampedFinish[14]])
      p.sweep(skin.slice(end),skinMats.slice(0,2))
    }else p.sweep(skin,skinMats)
    const roofEnd=tsubaki?b+.71*(c-b):c,roofBack=kestrel?b-.30:b
    const roof=id===0?[[start,h],[a-.13,H],[a,H-.012]]:
      [[start,shoulderAt(start)[1]-.015],[a-.14,H-.063-(kestrel?.054:0)],
        [a,H-(kestrel?.071:0)],[roofBack,H-(kestrel?.038:.009)],
        [roofBack+(kestrel?.47:.32)*(c-roofBack),H-(H-h)*(kestrel?.35:.16)],
        [roofEnd,shoulderAt(roofEnd)[1]-.009]]
    const cap=roof.map(([z,y],i)=>{
      const w=i===0||i===roof.length-1&&id!==0?.787:width
      const base=shoulderAt(z)[1]-.027
      return [[0,y,z],[s*w*.84,y-.016,z],[s*w,y-.045,z],[s*(w+.014),y-.07,z],
        [s*.822,base+.03,z],[s*.841,base,z]]
    })
    for(let j=1;j<cap.length;j++){
      const top=j===3||j===4?(!nacre&&[3,7,9].includes(id)?glass:paint(1.03)):glass
      const post=j===1||j===5
      p.sweep([cap[j-1],cap[j]],[top,top,carbon,post||nacre&&j===4?paint(.77):glass,steel])
    }
    if(kestrel){
      // A low snow-scoop occupies the space inside the old, taller roofline.
      // Its lip attaches to the shortened roof instead of hovering over glass.
      const intake=[[a+.04,H-.071,H-.013,.228],[a+.15,H-.068,H-.008,.224],
        [a+.54,H-.057,H-.038,.12]].map(([z,base,top,w])=>
        [[0,top,z],[s*w,top-.004,z],[s*(w+.027),base-.006,z]])
      p.sweep(intake,[paint(1.08),paint(.80)])
      const [x,y,z]=intake[0][2],face=intake[0]
      p.quad(carbon,[0,y,z],[x,y,z],face[1],face[0])
    }
    // The window surround follows the sill instead of floating above it.
    p.sweep(cap.map(row=>{
      const z=row[0][2],y=shoulderAt(z)[1]
      return [[s*.835,y+.014,z],[s*.852,y+.009,z],[s*.868,y-.021,z]]
    }),[id===2||id===4?silver:carbon,paint(.71)])
    if(id===0){
      p.box(black,s*.392,h+.025,.085,.57,.084,.88)
      p.box(carbon,s*.399,h+.129,.431,.41,.26,.161)
      p.box(inlay,s*.399,h+.244,.439,.31,.053,.17)
      // Aft of Vela's seats the fairings taper to individual boat-tail points;
      // Solstice keeps its broad parallel-sided twin cowls.
      const boat=name==='Vela'
      if(boat){
        // Move the ridge outboard of each headrest and lean it towards the
        // stern. The low inner step leaves a visible channel between the fins;
        // the sunlit outer facets hold their silhouette even in one colour.
        const fins=[[.49,.16,.51,.22],[.69,.37,.605,.40],[.95,.35,.636,.46],
          [1.32,.235,.651,.58],[1.72,.092,.668,.72],[1.89,.015,.681,.83]]
          .map(([z,t,x,f])=>[[s*(.17+.42*f),h,z],[s*(x-.113),h+.34*t,z],
            [s*x,h+t,z],[s*(x+.045),h+.87*t,z],[s*(x+.187-.14*f),h,z]])
        p.sweep(fins,[paint(.7),paint(.88),paint(1.14),paint(.93)])
      }else{
        const cowl=[[.49,.31],[.59,.37],[.79,.325],[1.45,.111],[1.87,.018]].map(([z,t])=>
          [[s*.13,h,z],[s*.31,h+t,z],[s*.49,h+t,z],[s*.69,h,z]])
        p.sweep(cowl,[paint(.81),paint(1.14),paint(.9)])
      }
    }
    if([1,4,7].includes(id)){
      p.box(carbon,s*.797,h+.148,.29,.068,.35,.068)
      p.box(steel,s*.98,h-.142,.706,.027,.032,.17)
      if(id===7&&!nacre)p.box(inlay,s*.56,H+.008,.51,.035,.036,1.73)
    }
    aeroMirror(p,s,h+.04,start+.34)
    const sill=[.94,1.014,.971,.989,1.002,1.056,1.083,1.012,1.027,1.04][id]
    p.box(carbon,s*(sill-.065),.144,0,.13,.082,1.96)
    if(id===1||id===5||id===6){
      if(!caldera)for(const z of [-1.38,1.38])p.box(carbon,s*1.013,.758,z,.153,.083,.68)
      p.box(id===6?steel:paint(.82),s*(sill-.03),.203,0,.103,id===5?.13:.052,1.89)
    }
    p.box(inlay,s*sill,.176,0,.012,.014,1.89)
    const side=(mat,...pts)=>p.quad(mat,...pts.map(([z,y,d])=>[s*(shoulderAt(z)[0]+d),y,z]))
    if((race||id===8)&&!cassette){
      side(black,[.06,.256,.022],[.966,.242,.039],[.916,h-.091,.022],[.622,h-.164,.017])
      side(inlay,[-.54,.211,.022],[.16,.247,.037],[.846,h-.113,.048],[.654,h-.15,.032])
      for(let j=0;j<3;j++)side(carbon,[-1.63+j*.133,.71,.036],[-1.56+j*.133,.71,.036],
        [-1.48+j*.133,.774,.025],[-1.56+j*.133,.774,.025])
    }else if(!cassette){ // Cassette's directional intake is a folded Blender panel.
      for(const z of [-.76,.49])side(black,[z,.204,.004],[z+.008,.204,.004],[z+.11,h-.069,.007],[z+.102,h-.069,.007])
      p.box(silver,s*(shoulderAt(.43)[0]+.012),h-.128,.43,.022,.021,.162)
      if(square)side(carbon,[-.96,.29,.033],[.96,.29,.033],[.96,.347,.033],[-.96,.347,.033])
    }
    // Rolled corners around the grille, rear bumper and central diffuser.
    for(const dir of signs){
      const rear=dir>0,z=dir*2.18,[w,y]=shoulderAt(z)
      const rows=[0,.35,.74,.91,.97,1].map(t=>{
        const pt=(height,offset)=>[s*w*t,height,z+dir*offset*(1-t**9)]
        return [pt(y-.014*t,0),pt(y-.052,.039),pt(y-.198,.041),
          pt(.301,.05),pt(.243,.019),pt(.141,.042),pt(.139,-.132)]
      })
      p.sweep(rows,[paint(1),carbon,paint(.76),paint(.97),black,carbon])
      const end=skin[rear?skin.length-1:0]
      const edge=rows.at(-1)
      p.sweep([[end[0],end[1],end[2],end[3],end[4]],
        [rows[0][0],rows[1][0],rows[2][0],rows[3][0],edge[0]]],
        [paint(1),paint(.99),paint(.95),paint(.88)])
      p.sweep([[end[4],end[5],end[6],end[7],end[8]],
        [edge[0],edge[2],edge[3],edge[5],edge[6]]],[paint(.76),paint(.62),carbon,black])
      if(!namedFace)for(let j=0;j<3;j++){
        const span=rear?.44:.336
        p.box(black,s*span*.5,.319+j*.034,dir*2.235,span,.019,.016)
      }
      p.box(inlay,s*.47,.258,dir*2.218,.812,.014,.017)
      const led=rear?red:lamp, plane=dir*2.236
      const strip=(x,u,X,v,t,mat=led)=>{
        const vertex=(a,b)=>[s*a,y+b-.119,plane]
        p.quad(mat,vertex(x,u),vertex(X,v),vertex(X,v+t),vertex(x,u+t))
      }
      if(namedFace){
        atelierFascia(p,name,s,dir,y-.119)
      }else if(oval){
        // Recessed paired ovals with a thin, continuous running strip.
        for(const offset of [.485,.729])lens(p,s*offset,y-.117,[[.114,dir*2.206],[.103,dir*2.249],[.083,dir*2.264],[.067,dir*2.257],[0,dir*2.25]],[carbon,silver,led,rear?filament:lamp],18)
        strip(0,-.013,.355,-.013,.026,rear?red:inlay)
      }else switch(id){
        case 0:
          lens(p,s*.659,y-.12,[[.132,dir*2.206],[.115,dir*2.251],[.088,dir*2.26],[0,dir*2.257]],[silver,led,black],24)
          strip(.26,0,.51,0,.015);break
        case 1:
          for(let j=0;j<3;j++)strip(.58+.1*j,-.08,.65+.1*j,-.08,rear?.17-j*.035:.093)
          if(!rear)lens(p,s*.323,.461,[[.123,-2.208],[.101,-2.307],[0,-2.323]],[carbon,lamp],16)
          else strip(.825,-.115,.858,-.115,.21)
          break
        case 2:
          strip(.342,-.026,.826,.029,.021);strip(.531,-.056,.826,-.017,.017)
          for(let j=0;j<5;j++)p.box(silver,s*(.064+j*.069),.395,plane,.012,.195,.017)
          break
        case 3:
          for(let j=0;j<3;j++)strip(.494+j*.116,-.073,.544+j*.116,.032,.031)
          p.box(carbon,s*.522,.124,dir*2.174,1.044,.045,.36);break
        case 4:
          strip(0,-.01,.57,-.01,.018);strip(.57,-.01,.854,.048,.024)
          strip(.57,-.01,.757,-.074,.015);break
        case 5:
          for(const x of [.538,.749])lens(p,s*x,y-.113,[[.104,dir*2.218],[.095,dir*2.247],[.071,dir*2.256],[.053,dir*2.249],[0,dir*2.251]],[steel,led,rear?filament:silver,led],16)
          break
        case 6:
          if(caldera&&rear)break // Rear lamp cassette is in the stamped gate.
          for(const u of [-.118,.071])strip(.583,u,.919,u,.042)
          strip(.866,-.118,.92,-.118,.23)
          p.box(steel,s*.449,.256,plane,.898,.119,.133);break
        case 7:
          strip(.411,.034,.838,.034,.032);strip(.776,-.107,.833,-.107,.15)
          if(rear)strip(.779,0,.606,-.117,.021)
          break
        case 8:
          if(cassette)break // Dedicated hinged sealed beams and a ribbed tail panel.
          if(rear)for(let j=0;j<7;j++)strip(.227+.092*j,-.058,.301+.092*j,-.058,.108)
          else{
            p.box(paint(.93),s*.61,.648,-1.866,.365,.124,.224)
            p.box(lamp,s*.61,.648,-1.984,.31,.073,.015)
          }
          break
        case 9:
          strip(.284,.047,.619,-.043,.028);strip(.619,-.043,.856,.068,.028)
          strip(.619,-.043,.763,-.175,.027)
          for(let j=0;j<2;j++)p.box(carbon,s*(.899+j*.056),.21,dir*2.103,.026,.174,.389)
      }
    }
    lens(p,s*.69,.211,[[.085,2.162],[.079,2.287],[.067,2.293],[.059,2.285],[0,2.278]],[steel,silver,carbon,black],16)
    for(let j=0;j<3;j++)p.box(carbon,s*(.135+j*.143),.136,2.09,.027,.115,.39)
    if(id===3||id===5||id===9){
      p.beginWing()
      const top=id===5?1.09:id===9?1.24:1.04
      if(name==='Parallax'||name==='Requiem'){
        // Real planform: a swept V on the hill climber, a gull wing on the
        // cathedral-fin car. The whole structure stays inside the stock wing
        // envelope and is cut out as one unit by a custom spoiler.
        const gull=name==='Requiem', stations=gull?
          [[0,top-.063,1.895],[.49,top+.018,1.970],[.87,top-.024,2.035]]:
          [[0,top-.029,2.017],[.36,top-.024,1.987],[.90,top+.018,1.847]]
        const wing=stations.map(([x,v,z])=>[[s*x,v-.027,z-.091],[s*x,v+.004,z-.100],
          [s*x,v+.018,z+.111],[s*x,v-.012,z+.116],[s*x,v-.027,z-.091]])
        p.sweep(wing,[inlay,paint(.83),carbon,carbon])
        p.quad(carbon,...wing.at(-1).slice(0,4))
        const [,v,z]=stations[1]
        p.box(carbon,s*stations[1][0],(v+h-.005)/2,z,.046,v-h-.005,.116)
      }else{
        p.box(carbon,s*.56,(top+h)/2,1.955,.038,top-h,.145)
        p.box(id===5?paint(.99):carbon,s*.496,top,1.976,.992,.048,.29)
        p.box(inlay,s*.972,top,1.987,.027,.16,.381)
      }
      p.endWing()
    }
    if(id===3){
      p.quad(paint(.97),[s*.739,h,.56],[s*.74,1.084,1.77],[s*.74,1.14,2.16],[s*.739,h,2.16])
    }
    if(id===6&&!caldera){
      p.box(paint(.79),s*.437,h+.081,2.088,.874,.214,.067)
      p.box(carbon,s*.419,h+.013,1.38,.838,.04,1.34)
      p.box(paint(.91),s*.882,h+.096,1.384,.127,.218,1.48)
      for(let j=0;j<4;j++)p.box(steel,s*(.11+j*.19),h+.041,1.38,.031,.018,1.31)
      p.box(steel,s*.76,h+.23,.824,.064,.47,.057)
      p.box(steel,s*.38,h+.449,.824,.76,.048,.056)
    }
    if(oval)ovalKit(p,s,h,inlay)
    else if(id===4||id===7){
      side(steel,[-.84,.202,.036],[.88,.202,.044],[.87,.226,.044],[-.83,.21,.036])
      side(black,[.184,.207,.039],[.192,.207,.039],[.309,h-.064,.016],[.3,h-.064,.016])
    }
    if(id===1||id===5){
      for(const z of [-1.38,1.38]){
        const arch=Array.from({length:17},(_,j)=>{
          const u=j*Math.PI/16,v=z+.394*Math.cos(u)
          const [w]=shoulderAt(v)
          return [[s*(w+.014),.336+.392*Math.sin(u),v],
            [s*(w+.041),.345+.403*Math.sin(u),v],
            [s*(w+.019),.351+.436*Math.sin(u),v]]
        })
        p.sweep(arch,[carbon,id===5?paint(.96):black])
      }
    }
    if(id===1||id===7){
      p.beginWing()
      p.box(carbon,s*.403,H-(kestrel?.042:.018),roofBack+(kestrel?.115:.175),.806,.055,kestrel?.26:.34)
      p.endWing()
    }
    if(id===1&&!kestrel)for(const x of [.121,.36])lens(p,s*x,.554,[ [ .108,-2.24],[.101,-2.304],[0,-2.31] ],[black,lamp],12)
    if(id===2)for(let j=0;j<4;j++)p.box(inlay,s*.977,.524,-.937+j*.055,.053,.164,.014)
    if((id===8&&!cassette)||id===9)for(let j=0;j<6;j++){
      const t=(j+1)/7
      p.box(carbon,s*.282,lerp(H-(H-h)*.16,h,t)+.028,lerp(b+.32*(c-b),c,t),.564,.027,.087)
    }
  }
  p.box(black,0,.144,0,1.511,.045,4.27)
  if(hasStampings(name))stampCoachwork(p,name,stampedFinish)
  plate(p,.391,2.244)
  badge(p,h-.215,2.251)
  return p.geometry()
}

// Friction track, swept slots and a pressed centre hat. The narrow dark
// slots are recessed at their edges, not decals hovering over the rotor.
// Keep the iron neutral under custom rim paint. Only the local car gets it.
const rotorIron=trim(0x85848a,.27),rotorCeramic=trim(0x686b78,.17)
const rotorLip=trim(0x9b9797,.33),rotorSlot=trim(0x36323d,.04)
const rotorHat=trim(0x514b54,.16)
function rotor(p,at,dense){
  const outer=dense?.197:.184,shoulder=outer-.017,inner=dense?.095:.087
  const metal=dense?rotorCeramic:rotorIron
  // Six slots stay legible through an open rim; a denser rim gets a
  // finer eight-slot disc. Both use 24 contour steps and 108 triangles.
  const grooves=dense?8:6,n=24/grooves,period=tau/grooves
  const edge=i=>{
    const j=i%n
    return (i-j)/n*period+(j===0?0:.048+(period-.048)*(j-1)/(n-1))
  }
  // Share each pair of vertices up to the next material or depth break.
  function band(mat,start,end,angle,r1,x1,twist,r2,x2){
    p.strip(mat,(end-start+1)*2)
    for(let i=start;i<=end;i++){
      const a=angle(i),v=at(a+twist,r1,x1),w=at(a,r2,x2),k=p.count
      p.vertex(v[0],v[1],v[2],1,0,0)
      p.vertex(w[0],w[1],w[2],1,0,0)
      if(i!==start){p.triangle(k-2,k-1,k+1);p.triangle(k-2,k+1,k)}
    }
  }
  for(let i=0;i<24;i+=n){
    band(rotorSlot,i,i+1,edge,inner,.094,.24,shoulder,.1)
    band(metal,i+1,i+n,edge,inner,.101,.24,shoulder,.1)
  }
  band(rotorLip,0,24,edge,shoulder,.1,0,outer,.098)
  // Six corners on the stamped hat sit behind the spoke roots.
  band(rotorHat,0,6,i=>tau*i/6,.043,.115,0,inner+.001,.094)
}

function wheel(shape,close) {
  if(shape===ramanchikId)shape=taxiSedan
  const id=(shape-7)%10
  const p = new Panels()
  const at = (angle,r,x) => [x,r*Math.sin(angle),r*Math.cos(angle)]
  const ring = []
  for(let i=0;i<=36;i++) {
    const pt=(r,x)=>at(tau*i/36,r,x)
    ring.push([pt(0,-.139),pt(.305,-.139),pt(.338,-.118),pt(.338,.114),
      pt(.324,.132),pt(.293,.143),pt(.256,.143),pt(.247,.142),pt(.234,.148),
      pt(.225,.135),pt(.219,.086),pt(0,.086)])
  }
  if(close){
    // Reinvest the unseen inboard shoulder and black front backing fan
    // in the actual rotor. The outer tyre contour and rim remain intact.
    for(const row of ring)row.splice(1,1)
    p.sweep(ring,[tire,tire,carbon,tire,tire,carbon,alloy(1.33,.53),alloy(.4,.32),steel])
  }else p.sweep(ring,[tire,tire,tire,carbon,tire,tire,carbon,alloy(1.33,.53),alloy(.4,.32),steel,carbon])
  if(collection[shape-7]?.name==='Emberjack'){
    const face=Array.from({length:37},(_,i)=>{
      const pt=(r,x)=>at(i*tau/36,r,x)
      return [pt(.323,.137),pt(.287,.149),pt(.273,.149),pt(.243,.15),pt(.23,.137)]
    })
    p.sweep(face,[trim(0xffe8c1),trim(0xffe8c1),tire,alloy(1.38,.67)])
  }
  const count=[5,9,5,7,12,8,6,10,6,16,5,9,4,8,12,3,7,8,7,6,10,9,5,8,6,5,10,7,5,10,5,10][shape], span=[1,.52,1.3,.81,.38,.48,.96,.46,.99,.29,1.36,.58,1.72,.75,.41,2.1,.69,.52,.71,.83,.44,.53,1.24,.72,.92,1.07,.42,.73,1.03,.493,1.21,.68][shape]
  if(close)rotor(p,at,count>=9)
  for(let i=0;i<count;i++) {
    const t=tau*i/count
    for(const s of signs) {
      const a=s*span
      if(shape===31){
        // A 20-ray centre-lock racing wheel. Each narrow split spoke
        // changes its normal at the burnished ridge instead of filling the
        // spaces between spokes with blue plastic. Both faces take owner tint.
        p.quad(alloy(.62,.42),at(t+s*.015,.058,.147),at(t+s*.155,.086,.146),
          at(t+s*.193,.221,.135),at(t+s*.105,.225,.149))
        p.quad(alloy(.93,.48),at(t+s*.015,.058,.147),at(t+s*.105,.225,.149),
          at(t+s*.055,.224,.151),at(t+s*.032,.088,.156))
        continue
      }
      if(id>=0){
        const twist=[.08,0,-.08,.46,.21,0,.1,-.17,.54,-.27][id]
        const split=[.24,.03,.05,.07,.29,.02,.15,.28,.01,.32][id]
        const outer=t+twist+a*split
        const base=id===8?.129:id===6?.096:.062
        const face=[.91,.54,1.27,.41,.69,1.14,.42,1.03,.86,.54][id]
        // Bingo's turquoise five-spoke turbines read as broad cast blades.
        // Keep the same wheel contour, rotor opening and editable alloy tint.
        const rootWidth=shape===28?.55:.37,tipWidth=shape===28?.35:.21
        p.quad(alloy(face,.57),at(t,base,.153),at(t+a*rootWidth,base,.154),
          at(outer+a*tipWidth,.225,.129),at(outer,.225,.126))
        p.quad(alloy(1.37,.68),at(t,base,.155),at(t+a*.053,base,.155),
          at(outer+a*.045,.225,.134),at(outer,.225,.134))
        if(base>.07)p.quad(alloy(.81,.51),at(t,0,.15),at(t-a*.53,base+.005,.154),at(t,base+.005,.154),at(t+a*.53,base+.005,.154))
        continue
      }
      p.quad(alloy(.69,.46),at(t,.039,.151),at(t+a*.346,.058,.15),
        at(t+a*.236,.228,.119),at(t+a*.085,.222,.12))
      p.quad(alloy(1.18,.53),at(t+a*.346,.058,.151),at(t+a*.36,.072,.149),
        at(t+a*.241,.228,.127),at(t+a*.21,.225,.129))
    }
    p.quad(steel,at(t-.42,.057,.154),at(t+.84,.057,.154),at(t+1.1,.008,.155),at(t-.6,.008,.155))
  }
  // Recessed lug seats and machined faces share the wheel draw.
  if(shape!==31)for(let i=0;i<5;i++){
    const a=tau*i/5
    const y=.037*Math.sin(a),z=.037*Math.cos(a)
    // Only the two nested faces are exposed on a flush wheel nut.
    // Keep the depth step and bevel highlight without hidden box walls.
    const inset=(mat,x,r)=>p.quad(mat,[x,y-r,z-r],[x,y+r,z-r],[x,y+r,z+r],[x,y-r,z+r],
      [.95,-.31,0],[.95,.31,0])
    inset(carbon,.1595,.0085)
    inset(alloy(1.25,.5),.164,.0055)
  }
  if(shape===31){
    const hub=Array.from({length:13},(_,i)=>{
      const t=tau*i/12
      return [at(t,.076,.148),at(t,.058,.161),at(t,.033,.168),at(t,.029,.171),at(t,0,.171)]
    })
    p.sweep(hub,[alloy(.72,.42),alloy(1.03,.49),carbon,steel])
  }else p.box(shape===28?alloy(1.02,.35):trim(0xff8a30),.159,0,0,.008,.041,.041)
  return p.geometry()
}

// At racing distance use a single mesh, even for the tyres. The three
// traffic profiles differ in greenhouse, ride height and light signature.
function distantCar(rival, variant) {
  const p = new Panels()
  p.distant=true
  const wagon = !rival && variant === 1
  const coupe = rival || variant === 2
  const h = rival ? .84 : wagon ? 1.08 : .946
  const roof = rival ? 1.199 : wagon ? 1.62 : coupe ? 1.308 : 1.445
  const end = wagon ? 1.97 : coupe ? 1.459 : 1.322
  const w = rival ? 1.015 : wagon ? .985 : .921
  const tail = wagon ? 2.163 : 2.21
  for(const s of signs) {
    const rows = [
      [-2.235,w*.86,h*.68],[-1.92,w*.963,h*.88],[-1.1,w*.994,h*.91],
      [.25,w*.963,h*.976],[end,w,h],[tail-.146,w*.98,h],[tail,w*.906,h*.962]
    ].map(([z,x,t])=>[
      [0,.166,z],[s*(x-.063),.166,z],[s*(x-.013),t*.552,z],
      [s*x,t-.142,z],[s*(x-.065),t,z],[0,t,z]
    ])
    p.sweep(rows,[black,paint(.34,.17),paint(.59,.29),paint(.83),paint(.92)])
    for(const i of [0,6]) {
      const row = rows[i]
      p.quad(paint(.54),row[0],row[1],row[2],row[5])
      p.quad(paint(.69),row[2],row[3],row[4],row[5])
    }
    const cabin = [[-1.153,w*.791,h*.914,h*.886],[-.216,w*.636,roof,h*.93],
      [wagon ? 1.537 : .518,w*.636,roof,h*.95],[end,w*.789,h+.009,h*.962]]
      .map(([z,x,y,t])=>[[0,y,z],[s*x,y-.023,z],[s*(x+.035),y-.063,z],[s*w*.813,t-.021,z]])
    p.sweep(cabin.slice(0,2),[glass,paint(.78),glass])
    p.sweep(cabin.slice(1,3),[paint(1.05),paint(.94),glass])
    p.sweep(cabin.slice(2),[glass,paint(.64),rival ? paint(.74) : glass])
    const panel=(m,x1,x2,y1,y2,z) => p.quad(m,[s*x1,y1,z],[s*x2,y1,z],[s*x2,y2,z],[s*x1,y2,z])
    panel(black,0,w*.886,h-.272,h-.087,tail+.003)
    panel(black,0,w*.84,.154,.284,tail+.006)
    panel(black,0,.237,.297,.469,tail+.006)
    if(!rival) {
      panel(lamp,0,.184,.333,.435,tail+.01)
      for (let i=0;i<3;i++) panel(steel,.014+i*.048,.045+i*.048,.354,.414,tail+.012)
    }
    panel(silver,.553,.763,.182,.238,tail+.01)
    panel(black,.573,.743,.184,.226,tail+.014)
    panel(steel,0,.06,h-.203,h-.158,tail+.009)
    panel(lamp,.355,w*.838,h*.428,h*.582,-2.241)
    panel(black,0,w*.655,.17,.285,-2.24)
    if(rival) {
      if(s>0) for(const x of [-.109,-.036,.037]) {
        p.quad(lamp,[x,.336,tail+.01],[x+.043,.336,tail+.01],
          [x+.11,.433,tail+.01],[x+.067,.433,tail+.01])
      }
      for(let i=0;i<4;i++) panel(red,.311+i*.148,.443+i*.148,h-.246,h-.113,tail+.009)
      for(let i=0;i<4;i++) panel(filament,.321+i*.148,.434+i*.148,h-.208,h-.164,tail+.011)
      panel(red,0,.31,h-.127,h-.114,tail+.01)
      for(let i=0;i<5;i++){
        const f=(i+.3)/5
        const z=lerp(.518,end,f), y=lerp(roof,h+.009,f)
        p.quad(carbon,[0,y+.016,z],[s*.642,y+.001,z],[s*.642,y,z+.124],[0,y+.013,z+.124])
      }
      p.box(carbon,s*.652,h,1.976,.037,.164,.138)
      p.box(paint(.83),s*.467,h+.088,1.976,.934,.047,.18)
      for (let i=0;i<3;i++) {
        const y=.234+i*.092, z=-.166+i*.091
        p.quad(black,[s*.985,y,z],[s*1.013,y+.057,.944],
          [s*1.014,y+.118,.918],[s*.987,y+.052,z])
      }
    } else {
      p.quad(carbon,[s*w*.813,h*.94,.302],[s*w*.813,h*.94,.385],
        [s*w*.682,roof-.057,.318],[s*w*.682,roof-.057,.236])
      panel(red,0,.21,h+.03,h+.055,end+.001)
      panel(red,wagon ? .659 : .46,w*.864,h-(wagon ? .33 : .241),h-.117,tail+.011)
      panel(filament,wagon ? .691 : .486,w*.846,h-.192,h-.153,tail+.014)
      if(coupe) panel(red,0,w*.476,h-.141,h-.114,tail+.011)
    }
    for(const z of [-1.374,1.38]) {
      const ring=[]
      for(let i=0;i<=12;i++) {
        const t=tau*i/12
        const pt=(r,x) => [s*(w+x),.326+r*Math.sin(t),z+r*Math.cos(t)]
        ring.push([pt(.328,-.245),pt(.328,.008),pt(.211,.008),pt(.181,.009),pt(0,.01)])
      }
      p.sweep(ring,[tire,tire,silver,steel])
    }
  }
  return p.geometry()
}

function heroCar() {
  const p = new Panels()
  p.box(black,0,.166,0,1.548,.067,4.24)
  for(const s of signs) {
    shell(p,s)
    cabin(p,s)
    fascia(p,s,true)
    fascia(p,s,false)
  }
  deck(p)
  return p.geometry()
}

function shared(key, build) {
  if (!bank.has(key)) bank.set(key,build())
  return bank.get(key)
}

// Each traffic silhouette has one draw and one per-car paint/brake buffer.
// The driver, online opponent and racers keep their independent suspensions.
export function makeEchoBatch(sky,count){
  const geometry=distantCar(true,0)
  const livery=new THREE.InstancedBufferAttribute(new Float32Array(count*4),4)
  geometry.setAttribute('livery',livery.setUsage(THREE.DynamicDrawUsage))
  const cars=new THREE.InstancedMesh(geometry,bodyMaterial(0xffffff,sky),count)
  return [cars,contact(count)]
}

export function makeTraffic(scene,sky,at,visibility) {
  const capacity=40
  const colors=[0xddddff,0x4973a6,0xc6749a,0x348e92].map(hex=>new THREE.Color(hex))
  const material=bodyMaterial(0xffffff,sky)
  const bodies=[0,1,2].map(shape=>{
    const geometry=distantCar(false,shape)
    const livery=new THREE.InstancedBufferAttribute(new Float32Array(4*capacity),4)
    geometry.setAttribute('livery',livery.setUsage(THREE.DynamicDrawUsage))
    return new THREE.InstancedMesh(geometry,material,capacity)
  })
  const shadows=contact(capacity)
  const batches=[...bodies,shadows]
  const paints=bodies.map(()=>new Uint8Array(capacity).fill(255))
  const liveries=bodies.map(mesh=>new ChangedRows(mesh.geometry.attributes.livery))
  for(const mesh of batches){
    if(mesh!==shadows)fadeBatch(mesh)
    mesh.count=0
    mesh.visible=mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    scene.add(mesh)
  }
  const pose=new THREE.Object3D()
  const tangent=new THREE.Vector3()
  const ground=new THREE.Matrix4().makeTranslation(0,.018,0)
  const shadow=new THREE.Matrix4()
  // One stable, opaque fleet actor per body batch. The row can change
  // with visibility; identity and road coordinates never depend on it.
  const motionCandidates=bodies.map(mesh=>({mesh,row:-1,owner:-1,epoch:0,s:0,x:0,airY:0,distance:Infinity}))
  function update(traffic,player,menu,eco,arcade,rear=false,rearTraffic){
    for(const candidate of motionCandidates){candidate.row=-1;candidate.distance=Infinity}
    for(const mesh of batches)mesh.count=0
    let visible=0
    // Both streams feed the same batches. Nearby vehicles already present
    // in the simulation have priority over distant followers.
    const total=menu?0:traffic.length+(rear&&rearTraffic?rearTraffic.length:0)
    const end=visibility?.traffic??(eco?(rear?241:191):300)
    for(let i=0;i<total;i++){
      const car=i<traffic.length?traffic[i]:rearTraffic[i-traffic.length]
      if(arcade&&belowDeck(car))continue
      const d=car.s-player.s
      const depth=rear?-d:d
      if(depth< -15||depth>=end||car.alive===false)continue
      if(arcade&&depth< -3.8&&Math.abs(car.x-player.x)<2.06)continue
      if(car.airY||car.airPitch){
        // Airborne/replay poses carry pitch relative to the local road.
        at(d,car.x,pose.position)
        at(d+1,car.x,tangent).sub(pose.position)
        pose.position.y+=car.airY||0
        pose.rotation.set(Math.atan(tangent.y)+(car.airPitch||0),
          -Math.atan2(tangent.x,-tangent.z)-(car.yaw||0),0,'YXZ')
        pose.updateMatrix()
      }else{
        // The flat-width ribbon shears sideways through the bends. Sample
        // the wheelbase instead of inventing a bank from its steering yaw.
        const back=at(d-1.377,car.x,pose.position),front=at(d+1.377,car.x,tangent)
        let fx=front.x-back.x,fz=front.z-back.z
        const gz=(front.y-back.y)/fz
        if(car.yaw){
          const c=Math.cos(car.yaw),s=Math.sin(car.yaw),x=fx
          fx=c*x-s*fz;fz=s*x+c*fz
        }
        trafficRoadPose(pose.matrix,(back.x+front.x)*.5,(back.y+front.y)*.5,(back.z+front.z)*.5,fx,fz,0,gz)
      }
      // Keep the original fleet's appearance when race IDs wrap past 39.
      const slot=car.id%capacity
      const shape=slot%3,paint=slot%4,mesh=bodies[shape],row=mesh.count
      // Body rows are compacted in view order. A car moving normally keeps
      // its paint; a row reassigned after a camera switch may not.
      const changed=liveries[shape],livery=changed.field,brake=Math.fround(car.brake||0)
      if(paints[shape][row]!==paint){
        paints[shape][row]=paint
        const {r,g,b}=colors[paint]
        livery.setXYZW(row,r,g,b,brake)
        changed.mark(row)
      }else if(livery.getW(row)!==brake){
        livery.setW(row,brake)
        changed.mark(row)
      }
      put(mesh,pose.matrix,depth,end)
      if(sky.pcFleetMotion?.value&&mesh.count===row+1&&mesh.geometry.attributes.hwOpacity.getX(row)===1){
        const candidate=motionCandidates[shape],d2=d*d+(car.x-player.x)**2
        if(d2<candidate.distance||(d2===candidate.distance&&car.id<candidate.owner)){
          candidate.row=row;candidate.owner=car.id;candidate.epoch=Number(i>=traffic.length);candidate.distance=d2
          candidate.s=car.s;candidate.x=car.x;candidate.airY=car.airY||0
        }
      }
      if(!car.airY&&Math.abs(depth)<(sky.shadowRange?.value??116)){
        shadow.multiplyMatrices(pose.matrix,ground)
        shadows.setMatrixAt(shadows.count++,shadow)
      }
      if(++visible===capacity)break
    }
    // Shadow material is shared with the hero and already fades by depth.
    shadows.visible=shadows.count>0
    if(shadows.visible)uploadPrefix(shadows.instanceMatrix,shadows.count)
    for(let i=0;i<bodies.length;i++){
      flush(bodies[i])
      liveries[i].flush()
    }
    return visible
  }
  update.motionCandidates=motionCandidates
  return update
}

function tailGlow(shape,body) {
  const geom=shared('glow'+shape,()=>{
    // Each lamp shares one centre and three circular rails. Preserve the
    // original corner colours and winding without collapsed centre quads
    // or the unused paint and normal streams of a body panel.
    const positions=[],colors=[],faces=[]
    const radius=[0,.42,.67,1],strength=[.81,.42,.046,0]
    for(const s of signs)for(const [x,y,z,rx,ry,gain] of optics[shape]){
      const root=positions.length/3
      if(shape===31){
        // Keep the original three radial ramps in the glazing shader. A
        // four-vertex analytic halo pays for all six new window panes.
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
          positions.push(s*x+(2*u-1)*rx,y+(2*v-1)*ry,z);colors.push(u,v,gain)
        }
        faces.push(root,root+1,root+2,root,root+2,root+3)
        continue
      }
      for(let j=0;j<4;j++){
        const r=radius[j],v=strength[j]*gain
        for(let i=0;i<(j?24:1);i++){
          positions.push(s*x+r*rx*Math.cos(i*tau/24),y+r*ry*Math.sin(i*tau/24),z)
          colors.push(v,v*.032,v*.018)
        }
      }
      for(let i=0;i<24;i++)for(let j=0;j<3;j++){
        const start=root+1+24*j,a=start+i,b=start+(i+1)%24
        faces.push(a,b,j?b-24:root)
        if(j)faces.push(a,b-24,a-24)
      }
    }
    const geo=new THREE.BufferGeometry()
    if(shape===31)appendZxcGlass(geo,positions,colors,faces)
    geo.setIndex(faces)
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
    geo.computeBoundingSphere()
    return geo
  })
  return new THREE.Mesh(geom,shape===31?zxcGlassMaterial(body):new THREE.MeshBasicMaterial({
    vertexColors:true,transparent:true,
    depthWrite:false,blending:THREE.AdditiveBlending,fog:false
  }))
}

export function makeCar(color = 0xff4021, detail = 'hero', variant = 0, sky = {}, solid=false) {
  const trace=sky.rideStats,started=trace?performance.now():0
  const car = new THREE.Group()
  const hero = detail === 'hero'
  const rival = detail === 'rival'
  const shape = Math.abs(Math.trunc(variant) % (hero?optics.length:3)) || 0
  const key = hero ? 'hero'+shape : rival ? 'rival' : 'traffic'+shape
  const geometry = shared(key,hero ? (shape>=7 ? ()=>atelier(shape-7) : shape>=5 ? ()=>coachbuilt(shape===6) : shape>=3 ? ()=>concept(shape===3) : shape ? ()=>coupe(shape===1) : heroCar) : ()=>distantCar(rival,shape))
  const material = bodyMaterial(color,sky,solid,hero&&shape===31)
  const suspension = new THREE.Group()
  suspension.position.y=.347
  const mesh = new THREE.Mesh(geometry,material)
  mesh.position.y=-.347
  suspension.add(mesh)
  car.userData.tallWing=hero&&shape===28
  car.userData.coverage=material.uniforms.coverage.value
  car.userData.shadow=contact(0,hero?sky.contactProfile:null)
  car.add(suspension,car.userData.shadow)

  const wheels=car.userData.wheels=[]
  const pcEffects=hero&&solid&&sky.closeCarDetail===true&&(sky.pcCarFinish??sky.pcEffects)
  let glow,tyres,graphics,fading,lacquer,environmentLacquer,directMaterial,wheelKey,wheelRows
  if(hero) {
    const outlets=[[[.587,.213,2.28],[.737,.213,2.28]],[[.716,.222,2.29]],
      [[.562,.221,2.28],[.731,.221,2.28]],[[.575,.214,2.29],[.726,.214,2.29]],
      [[.467,.214,2.29],[.618,.214,2.29]],[[.59,.214,2.299]],[[.59,.214,2.299]]][shape]??[[.69,.211,2.292]]
    if(shape===31){
      // Both side-exit mouths sit ahead of the same (right) rear tyre.
      car.userData.exhaust=[[1.01,.237,.53],[1.01,.237,.688]]
      car.userData.exhaustSide=1
    }else car.userData.exhaust=signs.flatMap(s=>outlets.map(([x,y,z])=>[s*x,y,z]))
    const {paintColor,rimColor,stripe}=material.uniforms
    car.userData.paint=paintColor.value
    const setPlate=value=>{
      const {signs,plateLength}=material.uniforms
      plateLength.value=writeGlyphs(signs.value,value)
    }
    setPlate('')
    graphics=printMaterial(material.uniforms,shape)
    car.userData.kit=0
    car.userData.customize=(hex,stripes=false,rims=0xa6b6bf,plate='',kit=0,ink)=>{
      graphics.set(ink)
      const code=kitValue(kit)
      if(code!==car.userData.kit){
        if(mesh.geometry!==geometry)mesh.geometry.dispose()
        car.userData.tallWing=shape===28&&!partAt(code,4)
        mesh.geometry=tailoredBody(geometry,code,shape===ramanchikId?taxiSedan:shape,vehicleParts,shape)
        const stance=[0,.028,.067,.073,.067][partAt(code,2)]
        for(const rim of wheels){
          const sign=Math.sign(rim.position.x)
          rim.position.x=sign*((rim.position.z<0?.849:.87)+stance)
        }
        lastRack=undefined
        car.userData.drive()
        car.userData.kit=code
      }
      setPlate(plate)
      paintColor.value.setHex(hex)
      rimColor.value.setHex(rims)
      const {r,g,b}=paintColor.value
      stripe.value=stripes ? (r*.213+g*.715+b*.072>.37 ? -1:1) : 0
    }
    car.userData.lamps=lampAnchor(mesh,shape)
    glow=tailGlow(shape,material)
    mesh.add(glow)
    // The four transforms retain independent spin and Ackermann angles.
    // The shader uses the same normal transformation as separate meshes.
    const close=sky.closeCarDetail===true
    wheelKey=(close?'rotorWheel':'wheel')+shape
    const tyreGeometry=shared(wheelKey,()=>wheel(shape,close))
    if(!tyreGeometry.hasAttribute('livery')){
      tyreGeometry.setAttribute('livery',new THREE.InstancedBufferAttribute(new Float32Array(16),4))
    }
    tyres=new THREE.InstancedMesh(tyreGeometry,material,4)
    tyres.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    wheelRows=new ChangedRows(tyres.instanceMatrix)
    tyres.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.34,0),2.1)
    car.add(tyres)
    if(solid){
      // Write the near depth before spending fragments on the street.
      mesh.renderOrder=-2
      tyres.renderOrder=-1
    }
    for (const z of [-1.38,1.38]) {
      for(const s of signs) {
        const rim = new THREE.Object3D()
        rim.scale.x = s*(z<0 ? .922 : 1.068)
        rim.position.set(s*(z<0 ? .849 : .87),.339,z)
        rim.rotation.order='YXZ'
        wheels.push(rim)
      }
    }
  }

  let lastRack,lastFront,lastRear
  car.userData.drive = (rack=0, frontSpin=0, brake=0, roll=0, pitch=0, rearSpin=frontSpin) => {
    // Three converts each Euler write into a quaternion immediately. Publish
    // the final pose once per car, not two intermediate poses nobody draws.
    const tilt=suspension.rotation
    if(!Object.is(tilt.x,pitch)||!Object.is(tilt.z,roll))tilt.set(pitch,tilt.y,roll)
    material.uniforms.braking.value=brake
    if(!hero) return
    const coverage=material.uniforms.coverage.value
    if(solid){
      const full=coverage.x===0&&coverage.y===1
      // Only a distant or paused peer needs a screen-door fade. Leave
      // the normal shader free of discard for early depth rejection.
      if(!full&&!fading){
        fading=bodyMaterial(0xffffff,sky,false,shape===31)
        fading.uniforms=material.uniforms
      }
      const paint=full?material:fading
      // Never compile the optional shader for traffic, network cars, wheels,
      // or a device that has not opted in. Both finishes share live uniforms
      // (including vinyl and brake lamps), and toggle without rebuilding geometry.
      if(full&&pcEffects?.value){
        if(!material.uniforms.pcLocalLights)Object.assign(material.uniforms,localLightUniforms(sky))
        material.uniforms.pcFresnel??=sky.pcFresnel??{value:1}
        material.uniforms.pcMetalFlakes??=sky.pcMetalFlakes??{value:1}
        const captured=sky.pcFullEffects?.value&&sky.pcEnvironmentReady?.value&&sky.pcEnvironmentMap?.value
        if(captured){
          if(!environmentLacquer){
            Object.assign(material.uniforms,{
              pcEnvironmentMap:sky.pcEnvironmentMap,
              pcEnvironmentReady:sky.pcEnvironmentReady,
              pcEnvironmentMaxMip:sky.pcEnvironmentMaxMip??{value:0},
              pcEnvironmentRotation:sky.pcEnvironmentRotation??{value:new THREE.Vector2(1,0)}
            })
            environmentLacquer=bodyMaterial(0xffffff,sky,true,shape===31,material.uniforms,true)
          }
          mesh.material=environmentLacquer
        }else mesh.material=lacquer??=bodyMaterial(0xffffff,sky,true,shape===31,material.uniforms)
      }else if(full&&sky.pcDirectFx?.value){
        if(!material.uniforms.pcLocalLights)Object.assign(material.uniforms,localLightUniforms(sky))
        mesh.material=directMaterial??=bodyMaterial(0xffffff,sky,true,shape===31,material.uniforms,false,true)
      }else mesh.material=paint
      tyres.material=paint
    }
    glow.material.opacity=(.57+brake*.41)*coverage.y
    // Both front tyres share a turning centre on the rear axle. The wheel
    // inside the turn takes the sharper angle. Mesh axes are +X and -Z.
    const forced=lastRack===undefined // new wheel set or changed body-kit stance
    const front=forced||lastRack!==rack||lastFront!==frontSpin,rear=forced||lastRear!==rearSpin
    if(!front&&!rear)return
    lastRack=rack;lastFront=frontSpin;lastRear=rearSpin
    const turn=front?Math.tan(rack):0
    // A steering change or individually locked axle must not recompute or
    // upload the other pair. Merge pending ranges until the next GPU draw.
    for(let id=front?0:2,end=rear?4:2;id<end;id++){
      const rim=wheels[id]
      if(id<2){
        rim.rotation.set(-frontSpin,-Math.atan2(turn,1-turn*rim.position.x/2.76),rim.rotation.z)
      }else rim.rotation.x=-rearSpin
      rim.updateMatrix()
      tyres.setMatrixAt(id,rim.matrix)
      wheelRows.mark(id)
    }
    wheelRows.flush()
  }
  car.userData.drive()
  if(hero){
    users.set(shape,(users.get(shape)||0)+1)
    users.set(wheelKey,(users.get(wheelKey)||0)+1)
    car.userData.release=()=>{
      if(!car.userData.release)return
      delete car.userData.release
      car.removeFromParent()
      material.dispose()
      fading?.dispose()
      lacquer?.dispose()
      environmentLacquer?.dispose()
      directMaterial?.dispose()
      if(mesh.geometry!==geometry)mesh.geometry.dispose()
      graphics.clear()
      tyres.dispose()
      glow.material.dispose()
      const left=users.get(shape)-1
      users.set(shape,left)
      const wheelUsers=users.get(wheelKey)-1
      if(wheelUsers)users.set(wheelKey,wheelUsers)
      else{
        users.delete(wheelKey)
        bank.get(wheelKey).dispose()
        bank.delete(wheelKey)
      }
      if(!left)for(const prefix of ['hero','glow']){
        bank.get(prefix+shape)?.dispose()
        bank.delete(prefix+shape)
      }
    }
  }
  if(trace)trace.carMs+=performance.now()-started
  return car
}
