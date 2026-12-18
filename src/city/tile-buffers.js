import {BufferGeometry,GLBufferAttribute} from 'three'

// Static CPU tiles are immutable and can be used again after context loss.
// Only visible and predicted tiles need a pair of GPU buffers. The copy
// target leaves Three's VAO, array and element bindings untouched.
const spareLimit=192*1024
export function tileBuffers(gl,stream){
  const free=[]
  const target=gl.COPY_WRITE_BUFFER
  function upload(dst,src,refill){
    gl.bindBuffer(target,dst.buffer)
    if(refill)gl.bufferSubData(target,0,src.array)
    else gl.bufferData(target,src.array,gl.STATIC_DRAW)
    dst.count=src.count
  }
  function allocate(){
    const pos=gl.createBuffer(),tint=gl.createBuffer()
    // Context loss can happen in the middle of a draw, before the event
    // reaches the canvas. Never attach a half-created pair to a mesh.
    if(!pos||!tint){
      if(pos)gl.deleteBuffer(pos)
      if(tint)gl.deleteBuffer(tint)
      return null
    }
    const g=new BufferGeometry()
    g.setAttribute('position',new GLBufferAttribute(pos,gl.FLOAT,3,4,0))
    g.setAttribute('tint',new GLBufferAttribute(tint,gl.UNSIGNED_BYTE,4,1,0))
    return g
  }
  function enter(mesh){
    const src=mesh.geometry
    const {position,tint}=src.attributes
    const size=position.array.byteLength+tint.array.byteLength
    let best=-1
    for(let i=0;i<free.length;i++){
      const bytes=free[i].userData.bytes
      if(bytes>=size&&(best<0||bytes<free[best].userData.bytes))best=i
    }
    const g=best>=0?free.splice(best,1)[0]:free.pop()||allocate()
    if(!g)return
    const bytes=g.userData.bytes||0
    stream.spareBytes-=bytes
    if(bytes)stream.reused++
    // A dense downtown tile must not leave a large allocation on a
    // much smaller park. Limit slack while retaining the same GL names.
    const refill=bytes>=size&&bytes<=size*1.25+2048
    if(refill)stream.refills++
    upload(g.attributes.position,position,refill)
    upload(g.attributes.tint,tint,refill)
    gl.bindBuffer(target,null)
    g.userData.bytes=refill?bytes:size
    stream.liveBytes+=g.userData.bytes
    g.boundingSphere=src.boundingSphere
    g.boundingBox=src.boundingBox
    g.setIndex(src.index)
    g.setDrawRange(src.drawRange.start,src.drawRange.count)
    mesh.userData.source=src
    mesh.geometry=g
  }
  function drop(g){
    // Shared index data belongs to the city. Even a predicted tile that
    // was never submitted to Three must release both native buffers.
    const {position,tint}=g.attributes
    g.setIndex(null)
    g.deleteAttribute('position')
    g.deleteAttribute('tint')
    g.dispose()
    gl.deleteBuffer(position.buffer)
    gl.deleteBuffer(tint.buffer)
  }
  function leave(mesh){
    const g=mesh.geometry
    if(!mesh.userData.source){
      // Three may have drawn the original geometry after allocation failed.
      const index=g.index
      g.setIndex(null)
      g.dispose()
      g.setIndex(index)
      return
    }
    mesh.geometry=mesh.userData.source
    mesh.userData.source=null
    const bytes=g.userData.bytes
    stream.liveBytes-=bytes
    if(bytes>spareLimit){drop(g);return}
    while(free.length>=6||stream.spareBytes+bytes>spareLimit){
      const oldest=free.shift()
      stream.spareBytes-=oldest.userData.bytes
      drop(oldest)
    }
    free.push(g)
    stream.spareBytes+=bytes
  }
  function restore(list){
    // All GL names are invalid after a reset. Three recreates the shared
    // indices. Reattach the original CPU geometry until next visibility.
    free.length=0
    for(const mesh of list){
      const data=mesh.userData
      if(data.source)mesh.geometry=data.source
      data.source=null
      data.seen=0
      data.warm=false
    }
    stream.liveBytes=stream.spareBytes=0
  }
  return {enter,leave,restore}
}
