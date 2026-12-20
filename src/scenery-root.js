import {Group} from 'three'

// These roots are mutually exclusive screen modes, not simulation transforms.
// Three skips drawing invisible nodes but still visits their descendants in
// updateMatrixWorld. Defer that walk until this scenery is shown again.
export class SceneryRoot extends Group{
  updateMatrixWorld(force){
    if(this.visible)super.updateMatrixWorld(force)
    else if(force)this.matrixWorldNeedsUpdate=true
  }
}
