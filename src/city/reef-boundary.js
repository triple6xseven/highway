import * as T from 'three'
import {district,reefBoundary,reefOutline,wrap} from './atlas.js'
import {ocean} from './ocean.js'

export function makeReefBoundary(scene,u){
  const vertices=[],along=[],indices=[]
  let length=0
  const outline=reefOutline()
  for(let i=0;i<outline.length;i++){
    const [x,z]=outline[i]
    if(i)length+=Math.hypot(x-outline[i-1][0],z-outline[i-1][1])
    vertices.push(x,-8.2,z,x,43,z)
    along.push(length,length)
    const n=i*2
    if(i)indices.push(n-2,n,n+1,n-2,n+1,n-1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('station',new T.Float32BufferAttribute(along,1))
  geo.setIndex(indices)
  // Below the crest, a translucent meniscus scatters light from the reef.
  // This is a world-space surface, drawn once with no refraction pass.
  const mat=new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      attribute float station;
      varying vec3 v;
      varying vec2 uvWall;
      void main(){
        v=(modelMatrix*vec4(position,1.)).xyz;
        uvWall=vec2(station,position.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }
    `,
    fragmentShader:ocean+`
      varying vec3 v;
      varying vec2 uvWall;
      void main(){
        float d=distance(v,cameraPosition);
        if(d>179.)discard;
        if(abs(v.z+480.)<14.&&abs(v.x+240.)<62.&&v.y<12.)discard;
        float t=tideTime,s=uvWall.x,y=uvWall.y;
        float crest=40.+1.2*sin(s*.073+t*.71)+.73*sin(s*.181-t*.92);
        if(y>crest)discard;
        vec3 wave=waterPattern(vec2(s+.89*y,y*.73));
        float seam=pow(max(0.,cos(s*.41+sin(y*.19+t*.64)*.63+t*.44)),11.);
        float foam=(1.-smoothstep(.0,1.9,crest-y))*.64;
        float shore=exp(-abs(y-.21)*1.12)*(.47+.55*wave.g);
        float nearGate=smoothstep(.65,3.8,d);
        float fade=(1.-smoothstep(102.,179.,d))*nearGate;
        vec3 color=mix(vec3(.052,.31,.52),vec3(.44,.94,1.),clamp(wave.r*.76+foam+shore*.52,0.,1.));
        float stream=.52+.48*cos(s*.16+y*.065+t*.42);
        color+=vec3(.12,.48,.60)*(seam+.39*stream);
        float alpha=clamp(.39+.26*wave.r+.16*seam+foam+.43*shore,.0,.93)*fade;
        gl_FragColor=vec4(color,alpha);
      }
    `
  })
  const wall=new T.Mesh(geo,mat)
  wall.renderOrder=8
  wall.frustumCulled=false
  scene.add(wall)
  const grove=wall.clone()
  scene.add(grove)
  return p=>{
    for(const mesh of [wall,grove]){
      const x=p.x+(mesh===wall?0:district)
      mesh.visible=Math.abs(reefBoundary(x,p.z))<182
      if(mesh.visible)mesh.position.set(p.x-wrap(x),0,p.z-wrap(p.z+district)+district)
    }
  }
}
