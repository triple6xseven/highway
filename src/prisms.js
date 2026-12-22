import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { prismStation,prismLane } from './arcade.js'

// Keep each part's exact triangle/attribute order, but don't duplicate a
// ring vertex every time it appears in a neighbouring triangle.
export function prismGeometry(){
  const pieces=[]
  function part(geometry,layer){
    const count=geometry.attributes.position.count
    if(!geometry.index)geometry.setIndex(Array.from({length:count},(_,i)=>i))
    geometry.setAttribute('layer',new T.BufferAttribute(new Float32Array(count).fill(layer),1))
    pieces.push(geometry)
  }
  part(new T.OctahedronGeometry(.52).scale(.84,1.42,.84),0)
  part(new T.TorusGeometry(.92,.048,5,32),1)
  part(new T.TorusGeometry(1.13,.027,4,36),2)
  part(new T.PlaneGeometry(3.75,3.75),3)
  return mergeGeometries(pieces)
}

// Faceted sunstones, their two rings and their glints share a single draw.
// The marker lives in world space so traffic correctly obscures it.
export function makePrisms(scene,u,at){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:u,
    vertexShader:`
      attribute float layer;
      uniform float dream;
      varying vec3 tint;
      varying vec2 coord;
      varying float glint,alpha;
      void main(){
        float d=-instanceMatrix[3].z;
        float t=dream*2.+instanceMatrix[3].x;
        vec3 p=position;
        coord=uv-.5;
        glint=step(2.5,layer);
        alpha=1.-smoothstep(185.,255.,d);
        float a=t;
        if(layer<.5){
          float light=.5+.5*dot(normal,normalize(vec3(cos(t),.45,sin(t))));
          tint=mix(vec3(.92,.055,.14),vec3(1.,.72,.035),light);
          tint+=vec3(.62,.85,.66)*smoothstep(.6,.9,light);
          tint+=.31*max(0.,p.y);
        }else{
          a=layer<1.5?.6*cos(.89*t):-.76*sin(.89*t);
          tint=layer<1.5?vec3(1.,.97,.55):vec3(1.,.36,.06);
        }
        if(glint<.5){
          p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
        }else{
          p.z=.8;
        }
        p.y+=1.44+.13*sin(t);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:`
      varying vec3 tint;
      varying vec2 coord;
      varying float glint,alpha;
      void main(){
        if(glint>.5){
          float a=max(0.,1.-2.*length(coord));
          vec2 crosshair=abs(coord);
          float ray=exp(-110.*min(crosshair.x,crosshair.y));
          gl_FragColor=vec4(1.,.71,.14,alpha*(.48*a*a+ray*a*.79));
        }else gl_FragColor=vec4(tint,alpha);
      }
    `
  })
  const mesh=new T.InstancedMesh(prismGeometry(),material,3)
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const position=new T.Vector3(),matrix=new T.Matrix4()
  scene.add(mesh)
  return function update(race,enabled){
    mesh.visible=false
    if(!enabled)return
    const s=race.player.s
    mesh.count=0
    const first=3*Math.max(0,Math.floor((s-prismStation(0))/(prismStation(3)-prismStation(0))))
    for(let i=first;i<first+6;i++){
      const d=prismStation(i)-s
      if(d>255)break
      if(d<=0)continue
      at(d,prismLane(race.seed,i),position)
      mesh.setMatrixAt(mesh.count++,matrix.makeTranslation(position.x,position.y,position.z))
    }
    mesh.visible=mesh.count>0
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
  }
}
