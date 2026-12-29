import Foundation

private enum Fail:Error,CustomStringConvertible {case reason(String);var description:String{switch self{case let .reason(s):return s}}}
private func require(_ yes:Bool,_ what:String)throws {if !yes{throw Fail.reason(what)}}
private struct Fixture:Decodable {
    let schema:Int,sourceRevision,sourceTree,packSHA256:String
    let rays:[Ray],heights:[Height],frames:[Frame]
    struct Ray:Decodable {
        struct Input:Decodable {
            let x,z,sn,cs,y,rise,length:Double
            var ray:CityChaseRay {.init(x:x,z:z,sn:sn,cs:cs,y:y,rise:rise,length:length)}
        }
        let ray:Input,midpointTile:Int,nearby,limits:[Int],allowed:Double,dynamic:Bool
    }
    struct Height:Decodable {let x,z,value:Double}
    struct Frame:Decodable {
        let x,z,grade,bearing,base,dt,prior,reach,boom,squeezed,terrainHeight,fov:Double
        let w,h:Int,reset,permitted,clamped:Bool
        let eye,target,glClip,metalClip:[Double]
        let calls:[Ray],bins:[[[UInt32]]]
    }
}
enum WorldChecks {
    private struct Stats {
        var rays=0,dynamic=0,heights=0,frames=0,clamp=0,rows=0,maxRay=0.0,maxCamera=0.0
        mutating func numbers(_ actual:[Double],_ expected:[Double],_ label:String)throws{
            try require(actual.count==expected.count,label+" count")
            for (a,b) in zip(actual,expected){let err=abs(a-b);maxCamera=max(maxCamera,err);try require(a.isFinite&&err<1e-8,label+" source camera \(a) != \(b) error \(err)")}
        }
        mutating func ray(_ a:CityChaseRayReceipt,_ w:Fixture.Ray)throws{
            let error=abs(a.allowed-w.allowed);maxRay=max(maxRay,error)
            try require(error<2e-8&&a.midpointTile==w.midpointTile&&a.nearby==w.nearby&&a.limits==w.limits,
               "actual original boom mismatch \(w.midpointTile) got \(a.allowed) \(a.limits) want \(w.allowed) \(w.limits)")
        }
    }
    static func run(world:CityAdvancedChaseWorld,terrain:CityTerrainVisualResource,pack:Data,oracle:Data)throws{
        try require(CityArchiveDigest.hex(oracle)=="477f8b6889628b39d3176d94a104cf27c5af90dc2d5765a60207b95961bcfa96","sealed original full-world source oracle")
        let fixture=try JSONDecoder().decode(Fixture.self,from:oracle)
        try require(fixture.packSHA256==CityAdvancedChaseWorld.sourceSHA256&&fixture.schema==1&&fixture.sourceRevision==CityTileGrid.sourceRevision&&fixture.sourceTree==CityTileGrid.sourceTree,"sealed world witness")
        var stats=Stats()
        for q in fixture.rays{
            if q.dynamic {
                do{_=try world.boom(q.ray.ray);throw Fail.reason("dynamic shelter state guessed")}
                catch CityAdvancedChaseWorldError.unavailableShelterState{stats.dynamic+=1}
            }else{
                let got=try world.boom(q.ray.ray);try stats.ray(got,q);stats.rays+=1
            }
        }
        for h in fixture.heights {
            let got=try world.baseHeight(x:h.x,z:h.z)
            try require(got==h.value,"exact original terrain height \(h.x),\(h.z): \(got) != \(h.value)")
            stats.heights+=1
        }
        for f in fixture.frames{
            if !f.permitted{continue}
            let a=try CityAdvancedChaseMath.project(world:world,x:f.x,z:f.z,bearing:f.bearing,base:f.base,grade:f.grade,dt:f.dt,reset:f.reset,priorBoom:f.reset ? nil:f.prior,width:f.w,height:f.h,reach:f.reach,tick:0)
            try stats.ray(a.first,f.calls[0]);try require((a.second==nil)==(f.calls.count==1),"original second squeeze query")
            if let second=a.second{try stats.ray(second,f.calls[1])}
            let eye=a.view.eye,target=a.view.target
            try stats.numbers([eye.x,eye.y,eye.z,target.x,target.y,target.z,a.boom,a.squeezed,a.terrainHeight,a.view.fov],f.eye+f.target+[f.boom,f.squeezed,f.terrainHeight,f.fov],"original full terrain camera")
            try stats.numbers(a.view.clip.flatMap{[$0.x,$0.y,$0.z,$0.w]},f.glClip,"GL clip")
            // Metal conversion to Float32 node/Swift quotient may differ
            // by tiny last-bit near zero; verify Double conversion and
            // actual final Float32 values independently.
            try stats.numbers(a.view.clip.flatMap{[$0.x,$0.y,($0.z+$0.w)*0.5,$0.w]},f.metalClip,"Metal depth conversion")
            let bins=try terrain.selection.select(a.terrainInput)
            try require(bins.count==8&&f.bins.count==8,"eight original terrain bins")
            for (b,w) in zip(bins,f.bins){
                try require(b.rows.map{[UInt32($0.patch),$0.worldXWord,$0.worldZWord]}==w,"original selected terrain bins")
                stats.rows+=w.count
            }
            if f.clamped{try require(abs(eye.y-(a.terrainHeight+0.71))<1e-10,"actual source terrain floor clamp");stats.clamp+=1}
            stats.frames+=1
        }
        try require(stats.rays==19590&&stats.dynamic==945&&stats.heights==1641&&stats.frames==662&&stats.clamp==6,"full original source coverage")
        func reject(_ reason:CityAdvancedChaseWorldError,_ body:()throws->Void)throws {
            do{try body();throw Fail.reason("invalid source argument admitted")}catch let got as CityAdvancedChaseWorldError{try require(got==reason,"wrong refusal")}
        }
        var corrupt=pack;corrupt[pack.count/2]^=1
        try reject(.invalidSeal){_=try CityAdvancedChaseWorld.load(terrain:terrain,obstacleBytes:corrupt)}
        try reject(.invalidSeal){_=try CityAdvancedChaseWorld.load(terrain:terrain,obstacleBytes:pack.dropLast())}
        try reject(.invalidSeal){_=try CityAdvancedChaseWorld.load(terrain:terrain,obstacleBytes:Data())}
        try reject(.invalidCoordinate){_=try world.baseHeight(x:1e7+1,z:0)}
        try reject(.invalidCoordinate){_=try world.baseHeight(x:0,z:.nan)}
        try reject(.invalidCoordinate){_=try world.boom(.init(x:1e7,z:0,sn:-1,cs:0,y:0,rise:0,length:6))}
        try reject(.invalidRay){_=try world.boom(.init(x:0,z:0,sn:0,cs:0,y:0,rise:0,length:6))}
        try reject(.invalidRay){_=try world.boom(.init(x:0,z:0,sn:0,cs:1,y:0,rise:0,length:7.54))}
        do{try CityAdvancedChaseMath.validate(dt:0,width:896,height:414,reach:305.76,mode:.normalMotion);throw Fail.reason("normal motion accepted")}
        catch CityChaseError.unsupportedMode{}
        do{try CityAdvancedChaseMath.validate(dt:0,width:896,height:414,reach:464.1,mode:.stockReducedNoOptics);throw Fail.reason("unsupported reach accepted")}
        catch CityChaseError.invalidView{}
        print("X32_ADVANCED_WORLD_PASS rays=\(stats.rays) refusedShelter=\(stats.dynamic) exactTerrainHeights=\(stats.heights) controlledSourceCameras=\(stats.frames) actualFloorClamps=\(stats.clamp) terrainRows=\(stats.rows) maximumRayAbs=\(stats.maxRay) maximumCameraAbs=\(stats.maxCamera)")
    }
}
