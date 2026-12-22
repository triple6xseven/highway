import assert from 'node:assert/strict'
import test from 'node:test'
import {BoxGeometry,DoubleSide,Group,Mesh,MeshBasicMaterial,PerspectiveCamera,Raycaster,Vector3} from 'three'
import {MountainChaseLead,mountainDepth,mountainSpan,mountainYaw,mountainZoom} from '../src/mountain-camera.js'
import {buildOrbitalViaduct} from '../src/touge-orbital-distance.js'
import {mountainSampler,tougeCourse} from '../src/touge-track.js'
import {makeTouge} from '../src/touge-scenery.js'

const pass=14,length=2400
const up=new Vector3(0,1,0)

// A centred stock Chase camera at 34 m/s and settled suspension: production
// boom, bank-height contact, landscape lead and lens. This is a geometric
// line-of-sight test, not a substitute for in-motion colour/contrast QA.
function chase(course,s,width,height){
  const aspect=width/height,portrait=aspect<.94,span=mountainSpan(aspect),speed=34
  const theta=course.heading(s),bend=course.heading(s+14)-theta
  const yaw=mountainYaw(0,0,bend),lead=new MountainChaseLead()
  if(!portrait)for(let t=0;t<60;t++)lead.update(course.heading,s,theta,bend,speed,0,1/60,false)
  const boom=mountainDepth(false,portrait,false,false,1,0,0),z=boom+.32*lead.opening
  const x=-boom*Math.sin(yaw)*.76+lead.shoulder
  const y=Math.min(3.84,2.74*span)+.10*lead.opening+course.surface(s-z,x,{}).y-course.height(s)
  const camera=new PerspectiveCamera(2*Math.atan(span*.493*mountainZoom(0,(speed-25)/49,0,0,0,1))*180/Math.PI,aspect,.1,760)
  camera.position.set(x,y,z)
  camera.rotation.set(Math.atan(course.grade(s))*.81,-yaw-lead.yaw,0,'YXZ')
  camera.rotateZ(Math.max(-.105,Math.min(.105,course.bank(s)*.30)))
  const horizon=(portrait?.428:.399)-.012*lead.opening
  camera.setViewOffset(width,height,0,(.5-horizon)*height,width,height)
  // Convert the camera from the game's rebased frame to the static mesh
  // frame, just as the real scenery update does for its eye and frustum.
  const origin=course.point(course.station(s),0,new Vector3())
  camera.rotateOnWorldAxis(up,-theta)
  camera.position.applyAxisAngle(up,-theta).add(origin)
  camera.updateMatrixWorld()
  return camera
}

function firstBlocker(ray,eye,target,meshes){
  ray.ray.origin.copy(eye)
  ray.ray.direction.copy(target).sub(eye)
  ray.far=ray.ray.direction.length()-.02
  ray.ray.direction.normalize()
  return ray.intersectObjects(meshes,false)[0]
}

test('Orbital scenery leaves the upcoming lanes visible in phone landscape and portrait Chase, both directions',()=>{
  const prepare=makeTouge(new Group(),{valleyRange:{value:300}},null,pass)
  const proofMaterial=new MeshBasicMaterial({side:DoubleSide}),meshes=[]
  const lap=mountainSampler(pass).point(length,0,new Vector3())
  const ray=new Raycaster(),target=new Vector3(),clip=new Vector3()
  const blocker=new Mesh(new BoxGeometry(2,2,2),proofMaterial)
  const horizon=buildOrbitalViaduct(mountainSampler(pass),tougeCourse(1,pass).halfWidth)
  let rays=0
  try{
    // Use real finished opaque geometry, not only the vertices or the prop
    // centres. Include neighbouring copies across the technical lap seam.
    for(let i=0;i<20;i++){
      const g=prepare.prepare(i*120+60,0,pass).children[0].geometry
      g.computeBoundingBox();g.computeBoundingSphere()
      for(const cycle of [-1,0,1]){
        const mesh=new Mesh(g,proofMaterial)
        mesh.position.copy(lap).multiplyScalar(cycle)
        mesh.updateMatrixWorld(true)
        mesh.name=`section ${i} lap ${cycle}`
        meshes.push(mesh)
      }
    }
    // Check the actual world-space horizon triangles too. The duplicated
    // distant driving ribbon itself is discarded by the shader this close.
    const profile=horizon.getAttribute('orbitalProfile'),faces=[]
    for(let i=0;i<horizon.index.count;i+=3){
      const a=horizon.index.getX(i)
      if(profile.getZ(a)>5.5)faces.push(a,horizon.index.getX(i+1),horizon.index.getX(i+2))
    }
    if(faces.length){
      horizon.setIndex(faces);horizon.computeBoundingBox();horizon.computeBoundingSphere()
      for(const cycle of [-1,0,1]){
        const mesh=new Mesh(horizon,proofMaterial)
        mesh.position.copy(lap).multiplyScalar(cycle);mesh.updateMatrixWorld(true)
        mesh.name=`horizon lap ${cycle}`;meshes.push(mesh)
      }
    }
    for(const direction of [1,-1])for(const [width,height] of [[896,414],[414,896]]){
      const course=tougeCourse(direction,pass)
      for(let s=0;s<length;s+=20){
        const cam=chase(course,s,width,height)
        for(const ahead of [15,30])for(const lane of [-2,0,2]){
          course.point(course.station(s+ahead),direction*lane,target)
          target.y+=.10 // lane paint, not a sightline to a floating gate
          clip.copy(target).project(cam)
          const pose=`${width}×${height} dir ${direction}, station ${s}, +${ahead}m, lane ${lane}`
          assert(Math.abs(clip.x)<1&&Math.abs(clip.y)<1&&Math.abs(clip.z)<1,`Road left frame: ${pose}`)
          const hit=firstBlocker(ray,cam.position,target,meshes)
          assert(!hit,`Road blocked by ${hit?.object.name} at ${hit?.distance}m: ${pose}`)
          if(s===0&&lane===0&&ahead===15){
            // Negative control: if a future part blocks the lane, the same
            // ray and mesh tests must actually detect it in each format.
            blocker.position.lerpVectors(cam.position,target,.5);blocker.updateMatrixWorld(true)
            assert(firstBlocker(ray,cam.position,target,[blocker]),`Control not detected: ${pose}`)
          }
          rays++
        }
      }
    }
    assert.equal(rays,2880)
  }finally{prepare.release();horizon.dispose();blocker.geometry.dispose();proofMaterial.dispose()}
})
