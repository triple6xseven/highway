import {DataTexture,NearestFilter,Sprite,SpriteMaterial,SRGBColorSpace} from 'three'
import {crestWidth,crestHeight,crestPoses,paintRecoveryCrest} from './recovery-crest-art.js'

export const RECOVERY_CREST_SECONDS=.9

// Render-only. The packet/tape or local recovery owns time, not the sprite:
// switching view, replay seeking and backgrounding cannot generate a second event.
export function createRecoveryCrests({capacity=6}={}){
  const slots=new Array(capacity)
  let maps=null,closed=false
  function textureFrames(){
    const atlas=new DataTexture(paintRecoveryCrest(),crestWidth*crestPoses,crestHeight)
    atlas.colorSpace=SRGBColorSpace
    atlas.magFilter=atlas.minFilter=NearestFilter
    atlas.generateMipmaps=false
    atlas.repeat.x=1/crestPoses
    // Same data source and GPU sampler settings. UV frame windows do not require new uploads.
    maps=[atlas,atlas.clone(),atlas.clone()]
    for(let i=0;i<maps.length;i++){maps[i].offset.x=i/crestPoses;maps[i].needsUpdate=true}
  }
  function ensure(slot){
    if(!maps)textureFrames()
    let crest=slots[slot]
    if(!crest){
      const mat=new SpriteMaterial({map:maps[1],transparent:true,depthWrite:false,depthTest:true,toneMapped:false})
      crest=slots[slot]=new Sprite(mat)
      crest.name='Recovery angel'
      crest.renderOrder=3 // after glass and translucent echo body, still hidden by opaque scenery
    }
    return crest
  }
  // Optional preparation by an existing, renderer-owned idle menu. The
  // exact local sprite and shared atlas are reused on the first recovery.
  // Do not add a scene child, advance an event, warm peers or touch GL here.
  function prepareLocal(){return closed||!slots.length?null:ensure(0)}
  function hide(slot){slots[slot]?.removeFromParent()}
  function clear(){for(let i=0;i<slots.length;i++)hide(i)}
  function draw(scene,slot,anchor,remaining,reduced=false){
    if(closed||!Number.isInteger(slot)||slot<0||slot>=capacity)return false
    if(!scene||!anchor||anchor.visible===false||!(remaining>0&&remaining<=RECOVERY_CREST_SECONDS)){
      hide(slot);return false
    }
    const crest=ensure(slot)
    if(crest.parent!==scene)scene.add(crest)
    const phase=1-remaining/RECOVERY_CREST_SECONDS
    const frame=reduced?1:phase<.12?0:phase<.25?2:phase<.7?1:2
    crest.material.map=maps[frame]
    crest.material.opacity=Math.min(1,.52+phase*6,remaining/.21)*(reduced?.88:1)
    // Position is the same interpolated chassis used for this view. Do not inherit roll/scale;
    // it must remain upright above a tall kit or tumbled car. Sprite faces this view's camera.
    if(anchor.getWorldPosition)anchor.getWorldPosition(crest.position)
    else crest.position.copy(anchor)
    // Stock mesh clearance checked against the entire fleet, including Bingo’s tall fin.
    const height=(anchor.userData?.tallWing?3.64:2.50)+(reduced?0:.46*phase*(2-phase))
    crest.position.y+=height
    scene.worldToLocal(crest.position)
    const width=reduced?2.35:2.35*(.92+.08*Math.min(1,phase*5))
    crest.scale.set(width,width*crestHeight/crestWidth,1)
    crest.userData.labelHeight=height+crest.scale.y*.5+.15
    // City deliberately disables scene.matrixWorldAutoUpdate.
    crest.updateMatrixWorld(true)
    return true
  }
  function dispose(){
    if(closed)return
    closed=true;clear()
    for(const crest of slots)crest?.material.dispose()
    for(const tex of maps||[])tex.dispose()
    maps=null;slots.length=0
  }
  function labelHeight(slot,fallback){return slots[slot]?.parent?slots[slot].userData.labelHeight:fallback}
  return {draw,prepareLocal,hide,clear,dispose,labelHeight}
}
