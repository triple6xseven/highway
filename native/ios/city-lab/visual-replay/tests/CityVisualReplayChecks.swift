import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
private func check(_ ok:Bool,_ why:String)throws {if !ok{throw Failure(why)}}
private func need<T>(_ value:T?,_ why:String)throws->T {guard let value else{throw Failure("missing "+why)};return value}
private func refuse(_ label:String,_ body:()throws->Void)throws {
    do{try body()}catch{return};throw Failure("unexpected admission: "+label)
}
private func hash(_ data:Data)throws->String {
    #if canImport(CryptoKit)
    return SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()
    #else
    let file=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try data.write(to:file);defer{try? FileManager.default.removeItem(at:file)}
    let p=Process(),out=Pipe();p.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum");p.arguments=[file.path];p.standardOutput=out
    try p.run();let result=out.fileHandleForReading.readDataToEndOfFile();p.waitUntilExit()
    guard p.terminationStatus==0,let value=String(data:result,encoding:.utf8)?.split(separator:" ").first else{throw Failure("real OS SHA-256")}
    return String(value)
    #endif
}
private func streamHash(_ read:NativeAssetCatalog.ChunkReader)throws->String {
    var data=Data();try read{data.append($0)};return try hash(data)
}
private func edit(_ bytes:Data,_ change:(inout [String:Any])->Void)throws->Data {
    var object=try JSONSerialization.jsonObject(with:bytes) as! [String:Any]
    change(&object);return try JSONSerialization.data(withJSONObject:object,options:[.sortedKeys])
}
private func editPalm(_ bytes:Data,_ change:(inout [String:Any])->Void)throws->Data {
    try edit(bytes){var assets=$0["assets"] as! [[String:Any]];change(&assets[0]);$0["assets"]=assets}
}
private struct Oracle:Decodable {
    struct Case:Decodable {
        struct Site:Decodable {let id:Int;let matrix:[Float]}
        struct Patch:Decodable {let id,owner:Int;let centerX,centerZ:Float}
        let name:String;let x,z,time:Double;let tick:UInt64;let reduced:Bool
        let hits:[NativePalmVisualHit];let tiles,candidates:[Int];let expected:[Site];let terrain:[Patch]
    }
    let world,worldTree,art,artTree:String;let ids:[Int];let cases:[Case]
}
@main struct CityVisualReplayChecks {
    @MainActor static func main()throws {
        let args=CommandLine.arguments
        try check(args.count==8,"world witness source-catalog native-catalog package terrain oracle")
        let archive=try CityTileArchive.load(from:URL(fileURLWithPath:args[1])),witness=try Data(contentsOf:URL(fileURLWithPath:args[2]))
        let importCatalog=try Data(contentsOf:URL(fileURLWithPath:args[3])),descriptor=try Data(contentsOf:URL(fileURLWithPath:args[4]))
        let root=URL(fileURLWithPath:args[5],isDirectory:true),fixtures=URL(fileURLWithPath:args[6],isDirectory:true)
        let file=root.appendingPathComponent("city/foliage/palm.native.bin"),raw=try Data(contentsOf:file)
        func bytes(_ name:String)throws->Data{try Data(contentsOf:fixtures.appendingPathComponent(name))}
        let manifest=try bytes("TerrainManifest.json"),vertices=try bytes("TerrainVertices.bin"),indices=try bytes("TerrainIndices.bin")
        let vs=try bytes("TerrainVertex.glsl"),fs=try bytes("TerrainFragment.glsl")
        func ground(_ metadata:Data,_ fragment:Data)throws->CityTerrainPack{
            try CityTerrainPack.decodeForHost(manifest:metadata,vertices:vertices,indices:indices,vertexShader:vs,fragmentShader:fragment,digest:hash)
        }
        let terrain=try ground(manifest,fs),oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[7])))
        try check(oracle.world==CityTileGrid.sourceRevision && oracle.worldTree==CityTileGrid.sourceTree && oracle.art==NativePalmPack.sourceRevision && oracle.cases.count==31,"exact independent source pin")
        let binder=try CityFrameBinding(archive:archive,placementWitness:witness),cache=binder.worldCache,lease=cache.begin()
        let prior=try binder.installVisualDescriptor(importCatalog)
        let fullWindow=try need(cache.admit(CityTileGrid.scopeIDs,lease:lease),"all tiles")
        func pose(_ x:Double=0,_ z:Double=127,_ tick:UInt64=0)->CityFramePose {.init(tick:tick,x:x,y:0,z:z,heading:0)}
        let oldFrame=try need(binder.frame(window:fullWindow,generation:prior,pose:pose(),visibleProjectedPixels:[:]),"old descriptor")
        func install(_ d:Data=descriptor,_ t:CityTerrainPack=terrain,_ b:CityFrameBinding?=nil)throws->CityVisualReplay {
            try CityVisualReplay.installForHost(binding:b ?? binder,palmDescriptor:d,packageRoot:root,terrain:t,streamDigest:streamHash,digest:hash)
        }
        // Preserve the actual import-only Palm descriptor and its real
        // referenced GLB, without the unrelated other authored assets.
        let singleImport=try edit(importCatalog){o in
            let assets=(o["assets"] as! [[String:Any]]).filter{$0["id"] as? String==NativePalmPack.assetID}
            let refs=Set((assets[0]["lods"] as! [[String:Any]]).flatMap{lod in
                (lod["meshes"] as! [[String:Any]]).flatMap{$0["artifactIds"] as! [String]}
            })
            o["assets"]=assets
            o["artifacts"]=(o["artifacts"] as! [[String:Any]]).filter{refs.contains($0["id"] as! String)}
        }
        _=try NativeAssetCatalog.decode(singleImport)
        try refuse("import-only descriptor/no fallback"){_=try install(singleImport)}
        try check(binder.accepts(oldFrame),"failed import preserved prior visual generation")
        let replay=try install()
        try check(!binder.accepts(oldFrame),"real native payload replaced descriptor atomically")
        let reference=try need(binder.frame(window:fullWindow,generation:replay.generation,pose:pose(),visibleProjectedPixels:[:]),"physical sample")
        let physical=reference.physicalPalms,keys=Dictionary(uniqueKeysWithValues:physical.map{($0.id.sourceID,$0.id)})
        try check(physical.map{$0.id.sourceID}.sorted()==oracle.ids && keys.count==12,"twelve stable world-owned IDs")
        try check(physical==oldFrame.physicalPalms,"GLB import to verified native payload cannot change physical metadata")
        let physicalByID=Dictionary(uniqueKeysWithValues:physical.map{($0.id.sourceID,$0)})
        var matrixCount=0,hiddenCount=0,terrainCount=0,zeroCount=0
        var firstPlan:CityVisualReplayPlan?,firstFrame:CityRenderFrame?,lastPlan:CityVisualReplayPlan?,lastFrame:CityRenderFrame?
        for c in oracle.cases {
            let window=try need(cache.admit(c.tiles,lease:lease),"owned tiles for "+c.name)
            let visible=Dictionary(uniqueKeysWithValues:c.candidates.map{(keys[$0]!,100.0)})
            let frame=try need(binder.frame(window:window,generation:replay.generation,pose:pose(c.x,c.z,c.tick),visibleProjectedPixels:visible),"frame "+c.name)
            let hits=Dictionary(uniqueKeysWithValues:c.hits.map{(keys[$0.id]!,$0)})
            let sample=CityVisualReplaySample(tick:c.tick,time:c.time,hits:hits,reducedMotion:c.reduced)
            let plan=try need(replay.plan(frame:frame,sample:sample),"native plan "+c.name)
            let admitted=try replay.withAcceptedDraws(plan){draws,palm,ground in
                try check(plan.pose==frame.pose && plan.tileIDs==c.tiles.sorted() && plan.physicalPalms==frame.physicalPalms,"immutable pose and physical evidence "+c.name)
                let expectedPhysical=physical.filter{c.tiles.contains($0.ownerTile)}
                try check(plan.physicalPalms==expectedPhysical && plan.physicalPalms.allSatisfy{physicalByID[$0.id.sourceID]==$0},"unchanged physical collider under cull/hit/owner seam "+c.name)
                try check(draws.palmResource.assetSourceRevision==oracle.art && draws.palmResource.payloadSHA256==[NativePalmPack.packSHA] && draws.palmResource.lodID=="authored" && draws.palmResource.generation==replay.generation,"actual shared native resource key")
                try check(draws.terrainResource.sourceRevision==oracle.world && draws.terrainResource.sourceTree==oracle.worldTree && draws.terrainResource.vertexSHA256==terrain.manifest.vertexSHA256 && draws.terrainResource.indexSHA256==terrain.manifest.indexSHA256,"distinct world/terrain source receipt")
                try check(draws.sourceGeometryBytes==145696 && ground.residentMeshPayloadBytes==68508,"bounded original geometry payload")
                try palm.withPayload{v,i in try check(v.count==67120 && i.count==10068,"one immutable native Palm payload")}
                try check(draws.palms.siteIDs.sorted()==c.expected.map(\.id).sorted(),"actual source hit/hide/cull IDs "+c.name)
                try check(draws.palms.instanceConstantBytes==64*c.expected.count && Set(draws.palms.siteIDs).count==draws.palms.count,"one model per real selected site")
                let byID=Dictionary(uniqueKeysWithValues:zip(draws.palms.siteIDs,draws.palms.models))
                for expected in c.expected {
                    let matrix=try need(byID[expected.id],"canonical matrix")
                    // JSON preserves every finite Float32 value except sign
                    // of zero. Compare numerical source words (zero signs
                    // equivalent), never a tolerance or substitute matrix.
                    try check(matrix.elements==expected.matrix,"actual source model "+c.name+"/"+String(expected.id))
                    if matrix.elements.prefix(12).allSatisfy({$0==0}){zeroCount+=1}
                    matrixCount+=1
                }
                hiddenCount+=c.candidates.count-c.expected.count
                let terrainByID=Dictionary(uniqueKeysWithValues:draws.terrain.map{($0.patch.id,$0)})
                try check(terrainByID.count==c.terrain.count && draws.terrain.count==4*c.tiles.count,"all and only resident terrain owners")
                for ref in c.terrain {
                    let r=try need(terrainByID[ref.id],"original patch key")
                    let canonical=try ground.patch(ref.id),template=try ground.template(for:canonical)
                    try check(r.patch==canonical && r.patch.owner==ref.owner && r.template==template && r.originXZ==SIMD2(ref.centerX,ref.centerZ),"original patch/torus/offset "+c.name)
                    try check(r.vertexByteOffset==canonical.offsetBytes && r.indexByteOffset==template.offsetBytes && r.indexCount==template.indexCount,"exact shared buffer range")
                    terrainCount+=1
                }
                return true
            }
            try check(admitted==true,"synchronous admission")
            if firstPlan==nil {firstPlan=plan;firstFrame=frame}
            lastPlan=plan;lastFrame=frame
        }
        try check(matrixCount==343 && hiddenCount==5 && terrainCount==480 && zeroCount==2,"source suite witnesses")
        let originalPlan=try need(firstPlan,"first plan"),originalFrame=try need(firstFrame,"first frame")
        let currentPlan=try need(lastPlan,"last plan"),currentFrame=try need(lastFrame,"last frame")
        let valid=CityVisualReplaySample(tick:currentFrame.pose.tick,time:3,hits:[:],reducedMotion:false)
        let invalid=CityVisualReplaySample(tick:UInt64.max,time:.nan,hits:[:],reducedMotion:false)
        var consumed=0
        _=replay.withAcceptedDraws(originalPlan){_,_,_ in consumed+=1}
        try check(consumed==0 && (try replay.plan(frame:originalFrame,sample:invalid))==nil,"stale world revision refuses before invalid sample")
        // Failed admissions do not revoke the current plan; hit/candidate
        // errors are read-only and cannot change cache or visual authority.
        try refuse("wrong committed tick"){_=try replay.plan(frame:currentFrame,sample:invalid)}
        try refuse("mismatched receipt identity"){_=try replay.plan(frame:currentFrame,sample:.init(tick:valid.tick,time:3,hits:[keys[6567]!:.init(id:6605,at:0,vx:1,vz:3)],reducedMotion:false))}
        try refuse("invalid active time"){_=try replay.plan(frame:currentFrame,sample:.init(tick:valid.tick,time:-1,hits:[:],reducedMotion:false))}
        let hiddenFrame=try need(binder.frame(window:currentFrame.world,generation:replay.generation,pose:currentFrame.pose,visibleProjectedPixels:[:]),"all culled")
        try refuse("invalid culled owned hit"){_=try replay.plan(frame:hiddenFrame,sample:.init(tick:valid.tick,time:3,hits:[keys[6567]!:.init(id:6567,at:0,vx:.nan,vz:0)],reducedMotion:false))}
        let invisible=try need(replay.plan(frame:hiddenFrame,sample:valid),"all culled plan")
        let invisibleCheck=replay.withAcceptedDraws(invisible){d,_,_ in d.palms.count==0 && d.palms.instanceConstantBytes==0 && d.terrain.count==16}
        try check(invisibleCheck==true && invisible.physicalPalms==currentPlan.physicalPalms,"empty Palm batch keeps physical and terrain evidence")
        let far=try need(binder.frame(window:currentFrame.world,generation:replay.generation,pose:pose(2160*500,127,valid.tick),visibleProjectedPixels:[:]),"world admits larger coordinates")
        try refuse("common visual coordinate bound even while culled"){_=try replay.plan(frame:far,sample:valid)}
        // Same immutable resource generation; modify the temporary package
        // AFTER installation. Existing packed bytes are unaffected; a new
        // admission must authenticate and reject the changed file.
        var changed=raw;changed[NativePalmPack.vertexRange.lowerBound]^=1;try changed.write(to:file)
        defer{try? raw.write(to:file)}
        try refuse("changed on-disk native Palm payload"){_=try install()}
        let unchanged=try replay.withAcceptedDraws(currentPlan){_,p,_ in try p.positionWords(0)==SIMD3(UInt32(littleEndian:raw.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:128,as:UInt32.self)}),UInt32(littleEndian:raw.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:132,as:UInt32.self)}),UInt32(littleEndian:raw.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:136,as:UInt32.self)}))}
        try check(unchanged==true,"immutable installed geometry, failed reload preserves generation")
        try raw.write(to:file)
        let replacement=try editPalm(descriptor){$0["source"]=($0["source"] as! [String:Any]).merging(["revision":String(repeating:"a",count:40)]){_,b in b}}
        _=try NativeAssetCatalog.decode(replacement)
        try refuse("unsupported asset source revision, despite authentic bytes"){_=try install(replacement)}
        let detailed=try editPalm(descriptor){a in
            let existing=a["lods"] as! [[String:Any]]
            var high=existing[0];high["id"]="near";high["minProjectedPixels"]=200
            a["lods"]=[high,existing[0]]
        }
        _=try NativeAssetCatalog.decode(detailed) // structurally valid new LOD
        try refuse("unsupported closer LOD, no authored fallback"){_=try install(detailed)}
        var forgedShader=fs;forgedShader.append(10)
        let forgedHash=try hash(forgedShader)
        let forgedManifest=try edit(manifest){m in var material=m["material"] as! [String:Any];material["fragmentShaderSHA256"]=forgedHash;m["material"]=material}
        let forgedTerrain=try ground(forgedManifest,forgedShader) // structurally self-rehashed but not qualified
        try refuse("self-rehashed changed terrain shader provenance"){_=try install(descriptor,forgedTerrain)}
        _=replay.withAcceptedDraws(currentPlan){_,_,_ in consumed+=1}
        try check(consumed==1 && binder.accepts(currentFrame),"all failed installs/invalid input leave existing frame accepted")
        // Another valid current visual descriptor (even byte-identical)
        // cannot use the old replay's resource authority.
        let fresh=try install()
        try check(fresh.generation != replay.generation && !binder.accepts(currentFrame),"new descriptor generation invalidates previous frame")
        _=replay.withAcceptedDraws(currentPlan){_,_,_ in consumed+=1}
        _=fresh.withAcceptedDraws(currentPlan){_,_,_ in consumed+=1}
        try check(consumed==1 && (try replay.plan(frame:currentFrame,sample:invalid))==nil,"stale generation checked before malformed receipt")
        let freshFrame=try need(binder.frame(window:currentFrame.world,generation:fresh.generation,pose:currentFrame.pose,visibleProjectedPixels:[:]),"fresh same-byte descriptor")
        try check((try replay.plan(frame:freshFrame,sample:invalid))==nil,"old replay cannot consume new generation")
        let freshPlan=try need(fresh.plan(frame:freshFrame,sample:valid),"new verified generation")
        try check(cache.retire(lease),"stage-controlled retirement")
        _=fresh.withAcceptedDraws(freshPlan){_,_,_ in consumed+=1}
        let newLease=cache.begin(),rewind=try need(cache.admit(CityTileGrid.scopeIDs,lease:newLease),"new lease")
        try check(rewind.revision==fullWindow.revision,"revision number reused")
        // Fresh replay generation reused across world reentry only; stale
        // lease must reject even if old/new numeric revisions are equal.
        let after=try need(binder.frame(window:rewind,generation:fresh.generation,pose:pose(),visibleProjectedPixels:[:]),"new lease frame")
        let afterSample=CityVisualReplaySample(tick:0,time:0,hits:[:],reducedMotion:false)
        let firstOnLease=try need(fresh.plan(frame:after,sample:afterSample),"new lease plan")
        try check(cache.retire(newLease),"retire same revision lease")
        let againLease=cache.begin(),againWindow=try need(cache.admit(CityTileGrid.scopeIDs,lease:againLease),"again same revision")
        try check(againWindow.revision==rewind.revision,"same numeric revision reused")
        _=fresh.withAcceptedDraws(firstOnLease){_,_,_ in consumed+=1}
        try check(consumed==1 && (try fresh.plan(frame:after,sample:invalid))==nil,"old same-number lease refused before receipt")
        let left=try need(cache.admit([170,188],lease:againLease),"left subset")
        let leftFrame=try need(binder.frame(window:left,generation:fresh.generation,pose:pose(-1,127),visibleProjectedPixels:[:]),"left only")
        let nonresident=physical.first{![170,188].contains($0.ownerTile)}!.id
        try refuse("out-of-owner hit receipt"){_=try fresh.plan(frame:leftFrame,sample:.init(tick:0,time:0,hits:[nonresident:.init(id:nonresident.sourceID,at:0,vx:0,vz:0)],reducedMotion:false))}
        let finalPlan=try need(fresh.plan(frame:leftFrame,sample:afterSample),"left admitted")
        let foreignBinder=try CityFrameBinding(archive:archive,placementWitness:witness),foreign=try install(descriptor,terrain,foreignBinder)
        _=foreign.withAcceptedDraws(finalPlan){_,_,_ in consumed+=1}
        try check(consumed==1,"foreign cache/visual generation cannot consume plan")
        let leftCount=fresh.withAcceptedDraws(finalPlan){d,_,_ in d.terrain.count}
        try check(leftCount==8 && finalPlan.physicalPalms.count==6,"evicted neighbour not guessed")
        print("CITY_VISUAL_REPLAY_HOST_PASS sourceCases=\(oracle.cases.count) exactMatrices=\(matrixCount) hidden=\(hiddenCount) collapsed=\(zeroCount) terrainDrawReceipts=\(terrainCount) worldOwned=12 geometryBytes=145696 failedInstalls=atomic lateLease=refused sameNumberLease=refused unsupportedLOD=refused noMetalClaim")
    }
}
