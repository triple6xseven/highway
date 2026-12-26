import * as T from 'three'

// One immutable copy of the scene depth per frame, and only if a real
// full-tier smoke draw needs it. Sampling the live depth attachment would
// be illegal framebuffer feedback. This path shares the AO scene depth;
// the compact/phone path never allocates or copies a second attachment.
export const smokeDepthPixelLimit=4200000
const activeScopes=new WeakMap()
export function makeSmokeDepth(renderer){
  const gl=renderer.getContext()
  let target,frame=null,copy,copyFbo,copied=false,attempted=false,copies=0,maskUsed=false,failedWidth=0,failedHeight=0
  const viewport=new T.Vector4()
  function release(){
    end()
    copy?.dispose();copy=copyFbo=undefined;failedWidth=failedHeight=0
  }
  function begin(scene,view,destination,maskAO=false){
    end()
    const projection=view.projectionMatrix.elements
    if(typeof gl.blitFramebuffer!=='function'||!view.isPerspectiveCamera||projection[11]!==-1||projection[10]>=-1||projection[14]>=0||destination.samples!==0||destination.depthTexture?.type!==T.UnsignedIntType||
      destination.depthTexture.format!==T.DepthFormat||destination.stencilBuffer||
      destination.width*destination.height>smokeDepthPixelLimit||gl.isContextLost()){release();return}
    target=destination
    frame={scene,view,maskAO}
    activeScopes.set(renderer,bind)
  }
  function end(){
    if(activeScopes.get(renderer)===bind)activeScopes.delete(renderer)
    target=frame=null;copied=attempted=maskUsed=false
  }
  function capture(){
    const w=target.width,h=target.height
    if(w===failedWidth&&h===failedHeight)return false
    renderer.getCurrentViewport(viewport)
    if(viewport.x!==0||viewport.y!==0||viewport.z!==w||viewport.w!==h||gl.isEnabled(gl.SCISSOR_TEST))return false
    const draw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    if(!draw||draw!==read)return false
    if(!copy||copy.width!==w||copy.height!==h){
      copy?.dispose();copyFbo=undefined
      const depth=new T.DepthTexture(w,h,T.UnsignedIntType)
      depth.minFilter=depth.magFilter=T.NearestFilter
      copy=new T.WebGLRenderTarget(w,h,{format:T.RedFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,
        depthTexture:depth,depthBuffer:true,stencilBuffer:false})
      // Three owns attachment creation, size and disposal. Initialization
      // temporarily binds framebuffers, so every path restores the source.
      try{
        renderer.setRenderTarget(copy)
        // The private attachments remain fixed until resize, release or
        // context loss. Querying completeness every smoke frame can sync.
        if(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE)
          copyFbo=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
      }finally{
        renderer.setRenderTarget(target)
      }
      if(!copyFbo){
        copy.dispose();copy=undefined;failedWidth=w;failedHeight=h;return false
      }
    }
    try{
      // This is the one isolated raw blit. Restore actual targets and
      // viewport before Three submits the waiting smoke draw. No color
      // resolve, opaque re-render or renderer render-list mutation.
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,copyFbo)
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.DEPTH_BUFFER_BIT,gl.NEAREST)
      copies++
      return true
    }finally{
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw) // READ was not rebound by the blit
    }
  }
  function bind(scene,view,uniforms,needsDepth){
    if(!frame||scene!==frame.scene||view!==frame.view||renderer.getRenderTarget()!==target)return
    if(frame.maskAO)maskUsed=true
    if(!needsDepth)return frame.maskAO
    if(!attempted){
      attempted=true
      try{copied=capture()}catch{
        failedWidth=target.width;failedHeight=target.height
        copy?.dispose();copy=copyFbo=undefined
        copied=false
      }
    }
    if(!copied||gl.isContextLost())return frame.maskAO
    const p=view.projectionMatrix.elements
    uniforms.smokeDepth.value=copy.depthTexture
    uniforms.smokeProjection.value.set(p[10],p[14],view.near)
    uniforms.smokeDepthLive.value=1
    return frame.maskAO
  }
  return {begin,end,release,maskUsed:()=>maskUsed,report:()=>({copies,allocatedPixels:copy?copy.width*copy.height:0})}
}

export function bindSmokeDepth(renderer,scene,view,uniforms,needsDepth=true){
  uniforms.smokeDepthLive.value=0
  uniforms.smokeDepth.value=null
  return !!activeScopes.get(renderer)?.(scene,view,uniforms,needsDepth)
}
