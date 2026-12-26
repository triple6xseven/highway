import {cityLeafMaterial,supportsPalmBlades} from './leaf-light.js'
import {forestPlaneMask,treeRadius} from './forest-window.js'
import {ChangedRows} from './instance-rows.js'
import * as T from 'three'
import {size,half,block,wrap} from './atlas.js'
import {forest} from './street-plan.js'
import {regrow} from './street.js'
import {pineModel} from './monuments.js'
import {Geometry} from './prop-geometry.js'
import {environment} from './paving.js'
import {glowReach} from './glow-window.js'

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
          float fade=(1.-smoothstep(.21*reach,${glowReach}*reach,d))*smoothstep(1.,5.,d);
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
export function* makePalms(scene,u,geometry,brush){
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
  const pine=new Geometry()
  pineModel(pine)
  const fir=pine.finish(),tint=fir.getAttribute('tint')
  const rgb=[],color=new T.Color()
  for(let i=0;i<tint.count;i++){
    color.setRGB(tint.getX(i)/255,tint.getY(i)/255,tint.getZ(i)/255,T.SRGBColorSpace)
    rgb.push(color.r,color.g,color.b)
  }
  fir.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  const matrix=new T.Matrix4(),axis=new T.Vector3(),tilt=new T.Matrix4()
  const scale=new T.Vector3(),center=new T.Vector3()
  const nearest=(a,b)=>a.range-b.range
  function* batch(geo,sites,cap,base,kind){
    const trees=new T.InstancedMesh(geo,material,cap)
    trees.instanceMatrix.setUsage(T.DynamicDrawUsage)
    trees.frustumCulled=false
    scene.add(trees)
    let pcMaterial,pcSupported
    const visible=[],occupants=new Array(cap)
    const poses=new ChangedRows(trees.instanceMatrix)
    const tiles=new Map()
    let cursor=0
    for(const tree of sites){
      if(++cursor%128===0)yield
      brush(tree.x+1,tree.z+2,tree.scale*3.3,tree.scale*4.2,0,.8)
      const x=Math.floor(tree.x/120)*120+60,z=Math.floor(tree.z/120)*120+60
      const key=x*2048+z
      let tile=tiles.get(key)
      if(!tile){
        tile={x,z,group:[],bounds:new T.Box3()}
        tiles.set(key,tile)
      }
      tile.group.push(tree)
      tile.bounds.expandByPoint(center.set(tree.x,tree.y+tree.h*.46,tree.z))
    }
    // Rebuild the ordered coarse list only when the player crosses a
    // block (or changes reach). Its extra half-block covers any position
    // inside that block; the old exact range and row order still apply.
    let oldX,oldZ,oldSpan
    const nearby=[]
    function releasePc(){
      if(!pcMaterial)return
      trees.material=material
      pcMaterial.dispose()
      pcMaterial=null
    }
    const update=(g,frustum,eco,reduced)=>{
      const p=g.player,damage=g.streets?.active
      const cx=(Math.floor(p.x/block)+.5)*block,cz=(Math.floor(p.z/block)+.5)*block
      const span=u.reach.value*.61+76
      if(oldX!==cx||oldZ!==cz||oldSpan!==span){
        oldX=cx;oldZ=cz;oldSpan=span
        nearby.length=0
        const cover=span+block/2+.0001
        for(const tile of tiles.values()){
          if(Math.abs(wrap(tile.x-cx))<=cover&&Math.abs(wrap(tile.z-cz))<=cover)nearby.push(tile)
        }
      }
      visible.length=0
      const limit=(u.reach.value*.61+16)**2
      for(const tile of nearby){
        const tx=tile.x-p.x,tz=tile.z-p.z
        const sx=size*Math.floor((tx+half)/size),sz=size*Math.floor((tz+half)/size)
        const dx=tx-sx,dz=tz-sz
        if(Math.abs(dx)>span||Math.abs(dz)>span)continue
        // Reject the same 16 m spheres in groups. A plane which accepts the
        // least-favourable centre need not be visited for individual trees.
        // Fall back to the original six planes when a half-world seam cuts
        // through a tile. The tiny cushion only widens this broad phase.
        const sameImage=Math.abs(dx)<half-60&&Math.abs(dz)<half-60
        const mask=sameImage?forestPlaneMask(tile.bounds,sx,sz,frustum.planes):63
        if(mask===-1)continue
        nextTree:for(const tree of tile.group){
          const x=sameImage?tree.x-p.x-sx:wrap(tree.x-p.x),z=sameImage?tree.z-p.z-sz:wrap(tree.z-p.z)
          const d=x*x+z*z
          if(d>limit)continue
          if(mask){
            center.set(p.x+x,tree.y+tree.h*.46,p.z+z)
            for(let bits=mask;bits;bits&=bits-1){
              const j=31-Math.clz32(bits&-bits)
              if(frustum.planes[j].distanceToPoint(center)<-treeRadius)continue nextTree
            }
          }
          const hit=damage?.get(tree.id)
          const age=hit?g.time-hit.at:-1
          if(age>=0&&age<regrow&&(age>1.8||reduced))continue
          tree.range=d
          visible.push(tree)
        }
      }
      const budget=eco?Math.floor(cap*.65):cap
      if(visible.length>budget)visible.sort(nearest)
      trees.count=Math.min(visible.length,budget)
      trees.visible=trees.count>0
      if((u.pcFoliage??u.pcEffects)?.value){
        if(trees.visible){
          pcSupported??=kind==='pine'||supportsPalmBlades(geo)
          if(pcSupported){
            trees.material=pcMaterial??=cityLeafMaterial(material,kind)
            if(kind==='pine')pcMaterial.uniforms.firLampHeight.value=(p.altitude??-1.e4)+(p.airY||0)+.72
          }
        }
      }else releasePc()
      if(!trees.visible)return
      for(let i=0;i<trees.count;i++){
        const tree=visible[i],hit=damage?.get(tree.id)
        const age=hit?g.time-hit.at:-1
        const x=Math.fround(p.x+wrap(tree.x-p.x)),z=Math.fround(p.z+wrap(tree.z-p.z))
        const data=poses.field.array,at=i*16+12
        // Never reuse a tilted or growing tree, even if its event was cleared.
        if(age>=0&&age<regrow+.5)occupants[i]=null
        else if(occupants[i]===tree&&data[at]===x&&data[at+2]===z)continue
        else occupants[i]=tree
        matrix.makeRotationY(tree.angle)
        let size=tree.scale
        if(age>=0&&age<regrow){
          axis.set(hit.vz,0,-hit.vx).normalize()
          const t=Math.min(1,age*(1.2+Math.min(1,Math.hypot(hit.vx,hit.vz)/50)))
          matrix.premultiply(tilt.makeRotationAxis(axis,1.54*t*t))
          size*=1-T.MathUtils.smoothstep(age,1,1.8)
        }else if(age>=regrow)size*=T.MathUtils.smoothstep(age,regrow,regrow+.5)
        matrix.scale(scale.setScalar(size))
        matrix.setPosition(x,tree.y-base*size,z)
        trees.setMatrixAt(i,matrix)
        poses.mark(i)
      }
      poses.flush()
    }
    update.releasePc=releasePc
    update.shadowCaster=()=>trees.visible&&trees.count>0?trees:null
    return update
  }
  const palms=yield* batch(geometry,forest.palm,48,.12,'palm')
  const pines=yield* batch(fir,forest.pine,210,.8,'pine')
  const update=(g,frustum,eco,reduced)=>{
    palms(g,frustum,eco,reduced)
    pines(g,frustum,eco,reduced)
  }
  update.releasePc=()=>{palms.releasePc();pines.releasePc()}
  update.shadowCasters=()=>[palms.shadowCaster(),pines.shadowCaster()].filter(Boolean)
  return update
}
