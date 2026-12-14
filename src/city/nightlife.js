import * as T from 'three'
import {block,size,hash,elevation,wrap} from './atlas.js'
import {environment} from './paving.js'

// One small sign sheet for the entire district, also used on the skybridges.
// The atlas is generated once. Motion and scanlines live in the material.
export function lightbox(){
  const c=document.createElement('canvas'),p=c.getContext('2d')
  c.width=512;c.height=1024
  const signs=[
    ['SIGNAL','E A S T    /    0 3','#50ffe8','#16478c'],
    ['NIGHT','S L A L O M','#ff72b1','#902579'],
    ['GLASS','S K Y L I N E','#9aeeff','#4542a9'],
    ['HELIOS','O R B I T A L','#ffc959','#b4386c'],
    ['STATIC','A F T E R G L O W','#f1b1ff','#922aa3'],
    ['CASSETTE','S U N S E T    C L U B','#ff725f','#a33989'],
    ['LYRA','M I D N I G H T','#ff8e88','#521e51'],
    ['RUSH','H I G H W A Y','#6ffdf4','#234b87']
  ]
  signs.forEach(([title,kicker,ink,muted],i)=>{
    p.save()
    p.translate(0,i*128)
    const col=p.createLinearGradient(0,0,500,130)
    col.addColorStop(0,muted);col.addColorStop(.46,'#1c102c');col.addColorStop(1,'#0e132b')
    p.fillStyle=col;p.fillRect(0,0,512,128)
    p.strokeStyle=ink;p.lineWidth=3;p.strokeRect(5,5,502,118)
    p.fillStyle=ink
    if(i%2===0){
      p.translate(70,62)
      p.rotate(i*.31+.8)
      for(let j=0;j<4;j++){
        p.fillRect(-28,-28,44,12)
        p.fillRect(-28,-28,12,24)
        p.rotate(Math.PI*.5)
      }
      p.fillRect(-6,-6,12,12)
      p.resetTransform()
      p.translate(0,i*128)
    }else{
      p.beginPath()
      p.arc(69,62,41,0,2*Math.PI)
      p.fill()
      p.fillStyle='#280e49'
      for(let j=0;j<6;j++)p.fillRect(19,63+7*j,99,1+.73*j)
    }
    p.font='italic 900 68px Arial, sans-serif'
    p.shadowColor=ink;p.shadowBlur=15
    p.fillStyle='#fff7ff'
    p.fillText(title,133,77,349)
    p.shadowBlur=0
    p.fillStyle=ink
    p.font='900 22px Arial, sans-serif'
    p.fillText(kicker,140,106,353)
    p.restore()
  })
  const t=new T.CanvasTexture(c)
  t.anisotropy=2
  return t
}

export function lights(scene,u){
  const vertices=[],sizes=[],colors=[]
  function glow(x,y,z,color,size){
    vertices.push(x,y,z)
    sizes.push(size)
    colors.push(color>>16,(color>>8)&255,color&255)
  }
  function finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setAttribute('tint',new T.Uint8BufferAttribute(colors,3,true))
    geo.setAttribute('extent',new T.Float32BufferAttribute(sizes,1))
    const material=new T.ShaderMaterial({uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
      vertexShader:`
        uniform vec2 resolution;
        uniform float reach;
        attribute vec3 tint;
        attribute float extent;
        varying vec3 hue;
        void main(){
          vec3 q=position;
          q.xz+=${size}.*floor((cameraPosition.xz-q.xz)/${size}.+.5);
          vec4 pos=viewMatrix*vec4(q,1.);
          float d=length(pos.xyz);
          float fade=(1.-smoothstep(.21*reach,.64*reach,d))*smoothstep(1.,5.,d);
          if(fade==0.||pos.z>=0.){
            gl_Position=vec4(3.,3.,3.,1.);
            gl_PointSize=1.;
            hue=vec3(0.);
          }else{
            float scale=resolution.y*projectionMatrix[1][1]*.5/(-pos.z);
            gl_PointSize=clamp(scale*extent,1.,128.);
            pos.z+=min(1.13,extent*.2);
            gl_Position=projectionMatrix*pos;
            hue=tint*tint*fade;
          }
        }`,
      fragmentShader:`
        varying vec3 hue;
        void main(){
          float r=2.*length(gl_PointCoord-.5);
          gl_FragColor=vec4(hue,.78*exp(-r*7.)+.12*(1.-smoothstep(.15,.96,r)));
        }`})
    const points=new T.Points(geo,material)
    points.frustumCulled=false
    scene.add(points)
    return points
  }
  return {glow,finish}
}

// Reuse the original Blender palm crowns. Fill the pool with the nearest
// visible trees after filtering against the camera frustum.
export function makePalms(scene,u,geometry,brush){
  const material=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexColors:true,
    vertexShader:`
      varying vec3 hue,v;
      void main(){
        v=(instanceMatrix*vec4(position,1.)).xyz;
        hue=color.rgb;
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }`,
    fragmentShader:environment+`
      varying vec3 hue,v;
      void main(){
        float d=distance(v,cameraPosition);
        if(dissolve(d,.37*reach,.61*reach))discard;
        gl_FragColor=vec4(mix(hue,sRGBTransferEOTF(vec4(haze,1.)).rgb,.88*smoothstep(.03*reach,.64*reach,d)),1.);
      }`
  })
  const trees=new T.InstancedMesh(geometry,material,48)
  trees.instanceMatrix.setUsage(T.DynamicDrawUsage)
  trees.frustumCulled=false
  scene.add(trees)
  const sites=[]
  function palm(x,z,j){
    brush(x,z,2,2,0,1)
    brush(x+3,z+5,4.4,6,0,.75)
    sites.push({x,z,y:elevation(x,z)-.2,angle:hash(51*j+23)*6.28,scale:1.04+hash(57*j+77)*1.13,d:0})
  }
  for(const s of [-1,1]){
    for(let i=0;i<26;i++){
      const z=264+17*i
      if(Math.abs(z-Math.round(z/block)*block)>12)palm(s*(16+5*hash(i)),z,i*s)
    }
    for(let i=0;i<8;i++){
      const z=17+i*21
      if(z<148)palm(s*(i<3?74-i*9:17),z,71+i*s)
      if(i<6)palm(s*107,-16-i*22,23+i*s)
      if(i<7)palm(-480+36*s,-186+57*i,45+i*s)
    }
  }
  const visible=[],matrix=new T.Matrix4(),scale=new T.Vector3(),sphere=new T.Sphere(new T.Vector3(),14)
  const nearest=(a,b)=>a.d-b.d
  return (p,frustum,eco)=>{
    visible.length=0
    const limit=(u.reach.value*.61+14)**2
    for(const tree of sites){
      const x=wrap(tree.x-p.x),z=wrap(tree.z-p.z)
      const d=x*x+z*z
      if(d>limit)continue
      sphere.center.set(p.x+x,tree.y+tree.scale*5,p.z+z)
      if(!frustum.intersectsSphere(sphere))continue
      tree.d=d
      visible.push(tree)
    }
    const cap=eco?22:48
    if(visible.length>cap)visible.sort(nearest)
    trees.count=Math.min(visible.length,cap)
    for(let i=0;i<trees.count;i++){
      const tree=visible[i]
      matrix.makeRotationY(tree.angle)
      matrix.scale(scale.setScalar(tree.scale))
      matrix.setPosition(p.x+wrap(tree.x-p.x),tree.y,p.z+wrap(tree.z-p.z))
      trees.setMatrixAt(i,matrix)
    }
    trees.visible=trees.count>0
    trees.instanceMatrix.needsUpdate=trees.visible
  }
}
