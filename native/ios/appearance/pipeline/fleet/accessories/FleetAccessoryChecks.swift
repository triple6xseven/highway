import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
#if canImport(Metal)
import Metal
#endif
private struct Oracle:Decodable {
    struct Vehicle:Decodable{let vehicleID:Int,planHash:String}
    let vehicles:[Vehicle],invalid:[Int],words:Int
}

@main struct FleetAccessoryChecks {
    static func sha(_ b:Data)->String{
        #if canImport(CryptoKit)
        return FleetStockFiles.sha256(b)
        #else
        // Build-host proof only. No shell provider belongs to game code.
        let proc=Process(),input=Pipe(),output=Pipe()
        proc.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum")
        proc.standardInput=input;proc.standardOutput=output
        try! proc.run();try! input.fileHandleForWriting.write(contentsOf:b);try! input.fileHandleForWriting.close()
        let text=String(data:output.fileHandleForReading.readDataToEndOfFile(),encoding:.utf8)!
        proc.waitUntilExit();precondition(proc.terminationStatus==0);return String(text.prefix(64))
        #endif
    }
    static func main()throws{
        let dir=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true),stockDir=URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true)
        let oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[3])))
        let stock=try FleetStockCatalog.checked(FleetStockFiles.read(url:stockDir.appendingPathComponent("fleet.json"),limit:196608),sha256:sha)
        let data=try FleetStockFiles.read(url:dir.appendingPathComponent("accessories.json"),limit:512*1024)
        let cat=try FleetAccessoryCatalog.checked(data,stock:stock,sha256:sha)
        let planOracle=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[3]+".plans"))
        precondition(planOracle.count==oracle.words*4 && planOracle.count<=33*5400*80*4)
        let expected=planOracle.withUnsafeBytes { b in (0..<oracle.words).map{i in UInt32(littleEndian:b.loadUnaligned(fromByteOffset:i*4,as:UInt32.self))} }
        var cursor=0
        var planCount=0,maxSpans=0,maxBytes=0,refusals=0,uploads=0,reads=0,reselects=0
        for id in cat.vehicles.indices{
            var hash:UInt32=0x811c9dc5
            func add(_ n:Int){
                let word=UInt32(n);precondition(cursor<expected.count && expected[cursor]==word,"plan tuple mismatch vehicle \(id), word \(cursor)")
                cursor+=1;hash=(hash^word)&*0x01000193
            }
            for a in 0...5{for b in 0...4{for c in 0...4{for d in 0...5{for e in 0...5{
                let kit=zip(NativeBodySlot.allCases,[a,b,c,d,e]).reduce(NativeBodyKitCode.stock){$0.fitting($1.1,at:$1.0)}
                let plan=try cat.plan(vehicleID:id,kit:kit)
                add(kit.rawValue);add(plan.stanceMM);add(plan.stockIndices.count)
                for r in plan.stockIndices{add(r.lowerBound);add(r.upperBound)}
                add(plan.ordered.count)
                for s in plan.ordered{add(s.slot.rawValue);add(s.indices.lowerBound);add(s.indices.upperBound)}
                add(plan.packedBytes)
                planCount+=1;maxSpans=max(maxSpans,plan.ordered.count);maxBytes=max(maxBytes,plan.packedBytes)
            }}}}}
            precondition(oracle.vehicles[id].vehicleID==id && String(format:"%08x",hash)==oracle.vehicles[id].planHash,
                         "plan/order differs for vehicle \(id)")
        }
        precondition(cursor==expected.count)
        let owner=FleetAccessorySelection<Int>(catalog:cat,sha256:sha)
        func read(_ h:String,_ n:Int)throws->Data{
            reads+=1;return try FleetStockFiles.read(url:dir.appendingPathComponent("meshes").appendingPathComponent(h+".bin"),limit:n)
        }
        func upload(_ data:Data,_ g:FleetStockGeometry)throws->Int{
            uploads+=1;precondition(g.vertexOffset==128 && g.indexOffset==128+g.descriptor.vertexCount*28)
            return uploads
        }
        func refuse(_ fn:()throws->Void){do{try fn();fatalError("accepted invalid request")}catch{refusals+=1}}
        for raw in oracle.invalid {refuse{_=try NativeBodyKitCode(validating:raw)}}
        for id in cat.vehicles.indices{
            let kit=NativeBodyKitCode.stock.signatureKit(),body=stock.vehicles[id].body
            let set=try owner.select(vehicleID:id,kit:kit,stockBody:body,read:read,upload:upload)
            precondition(set.parts.keys.count==set.plan.requiredAssets.count)
            let before=(reads,uploads)
            for _ in 0..<120{
                let again=try owner.select(vehicleID:id,kit:kit,stockBody:body,read:read,upload:upload)
                precondition(again.parts.mapValues(\.resource)==set.parts.mapValues(\.resource));reselects+=1
            }
            precondition((reads,uploads)==before)
            let changed=try owner.select(vehicleID:id,kit:kit.fitting(1,at:.wing),stockBody:body,read:read,upload:upload)
            precondition((reads,uploads)==before && changed.parts.count<=4)
            for (hash,part) in changed.parts{precondition(set.parts[hash]?.resource==part.resource)}
        }
        let backup=owner.current!, prior=backup.parts.mapValues(\.resource),kit=NativeBodyKitCode.stock.signatureKit()
        refuse{_=try owner.select(vehicleID:33,kit:kit,stockBody:"",read:read,upload:upload)}
        refuse{_=try owner.select(vehicleID:31,kit:kit,stockBody:"wrong",read:read,upload:upload)}
        refuse{_=try owner.select(vehicleID:backup.plan.vehicleID,kit:backup.plan.kit,stockBody:"wrong",read:read,upload:upload)}
        refuse{_=try owner.select(vehicleID:31,kit:kit,stockBody:stock.vehicles[31].body,read:{_,_ in Data([0])},upload:upload)}
        var partial=0
        refuse{_=try owner.select(vehicleID:31,kit:kit,stockBody:stock.vehicles[31].body,read:read,upload:{_,_ in
            partial+=1;if partial==3{throw FleetStockError.upload};return -1
        })}
        precondition(partial==3 && owner.current?.parts.mapValues(\.resource)==prior)
        // Manifest admission fails closed even when a test deliberately masks
        // the pinned digest, preserving structural validation as a separate gate.
        var doc=try JSONSerialization.jsonObject(with:data) as! [String:Any]
        let truth=doc
        func invalidDoc(_ mutate:(inout [String:Any])->Void)throws{
            doc=truth;mutate(&doc);let bad=try JSONSerialization.data(withJSONObject:doc)
            refuse{_=try FleetAccessoryCatalog.checked(bad,stock:stock,sha256:{_ in FleetAccessoryCatalog.expectedSHA256})}
        }
        try invalidDoc{$0["version"]=2}
        try invalidDoc{$0["sourceTree"]="stale"}
        try invalidDoc{var cars=$0["vehicles"] as! [[String:Any]];cars.removeLast();$0["vehicles"]=cars}
        try invalidDoc{var cars=$0["vehicles"] as! [[String:Any]];cars[0]["stockBody"]=stock.vehicles[1].body;$0["vehicles"]=cars}
        try invalidDoc{var cars=$0["vehicles"] as! [[String:Any]];var slots=cars[0]["slots"] as! [[[String:Any]]];slots[0][1]["splitIndex"]=1;cars[0]["slots"]=slots;$0["vehicles"]=cars}
        try invalidDoc{var cars=$0["vehicles"] as! [[String:Any]];var slots=cars[0]["slots"] as! [[[String:Any]]];slots[0][1]["code"]=2;cars[0]["slots"]=slots;$0["vehicles"]=cars}
        try invalidDoc{var cars=$0["vehicles"] as! [[String:Any]];var slots=cars[0]["slots"] as! [[[String:Any]]];slots[4][1]["digest"]=slots[4][2]["digest"];cars[0]["slots"]=slots;$0["vehicles"]=cars}
        refuse{_=try FleetAccessoryCatalog.checked(data.dropLast(),stock:stock,sha256:sha)}
        let digest=backup.plan.ordered.first!.digest
        var blob=try read(digest,cat.assets[digest]!.byteCount);blob[128]^=1
        refuse{_=try FleetStockGeometry(blob,descriptor:cat.assets[digest]!,digest:digest,sha256:sha)}
        owner.retire();precondition(owner.current==nil)
        print("FLEET_ACCESSORY_SWIFT_PASS plans=\(planCount) exactWords=\(cursor) maxSpans=\(maxSpans) maxPackedBytes=\(maxBytes) reselects=\(reselects) reads=\(reads) uploads=\(uploads) refusals=\(refusals) rollbackPreserved=1 actualRenderer=false")
        #if canImport(Metal) && canImport(CryptoKit)
        if CommandLine.arguments.contains("--metal"){
            guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue() else{throw FleetStockError.upload}
            let native=try FleetAccessoryMetal(directory:dir,stock:stock,device:device)
            var seen=Set<String>(),total=0
            for id in cat.vehicles.indices{for slot in NativeBodySlot.allCases{for p in 1...slot.maximumPart{
                let k=NativeBodyKitCode.stock.fitting(p,at:slot)
                let set=try native.prepare(vehicleID:id,kit:k,stockBody:stock.vehicles[id].body)
                for (h,part) in set.parts where seen.insert(h).inserted{
                    let n=part.resource.length
                    guard let priv=device.makeBuffer(length:n,options:.storageModePrivate),
                          let back=device.makeBuffer(length:n,options:.storageModeShared),
                          let cmd=queue.makeCommandBuffer(),let blit=cmd.makeBlitCommandEncoder()else{throw FleetStockError.upload}
                    blit.copy(from:part.resource,sourceOffset:0,to:priv,destinationOffset:0,size:n)
                    blit.copy(from:priv,sourceOffset:0,to:back,destinationOffset:0,size:n)
                    blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
                    guard cmd.status == .completed,sha(Data(bytes:back.contents(),count:n))==h else{throw FleetStockError.upload}
                    total+=n
                }
            }}}
            native.retire();precondition(seen.count==cat.assets.count&&total==6470424)
            print("FLEET_ACCESSORY_ACTUAL_METAL_PASS device=\(device.name) privateReadback=\(seen.count) bytes=\(total) sourcePixelsCompared=false installedInCity=false")
        }
        #else
        if CommandLine.arguments.contains("--metal"){throw FleetStockError.upload}
        #endif
    }
}
