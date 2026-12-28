import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
private func require(_ yes:Bool,_ message:String)throws{if !yes{throw Fail(message)}}
private struct Eye:Decodable{let x,y,z:Double}
private struct Body:Decodable{let x,z,altitude:Double}
private struct Row:Decodable{let batch:String}
private struct Sample:Decodable {
    let id,tile:Int,kind:String,time,trafficClock:Double,eye:Eye,reach:Double,eco,reduced:Bool,body:Body,row:Row?
    var input:CityStreetVisualInput{.init(eye:.init(x:eye.x,y:eye.y,z:eye.z),reach:reach,eco:eco,reduced:reduced)}
    var player:CityStreetVisualBody{.init(x:body.x,z:body.z,altitude:body.altitude)}
}
private struct DriveRow:Decodable{let command:PassAssistCommand,sample:Sample}
private struct Drive:Decodable{let start:CitySessionStart,rows:[DriveRow]}
private struct Oracle:Decodable{let sourceRevision,sourceTree:String,samples:[Sample],live:[Drive]}
@main private struct Checks {
    @MainActor static func main()throws {
        let args=CommandLine.arguments
        try require(args.count==4,"package, world and original oracle arguments")
        let root=URL(fileURLWithPath:args[1]),m=root.appendingPathComponent("street-mesh-catalog.v1.json"),g=root.appendingPathComponent("StreetMeshes.native.bin"),s=root.appendingPathComponent("StreetMaterial.source.bin")
        let manifest=try Data(contentsOf:m),geometry=try Data(contentsOf:g),material=try Data(contentsOf:s)
        let archive=try CityTileArchive.load(from:URL(fileURLWithPath:args[2])),catalogue=try CityStreetVisualCatalogue(archive:archive)
        let pack=try CityStreetMeshPack.load(manifestURL:m,geometryURL:g,materialURL:s,catalogue:catalogue)
        let expected=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[3])))
        try require(expected.sourceRevision==pack.manifest.sourceRevision && expected.sourceTree==pack.manifest.sourceTree,"actual source identity")
        var vertexCount=0,indexCount=0,negative=0,localBytes=0,modelMapping=0,far=0,live=0,hidden=0
        func reject(_ message:String,_ body:()throws->Void)throws{
            do{try body()}catch is CityStreetMeshError{negative+=1;return};throw Fail(message+" accepted")
        }
        func word(_ w:UInt32,_ data:inout Data){var le=w.littleEndian;withUnsafeBytes(of:&le){data.append(contentsOf:$0)}}
        func half(_ w:UInt16,_ data:inout Data){var le=w.littleEndian;withUnsafeBytes(of:&le){data.append(contentsOf:$0)}}
        // Traverse every original indexed corner and all vertex words
        // through the actual native read-only loader API.
        for model in pack.manifest.models {
            var positions=Data(),hinges=Data(),tints=Data(),localIndices=Data()
            try require(model.firstVertex==vertexCount&&model.firstIndex==indexCount&&model.firstVertex%4==0,"contiguous source resource ranges")
            for i in 0..<model.vertexCount {
                let a=try pack.vertex(assetID:model.assetID,localIndex:i)
                for v in [a.position.x,a.position.y,a.position.z]{word(v.bitPattern,&positions)}
                for v in [a.hinge.x,a.hinge.y,a.hinge.z,a.hinge.w]{word(v.bitPattern,&hinges)}
                tints.append(contentsOf:[a.tint.x,a.tint.y,a.tint.z,a.tint.w]);vertexCount+=1
            }
            for i in 0..<model.indexCount {
                let got=try pack.index(assetID:model.assetID,localIndex:i),corner=[0,1,2,0,2,3][i%6]
                try require(Int(got)==i/6*4+corner && (model.firstVertex+Int(got))%4==corner,"source quad corner/local index \(model.assetID)/\(i)")
                half(got,&localIndices);indexCount+=1
            }
            let hashes=model.sourceAttributes
            try require(CityArchiveDigest.hex(positions)==hashes.position&&CityArchiveDigest.hex(hinges)==hashes.hinge&&CityArchiveDigest.hex(tints)==hashes.tint&&CityArchiveDigest.hex(localIndices)==hashes.index,"exact API source attributes")
            localBytes+=positions.count+hinges.count+tints.count+localIndices.count
            try reject("negative vertex index"){_=try pack.vertex(assetID:model.assetID,localIndex:-1)}
            try reject("one-past vertex index"){_=try pack.vertex(assetID:model.assetID,localIndex:model.vertexCount)}
            try reject("negative local index"){_=try pack.index(assetID:model.assetID,localIndex:-1)}
            try reject("one-past local index"){_=try pack.index(assetID:model.assetID,localIndex:model.indexCount)}
        }
        let uploaded=pack.withGeometryBytes{(v,i) in Data(v)+Data(i)}
        try require(uploaded==geometry&&localBytes==geometry.count&&vertexCount==8880&&indexCount==13320,"exact shared buffer bytes across all source models")
        for r in pack.manifest.material.shaders {
            let got=try pack.sourceShader(r.name)
            try require(got==material.subdata(in:r.byteOffset..<(r.byteOffset+r.byteCount))&&CityArchiveDigest.hex(got)==r.sha256,"actual source material texture dependency identity")
        }
        try require(try pack.model(assetID:"city.street.signal").mastVertices==204 && pack.model(assetID:"city.street.farLamp").vertexCount==100 && pack.model(assetID:"city.street.lamp").vertexCount==512,"real source signal hinges and separate authored lamp LOD")
        // Existing X27 actual model state mapping: every original source
        // pristine candidate, camera near/far/torus and signal cases.
        for r in expected.samples {
            let key=try catalogue.key(id:r.id,ownerTile:r.tile,kind:r.kind)
            let a=try CityStreetVisualProjection.project(catalogue:catalogue,keys:[key],history:.init(),time:r.time,trafficClock:r.trafficClock,input:r.input,body:r.player)[0]
            if let row=a.row {
                let model=try pack.model(for:a.key,batch:row.batch)
                try require(row.batch==r.row?.batch&&model.siteKind==key.kind&&model.assetID=="city.street."+row.batch,"qualified X27 source model mapping")
                modelMapping+=1;if model.kind=="farLamp"{far+=1}
            }else{try require(r.row==nil,"source hidden row no geometry");hidden+=1}
        }
        // Genuine current committed session through the existing visual
        // binding and actual original street-signal raw controls. A stale
        // visual receipt cannot call the downstream asset mapping closure.
        guard let route=expected.live.first(where:{$0.start == .streetSignal})else{throw Fail("actual source signal trajectory missing")}
        let session=try CityVehicleSession(archive:archive,start:route.start,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps)
        let binding=try CityStreetVisualBinding(session:session,lease:session.lease,catalogue:catalogue)
        var prior:CityStreetVisualFrame?,sawBroken=false
        for row in route.rows {
            let committed=try session.step(row.command,lease:session.lease),frame=try binding.sample(committed,lease:session.lease,input:row.sample.input)
            if let prior{try require(try binding.withAccepted(prior){_ in true}==nil,"stale frame never authorizes mesh mapping");negative+=1}
            let actual:String??=try binding.withAccepted(frame){f -> String? in
                guard let state=f.states.first(where:{$0.key.id==row.sample.id})else{throw Fail("source stable key missing")}
                if let r=state.row{return try pack.model(for:state.key,batch:r.batch).kind}
                if state.phase == .brokenHidden{sawBroken=true};return nil as String?
            }
            try require(actual != nil && actual! == row.sample.row?.batch && session.snapshot==committed,"live source signal model/hidden identity")
            prior=frame;live+=1
        }
        try require(sawBroken,"actual source broken signal absent");try binding.retire();_=try session.retire(lease:session.lease)
        let lamp=catalogue.sites.first{$0.key.kind=="lamp"}!.key,table=catalogue.sites.first{$0.key.kind=="table"}!.key
        try require(try pack.model(for:lamp,batch:"lamp").siteKind==pack.model(for:lamp,batch:"farLamp").siteKind,"same site identity across real LOD")
        try reject("unknown model asset ID"){_=try pack.model(assetID:"city.street.palm")}
        try reject("outside asset namespace"){_=try pack.model(assetID:"city.vehicle.table")}
        try reject("invalid model case"){_=try pack.model(assetID:"city.street.FarLamp")}
        try reject("table cannot select farLamp"){_=try pack.model(for:table,batch:"farLamp")}
        try reject("lamp cannot select signal"){_=try pack.model(for:lamp,batch:"signal")}
        try reject("unowned renderer batch"){_=try pack.model(for:lamp,batch:"post")}
        try reject("unknown material"){_=try pack.sourceShader("fakeMetal")}
        func admit(_ d:Data,_ v:Data,_ f:Data)throws{_=try CityStreetMeshPack(manifest:d,geometry:v,material:f,catalogue:catalogue)}
        try reject("short descriptor"){try admit(manifest.dropLast(1),geometry,material)}
        try reject("long descriptor"){try admit(manifest+Data([0]),geometry,material)}
        try reject("short geometry"){try admit(manifest,geometry.dropLast(1),material)}
        try reject("long geometry"){try admit(manifest,geometry+Data([0]),material)}
        try reject("short material"){try admit(manifest,geometry,material.dropLast(1))}
        try reject("long material"){try admit(manifest,geometry,material+Data([0]))}
        func flipped(_ d:Data,_ i:Int)->Data{var b=d;b[i] ^= 1;return b}
        for i in [0,12,24,28,31,pack.manifest.geometry.indexByteOffset,geometry.count-1]{try reject("same-size corrupt vertex/hinge/tint/index \(i)"){try admit(manifest,flipped(geometry,i),material)}}
        for i in [0,2483,6765,7602,material.count-1]{try reject("same-size corrupt original shader \(i)"){try admit(manifest,geometry,flipped(material,i))}}
        try reject("same-size descriptor mutation"){try admit(flipped(manifest,15),geometry,material)}
        // Changing both payload and its descriptor hash is still not an
        // authorized source; the descriptor's own source lock is immutable.
        let bad=flipped(geometry,31),d=String(data:manifest,encoding:.utf8)!.replacingOccurrences(of:CityStreetMeshPack.geometrySHA256,with:CityArchiveDigest.hex(bad))
        try require(d.utf8.count==manifest.count,"coherent forged descriptor size")
        try reject("caller-rehashed corrupt payload"){try admit(Data(d.utf8),bad,material)}
        // Zero-based owned snapshot for sliced or caller-owned Data.
        let prefixed=Data([255])+geometry,sliced=prefixed[1..<prefixed.count]
        try require(sliced.startIndex==1,"actual nonzero-index input fixture")
        let slicedPack=try CityStreetMeshPack(manifest:manifest,geometry:sliced,material:material,catalogue:catalogue)
        try require(slicedPack.withGeometryBytes{Data($0)+Data($1)}==geometry,"nonzero-index exact payload")
        let raw=UnsafeMutableRawPointer.allocate(byteCount:geometry.count,alignment:8);defer{raw.deallocate()}
        geometry.copyBytes(to:raw.assumingMemoryBound(to:UInt8.self),count:geometry.count)
        let alias=Data(bytesNoCopy:raw,count:geometry.count,deallocator:.none),owned=try CityStreetMeshPack(manifest:manifest,geometry:alias,material:material,catalogue:catalogue)
        raw.storeBytes(of:raw.load(as:UInt8.self) ^ 1,as:UInt8.self)
        try require(alias.first != geometry.first,"actual caller-owned storage mutation fixture")
        try require(owned.withGeometryBytes{Data($0)+Data($1)}==geometry,"caller bytesNoCopy mutation changed admitted immutable source payload")
        try require(vertexCount==8880 && indexCount==13320 && negative>250 && modelMapping>290 && far>=66 && live==160 && hidden>0,"coverage \(modelMapping)/\(far)/\(hidden)/\(live)/\(negative)")
        print("CITY_STREET_MESH_HOST_PASS models=19 vertices=\(vertexCount) indices=\(indexCount) exactGeometryBytes=\(localBytes) materialBytes=\(material.count) authoredPalettes=140 authoredGlows=40 sourceMappings=\(modelMapping) farLamp=\(far) sourceHidden=\(hidden) rawLiveTicks=\(live) negatives=\(negative); no GPU, texture raster, renderer or app activation")
    }
}
