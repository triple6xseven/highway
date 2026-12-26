import {Group,Scene} from 'three'

// Only the primary, original-road and valley presentation containers use this
// walk. Their direct children's visibility is final before submission. Hidden
// actors/batches do not need world transforms until they are drawable again.
// Keep Three's own transform/update hooks for every visible child (including
// pass windows); never patch Object3D or short-circuit explicit physics reads.
function updatePresentationRoot(root,force){
  if(!root.visible){if(force)root.matrixWorldNeedsUpdate=true;return}
  const changed=force||root.matrixWorldNeedsUpdate||root.matrixAutoUpdate
  root.updateWorldMatrix(false,false,force)
  for(const child of root.children){
    if(child.visible)child.updateMatrixWorld(changed)
    // Defer inherited parent changes, including while a whole branch is hidden.
    else if(changed)child.matrixWorldNeedsUpdate=true
  }
}
// A fixed-transform child may arrive from a different owner. Its old world
// matrix cannot be reused even if neither local transform changed.
const mounted=event=>{event.child.matrixWorldNeedsUpdate=true}
export class SceneryRoot extends Group{
  constructor(){super();this.addEventListener('childadded',mounted)}
  updateMatrixWorld(force){updatePresentationRoot(this,force)}
}
export class RoadScene extends Scene{
  constructor(){super();this.addEventListener('childadded',mounted)}
  updateMatrixWorld(force){updatePresentationRoot(this,force)}
}
