#if canImport(Metal) && canImport(CryptoKit)
import Foundation
import Metal
import CryptoKit

/// Actual Apple offscreen correctness test of byte-identical existing sky MSL
/// using the 35 private authentic Stage p13 packets. No drawable/renderer
/// admission or iPhone benchmark. A branch-deletion library is diagnostic only.
private enum Fail:Error {case check(String)}
private func need(_ ok:Bool,_ what:String)throws{if !ok{throw Fail.check(what)}}
private func nonnil<T>(_ x:T?,_ what:String)throws->T{guard let x=x else{throw Fail.check(what)};return x}
private func hash(_ x:Data)->String{SHA256.hash(data:x).map{String(format:"%02x",$0)}.joined()}
private struct State:Decodable{let label:String,tick,scope,width,height:Int;let uniform:[[Float]],projection,modelView:[Float]}
private struct Sample{let color,depth:Data;let gpuMs:Double?}
@main enum SkyReefMetalSourceProbe {
 static func main()throws {
  let a=CommandLine.arguments;try need(a.count==5,"actual Stage states, original sky asset directory, exact native sky metallib, reef-deletion diagnostic native metallib")
  let stateBytes=try Data(contentsOf:URL(fileURLWithPath:a[1]))
  try need(hash(stateBytes)=="0077ed59a00d36e4f59c0be7ec8b6a0c87ec68e42e1225c955147cf46d101071","exact 35 Stage source packets")
  let states=try JSONDecoder().decode([State].self,from:stateBytes)
  try need(states.count==35,"actual packets")
  let asset=URL(fileURLWithPath:a[2],isDirectory:true)
  func pinned(_ name:String,_ digest:String)throws->Data{
   let d=try Data(contentsOf:asset.appendingPathComponent(name));try need(hash(d)==digest,"exact source bytes "+name);return d
  }
  let positions=try pinned("SkyPositions.bin","0d91b37d08d9551784bcd8e894b545f3170f4456a4b5036ed7275fb99a0117ab"),indices=try pinned("SkyIndices.bin","e8fbdc8efee93d554145c26f566b1644aba6eeb2025c670d8e5b0d6cca3865c3")
  let rough=try pinned("Rough.bin","23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3"),tide=try pinned("Tide.bin","50a4dddd69ce81eaa17fcd3c855b8c6f210fc46eaade0c4a9735efedd9401d06")
  try need(positions.count==5940&&indices.count==4992&&rough.count==512*512*4&&tide.count==192*192*4,"original shared geometry/texture byte shape")
  let device=try nonnil(MTLCreateSystemDefaultDevice(),"actual Apple Metal GPU"),queue=try nonnil(device.makeCommandQueue(),"queue")
  let src=try device.makeLibrary(URL:URL(fileURLWithPath:a[3])),mut=try device.makeLibrary(URL:URL(fileURLWithPath:a[4]))
  let markerSource="""
  #include <metal_stdlib>
  using namespace metal;
  vertex float4 skyMarkerVertex(uint k [[vertex_id]]) {
    const float2 a[3] = {float2(-1,-1),float2(3,-1),float2(-1,3)};
    return float4(a[k],0.7f,1.f);
  }
  fragment float4 skyMarkerFragment() {return float4(0.f,1.f,0.f,1.f);}
  """
  let markerLib=try device.makeLibrary(source:markerSource,options:nil)
  func pipe(_ lib:MTLLibrary,_ v:String,_ f:String)throws->MTLRenderPipelineState {
   let d=MTLRenderPipelineDescriptor();d.vertexFunction=try nonnil(lib.makeFunction(name:v),"actual vertex");d.fragmentFunction=try nonnil(lib.makeFunction(name:f),"actual fragment");d.rasterSampleCount=1
   d.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;d.depthAttachmentPixelFormat = .depth32Float
   return try device.makeRenderPipelineState(descriptor:d)
  }
  let original=try pipe(src,"cityAdvancedSkyVertex","cityAdvancedSkyFragment"),mutant=try pipe(mut,"cityAdvancedSkyVertex","cityAdvancedSkyFragment"),marker=try pipe(markerLib,"skyMarkerVertex","skyMarkerFragment")
  func ds(_ write:Bool)throws->MTLDepthStencilState {
   let d=MTLDepthStencilDescriptor();d.depthCompareFunction = .lessEqual;d.isDepthWriteEnabled=write;return try nonnil(device.makeDepthStencilState(descriptor:d),"depth")
  }
  let markerDepth=try ds(true),skyDepth=try ds(false)
  func buffer(_ d:Data)throws->MTLBuffer {try d.withUnsafeBytes{b in try nonnil(device.makeBuffer(bytes:b.baseAddress!,length:b.count,options:.storageModeShared),"immutable source buffer")}}
  let vb=try buffer(positions),ib=try buffer(indices)
  func texture(_ data:Data,_ n:Int)throws->MTLTexture {
   let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:n,height:n,mipmapped:true);d.storageMode = .shared;d.usage = [.shaderRead]
   let t=try nonnil(device.makeTexture(descriptor:d),"exact source texture");data.withUnsafeBytes{t.replace(region:MTLRegionMake2D(0,0,n,n),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:n*4)};return t
  }
  let roughTex=try texture(rough,512),tideTex=try texture(tide,192)
  try need(roughTex.mipmapLevelCount==10&&tideTex.mipmapLevelCount==8,"exact original mip chain")
  let initCmd=try nonnil(queue.makeCommandBuffer(),"upload"),initBlit=try nonnil(initCmd.makeBlitCommandEncoder(),"mip blit")
  initBlit.generateMipmaps(for:roughTex);initBlit.generateMipmaps(for:tideTex);initBlit.endEncoding();initCmd.commit();initCmd.waitUntilCompleted();try need(initCmd.status == .completed,"actual texture upload")
  let w=986,h=455,rowBytes=((w*4+255)/256)*256,bytes=rowBytes*h,mx=w/4,my=h/4,mw=w/2,mh=h/2
  func target(_ format:MTLPixelFormat)throws->MTLTexture{
   let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);td.storageMode = .private;td.usage = [.renderTarget,.shaderRead];return try nonnil(device.makeTexture(descriptor:td),"offscreen")
  }
  let color=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)
  let cb=try nonnil(device.makeBuffer(length:bytes,options:.storageModeShared),"color capture"),db=try nonnil(device.makeBuffer(length:bytes,options:.storageModeShared),"depth capture")
  func packed(_ b:MTLBuffer)->Data {
   var out=Data();out.reserveCapacity(w*h*4);for y in 0..<h{out.append(b.contents().advanced(by:y*rowBytes).assumingMemoryBound(to:UInt8.self),count:w*4)};return out
  }
  func render(_ p:MTLRenderPipelineState,_ s:State)throws->Sample {
   try need(s.scope==91&&s.width==w&&s.height==h&&s.projection.count==16&&s.modelView.count==16&&s.uniform.count==8&&s.uniform.allSatisfy{$0.count==4}&&s.uniform[4][3]>0&&s.uniform[4][3]<=s.uniform[4][2]&&s.uniform[4][2]<=1,"actual source sky packet")
   let v=s.projection+s.modelView,f=s.uniform.flatMap{$0}
   let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0)
   pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .store;pass.depthAttachment.clearDepth=1
   let cmd=try nonnil(queue.makeCommandBuffer(),"actual Metal frame"),e=try nonnil(cmd.makeRenderCommandEncoder(descriptor:pass),"shared pass")
   e.setViewport(MTLViewport(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1))
   e.setRenderPipelineState(marker);e.setDepthStencilState(markerDepth);e.setCullMode(.none);e.setScissorRect(.init(x:mx,y:my,width:mw,height:mh));e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
   e.setScissorRect(.init(x:0,y:0,width:w,height:h));e.setRenderPipelineState(p);e.setDepthStencilState(skyDepth);e.setFrontFacing(.counterClockwise);e.setCullMode(.front);e.setVertexBuffer(vb,offset:0,index:0)
   v.withUnsafeBufferPointer{e.setVertexBytes($0.baseAddress!,length:128,index:1)};f.withUnsafeBufferPointer{e.setFragmentBytes($0.baseAddress!,length:128,index:0)}
   e.setFragmentTexture(roughTex,index:0);e.setFragmentTexture(tideTex,index:1);e.drawIndexedPrimitives(type:.triangle,indexCount:2496,indexType:.uint16,indexBuffer:ib,indexBufferOffset:0);e.endEncoding()
   let b=try nonnil(cmd.makeBlitCommandEncoder(),"readback"),extent=MTLSize(width:w,height:h,depth:1)
   for (t,o) in [(color,cb),(depth,db)]{b.copy(from:t,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:extent,to:o,destinationOffset:0,destinationBytesPerRow:rowBytes,destinationBytesPerImage:bytes)}
   b.endEncoding();cmd.commit();cmd.waitUntilCompleted();try need(cmd.status == .completed,"actual frame terminal")
   let gpu=cmd.gpuEndTime>=cmd.gpuStartTime&&cmd.gpuStartTime>0 ? (cmd.gpuEndTime-cmd.gpuStartTime)*1000:nil
   return .init(color:packed(cb),depth:packed(db),gpuMs:gpu)
  }
  var active=0,dormant=0,activeChanged=0,markerPixels=0,backgroundPixels=0,depthWords=0,gpuPairs=0
  for (i,s) in states.enumerated() {
   let a:Sample,b:Sample
   if i%2==0{a=try render(original,s);b=try render(mutant,s)}else{b=try render(mutant,s);a=try render(original,s)}
   try need(a.depth==b.depth,"original reef terms cannot change depth")
   var preserved=0,covered=0,changed=0
   for y in 0..<h{for x in 0..<w {
    let j=(y*w+x)*4,inner=x>=mx&&x<mx+mw&&y>=my&&y<my+mh
    if inner {if a.color[j]==0&&a.color[j+1]==255&&a.color[j+2]==0&&a.color[j+3]==255&&a.color[j..<j+4]==b.color[j..<j+4]{preserved+=1}}
    else{if a.color[j+3]==255{covered+=1};if a.color[j..<j+4] != b.color[j..<j+4]{changed+=1}}
   }}
   try need(preserved==mw*mh&&covered==w*h-mw*mh,"actual original far/cull/opaque marker coverage \\(s.label)")
   if s.uniform[4][3]<=0.002{try need(changed==0,"actual dormant reef deletion byte identical");dormant+=1}else{active+=1;activeChanged+=changed}
   depthWords+=w*h;markerPixels+=preserved;backgroundPixels+=covered
   if a.gpuMs != nil && b.gpuMs != nil{gpuPairs+=1}
   print("SKY_REEF_METAL_FRAME \\(s.label) marker=\\(preserved) background=\\(covered) changed=\\(changed) depthEqual=true")
  }
  try need(active==30&&dormant==5&&activeChanged>0&&depthWords==15702050,"all actual 35 source packets")
  print("SKY_REEF_METAL_OFFSCREEN_PASS device=\\(device.name) states=35 active=\\(active) dormant=\\(dormant) activeChanged=\\(activeChanged) markerPixels=\\(markerPixels) backgroundPixels=\\(backgroundPixels) depthWords=\\(depthWords) actualGPUPairs=\\(gpuPairs) drawable=false product=false")
 }
}
#endif
