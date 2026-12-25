import * as T from 'three'
import {coverageGLSL} from '../visibility.js'

// A sculpture garden commissioned by the stations on the expressway. Each
// district has three instruments: the signal crowns, folded wave ribbons and
// crystal relays. Real bass, middle and treble energy drive distinct geometry;
// their silhouettes and materials are still intentional when the radio is off.
// This entire 2.4km layer is one opaque, depth-tested indexed draw, not a
// network of independently animated meshes, emitters, point lights or clocks.
const tau=2*Math.PI
const metal=[0x30294f,0x645d9e,0xb7c9ea,0x201c39]
const warm=[0xffa474,0xff62bd,0x9b75ff],cool=[0x46f9ff,0x65ffd2,0xa0adff]
const stations={
  tower:[86,300,460,716,962,1196,1470,1748,2002,2246],
  ribbon:[160,352,588,844,1082,1318,1594,1854,2114,2324],
  crystal:[36,224,515,652,900,1148,1394,1678,1916,2172]
}
const order=['tower','ribbon','crystal']
// Public design anchors and conservative horizontal motion envelopes also
// serve the spatial proof. Offset is measured from the real driving deck; no
// tuning of route physics or other modes is needed to place these instruments.
export function* basslineKineticAnchors(halfWidth){
  for(const [kindIndex,kind] of order.entries()){
    const offset=[59.6,42.6,36.6][kindIndex],radius=[17,22,17][kindIndex]
    for(const [i,s] of stations[kind].entries()){
      const side=(i+kindIndex)%2?1:-1
      const x=side*(halfWidth+offset+(i%3-1)*3),scale=.92+(i%4)*.06
      yield {kind,s,x,side,scale,radius:radius*scale,i}
    }
  }
}

// Builder stores vertices in each instrument's local frame. Per-vertex station
// anchor and orientation permit cyclic nearest-lap placement in the shader,
// just like the roadside meters, with no dynamic uploads or CPU matrix arrays.
export function buildBasslineKinetic(sampler,halfWidth){
  const positions=[],colors=[],anchors=[],bases=[],signals=[],joints=[],indices=[]
  const color=new T.Color(),origin=new T.Vector3()
  let ax=0,ay=0,az=0,C=1,S=0,scale=1
  let movement=0,bin=0,group=0,hingeX=0,hingeY=0,hingeZ=0,part=0
  function at(mark,y=0,yaw=0){
    const {s,x}=mark
    sampler.point(s,x,origin)
    scale=mark.scale;ax=origin.x;ay=origin.y+y*scale;az=origin.z
    const theta=sampler.heading(s)+yaw
    C=Math.cos(theta);S=Math.sin(theta)
  }
  // Joint origins are mesh-local, quantised to 1/512m once at build.
  // Keep the hinge physically attached when its leaf/fork/hammer moves.
  function joint(code=0,x=0,y=0,z=0){part=code;hingeX=x;hingeY=y;hingeZ=z}
  function mode(kind,frequency=0,bandGroup=0){movement=kind;bin=frequency;group=bandGroup;joint()}
  function v(x,y,z,ink,glow=0,shade=1){
    const q=positions.length/3
    positions.push(x*scale,y*scale,z*scale)
    color.setHex(ink).multiplyScalar(shade)
    colors.push(Math.round(color.r*65535),Math.round(color.g*65535),Math.round(color.b*65535))
    anchors.push(ax,ay,az);bases.push(Math.round(C*32767),Math.round(S*32767))
    signals.push(movement,bin,group,Math.round(glow*255))
    joints.push(Math.round(hingeX*scale*512),Math.round(hingeY*scale*512),Math.round(hingeZ*scale*512),part)
    return q
  }
  const face=(a,b,c)=>indices.push(a,b,c)
  const quad=(a,b,c,d)=>indices.push(a,b,c,a,c,d)
  // Deliberately bevel the plinths rather than using a floating sphere or a
  // glowing billboard. Alternating reflective facets read as ceramic alloy.
  function pedestal(rows,sides=8){
    joint(-1) // buried foundations remain beneath the close instruments
    let last
    for(const [y,r,ink,glow=0] of rows){
      const ring=[]
      for(let j=0;j<sides;j++){
        const a=tau*(j+.5)/sides
        ring.push(v(Math.cos(a)*r,y,Math.sin(a)*r,ink,glow,.65+.13*(j%4)))
      }
      if(last)for(let j=0;j<sides;j++)quad(last[j],last[(j+1)%sides],ring[(j+1)%sides],ring[j])
      else for(let j=1;j<sides-1;j++)face(ring[0],ring[j+1],ring[j])
      last=ring
    }
    for(let j=1;j<sides-1;j++)face(last[0],last[j],last[j+1])
  }
  function ring(radius,width,segments,tilt,phase,ink,accent){
    // Wide open-backed channel: two bevels frame a narrow luminous seam.
    // The innermost face is visible from behind without redundant backfaces.
    const start=positions.length/3,co=Math.cos(tilt),si=Math.sin(tilt)
    for(let j=0;j<segments;j++){
      const a=tau*j/segments+phase,arc=j%9
      for(const [k,[rr,z]] of [[-width*.7,.24],[width*.62,.02],[-width*.24,-.55]].entries()){
        const x=(radius+rr)*Math.cos(a),y=(radius+rr)*Math.sin(a)
        const paint=k===0?(arc<3?accent:ink):k===1?metal[2]:ink
        v(x,y*co-z*si,y*si+z*co,paint,k===0?(arc<3?1:.52):k===1?.06:.28,k===1?.73:1)
      }
    }
    for(let j=0;j<segments;j++)for(let k=0;k<2;k++)quad(start+j*3+k,start+((j+1)%segments)*3+k,start+((j+1)%segments)*3+k+1,start+j*3+k+1)
  }
  function tower(mark,ink,accent){
    mode(0);at(mark,0,mark.side*.20)
    pedestal([[-25,3.8,metal[3]],[-1.3,4.4,metal[0]],[-.7,4.4,metal[2]],
      [3,2.1,metal[0]],[9,1.14,metal[1]],[25,.65,accent,.42]],4)
    at(mark,24.5,mark.side*.28)
    mode(mark.side<0?1:2,mark.i%4,0);ring(12.1,1.28,24,0,mark.i*.4,ink,accent)
    mode(mark.side<0?2:1,4+mark.i%4,1);ring(8.35,.8,17,-.43,mark.i*.24+.22,accent,ink)
    // An eight-leaf optical iris carried by the outside gimbal. Each
    // overlapping blade has a leading polished bevel and its own fixed
    // hinge. Actual bass pressure opens the throat, a kick snaps it shut.
    mode(mark.side<0?1:2,mark.i%4,0)
    for(let k=0;k<8;k++){
      const a=tau*k/8,cs=Math.cos(a),sn=Math.sin(a)
      const point=(r,t,z,c,g=0)=>v(cs*r-sn*t,sn*r+cs*t,z,c,g)
      joint(1,cs*11.6,sn*11.6)
      const root=point(11.6,0,.12,metal[2],.42),outer=point(10.4,3.2,.03,ink,.29)
      const edge=point(3.2,.8,.50,accent,.87),tip=point(2.2,-1,.49,metal[2],.55)
      const lip=point(8.7,-1.7,-.14,metal[0],.09)
      face(root,outer,edge);face(root,edge,lip);face(lip,edge,tip)
    }
  }
  function ribbon(mark,ink,accent){
    mode(0);at(mark,0,mark.side*.18)
    pedestal([[-21,3,metal[3]],[.05,3.8,metal[2]],[1.1,3.2,metal[3]],[10.8,1.1,metal[1]]],4)
    // Two interleaved folded-metal ribbons, like the double trace of an
    // analogue oscilloscope rendered as three-dimensional origami. They
    // stretch, twist and curl to middle/high frequency phase, not time alone.
    for(let band=0;band<2;band++){
      at(mark,13+band*4,mark.side*(.29+band*.13))
      mode(band===0?3:4,4+(mark.i*2+band*5)%10,band+1)
      // End cheeks of an actual acoustic loom. The wave trace lives
      // between the two grounded ends rather than a ribbon in empty space.
      mode(0)
      for(const dir of [-1,1]){
        const endZ=dir*17
        const base=v(0,-5,0,metal[1]),sill=v(0,-4,0,metal[2],.24)
        const end=v(0,.5,endZ,metal[1]),cap=v(0,2,endZ,accent,.56)
        const nose=v(dir*1.14,2,endZ,metal[2])
        face(base,end,sill);face(sill,end,cap);face(end,cap,nose)
      }
      mode(band===0?3:4,4+(mark.i*2+band*5)%10,band+1)
      joint(2,0,0,17)
      const start=positions.length/3,count=14
      for(let j=0;j<=count;j++){
        const t=j/count,a=t*tau+band*1.8,bend=Math.sin(a),z=(t-.5)*34
        const x=(5.1*bend+mark.side*(band*2.6-1.3))*Math.sin(t*Math.PI),y=(3.8*Math.sin(a*1.45+.32)+2+band*.7)*Math.sin(t*Math.PI)+1
        const width=.85+1.5*Math.sin(t*Math.PI)
        for(const [k,d] of [-1,0,1].entries()){
          v(x+d*width,y+Math.abs(d)*(.35+1.5*Math.cos(a)),z+d*.75*Math.sin(a),
            k===1?metal[2]:band?ink:accent,k===1?.24:.87,.74+.23*(k===1))
        }
      }
      for(let j=0;j<count;j++)for(let k=0;k<2;k++)quad(start+3*j+k,start+3*(j+1)+k,start+3*(j+1)+k+1,start+3*j+k+1)
    }
  }
  function crystal(mark,ink,accent){
    mode(0);at(mark,0,mark.side*.18)
    pedestal([[-23,3.4,metal[3]],[-.6,5.6,metal[1]],[.05,5.6,metal[2]],[8,1.4,metal[1]],[15,.7,ink,.5]],4)
    for(let j=0;j<5;j++){
      at(mark,14+(j%2)*2.8,mark.side*.30)
      mode(mark.side<0?5:6,10+(j+mark.i)%6,2)
      const a=tau*j/5+mark.i*.37,r=j===0?4.5:8.1,cx=Math.cos(a)*r,cz=Math.sin(a)*r
      const y=j===0?4.3:0,radius=j===0?2.45:1.75,h=j===0?5.8:3.9
      // Five tuning hammers: the small end remains in the axle while its
      // jewelled head lifts on a spectral accent, like a struck music box.
      // Centre and vane share a hinge so their motion cannot separate.
      joint(3,0,-2.8,0)
      const dx=-Math.sin(a),dz=Math.cos(a),tipY=y-h*.56
      const root=v(0,-2.8,0,metal[1]),root2=v(dx*.64,-2.3,dz*.64,metal[2])
      const end1=v(cx+dx*.42,tipY,cz+dz*.42,metal[2],.26),end2=v(cx-dx*.42,tipY,cz-dz*.42,accent,.61)
      const rivet=v(cx*.58,y-2.9,cz*.58,metal[0])
      face(root,root2,rivet);face(rivet,root2,end1);face(rivet,end1,end2);face(rivet,end2,root)
      // Two four-face pyramids share a girdle; each facet has its own
      // material so the specular-like color separation survives silence.
      for(let k=0;k<4;k++){
        const a0=a+k*Math.PI*.5,a1=a0+Math.PI*.5
        const c0=[cx+radius*Math.cos(a0),y,cz+radius*Math.sin(a0)]
        const c1=[cx+radius*Math.cos(a1),y,cz+radius*Math.sin(a1)]
        const glow=k%2?.24:.83,col=k%2?metal[2]:j%2?ink:accent
        face(v(cx,y+h,cz,metal[2],.44),v(...c0,col,glow,.62+k*.10),v(...c1,col,glow,.80))
        face(v(cx,y-h*.72,cz,ink,.58),v(...c1,metal[1],.3),v(...c0,col,glow,.68))
      }
    }
  }
  for(const mark of basslineKineticAnchors(halfWidth)){
    const palette=mark.side<0?cool:warm
    const ink=palette[mark.i%3],accent=palette[(mark.i+1)%3]
    if(mark.kind==='tower')tower(mark,ink,accent)
    else if(mark.kind==='ribbon')ribbon(mark,ink,accent)
    else crystal(mark,ink,accent)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Uint16BufferAttribute(colors,3,true))
  g.setAttribute('kineticAnchor',new T.Float32BufferAttribute(anchors,3))
  g.setAttribute('kineticBasis',new T.Int16BufferAttribute(bases,2,true))
  g.setAttribute('kineticSignal',new T.Uint8BufferAttribute(signals,4))
  g.setAttribute('kineticJoint',new T.Int16BufferAttribute(joints,4))
  g.setIndex(new T.Uint16BufferAttribute(indices,1))
  return g
}

const vertexShader=`
  uniform vec3 observer,lap,musicEnergy,musicPhase;
  uniform float musicBands[16],musicBass,musicLevel,musicPulse,musicActive;
  attribute vec3 kineticAnchor;
  attribute vec2 kineticBasis;
  attribute vec4 kineticSignal,kineticJoint;
  varying vec3 engraving;
  varying vec2 atelierLOD;
  varying vec3 eye,hue;
  float bounded(float v){return v>=0.&&v<=1.?v:0.;}
  vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
  void main(){
    float on=bounded(musicActive),kind=kineticSignal.x;
    int group=int(kineticSignal.z+.5);
    float band=bounded(musicBands[int(kineticSignal.y+.5)])*on;
    float energy=bounded(musicEnergy[group])*on,phase=bounded(musicPhase[group])*on*6.28318530718;
    float pulse=bounded(musicPulse)*on,level=bounded(musicLevel)*on,bass=bounded(musicBass)*on;
    vec3 q=position,hinge=kineticJoint.xyz/512.;
    float part=kineticJoint.w;
    float enamel=kineticSignal.w/255.;
    float motion=clamp(.65*energy+.35*band,0.,1.);
    if(kind==1.||kind==2.){
      // Independent, opposite gimbal axes with concentric envelopes. A kick
      // opens the crown; phase advances only with measured energy.
      float sign=kind==1.?1.:-1.;
      if(part==1.){
        // Eight overlapping blades open round real hinge pins. Pressure
        // and the transient have opposite effects: a sustained note opens
        // the eye, the kick articulates it even at constant bass level.
        q.xy=hinge.xy+rot(q.xy-hinge.xy,.76*motion-.49*pulse+.07*motion*sin(phase));
      }
      q*=1.+.105*pulse+.035*motion;
      if(kind==1.){q.xz=rot(q.xz,phase*sign);q.yz=rot(q.yz,.14*motion*sin(phase));}
      else{q.yz=rot(q.yz,phase*sign);q.xz=rot(q.xz,.19*motion*sin(phase));}
    }else if(kind==3.||kind==4.){
      float sign=kind==3.?1.:-1.;
      // For ribbons, bend the actual shell. Phase is cyclic and all
      // displacement vanishes when the corresponding band falls silent.
      float a=phase+sign*q.z*.145;
      // String tension pins both ends of each trace to its brackets.
      float span=max(abs(hinge.z),1.);
      float weight=1.-smoothstep(.18,1.,abs(q.z)/span);
      q.y+=weight*(motion*(2.6*sin(a)+1.2*sin(2.*a))+pulse*.85);
      q.x+=weight*motion*1.9*cos(a+sign*1.2);
      q.xy=rot(q.xy,sign*.15*weight*motion*cos(a));
    }else if(kind>=5.){
      float sign=kind==5.?1.:-1.;
      // The lever pivots in a physical radial plane. Its joint stays at
      // the pole while the jewelled striking face rises with its own band.
      float reach=length(q.xz);
      vec2 lever=rot(vec2(reach,q.y-hinge.y),.16*motion+.15*band+.07*pulse);
      if(reach>.0001)q.xz*=max(0.,lever.x)/reach;
      q.y=hinge.y+lever.y;
      q.xz=rot(q.xz,sign*phase);
    }
    // Etched calibration grooves and segmented enamel inlays follow the
    // material, never world/camera coordinates. Limit their contrast at
    // distance with fwidth to prevent shimmering on a moving phone.
    engraving=vec3(dot(position,vec3(.27,1.,.51)),enamel,kind);
    float emission=enamel*clamp(.97*band+.64*energy+.46*pulse+.22*level+.17*bass,0.,1.25);
    hue=color*(1.+.62*emission);
    float n=floor(dot(observer-kineticAnchor,lap)/max(dot(lap,lap),1.)+.5);
    atelierLOD=vec2(distance(observer,kineticAnchor+n*lap),part<-.5?q.y-.18:100.);
    vec2 b=kineticBasis;
    vec3 p=kineticAnchor+n*lap+vec3(q.x*b.x+q.z*b.y,q.y,q.x*b.y-q.z*b.x);
    vec4 pos=modelViewMatrix*vec4(p,1.);eye=pos.xyz;
    gl_Position=projectionMatrix*pos;
  }
`
const fragmentShader=`
  uniform float valleyRange,atelierReach;
  varying vec2 atelierLOD;
  varying vec3 eye,hue;
  varying vec3 engraving;
  ${coverageGLSL}
  void main(){
    // These are larger mid-distance silhouettes rather than foreground road
    // details. Preserve that tier on mobile while dissolving into the valley.
    float d=length(eye),reach=1.35*valleyRange;
    if(dissolve(d,.82*reach,reach))discard;
    // Keep buried footings, but never let the old facets stick through a
    // carved cheek, bell mouth or aperture near the player. A short overlap
    // in the handover accommodates the elevated pivots of the old kit.
    if(atelierReach>0.&&atelierLOD.y>0.&&!dissolve(atelierLOD.x,.60*atelierReach,.84*atelierReach))discard;
    float u=engraving.x*.8;
    float aa=max(fwidth(u),.015);
    float line=(1.-smoothstep(.055,.055+aa,abs(fract(u+.5)-.5)))*(1.-smoothstep(.22,.62,aa));
    // Polished edges catch a rose sky and a cool lower hemisphere.
    // Split the metal/enamel response rather than tinting every face
    // identically. These normals come from the displaced physical shell.
    vec3 n=cross(dFdx(eye),dFdy(eye));n*=inversesqrt(max(dot(n,n),1.e-10));
    vec3 view=normalize(-eye),reflection=reflect(-view,n);
    float grazing=1.-clamp(dot(n,view),0.,1.);grazing*=grazing;
    float chrome=1.-.78*engraving.y;
    float horizon=1.-smoothstep(.05,.46,abs(reflection.y-.12));
    vec3 metalSky=mix(vec3(.045,.018,.088),vec3(.65,.23,.27),smoothstep(.38,1.,reflection.y));
    metalSky+=vec3(.26,.39,.61)*horizon;
    float etch=engraving.z<.5?.055:.13+.12*engraving.y;
    vec3 coated=hue*(.83+.18*max(n.y,0.)+.19*horizon*chrome)*(1.-line*etch);
    coated+=chrome*(.18+.59*grazing)*metalSky;
    vec3 col=mix(coated,vec3(.018,.006,.040),.69*smoothstep(.57*reach,reach,d));
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

// The Blender instruments are an optional near tier. Loading a different
// pass does not fetch/decode the library. One immutable kit per instrument,
// at most three instanced draws, no texture, shadow map, timer or audio copy.
// The existing 4,800-triangle sculpture garden remains the far silhouette.
const instrumentVertex=`
  attribute vec4 fittings,seat;
  attribute vec2 basis;
  uniform vec3 observer,musicEnergy,musicPhase,musicAccent;
  uniform float musicBands[16],musicActive,musicPulse,reach;
  varying vec3 eye,polish,meta;
  varying vec2 lighting;
  vec2 turn(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
  float safeUnit(float f){return f>=0.&&f<=1.?f:0.;}
  void main(){
    vec3 p=position*.01,n=normal;
    float on=safeUnit(musicActive),part=fittings.y,flex=fittings.w/255.;
    int bin=int(fittings.z+.5),g=bin<4?0:bin<10?1:2;
    float e=safeUnit(musicEnergy[g])*on,b=safeUnit(musicBands[bin])*on;
    float a=safeUnit(musicAccent[g])*on,k=safeUnit(musicPulse)*on;
    float phase=6.2831853*safeUnit(musicPhase[g])*on;
    if(part==1.){
      // A restrained stator surrounds an independently turning impeller.
      float angle=phase+.24*a+.12*k;
      p.xy=vec2(0.,24.5)+turn(p.xy-vec2(0.,24.5),angle);
      n.xy=turn(n.xy,angle);
    }else if(part==2.){
      // The per-vertex luthier's weight is exactly zero at each tuning
      // peg: different strings bow different amounts at their own pitch.
      float bend=(b*1.72+e*.49+a*.85)*sin(phase+p.y*.19+fittings.z*1.57);
      p.x+=bend*flex;p.z+=flex*(a*.94+e*.41);
    }else if(part==3.){
      // The throat piston strokes along the acoustic bell's actual bore.
      float angle=.25+6.2831853*float(bin-10)/5.;
      vec3 axis=normalize(vec3(cos(angle)*.70,.60,sin(angle)*.70));
      p+=axis*(.37*e+1.50*b+.93*a)*flex;
    }
    vec2 h=basis;
    vec3 anchor=seat.xyz;
    vec3 wp=anchor+vec3(p.x*h.x+p.z*h.y,p.y,p.x*h.y-p.z*h.x)*seat.w;
    vec3 wn=vec3(n.x*h.x+n.z*h.y,n.y,n.x*h.y-n.z*h.x);
    vec4 mv=modelViewMatrix*vec4(wp,1.);eye=mv.xyz;
    polish=normalMatrix*wn;meta=vec3(fittings.x,flex,distance(observer,anchor));
    lighting=vec2((part==0.?.14*safeUnit(musicEnergy.y)*on:.64*b+.25*e+.63*a),clamp(meta.z/reach,0.,1.));
    gl_Position=projectionMatrix*mv;
  }`
const instrumentFragment=`
  varying vec3 eye,polish,meta;
  varying vec2 lighting;
  ${coverageGLSL}
  void main(){
    if(dissolve(lighting.y,.78,1.))discard;
    vec3 n=normalize(polish),v=normalize(-eye);
    if(dot(n,v)<0.)n=-n;
    vec3 r=reflect(-v,n);
    float idx=meta.x;
    vec3 base=idx<.5?vec3(.060,.049,.12):idx<1.5?vec3(.46,.51,.63):
      idx<2.5?vec3(.91,.34,.075):idx<3.5?vec3(.99,.74,.53):idx<4.5?vec3(.92,.032,.17):
      idx<5.5?vec3(.012,.78,.73):vec3(.021,.014,.045);
    float metal=idx<2.5?.96:idx<3.5?.37:.11;
    float ring=1.-smoothstep(.028,.22,abs(r.y-.13));
    vec3 sky=mix(vec3(.021,.022,.065),vec3(.59,.20,.31),smoothstep(-.1,.94,r.y));
    sky+=vec3(.44,.62,.89)*ring+.32*vec3(.99,.62,.35)*smoothstep(.32,.89,dot(r,normalize(vec3(-.6,.37,.74))));
    float key=.39+.67*max(0.,dot(n,normalize(vec3(-.41,.7,.57))));
    float edge=pow(1.-clamp(dot(n,v),0.,1.),2.3);
    vec3 col=base*key+metal*(.18+.58*edge)*sky+.24*metal*ring;
    if(idx>3.5&&idx<5.5)col=base*(.79+.96*lighting.x)+(.06+.16*lighting.x)*vec3(.72,.58,.68);
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

function unpack(str,Type){
  const decoded=atob(str),bytes=new Uint8Array(decoded.length)
  for(let i=0;i<decoded.length;i++)bytes[i]=decoded.charCodeAt(i)
  // Asset is little-endian; the supported WebGL targets use little-endian arrays.
  return new Type(bytes.buffer)
}
export function buildBasslineInstrumentKit(record){
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Int16BufferAttribute(unpack(record.p,Int16Array),3))
  g.setAttribute('normal',new T.Int8BufferAttribute(unpack(record.n,Int8Array),3,true))
  g.setAttribute('fittings',new T.Uint8BufferAttribute(unpack(record.f,Uint8Array),4))
  g.setIndex(new T.Uint16BufferAttribute(unpack(record.i,Uint16Array),1))
  return g
}
function nearInstruments(parent,library,uniforms,sampler,halfWidth){
  const sites=[...basslineKineticAnchors(halfWidth)],reach=uniforms.atelierReach,delta=new T.Vector3()
  const material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...uniforms,reach},
    vertexShader:instrumentVertex,fragmentShader:instrumentFragment})
  const kits=order.map(kind=>{
    const g=buildBasslineInstrumentKit(library[kind])
    const marks=sites.filter(s=>s.kind===kind).map(m=>{
      // Face the approaching driver's sightline, not a side elevation in a specimen sheet.
      const yaw=sampler.heading(m.s)+m.side*(kind==='tower'?.28:.49)
      return {...m,anchor:sampler.point(m.s,m.x,new T.Vector3()),c:Math.cos(yaw),t:Math.sin(yaw)}
    })
    g.setAttribute('seat',new T.InstancedBufferAttribute(new Float32Array(4*marks.length),4).setUsage(T.DynamicDrawUsage))
    g.setAttribute('basis',new T.InstancedBufferAttribute(new Float32Array(2*marks.length),2).setUsage(T.DynamicDrawUsage))
    g.instanceCount=0
    const mesh=new T.Mesh(g,material);mesh.name='Bassline Atelier / '+kind
    mesh.frustumCulled=mesh.matrixAutoUpdate=false;parent.add(mesh)
    return {mesh,marks,ids:new Int32Array(marks.length).fill(-2147483648),cycles:new Float64Array(marks.length)}
  })
  return {update(eye,offset,detail){
    reach.value=detail<.5?102:detail<1.5?162:196
    const span2=offset.lengthSq()||1
    for(const {mesh,marks,ids,cycles} of kits){
      const g=mesh.geometry,{seat,basis}=g.attributes
      let n=0,dirty=false
      for(let i=0;i<marks.length;i++){
        const m=marks[i],l=Math.round(delta.subVectors(eye,m.anchor).dot(offset)/span2)
        if(delta.addScaledVector(offset,-l).lengthSq()>reach.value**2)continue
        if(ids[n]!==i||cycles[n]!==l){
          ids[n]=i;cycles[n]=l
          seat.setXYZW(n,m.anchor.x+l*offset.x,m.anchor.y+l*offset.y,m.anchor.z+l*offset.z,m.scale)
          basis.setXY(n,m.c,m.t);dirty=true
        }
        n++
      }
      if(dirty)seat.needsUpdate=basis.needsUpdate=true
      g.instanceCount=n;mesh.visible=n>0
    }
  },disposeGPU(){for(const {mesh} of kits)mesh.geometry.dispose()},disposeMaterial(){material.dispose()},
  release(){for(const {mesh} of kits){mesh.removeFromParent();mesh.geometry.dispose()}material.dispose()}}
}

// Same ownership as the route meters. Shared uniforms keep split/replay view
// state local, and all CPU/GPU data remains bounded across Park/Lost/Release.
export function makeBasslineKinetic(parent,u){
  let mesh=null,instruments=null,load=null,library=null
  const observer={value:new T.Vector3()},lap={value:new T.Vector3()}
  return {update(sampler,halfWidth,transform,eye,offset){
    if(!mesh){
      const silent={value:0},idle={value:new T.Vector3()}
      const material=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,
        uniforms:{observer,lap,valleyRange:u.valleyRange,atelierReach:{value:0},
          musicBands:u.musicBands??{value:new Float32Array(16)},musicBass:u.musicBass??silent,
          musicLevel:u.musicLevel??silent,musicPulse:u.musicPulse??silent,musicActive:u.musicActive??silent,
          musicEnergy:u.musicEnergy??idle,musicPhase:u.musicPhase??idle,musicAccent:u.musicAccent??idle},
        vertexShader,fragmentShader,depthTest:true,depthWrite:true})
      mesh=new T.Mesh(buildBasslineKinetic(sampler,halfWidth),material)
      mesh.name='Bassline Kinetic Sculptures';mesh.frustumCulled=mesh.matrixAutoUpdate=false
      parent.add(mesh)
    }
    observer.value.copy(eye);lap.value.copy(offset)
    // A view which publishes a detail tier (including the compact tier) can
    // request the near materials. Diagnostic / far-only consumers need none.
    if(u.detail&&!load){
      load=import('./bassline-instrument-library.js').then(m=>{library=m.default},()=>{})
    }
    if(library&&!instruments)instruments=nearInstruments(mesh,library,mesh.material.uniforms,sampler,halfWidth)
    instruments?.update(eye,offset,u.detail?.value)
    mesh.matrix.copy(transform);mesh.matrixWorldNeedsUpdate=true
  },release(){
    if(!mesh)return
    instruments?.release();instruments=null
    mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh=null
  },parkGPU(){mesh?.geometry.dispose();instruments?.disposeGPU()},lost(){mesh?.geometry.dispose();mesh?.material.dispose();instruments?.disposeGPU();instruments?.disposeMaterial()}}
}
