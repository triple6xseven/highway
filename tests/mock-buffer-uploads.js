import {WebGLAttributes} from 'three/src/renderers/webgl/WebGLAttributes.js'

export function mockBufferUploads(){
  const gl={FLOAT:0x1406,ARRAY_BUFFER:0x8892}
  let active,next=0
  const buffers=new Map(),calls=[]
  gl.createBuffer=()=>++next
  gl.bindBuffer=(type,id)=>{active=id}
  gl.bufferData=(type,source)=>{
    buffers.set(active,source.slice())
    calls.push({type:'allocate',bytes:source.byteLength})
  }
  gl.bufferSubData=(type,offset,source,start=0,count=source.length)=>{
    buffers.get(active).set(source.subarray(start,start+count),offset/source.BYTES_PER_ELEMENT)
    calls.push({type:'update',bytes:count*source.BYTES_PER_ELEMENT})
  }
  gl.deleteBuffer=id=>buffers.delete(id)
  const attributes=WebGLAttributes(gl)
  return {calls,
    upload(field){attributes.update(field,gl.ARRAY_BUFFER);return buffers.get(attributes.get(field).buffer)},
    drop(field){attributes.remove(field)}
  }
}
