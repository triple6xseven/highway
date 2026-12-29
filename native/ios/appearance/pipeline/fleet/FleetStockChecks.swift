import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
#if canImport(Metal)
import Metal
#endif
@main struct FleetStockChecks {
    static func sha(_ b:Data)->String{
        #if canImport(CryptoKit)
        return FleetStockFiles.sha256(b)
        #else
        // Build-host proof only. No process provider or shell is compiled
        // into the game side of FleetStockResources.swift.
        let proc=Process(),input=Pipe(),output=Pipe()
        proc.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum");proc.standardInput=input;proc.standardOutput=output
        try! proc.run();try! input.fileHandleForWriting.write(contentsOf:b);try! input.fileHandleForWriting.close()
        let text=String(data:output.fileHandleForReading.readDataToEndOfFile(),encoding:.utf8)!
        proc.waitUntilExit();precondition(proc.terminationStatus==0);return String(text.prefix(64))
        #endif
    }
    static func main()throws{
        let dir=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let bytes=try FleetStockFiles.read(url:dir.appendingPathComponent("fleet.json"),limit:196608)
        let c=try FleetStockCatalog.checked(bytes,sha256:sha)
        var refusals=0,reads=0,uploads=0
        func refuse(_ fn:()throws->Void){do{try fn();fatalError("accepted invalid request")}catch{refusals+=1}}
        func read(_ h:String,_ n:Int)throws->Data{
            reads+=1;return try FleetStockFiles.read(url:dir.appendingPathComponent("meshes").appendingPathComponent(h+".bin"),limit:n)
        }
        let selection=FleetStockSelection<Int>(catalog:c,sha256:sha)
        func upload(_ d:Data,_ g:FleetStockGeometry)throws->Int{
            uploads+=1;precondition(g.vertexOffset==128 && g.indexOffset==128+g.descriptor.vertexCount*g.descriptor.stride)
            return uploads
        }
        for id in c.vehicles.indices{
            let standard=try selection.select(vehicleID:id,closeWheels:false,read:read,upload:upload)
            let before=(reads,uploads)
            for _ in 0..<120{
                let still=try selection.select(vehicleID:id,closeWheels:false,read:read,upload:upload)
                precondition(still.body.resource==standard.body.resource && still.wheel.resource==standard.wheel.resource)
            }
            precondition((reads,uploads)==before)
            let close=try selection.select(vehicleID:id,closeWheels:true,read:read,upload:upload)
            precondition(close.body.resource==standard.body.resource && close.optics.resource==standard.optics.resource)
            precondition(close.wheel.digest==c.vehicles[id].closeWheel && uploads==before.1+1)
            precondition(close.car.vehicleID==id && close.car.restWheelMatrices.count==4)
        }
        let backup=selection.current!
        refuse { _=try selection.select(vehicleID:-1,closeWheels:false,read:read,upload:upload) }
        refuse { _=try selection.select(vehicleID:33,closeWheels:false,read:read,upload:upload) }
        refuse { _=try selection.select(vehicleID:0,closeWheels:false,read:{_,_ in Data([0])},upload:upload) }
        refuse { _=try selection.select(vehicleID:0,closeWheels:false,read:read,upload:{_,_ in throw FleetStockError.upload}) }
        var partialCount=0
        refuse { _=try selection.select(vehicleID:31,closeWheels:false,read:read,upload:{_,_ in
            partialCount+=1;if partialCount==3{throw FleetStockError.upload};return -1
        }) }
        precondition(partialCount==3 && selection.current!.body.resource==backup.body.resource && selection.current!.car.vehicleID==32)
        refuse { _=try FleetStockCatalog.checked(bytes.dropLast(),sha256:sha) }
        refuse { _=try FleetStockFiles.read(url:dir.appendingPathComponent("fleet.json"),limit:64) }
        let hash=c.vehicles[31].body,a=c.assets[hash]!,raw=try read(hash,a.byteCount)
        for offset in [0,8,10,12,16,20,24,26,28,32,36,96,108,112]{
            var b=raw;b[offset]^=1
            // Test structural checks independently of the initial hash gate.
            refuse { _=try FleetStockGeometry(b,descriptor:a,digest:sha(b),sha256:sha) }
        }
        var invalid=raw; invalid[invalid.count-2]=255;invalid[invalid.count-1]=255
        refuse { _=try FleetStockGeometry(invalid,descriptor:a,digest:sha(invalid),sha256:sha) }
        var forged=raw;forged[128]^=1
        refuse { _=try FleetStockGeometry(forged,descriptor:a,digest:hash,sha256:sha) }
        selection.retire();precondition(selection.current==nil)
        print("FLEET_SWIFT_PASS cars=33 unchangedPrepares=3960 redundantReads=0 redundantUploads=0 oneWheelSwapUploads=33 invalidRefusals=\(refusals) partialFailurePreserved=true")

        #if canImport(Metal) && canImport(CryptoKit)
        guard CommandLine.arguments.contains("--metal") else{return}
        guard let device=MTLCreateSystemDefaultDevice(), let queue=device.makeCommandQueue() else{throw FleetStockError.upload}
        let owner=try FleetStockMetal(directory:dir,device:device)
        var checked=Set<String>(),total=0
        for id in c.vehicles.indices{
            for close in [false,true]{
                let set=try owner.prepare(vehicleID:id,closeWheels:close)
                for part in [set.body,set.wheel,set.optics] where checked.insert(part.digest).inserted{
                    let n=part.resource.length,g=part.geometry
                    let layout=try FleetStockMetal.vertices(layout:g.descriptor.layout)
                    precondition(layout.layouts[0].stride==g.descriptor.stride)
                    guard let priv=device.makeBuffer(length:n,options:.storageModePrivate),
                          let back=device.makeBuffer(length:n,options:.storageModeShared),
                          let cmd=queue.makeCommandBuffer(),let blit=cmd.makeBlitCommandEncoder() else{throw FleetStockError.upload}
                    blit.copy(from:part.resource,sourceOffset:0,to:priv,destinationOffset:0,size:n)
                    blit.copy(from:priv,sourceOffset:0,to:back,destinationOffset:0,size:n)
                    blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
                    guard cmd.status == .completed, sha(Data(bytes:back.contents(),count:n))==part.digest else{throw FleetStockError.upload}
                    total+=n
                }
            }
        }
        owner.retire();precondition(checked.count==130 && total==8677576)
        print("FLEET_ACTUAL_METAL_PASS device=\(device.name) privateBlitAndReadback=130 bytes=\(total) vertexDescriptors=3 sourcePixelsCompared=false installedInCity=false")
        #endif
    }
}
