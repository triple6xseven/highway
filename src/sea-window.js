import {BufferAttribute,BufferGeometry,Frustum,Matrix4} from 'three'

// One element buffer ordered by wave-grid rows. The vertex shader ignores
// modelMatrix; X/Z are fixed world coordinates and the two waves sum to at
// most .59 m of vertical displacement. Keep the whole row if any part of
// its conservative box could cross the camera's frustum (also at the seam).
export const waveGrid=Object.freeze({width:930,depth:500,columns:130,rows:100,
  offset:204,level:-3.6,arcadeDrop:55,swell:.28,chop:.31})
// The shader replaces Y with the tide; only the original row-major XZ and
// triangle winding are inputs. Write them directly instead of generating and
// rotating a complete position/normal/UV plane for every renderer owner.
export function makeSeaGeometry(){
  const {width,depth,columns,rows}=waveGrid
  const verts=columns+1,dx=width/columns,dz=depth/rows
  const positions=new Float32Array(verts*(rows+1)*3),indices=new Uint16Array(columns*rows*6)
  for(let row=0,p=0,k=0;row<=rows;row++){
    const z=row*dz-depth/2
    for(let col=0;col<=columns;col++,p+=3){
      positions[p]=col*dx-width/2;positions[p+2]=z
      if(row===rows||col===columns)continue
      const a=row*verts+col,b=a+verts
      indices[k++]=a;indices[k++]=b;indices[k++]=a+1
      indices[k++]=b;indices[k++]=b+1;indices[k++]=a+1
    }
  }
  const sea=new BufferGeometry()
  sea.setIndex(new BufferAttribute(indices,1))
  return sea.setAttribute('position',new BufferAttribute(positions,3))
}
export function prepareSeaWindow(geometry){
  const frustum=new Frustum(),clip=new Matrix4()
  const {width,depth,columns,rows,offset,level,arcadeDrop,swell,chop}=waveGrid
  const stride=depth/rows,step=columns*6,height=swell+chop
  return (camera,direction,wide)=>{
    camera.updateWorldMatrix(true,false)
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const y=level-arcadeDrop*wide,z=-depth*.5-offset*direction
    let lo=0,hi=rows
    for(const plane of frustum.planes){
      const n=plane.normal
      // Max signed distance over X/Y at the low-Z edge of the first row.
      // Keep another 10 cm beyond the analytical wave envelope to cover
      // float transform/clip differences on mobile GPUs.
      const support=plane.constant+width*.5*Math.abs(n.x)+n.y*y+height*Math.abs(n.y)+n.z*z+.1
      const slope=n.z*stride
      if(slope>0)lo=Math.max(lo,Math.floor(-support/slope))
      else if(slope<0)hi=Math.min(hi,Math.ceil(-support/slope))
      else if(support<0){hi=0;break}
    }
    const start=Math.min(rows,lo)*step,count=Math.max(0,hi-lo)*step
    if(geometry.drawRange.start!==start||geometry.drawRange.count!==count)geometry.setDrawRange(start,count)
  }
}
