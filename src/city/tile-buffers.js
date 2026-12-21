import {BufferGeometry,GLBufferAttribute} from 'three'

// Static CPU tiles are immutable and can be used again after context loss.
// Only visible and predicted tiles need GPU storage. COPY_WRITE_BUFFER
// leaves the scene's VAO, array and element bindings untouched on uploads.
const spareLimit=192*1024
export function tileBuffers(gl,stream){
  const free=[],elements=[]
  stream.uploadedBytes=0
  const target=gl.COPY_WRITE_BUFFER

  // WebGL 2 classifies an index buffer by its first binding. Reserve empty
  // names together with a temporary VAO, retaining the renderer's current
  // binding. No storage is allocated until a tile actually needs the slot.
  function prime(count){
    const vao=gl.createVertexArray()
    if(!vao)return
    const saved=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
    gl.bindVertexArray(vao)
    for(let i=0;i<count;i++){
      const buffer=gl.createBuffer()
      if(!buffer)break
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer)
      elements.push(buffer)
    }
    gl.bindVertexArray(saved)
    gl.deleteVertexArray(vao)
  }
  function upload(dst,src,refill){
    gl.bindBuffer(target,dst.buffer)
    if(refill)gl.bufferSubData(target,0,src.array)
    else gl.bufferData(target,src.array,gl.STATIC_DRAW)
    dst.count=src.count
  }
  function allocate(compact){
    const pos=gl.createBuffer(),tint=gl.createBuffer()
    // Context loss can happen in the middle of a draw, before the event
    // reaches the canvas. Never attach a partial slot to a mesh.
    if(compact&&!elements.length)prime(12)
    if(!pos||!tint||compact&&!elements.length){
      if(pos)gl.deleteBuffer(pos)
      if(tint)gl.deleteBuffer(tint)
      return null
    }
    const g=new BufferGeometry()
    g.setAttribute('position',new GLBufferAttribute(pos,gl.FLOAT,3,4,0))
    g.setAttribute('tint',new GLBufferAttribute(tint,gl.UNSIGNED_BYTE,4,1,0))
    if(compact)g.userData.faces=elements.pop()
    return g
  }
  function enter(mesh){
    const src=mesh.geometry
    const {position,tint}=src.attributes
    const size=position.array.byteLength+tint.array.byteLength
    const compact=!!src.userData.compact
    const indices=compact?src.index.array.byteLength:0
    // Vertex and element capacities are independent. Prefer a slot
    // that can refill both without reallocating either backing store.
    let best=-1,score=Infinity
    for(let i=0;i<free.length;i++){
      const mem=free[i].userData
      if(!!mem.faces!==compact)continue
      const delta=Math.abs(mem.vertices-size)+Math.abs(mem.indices-indices)
      const penalty=(mem.vertices<size?size:0)+(mem.indices<indices?indices:0)
      if(delta+penalty<score){best=i;score=delta+penalty}
    }
    const g=best>=0?free.splice(best,1)[0]:allocate(compact)
    if(!g)return false
    const mem=g.userData
    if(mem.bytes){
      stream.spareBytes-=mem.bytes
      stream.reused++
    }
    const refill=mem.vertices>=size&&mem.vertices<=size*1.25+2048
    if(refill)stream.refills++
    upload(g.attributes.position,position,refill)
    upload(g.attributes.tint,tint,refill)
    mem.vertices=refill?mem.vertices:size
    if(compact){
      const width=src.index.array.BYTES_PER_ELEMENT
      if(g.index?.elementSize!==width){
        g.setIndex(new GLBufferAttribute(mem.faces,width===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT,1,width,0))
      }
      const reuse=mem.indices>=indices&&mem.indices<=indices*1.25+1024
      upload(g.index,src.index,reuse)
      if(!reuse)mem.indices=indices
    }else{
      g.setIndex(src.index)
      mem.indices=0
    }
    gl.bindBuffer(target,null)
    stream.uploadedBytes+=size+indices
    mem.bytes=mem.vertices+mem.indices
    stream.liveBytes+=mem.bytes
    g.boundingSphere=src.boundingSphere
    g.boundingBox=src.boundingBox
    g.setDrawRange(src.drawRange.start,src.drawRange.count)
    mesh.userData.source=src
    mesh.geometry=g
    return true
  }
  function drop(g){
    // Even a predicted tile that never reached Three must release storage.
    const {position,tint}=g.attributes
    g.setIndex(null)
    g.deleteAttribute('position')
    g.deleteAttribute('tint')
    g.dispose()
    gl.deleteBuffer(position.buffer)
    gl.deleteBuffer(tint.buffer)
    if(g.userData.faces)gl.deleteBuffer(g.userData.faces)
  }
  function leave(mesh,recycle=true){
    const g=mesh.geometry
    if(!mesh.userData.source){
      // Three may have drawn the original geometry after allocation failed.
      const index=g.index
      if(!g.userData.compact)g.setIndex(null)
      g.dispose()
      g.setIndex(index)
      return
    }
    mesh.geometry=mesh.userData.source
    mesh.userData.source=null
    const bytes=g.userData.bytes
    stream.liveBytes-=bytes
    if(!recycle||bytes>spareLimit){drop(g);return}
    while(free.length>=6||stream.spareBytes+bytes>spareLimit){
      const oldest=free.shift()
      stream.spareBytes-=oldest.userData.bytes
      drop(oldest)
    }
    free.push(g)
    stream.spareBytes+=bytes
  }
  function clearSpare(){
    for(const slot of free)drop(slot)
    for(const buffer of elements)gl.deleteBuffer(buffer)
    free.length=elements.length=0
    stream.spareBytes=0
  }
  function restore(list){
    // All GL names are invalid after a reset. Reattach the original CPU
    // geometry until next visibility.
    free.length=elements.length=0
    for(const mesh of list){
      const data=mesh.userData
      if(data.source)mesh.geometry=data.source
      data.source=null
      data.seen=0
      data.warm=false
    }
    stream.liveBytes=stream.spareBytes=0
  }
  return {enter,leave,clearSpare,restore,prime}
}
