import Foundation
@main @MainActor enum StartupChecks {
    static func main()throws {
        var checks=0
        func check(_ actual:Bool){precondition(actual);checks+=1}
        let root=FileManager.default.temporaryDirectory.appendingPathComponent("highway-startup-"+UUID().uuidString,isDirectory:true)
        defer {try? FileManager.default.removeItem(at:root)}
        let body=NativeGarageKitFileStore(directory:root),finish=NativeFinishFileStore(directory:root)
        let bp=root.appendingPathComponent("Highway.BodyGarage.v1/body-31.kit"),fp=root.appendingPathComponent("Highway.FinishGarage.v1/finish-31.finish")
        let factory=try NativeGarageInitialAppearance.factory()
        check(try NativeGarageInitialAppearance.read(directory:root)==factory);check(!FileManager.default.fileExists(atPath:root.path))
        let missing=try NativeGarageInitialAppearance.read(directory:nil);check(missing.requiresExplicitStock)
        var blocked=NativeGarageInitialAdmission(status:missing.status)
        check(!blocked.authorize(explicitStock:false));check(blocked.requiresExplicitStock);check(!blocked.editingAllowed)
        check(blocked.authorize(explicitStock:true));check(!blocked.requiresExplicitStock);check(blocked.authorize(explicitStock:false));check(!blocked.editingAllowed)
        var new=NativeGarageInitialAdmission(status:missing.status);check(!new.authorize(explicitStock:false))
        var good=NativeGarageInitialAdmission(status:.saved);check(good.authorize(explicitStock:false));check(good.editingAllowed)
        for i in 0..<33 {
            var kit=NativeBodyKitCode.stock
            for slot in NativeBodySlot.allCases {kit=kit.fitting((i+slot.rawValue*3)%(slot.maximumPart+1),at:slot)}
            let old=try body.load(vehicleID:31)
            _=try body.save(.init(equipped:kit,spare:.stock),replacing:old)
            let f=try NativeVehicleFinish(paint:i%7,rim:i%4,coat:UInt32(i*0x12345),stripe:false)
            _=try finish.save(f,replacing:finish.load(vehicleID:31))
            let b=try Data(contentsOf:bp),c=try Data(contentsOf:fp)
            let loaded=try NativeGarageInitialAppearance.read(directory:root)
            check(loaded.descriptor.equipped==kit && loaded.finish==f && loaded.status == .saved)
            check(try NativeGarageInitialAppearance.read(directory:root)==loaded)
            check(try Data(contentsOf:bp)==b);check(try Data(contentsOf:fp)==c)
        }
        let b=try Data(contentsOf:bp),f=try Data(contentsOf:fp)
        // Each malformed/future/unsupported record is preserved verbatim;
        // the other valid half must not leak into the fallback selection.
        for (path,valid,other,otherBytes) in [(bp,b,fp,f),(fp,f,bp,b)] {
            for i in [0,4,6,7,23] {
                var bad=valid;bad[i]=255;try bad.write(to:path)
                let selected=try NativeGarageInitialAppearance.read(directory:root)
                check(selected.requiresExplicitStock && selected.descriptor==factory.descriptor && selected.finish==factory.finish)
                check(try Data(contentsOf:path)==bad);check(try Data(contentsOf:other)==otherBytes)
            }
            for n in [0,1,23,25] {
                let bad=n<24 ? Data(valid.prefix(n)):valid+Data([0]);try bad.write(to:path)
                check(try NativeGarageInitialAppearance.read(directory:root).requiresExplicitStock)
                check(try Data(contentsOf:path)==bad);check(try Data(contentsOf:other)==otherBytes)
            }
            try valid.write(to:path)
        }
        var stripe=f;stripe[5]|=2;try stripe.write(to:fp)
        check(try NativeGarageInitialAppearance.read(directory:root).requiresExplicitStock);check(try Data(contentsOf:fp)==stripe);check(try Data(contentsOf:bp)==b)
        try f.write(to:fp)
        try FileManager.default.removeItem(at:bp)
        let finishOnly=try NativeGarageInitialAppearance.read(directory:root)
        check(finishOnly.descriptor==factory.descriptor && finishOnly.finish != factory.finish && finishOnly.status == .saved);check(!FileManager.default.fileExists(atPath:bp.path))
        try b.write(to:bp);try FileManager.default.removeItem(at:fp)
        let bodyOnly=try NativeGarageInitialAppearance.read(directory:root)
        check(bodyOnly.descriptor != factory.descriptor && bodyOnly.finish==factory.finish && bodyOnly.status == .saved);check(!FileManager.default.fileExists(atPath:fp.path))
        print("ASHLEY_GARAGE_STARTUP_STORE_PASS assertions=\(checks) realFiles=true readOnly=true malformedPreserved=true explicitStock=true")
    }
}
