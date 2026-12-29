import Foundation

private struct Pose: Decodable {
    let arch:Int,rack:Double,frontSpin:Double,rearSpin:Double,matrices:[[Double]]
}
@main struct KaidoBaseChecks {
    static func main()throws {
        precondition(CommandLine.arguments.count==3)
        let base=URL(fileURLWithPath:CommandLine.arguments[1]),out=URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true)
        let manifest=out.appendingPathComponent("Kaido.base.manifest.json"),
            body=out.appendingPathComponent("Kaido.body.native.bin"),
            wheel=out.appendingPathComponent("Kaido.wheel.native.bin")
        func load(_ baseURL:URL=base,_ manifestURL:URL=manifest,_ bodyURL:URL=body,_ wheelURL:URL=wheel,
                  revision:String=KaidoBaseResource.sourceRevision,id:Int=1,profile:String=KaidoBaseResource.materialProfile)throws->KaidoBaseResource.Verified {
            try KaidoBaseResource.load(base:baseURL,manifest:manifestURL,body:bodyURL,wheel:wheelURL,revision:revision,
                                       vehicleID:id,materialProfile:profile)
        }
        let verified=try load()
        precondition(verified.body.vertices.count==9510 && verified.body.indices.count==24324)
        precondition(verified.wheel.vertices.count==1056 && verified.wheel.indices.count==2526)
        precondition(verified.opaqueCabinTriangleCount==132)
        precondition(verified.winglessIndices==verified.body.indices.enumerated().filter{ row in
            !KaidoBaseResource.wingCuts.contains(where:{$0.contains(row.offset)})
        }.map(\.element))
        for i in stride(from:0,to:verified.wheel.indices.count,by:3) {
            precondition(verified.mirroredWheelIndices[i]==verified.wheel.indices[i] &&
                         verified.mirroredWheelIndices[i+1]==verified.wheel.indices[i+2] &&
                         verified.mirroredWheelIndices[i+2]==verified.wheel.indices[i+1])
        }
        var plans=0,used=Set<String>()
        func enumerate(_ slot:Int,_ kit:NativeBodyKitCode)throws{
            if slot==5{
                let p=try verified.plan(vehicleID:1,kit:kit)
                precondition(p.usesWinglessIndices==(kit.part(at:.wing) != 0))
                precondition(p.accessoryIDs.count<=5 && Set(p.accessoryIDs).count==p.accessoryIDs.count)
                used.formUnion(p.accessoryIDs);plans+=1;return
            }
            let s=NativeBodySlot(rawValue:slot)!
            for part in 0...s.maximumPart{try enumerate(slot+1,kit.fitting(part,at:s))}
        }
        try enumerate(0,.stock)
        precondition(plans==5400 && used.count==22)
        let oracle=try JSONDecoder().decode([Pose].self,from:Data(contentsOf:out.appendingPathComponent("Kaido.wheel-oracle.json")))
        precondition(oracle.count==450)
        var maxError=0.0,matrices=0
        for row in oracle {
            let plan=try verified.plan(vehicleID:1,kit:NativeBodyKitCode.stock.fitting(row.arch,at:.arches))
            let actual=try verified.wheelMatrices(plan:plan,rack:row.rack,frontSpin:row.frontSpin,rearSpin:row.rearSpin)
            for (i,m) in [actual.frontLeft,actual.frontRight,actual.rearLeft,actual.rearRight].enumerated(){
                let a=[m.right,m.up,m.back,m.translation].flatMap{[Double($0.x),Double($0.y),Double($0.z),Double($0.w)]}
                maxError=max(maxError,zip(a,row.matrices[i]).map{abs($0-$1)}.max()!)
                precondition(maxError<=1.2e-7 && m.mirrored == (i%2==0))
                matrices+=1
            }
        }
        var refusals=0
        func refuse(_ label:String,_ f:()throws->Void){
            do{try f();fatalError("accepted "+label)}catch{refusals+=1}
        }
        let tmp=out.appendingPathComponent("negative-\(UUID().uuidString)",isDirectory:true)
        try FileManager.default.createDirectory(at:tmp,withIntermediateDirectories:false)
        defer{try? FileManager.default.removeItem(at:tmp)}
        func changed(_ source:URL,_ label:String)throws->URL{
            var b=try Data(contentsOf:source);b[b.count/2]^=1
            let path=tmp.appendingPathComponent(label);try b.write(to:path);return path
        }
        let badBase=try changed(base,"base"),badManifest=try changed(manifest,"manifest"),
            badBody=try changed(body,"body"),badWheel=try changed(wheel,"wheel")
        refuse("stale base"){_ = try load(badBase)}
        refuse("stale manifest"){_ = try load(base,badManifest)}
        refuse("changed body"){_ = try load(base,manifest,badBody)}
        refuse("changed wheel"){_ = try load(base,manifest,body,badWheel)}
        refuse("swapped streams"){_ = try load(base,manifest,wheel,body)}
        refuse("different vehicle"){_ = try load(id:31)}
        refuse("different source"){_ = try load(revision:"unknown")}
        refuse("ZXC profile"){_ = try load(profile:"zxc.dry.opaque")}
        refuse("plan for other vehicle"){_ = try verified.plan(vehicleID:31,kit:.stock)}
        let plan=try verified.plan(vehicleID:1,kit:.stock)
        refuse("nan rack"){_ = try verified.wheelMatrices(plan:plan,rack:.nan,frontSpin:0,rearSpin:0)}
        refuse("rack stop"){_ = try verified.wheelMatrices(plan:plan,rack:1,frontSpin:0,rearSpin:0)}
        refuse("rear infinity"){_ = try verified.wheelMatrices(plan:plan,rack:0,frontSpin:0,rearSpin:.infinity)}
        refuse("front phase"){_ = try verified.wheelMatrices(plan:plan,rack:0,frontSpin:10,rearSpin:0)}
        refuse("rear phase"){_ = try verified.wheelMatrices(plan:plan,rack:0,frontSpin:0,rearSpin:-10)}
        print("KAIDO_NATIVE_BASE_PASS plans=\(plans) assets=\(used.count) matrices=\(matrices) maxError=\(maxError) refusals=\(refusals) opaqueCabin=\(verified.opaqueCabinTriangleCount)")
    }
}
