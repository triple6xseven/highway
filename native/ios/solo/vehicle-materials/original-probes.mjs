import * as T from 'three'
import {makeCar} from '../../../../src/cars.js'
import {stockFinish,paints,rims} from '../../../../src/garage.js'
import {alphabet,plateText,writeGlyphs} from '../../../../src/plate.js'

export function capture(){
  const cases=[],coverage={},plates=[],mat=new T.Matrix4(),identity=mat.toArray(),mixes=[]
  const plateLabels=['','ZXC★','AБC1','12345678','  абв? ','xß','♥★✦','a😀b','тест 123','ABCDEFGHZZ','x'.repeat(31)+'😀','ＡZ']
  for(const label of plateLabels){
    const slots=new Float32Array(8),length=writeGlyphs(slots,label)
    plates.push({label,normalized:plateText(label),slots:[...slots],length})
  }
  let sourceV,sourceF,atlas
  const get=(g,i)=>[...new T.Vector3().fromBufferAttribute(g.attributes.position,i).toArray(),
    ...new T.Vector3().fromBufferAttribute(g.attributes.normal,i).toArray(),
    ...['getX','getY','getZ','getW'].map(k=>g.attributes.finish[k](i))]
  const classify=t=>t<0?'paint':t<=1?'trim':t<=2?'brake':t<=3?'rim':t===4?'glyph':t===5?'cabin':t===6?'factory':null
  for(let id=0;id<33;id++){
    if(id===31)continue
    const f=stockFinish(id),paint=f.coat??paints[f.paint][1],rim=rims[f.rim][1],car=makeCar(paint,'hero',id,{},true)
    try{
      car.userData.customize(paint,false,rim);car.userData.drive(.42,.85,.7,.08,-.06,-.72);car.updateMatrixWorld(true)
      let body,wheel
      car.traverse(o=>{if(o.geometry?.attributes.finish)(o.isInstancedMesh?(wheel=o):(body=o))})
      const material=body.material
      if(JSON.stringify(material.defines)!=='{"SOLID_COAT":1}'||wheel.material!==material)throw Error('profile')
      if(sourceV===undefined){
        sourceV=material.vertexShader;sourceF=material.fragmentShader
        const texture=material.uniforms.plateFont.value
        if(!texture?.isCanvasTexture||texture.flipY||texture.image.width!==512||texture.image.height!==384||
          texture.minFilter!==T.LinearMipmapLinearFilter||texture.magFilter!==T.LinearFilter||texture.colorSpace!==T.NoColorSpace)
          throw Error('plate atlas ABI')
        // Exact alpha bytes from source CanvasTexture, no synthesized glyphs.
        // Rows top-to-bottom, matching source texture.flipY=false.
        const canvas=texture.image,img=canvas.getContext('2d').getImageData(0,0,512,384).data
        atlas=Array.from(img.filter((_,idx)=>idx%4===3))
      }else if(sourceV!==material.vertexShader||sourceF!==material.fragmentShader)throw Error('source variant drift')
      const bodyModel=body.matrixWorld.toArray(),wheelModel=wheel.matrixWorld.toArray(),paintRGB=material.uniforms.paintColor.value.toArray(),rimRGB=material.uniforms.rimColor.value.toArray()
      function emit(mesh,index,category,mode,label,ordinal,tri=null){
        const srcPlate=new Float32Array(8),length=writeGlyphs(srcPlate,label)
        const model=mode?wheelModel:bodyModel,instance=mode?(wheel.getMatrixAt(ordinal%4,mat),mat.toArray()):identity
        const worldEye=[3.1+(ordinal%3)*.51,1.9+(ordinal%4)*.37,5.6-(ordinal%2)*2.1,.7]
        const vertices=tri?tri.map(i=>get(mesh.geometry,i)):[get(mesh.geometry,index)]
        cases.push({vehicle:id,mode,category,name:[id,mode,category,ordinal].join('.'),vertices,model,instance,eyeBrake:worldEye,paint:paintRGB,rim:rimRGB,
          slots:[...srcPlate],length})
      }
      const byVehicle={}
      for(const [mesh,mode] of [[body,0],[wheel,1]]){
        const g=mesh.geometry,f=g.attributes.finish,buckets={}
        // Sample actual referenced vertices of each source finish class.
        for(const v of new Set(g.index.array)){
          const k=classify(f.getW(v));if(!k)throw Error('unknown finish')
          ;(buckets[k]??=[]).push(v)
        }
        byVehicle[mode]=Object.keys(buckets)
        for(const [kind,bucket] of Object.entries(buckets)){
          if(kind==='glyph'){
            // All authored slots; actual source plate glyph indices incl 8th
            // collapsed for short plates. Compare transform + atlas UV too.
            const slots=new Map()
            for(const v of bucket){
              const slot=f.getX(v);if(!slots.has(slot))slots.set(slot,v)
            }
            let n=0
            // Interior glyph UV samples use actual source triangle corners
            // rather than fabricated UVs at a chosen texel.
            for(let off=0;off<g.index.count;off+=3){
              const tri=Array.from(g.index.array.subarray(off,off+3))
              if(tri.every(v=>f.getW(v)===4))emit(mesh,tri[0],'glyph-interior',mode,'ABCDEFGH',n++,tri)
            }
            n=0
            for(const v of slots.values())for(const label of ['','★Z','Б7?HIGH♥'])emit(mesh,v,kind,mode,label,n++)
          }else{
            for(let n=0;n<3;n++)emit(mesh,bucket[Math.floor((n+.5)*bucket.length/3)],kind,mode,'',n+1)
          }
        }
        if(!mode){
          let count=0
          for(let offset=0;offset<g.index.count;offset+=3){
            const tri=Array.from(g.index.array.subarray(offset,offset+3))
            const kinds=tri.map(i=>classify(f.getW(i)))
            if(new Set(kinds).size>1){
              if(kinds.some(k=>k!=='paint'&&k!=='factory'))throw Error('new mixed finish family')
              mixes.push({id,offset,kinds});emit(mesh,tri[0],'mixed.paint.factory',0,'',count++,tri)
            }
          }
        }
      }
      coverage[id]=byVehicle
    }finally{car.userData.release()}
  }
  return {sourceV,sourceF,atlas,alphabet,cases,plates,coverage,mixes,threeRevision:T.REVISION}
}
