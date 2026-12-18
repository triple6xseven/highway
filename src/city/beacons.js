import * as T from 'three'
import {elevation,wrap} from './atlas.js'
import {finishRadius} from './sprint.js'

// A finish can be approached from any street. One indexed batch uses
// the existing neon facade shader and the exact gameplay radius.
export function raceBeacon(scene,facade,Geometry){
  let marker
  return game=>{
    const f=game.arena?.goal??game.match?.battle?.goal,p=game.player
    if(!f||p.ridge){if(marker)marker.visible=false;return}
    const x=wrap(f.x-p.x),z=wrap(f.z-p.z)
    if(x*x+z*z>410*410){if(marker)marker.visible=false;return}
    if(!marker){
      const shape=new Geometry()
      const pink=0xff4b99,ice=0x77fffb,bright=0xfffaff,dark=0x281638
      const pt=(i,r,h)=>[Math.cos(i*Math.PI/32)*r,h,Math.sin(i*Math.PI/32)*r]
      for(let i=0;i<64;i++){
        const span=(r,h,dr,dh,hex,mode=2)=>shape.quad(pt(i,r,h),pt(i+1,r,h),
          pt(i+1,r+dr,h+dh),pt(i,r+dr,h+dh),hex,mode)
        span(finishRadius,-.4,0,.68,pink)
        span(finishRadius-.09,.25,-.82,0,i%4<2?bright:dark)
        span(finishRadius,5.6,0,.12,ice)
        span(finishRadius,5.8,0,.75,i%2?dark:bright)
        span(finishRadius,6.55,0,.75,i%2?bright:dark)
        span(finishRadius,7.3,0,.22,pink)
        if((i+4)%8===0){
          const [a,,b]=pt(i,finishRadius,0)
          shape.box(a,0,b,.155,8,.155,pink,2)
          shape.box(a,7.97,b,.38,.38,.38,ice,2)
        }
      }
      for(const sign of [-1,1])for(let dir=0;dir<2;dir++)for(let j=0;j<3;j++){
        const point=(x,y)=>dir?[0,y,x*sign]:[x*sign,y,0],h=8.7+j*2.08
        shape.quad(point(0,h),point(3.28,h+1.53),point(3.28,h+2.35),point(0,h+.82),j===1?ice:pink,2)
      }
      shape.box(0,14.4,0,.21,61,.21,pink,2)
      marker=new T.Mesh(shape.finish(),facade)
      scene.add(marker)
    }
    marker.visible=true
    marker.position.set(p.x+x,elevation(f.x,f.z),p.z+z)
    marker.updateMatrixWorld()
  }
}
