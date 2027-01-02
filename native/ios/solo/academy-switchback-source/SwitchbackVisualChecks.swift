import Foundation
private struct RoadDoc:Decodable{
    struct Case:Decodable{
        struct Sample:Decodable {let d,x:Double;let point:[Double];let yaw:Double}
        let station:Double;let rear:Bool;let heading,curvature:Double;let samples:[Sample]
    }
    let rows,columns:Int;let routeLength:Double;let roadCases:[Case]
}
private struct Scene:Decodable {
    struct Frame:Decodable {let station:Double;let seed:UInt32;let reverse,eco,reduced:Bool;let clock,flow,detail,factor:Double;let start:Int}
    struct Batch:Decodable {struct Instance:Decodable {let matrix:[Float],opacity:Float,board:[Float]};let id:String;let rows:[Instance]}
    struct Point:Decodable {let id:String;let visible:Bool;let count:Int}
    let frame:Frame;let batches:[Batch];let points:[Point]
}
@main struct SwitchbackVisualChecks {
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        func data(_ name:String)throws->Data{try Data(contentsOf:root.appendingPathComponent(name))}
        let oracle=try JSONDecoder().decode(RoadDoc.self,from:data("road-fixtures.json")),sourceRibbons=try data("road-ribbons.bin"),sourceIndices=try data("road-indices.bin"),sourceStations=try data("road-stations.bin")
        let ribbon=SoloHighwayRibbon();var bits=0,mismatches=0,probes=0,maxRoad=0.0,maxSample=0.0,maxYaw=0.0
        precondition(oracle.rows==241&&oracle.columns==14&&oracle.routeLength==SoloAcademy.courseLength)
        assert(sourceIndices.count==SoloHighwayRibbon.indices.count*2);assert(sourceStations.count==SoloHighwayRibbon.stations.count*4)
        for (i,v) in SoloHighwayRibbon.indices.enumerated(){assert(v==sourceIndices.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:i*2,as:UInt16.self)})}
        for (i,v) in SoloHighwayRibbon.stations.enumerated(){assert(v.bitPattern==sourceStations.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:i*4,as:UInt32.self)})}
        for (i,f) in oracle.roadCases.enumerated(){
            let pose=SoloHighwayRibbon.Frame(station:f.station,seed:54,width:.switchback,reverse:f.rear)
            precondition(try! ribbon.update(pose));precondition(!(try! ribbon.update(pose)))
            ribbon.withVertices{p in for (k,v) in p.enumerated(){let b:UInt32=sourceRibbons.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:(i*16870+k)*4,as:UInt32.self)};let e=abs(Double(v)-Double(Float(bitPattern:b)));maxRoad=max(maxRoad,e);if b != v.bitPattern {mismatches+=1};bits+=1}}
            precondition(abs(SoloAcademy.heading(f.station)-f.heading)<1e-14 && abs(SoloAcademy.curvature(f.station)-f.curvature)<1e-14)
            for x in f.samples {let p=try ribbon.sample(distance:x.d,lateral:x.x,roadside:true),yaw=try ribbon.yaw(distance:x.d);for k in 0..<3 {maxSample=max(maxSample,abs(p[k]-x.point[k]));precondition(abs(p[k]-x.point[k])<1e-7)};maxYaw=max(maxYaw,abs(yaw-x.yaw));precondition(abs(yaw-x.yaw)<1e-14);probes+=1}
        }
        precondition(maxRoad<1e-9)
        print("SWITCHBACK_ROAD_SOURCE_PASS frames=\(oracle.roadCases.count) comps=\(bits) differingBits=\(mismatches) delta=\(maxRoad) probes=\(probes) sampleMax=\(maxSample) yawMax=\(maxYaw)")
        let frames=try JSONDecoder().decode([Scene].self,from:data("scene-fixtures.json")),life=SoloHighwayLifePlanner()
        var instances=0,coords=0,maxMatrix=0.0,maxOpacity=0.0,active=Set<String>()
        for f in frames {
            let a=f.frame,fr=SoloHighwaySceneryFrame(station:a.station,seed:a.seed,wide:false,reverse:a.reverse,menu:false,eco:a.eco,reduced:a.reduced,clock:a.clock,flow:a.flow,detail:a.detail,factor:a.factor,start:a.start)
            _=try ribbon.update(.init(station:a.station,seed:a.seed,width:.switchback,reverse:a.reverse))
            let plan=try SoloHighwaySceneryPlanner.plan(fr,ribbon:ribbon,circuit:true)
            let lp=try life.update(fr,ribbon:ribbon,ramps:[],airY:0,nitro:0,aspect:2,circuit:true)
            let expected=Dictionary(uniqueKeysWithValues:f.batches.map{($0.id,$0.rows)})
            let actual=plan.batches.merging(lp.batches){_,_ in fatalError("overlap")}
            precondition(Set(expected.keys)==Set(actual.keys))
            precondition(lp.motesPointCount==f.points.first{$0.id=="coast.motes"}!.count&&lp.wraithDustPointCount==f.points.first{$0.id=="wraith.dust"}!.count)
            for (id,want) in expected {
                let rows=actual[id]!
                precondition(rows.count==want.count,"instance count \(id) at \(a) \(rows.count) != \(want.count)")
                if !rows.isEmpty{active.insert(id)}
                for (idx,pair) in zip(rows,want).enumerated(){
                    let (native,source)=pair
                    for k in 0..<16{let e=abs(Double(native.matrix[k])-Double(source.matrix[k]));maxMatrix=max(maxMatrix,e);precondition(e<=0.00015,"matrix \(id) \(idx) field \(k) error \(e) at \(a)");coords+=1}
                    let e=abs(Double(native.opacity)-Double(source.opacity));maxOpacity=max(maxOpacity,e);precondition(e<=0.00001,"opacity \(id)");for k in 0..<4{precondition(native.board[k]==source.board[k])};instances+=1
                }
            }
        }
        var refusals=0
        func reject(_ action:()throws->Void){do{try action();fatalError("invalid request accepted")}catch{refusals+=1}}
        let empty=SoloHighwayRibbon()
        reject{_=try empty.yaw(distance:0)}
        reject{_=try empty.sample(distance:0,lateral:0)}
        reject{_=try SoloHighwayRibbon.checkedWidth(wide:true,circuit:true)}
        reject{_=try ribbon.update(.init(station:.nan,seed:0,width:.switchback,reverse:false))}
        reject{_=try ribbon.yaw(distance:.infinity)}
        reject{_=try ribbon.sample(distance:0,lateral:.nan)}
        let a=frames[0].frame,fr=SoloHighwaySceneryFrame(station:a.station,seed:a.seed,wide:false,reverse:a.reverse,menu:false,eco:a.eco,reduced:a.reduced,clock:a.clock,flow:a.flow,detail:a.detail,factor:a.factor,start:a.start)
        reject{_=try SoloHighwaySceneryPlanner.plan(fr,ribbon:ribbon,circuit:true)}
        _=try ribbon.update(.init(station:a.station,seed:a.seed,width:.causeway4,reverse:a.reverse))
        reject{_=try SoloHighwaySceneryPlanner.plan(fr,ribbon:ribbon,circuit:true)}
        _=try ribbon.update(.init(station:a.station,seed:a.seed,width:.switchback,reverse:a.reverse))
        reject{_=try SoloHighwaySceneryPlanner.plan(fr,ribbon:ribbon,circuit:false)}
        reject{_=try life.update(fr,ribbon:ribbon,ramps:[.init(id:1,s:10,x:0,v:0,truck:false,height:1,length:5)],airY:0,nitro:0,aspect:2,circuit:true)}
        print("SWITCHBACK_VISUAL_REFUSALS_PASS count=\(refusals)")
        print("SWITCHBACK_SCENE_SOURCE_PASS frames=\(frames.count) instances=\(instances) matrixFields=\(coords) maxMatrixErr=\(maxMatrix) maxOpacityErr=\(maxOpacity) activePools=\(active.count) actualIntegratedRenderer=false")
    }
}
