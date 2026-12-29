import Foundation

/// Hook only inside the separately authenticated X41 current-camera
/// acceptance closure. Does not expose a frame owner or enable drawing.
@MainActor final class X42ActualSkyRailAudit {
    private static var audit:X42ActualSkyRailAudit?
    private let assets:CityHeliosRailRelicAssets,witness:X42LandmarkWitness
    private var next=0,frames=0,count=0,empty=0
    private init()throws {
        let env=ProcessInfo.processInfo.environment
        guard let a=env["X42_RAIL_ASSET"],let w=env["X42_RAIL_WITNESS"] else{throw CityHeliosLandmarkError.source}
        assets=try CityHeliosRailRelicAssets.load(from:URL(fileURLWithPath:a))
        witness=try X42LandmarkWitness.load(Data(contentsOf:URL(fileURLWithPath:w)))
    }
    static func observe(_ frame:CityAdvancedChaseFrame,snapshot:CitySessionSnapshot,trace:String,tick:Int)throws {
        if audit==nil{audit=try .init()}
        guard let a=audit,a.witness.rows.indices.contains(a.next) else{throw CityHeliosLandmarkError.invalidView}
        let row=a.witness.rows[a.next],body=snapshot.pose.body
        guard row.trace==trace,row.tick==tick,frame.pose.pose.snapshot==snapshot,snapshot.ticks==tick,
              snapshot.recoveryWarp==row.warp,snapshot.pose.time==row.time,
              let traffic=snapshot.trafficHistory,traffic.clock==row.trafficClock,
              frame.terrainInput.x==body.x,frame.terrainInput.z==body.z,
              frame.terrainInput.planes==frame.view.planes,frame.terrainInput.reach==row.reach
        else{throw CityHeliosLandmarkError.invalidView}
        // No expected x/z, clock or camera values enter the selector.
        let rows=try CityHeliosSkyRailSelection.sourceRows(assets:a.assets,x:body.x,z:body.z,
            trafficClock:traffic.clock,reach:frame.terrainInput.reach,planes:frame.view.planes)
        try X42LandmarkWitness.compare(rows,row)
        if rows.isEmpty{a.empty+=1}else{a.frames+=1;a.count+=rows.count}
        a.next+=1
    }
    static func finish()throws{
        guard let a=audit,a.next==1202,a.frames==727,a.count==2360,a.empty==475 else{throw CityHeliosLandmarkError.invalidView}
        print("X42_ACTUAL_STAGE_SKYRAIL_PASS views=1202 active=727 empty=475 carriageRows=2360 all=matrix+color-bytes-exact; no live renderer")
    }
}
