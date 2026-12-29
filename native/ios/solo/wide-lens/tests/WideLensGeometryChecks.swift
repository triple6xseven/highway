import Foundation
import Metal
import simd

/// Actual native projection of the six source web test world planes, followed
/// by the actual Metal resolve. Independent pixel/label readback. The fixture
/// is not City's world/frustum qualification or Canyon's scenery coverage.
@MainActor enum WideLensGeometryChecks {
    struct Point {let xyz,color:SIMD4<Float>}
    static func run(device:MTLDevice,queue:MTLCommandQueue,library:MTLLibrary)throws {
        let pd=MTLRenderPipelineDescriptor()
        guard let v=library.makeFunction(name:"wideFixtureVertex"),let f=library.makeFunction(name:"wideFixtureFragment")else{throw WideLensGPUChecks.Fault(message:"fixture functions")}
        pd.vertexFunction=v;pd.fragmentFunction=f;pd.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
        let pipeline=try device.makeRenderPipelineState(descriptor:pd)
        let source:[(Double,Double,SIMD3<Float>)]=[
            (0.28,0.15,SIMD3(1,0,0)),(-0.65,-0.41,SIMD3(0,1,0)),(1.23,0.27,SIMD3(0,0,1)),
            (-1.4,-0.23,SIMD3(1,1,0)),(0.13,1.22,SIMD3(1,0,1)),(0.27,-1.23,SIMD3(0,1,1))]
        var count=0,labels=0,maxLabel=0.0,extra=0
        for base in [53.0,68.0] {for (w,h) in [(384,176),(176,384)] {
            let aspect=Double(w)/Double(h),spread=tan(base*Double.pi/360)
            let points=source.map{Point(xyz:SIMD4(Float($0.0*spread*aspect*10),Float($0.1*spread*10),-10,1),color:SIMD4($0.2.x,$0.2.y,$0.2.z,1))}
            let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm_srgb,width:w,height:h,mipmapped:false)
            desc.storageMode = .private;desc.usage=[.renderTarget]
            let row=(w*4+255)/256*256,length=row*h
            guard let target=device.makeTexture(descriptor:desc),let read=device.makeBuffer(length:length,options:.storageModeShared)else{throw WideLensGPUChecks.Fault(message:"fixture textures")}
            for strength in [0,70,100] {
                var settings=NativeSoloSettings();settings.wideStrength=strength
                let plan=try NativeWideLensPlan.make(settings:settings,width:w,height:h,baseFOV:base)
                let capture=plan?.captureFOV ?? base
                let t=Float(tan(capture*Double.pi/360)),a=Float(aspect),near:Float=0.12,far:Float=100,z=far/(near-far)
                var projection=simd_float4x4(columns:(SIMD4(1/(t*a),0,0,0),SIMD4(0,1/t,0,0),SIMD4(0,0,z,-1),SIMD4(0,0,near*z,0)))
                guard let cmd=queue.makeCommandBuffer()else{throw WideLensGPUChecks.Fault(message:"fixture command")}
                func draw(_ texture:MTLTexture)throws {
                    let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=texture
                    pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store
                    pass.colorAttachments[0].clearColor = .init(red:0.018,green:0.010,blue:0.05,alpha:1)
                    guard let encoder=cmd.makeRenderCommandEncoder(descriptor:pass)else{throw WideLensGPUChecks.Fault(message:"fixture encoder")}
                    encoder.setRenderPipelineState(pipeline)
                    points.withUnsafeBytes { bytes in
                        encoder.setVertexBytes(bytes.baseAddress!,length:bytes.count,index:0)
                    }
                    encoder.setVertexBytes(&projection,length:MemoryLayout<simd_float4x4>.stride,index:1)
                    encoder.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:6,instanceCount:points.count)
                    encoder.endEncoding()
                }
                var lens:NativeWideLensMetal?
                if let plan {
                    let candidate=try NativeWideLensMetal(plan:plan,device:device,library:library)
                    lens=candidate;try candidate.encode(command:cmd,target:target,scene:draw)
                }else{try draw(target)}
                guard let blit=cmd.makeBlitCommandEncoder()else{throw WideLensGPUChecks.Fault(message:"fixture readback")}
                blit.copy(from:target,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(x:0,y:0,z:0),sourceSize:.init(width:w,height:h,depth:1),to:read,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:length);blit.endEncoding()
                cmd.commit();cmd.waitUntilCompleted()
                withExtendedLifetime(lens){}
                guard cmd.status == .completed else{throw WideLensGPUChecks.Fault(message:"fixture terminal")}
                let ptr=read.contents().assumingMemoryBound(to:UInt8.self)
                var n=Array(repeating:0,count:6),xsum=Array(repeating:0.0,count:6),ysum=xsum,black=0
                for y in 0..<h {for x in 0..<w {
                    let i=y*row+x*4
                    if x==0 || y==0 || x==w-1 || y==h-1 {
                        if max(ptr[i],ptr[i+1],ptr[i+2])<10{black+=1}
                    }
                    for j in source.indices {
                        let c=source[j].2
                        if abs(Int(ptr[i])-Int(c.z*255))<22 && abs(Int(ptr[i+1])-Int(c.y*255))<22 && abs(Int(ptr[i+2])-Int(c.x*255))<22 {
                            n[j]+=1;xsum[j]+=Double(x)+0.5;ysum[j]+=Double(y)+0.5
                        }
                    }
                }}
                let seen=source.indices.filter{n[$0]>0}
                guard black==0,(strength==0 ? seen==[0,1]:seen.count>=5)else{throw WideLensGPUChecks.Fault(message:"fixture peripheral geometry or black edge \(seen) \(black)")}
                if strength>0{extra+=seen.count-2}
                for j in seen {
                    let clip=projection*points[j].xyz
                    let ndc=SIMD2(Double(clip.x/clip.w),Double(clip.y/clip.w))
                    let mapped=try plan?.project(ndc) ?? ndc
                    if abs(mapped.x)<0.94 && abs(mapped.y)<0.94 {
                        let px=(1+mapped.x)*Double(w)/2,py=(1-mapped.y)*Double(h)/2
                        let error=hypot(xsum[j]/Double(n[j])-px,ysum[j]/Double(n[j])-py)
                        guard error<1.6 else{throw WideLensGPUChecks.Fault(message:"label position \(error)")}
                        maxLabel=max(maxLabel,error);labels+=1
                    }
                }
                count+=1
                print("ASHLEY_WIDE_SCENE_FRAME base=\(base) strength=\(strength) viewport=\(w)x\(h) seen=\(seen) blackEdges=\(black)")
            }
        }}
        guard count==12,extra>=24,labels>0 else{throw WideLensGPUChecks.Fault(message:"fixture scope")}
        print("ASHLEY_WIDE_SCENE_METAL_PASS frames=\(count) extraVisible=\(extra) labels=\(labels) maxLabelError=\(maxLabel) blackEdges=0 offDirect=true actualWorld=false actualDisplay=false")
    }
}
