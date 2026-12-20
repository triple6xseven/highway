import {Box3,Sphere} from 'three'
import {indexWindow} from '../draw-window.js'

// Every real TileWriter vertex is indexed. Unused corner-lane slots only
// repeat vertex zero. The union of the draw windows is the same tile box,
// without a separate pass through its packed positions just to find extrema.
export function prepareTileWindow(geometry){
  const window=indexWindow(geometry),bounds=window.bounds
  const box=geometry.boundingBox=new Box3(),{min,max}=box
  for(let i=0;i<bounds.length;i+=6){
    min.x=Math.min(min.x,bounds[i]);min.y=Math.min(min.y,bounds[i+1]);min.z=Math.min(min.z,bounds[i+2])
    max.x=Math.max(max.x,bounds[i+3]);max.y=Math.max(max.y,bounds[i+4]);max.z=Math.max(max.z,bounds[i+5])
  }
  const sphere=geometry.boundingSphere=new Sphere()
  const center=box.getCenter(sphere.center),points=geometry.attributes.position.array
  let radius2=0
  for(let i=0;i<points.length;i+=3){
    const x=points[i]-center.x,y=points[i+1]-center.y,z=points[i+2]-center.z
    radius2=Math.max(radius2,x*x+y*y+z*z)
  }
  sphere.radius=Math.sqrt(radius2)
  return window
}
