import Foundation
#if canImport(Metal)
import Metal
#endif
#if canImport(CryptoKit)
import CryptoKit
#endif

struct LegacyFleetProbeVertex {
    let position,normal,finish:SIMD4<Float>
    init(_ values:[Float])throws{
        guard values.count==10,values.allSatisfy(\.isFinite),values.prefix(3).allSatisfy({abs($0)<20}),
              values[3...5].allSatisfy({(-1...1).contains($0)}) else{throw LegacyFleetError.incompatible}
        let tag=values[9]
        if tag==4{
            guard (0...7).contains(values[6]),values[6].rounded()==values[6],(0...1).contains(values[7]),(0...1).contains(values[8]) else{throw LegacyFleetError.incompatible}
        }else{
            guard (-2...3).contains(tag)||tag==5||tag==6,values[6...8].allSatisfy({(0...2).contains($0)}) else{throw LegacyFleetError.incompatible}
        }
        position=SIMD4(values[0],values[1],values[2],1);normal=SIMD4(values[3],values[4],values[5],0)
        finish=SIMD4(values[6],values[7],values[8],tag)
    }
}
struct LegacyFleetProbeInput {
    let a,b,c:LegacyFleetProbeVertex
    let model,instance:LegacyFleetMatrix
    let eyeBrake,paint,rim,signs0,signs1,plate:SIMD4<Float>
    let mode:SIMD4<UInt32>
}
struct LegacyFleetProbeResult {
    let coat,panel,world,color:SIMD4<Float>
}
struct LegacyFleetOracle:Decodable {
    let schema:Int,renderer,gles,sourceTree,sourceVertexSHA256,sourceFragmentSHA256,alphaSHA256:String
    let cases:[Case],plates:[Plate]
    struct Plate:Decodable{let label,normalized:String;let slots:[Float];let length:Int}
    struct Case:Decodable {
        let vehicle,mode,length:Int
        let name,category:String
        let vertices:[[Float]]
        let model,instance,eyeBrake,paint,rim,slots,coat,panel,world,color:[Float]
        func input()throws->LegacyFleetProbeInput{
            guard vertices.count==1||vertices.count==3,mode==0||mode==1,eyeBrake.count==4,paint.count==3,rim.count==3,
                  [coat,panel,world,color].allSatisfy({$0.count==4&&$0.allSatisfy(\.isFinite)}) else{throw LegacyFleetError.incompatible}
            let v=try vertices.map{try LegacyFleetProbeVertex($0)}
            let m=try LegacyFleetMatrix(model),i=try LegacyFleetMatrix(instance),p=try LegacyFleetPlate(slots:slots,length:length)
            guard mode==0 ? i == .identity : i.bounded(5) else{throw LegacyFleetError.incompatible}
            let u=try LegacyFleetStockUniforms(vehicleID:vehicle,viewProjection:.identity,model:m,
                eye:SIMD3(eyeBrake[0],eyeBrake[1],eyeBrake[2]),brake:eyeBrake[3],paint:SIMD3(paint[0],paint[1],paint[2]),
                rim:SIMD3(rim[0],rim[1],rim[2]),plate:p)
            return .init(a:v[0],b:v.count==3 ? v[1]:v[0],c:v.count==3 ? v[2]:v[0],model:m,instance:i,
                         eyeBrake:u.eyeBrake,paint:u.paint,rim:u.rim,signs0:u.glyphs0,signs1:u.glyphs1,plate:u.plate,
                         mode:SIMD4(UInt32(mode),v.count==3 ? 1:0,0,0))
        }
    }
}

@main struct LegacyFleetChecks{
    static func sha(_ d:Data)->String{
        #if canImport(CryptoKit)
        return FleetStockFiles.sha256(d)
        #else
        let proc=Process(),input=Pipe(),output=Pipe();proc.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum")
        proc.standardInput=input;proc.standardOutput=output;try! proc.run()
        try! input.fileHandleForWriting.write(contentsOf:d);try! input.fileHandleForWriting.close()
        let r=String(data:output.fileHandleForReading.readDataToEndOfFile(),encoding:.utf8)!
        proc.waitUntilExit();precondition(proc.terminationStatus==0);return String(r.prefix(64))
        #endif
    }
    static func main()throws{
        let dir=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let fleetDir=URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true)
        let oracle=try JSONDecoder().decode(LegacyFleetOracle.self,from:FleetStockFiles.read(url:dir.appendingPathComponent("oracle.json"),limit:2*1024*1024))
        let manifest=try FleetStockFiles.read(url:dir.appendingPathComponent("plate-manifest.json"),limit:4096)
        let alpha=try FleetStockFiles.read(url:dir.appendingPathComponent("plate-alpha.bin"),limit:196608)
        let catalogue=try FleetStockCatalog.checked(FleetStockFiles.read(url:fleetDir.appendingPathComponent("fleet.json"),limit:196608),sha256:sha)
        let a=try LegacyFleetAtlasManifest.checked(manifest:manifest,alpha:alpha,expectedSHA256:oracle.alphaSHA256,sha:sha)
        precondition(oracle.schema==1 && oracle.cases.count==1902 && Set(oracle.cases.map(\.name)).count==1902 && oracle.gles.contains("OpenGL ES 3"))
        precondition(a.sourceTree==oracle.sourceTree && a.sourceVertexSHA256==oracle.sourceVertexSHA256 && a.sourceFragmentSHA256==oracle.sourceFragmentSHA256)
        precondition(Set(oracle.cases.map(\.vehicle))==Set((0..<33).filter{$0 != 31}))
        precondition(oracle.cases.filter{$0.category=="mixed.paint.factory"&&$0.vertices.count==3}.count==40)
        precondition(oracle.cases.filter{$0.category=="glyph-interior"&&$0.color[0]<0.95}.count>=256)
        let inputs=try oracle.cases.map{try $0.input()}
        for p in oracle.plates{
            let n=LegacyFleetPlate(p.label)
            precondition(n.normalized==p.normalized && n.glyphs.info.x==Float(p.length))
            let source=try LegacyFleetPlate(slots:p.slots,length:p.length);precondition(n.glyphs==source.glyphs)
        }
        for car in catalogue.vehicles{
            _=try LegacyFleetWheels(car.restWheelMatrices.map{try LegacyFleetMatrix($0)})
        }
        var refusals=0
        func refuse(_ fn:()throws->Void){do{try fn();fatalError("accepted invalid request")}catch{refusals+=1}}
        var damaged=alpha;damaged[10]^=1
        refuse{_=try LegacyFleetAtlasManifest.checked(manifest:manifest,alpha:damaged,expectedSHA256:oracle.alphaSHA256,sha:sha)}
        refuse{_=try LegacyFleetAtlasManifest.checked(manifest:manifest,alpha:alpha,expectedSHA256:"",sha:sha)}
        refuse{_=try LegacyFleetPlate(slots:Array(repeating:0,count:8),length:9)}
        refuse{_=try LegacyFleetPlate(slots:Array(repeating:Float.nan,count:8),length:7)}
        refuse{_=try LegacyFleetMatrix(Array(repeating:Float.nan,count:16))}
        refuse{_=try LegacyFleetMatrix([])}
        refuse{_=try LegacyFleetWheels([.identity,.identity,.identity,.identity])}
        refuse{_=try LegacyFleetWheels([.identity])}
        for id in [-1,31,33]{
            refuse{_=try LegacyFleetStockUniforms(vehicleID:id,viewProjection:.identity,model:.identity,eye:.zero,brake:1,paint:.zero,rim:.zero,plate:LegacyFleetPlate(""))}
        }
        for brake:Float in [-1,1.1,.nan,.infinity] {
            refuse{_=try LegacyFleetStockUniforms(vehicleID:0,viewProjection:.identity,model:.identity,eye:.zero,brake:brake,paint:.zero,rim:.zero,plate:LegacyFleetPlate(""))}
        }
        precondition(LegacyFleetStockUniforms.abi && MemoryLayout<LegacyFleetProbeVertex>.stride==48 &&
            MemoryLayout<LegacyFleetProbeInput>.stride==384 && MemoryLayout<LegacyFleetProbeInput>.offset(of:\.mode)==368 &&
            MemoryLayout<LegacyFleetProbeResult>.stride==64 && MemoryLayout<LegacyFleetWheels>.stride==256)
        print("LEGACY_FLEET_SWIFT_PASS cases=\(inputs.count) cars=32 plates=\(oracle.plates.count) wheels=33 refusals=\(refusals) probeABI=384 uniformABI=224")

        #if canImport(Metal) && canImport(CryptoKit)
        guard CommandLine.arguments.count==4,let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue() else{throw LegacyFleetError.device}
        let source=try String(contentsOfFile:CommandLine.arguments[3],encoding:.utf8)
        let library=try device.makeLibrary(source:source,options:nil),atlas=try LegacyFleetPlateTexture(device:device,queue:queue,manifest:manifest,alpha:alpha,expectedSHA256:oracle.alphaSHA256)
        guard let kernel=library.makeFunction(name:"legacyFleetProbe") else{throw LegacyFleetError.device}
        let compute=try device.makeComputePipelineState(function:kernel)
        let inBuffer=inputs.withUnsafeBufferPointer{device.makeBuffer(bytes:$0.baseAddress!,length:inputs.count*384,options:.storageModeShared)}!
        let outBuffer=device.makeBuffer(length:inputs.count*64,options:.storageModeShared)!
        var count=UInt32(inputs.count)
        guard let cmd=queue.makeCommandBuffer(),let e=cmd.makeComputeCommandEncoder() else{throw LegacyFleetError.device}
        e.setComputePipelineState(compute);e.setBuffer(inBuffer,offset:0,index:0);e.setBuffer(outBuffer,offset:0,index:1);e.setBytes(&count,length:4,index:2)
        e.setTexture(atlas.texture,index:0);e.setSamplerState(atlas.sampler,index:0)
        e.dispatchThreads(MTLSize(width:inputs.count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:compute.threadExecutionWidth,height:1,depth:1))
        e.endEncoding();cmd.commit();cmd.waitUntilCompleted();guard cmd.status == .completed else{throw LegacyFleetError.device}
        let results=outBuffer.contents().assumingMemoryBound(to:LegacyFleetProbeResult.self)
        var colorError:Float=0,glyphError:Float=0,inkError:Float=0,auxError:Float=0
        for (i,p) in oracle.cases.enumerated(){
            let r=results[i],glyph=p.coat[3]<(-0.5)&&p.coat[3]>(-1.5)
            for (name,actual,expected) in [("coat",r.coat,p.coat),("panel",r.panel,p.panel),("world",r.world,p.world),("color",r.color,p.color)]{
                for k in 0..<4{
                    let error=abs(actual[k]-expected[k])
                    let limit:Float
                    if name=="color"{
                        if glyph{glyphError=max(glyphError,error);limit=0.019}else{colorError=max(colorError,error);limit=0.00006}
                    }else if name=="panel" && k==2 && glyph{inkError=max(inkError,error);limit=2/255}
                    else{auxError=max(auxError,error);limit=0.00006}
                    precondition(error.isFinite && error<=limit,"\(p.name) \(name)[\(k)] Metal=\(actual[k]) GLSL=\(expected[k]) diff=\(error) limit=\(limit)")
                }
            }
        }
        print("LEGACY_FLEET_METAL_SOURCE_PASS device=\(device.name) probes=\(count) outputs=\(4*count) nonglyphError=\(colorError) glyphColorError=\(glyphError) glyphAlphaError=\(inkError) auxError=\(auxError)")
        let renderer=try LegacyFleetStockMetal(device:device,library:library,atlas:atlas,color:.rgba8Unorm,depthFormat:.depth32Float)
        let fleet=try FleetStockMetal(directory:fleetDir,device:device)
        // Actual compact body/wheel vertex fetch and two-PSO draw smoke,
        // with original content, independent of the compute oracle.
        let w=192,h=128
        func target(_ f:MTLPixelFormat)throws->MTLTexture{
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:f,width:w,height:h,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget
            guard let t=device.makeTexture(descriptor:d)else{throw LegacyFleetError.device};return t
        }
        let color=try target(.rgba8Unorm),depth=try target(.depth32Float),readback=device.makeBuffer(length:w*h*4,options:.storageModeShared)!
        // Camera sees rear, flanks and roof from a constant orthographic angle;
        // right = +X, up = +Y with slight longitudinal pitch.
        let matrix=LegacyFleetMatrix(c0:SIMD4(0.32,0,0,0),c1:SIMD4(0,0.61,-0.015,0),c2:SIMD4(0.15,0.16,-0.19,0),c3:SIMD4(0,-0.55,0,1))
        var visible=0,paintChanged=0,plateChanged=0,drawSets=0
        func frame(_ car:FleetStockPrepared<MTLBuffer>,paint:SIMD3<Float>,plate:LegacyFleetPlate)throws->Data{
            let rp=MTLRenderPassDescriptor()
            rp.colorAttachments[0].texture=color;rp.colorAttachments[0].loadAction = .clear;rp.colorAttachments[0].storeAction = .store;rp.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)
            rp.depthAttachment.texture=depth;rp.depthAttachment.loadAction = .clear;rp.depthAttachment.storeAction = .dontCare;rp.depthAttachment.clearDepth=1
            guard let cm=queue.makeCommandBuffer(),let e=cm.makeRenderCommandEncoder(descriptor:rp)else{throw LegacyFleetError.device}
            try renderer.encode(e,car:car,glClip:matrix,bodyModel:.identity,wheelModel:.identity,eye:SIMD3(3.1,2.4,8),brake:0.6,
                                paint:paint,rim:SIMD3(0.7,0.8,0.9),plate:plate,wheelPose:LegacyFleetWheels(car.car.restWheelMatrices.map{try LegacyFleetMatrix($0)}))
            e.endEncoding();guard let b=cm.makeBlitCommandEncoder()else{throw LegacyFleetError.device}
            b.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:w,height:h,depth:1),
                   to:readback,destinationOffset:0,destinationBytesPerRow:w*4,destinationBytesPerImage:w*h*4)
            b.endEncoding();cm.commit();cm.waitUntilCompleted();precondition(cm.status == .completed);drawSets+=1
            return Data(bytes:readback.contents(),count:w*h*4)
        }
        func pixelDiff(_ a:Data,_ b:Data)->Int {
            var c=0;for i in stride(from:0,to:a.count,by:4) where a[i..<i+4] != b[i..<i+4]{c+=1};return c
        }
        for id in 0..<33 where id != 31{
            let car=try fleet.prepare(vehicleID:id)
            let base=try frame(car,paint:SIMD3(0.12,0.76,0.35),plate:LegacyFleetPlate("HIGHWAY"))
            let same=try frame(car,paint:SIMD3(0.12,0.76,0.35),plate:LegacyFleetPlate("HIGHWAY"))
            let recolor=try frame(car,paint:SIMD3(0.75,0.11,0.62),plate:LegacyFleetPlate("HIGHWAY"))
            let label=try frame(car,paint:SIMD3(0.12,0.76,0.35),plate:LegacyFleetPlate("XX"))
            let seen=stride(from:3,to:base.count,by:4).filter{base[$0]==255}.count
            let diff=pixelDiff(base,recolor),pd=pixelDiff(base,label)
            precondition(base==same && seen>100 && diff>10)
            visible+=seen;paintChanged+=diff;plateChanged+=pd
        }
        precondition(plateChanged>0)
        print("LEGACY_FLEET_METAL_FRAME_PASS cars=32 drawSets=\(drawSets) visible=\(visible) paintChanged=\(paintChanged) plateChanged=\(plateChanged) repeatsExact=true compactFetch=true notLiveCity=true")
        #endif
    }
}
