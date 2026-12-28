import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ text:String)throws{if !yes{throw Fail(text)}}
private struct Wheel:Decodable{let vertexStart,vertexCount,indexStart,indexCount:Int,box:[Double]}
private struct Model:Decodable{let kind,vertices,indices,capacity,drawStart,drawCount:Int,bounds:[Double],wheels:[Wheel],modes:[Int],positionSHA,tintSHA,indexSHA:String}
private struct Material:Decodable{let vertexSHA,fragmentSHA:String,flags:[UInt8],usage:Int,palette:[[UInt8]]}
private struct Key:Hashable {let trace:String,frame:Int,view:String,id:Int}
private struct Witness:Decodable{
    let trace:String,frame:Int,view:String,id,kind,vertices,wheelVertices:Int,worldSHA,shadeSHA,wheelSHA:String
    var key:Key{.init(trace:trace,frame:frame,view:view,id:id)}
}
private struct MeshOracle:Decodable{let sourceRevision,sourceTree,three,visualSHA,packSHA:String,packBytes:Int,material:Material,models:[Model],witnesses:[Witness]}
private struct SourceState:Decodable{let ticks,warp,owner,destroyed:Int,time,x,z:Double}
private struct Row:Decodable{let id:Int,truck:Bool,words:[UInt32]?,center:Int,axleIDs:[Int]}
private struct View:Decodable{let name:String,query:CityTrafficVisualQuery,rows:[Row]}
private struct Frame:Decodable{let phase:String,state:SourceState,views:[View]}
private struct Command:Decodable{let command:PassAssistCommand,state:SourceState}
private struct Point:Decodable{let x,z,azimuth:Double,s:Double?}
private struct Recovery:Decodable{let tick:Int,before,after:SourceState,point:Point}
private struct Trace:Decodable{let name:String,start:CitySessionStart,initial:SourceState,commands:[Command],frames:[Frame],recover:Recovery?}
private struct VisualOracle:Decodable{let sourceRevision,sourceTree,three:String,visualTileIDs:[Int],traces:[Trace]}
@main struct CityTrafficMeshChecks {
    @MainActor static func main(){do{try check()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor @inline(never) private static func current(_ authority:CityTrafficVisualAuthority,_ f:CityTrafficVisualFrame,_ run:CityTrafficVisualGeneration)->Bool{authority.matchesCurrentSource(f,generation:run,query:f.query)}
    @MainActor private static func check()throws {
        let a=CommandLine.arguments
        try require(a.count==7,"usage: checks legacy west registry X27-visual-oracle mesh-pack X28-oracle")
        let visual=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[1]))),physical=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[2])),scope:.qualifiedWest),registry=try CityTrafficRegistry(data:Data(contentsOf:URL(fileURLWithPath:a[3])))
        let visualBytes=try Data(contentsOf:URL(fileURLWithPath:a[4])),pack=try Data(contentsOf:URL(fileURLWithPath:a[5])),oracleBytes=try Data(contentsOf:URL(fileURLWithPath:a[6]))
        let vis=try JSONDecoder().decode(VisualOracle.self,from:visualBytes),source=try JSONDecoder().decode(MeshOracle.self,from:oracleBytes)
        let archive=try CityTrafficMeshArchive(data:pack),east=CityTileGrid.scopeIDs,west=[169,170,187,188]
        try require(vis.sourceRevision==CityTileGrid.sourceRevision&&vis.sourceTree==CityTileGrid.sourceTree&&source.sourceRevision==vis.sourceRevision&&source.sourceTree==vis.sourceTree&&source.three=="0.187.0"&&source.three==vis.three&&vis.visualTileIDs==east,"original source/Three/mesh identity")
        try require(CityArchiveDigest.hex(visualBytes)==source.visualSHA&&source.visualSHA=="773931764b865f2c9b92255ba76a8f6b9ccf7872a9829f5bfa637c8416b18736"&&CityArchiveDigest.hex(pack)==source.packSHA&&pack.count==source.packBytes,"actual X27 source/packed mesh identity")
        try require(source.material.vertexSHA==CityTrafficMeshArchive.vertexShaderSHA&&source.material.fragmentSHA==CityTrafficMeshArchive.fragmentShaderSHA&&source.material.flags==CityTrafficMeshArchive.materialFlags&&source.material.usage==CityTrafficMeshArchive.instanceUsage&&archive.palette.map{[$0.r,$0.g,$0.b]}==source.material.palette,"actual source shared material identity")
        var denied=0,ticks=0,poses=0,vertices=0,wheelVertices=0,staticVertices=0,staticIndices=0,staticBytes=0,warps=0
        func reject<E:Error & Equatable>(_ name:String,_ expected:E,_ action:()throws->Void)throws{
            do{try action()}catch let e as E{try require(e==expected,name+" wrong refusal \(e) != \(expected)");denied+=1;return}
            catch{throw Fail(name+" wrong refusal \(error)")};throw Fail(name+" unexpectedly admitted")
        }
        try require(source.models.count==2&&MemoryLayout<CityTrafficMeshVertex>.stride==16,"bounded typed source vertex storage")
        for model in source.models{
            guard let kind=CityTrafficMeshKind(rawValue:UInt8(model.kind))else{throw Fail("source asset kind")}
            let got=archive.asset(kind)
            try require(got.kind==kind&&got.vertices.count==model.vertices&&got.indices.count==model.indices&&got.capacity==model.capacity&&got.drawStart==model.drawStart&&got.drawCount==model.drawCount&&got.bounds.map(Double.init)==model.bounds&&got.modeCounts==model.modes,"actual source mesh count/bounds/layout \(kind)")
            // Re-serialize the typed native decoded geometry, not raw
            // incoming slices, and compare actual Node source hashes.
            let position=got.positionBytes,tint=got.tintBytes,indices=got.indexBytes
            try require(CityArchiveDigest.hex(position)==model.positionSHA&&CityArchiveDigest.hex(tint)==model.tintSHA&&CityArchiveDigest.hex(indices)==model.indexSHA,"actual source decoded position/tint/index bytes \(kind)")
            try require(got.wheels.count==model.wheels.count,"actual baked wheel count")
            for (native,expected) in zip(got.wheels,model.wheels){
                try require(native.vertexStart==expected.vertexStart&&native.vertexCount==expected.vertexCount&&native.indexStart==expected.indexStart&&native.indexCount==expected.indexCount&&native.box==expected.box,"actual source ordered baked wheel ranges/box")
            }
            var copy=got.vertices;copy.removeLast();try require(archive.asset(kind).vertices.count==model.vertices,"immutable asset owner changed through caller's array copy")
            staticVertices+=got.vertices.count;staticIndices+=got.indices.count;staticBytes+=position.count+tint.count+indices.count
        }
        try require(staticVertices==1072&&staticIndices==1608&&staticBytes==20368,"actual raw source geometry byte bound")
        // A structurally valid recolor of a fixed, non-wheel source quad
        // must still fail content identity. It is not a malformed header.
        let sedan=archive.asset(.sedan),wheelStarts=sedan.wheels.map{$0.vertexStart..<($0.vertexStart+$0.vertexCount)}
        guard let trim=(0..<(sedan.vertices.count/4)).map({$0*4}).first(where:{i in sedan.vertices[i].mode==0 && !wheelStarts.contains(where:{$0.contains(i)})})else{throw Fail("actual source fixed trim witness")}
        var recolored=pack
        let tintOffset=156+56+sedan.wheels.count*64+sedan.vertices.count*12
        for i in trim..<(trim+4){recolored[recolored.startIndex+tintOffset+i*4] ^= 1}
        try reject("same-size structurally valid recolored actual trim",CityTrafficMeshError.unsupportedSource){_=try CityTrafficMeshArchive(data:recolored)}
        var recoloredMaterial=pack;recoloredMaterial[recoloredMaterial.startIndex+138] ^= 1
        try reject("changed actual palette bytes",CityTrafficMeshError.unsupportedSource){_=try CityTrafficMeshArchive(data:recoloredMaterial)}
        var badIndex=pack;badIndex[badIndex.startIndex+tintOffset+sedan.vertices.count*4] ^= 0x80
        try reject("changed actual source index bytes",CityTrafficMeshError.unsupportedSource){_=try CityTrafficMeshArchive(data:badIndex)}
        try reject("truncated pack",CityTrafficMeshError.unsupportedSource){_=try CityTrafficMeshArchive(data:Data(pack.dropLast()))}
        try reject("trailing pack data",CityTrafficMeshError.unsupportedSource){_=try CityTrafficMeshArchive(data:pack+Data([0]))}
        var lookup=[Key:Witness]();for w in source.witnesses{try require(lookup.updateValue(w,forKey:w.key)==nil,"duplicate source witness identity")}
        var matched=Set<Key>(),checkedWrongModel=false,checkedUnavailable=false
        func state(_ s:CityVehicleSession,_ w:SourceState,_ label:String)throws{
            let p=s.snapshot.pose.body
            try require(s.snapshot.ticks==w.ticks&&s.snapshot.pose.time==w.time&&s.snapshot.recoveryWarp==w.warp&&s.snapshot.trafficHistory?.destroyed==w.destroyed&&CityTileGrid.owner(p.x,p.z)==w.owner&&p.x==w.x&&p.z==w.z,label+" actual X27 source current state")
        }
        for trace in vis.traces{
            let s=try CityVehicleSession(archive:physical,start:trace.start,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,
                trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
            let lease=s.lease,cache=try CityTileCache(archive:visual,capacity:4),vl=cache.begin()
            _=try cache.admit(east,lease:vl)
            let authority=try CityTrafficVisualAuthority(session:s,registry:registry,visualCache:cache,visualLease:vl)
            var run=try authority.begin(),at=0,last:CityTrafficVisualFrame?,recovered=false
            func capture(_ f:Frame,_ index:Int)throws{
                try state(s,f.state,trace.name+"/\(index)");let frozen=s.snapshot
                for v in f.views{
                    let frame=try authority.capture(v.query,generation:run)
                    try require(current(authority,frame,run)&&frame.rows.map(\.id)==v.rows.map(\.id),"actual live X27 source stable rows")
                    for (row,w) in zip(frame.rows,v.rows){
                        let key=Key(trace:trace.name,frame:index,view:v.name,id:row.id),tag="\(trace.name)/\(index)/\(v.name)/id\(row.id)"
                        if let expected=lookup[key]{
                            guard case .pose(let p)=row.disposition,let wanted=w.words else{throw Fail(tag+" actual available X27 source transform")}
                            try require(p.words==wanted&&row.truck==w.truck&&expected.kind==(row.truck ? 1:0)&&matched.insert(key).inserted,tag+" exact actual current X27 native matrix/identity")
                            let kind:CityTrafficMeshKind=row.truck ? .truck:.sedan,digest=try archive.referenceDigests(for:row,asset:kind)
                            try require(digest.vertices==expected.vertices&&digest.wheelVertices==expected.wheelVertices,tag+" actual decoded asset/wheel vertex counts")
                            try require(digest.worldSHA==expected.worldSHA,tag+" actual source CPU world XYZ digest \(digest.worldSHA) != \(expected.worldSHA)")
                            try require(digest.shadeSHA==expected.shadeSHA,tag+" actual source vertex paint/lamp input digest \(digest.shadeSHA) != \(expected.shadeSHA)")
                            try require(digest.wheelSHA==expected.wheelSHA,tag+" actual source baked wheel transform digest \(digest.wheelSHA) != \(expected.wheelSHA)")
                            if !checkedWrongModel{checkedWrongModel=true;try reject("wrong source model for actual current row",CityTrafficMeshError.invalidInstance){_=try archive.referenceDigests(for:row,asset:kind == .sedan ? .truck:.sedan)}}
                            poses+=1;vertices+=digest.vertices;wheelVertices+=digest.wheelVertices
                        }else{
                            if case .pose=row.disposition{throw Fail(tag+" unexpected source transform outside actual witness set")}
                            if !checkedUnavailable{checkedUnavailable=true;try reject("actual unavailable source row cannot authorize mesh transform",CityTrafficMeshError.unavailablePose){_=try archive.referenceDigests(for:row,asset:row.truck ? .truck:.sedan)}}
                        }
                    }
                    try require(s.snapshot==frozen&&s.wheelHistory(lease:lease)==frozen.patch&&s.trafficHistory(lease:lease)==frozen.trafficHistory,"immutable asset/visual check changed live physical owner")
                    last=frame
                }
            }
            func samples(_ phase:String)throws{
                while at<trace.frames.count&&trace.frames[at].state.ticks==s.snapshot.ticks&&trace.frames[at].phase==phase{try capture(trace.frames[at],at);at+=1}
            }
            try state(s,trace.initial,trace.name+" initial");try samples("initial")
            for command in trace.commands{
                if let action=trace.recover,s.snapshot.ticks==action.tick && !recovered{
                    try samples("beforeRecover")
                    guard let prior=last,let receipt=try s.recoveryPoint(lease:lease)else{throw Fail("actual current source Recover")}
                    try require(receipt.selection.point.x==action.point.x&&receipt.selection.point.z==action.point.z&&receipt.selection.point.azimuth==action.point.azimuth&&receipt.selection.point.s==action.point.s,"actual source native Recover selected point")
                    _=try s.recover(receipt,lease:lease);recovered=true;warps+=1
                    try require(!current(authority,prior,run),"old source traffic mesh frame across same-clock Recover")
                    authority.invalidate();run=try authority.begin();try samples("afterRecover")
                }
                let x=s.snapshot.pose.body.x,ids=x < -105 ? west:x > -95 ? east:s.tileIDs
                if ids != s.tileIDs{_=try s.admit(ids,lease:lease)}
                _=try s.step(command.command,lease:lease);ticks+=1;try state(s,command.state,trace.name+"/raw")
                if let prior=last{try require(!current(authority,prior,run),"old source traffic mesh frame after actual tick")}
                try samples("tick")
            }
            try require(at==trace.frames.count&&recovered==(trace.recover != nil),"complete original source trace")
            _=try s.retire(lease:lease);authority.retire();_=cache.retire(vl)
        }
        try require(ticks==2315&&warps==3&&poses==281&&matched.count==source.witnesses.count&&matched.count==281&&vertices==118964&&wheelVertices==29088&&denied==7&&checkedWrongModel&&checkedUnavailable,"actual source mesh coverage \(ticks),\(warps),\(poses),\(vertices),\(wheelVertices),\(denied)")
        print("CITY_TRAFFIC_MESH_PASS \(staticVertices) source vertices/\(staticIndices) indices, \(staticBytes) exact typed decoded raw bytes; two immutable source assets, 10 actual baked wheel boxes; sealed pack \(pack.count) bytes")
        print("CITY_TRAFFIC_MESH_INSTANCE_PASS \(ticks) genuine native X27 raw ticks, \(warps) actual same-clock Recover; \(poses) actual native live transforms, \(vertices) CPU world XYZ and source vertex paint/lamp input vertices, \(wheelVertices) baked wheel vertices; all \(poses*3) source digests exact")
        print("CITY_TRAFFIC_MESH_AUTHORITY_PASS \(denied) exact typed negative cases including valid trim recolor, actual unavailable pose and wrong model; no renderer, fragment, GPU, iOS ARM64 runtime or app approval")
    }
}
