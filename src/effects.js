import * as T from 'three'

// One fixed pool each for the exhaust plumes, embers, and peripheral streaks.
// A quad's X runs across the effect and Y runs downstream. The third component
// identifies the layer in the plume shader. All motion happens on the GPU.
function ribbons(scene, uniforms, layers, capacity, vertex, fragment, order, overlay = false) {
  const geo = new T.InstancedBufferGeometry()
  const positions = [], indices = []
  for (let layer = 0; layer < layers.length; layer++) {
    const n = layers[layer]
    for (let i = 0; i <= n; i++) {
      const k = positions.length / 3
      positions.push(-1, i / n, layer, 1, i / n, layer)
      if (i < n) indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  // Deterministic phase offsets. No per-frame particle allocation or uploads.
  let seed = 267911
  const scatter = Float32Array.from({ length: capacity * 4 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  })
  geo.setAttribute('scatter', new T.InstancedBufferAttribute(scatter, 4))
  geo.instanceCount = capacity
  const mesh = new T.Mesh(geo, new T.ShaderMaterial({
    uniforms,
    vertexShader: shared + 'attribute vec4 scatter;\n' + vertex,
    fragmentShader: shared + fragment,
    transparent: true, depthWrite: false, depthTest: !overlay,
    side: T.DoubleSide, forceSinglePass: true,
    // Premultiplied light. Zero-alpha fragments add glow, opaque fragments
    // preserve the flame's blue-to-orange gradient against bright lane paint.
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor
  }))
  mesh.renderOrder = order
  mesh.frustumCulled = false
  mesh.visible = false
  scene.add(mesh)
  return mesh
}

const accents=new Map([['bubbles',1],['butterflies',2],['hearts',3],['stars',4]])

const shared = `
  uniform vec3 pipes[4], nitroColor;
  uniform int pipeCount, nitroShape;
  uniform float nitroTint, pipeSide, pipeWake;
  // +Z is the standard rear outlet; a side outlet rotates its local wake
  // (including the ground reflection and particles) about the actual tip.
  vec3 orientJet(vec3 p, vec3 tip){
    if(pipeSide!=0.){
      vec2 d=p.xz-tip.xz;
      // Start normal to the sill; bend only downstream of the mouth.
      // Half-angle parametrization rotates the cross section without
      // scaling it or adding trig, particles or another render pass.
      float k=pipeWake*smoothstep(.02,.78,d.y);
      vec2 cs=vec2(1.-k*k,2.*k)/(1.+k*k);
      p.xz=tip.xz+vec2(pipeSide*cs.x*d.y+cs.y*d.x,
                         cs.y*d.y-pipeSide*cs.x*d.x);
    }
    return p;
  }
  vec3 boostHue(){
    float peak=max(nitroColor.r,max(nitroColor.g,nitroColor.b));
    return nitroColor*(.80/max(.52,peak))+.025;
  }
  uniform float power, speed, clock, travel, road, depthMix, grounded, afterburn, surge, tech, ignition;
  uniform float emissionAge, particleAge, particleRelease;
  varying vec2 uvFx;
`

const jetVertex = `
  varying vec2 layerSeed;
  varying float frontier;
  void classicJet(){
    float x=position.x, t=position.y;
    uvFx=position.xy;
    frontier=1.;
    vec3 tip=pipes[gl_InstanceID];
    vec3 p=tip;
    float phase=scatter.x*6.283;
    layerSeed=vec2(position.z,phase);
    float pulse=.95+.074*sin(clock*34.+phase)+.055*cos(clock*47.-phase);
    float reach=(.22+1.66*power)*pulse*(1.+.69*afterburn+.49*surge);
    if(position.z<.5){
      // Soft, broken reflections lie on the road and move under the jets.
      p.x+=x*(.46+.33*surge)*grounded;
      p.y=.022;
      p.z+=(t*3.3-.62)*(.45+.55*power);
    }else if(position.z<1.5){
      // A soft halo over the nozzle and rear valance.
      p+=vec3(.39*x,.36*(2.*t-1.),.065)*(1.+surge*.7);
    }else{
      float w=15.*t-clock*30.+phase;
      p.x+=x*(.225+.13*t)*(1.+.63*afterburn)+t*(.026*sin(w)+.046*sin(.53*w));
      p.y+=t*(.042+.037*cos(w)+.23*afterburn)+.017;
      p.z+=t*reach+.014;
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(orientJet(p,tip),1.);
  }
  vec3 jetCenter(vec3 tip,float t,float reach,float phase){
    float wave=sin(clock*19.-t*12.+phase);
    float ripple=sin(clock*31.-t*23.+phase*.71);
    return tip+vec3(t*(.031*wave+.013*ripple),
      .009+t*(.091+.091*afterburn+.036*wave),
      .012+t*reach*(.982+.018*wave));
  }
  void main(){
    if(tech<.5){classicJet();return;}
    float x=position.x,t=position.y,phase=scatter.x*6.283;
    uvFx=position.xy;
    layerSeed=vec2(position.z,phase);
    frontier=1.;
    vec3 tip=pipes[gl_InstanceID],p=tip;
    // Finite gas propagation, not a fully formed ribbon suddenly appearing.
    // Evaluate the shader at its actual downstream coordinate, so growing
    // the front never compresses the hot-to-cold pressure core.
    float travel=.015+emissionAge*14.;
    if(position.z<.5){
      float reach=2.7*(.48+.52*power);
      frontier=min(1.,travel/reach);
      t*=frontier;uvFx.y=t;
      p.x+=x*(.31+.12*surge)*grounded;
      p.y=.022;
      p.z+=.012+t*reach;
    }else if(position.z<1.5){
      p+=vec3(.29*x,.25*(2.*t-1.),.048)*(1.+.32*ignition);
    }else{
      float reach=(.22+1.48*power)*(1.+.39*afterburn+.22*surge+.30*ignition);
      frontier=min(1.,travel/max(.10,reach));
      t*=frontier;uvFx.y=t;
      p=jetCenter(tip,t,reach,phase);
      vec3 center=orientJet(p,tip);
      vec3 ahead=orientJet(jetCenter(tip,t+.012,reach,phase),tip);
      vec4 eye=modelViewMatrix*vec4(center,1.);
      vec3 tangent=(modelViewMatrix*vec4(ahead-center,0.)).xyz;
      // Billboard the local cross-section along the curved jet axis, not
      // the entire jet. A side-on chase camera still sees a volume. No extra
      // layer, texture, pass or per-frame particle buffer is required.
      vec3 across=cross(tangent,-eye.xyz);
      if(dot(across,across)<1.e-10)across=cross(tangent,vec3(0.,1.,0.));
      if(dot(across,across)<1.e-10)across=vec3(1.,0.,0.);
      float width=mix(.218,.162,abs(pipeSide))+.16*t;
      eye.xyz+=normalize(across)*x*width;
      gl_Position=projectionMatrix*eye;
      return;
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(orientJet(p,tip),1.);
  }
`

const jetFragment = `
  varying vec2 layerSeed;
  varying float frontier;
  void classicJet(){
    float x=uvFx.x, t=uvFx.y, seed=layerSeed.y;
    vec3 blue=vec3(.038,.42,1.);
    vec3 orange=mix(vec3(1.,.235,.028),vec3(.06,1.,.72),depthMix);
    if(layerSeed.x<.5){
      float wet=.66+.16*sin(71.*t+road)+.17*sin(143.*t+seed+8.*x+road);
      float a=exp(-x*x*4.5-6.*(t-.42)*(t-.42))*smoothstep(0.,.21,t)*(1.-smoothstep(.59,1.,t));
      gl_FragColor=vec4(mix(blue,orange,smoothstep(.22,.62,t))*a*wet*power*.64*grounded,0.);
    }else if(layerSeed.x<1.5){
      vec2 d=vec2(x,2.*t-1.);
      gl_FragColor=vec4(blue*exp(-dot(d,d)*5.5)*power*.63,0.);
    }else{
      // Moving shock diamonds inside a turbulent, tapered shear layer.
      float wake=clock*29.-t*18.+seed;
      float detail=sin(wake+6.*x)+.52*cos(1.81*wake-13.*x);
      float diamonds=.5+.5*cos(t*34.+seed+clock*3.);
      float shape=.29+.18*sin(3.9*t)-.22*t*t;
      float shell=max(.012,shape*(1.+.22*detail+.13*diamonds));
      float dist=abs(x+t*.052*sin(2.5*wake));
      float fade=1.-smoothstep(.62,1.,t);
      float flame=(1.-smoothstep(shell*.49,shell*1.17+.018,dist))*fade;
      float core=(1.-smoothstep(.0,.68*shell+.005,dist))*(1.-smoothstep(.18,.79,t));
      float heat=smoothstep(.19,.62,t+.09*detail+.13*dist);
      vec3 arc=mix(vec3(.016,.68,1.),mix(vec3(1.,.36,.018),vec3(.045,1.,.68),depthMix),heat);
      vec3 color=arc*flame+vec3(.98,1.,1.)*core*(.65+.78*diamonds);
      color+=mix(blue,orange,heat)*exp(-5.*x*x)*fade*.37;
      color+=afterburn*(.38*arc*flame+vec3(.39,.92,1.)*core+.22*blue*exp(-3.*x*x)*fade);
      // A violet outer cone separates the launch flames from the hot core.
      float corona=exp(-19.*abs(dist-shell*.93))*fade;
      color+=surge*(vec3(.61,.07,.87)*corona+vec3(.26,.65,.87)*core);
      gl_FragColor=vec4(color*power,flame*power*.92);
    }
  }
  void main(){
    // Preserve the established short shift flame and reduced-motion cue.
    if(tech<.5){classicJet();return;}
    float x=uvFx.x,t=uvFx.y;
    vec3 blue=vec3(.037,.48,.86);
    vec3 copper=mix(vec3(.81,.29,.067),vec3(.055,.81,.56),depthMix);
    vec3 coreColor=vec3(.69,.94,1.);
    if(nitroTint>.5){
      vec3 hue=boostHue();
      blue=hue;
      copper=hue*.54;
      coreColor=mix(vec3(.77,.85,.91),hue,.53);
    }
    if(layerSeed.x<.5){
      // A local, depth-tested road reflection, not animated screen stripes.
      float across=1.-smoothstep(.06,1.,abs(x));
      float brush=smoothstep(.02,.23,t)*(1.-smoothstep(.38,1.,t));
      gl_FragColor=vec4(mix(blue,copper,t*.72)*across*across*brush*power*grounded*.36,0.);
    }else if(layerSeed.x<1.5){
      vec2 d=vec2(x,2.*t-1.);
      float lens=max(0.,1.-dot(d,d));
      gl_FragColor=vec4(blue*lens*lens*lens*power*(.35+.10*ignition),0.);
    }else{
      // The bright pressure core is short and partially transparent; a
      // slower convecting wake opens into the less saturated outer gas.
      float wave=sin(clock*19.-t*12.+layerSeed.y);
      float detail=sin(clock*31.-t*23.+layerSeed.y*.71+x*7.);
      float dist=abs(x+t*.055*wave);
      float diamonds=.5+.5*cos(t*36.-clock*4.+layerSeed.y);
      float radius=(.265+.36*t-.49*t*t)*(1.+t*(.09*wave+.06*detail));
      float aa=clamp(fwidth(dist)*.7,.015,.20);
      float fade=1.-smoothstep(.45,1.,t);
      float body=(1.-smoothstep(radius*.36,radius+aa,dist))*fade;
      float core=(1.-smoothstep(0.,radius*(.37+.08*diamonds)+aa,dist))*(1.-smoothstep(.10,.59,t));
      float veil=(1.-smoothstep(.10,radius*1.85+aa,dist))*fade;
      vec3 arc=mix(blue,copper,smoothstep(.32,.91,t+.06*wave));
      vec3 hull=mix(arc,vec3(.19,.28,.66),min(.32,.23*surge));
      vec3 light=hull*(.55*body+.16*veil)+coreColor*core*(.75+.17*diamonds+.21*ignition);
      gl_FragColor=vec4(light*power,body*power*.36);
    }
    // A soft leading edge belongs to the travelling gas, and fade its
    // premultiplied light as well as alpha when the camera intersects it.
    if(frontier<.999)gl_FragColor*=1.-smoothstep(max(0.,frontier-.09),frontier,t);
    if(layerSeed.x>.5&&layerSeed.x<1.5)gl_FragColor*=smoothstep(0.,.035,emissionAge);
    gl_FragColor*=smoothstep(.42,1.35,1./gl_FragCoord.w);
  }
`

const sparkVertex = `
  varying vec3 tint;
  void ornament(){
    vec2 quad=vec2(position.x,2.*position.y-1.);
    float rate=1.19+.57*scatter.w;
    float t=fract(scatter.x+clock*rate);
    float age=t/rate;
    // A random phase alone would populate the entire wake on the first
    // activation. Only a particle born in this emission may be visible.
    if(age>particleAge||age<particleRelease){gl_Position=vec4(2.,2.,2.,1.);tint=vec3(0.);return;}
    vec3 tip=pipes[gl_InstanceID%pipeCount],p=tip;
    float loft=nitroShape==1 ? .40 : nitroShape==2 ? .27 : .11;
    p.x+=(scatter.y-.5)*t*(.75+.45*t);
    p.y+=.012+t*(loft+.29*scatter.z)-.13*t*t;
    p.z+=.012+t*(2.03+.36*scatter.z);
    vec4 center=modelViewMatrix*vec4(orientJet(p,tip),1.);
    float eye=-center.z;
    uvFx=quad;
    vec3 hue=nitroShape==1?vec3(.24,.72,1.):
      nitroShape==2?vec3(.63,.39,.91):nitroShape==3?vec3(.96,.27,.54):vec3(1.,.79,.32);
    if(nitroTint>.5)hue=mix(vec3(.32),boostHue(),.78);
    tint=hue*power*smoothstep(.015,.22,power)*(.79+.23*scatter.y)*smoothstep(.015,.18,t)*(1.-smoothstep(.55,1.,t));
    // Keep near-plane intersections and close-ups from expanding into a
    // screen splash. These quads still share the car's actual depth.
    if(eye<.42){gl_Position=vec4(2.,2.,2.,1.);return;}
    float size=min(.169+.053*scatter.z,eye*.024)*( .25+.75*smoothstep(.0,.19,t));
    tint*=smoothstep(.006,.014,size/eye)*smoothstep(.42,.85,eye);
    if(nitroShape==2)quad.x*=.76+.23*sin(clock*15.+scatter.x*6.283);
    center.xy+=quad*size;
    gl_Position=projectionMatrix*center;
  }
  void main(){
    if(nitroShape>0){ornament();return;}
    float rate=2.5+floor(scatter.w*4.)*.5;
    float t=fract(scatter.x+clock*rate);
    float path=t+position.y*(.033+.092*scatter.z);
    if(tech>.5){
      float age=t/rate;
      if(age>particleAge||age<particleRelease){gl_Position=vec4(2.,2.,2.,1.);tint=vec3(0.);return;}
      // The trailing vertex cannot get ahead of an emitted particle.
      // Its position is age-driven, not scaled by declining motor power.
      path=max(0.,t-(1.-position.y)*(.033+.092*scatter.z));
    }
    vec3 tip=pipes[gl_InstanceID%pipeCount];
    vec3 p=tip;
    p.x+=path*(scatter.y-.5)*1.44+position.x*(.011+.016*scatter.w);
    p.y+=path*(.06+.88*scatter.z)-.52*path*path;
    p.z+=tech>.5?.012+path*(2.17+.38*scatter.z):(.59+path*2.7)*power*(1.+.62*afterburn);
    uvFx=position.xy;
    tint=mix(vec3(1.,.28,.028),vec3(1.,.83,.41),scatter.y);
    tint=mix(tint,vec3(.13,1.,.88),depthMix);
    tint=mix(tint,mix(vec3(.13,.96,1.),vec3(.96,.27,1.),scatter.z),surge);
    if(nitroTint>.5)tint=mix(tint,boostHue(),.72);
    tint*=power*smoothstep(.02,tech>.5?.22:.26,t)*(1.-smoothstep(.43,1.,t))*(1.-.26*tech);
    if(tech>.5)tint*=smoothstep(.015,.22,power);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(orientJet(p,tip),1.);
  }
`

const rushVertex = `
  varying vec3 tint;
  void main(){
    vec2 aspect=vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.);
    vec2 center=clamp(-projectionMatrix[2].xy,vec2(-.2,-.08),vec2(.2,.26));
    // Draw only at the sides. Starting closer to the frame edge leaves signs,
    // the crest of the next bend and the vanishing point clear.
    float side=gl_InstanceID%2==0 ? -1. : 1.;
    vec2 edge=vec2(side,(scatter.y-.5)*2.24);
    float t=fract(travel*(1.+floor(scatter.z*3.)*.25)+scatter.x);
    vec2 axis=edge-center;
    vec2 lateral=normalize(vec2(-axis.y,axis.x*aspect.x))/aspect;
    float size=.026+.125*scatter.z;
    float radius=.69+t*t*.68+size*position.y;
    float width=(.0015+.0045*scatter.w)*min(1.,aspect.x);
    vec2 clip=center+axis*radius+lateral*position.x*width;
    gl_Position=vec4(clip,0.,1.);
    uvFx=position.xy;
    vec3 hue=side>0. ? vec3(.2,.84,1.) : vec3(1.,.31,.66);
    tint=mix(hue,vec3(.90,.96,1.),.14+.24*scatter.w);
    tint=mix(tint,vec3(.14,.81,1.),depthMix*.68);
    tint*=smoothstep(.12,.48,t)*(.34+.66*scatter.w)*speed;
  }
`

const streakFragment = `
  varying vec3 tint;
  void main(){
    float x=uvFx.x, t=uvFx.y;
    float mask=(1.-x*x);
    mask*=mask;
    mask*=smoothstep(0.,.61,t)*(1.-smoothstep(.78,1.,t));
    gl_FragColor=vec4(tint*mask,0.);
  }
`

const emberFragment=streakFragment.replace('void main(){','void emberStreak(){')+`
  float glyph(vec2 p){
    vec2 a=abs(p);
    if(nitroShape==1)return abs(length(p)-.60)-.085;
    if(nitroShape==2){
      vec2 q=vec2(a.x,p.y);
      float fore=length((q-vec2(.36,.20))*vec2(1.05,1.21))-.36;
      float hind=length((q-vec2(.29,-.29))*vec2(1.37,1.19))-.29;
      return min(min(fore,hind),max(a.x-.075,a.y-.46));
    }
    if(nitroShape==3){
      float top=length(vec2(a.x-.255,p.y-.25))-.342;
      float point=max(p.y-.20,max(-p.y-.69,a.x-(p.y+.69)*.59));
      return min(top,point);
    }
    // A concave four-point light glint, not a screen-facing hard cross.
    return max(a.x,a.y)+2.78*min(a.x,a.y)-.77;
  }
  void main(){
    if(nitroShape==0){emberStreak();return;}
    float d=glyph(uvFx);
    float aa=clamp(fwidth(d)*.62,.023,.20);
    float mask=1.-smoothstep(-aa,aa,d);
    if(nitroShape==1){
      float bead=length(uvFx-vec2(-.26,.37));
      mask=max(mask,.78*(1.-smoothstep(.085,.20,bead)));
    }
    gl_FragColor=vec4(tint*mask,0.);
  }
`

export function makeEffects(scene, rival = false) {
  const uniforms = {
    pipes: { value: Array.from({ length: 4 }, () => new T.Vector3()) },
    pipeSide:{value:0}, pipeWake:{value:0}, nitroTint:{value:0}, nitroColor:{value:new T.Color()}, nitroShape:{value:0},
    surge:{value:0},afterburn: {value:0}, pipeCount: { value: 1 }, power: { value: 0 }, speed: { value: 0 }, tech:{value:0},ignition:{value:0},
    depthMix: { value: 0 }, grounded: { value: 1 },
    clock: { value: 0 }, travel: { value: 0 }, road: { value: 0 },
    emissionAge:{value:0},particleAge:{value:0},particleRelease:{value:0}
  }
  const plumes = ribbons(scene, uniforms, [1, 1, 16], 4, jetVertex, jetFragment, 3)
  const embers = ribbons(scene, uniforms, [1], 48, sparkVertex, emberFragment, 4)
  const rush = rival ? null : ribbons(scene, uniforms, [1], 20, rushVertex, streakFragment, 5, true)
  const suspension = new T.Euler()

  // Brief lift and shift flames use the same nozzles as boost. These run
  // from vehicle state, so muting the speakers never disables the effect.
  let previous=null,previousHero=null,previousEmitters=null,previousPreview=false
  let charge=0,gear=0,cut=0,flame=0,priorBoost=0,lastTint=-1
  let emissionAge=0,particleAge=0,particleRelease=0
  function clearEmission(){
    emissionAge=particleAge=particleRelease=0
    uniforms.emissionAge.value=uniforms.particleAge.value=uniforms.particleRelease.value=0
  }
  function retire(){
    clearEmission()
    charge=cut=flame=priorBoost=gear=0
    previous=previousHero=previousEmitters=null
    uniforms.ignition.value=uniforms.tech.value=uniforms.power.value=0
    plumes.visible=embers.visible=false
    if(rush)rush.visible=false
  }
  function update(hero, player, dt, fp, reduced, menu, eco, submerged = 0, preview = false, visualBoost = player.nitro, reset = false, suppress = false) {
    dt=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0
    const emitters=hero.userData.exhaust
    const count=Math.min(4,emitters?.length||0)
    const changed=reset||previous!==player||previousHero!==hero||previousEmitters!==emitters||previousPreview!==preview
    if(changed)retire()
    const load=player.boost||0
    if(reduced||menu||fp||suppress||player.airborne||changed){
      charge=flame=0
      cut=0
    }else{
      const changed=gear&&player.gear>gear
      if(!cut&&charge>.49&&(changed||charge-load>.36&&player.rpm>4000)){
        flame=.136
        cut=.17
      }
      cut=Math.max(0,cut-dt)
      charge=Math.max(load,charge-dt*3)
    }
    const boost=player.nitro||0,power=Math.max(boost,flame*1.95)
    const tech=!reduced&&(!menu||preview&&player.nitroDemo)&&!fp&&!suppress&&boost>.015&&boost===power
    uniforms.tech.value=+tech
    // Read a physical rise as well as the lagging lens cue. A view change
    // can reset the cue during sustained boost; that must not ignite again.
    const rise=tech&&!changed?(boost-priorBoost)/Math.max(.004,dt):0
    uniforms.ignition.value=T.MathUtils.clamp(Math.min((boost-(visualBoost||0))*1.65,rise*.13),0,1)
    priorBoost=boost
    previous=player
    previousHero=hero
    previousEmitters=emitters
    previousPreview=preview
    gear=player.gear
    flame=Math.max(0,flame-dt)
    const city=player.azimuth!=null
    uniforms.afterburn.value=city&&!reduced?power:0
    uniforms.surge.value=player.adrenaline&&!reduced?power*(1+.72*(player.afterglow||0)):0
    const firing = (!menu || preview) && !fp && !suppress && power > .015 && count > 0
    plumes.visible = firing
    if(tech&&firing){
      // Ages are bounded to the longest possible lifetime. Start from the
      // pipe on every new owner/visible boost. After a drop below the spark
      // threshold no new particles are born; existing gas keeps travelling.
      emissionAge=Math.min(1,emissionAge+dt)
      if(power>.22||particleAge>0){
        particleAge=Math.min(1,particleAge+dt)
        particleRelease=power>.22?0:Math.min(1,particleRelease+dt)
      }
      uniforms.emissionAge.value=emissionAge
      uniforms.particleAge.value=particleAge
      uniforms.particleRelease.value=particleRelease
    }else clearEmission()
    embers.visible=firing&&!reduced&&(power>.22||tech&&particleAge>0&&particleRelease<1)
    // Cosmetics follow the validated displayed driver, including peers and films.
    // Neutral-rev overrun never takes this branch.
    const look=tech&&firing?(rival?hero.userData.remoteNitroLook:hero.userData.nitroLook):null
    const ink=look?.color
    const tint=Number.isInteger(ink)&&ink>=0&&ink<=0xffffff
    uniforms.nitroTint.value=+tint
    if(tint&&ink!==lastTint){
      uniforms.nitroColor.value.setHex(ink)
      lastTint=ink
    }
    const shape=embers.visible?(accents.get(look?.effect)??0):0
    uniforms.nitroShape.value=shape
    if(rush){
      const active=!menu&&!reduced&&!suppress
      const speed=active?T.MathUtils.smoothstep(player.v,city?15:26,city?49:65):0
      // Keep the normal sparse peripheral airflow. The jet and the
      // existing damped camera give boost feedback, not full-frame lines.
      rush.visible=active&&speed>.035
      if(rush.visible){
        rush.geometry.instanceCount=eco?12:20
        uniforms.speed.value=.12*speed
        uniforms.travel.value=(uniforms.travel.value+dt*(.41+player.v*(city?.024:.014)))%4
      }
    }
    if (menu && !firing) return

    uniforms.power.value = power
    uniforms.depthMix.value = submerged
    uniforms.grounded.value = 1 - T.MathUtils.smoothstep(city?player.airY:hero.position.y, 0, .24)
    uniforms.clock.value += dt * (reduced ? .36 : 1)
    uniforms.road.value = (player.s * 23) % (2 * Math.PI)
    embers.geometry.instanceCount = shape ? (eco ? 6 : 12) : tech ? (eco ? 8 : 24) : (eco ? 20 : 48)
    if (!firing) return

    uniforms.pipeCount.value = plumes.geometry.instanceCount = count
    uniforms.pipeSide.value = hero.userData.exhaustSide===1?1:hero.userData.exhaustSide===-1?-1:0
    if(uniforms.pipeSide.value){
      // In City, v is the speed magnitude even when reversing or sliding
      // sideways. Project the interpolated world velocity onto the car.
      const forward=city&&Number.isFinite(player.mx)&&Number.isFinite(player.mz)?
        player.mx*Math.sin(player.azimuth)-player.mz*Math.cos(player.azimuth):player.v||0
      // Small resting rake; signed airflow adds progressive rearward sweep.
      uniforms.pipeWake.value=.085+.71*forward/(14+Math.abs(forward))
    }else uniforms.pipeWake.value=0
    attach(hero,player)
  }
  function attach(hero,player){
    if(!plumes.visible)return
    const emitters=hero.userData.exhaust,body=hero.children[0]
    const count=Math.min(4,emitters?.length||0)
    suspension.set(player.pitch||0,0,player.roll||0)
    for(let i=0;i<count;i++){
      const tip=uniforms.pipes.value[i].fromArray(emitters[i])
      tip.y-=.347
      // The visible car body can have an interpolated flight/support pose.
      // Use that exact transform rather than reconstructing the solver's
      // pitch and roll. A pose-only reattach must never advance a particle.
      if(body)tip.applyQuaternion(body.quaternion).add(body.position)
      else{tip.applyEuler(suspension);tip.y+=.347}
    }
    plumes.position.copy(hero.position)
    plumes.quaternion.copy(hero.quaternion)
    embers.position.copy(hero.position)
    embers.quaternion.copy(hero.quaternion)
    plumes.updateMatrixWorld(true)
    embers.updateMatrixWorld(true)
  }
  return {update,attach,retire,shaderMeshes:rush?[rush,plumes,embers]:[]}
}
