import Foundation

/// This is the inactive test composition of independently owned world,
/// contact, placement and verified authored mesh. It does not create a stage
/// or claim merged cache authority, collisions, drawing or GPU residency.
@main @MainActor enum CityJoinedChecks {
    struct Failure: Error, CustomStringConvertible { let description:String; init(_ s:String){description=s} }
    struct Witness: Decodable {
        struct Pose: Decodable { struct Matrix:Decodable {let id:Int,words:[UInt32]};let x,z:Double;let matrices:[Matrix] }
        let poses:[Pose]
    }
    static func require(_ value:Bool,_ why:String)throws {if !value{throw Failure(why)}}
    static func unwrap<T>(_ value:T?,_ why:String)throws->T {guard let value else{throw Failure(why)};return value}
    static func reject(_ reason:String,_ action:()throws->Void)throws {
        do {try action()} catch {return};throw Failure("accepted invalid "+reason)
    }
    // Host-only real streaming digest (the Apple build also executes actual
    // CryptoKit loader paths in the owner gates and checks their SDK contract).
    static func digest(_ read:NativeAssetCatalog.ChunkReader)throws->String {
        let proc=Process(),input=Pipe(),output=Pipe()
        if FileManager.default.fileExists(atPath:"/usr/bin/sha256sum"){
            proc.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum")
        }else{
            proc.executableURL=URL(fileURLWithPath:"/usr/bin/shasum");proc.arguments=["-a","256"]
        }
        proc.standardInput=input;proc.standardOutput=output
        try proc.run()
        do {try read{try input.fileHandleForWriting.write(contentsOf:$0)};try input.fileHandleForWriting.close()}
        catch {try? input.fileHandleForWriting.close();if proc.isRunning{proc.terminate()};proc.waitUntilExit();throw error}
        let data=output.fileHandleForReading.readDataToEndOfFile();proc.waitUntilExit()
        guard proc.terminationStatus==0,let value=String(data:data,encoding:.utf8)?.split(separator:" ").first else{throw Failure("host SHA256")}
        return String(value)
    }
    static func main()throws {
        let a=CommandLine.arguments
        try require(a.count==6,"world, witness, import catalog, packed catalog, package path required")
        let archive=try CityTileArchive.load(from:URL(fileURLWithPath:a[1]))
        let witness=try Data(contentsOf:URL(fileURLWithPath:a[2]))
        let source=try JSONDecoder().decode(Witness.self,from:witness)
        let importCatalog=try Data(contentsOf:URL(fileURLWithPath:a[3]))
        let manifest=try Data(contentsOf:URL(fileURLWithPath:a[4])),package=URL(fileURLWithPath:a[5],isDirectory:true)
        let manifestCatalog=try NativeAssetCatalog.decode(manifest)
        let artifact=try unwrap(manifestCatalog.artifacts.first,"missing packed artifact")
        try require(manifestCatalog.artifacts.count==1 && artifact.id==NativePalmPack.artifactID && artifact.sha256==NativePalmPack.packSHA,"one exact native mesh identity")
        func loadPack()throws->NativePalmPack {
            #if canImport(CryptoKit)
            let verified=try NativeAssetCatalog.loadVerified(manifest,packageRoot:package)
            #else
            let verified=try NativeAssetCatalog.verifyForHost(manifest,packageRoot:package,hash:digest)
            #endif
            let lod=try verified.nativeLOD(NativePalmPack.assetID,lodID:"authored",meshContracts:[.nativeMesh],materialContracts:[NativePalmPack.materialContract])
            #if canImport(CryptoKit)
            return try NativePalmPack.load(lod,artifact:artifact)
            #else
            return try NativePalmPack.loadForHost(lod,artifact:artifact,hash:{data in try digest{consumer in try consumer(data)}})
            #endif
        }
        let pack=try loadPack()
        try pack.withPayload{v,i in try require(v.count==67120 && i.count==10068,"exact borrowed mesh ranges")}
        let binder=try CityFrameBinding(archive:archive,placementWitness:witness)
        let contact=try CityContactOwner(archive:archive,capacity:4)
        let frameLease=binder.worldCache.begin(),contactLease=contact.begin()
        let world=try unwrap(binder.worldCache.admit(archive.tileIDs,lease:frameLease),"frame tiles")
        let contactWorld=try unwrap(contact.admit(archive.tileIDs,lease:contactLease),"contact tiles")
        // Independent same-source owner tokens must not impersonate a
        // common future stage/cache lease, even with identical tile IDs.
        try require(world.tileIDs==contactWorld.tileIDs && !contact.accepts(world) && !binder.worldCache.accepts(contactWorld),"cache owners are independent")
        let support=try contact.floor(x:0,z:127,altitude:2,lease:contactLease)
        let importGeneration=try binder.installVisualDescriptor(importCatalog)
        let pose=CityFramePose(tick:0,x:0,y:0,z:127,heading:0)
        let hidden=try unwrap(binder.frame(window:world,generation:importGeneration,pose:pose,visibleProjectedPixels:[:]),"initial frame")
        let visibility=Dictionary(uniqueKeysWithValues:hidden.physicalPalms.map{($0.id,100.0)})
        let original=try unwrap(binder.frame(window:world,generation:importGeneration,pose:pose,visibleProjectedPixels:visibility),"import frame")
        try require(original.visiblePalms.count==12 && original.visiblePalms.allSatisfy{$0.requiresImport},"authored import-only descriptor stays import-only")
        let packedGeneration=try binder.installVisualDescriptor(manifest)
        try require(packedGeneration != importGeneration && !binder.accepts(original),"old descriptor generation retired")
        var matrixCount=0
        for (i,p) in source.poses.enumerated(){
            let frame=try unwrap(binder.frame(window:world,generation:packedGeneration,pose:.init(tick:UInt64(i),x:p.x,y:0,z:p.z,heading:0),visibleProjectedPixels:visibility),"packed frame")
            let physical=Dictionary(uniqueKeysWithValues:frame.physicalPalms.map{($0.id,$0)})
            let rendered=Dictionary(uniqueKeysWithValues:frame.visiblePalms.map{($0.id.sourceID,$0)})
            try require(frame.physicalPalms==original.physicalPalms && rendered.count==12 && Set(frame.visiblePalms.map(\.resource)).count==1,"physical IDs and one packed resource independent of image and import replacement")
            for m in p.matrices {
                let placement=try unwrap(rendered[m.id],"exact source matrix identity")
                let site=try unwrap(physical[placement.id],"physical source placement")
                try require(!placement.requiresImport && placement.resource.payloadSHA256==[artifact.sha256] && placement.declaredGeometryBytes==77188 && placement.visualRestBounds==pack.restBounds,"frame selects actual verified native mesh identity")
                let matrix=try unwrap(try NativePalmInstance.matrix(site:.init(id:site.id.sourceID,x:site.collider.x,y:site.collider.y,z:site.collider.z,angle:site.sourceAngle,scale:site.sourceScale),player:.init(x:p.x,z:p.z),time:0),"native instance")
                try require(placement.modelMatrix.map(\.bitPattern)==m.words && matrix.elements.map(\.bitPattern)==m.words,"both independent matrix paths retain exact original words")
                matrixCount+=1
            }
        }
        try require(matrixCount==84,"all seven poses / 12 authored Palm rows")
        let culled=try unwrap(binder.frame(window:world,generation:packedGeneration,pose:pose,visibleProjectedPixels:[:]),"packed culled")
        try require(culled.visiblePalms.isEmpty && culled.physicalPalms==original.physicalPalms,"visual cull retains physical membership")
        try require(try contact.floor(x:0,z:127,altitude:2,lease:contactLease)==support,"visual replacement/cull cannot alter independent contact support")
        let file=package.appendingPathComponent(artifact.packagePath),raw=try Data(contentsOf:file)
        var corrupt=raw;corrupt[corrupt.startIndex+128+12]^=1
        try corrupt.write(to:file,options:.atomic)
        defer {try? raw.write(to:file,options:.atomic)}
        // Deliberately never admit an unverified descriptor to the test
        // composition. Structural frame admission alone is not validation.
        try reject("changed packed mesh after initial verification"){_=try loadPack()}
        try require(binder.accepts(culled) && (try contact.floor(x:0,z:127,altitude:2,lease:contactLease))==support,"failed test load cannot replace current frame or contact state")
        try raw.write(to:file,options:.atomic);_=try loadPack()
        try require(binder.worldCache.retire(frameLease) && !binder.accepts(culled),"frame owner retires its own generation")
        try require(try contact.floor(x:0,z:127,altitude:2,lease:contactLease)==support,"independent contact owner not retired by visual cache")
        try require(contact.retire(contactLease),"contact retirement")
        try reject("retired contact lease"){_=try contact.floor(x:0,z:127,altitude:2,lease:contactLease)}
        print("CITY_JOINED_HOST_PASS world=\(CityTileGrid.sourceRevision) art=\(NativePalmPack.sourceRevision) exactMatrices=\(matrixCount) physicalPalms=12 verifiedPayload=\(artifact.sha256) bytes=77188 contactOwner=independent ; CPU only")
    }
}
