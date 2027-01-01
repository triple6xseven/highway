import Foundation

/// Authenticated original grounded tower-face collision cohort. No
/// fabricated wall impulses, player commit, rounded edge lever, rail, body
/// tipping, multiple-wall sequence or other shape is activated here.
enum CityWallError:Error,Equatable {case unsupportedScope,unavailableOwner,invalidState,invalidTime,inconsistentGround,unsupportedCollider(Int),unsupportedRounded(Int),unsupportedMultiple(Int,Int),unsupportedTip(Int),unsupportedProjection,inconsistentGeometry(Int)}
struct CityWallBody:Codable,Equatable {
    var x,z,altitude,mx,mz,azimuth,s,yawRate,rollRate,pitchRate,airV:Double
    var airborne,reverse:Bool
    var tumbleRoll,tumblePitch,bankRate,endRate:Double
}
struct CityWallHistory:Codable,Equatable {
    var hits,gameHits:Int
    var invulnerable,impact,impactSpeed,scrape,bump:Double
    var hitArm,hitSide:Double?
    static let fresh=Self(hits:0,gameHits:0,invulnerable:0,impact:0,impactSpeed:0,scrape:0,bump:-1,hitArm:nil,hitSide:nil)
}
struct CityWallState:Codable,Equatable {
    var body:CityWallBody
    var history:CityWallHistory
}
struct CityWallReadout:Equatable {
    let v,vx,heading,yaw,slip:Double
}
struct CityWallStrike:Equatable {
    let serial:Int
    let nx,nz,depth,arm,pressureLow,pressureHigh,speed,heightArm,rotMass,push,glide,drag:Double
    let countedHit,scraped,projectionOnly:Bool
}
struct CityWallReceipt:Equatable {
    let state:CityWallState
    let readout:CityWallReadout
    let strike:CityWallStrike?
    let originalCandidates:Int
    var shelters=CityShelterLedger()
    var shelterEvent:CityShelterLedger.Event?=nil
}

