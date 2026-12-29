import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
#if canImport(Metal)
import Metal
#endif
private struct Frames:Decodable{
    struct Batch:Decodable{
        struct Instance:Decodable{let matrix:[Float],opacity:Float,board:[Float]}
        let id:String,rows:[Instance]
    }
    let frame:SoloHighwaySceneryFrame,batches:[Batch],ramps:[SoloHighwayRamp],motesPointCount,wraithDustPointCount:Int
}
@main struct SoloHighwaySceneryChecks{
    static func sha(_ b:Data)->String{
        #if canImport(CryptoKit)
        return SoloHighwaySceneryFiles.sha256(b)
        #else
        let proc=Process(),input=Pipe(),output=Pipe()
        proc.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum");proc.standardInput=input;proc.standardOutput=output
        try! proc.run();try! input.fileHandleForWriting.write(contentsOf:b);try! input.fileHandleForWriting.close()
        let text=String(data:output.fileHandleForReading.readDataToEndOfFile(),encoding:.utf8)!
        proc.waitUntilExit();precondition(proc.terminationStatus==0);return String(text.prefix(64))
        #endif
    }
    static func main()throws{
        let directory=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let raw=try SoloHighwaySceneryFiles.read(url:directory.appendingPathComponent("scenery.json"),limit:256*1024)
        let catalog=try SoloHighwaySceneryCatalog.checked(raw,sha256:sha)
        var unique=Set<String>(),total=0,refusals=0,fields=0,instances=0,delta=0.0,opacityDelta=0.0,active=Set<String>()
        func read(_ d:SoloHighwaySceneryMesh)throws->Data{
            try SoloHighwaySceneryFiles.read(url:directory.appendingPathComponent("meshes").appendingPathComponent(d.sha256+".bin"),limit:d.bytes)
        }
        for d in catalog.meshes{
            let bytes=try read(d)
            _=try catalog.validate(bytes:bytes,id:d.id,sha256:sha)
            if unique.insert(d.sha256).inserted{total+=bytes.count}
        }
        let frames=try JSONDecoder().decode([Frames].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2])))
        let ribbon=SoloHighwayRibbon(),life=SoloHighwayLifePlanner()
        for f in frames{
            _=try ribbon.update(.init(station:f.frame.station,seed:f.frame.seed,width:f.frame.wide ? .freeRide8:.causeway4,reverse:f.frame.reverse))
            let plan=try SoloHighwaySceneryPlanner.plan(f.frame,ribbon:ribbon)
            let actualLife=try life.update(f.frame,ribbon:ribbon,ramps:f.ramps,airY:0.3,nitro:0.4,aspect:2)
            precondition(actualLife.motesPointCount==f.motesPointCount&&actualLife.wraithDustPointCount==f.wraithDustPointCount)
            let expected=Dictionary(uniqueKeysWithValues:f.batches.map{($0.id,$0.rows)})
            let all=plan.batches.merging(actualLife.batches){_,_ in fatalError("pool collision")}
            for (id,rows) in all{
                let want=expected[id] ?? []
                precondition(rows.count==want.count,"instance count \(id) station \(f.frame.station) reverse \(f.frame.reverse) detail \(f.frame.detail): \(rows.count) != \(want.count)")
                if !rows.isEmpty{active.insert(id)}
                for (idx,pair) in zip(rows,want).enumerated(){
                    let (a,b)=pair
                    for k in 0..<16{
                        let e=abs(Double(a.matrix[k])-Double(b.matrix[k]));delta=max(delta,e)
                        precondition(e<=0.00015,"source matrix mismatch \(id) index \(idx) field \(k) error \(e) station \(f.frame.station)")
                        fields+=1
                    }
                    let e=abs(Double(a.opacity)-Double(b.opacity));opacityDelta=max(opacityDelta,e);precondition(e<=0.00001,"opacity \(id)")
                    for k in 0..<4{precondition(a.board[k]==b.board[k],"board \(id)")}
                    instances+=1
                }
            }
        }
        func refuse(_ fn:()throws->Void){do{try fn();fatalError("accepted invalid request")}catch{refusals+=1}}
        refuse{_=try SoloHighwaySceneryCatalog.checked(raw.dropLast(),sha256:sha)}
        refuse{_=try catalog.descriptor(id:"../../outside")}
        let d=catalog.meshes[0],bytes=try read(d)
        refuse{_=try catalog.validate(bytes:bytes.dropLast(),id:d.id,sha256:sha)}
        var broken=bytes;broken[16]^=1
        refuse{_=try catalog.validate(bytes:broken,id:d.id,sha256:sha)}
        broken=bytes;broken[7]=1
        refuse{_=try catalog.validate(bytes:broken,id:d.id,sha256:{_ in d.sha256})}
        refuse{_=try SoloHighwaySceneryFiles.read(url:directory.appendingPathComponent("scenery.json"),limit:16)}
        let f=frames[0].frame
        refuse{_=try SoloHighwaySceneryPlanner.plan(f,ribbon:SoloHighwayRibbon())}
        print("SOLO_HIGHWAY_SCENERY_SWIFT_PASS meshes=\(catalog.meshes.count) unique=\(unique.count) bytes=\(total) sourceFrames=\(frames.count) nativeInstances=\(instances) matrixFields=\(fields) maxMatrixErr=\(delta) maxOpacityErr=\(opacityDelta) activePools=\(active.count) refusals=\(refusals) actualIntegratedRenderer=false")
        #if canImport(Metal)&&canImport(CryptoKit)
        if CommandLine.arguments.contains("--metal"){
            guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue() else{throw SoloHighwaySceneryError.bounds}
            var visited=Set<String>(),checked=0
            for d in catalog.meshes where visited.insert(d.sha256).inserted{
                let bytes=try read(d),n=bytes.count
                let buffer=bytes.withUnsafeBytes{ (b:UnsafeRawBufferPointer)->MTLBuffer? in
                    guard let base=b.baseAddress else{return nil}
                    return device.makeBuffer(bytes:base,length:b.count,options:.storageModeShared)
                }
                guard let buffer,let priv=device.makeBuffer(length:n,options:.storageModePrivate),
                      let back=device.makeBuffer(length:n,options:.storageModeShared),
                      let cmd=queue.makeCommandBuffer(),let blit=cmd.makeBlitCommandEncoder()else{throw SoloHighwaySceneryError.bounds}
                blit.copy(from:buffer,sourceOffset:0,to:priv,destinationOffset:0,size:n)
                blit.copy(from:priv,sourceOffset:0,to:back,destinationOffset:0,size:n)
                blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
                guard cmd.status == .completed,sha(Data(bytes:back.contents(),count:n))==d.sha256 else{throw SoloHighwaySceneryError.digest}
                checked+=n
            }
            print("SOLO_HIGHWAY_SCENERY_METAL_PASS device=\(device.name) privateReadback=\(visited.count) bytes=\(checked) renderPixelsCompared=false")
        }
        #else
        if CommandLine.arguments.contains("--metal"){throw SoloHighwaySceneryError.bounds}
        #endif
    }
}
