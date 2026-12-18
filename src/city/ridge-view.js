import * as T from 'three'
import {makeTouge} from '../touge-scenery.js'
import {selectPass,downhill} from '../touge-track.js'
import {skies} from '../touge-sky.js'
import {ridgeOf,crest,end,mountain} from './climbs.js'
import {roadData,sampleRoad,mouthHeight} from './ridge-road.js'
import {paintMouth,deck} from './ridge-art.js'
import {size,smooth} from './atlas.js'
import {makeReturnLens} from './return-lens.js'
import {TileWriter} from './blocks-view.js'
import {indexWindow,drawWindow} from '../draw-window.js'

function tint(c,rgb){
  c.set((rgb>>16)/255,(rgb>>8&255)/255,(rgb&255)/255)
}

// A pair of lit vapour screens closes the far mouth while streaming the valley.
// Both views have the same road, rings, camera, tyre marks and car transforms.
function vapour(scene,u){
  const curtains=new T.Group()
  const mat=new T.ShaderMaterial({
    uniforms:{mist:{value:0},ink:{value:new T.Vector3()},clock:u.clock},
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec3 ink;
      uniform float mist,clock;
      varying vec2 coord;
      void main(){
        float wave=sin(clock*1.1+coord.x*12.+coord.y*4.)*.06;
        float light=dot(coord-.5,coord-.5);
        vec3 hue=mix(ink,vec3(.21,.89,1.),coord.x);
        vec3 color=hue*(.23+wave+.57*exp(-light*7.))+vec3(.46,.42,.49)*exp(-light*11.);
        gl_FragColor=sRGBTransferEOTF(vec4(color,mist));
      }`,
    side:T.DoubleSide,transparent:true,depthWrite:false
  })
  const front=new T.Mesh(new T.PlaneGeometry(14,7.4),mat)
  const back=front.clone()
  curtains.add(front,back)
  scene.add(curtains)
  return (g,d)=>{
    const fade=g?smooth(31,53,d)*(1-smooth(63,80,d)):0
    curtains.visible=fade>0
    if(!fade)return
    mat.uniforms.mist.value=fade
    tint(mat.uniforms.ink.value,g.ink)
    front.position.set(g.x,mouthHeight(g,85)+3.28,g.z+g.dir*85)
    back.position.set(g.x,mouthHeight(g,23)+3.28,g.z+g.dir*23)
  }
}

// Mountains are continuations of a city street in world metres. Translate
// the whole background across a city wrap, never the driver's local frame.
const qStart=(p,g)=>(p.x-g.x)*g.dir>1

export function makeRidge(scene,u,facade,inner){
  const root=new T.Group()
  scene.add(root)
  const effect=vapour(scene,u),lens=makeReturnLens(scene)
  const anchor={},q={}
  let draw,gate,writer,framesAway=0
  function section(s,t){
    const path=roadData(gate)
    writer??=new TileWriter()
    if(t===downhill.length)paintMouth(writer,gate,true)
    deck(writer,gate,crest-t,s?crest-s:end)
    const deckMesh=new T.Mesh(writer.finish(),facade)
    const sign=gate.dir
    deckMesh.scale.set(sign,1,sign)
    deckMesh.position.set(-path.X*sign,-path.Y,-path.Z*sign)
    deckMesh.matrixAutoUpdate=false
    deckMesh.updateMatrix()
    // Lane paint stays in city coordinates. Transform bounds only once
    // into the same local frame as the rest of the folded valley.
    const geo=deckMesh.geometry
    geo.computeBoundingSphere()
    deckMesh.userData.window=indexWindow(geo,deckMesh.matrix)
    deckMesh.userData.sphere=geo.boundingSphere.clone().applyMatrix4(deckMesh.matrix)
    return deckMesh
  }
  function showDeck(mesh,offset,frustum,eye,range){
    const {window,sphere}=mesh.userData
    mesh.visible=drawWindow(mesh.geometry,window,offset,frustum,eye,range)
    if(!mesh.visible)return
    const margin=range*.88*.76-sphere.radius-.05
    mesh.material=margin>0&&eye.distanceToSquared(sphere.center)<margin*margin?inner:facade
    mesh.renderOrder=mesh.material===inner?0:1
  }
  function render(game,camera,visibility,reduced){
    const p=game.player
    gate=ridgeOf(p)
    lens.city(gate,game,camera,reduced)
    root.visible=mountain(p)
    effect(gate,p.climb)
    if(!gate){
      // A quick U-turn reuses the loaded view. Once clear, release one
      // mountain section per frame instead of deleting the whole valley.
      if(draw&&framesAway>=72&&framesAway<96&&!render.trim())framesAway=96
      if(framesAway<96)framesAway++
      return false
    }
    framesAway=0
    selectPass(gate.index)
    draw??=makeTouge(root,u,{section,showDeck})
    if(!root.visible){
      draw.prepare(p.climb<20&&qStart(p,gate))
      return false
    }
    const [fog,accent,sky]=skies[gate.index]
    scene.fog.color.setHex(fog)
    scene.fog.near=23
    scene.fog.far=visibility.valley*(.84-.38*u.storm.value.z)
    u.reach.value=visibility.valley
    u.abyss.value=u.submerged.value=u.magic.value=0
    u.twilight.value=.9
    tint(u.zenith.value,sky)
    tint(u.haze.value,fog)
    tint(u.accent.value,accent)
    u.horizonColor.value.copy(u.haze.value)
    const path=roadData(gate)
    sampleRoad(gate,p.climb,q)
    anchor.turn=gate.dir>0?0:Math.PI
    anchor.x=path.X+size*Math.round((p.x-q.x)/size)
    anchor.y=path.Y
    anchor.z=path.Z+size*Math.round((p.z-q.z)/size)
    draw(camera,downhill,crest-p.climb,anchor)
    return true
  }
  render.trim=()=>{
    if(draw?.trim())return true
    writer=null
    return false
  }
  render.release=()=>{writer=null;draw?.release()}
  return render
}
