import * as T from 'three'
import {eventById,wrap,size,hash,smooth} from './atlas.js'
import {environment} from './paving.js'
import {makeGarden} from './garden.js'
import {mantaPockets,reefSwim} from './reef-wildlife.js'

const notes=eventById.choir.gates

// Reuse the folded wing mesh from the island ride, but swim in the
// fixed reef pockets. Each wing flexes progressively from the body
// to the tips and the tail follows half a beat later.
function gliders(scene,u,geometry){
  const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexColors:true,
    vertexShader:`
      uniform float tideTime,choirChord;
      varying vec3 v,hue;
      varying float glint;
      void main(){
        vec3 p=position;
        float reach=abs(p.x)*.2;
        float phase=tideTime*1.41+instanceMatrix[0].w*1.75-reach*2.35-p.z*.29;
        float wave=sin(phase);
        p.y+=reach*reach*(2.03*wave+.34);
        p.x*=1.-reach*reach*.103*wave*wave;
        float tail=max(0.,p.z-2.);
        p.y+=tail*.18*sin(phase-p.z*.69);
        p.x+=.22*tail*cos(phase-.65*p.z);
        v=(instanceMatrix*vec4(p,1.)).xyz;
        hue=sqrt(color.rgb);
        glint=pow(.5+.5*wave,5.)*(.46+.4*choirChord);
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }
    `,fragmentShader:environment+`
      uniform float choirChord;
      varying vec3 v,hue;
      varying float glint;
      void main(){
        vec3 n=normalize(cross(dFdx(v),dFdy(v)));
        float rim=1.-abs(dot(normalize(v-cameraPosition),n));
        vec3 color=hue*(.83+glint)+.21*rim*rim*accent;
        color+=vec3(.16,.42,.71)*(filteredSun(v)+glint*.56);
        color+=choirChord*mix(vec3(.35,.082,.48),vec3(.23,.71,.64),glint);
        gl_FragColor=sRGBTransferEOTF(vec4(fogCity(color,distance(v,cameraPosition)),1.));
      }
    `})
  const mesh=new T.InstancedMesh(geometry,mat,mantaPockets.length)
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const pose=new T.Object3D(),swim={}
  return (g,eco)=>{
    const p=g.player
    const t=u.tideTime.value
    mesh.count=0
    for(let i=0;i<mantaPockets.length;i++){
      if(eco&&i%2)continue
      const pocket=mantaPockets[i],{x,y,z,yaw,roll,pitch}=reefSwim(pocket,t,swim)
      const dx=wrap(x-p.x),dz=wrap(z-p.z)
      const fade=1-smooth(88,164,Math.hypot(dx,dz))
      if(fade<.005)continue
      pose.position.set(p.x+dx,y+u.choirChord.value*2,p.z+dz)
      pose.rotation.set(pitch,yaw-Math.PI/2,roll,'YXZ')
      pose.scale.setScalar(pocket.scale*fade*smooth(0,.64,u.abyss.value))
      pose.updateMatrix()
      pose.matrix.elements[3]=i
      mesh.setMatrixAt(mesh.count++,pose.matrix)
    }
    mesh.visible=mesh.count>0
    if(mesh.visible){
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
      mesh.instanceMatrix.needsUpdate=true
    }
  }
}

// Fine suspended plankton and rising bubbles. World-anchored, camera-
// wrapped cells create parallax beneath the waves without storing paths.
function plankton(scene,u){
  const count=1400
  const attrib=new Float32Array(count*3)
  for(let i=0;i<attrib.length;i++)attrib[i]=hash(1403+i*37)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(attrib,3))
  const mat=new T.ShaderMaterial({uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      uniform vec2 resolution;
      uniform float tideTime,abyss,choirChord;
      uniform vec4 sonar;
      varying vec3 hue;
      varying float bubble;
      void main(){
        float id=position.y;
        float t=tideTime;
        bubble=step(.73,position.z);
        float speed=.018+.043*id+.059*bubble;
        float age=fract(id+t*speed);
        vec3 p=vec3(48.*position.x,21.*age-.3,48.*position.z);
        p.xz+=vec2(.75*cos(t*.72+id*325.),sin(id*137.+t*.83));
        p.xz+=48.*floor((cameraPosition.xz-p.xz)/48.+.5);
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float d=length(mv.xyz);
        float weight=smoothstep(.71,2.4,d)*(1.-smoothstep(12.,23.,d))*smoothstep(.0,.13,age)*(1.-smoothstep(.77,1.,age));
        float r=.01+.018*position.x+bubble*(.018+.046*id);
        float ring=sonar.w*max(0.,1.-abs(length(p.xz-sonar.xy)-sonar.z)*.1);
        gl_PointSize=clamp(r*resolution.y*projectionMatrix[1][1]/max(1.,-mv.z),1.,41.);
        hue=mix(vec3(.29,.82,1.),vec3(.87,.41,1.),step(.95,id));
        hue*=abyss*weight*(.4+.22*sin(t*2.6+id*599.)+.46*ring+.18*choirChord);
      }
    `,fragmentShader:`
      varying vec3 hue;
      varying float bubble;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float r=length(uv);
        float glow=1.-smoothstep(.01,.87,r);
        float rim=(1.-smoothstep(.04,.2,abs(r-.73)))*.61;
        float sparkle=1.-smoothstep(.0,.4,length(uv+vec2(.34,.46)));
        gl_FragColor=vec4(hue,mix(glow,.08*glow+rim+sparkle,bubble));
      }
    `})
  const points=new T.Points(geo,mat)
  points.frustumCulled=false
  points.renderOrder=12
  scene.add(points)
  return (eco,reduced)=>geo.setDrawRange(0,reduced?118:eco?304:count)
}

// Depth-tested planes intersect the sea floor, ancient pillars and wings.
// The wider beams are only present near the road. No screen-space pass.
function shafts(scene,u){
  const source=[],uv=[],index=[],count=68,start=-244,step=7,reach=147
  const middle=start-step*(count-1)/2
  let minOffset=0,maxOffset=0
  for(let i=0;i<count;i++){
    const z=start-step*i
    const side=i%2?1:-1
    const x=side*(8+hash(i+81)*54)
    const w=2.3+hash(i+673)*6
    const h=34+7*hash(i+7)
    const k=source.length/3
    for(const [a,b] of [[-1,0],[1,0],[1,1],[-1,1]]){
      const extent=w*(1-.42*b)
      const offset=a*extent*.3-b*8
      source.push(x+a*extent+b*16,h*b-.9,z+a*extent*.3-b*8)
      minOffset=Math.min(minOffset,offset);maxOffset=Math.max(maxOffset,offset)
      uv.push(a,b)
    }
    index.push(k,k+1,k+2,k,k+2,k+3)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(source,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index)
  geo.computeBoundingBox()
  const {min,max}=geo.boundingBox
  const mat=new T.ShaderMaterial({uniforms:u,transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,
    forceSinglePass:true,depthWrite:false,vertexShader:`
      uniform float tideTime;
      varying vec2 tile;
      varying float strength;
      void main(){
        tile=uv;
        vec3 p=position;
        p.z+=${size}.*floor((cameraPosition.z-p.z)/${size}.+.5);
        float phase=float(gl_VertexID/4)*51.35+tideTime*.68;
        p.x+=sin(phase)*(1.43-uv.y);
        float d=distance(cameraPosition,p);
        strength=(.61+.28*cos(phase*.86))*(1.-smoothstep(58.,${reach}.,d))*smoothstep(3.,16.,d);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,fragmentShader:`
      varying vec2 tile;
      varying float strength;
      uniform float abyss;
      void main(){
        float mask=1.-smoothstep(0.,.99,abs(tile.x));
        mask*=.83+.17*sin(tile.x*35.);
        mask*=.19+.57*smoothstep(.0,.56,tile.y);
        mask*=1.-smoothstep(.66,1.,tile.y);
        gl_FragColor=vec4(.23,.81,1.,.51*mask*strength*abyss);
      }
    `})
  const beam=new T.Mesh(geo,mat)
  beam.frustumCulled=false
  scene.add(beam)
  return (eco,eye)=>{
    beam.visible=false
    if(eco)return
    // strength is zero at and beyond reach. Reject only quads whose
    // *every vertex* is outside that sphere; alpha then interpolates zero
    // across both triangles. Include shader sway and float rounding slack.
    const dx=Math.max(0,min.x-eye.x-1.44,eye.x-max.x-1.44)
    const dy=Math.max(0,min.y-eye.y,eye.y-max.y)
    const left=(reach+.02)**2-dx*dx-dy*dy
    if(left<0)return
    const radius=Math.sqrt(left),z=middle+wrap(eye.z-middle)
    const first=Math.max(0,Math.ceil((start+minOffset-z-radius)/step))
    const last=Math.min(count-1,Math.floor((start+maxOffset-z+radius)/step))
    if(first>last)return
    // Use the original index, vertex IDs and transparent primitive order.
    geo.setDrawRange(first*6,(last-first+1)*6)
    beam.visible=true
  }
}

export function makeTide(scene,u,islands,brush){
  const group=new T.Group()
  scene.add(group)
  const sonar=new T.Vector4()
  u.sonar={value:sonar}
  u.choirChord={value:0}
  const reef=makeGarden(group,u,brush)
  const rays=gliders(group,u,islands.manta)
  const bubbles=plankton(group,u)
  const beams=shafts(group,u)
  return (g,cam,frustum,eco,reduced)=>{
    const p=g.player
    group.visible=u.abyss.value>.003
    u.choirChord.value=0
    sonar.w=0
    if(!group.visible)return
    if(g.events?.enabled&&!reduced){
      let last=-Infinity
      for(const note of notes){
        const hit=g.events.pulses[note.index]
        const age=g.time-hit
        if(hit<=last||age<0||age>3.4)continue
        last=hit
        sonar.set(note.x,p.z+wrap(note.z-p.z),age*62,1-smooth(.4,2.27,age))
        if(note===notes[4])u.choirChord.value=smooth(0,.19,age)*(1-smooth(.67,3.4,age))
      }
    }
    reef(cam,frustum,eco)
    rays(g,eco)
    bubbles(eco,reduced)
    beams(eco,cam)
  }
}
