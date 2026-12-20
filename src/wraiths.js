import * as T from 'three'

// One shared surface, ordered from the faint outer aureole to the hanging
// ribbons, hood and jewels. The parameters encode material coordinates rather
// than frozen vertex positions so all the parts share the same contraction.
function medusa(far=false) {
  const pos=[], params=[], indices=[]
  function grid(n,m,kind,phase=0,length=0){
    for(let i=0;i<=m;i++){
      for(let j=0;j<=n;j++){
        const a=pos.length/3, b=a+n+1
        pos.push(2*j/n-1,i/m,kind)
        params.push(phase,length)
        if(i<m&&j<n)indices.push(a,b,a+1,b,b+1,a+1)
      }
    }
  }
  grid(1,1,0) // dispersed light behind the hood
  for(let i=0;i<24;i++){
    const t=i*Math.PI/12
    grid(1,far?9:20,i%4===0?2:1,t,i%4===0?1.69+.38*Math.cos(3*t):2.19+.57*Math.sin(t*7))
  }
  grid(far?40:80,far?8:16,3) // scalloped bell
  grid(1,1,4)   // warm inner halo
  grid(10,far?3:6,5)  // faceted heart
  for(let i=0;i<12;i++)grid(1,1,6,i*Math.PI/6,1.3+.64*Math.cos(i*13.8))
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('strand',new T.Float32BufferAttribute(params,2))
  g.setIndex(indices)
  return g
}

const varyings=`
  uniform float clock, strength, farLimit;
  varying vec2 coord;
  varying vec4 pigment;
  flat varying float kind;
  varying float edge;
`

const vertex=varyings+`
  attribute vec2 strand;
  const float pi=3.14159265;
  void main(){
    float x=position.x, t=position.y;
    kind=position.z;
    coord=vec2(x,t);
    edge=0.;
    float size=length(instanceMatrix[0].xyz);
    float seed=size*7.451;
    float wave=clock*(1.46+.128*size)+seed;
    float pulse=.5+.5*sin(wave);
    float spread=.955+.086*sin(wave-.91);
    float hue=.5+.5*sin(seed*1.365);
    float width=0.;
    vec2 card=vec2(0.);
    vec3 p=vec3(0.);
    if(kind<.5 || kind==4.){
      p.y=kind<.5?.24:.012;
      card=vec2(x,2.*t-1.)*(kind<.5?vec2(1.8,1.46):vec2(.72,.79));
    }else if(kind<=2.){
      float a=strand.x;
      bool veil=kind>1.5;
      float fall=t*strand.y;
      float ripple=wave*1.35+6.*a+fall*4.;
      float r=(veil?.33:.79)*spread;
      r+=t*(.09+.13*sin(ripple*.72));
      a+=t*(.53*sin(wave*.65+a)-.45);
      vec2 radial=vec2(cos(a),sin(a));
      vec2 drift=vec2(.46*sin(wave*.48+fall*1.7),.29*cos(wave*.78+fall*1.3));
      p.xz=radial*r+t*(drift+vec2(.37,.04))+.08*t*vec2(sin(ripple),cos(1.43*ripple));
      p.y=.12-fall*(1.+.072*sin(wave+fall));
      float taper=1.-.84*t;
      width=veil ? taper*(.108+.062*cos(ripple*1.45)) : .0125*taper;
      width+=.014*smoothstep(.957,1.,t);
      edge=sin(12.*fall+wave*2.7+a);
    }else if(kind==3.){
      float a=pi*x;
      float petal=cos(10.*a);
      float rim=smoothstep(.54,1.,t);
      float outer=sin(t*1.88);
      float r=outer*(1.+rim*(spread-1.+.039*petal));
      p.xz=r*vec2(cos(a),sin(a));
      p.y=(.84+.13*pulse)*cos(t*1.79)+.088;
      p.y+=rim*(.061*petal+.045*sin(a*5.+wave)+.027*sin(20.*a+wave));
      vec3 n=normalize(vec3(p.x,1.14*cos(t*1.79),p.z));
      vec3 toward=normalize(cameraPosition-(modelMatrix*instanceMatrix[3]).xyz);
      edge=1.-abs(dot(normalize(mat3(instanceMatrix)*n),toward));
    }else if(kind==5.){
      float a=pi*x+.27*wave;
      float r=.176*sin(pi*t)*(.93+.19*cos(a*5.));
      p=vec3(cos(a)*r,.42-.82*t,sin(a)*r);
      edge=.5+.5*sin(pi*x*5.+wave*.47);
    }else{
      // Small beads follow the same breathing rhythm as the bell.
      float a=strand.x+wave*.18;
      p=vec3(.69*cos(a),-.19*strand.y+.12*sin(2.*a+wave),.69*sin(a));
      card=vec2(x,2.*t-1.)*.079;
      edge=.5+.5*sin(a*5.+wave*1.9);
    }
    vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);
    float d=-mv.z;
    float fade=smoothstep(3.,11.,d)*(1.-smoothstep(farLimit*.42,farLimit,d));
    if(kind==1. || kind==2.){
      // Give distant thread filaments subpixel coverage without a giant halo.
      float visible=max(width,.00145*max(0.,d)/size);
      fade*=min(1.,.24+width/visible);
      card.x=x*visible;
    }
    mv.xy+=size*card;
    pigment=vec4(hue,pulse,strength*fade,wave);
    gl_Position=projectionMatrix*mv;
  }
`

const fragment=varyings+`
  // Fine gold piping is filtered in surface space, avoiding flickering
  // look-alike details on the far side of the highway.
  float wire(float v,float width){
    float px=max(.0005,fwidth(v));
    return (1.-smoothstep(width-px*.5,width+px*.5,abs(v)))*min(1.,width*2.5/px);
  }
  void main(){
    float t=coord.y, x=coord.x;
    float glow=pigment.y, phase=pigment.w;
    vec3 ice=vec3(.027,.91,1.);
    vec3 violet=vec3(.53,.108,1.);
    vec3 gold=vec3(1.,.52,.092);
    vec3 silk=mix(ice,violet,.09+.77*pigment.x);
    vec3 pearl=mix(vec3(.29,1.,.86),vec3(.78,.45,1.),pigment.x);
    vec3 light;
    float alpha=0.;
    // The part ID is constant across the triangle. Perspective interpolation
    // can otherwise turn a halo (4) into the opaque jewel on some mobile GPUs.
    if(kind<.5 || kind==4. || kind>5.5){
      vec2 q=vec2(x,2.*t-1.);
      float r=dot(q,q);
      if(kind<.5){
        light=silk*(.115+.038*glow)*exp(-4.84*r);
      }else if(kind<5.){
        light=gold*(.45+.23*glow)*exp(-6.3*r);
        light+=gold*.33*exp(-abs(q.y)*49.-abs(x)*3.3);
      }else{
        light=(.23+.72*edge)*(gold*exp(-5.*r)+vec3(1.,.88,.5)*exp(-27.*r));
      }
      light*=1.-smoothstep(.64,1.,r);
    }else if(kind<=2.){
      float f=1.-x*x;
      float w=smoothstep(.86,1.,edge);
      float fade=1.-smoothstep(.76,1.,t);
      vec3 tip=mix(pearl,gold,smoothstep(.8,1.,t));
      if(kind<1.5){
        light=f*tip*((.5+w*.54)*(.2+.8*fade)+.85*smoothstep(.956,1.,t));
      }else{
        float curl=.43+.31*cos(x*9.+edge*3.);
        light=(silk*curl+pearl*.24*w)*f*fade*.91;
        light+=gold*.43*wire(x-.54*edge,.043)*fade;
        alpha=f*fade*.23;
      }
    }else if(kind<3.5){
      float a=x*31.4159265;
      float rib=abs(sin(a*.5));
      float petals=cos(a);
      float tips=wire(t-.978,.014)+.52*wire(t-.91,.008);
      float arch=wire(t-.74-.108*petals,.009);
      float leaf=wire(rib-.43*sin(t*4.15),.041);
      float vein=wire(rib,.023);
      float lace=wire(t-.53-.13*cos(a*2.),.006);
      float pearlDot=wire(t-.743,.025)*wire(rib-.59,.115);
      float ray=.5+.5*sin(16.*t-phase*2.);
      float fresnel=edge*edge*edge;
      light=silk*(.057+.09*ray+.24*fresnel+.13*petals*petals);
      light+=pearl*(.37*leaf+.63*vein+.28*lace+.93*tips+.17*ray*ray);
      light+=gold*(.59*arch+.86*pearlDot);
      light+=vec3(.35,.76,.83)*fresnel*fresnel*.43;
      alpha=.32+.3*fresnel;
      if(!gl_FrontFacing){light*=.29;alpha*=.37;}
    }else{
      float gem=1.-abs(t-.42);
      light=gold*(.75+edge*.72)+vec3(1.,.91,.54)*pow(gem,6.);
      alpha=.76;
    }
    gl_FragColor=vec4(light,alpha)*pigment.z;
  }
`

function apparition(scene,u){
  const count=178
  const g=new T.BufferGeometry()
  const positions=new Float32Array(count*3)
  for(let i=0;i<count;i++){
    positions[i*3]=(i%2===0?1:-1)*(2.2+16*random(i*37))
    positions[i*3+1]=.9+18*random(i*67+23)
    positions[i*3+2]=92*random(i*119+41)
  }
  g.setAttribute('position',new T.BufferAttribute(positions,3))
  const material=new T.ShaderMaterial({
    uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      uniform float clock,strength,station;
      uniform vec2 resolution;
      varying vec4 mote;
      void main(){
        float phase=clock*.83+position.z*7.;
        vec3 p=position;
        p.x+=.62*sin(phase)+.27*cos(phase*1.31);
        p.y+=.86*cos(phase*.66)+.2*sin(phase*1.28);
        p.z=6.-mod(p.z-station,92.);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float d=-mv.z;
        float brightness=.24+.72*pow(.5+.5*sin(phase*2.),3.);
        mote=vec4(mix(vec3(.048,.89,.95),vec3(1.,.64,.21),step(.31,sin(position.x*71.))),
          brightness*strength*smoothstep(1.,8.,d)*(1.-smoothstep(42.,87.,d)));
        gl_PointSize=clamp(.19*resolution.y/max(1.,d),1.,15.);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec4 mote;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=dot(p,p);
        float glint=.42*exp(-4.*r)+.76*exp(-21.*r);
        gl_FragColor=vec4(mote.rgb,mote.a*glint);
      }`
  })
  const dust=new T.Points(g,material)
  dust.frustumCulled=false
  dust.renderOrder=-2
  scene.add(dust)
  return dust
}

function random(n){
  let x=Math.imul(n^(n>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return ((x^(x>>>16))>>>0)/4294967296
}

export function makeWraiths(scene,u,at,compact=false){
  const uniforms={
    clock:u.clock, resolution:u.resolution, strength:{value:0},
    farLimit:{value:186},station:{value:0}
  }
  const material=new T.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor
  })
  function school(low){
    const mesh=new T.InstancedMesh(medusa(low),material,12)
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.renderOrder=low?-5:-4
    scene.add(mesh)
    return mesh
  }
  const spirits=school(false),distant=school(true),batches=[spirits,distant]
  let near=44
  const dust=apparition(scene,uniforms)
  const anchor=new T.Object3D()
  let time=0
  function place(d,x,h,r,seed){
    if(d< -6||d>uniforms.farLimit.value+6||spirits.count+distant.count>=12)return
    const a=seed+time*.49
    at(d+.97*Math.sin(a),x+.77*Math.cos(a*.81),anchor.position)
    anchor.position.y+=h+.57*Math.sin(a*1.48)+.09*r*Math.sin(time*(1.46+.128*r)+r*7.451)
    anchor.rotation.set(.16*Math.sin(a),seed+time*.079,.174*Math.cos(a*1.31),'YXZ')
    anchor.scale.setScalar(r)
    anchor.updateMatrix()
    const pool=d>near+6*r?distant:spirits
    pool.setMatrixAt(pool.count++,anchor.matrix)
  }
  return function update(player,strength,eco,menu){
    const s=player.s
    time=u.clock.value
    spirits.visible=distant.visible=dust.visible=strength>.002
    if(!spirits.visible)return
    uniforms.strength.value=strength
    uniforms.farLimit.value=eco?139:186
    uniforms.station.value=s%92
    dust.geometry.setDrawRange(0,eco?87:178)
    near=eco?21:44
    spirits.count=distant.count=0
    if(menu){
      const portrait=u.aspect.value<.94
      place(95,-8,13,4.12,3)
      place(59,7.8,8.5,1.42,8)
      place(43,portrait?-3:1.9,8.4,1.97,4)
      place(28,portrait?8.5:12.3,7.12,3.18,1)
    }else{
      for(let i=Math.ceil((s+194)/46);i>=Math.floor((s-23)/46);i--){
        const d=i*46+random(i*112+7)*15-s
        const side=i%2===0?1:-1
        const r=random(i*91+2)
        const center=i%5===3
        const x=side*(center?2:9.6+r*4.1)
        const height=center?17.8:8.4+random(i*756)*5.3
        if(!eco && r>.44)place(d+8,x-side*4.6,height+4.4,1.16+r*.68,i*2.79)
        place(d,x,height,center?4.71:2.32+r*1.42,i*4.76+.15)
      }
    }
    for(const pool of batches){
      pool.visible=pool.count>0
      if(!pool.visible)continue
      const matrix=pool.instanceMatrix
      if(compact){
        // place() rewrites every active row; the unrendered tail is not
        // needed, even if several updates happen before a draw.
        matrix.clearUpdateRanges()
        matrix.addUpdateRange(0,pool.count*matrix.itemSize)
      }
      matrix.needsUpdate=true
    }
  }
}
