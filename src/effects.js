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

const shared = `
  uniform vec3 pipes[4];
  uniform int pipeCount;
  uniform float power, speed, clock, travel, road, depthMix, grounded, afterburn, surge;
  varying vec2 uvFx;
`

const jetVertex = `
  varying vec2 layerSeed;
  void main(){
    float x=position.x, t=position.y;
    uvFx=position.xy;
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
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`

const jetFragment = `
  varying vec2 layerSeed;
  void main(){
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
`

const sparkVertex = `
  varying vec3 tint;
  void main(){
    float t=fract(scatter.x+clock*(2.5+floor(scatter.w*4.)*.5));
    float path=t+position.y*(.033+.092*scatter.z);
    vec3 tip=pipes[gl_InstanceID%pipeCount];
    vec3 p=tip;
    p.x+=path*(scatter.y-.5)*1.44+position.x*(.011+.016*scatter.w);
    p.y+=path*(.06+.88*scatter.z)-.52*path*path;
    p.z+=(.59+path*2.7)*power*(1.+.62*afterburn);
    uvFx=position.xy;
    tint=mix(vec3(1.,.28,.028),vec3(1.,.83,.41),scatter.y);
    tint=mix(tint,vec3(.13,1.,.88),depthMix);
    tint=mix(tint,mix(vec3(.13,.96,1.),vec3(.96,.27,1.),scatter.z),surge);
    tint*=power*smoothstep(.02,.26,t)*(1.-smoothstep(.43,1.,t));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`

const rushVertex = `
  uniform float rushBoost;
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
    float size=(.026+.125*scatter.z)*(1.+1.06*rushBoost);
    float radius=.69+t*t*.68+size*position.y;
    float width=(.0015+.0045*scatter.w)*min(1.,aspect.x)*(1.+.62*rushBoost);
    vec2 clip=center+axis*radius+lateral*position.x*width;
    gl_Position=vec4(clip,0.,1.);
    uvFx=position.xy;
    vec3 hue=side>0. ? vec3(.2,.84,1.) : vec3(1.,.31,.66);
    tint=mix(hue,vec3(.90,.96,1.),.14+.24*scatter.w+.30*rushBoost);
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

export function makeEffects(scene, rival = false) {
  const uniforms = {
    pipes: { value: Array.from({ length: 4 }, () => new T.Vector3()) },
    surge:{value:0},afterburn: {value:0}, pipeCount: { value: 1 }, power: { value: 0 }, speed: { value: 0 }, rushBoost: {value:0},
    depthMix: { value: 0 }, grounded: { value: 1 },
    clock: { value: 0 }, travel: { value: 0 }, road: { value: 0 }
  }
  const plumes = ribbons(scene, uniforms, [1, 1, 16], 4, jetVertex, jetFragment, 3)
  const embers = ribbons(scene, uniforms, [1], 48, sparkVertex, streakFragment, 4)
  const rush = rival ? null : ribbons(scene, uniforms, [1], 80, rushVertex, streakFragment, 5, true)
  const suspension = new T.Euler()

  // Brief lift and shift flames use the same nozzles as boost. These run
  // from vehicle state, so muting the speakers never disables the effect.
  let previous=null,charge=0,gear=0,cut=0,flame=0
  function update(hero, player, dt, fp, reduced, menu, eco, submerged = 0, preview = false, visualBoost = player.nitro) {
    const load=player.boost||0
    if(reduced||menu||fp||player.airborne||previous!==player){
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
    previous=player
    gear=player.gear
    const boost=player.nitro||0,power=Math.max(boost,flame*1.95)
    flame=Math.max(0,flame-dt)
    const city=player.azimuth!=null
    uniforms.afterburn.value=city&&!reduced?power:0
    uniforms.surge.value=player.adrenaline&&!reduced?power*(1+.72*(player.afterglow||0)):0
    const emitters = hero.userData.exhaust
    const count = Math.min(4, emitters?.length || 0)
    const firing = (!menu || preview) && !fp && power > .015 && count > 0
    plumes.visible = firing
    embers.visible = firing && !reduced && power > .22
    if(rush){
      const active=!menu&&!reduced
      const speed=active?T.MathUtils.smoothstep(player.v,city?15:26,city?49:65):0
      const physical=T.MathUtils.clamp(boost,0,1)
      // Let the eased cue fade smoothly to zero inside the old draw gate.
      // It never prolongs a low-speed overlay or increases its quad budget.
      const trail=active?T.MathUtils.clamp(visualBoost||0,0,1)*T.MathUtils.smoothstep(physical,.03,.16):0
      rush.visible=active&&(speed>.035||trail>.03)
      if(rush.visible){
        // Nitro, not a brief exhaust shift flare, adds a denser screen trail.
        // Grow paired left/right streaks as boost arrives; coast and boost
        // both submit fewer quads than the old fixed-density overlay.
        rush.geometry.instanceCount=(eco?12:20)+2*Math.round((eco?20:30)*Math.min(trail,physical))
        uniforms.rushBoost.value=trail
        uniforms.speed.value=.12*speed+(city?.50:.43)*trail
        uniforms.travel.value=(uniforms.travel.value+dt*(.41+player.v*(city?.024:.014)+.59*trail))%4
      }
    }
    if (menu && !firing) return

    uniforms.power.value = power
    uniforms.depthMix.value = submerged
    uniforms.grounded.value = 1 - T.MathUtils.smoothstep(city?player.airY:hero.position.y, 0, .24)
    uniforms.clock.value += dt * (reduced ? .36 : 1)
    uniforms.road.value = (player.s * 23) % (2 * Math.PI)
    embers.geometry.instanceCount = eco ? 20 : 48
    if (!firing) return

    uniforms.pipeCount.value = plumes.geometry.instanceCount = count
    // The coupe body rotates around the axle line. Apply suspension before
    // the shared rigid transform so jets stay attached under acceleration.
    suspension.set(player.pitch, 0, player.roll)
    for (let i = 0; i < count; i++) {
      const tip = uniforms.pipes.value[i].fromArray(emitters[i])
      tip.y -= .347
      tip.applyEuler(suspension)
      tip.y += hero.children[0]?.position.y??.347
    }
    plumes.position.copy(hero.position)
    plumes.quaternion.copy(hero.quaternion)
    embers.position.copy(hero.position)
    embers.quaternion.copy(hero.quaternion)
  }
  return { update }
}
