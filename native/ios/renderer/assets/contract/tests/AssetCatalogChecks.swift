import Foundation

@main
enum AssetCatalogChecks {
    struct Failure:Error,CustomStringConvertible {let description:String; init(_ s:String){description=s}}
    typealias JSON=[String:Any]
    static func require(_ yes:Bool,_ why:String)throws {if !yes{throw Failure(why)}}
    static func reject(_ name:String,_ run:()throws->Void)throws {
        do{try run()}catch{return}
        throw Failure("accepted invalid "+name)
    }
    static func dictionary(_ data:Data)throws->JSON {
        guard let j=try JSONSerialization.jsonObject(with:data) as? JSON else{throw Failure("manifest JSON object")}
        return j
    }
    static func encode(_ json:JSON)throws->Data{try JSONSerialization.data(withJSONObject:json,options:[.sortedKeys])}
    static func mutate(_ data:Data,_ change:(inout JSON)->Void)throws->Data{
        var j=try dictionary(data);change(&j);return try encode(j)
    }
    static func asset(_ j:inout JSON,_ i:Int=0,_ f:(inout JSON)->Void) {
        var assets=j["assets"] as! [JSON];f(&assets[i]);j["assets"]=assets
    }
    static func artifact(_ j:inout JSON,_ i:Int=0,_ f:(inout JSON)->Void) {
        var a=j["artifacts"] as! [JSON];f(&a[i]);j["artifacts"]=a
    }
    static func lod(_ a:inout JSON,_ i:Int=0,_ f:(inout JSON)->Void) {
        var levels=a["lods"] as! [JSON];f(&levels[i]);a["lods"]=levels
    }
    static func mesh(_ l:inout JSON,_ i:Int=0,_ f:(inout JSON)->Void) {
        var rows=l["meshes"] as! [JSON];f(&rows[i]);l["meshes"]=rows
    }
    static var maxChunk=0
    static func hash(_ read:NativeAssetCatalog.ChunkReader)throws->String {
        // Test host provides the actual standard OS SHA-256, never trusts
        // attacker-declared digest or invents a second crypto algorithm.
        let proc=Process(),inpipe=Pipe(),outpipe=Pipe()
        if FileManager.default.fileExists(atPath:"/usr/bin/sha256sum"){
            proc.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum")
        }else{
            proc.executableURL=URL(fileURLWithPath:"/usr/bin/shasum");proc.arguments=["-a","256"]
        }
        proc.standardInput=inpipe;proc.standardOutput=outpipe
        try proc.run()
        do {
            try read{part in
                maxChunk=max(maxChunk,part.count)
                try inpipe.fileHandleForWriting.write(contentsOf:part)
            }
            try inpipe.fileHandleForWriting.close()
        }catch{
            try? inpipe.fileHandleForWriting.close()
            if proc.isRunning{proc.terminate()}
            proc.waitUntilExit();throw error
        }
        let raw=outpipe.fileHandleForReading.readDataToEndOfFile();proc.waitUntilExit()
        guard proc.terminationStatus==0,let digest=String(data:raw,encoding:.utf8)?.split(separator:" ").first else{throw Failure("host SHA-256")}
        return String(digest)
    }
    static func verify(_ data:Data,_ root:URL)throws->NativeAssetCatalog.Verified {
        try NativeAssetCatalog.verifyForHost(data,packageRoot:root,hash:hash)
    }

    /// Synthetic metadata only, deliberately not a mesh/resource producer.
    /// Two independently authored resource IDs and a PBR texture slot prove
    /// the schema does not cap future art at the existing car/GLB geometry.
    /// No bytes are admitted for this future example.
    static func future(_ current:JSON)->JSON {
        let source=(current["assets"] as! [JSON])[1]["source"]!
        let bounds:JSON=["min":[-10,0,-12],"max":[10,80,12]]
        let digest=String(repeating:"0",count:64)
        func resource(_ id:String,_ format:String)->JSON{["id":id,"originPath":"future/"+id,"packagePath":"city/"+id,"format":format,"sha256":digest,"bytes":128]}
        let texture:JSON=["id":"stone","artifactID":"stone.ktx2","width":7,"height":9,"mipLevels":4,"colorSpace":"srgb","gpuFormat":"astc6x6","estimatedBytes":112]
        let factors:JSON=["baseColor":[1,1,1,1],"metallic":0.2,"roughness":0.7]
        let heroMaterial:JSON=["id":"stone-pbr","model":"metallic-roughness","alphaMode":"opaque","doubleSided":false,
          "shaderContract":"pbr.metallic-roughness","pbr":factors,"textureBindings":[["semantic":"base-color","textureID":"stone"]]]
        let distantMaterial:JSON=["id":"distant-pbr","model":"metallic-roughness","alphaMode":"opaque","doubleSided":false,
          "shaderContract":"pbr.metallic-roughness","pbr":factors,"textureBindings":[]]
        func m(_ artifact:String,_ material:String,_ vertex:Int,_ indices:Int,_ stride:Int,_ indexSize:Int,_ attrs:[String])->JSON {
            ["id":"body","selector":"authored","meshContract":"native-mesh-v1","artifactIds":[artifact],"materialId":material,
             "vertexCount":vertex,"indexCount":indices,"vertexStrideBytes":stride,"indexBytes":indexSize,"estimateBasis":"native-packed","attributes":attrs,"restBounds":bounds]
        }
        let hi=m("facade.hero","stone-pbr",1_000_000,3_000_000,32,4,["position-f32x3","normal-f32x3","uv-f32x2"])
        let far=m("facade.far","distant-pbr",2000,6000,24,2,["position-f32x3","normal-f32x3"])
        let levels:[JSON]=[
          ["id":"hero","minProjectedPixels":240,"restBounds":bounds,"meshes":[hi],"textureIds":["stone"],"budget":["geometryBytes":44_000_000,"textureBytes":112]],
          ["id":"far","minProjectedPixels":0,"restBounds":bounds,"meshes":[far],"textureIds":[],"budget":["geometryBytes":60_000,"textureBytes":0]]
        ]
        let building:JSON=["id":"city.building.future-facade","assetClass":"building","source":source,"deformation":"rigid","restBounds":bounds,
          "pivots":[["id":"root","position":[0,0,0]],["id":"hinge","position":[12,5,0]]], // pivot can lie outside visible envelope
          "collision":["mode":"external","reference":"city.physics.fixture.001"],"materials":[heroMaterial,distantMaterial],"textures":[texture],"lods":levels]
        return ["schemaVersion":1,"coordinates":current["coordinates"]!,"artifacts":[resource("facade.hero","native-mesh-v1"),resource("facade.far","native-mesh-v1"),resource("stone.ktx2","texture-ktx2")],"assets":[building]]
    }

    static func main()throws {
        let args=CommandLine.arguments;try require(args.count==3,"manifest and temporary package root")
        let data=try Data(contentsOf:URL(fileURLWithPath:args[1])),root=URL(fileURLWithPath:args[2],isDirectory:true)
        let catalog=try NativeAssetCatalog.decode(data),verified=try verify(data,root),raw=try dictionary(data)
        try require(catalog.assets.count==3&&catalog.artifacts.count==3,"authored assets, shared GLB once")
        let zxcShaders:Set<String>=["zxc.dry.opaque","zxc.dry.windows","zxc.dry.headlight-covers"]
        let z=try verified.nativeLOD("vehicle.zxc-mobile",lodID:"authored",meshContracts:[.zxcOpaque,.zxcOptics],materialContracts:zxcShaders)
        try require(z.asset.legacyRegistryID==31&&z.asset.collision.reference=="physics.vehicle-registry.31","unchanged native vehicle registry authority")
        try require(z.lod.budget.geometryBytes==1_415_328&&z.lod.budget.textureBytes==0&&z.verifiedPayloads.count==2,"exact existing packed material payload")
        try require(z.lod.meshes.map(\.vertexCount)==[23_484,567,336]&&z.lod.meshes.map(\.indexCount)==[56_796,2736,1656],"actual opaque/optical ranges")
        try require(z.requiresRuntimeDeformationEnvelope&&z.asset.pivots.count==6,"independent root and actual sprung/wheel pivots")
        let palm=try verified.select("city.foliage.palm",projectedPixels:1000),manta=try verified.select("city.fauna.manta",projectedPixels:0)
        try require(palm.lod.meshes[0].selector=="Palm"&&palm.lod.meshes[0].vertexCount==3356&&palm.lod.meshes[0].indexCount==5034,"actual Blender Palm")
        try require(manta.lod.meshes[0].selector=="Manta"&&manta.lod.meshes[0].vertexCount==4552&&manta.lod.meshes[0].indexCount==6828,"actual Blender Manta")
        try require(palm.lod.budget.geometryBytes==77188&&manta.lod.budget.geometryBytes==104696,"actual source decoded attributes and indices")
        try require(palm.lod.restBounds.max[1]>9.59&&palm.lod.restBounds.max[0]>5&&palm.asset.collision.reference=="city.street-plan.palm","curved asymmetric authored bounds independent of contact")
        try require(manta.asset.deformation == .shaderDeformed&&manta.asset.collision.mode == .none,"animated visual rest bounds never become collision")
        var count=0
        func bad(_ name:String,_ change:(inout JSON)->Void)throws {
            let mutant=try mutate(data,change)
            try reject(name){_=try NativeAssetCatalog.decode(mutant)};count+=1
        }
        try bad("schema"){$0["schemaVersion"]=2}
        try bad("units"){var c=$0["coordinates"] as! JSON;c["units"]="centimetres";$0["coordinates"]=c}
        try bad("axes"){var c=$0["coordinates"] as! JSON;c["forward"]="+z";$0["coordinates"]=c}
        try bad("duplicate IDs"){var a=$0["assets"] as! [JSON];a[1]["id"]=a[2]["id"];$0["assets"]=a}
        try bad("legacy vehicle ID"){asset(&$0){$0["legacyRegistryID"]=32}}
        try bad("wrong asset namespace"){asset(&$0){$0["id"]="city.zxc-mobile"}}
        try bad("invalid ID"){asset(&$0){$0["id"]="vehicle../ZXC"}}
        try bad("missing hash"){artifact(&$0){$0.removeValue(forKey:"sha256")}}
        try bad("bad hash"){artifact(&$0){$0["sha256"]="abc"}}
        try bad("oversized payload"){artifact(&$0){$0["bytes"]=1024*1024*1024}}
        try bad("path traversal"){artifact(&$0){$0["packagePath"]="vehicles/../../secrets"}}
        try bad("absolute path"){artifact(&$0){$0["packagePath"]="/tmp/Zxc.json"}}
        try bad("duplicate file paths"){var a=$0["artifacts"] as! [JSON];a[1]["packagePath"]=a[0]["packagePath"]; $0["artifacts"]=a}
        try bad("source provenance"){asset(&$0){var s=$0["source"] as! JSON;s["revision"]="unknown";$0["source"]=s}}
        try bad("collision from render bounds"){asset(&$0){$0["collision"]=["mode":"render-bounds"]}}
        try bad("missing independent collision"){asset(&$0){$0["collision"]=["mode":"external"]}}
        try bad("missing root pivot"){asset(&$0){$0["pivots"]=[]}}
        try bad("missing LOD"){asset(&$0){$0["lods"]=[]}}
        try bad("missing zero threshold"){asset(&$0){lod(&$0){$0["minProjectedPixels"]=1}}}
        try bad("duplicate LOD ID"){asset(&$0){var levels=$0["lods"] as! [JSON];levels.append(levels[0]);$0["lods"]=levels}}
        try bad("missing material slot"){asset(&$0){lod(&$0){mesh(&$0){$0["materialId"]="not-present"}}}}
        try bad("omitted complete optical geometry"){asset(&$0){var mats=$0["materials"] as! [JSON];mats.removeLast();$0["materials"]=mats
            lod(&$0){var meshes=$0["meshes"] as! [JSON];meshes.removeLast();$0["meshes"]=meshes
                $0["budget"]=["geometryBytes":1_415_328-336*48-1656*4,"textureBytes":0]}}}
        try bad("missing geometry payload"){asset(&$0){lod(&$0){mesh(&$0){$0["artifactIds"]=["zxc.materials"]}}}}
        try bad("unknown geometry file"){asset(&$0){lod(&$0){mesh(&$0){$0["artifactIds"]=["zxc.base","not-present"]}}}}
        try bad("bad active geometry counts"){asset(&$0){lod(&$0){mesh(&$0){$0["vertexCount"]=23483}}}}
        try bad("bad index address space"){asset(&$0,1){lod(&$0){mesh(&$0){$0["vertexCount"]=70000}}}}
        try bad("bad stride"){asset(&$0){lod(&$0){mesh(&$0){$0["vertexStrideBytes"]=12}}}}
        try bad("bad bounds"){asset(&$0){$0["restBounds"]=["min":[1,1,1],"max":[0,0,0]]}}
        try bad("mesh outside LOD"){asset(&$0){lod(&$0){mesh(&$0){$0["restBounds"]=["min":[-100,0,0],"max":[1,1,1]]}}}}
        try bad("misreported bytes"){asset(&$0){lod(&$0){$0["budget"]=["geometryBytes":1,"textureBytes":0]}}}
        try bad("incompatible material model"){asset(&$0){var m=$0["materials"] as! [JSON];m[0]["model"]="metallic-roughness";$0["materials"]=m}}
        var tiny=NativeAssetCatalog.Limits();tiny.geometryBytesPerLOD=100
        try reject("strict caller budget, no downgrade"){_=try NativeAssetCatalog.decode(data,limits:tiny)};count+=1
        try reject("unknown logical asset"){_=try verified.select("city.prop.missing",projectedPixels:20)};count+=1
        try reject("unknown explicit LOD"){_=try verified.nativeLOD("vehicle.zxc-mobile",lodID:"fast-box",meshContracts:[.zxcOpaque,.zxcOptics],materialContracts:zxcShaders)};count+=1
        try reject("missing optic decoder"){_=try verified.nativeLOD("vehicle.zxc-mobile",lodID:"authored",meshContracts:[.zxcOpaque],materialContracts:zxcShaders)};count+=1
        try reject("missing shader/material capability"){_=try verified.nativeLOD("vehicle.zxc-mobile",lodID:"authored",meshContracts:[.zxcOpaque,.zxcOptics],materialContracts:["zxc.dry.opaque"])};count+=1
        try reject("GLB import is not native mesh"){_=try verified.nativeLOD("city.foliage.palm",lodID:"authored",meshContracts:[.gltfNodeImport,.nativeMesh],materialContracts:["city.palm.vertex-color"])};count+=1

        // Future independent LOD metadata and PBR textures, no fake
        // resident mesh created. 1M hero vertices, independently 2k far.
        let futureJSON=future(raw),futureBytes=try encode(futureJSON),new=try NativeAssetCatalog.decode(futureBytes)
        let building=new.assets[0]
        try require(building.lods[0].meshes[0].vertexCount==1_000_000&&building.lods[1].meshes[0].artifactIds==["facade.far"],"independent detailed future art")
        try require(building.textures[0].estimatedBytes==112,"ASTC 6x6 odd dimensions and complete mip chain")
        try require(try building.selectedLOD(projectedPixels:239.999).id=="far","exact threshold below")
        try require(try building.selectedLOD(projectedPixels:240).id=="hero","exact threshold belongs to authored hero")
        try require(try building.selectedLOD(projectedPixels:2000).id=="hero","high resolution retains authored geometry")
        try reject("nonfinite projected extent"){_=try building.selectedLOD(projectedPixels:.infinity)};count+=1
        func futureBad(_ name:String,_ change:(inout JSON)->Void)throws {
            let mutant=try mutate(futureBytes,change);try reject(name){_=try NativeAssetCatalog.decode(mutant)};count+=1
        }
        try futureBad("byte multiplication overflow"){asset(&$0){lod(&$0){mesh(&$0){$0["indexCount"]=NSNumber(value:UInt64.max)}}}}
        try futureBad("incorrect ASTC bytes"){asset(&$0){var t=$0["textures"] as! [JSON];t[0]["estimatedBytes"]=100;$0["textures"]=t}}
        try futureBad("mip count beyond chain"){asset(&$0){var t=$0["textures"] as! [JSON];t[0]["mipLevels"]=5;$0["textures"]=t}}
        try futureBad("wrong color space"){asset(&$0){var t=$0["textures"] as! [JSON];t[0]["colorSpace"]="linear";$0["textures"]=t}}
        try futureBad("missing texture residency"){asset(&$0){lod(&$0){$0["textureIds"]=[]}}}
        try futureBad("duplicated ordered threshold"){asset(&$0){lod(&$0,1){$0["minProjectedPixels"]=240}}}
        let fullRGBA:JSON=["id":"test","artifactID":"test","width":4096,"height":4096,"mipLevels":13,"colorSpace":"srgb","gpuFormat":"rgba8","estimatedBytes":89_478_484]
        let texture=try JSONDecoder().decode(NativeAssetCatalog.Texture.self,from:encode(fullRGBA))
        try require(try texture.payloadBytes()==89_478_484,"full 4096 RGBA8 mip payload")
        // Real packaged byte negatives in disposable copy only. No
        // mutation to any source asset or user file.
        let file=root.appendingPathComponent("vehicles/zxc-mobile/geometry.json"),saved=try Data(contentsOf:file)
        var corrupted=saved;corrupted[corrupted.startIndex]^=1
        try corrupted.write(to:file,options:.atomic)
        try reject("same-size tampered payload"){_=try verify(data,root)};count+=1
        try saved.write(to:file,options:.atomic)
        let outside=root.deletingLastPathComponent().appendingPathComponent("outside.json")
        try FileManager.default.moveItem(at:file,to:outside)
        try reject("missing payload"){_=try verify(data,root)};count+=1
        try FileManager.default.createSymbolicLink(at:file,withDestinationURL:outside)
        try reject("substituted symlink"){_=try verify(data,root)};count+=1
        try FileManager.default.removeItem(at:file);try FileManager.default.moveItem(at:outside,to:file)
        _=try verify(data,root)
        #if canImport(CryptoKit)
        _=try NativeAssetCatalog.loadVerified(data,packageRoot:root)
        #endif
        try require(maxChunk==65536,"stream authentication bounded to 64 KiB chunks")
        print("NATIVE_ASSET_DESCRIPTOR_PASS realAssets=3 payloads=3 maxHashChunkBytes=\(maxChunk) negativeControls=\(count); ZXC=1415328 bytes; Blender decoded Palm=77188 Manta=104696; future LOD/PBR metadata only; no native GLB parser or GPU")
    }
}
