import * as THREE from 'three'

// The models are swept sections in metres. Bake their trim into a single
// buffer per silhouette, sharing it between every instance of that model.
const signs = [-1, 1]
const lerp = THREE.MathUtils.lerp
const tau = Math.PI * 2
const bank = new Map()

// The fourth component encodes clearcoat strength. Negative values select
// the driver's paint, values above 1 select the live brake-light circuit.
const paint = (light = 1, gloss = .42) => [light, light, light, -gloss]
function trim(hex, gloss = 0) {
  return [...new THREE.Color(hex).toArray(), gloss]
}
const black = trim(0x0b0517)
const carbon = trim(0x130e26, .04)
const glass = trim(0x0b0b27, .49)
const silver = trim(0xa6b6bf, .43)
const steel = trim(0x343055, .39)
const red = trim(0xff1320, 2)
const filament = trim(0xff6147, 2)
const lamp = trim(0xffefd7)
const tire = trim(0x0d0a1c, .012)

function bodyMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      paintColor: { value: new THREE.Color(color) },
      braking: { value: 0 }
    },
    fog: true,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec4 finish;
      uniform vec3 paintColor;
      uniform float braking;
      varying vec4 coat;
      varying vec3 eye;
      varying vec3 n;
      void main(){
        vec4 mvPosition = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        n = mat3(modelMatrix) * normal;
        eye = (modelMatrix * vec4(position,1.)).xyz - cameraPosition;
        vec3 base = finish.w < 0. ? finish.rgb * paintColor : finish.rgb;
        if(finish.w < 0.) {
          float facing = abs(n.y);
          base *= (.56+.5*facing) * smoothstep(-.075,.75,position.y);
          base += paintColor * .089;
          base += vec3(.038,.002,.023) * (1.-facing);
          base += vec3(.052,.031,.003) * facing;
        }
        if(finish.w > 1.) base += braking * vec3(.6,.21,.095);
        coat = vec4(base, finish.w > 1. ? 0. : abs(finish.w));
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec4 coat;
      varying vec3 eye;
      varying vec3 n;
      void main(){
        // Analytic reflections keep the wet-road horizon and warm sky in
        // the paint without a cube map, second camera or offscreen pass.
        vec3 N = normalize(n);
        vec3 V = normalize(eye);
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
        gl_FragColor = vec4(coat.rgb + coat.a * env * (.31+rim*rim),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `
  })
}

function normal(a, b, c) {
  const v = new THREE.Vector3().fromArray(a)
  return new THREE.Vector3().fromArray(b).sub(v)
    .cross(new THREE.Vector3().fromArray(c).sub(v)).normalize().toArray()
}

class Panels {
  positions = []
  normals = []
  finishes = []
  indices = []

  quad(mat, a, b, c, d, n1 = normal(a, b, d), n2 = n1) {
    const i = this.positions.length / 3
    this.positions.push(...a, ...b, ...c, ...d)
    this.normals.push(...n1, ...n1, ...n2, ...n2)
    for (let k = 0; k < 4; k++) this.finishes.push(...mat)
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }

  // Smooth the silhouette along each rail, retaining creases across it.
  sweep(rows, materials) {
    for (let j = 0; j < materials.length; j++) {
      if (!materials[j]) continue
      const ns = rows.map((row, i) => {
        const a = rows[Math.max(i-1, 0)][j]
        const b = rows[Math.min(i+1, rows.length-1)][j]
        const cross = row[j+1].map((x,k) => x-row[j][k]+a[k])
        return normal(a, cross, b)
      })
      for (let i = 1; i < rows.length; i++) {
        const a = rows[i-1], b = rows[i]
        this.quad(materials[j], a[j], a[j+1], b[j+1], b[j], ns[i-1], ns[i])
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

  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('finish', new THREE.Float32BufferAttribute(this.finishes, 4))
    g.setIndex(this.indices)
    g.computeBoundingSphere()
    return g
  }
}

// Half-width and shoulder height at each longitudinal station.
const shoulder = [
  [-2.18,.86,.54],[-2.08,.93,.59],[-1.88,.97,.698],[-1.64,.985,.754],
  [-1.4,.986,.766],[-1.16,.969,.746],[-.89,.944,.716],[-.42,.921,.723],
  [.15,.932,.744],[.62,.983,.786],[1.08,1.016,.826],[1.4,1.029,.846],
  [1.71,1.023,.848],[1.98,1.009,.832],[2.12,.978,.815]
]

function station(z) {
  const j = shoulder.findIndex(p => p[0] >= z)
  if (j <= 0) return shoulder[j === 0 ? 0 : shoulder.length-1].slice(1)
  const [a, u, v] = shoulder[j-1], [b, w, h] = shoulder[j]
  const t = (z-a)/(b-a)
  return [lerp(u,w,t), lerp(v,h,t)]
}

function shell(p, s) {
  const stations = shoulder.map(([z]) => z)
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
    const x = cut ? w : w-.052
    const belt = Math.max(y+.022, h-.167)
    const q = (x,y) => [s*x,y,z]
    return [
      q(x-.255,.139), q(x-.255,y), q(x,y), q(x+.006,y+.016),
      q(w-.002,lerp(y+.016,belt,.78)), q(w,belt),
      q(w-.006,lerp(belt,h,.55)), q(w-.024,lerp(belt,h,.80)),
      q(w-.067,h-.006), q(w-.126,h), q(.765,h-.021),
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
  panel(black, [[-.33,.243,.004],[.96,.264,.006],[.868,.619,.017],[.038,.534,.004]])
  panel(paint(.55), [[.87,.619,.019],[.96,.264,.009],[.992,.248,.007],[.947,.653,.012]])
  for (let i=0;i<5;i++) {
    const a=-.30+i*.071, b=.958-i*.021, y=.253+i*.062
    panel(paint(.59), [[a,y,.016],[b,y+.045,.032],[b,y+.07,.033],[a,y+.012,.018]])
    panel(paint(.96,.62), [[a,y+.012,.018],[b,y+.07,.033],[b,y+.082,.012],[a,y+.015,.006]])
  }
  panel(carbon, [[-.824,.219,-.018],[-.814,.219,-.018],[-.879,.567,.011],[-.889,.567,.011]])
  panel(carbon, [[-.889,.567,.011],[-.879,.567,.011],[-.893,.684,-.005],[-.903,.684,-.005]])
  panel(carbon, [[.388,.636,.003],[.544,.648,.003],[.546,.68,.001],[.392,.669,.001]])
  panel(silver, [[.403,.656,.006],[.53,.665,.006],[.536,.675,.005],[.413,.666,.005]])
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
    p.box(carbon,s*.681,.865,1.975,.037,.103,.188)
    p.box(paint(.79),s*.705,.873,1.965,.025,.086,.173)
    const wing = [[0,.922],[.641,.919],[.866,.919],[.956,.951]].map(([x,y])=>[
      [s*x,y-.018,1.854],[s*x,y,1.878],[s*x,y+.017,2.059],
      [s*x,y+.011,2.079],[s*x,y-.012,2.08],[s*x,y-.036,1.95],[s*x,y-.018,1.854]
    ])
    p.sweep(wing,[paint(.97),paint(.93,.56),paint(1.17,.54),paint(.66,.23),carbon,carbon])
    p.quad(paint(.84),wing[3][0],wing[3][1],wing[3][3],wing[3][4])
  }
  // Enamel emblem and a backlit, geometry-only plate.
  for(let i=-1;i<=1;i++) {
    const x=i*.042
    p.quad(silver,[x-.029,.61,2.224],[x-.003,.61,2.224],[x+.029,.672,2.224],[x+.003,.672,2.224])
  }
  p.box(black,0,.384,2.245,.502,.187,.021)
  p.box(steel,0,.384,2.257,.438,.137,.011)
  p.box(lamp,0,.384,2.264,.421,.123,.007)
  const glyphs = {
    H: [[0,0,0,6],[3,0,3,6],[0,3,3,3]],
    I: [[.3,6,2.7,6],[1.5,6,1.5,0],[.3,0,2.7,0]],
    G: [[3,5,2.5,6,.5,6,0,5,0,1,.5,0,3,0,3,2.8,1.8,2.8]],
    W: [[-.3,6,.25,0,1.5,2.55,2.75,0,3.3,6]],
    A: [[0,0,.4,5,1,6,2,6,2.6,5,3,0],[.3,2.5,2.7,2.5]],
    Y: [[0,6,1.5,3,3,6],[1.5,3,1.5,0]]
  }
  for(const [j,glyph] of [...'HIGHWAY'].entries()) {
    const point=(x,y)=>[(j-3)*.055+(x-1.5)*.0104,.384+(y-3)*.0109,2.269]
    for (const path of glyphs[glyph]) {
      for (let i=2;i<path.length;i+=2) {
        const [u,v,x,y]=path.slice(i-2,i+2)
        const f=.51/Math.hypot(x-u,y-v)
        const a=(x-u)*f, b=(y-v)*f
        p.quad(black,point(u-a-b,v-b+a),point(u-a+b,v-b-a),
          point(x+a+b,y+b-a),point(x+a-b,y+b+a))
      }
    }
  }
}

// Local axle along X. Rotate the spinning assembly separately from the
// suspended body so tyre contact stays fixed under roll and dive.
function wheel() {
  const p = new Panels()
  const at = (angle,r,x) => [x,r*Math.sin(angle),r*Math.cos(angle)]
  const ring = []
  for(let i=0;i<=40;i++) {
    const pt=(r,x)=>at(tau*i/40,r,x)
    ring.push([pt(0,-.139),pt(.305,-.139),pt(.338,-.118),pt(.338,.114),
      pt(.324,.132),pt(.293,.143),pt(.256,.143),pt(.247,.142),pt(.234,.148),
      pt(.225,.135),pt(.219,.086),pt(0,.086)])
  }
  p.sweep(ring,[tire,tire,tire,carbon,tire,tire,carbon,silver,steel,steel,carbon])
  for(let i=0;i<5;i++) {
    const t=tau*i/5
    for(const s of signs) {
      p.quad(trim(0x70818e,.63),at(t,.039,.151),at(t+s*.346,.058,.15),
        at(t+s*.236,.228,.119),at(t+s*.085,.222,.12))
      p.quad(silver,at(t+s*.346,.058,.151),at(t+s*.36,.072,.149),
        at(t+s*.241,.228,.127),at(t+s*.21,.225,.129))
    }
    p.quad(steel,at(t-.42,.057,.154),at(t+.84,.057,.154),at(t+1.1,.008,.155),at(t-.6,.008,.155))
  }
  p.box(trim(0xff8a30),.159,0,0,.008,.041,.041)
  return p.geometry()
}

// At racing distance use a single mesh, even for the tyres. The three
// traffic profiles differ in greenhouse, ride height and light signature.
function distantCar(rival, variant) {
  const p = new Panels()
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

function contact() {
  const geo=shared('contact',()=>new THREE.PlaneGeometry(3.21,5.81).rotateX(-Math.PI/2))
  const mat=shared('shade',()=>new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      varying float opacity;
      void main(){
        coord = uv-.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        opacity = 1.-smoothstep(42.,116.,gl_Position.w);
      }
    `,
    fragmentShader:`
      varying vec2 coord;
      varying float opacity;
      void main(){
        vec2 d = max(abs(coord) * vec2(3.21,5.81) - vec2(.648,1.63),0.);
        float dark = 1.-smoothstep(.1,.94,length(d));
        gl_FragColor = vec4(.006,.009,.023,dark*.93*opacity);
      }
    `
  }))
  const shadow=new THREE.Mesh(geo,mat)
  shadow.position.y=.018
  shadow.renderOrder=-2
  return shadow
}

function tailGlow() {
  const geom=shared('glow',()=>{
    const p = new Panels()
    const colors=[]
    const radius=[0,.42,.67,1]
    const strength=[.81,.42,.046,0]
    for(const s of signs) {
      const pt=(i,r) => [s*.586+r*.603*Math.cos(i*tau/24),.649+r*.183*Math.sin(i*tau/24),2.285]
      for(let i=0;i<24;i++) {
        for(let j=0;j<3;j++) {
          const a=radius[j], b=radius[j+1]
          p.quad(red,pt(i,b),pt(i+1,b),pt(i+1,a),pt(i,a))
          for(const k of [j+1,j+1,j,j]) {
            const v=strength[k]
            colors.push(v,v*.032,v*.018)
          }
        }
      }
    }
    const geo=p.geometry()
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
    return geo
  })
  return new THREE.Mesh(geom,new THREE.MeshBasicMaterial({
    vertexColors:true,transparent:true,
    depthWrite:false,blending:THREE.AdditiveBlending,fog:false
  }))
}

export function makeCar(color = 0xff4021, detail = 'hero', variant = 0) {
  const car = new THREE.Group()
  const hero = detail === 'hero'
  const rival = detail === 'rival'
  const shape = Math.abs(Math.trunc(variant) % 3) || 0
  const key = hero ? 'hero' : rival ? 'rival' : 'traffic'+shape
  const geometry = shared(key,hero ? heroCar : ()=>distantCar(rival,shape))
  const material = bodyMaterial(color)
  const suspension = new THREE.Group()
  suspension.position.y=.347
  const mesh = new THREE.Mesh(geometry,material)
  mesh.position.y=-.347
  suspension.add(mesh)
  car.add(suspension,contact())

  const wheels=[]
  let glow
  if(hero) {
    glow=tailGlow()
    mesh.add(glow)
    for (const z of [-1.38,1.38]) {
      for(const s of signs) {
        const rim = new THREE.Mesh(shared('wheel',wheel),material)
        rim.scale.x = s*(z<0 ? .922 : 1.068)
        rim.position.set(s*(z<0 ? .849 : .87),.339,z)
        rim.rotation.order='YXZ'
        car.add(rim)
        wheels.push(rim)
      }
    }
  }

  car.userData.drive = (steer=0, wheelRadians=0, brake=0, roll=0, pitch=0) => {
    suspension.rotation.z=roll
    suspension.rotation.x=pitch
    material.uniforms.braking.value=brake
    if(!hero) return
    glow.material.opacity=.57+brake*.41
    for(const rim of wheels) {
      rim.rotation.x=-wheelRadians
      if(rim.position.z<0) rim.rotation.y=-steer*.36
    }
  }
  car.userData.drive()
  return car
}
