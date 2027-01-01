import Foundation
import Metal

private enum ProbeFailure:Error {case message(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw ProbeFailure.message(what)}}
private func nonnil<T>(_ x:T?,_ what:String)throws->T {guard let x else{throw ProbeFailure.message(what)};return x}

/// Pure isolated actual Metal shader/material/depth test on compact
/// authentic source packets. No Stage renderer, drawable or permit.
@MainActor private final class ProbeMarkerOwner {
    private let opaque,transparent:MTLRenderPipelineState
    private let noDepth,writeDepth,readDepth:MTLDepthStencilState
    init(_ d:MTLDevice,_ l:MTLLibrary,_ format:MTLPixelFormat)throws{
        func pipeline(_ blend:Bool)throws->MTLRenderPipelineState{
            let p=MTLRenderPipelineDescriptor()
            p.vertexFunction=l.makeFunction(name:"reefWhaleControlVertex")
            p.fragmentFunction=l.makeFunction(name:"reefWhaleControlFragment")
            p.colorAttachments[0].pixelFormat=format
            p.depthAttachmentPixelFormat = .depth32Float
            let a=p.colorAttachments[0]!
            a.isBlendingEnabled=blend
            if blend {
                a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
                a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .oneMinusSourceAlpha
                a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha
            }
            return try d.makeRenderPipelineState(descriptor:p)
        }
        func depth(_ compare:MTLCompareFunction,_ write:Bool)throws->MTLDepthStencilState{
            let q=MTLDepthStencilDescriptor();q.depthCompareFunction=compare;q.isDepthWriteEnabled=write
            return try nonnil(d.makeDepthStencilState(descriptor:q),"actual marker depth")
        }
        opaque=try pipeline(false);transparent=try pipeline(true)
        noDepth=try depth(.always,false);writeDepth=try depth(.lessEqual,true);readDepth=try depth(.lessEqual,false)
    }
    func draw(_ e:MTLRenderCommandEncoder,_ s:ReefWhaleRecordedSample,strip:Bool,
              ink:SIMD4<Float>,z:Float,write:Bool?,blend:Bool){
        e.setRenderPipelineState(blend ? transparent:opaque)
        e.setDepthStencilState(write.map{$0 ? writeDepth:readDepth} ?? noDepth)
        e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        e.setScissorRect(.init(x:strip ? s.marker.left:0,y:0,width:strip ? s.marker.width:s.width,height:s.height))
        var color=ink,info=SIMD4<Float>(z,0,0,0)
        e.setVertexBytes(&info,length:16,index:0);e.setFragmentBytes(&color,length:16,index:0)
        e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
        e.setScissorRect(.init(x:0,y:0,width:s.width,height:s.height))
    }
}
@main @MainActor enum AppleWhaleProbe {
    static func main()throws{
        let a=CommandLine.arguments;try need(a.count==6,"compact, original asset, exact root metallib, markers metallib, new output")
        let cap=try ReefWhaleRecordedCapsule.decode(Data(contentsOf:URL(fileURLWithPath:a[1])))
        let asset=try CityReefWhaleAsset.decode(Data(contentsOf:URL(fileURLWithPath:a[2])))
        let d=try nonnil(MTLCreateSystemDefaultDevice(),"actual Metal device"),queue=try nonnil(d.makeCommandQueue(),"actual Metal command queue")
        let lib=try d.makeLibrary(URL:URL(fileURLWithPath:a[3])),markers=try d.makeLibrary(URL:URL(fileURLWithPath:a[4]))
        let root=URL(fileURLWithPath:a[5],isDirectory:true)
        try FileManager.default.createDirectory(at:root,withIntermediateDirectories:false)
        let before=d.currentAllocatedSize
        // Actual unmodified root native owner. The three private diagnostic
        // variants differ only in linear target or wrong depth-write mutant.
        let native=try CityReefWhaleMetal(device:d,library:lib,asset:asset)
        let linear=try WhaleLinearMetal(device:d,library:lib,asset:asset)
        let nativeWrong=try WhaleWrongDepthMetal(device:d,library:lib,asset:asset)
        let linearWrong=try WhaleLinearWrongDepthMetal(device:d,library:lib,asset:asset)
        let after=d.currentAllocatedSize
        var rows=[[String:Any]](),nativeSources=[[String:Any]]()
        let w=986,h=455,pitch=((w*4+255)/256)*256
        let colorRead=try nonnil(d.makeBuffer(length:pitch*h,options:.storageModeShared),"actual color readback")
        let depthRead=try nonnil(d.makeBuffer(length:pitch*h,options:.storageModeShared),"actual depth readback")
        func data(_ buffer:MTLBuffer)->Data{
            var b=Data();b.reserveCapacity(w*h*4)
            for y in 0..<h{b.append(buffer.contents().advanced(by:y*pitch).assumingMemoryBound(to:UInt8.self),count:w*4)}
            return b
        }
        func texture(_ format:MTLPixelFormat)throws->MTLTexture {
            let t=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);t.storageMode = .private;t.usage = .renderTarget
            return try nonnil(d.makeTexture(descriptor:t),"actual Metal target")
        }
        for fmt in ["linear","srgb"]{
            let srgb=fmt=="srgb",color=try texture(srgb ? .bgra8Unorm_srgb:.rgba8Unorm),depth=try texture(.depth32Float)
            let marker=try ProbeMarkerOwner(d,markers,color.pixelFormat)
            for s in cap.samples {
                let plan=try RecordedWhalePlan.prepare(s)
                if srgb{
                    nativeSources.append(["key":s.key,"instances":plan.source.instances,"viewFloatBits":plan.nativeViewWords,
                                           "projectionFloatBits":plan.nativeProjectionWords,"sourceFloatBits":plan.source.words,
                                           "exactInstanceWords":plan.exactInstanceWords,"zeroRoundoffInstanceWords":plan.zeroRoundoffInstanceWords])
                }
                let folder=root.appendingPathComponent(s.key,isDirectory:true)
                if !FileManager.default.fileExists(atPath:folder.path){try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:false)}
                for mode in ["baseA","baseB","ordered","wrongDepth","markerOnly"]{
                    let cmd=try nonnil(queue.makeCommandBuffer(),"actual Metal command")
                    let desc=MTLRenderPassDescriptor()
                    desc.colorAttachments[0].texture=color;desc.colorAttachments[0].loadAction = .clear
                    desc.colorAttachments[0].clearColor = .init(red:0,green:0,blue:0,alpha:0)
                    desc.colorAttachments[0].storeAction = .store
                    desc.depthAttachment.texture=depth;desc.depthAttachment.loadAction = .clear;desc.depthAttachment.clearDepth=1;desc.depthAttachment.storeAction = .store
                    let e=try nonnil(cmd.makeRenderCommandEncoder(descriptor:desc),"actual shared test render pass")
                    e.setViewport(.init(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1))
                    e.setScissorRect(.init(x:0,y:0,width:w,height:h))
                    marker.draw(e,s,strip:false,ink:SIMD4(0.018,0.038,0.075,0.4),z:1,write:nil,blend:false)
                    let ordered=["ordered","wrongDepth","markerOnly"].contains(mode)
                    if ordered{marker.draw(e,s,strip:true,ink:SIMD4(0.15,0.42,0.18,1),z:s.marker.nearDepth,write:true,blend:false)}
                    let draws:Int
                    do{
                        if mode=="markerOnly"{draws=0}
                        else if srgb && mode=="wrongDepth"{draws=try nativeWrong.encode(e,plan:plan,color:color,depth:depth)}
                        else if srgb{draws=try native.encode(e,plan:plan,color:color,depth:depth)}
                        else if mode=="wrongDepth"{draws=try linearWrong.encode(e,plan:plan,color:color,depth:depth)}
                        else{draws=try linear.encode(e,plan:plan,color:color,depth:depth)}
                    }catch{e.endEncoding();throw error}
                    try need(draws==(mode=="markerOnly" ? 0:(s.count>0 ? 1:0)),"actual source draw/no-draw count")
                    if ordered{marker.draw(e,s,strip:false,ink:SIMD4(0.52,0.11,0.07,0.37),z:s.marker.farDepth,write:false,blend:true)}
                    e.endEncoding()
                    let blit=try nonnil(cmd.makeBlitCommandEncoder(),"actual Metal readback blit")
                    for (t,b) in [(color,colorRead),(depth,depthRead)]{
                        blit.copy(from:t,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:w,height:h,depth:1),
                                  to:b,destinationOffset:0,destinationBytesPerRow:pitch,destinationBytesPerImage:pitch*h)
                    }
                    blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
                    try need(cmd.status == .completed,"actual Metal command terminal")
                    var c=data(colorRead);let z=data(depthRead)
                    // Raw BGRA8Unorm_srgb storage → channel order only;
                    // no color conversion/row flip (Metal top-left).
                    if srgb{
                        c.withUnsafeMutableBytes{(r:UnsafeMutableRawBufferPointer) in
                            for at in stride(from:0,to:r.count,by:4){let b=r[at];r[at]=r[at+2];r[at+2]=b}
                        }
                    }
                    try need(c.count==w*h*4&&z.count==c.count,"actual raw target readback size")
                    let counts=z.withUnsafeBytes{(r:UnsafeRawBufferPointer)->(Int,Int,Bool) in
                        var occupied=0,near=0,valid=true
                        for i in stride(from:0,to:r.count,by:4){
                            let v=Float(bitPattern:UInt32(littleEndian:r.loadUnaligned(fromByteOffset:i,as:UInt32.self)))
                            valid=valid && v.isFinite && (0...1).contains(v)
                            if v<1{occupied+=1};if v==0.5{near+=1}
                        }
                        return (occupied,near,valid)
                    }
                    try need(counts.2,"actual depth readback finite")
                    let cn=fmt+"-"+mode+".rgba",zn=fmt+"-"+mode+".depth"
                    try c.write(to:folder.appendingPathComponent(cn));try z.write(to:folder.appendingPathComponent(zn))
                    rows.append(["key":s.key,"fmt":fmt,"mode":mode,"draws":draws,"depthPixels":counts.0,"nearPixels":counts.1,"colorSHA":CityArchiveDigest.hex(c),"depthSHA":CityArchiveDigest.hex(z),"colorFile":cn,"depthFile":zn])
                    print("REEF_WHALE_APPLE_CAPTURE key=\(s.key) fmt=\(fmt) mode=\(mode) depthPixels=\(counts.0) count=\(draws) color=\(CityArchiveDigest.hex(c)) depth=\(CityArchiveDigest.hex(z))")
                }
            }
        }
        let receipt:[String:Any]=["compactSHA":ReefWhaleRecordedCapsule.sha,"actualAppleMetal":true,"actualOffscreen":true,
                                  "physicalDevice":false,"actualStageRenderAuthority":false,"productQualified":false,
                                  "device":d.name,"nativeTarget":"bgra8Unorm_srgb","diagnosticTarget":"rgba8Unorm","depthTarget":"depth32Float",
                                  "beforeOwnersBytes":before,"afterFourTestOwnersBytes":after,"fourTestOwnersNotProductMemory":true,
                                  "nativeSources":nativeSources,"records":rows]
        try need(rows.count==90&&nativeSources.count==9,"complete actual source packet captures")
        try JSONSerialization.data(withJSONObject:receipt,options:[.sortedKeys]).write(to:root.appendingPathComponent("metal-receipt.json"))
        print("REEF_WHALE_APPLE_COMPLETE captures=90 actualMetal=true actualDisplayed=false physicalDevice=false productQualified=false")
    }
}
