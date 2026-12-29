import Foundation
struct X42LandmarkWitness:Decodable {
    static let sourceSHA="403b4ca1dd58f8cfd98d7737e473201c95d5abbadf9962380169e87722109e45"
    static let byteCount=1414128
    struct Rail:Decodable {let count:Int;let matrixSHA256,matrix,color:String}
    struct Relic:Decodable {let count,left:Int;let ids,found:[Int];let matrix,matrixSHA256:String}
    struct Row:Decodable {
        let trace:String,tick,warp:Int
        let time,trafficClock,x,z,reach:Double
        let planes:[[Double]],rail:Rail,relic:Relic
    }
    let schema:Int,pin,tree,tapeSHA,dynamicSHA:String,rows:[Row]
    static func load(_ raw:Data)throws->Self {
        guard raw.count==byteCount,CityArchiveDigest.hex(raw)==sourceSHA else{throw CityHeliosLandmarkError.source}
        let w=try JSONDecoder().decode(Self.self,from:raw)
        guard w.schema==1,w.pin==CityTileGrid.sourceRevision,w.tree==CityTileGrid.sourceTree,w.rows.count==1202,
              w.tapeSHA=="3a53dcd1daf1d713534bc53e7b0eb28459bb7ae9b89bb97093480ec74fbae957",
              w.dynamicSHA=="9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7" else{throw CityHeliosLandmarkError.layout}
        for trace in ["helios134","helios135"] {
            guard w.rows.filter({$0.trace==trace}).map(\.tick)==Array(0...600) else{throw CityHeliosLandmarkError.layout}
        }
        return w
    }
    static func compare(_ got:[CityHeliosRailInstance],_ row:Row)throws {
        guard let matrix=Data(base64Encoded:row.rail.matrix),let color=Data(base64Encoded:row.rail.color),
              row.rail.count==got.count,matrix.count==got.count*64,color.count==got.count*12,
              CityArchiveDigest.hex(matrix)==row.rail.matrixSHA256,
              matrix==CityHeliosSkyRailSelection.matrixBytes(got),
              color==CityHeliosSkyRailSelection.colorBytes(got)
        else {
            // Precise diagnosis for reference drift, not relaxed tolerances.
            let expected=Data(base64Encoded:row.rail.matrix) ?? Data(),actual=CityHeliosSkyRailSelection.matrixBytes(got)
            let first=zip(expected,actual).enumerated().first(where:{$0.element.0 != $0.element.1})?.offset
            print("X42_MATRIX_MISMATCH \(row.trace)/\(row.tick) expected=\(row.rail.count) got=\(got.count) byte=\(String(describing:first))")
            throw CityHeliosLandmarkError.invalidView
        }
    }
}
#if X42_SKYRAIL_STANDALONE_TEST
private struct X42ControlWitness:Decodable {
    let schema:Int,pin,tree:String,synthetic:Bool,controls:[Row]
    struct Row:Decodable {
        let x,z,trafficClock,reach:Double;let planes:[[Double]],rail:X42LandmarkWitness.Rail
    }
}
@main struct SkyRailSourceChecks {
    static func main()throws {
        let a=CommandLine.arguments,assets=try CityHeliosRailRelicAssets.load(from:URL(fileURLWithPath:a[1]))
        let witness=try X42LandmarkWitness.load(Data(contentsOf:URL(fileURLWithPath:a[2])))
        var frames=0,instances=0,empty=0,relicFrames=0,relicCount=0,relicIDs=Set<Int>(),huntStates=Set<[Int]>()
        for row in witness.rows{
            let got=try CityHeliosSkyRailSelection.sourceRows(assets:assets,x:row.x,z:row.z,trafficClock:row.trafficClock,reach:row.reach,planes:row.planes)
            try X42LandmarkWitness.compare(got,row)
            if got.isEmpty{empty+=1}else{frames+=1;instances+=got.count}
            if row.relic.count>0{relicFrames+=1;relicCount+=row.relic.count;relicIDs.formUnion(row.relic.ids)}
            huntStates.insert(row.relic.found)
            guard let m=Data(base64Encoded:row.relic.matrix),m.count==row.relic.count*64,CityArchiveDigest.hex(m)==row.relic.matrixSHA256,
                  row.relic.ids.allSatisfy({assets.relics.indices.contains($0)}),row.relic.left+row.relic.found.count==70 else{throw CityHeliosLandmarkError.layout}
        }
        guard frames==727,instances==2360,empty==475,relicFrames==687,relicCount==687,relicIDs==Set([23,60]) else{throw CityHeliosLandmarkError.layout}
        let first=witness.rows.first{$0.rail.count>0}!
        let original=try CityHeliosSkyRailSelection.sourceRows(assets:assets,x:first.x,z:first.z,trafficClock:first.trafficClock,reach:first.reach,planes:first.planes)
        let shifted=try CityHeliosSkyRailSelection.sourceRows(assets:assets,x:first.x,z:first.z,trafficClock:first.trafficClock+1,reach:first.reach,planes:first.planes)
        guard CityHeliosSkyRailSelection.matrixBytes(original) != CityHeliosSkyRailSelection.matrixBytes(shifted) else{throw CityHeliosLandmarkError.invalidView}
        for bad in [Double.nan,Double.infinity,-1,3600]{
            do{_=try CityHeliosSkyRailSelection.sourceRows(assets:assets,x:first.x,z:first.z,trafficClock:bad,reach:first.reach,planes:first.planes);throw CityHeliosLandmarkError.layout}catch CityHeliosLandmarkError.invalidView{}
        }
        do{_=try CityHeliosSkyRailSelection.sourceRows(assets:assets,x:first.x,z:first.z,trafficClock:first.trafficClock,reach:0,planes:first.planes);throw CityHeliosLandmarkError.layout}catch CityHeliosLandmarkError.invalidView{}
        var bytes=try Data(contentsOf:URL(fileURLWithPath:a[1]));bytes[bytes.count-2]^=1
        do{_=try CityHeliosRailRelicAssets(data:bytes);throw CityHeliosLandmarkError.layout}catch CityHeliosLandmarkError.source{}
        let controlBytes=try Data(contentsOf:URL(fileURLWithPath:a[3]))
        guard CityArchiveDigest.hex(controlBytes)=="86c97c7e9f0adf9eaf06de2bb3bdac55228d2b773797a6008797ee4e47ef9451" else{throw CityHeliosLandmarkError.source}
        let control=try JSONDecoder().decode(X42ControlWitness.self,from:controlBytes)
        guard control.schema==1,control.synthetic,control.pin==CityTileGrid.sourceRevision,control.tree==CityTileGrid.sourceTree,control.controls.count==256 else{throw CityHeliosLandmarkError.layout}
        var lines=Set<Int>(),controlRows=0,controlEmpty=0
        for c in control.controls{
            let got=try CityHeliosSkyRailSelection.sourceRows(assets:assets,x:c.x,z:c.z,trafficClock:c.trafficClock,reach:c.reach,planes:c.planes)
            guard got.count==c.rail.count,CityHeliosSkyRailSelection.matrixBytes(got)==Data(base64Encoded:c.rail.matrix),
                  CityHeliosSkyRailSelection.colorBytes(got)==Data(base64Encoded:c.rail.color) else{throw CityHeliosLandmarkError.invalidView}
            lines.formUnion(got.map(\.line));controlRows+=got.count;if got.isEmpty{controlEmpty+=1}
        }
        guard lines==Set(0..<4),controlEmpty>0 else{throw CityHeliosLandmarkError.layout}
        print("X42_SYNTHETIC_SOURCE_VIEW_CONTROLS_PASS cases=256 lines=4 rows=\(controlRows) empty=\(controlEmpty) exact matrix+color; no gameplay authority")
        print("X42_SOURCE_CAMERA_SKYRAIL_PASS views=1202 frames=727 instances=2360 empty=475 matrix+color bytes exact; relic source-only capture frames=687 instances=687 IDs=\(relicIDs.sorted()) distinct hunt sets=\(huntStates.count)")
    }
}
#endif
