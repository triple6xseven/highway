import Foundation
private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func check(_ actual:Bool,_ what:String)throws {if !actual{throw Fail(what)}}
private struct Witness:Decodable {
    struct Row:Decodable {let tag:String;let eye:[Double],planes:[[Double]],glClip:[Double],rows:[[UInt32]]}
    let pin,tree:String,rows:[Row]
}
private struct Advanced:Decodable {
    struct Camera:Decodable {let eye,view,glProjection,glClip:[Double],planes:[[Double]]}
    struct Row:Decodable {let tick,warp:Int;let width,height:Int?;let phase:String,actionIndex:Int?,supported:Bool,camera:Camera?}
    struct Trace:Decodable {let name:String,rows:[Row]}
    let pin,tree:String,traces:[Trace]
}
private struct Material:Decodable {
    struct Row:Decodable {let index:Int,blocked:Bool,raw:[[Float]]?}
    struct Trace:Decodable {let name:String,rows:[Row]}
    let pin,tree:String,traces:[Trace]
}
@main @MainActor private enum SkylineHostChecks {
    static func main(){do{try run()}catch{print("X34_SKYLINE_HOST_FAIL \(error)");exit(1)}}
    static func run()throws {
        let a=CommandLine.arguments
        try check(a.count==5,"resource root source table original source original material")
        let root=URL(fileURLWithPath:a[1]),resource=try CitySkylineVisualResources.load(root:root)
        let source=try JSONDecoder().decode(Witness.self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
        let advanced=try JSONDecoder().decode(Advanced.self,from:Data(contentsOf:URL(fileURLWithPath:a[3])))
        let materials=try JSONDecoder().decode(Material.self,from:Data(contentsOf:URL(fileURLWithPath:a[4])))
        try check(source.pin==CitySkylineVisualResources.sourceRevision && source.tree==CitySkylineVisualResources.sourceTree && advanced.pin==source.pin&&materials.pin==source.pin,"exact original source identity")
        try check(resource.sources.count==713&&MemoryLayout<SIMD4<Float>>.stride==16,"source catalogue count and packed GPU words")
        let selector=CitySkylineSelector(resource:resource)
        func query(_ row:Witness.Row)throws->CitySkylineQuery {
            try check(row.eye.count==3,"source eye length")
            return .init(eye:.init(row.eye[0],row.eye[1],row.eye[2]),planes:row.planes,reach:CitySkylineQuery.sourceReach,horizon:CitySkylineQuery.sourceHorizon)
        }
        func columns(_ x:[Double])throws->[SIMD4<Double>] {
            try check(x.count==16,"source clip words")
            return stride(from:0,to:16,by:4).map{.init(x[$0],x[$0+1],x[$0+2],x[$0+3])}
        }
        func words(_ x:[[Float]])throws->[SIMD4<Float>] {
            try check(x.count==16&&x.allSatisfy{$0.count==4},"original material uniform shape")
            return x.map{.init($0[0],$0[1],$0[2],$0[3])}
        }
        var cursor=0,total=0,nonempty=0,maxRows=0,ids=Set<Int>(),packetCount=0
        let start=ContinuousClock.now
        func selected(_ row:Witness.Row)throws->[CitySkylineInstance] {
            let records=try selector.select(query(row))
            let actual=records.map{[UInt32($0.serial)]+$0.sourceWords}
            try check(actual==row.rows,"exact original ordered skyline rows and matrix words differ: \(row.tag)")
            return records
        }
        for (i,t) in advanced.traces.enumerated() {
            let mt=materials.traces[i];try check(mt.name==t.name&&mt.rows.count==t.rows.count,"source material trace association")
            for (j,f) in t.rows.enumerated() {
                let m=mt.rows[j];try check(m.index==j,"source material row identity")
                if !f.supported{try check(m.blocked,"unsupported original row");continue}
                guard let cam=f.camera,let raw=m.raw,let width=f.width,let height=f.height else{throw Fail("actual source camera/material missing")}
                let row=source.rows[cursor];cursor+=1
                let tag="\(t.name):\(f.tick):\(f.phase):\(f.actionIndex.map(String.init) ?? "null")"
                try check(row.tag==tag&&row.eye==cam.eye&&row.planes==cam.planes&&row.glClip==cam.glClip,"actual original source camera row association")
                let records=try selected(row);total+=records.count;if !records.isEmpty{nonempty+=1};maxRows=max(maxRows,records.count);records.forEach{ids.insert($0.serial)}
                let q=try query(row),v=try columns(cam.view),p=try columns(cam.glProjection),c=try columns(cam.glClip),uniform=try words(raw)
                let packet=try CitySkylineDrawPacket.prepare(query:q,view:v,projection:p,clip:c,material:uniform,width:width,height:height)
                let expected=(p+v).map{SIMD4(Float($0.x),Float($0.y),Float($0.z),Float($0.w))}+[uniform[0],uniform[1],uniform[2],uniform[3],SIMD4(uniform[13].x,uniform[13].y,uniform[10].z,Float(height))]
                try check(packet.uniforms==expected&&packet.uniforms.count==13&&packet.width==width&&packet.height==height,"exact actual source view/material Float32 packet")
                packetCount+=1
            }
        }
        try check(cursor==3080&&nonempty==3078&&total==148903&&ids.count==239&&maxRows==75&&source.rows[0].rows.count==65&&packetCount==3080,"source corpus complete")
        let rebuilds=selector.queueRebuilds
        for row in source.rows.dropFirst(cursor){_=try selected(row)}
        try check(source.rows.count==cursor+6,"six separately labelled original-function periodic and cell controls")
        // Source torus controls are actual original function outputs. First
        // three translated image controls must preserve source canonical words.
        try check(source.rows.dropFirst(cursor).prefix(3).allSatisfy{$0.rows==source.rows[0].rows},"periodic same geometry original controls")
        func reject(_ reason:CitySkylineError,_ label:String,_ body:()throws->Void)throws {
            do{try body();throw Fail("negative accepted \(label)")}catch let e as CitySkylineError{try check(e==reason,"wrong refusal \(label): \(e)")}
        }
        let first=source.rows[0],q=try query(first),f=advanced.traces[0].rows[0],cam=f.camera!,raw=materials.traces[0].rows[0].raw!,m=try words(raw)
        let v=try columns(cam.view),p=try columns(cam.glProjection),c=try columns(cam.glClip)
        let width=f.width!,height=f.height!
        func packet(_ query:CitySkylineQuery,_ view:[SIMD4<Double>],_ projection:[SIMD4<Double>],_ clip:[SIMD4<Double>],_ material:[SIMD4<Float>])throws {
            _=try CitySkylineDrawPacket.prepare(query:query,view:view,projection:projection,clip:clip,material:material,width:width,height:height)
        }
        try reject(.invalidQuery,"rounded Float32 CPU horizon"){_=try selector.select(.init(eye:q.eye,planes:q.planes,reach:q.reach,horizon:Double(Float(q.horizon))))}
        try reject(.invalidQuery,"rounded Float32 CPU reach"){_=try selector.select(.init(eye:q.eye,planes:q.planes,reach:Double(Float(q.reach)),horizon:q.horizon))}
        try reject(.invalidQuery,"unbounded camera"){_=try selector.select(.init(eye:.init(.infinity,0,0),planes:q.planes,reach:q.reach,horizon:q.horizon))}
        var planes=q.planes;planes[0][3]+=1
        try reject(.invalidQuery,"stale planes with same camera material"){try packet(.init(eye:q.eye,planes:planes,reach:q.reach,horizon:q.horizon),v,p,c,m)}
        var stale=c;stale[3].x+=0.1
        try reject(.invalidQuery,"foreign clip"){try packet(q,v,p,stale,m)}
        var weather=m;weather[10].z=0.2
        try reject(.invalidMaterial,"foreign weather"){try packet(q,v,p,c,weather)}
        var wrongEye=m;wrongEye[0].x+=1
        try reject(.invalidMaterial,"foreign camera eye"){try packet(q,v,p,c,wrongEye)}
        var wrongHorizon=m;wrongHorizon[13].y=680
        try reject(.invalidMaterial,"foreign horizon uniform"){try packet(q,v,p,c,wrongHorizon)}
        var corrupt=try Data(contentsOf:root.appendingPathComponent("SkylinePlacements.bin"));corrupt[16]^=1
        try reject(.invalidResource,"same-length corrupted placement"){_=try CitySkylineVisualResources.load(placements:corrupt,positions:resource.positions,normals:resource.normals,indices:resource.indices)}
        corrupt=resource.indices;corrupt[0]^=1
        let placements=try Data(contentsOf:root.appendingPathComponent("SkylinePlacements.bin"))
        try reject(.invalidResource,"same-length corrupted geometry"){_=try CitySkylineVisualResources.load(placements:placements,positions:resource.positions,normals:resource.normals,indices:corrupt)}
        print("X34_SKYLINE_NATIVE_CPU_PASS frames=\(cursor) nonempty=\(nonempty) rows=\(total) unique=\(ids.count) max=\(maxRows) first=65 sourcePackets=\(packetCount) sourceControls=6 queueRebuilds=\(rebuilds) negatives=10 actualGPU=false elapsedHost=\(start.duration(to:.now))")
    }
}
