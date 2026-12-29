import Foundation

// Original menu data is a source inventory, not native simulation support.
struct NativeSoloMenuRow: Codable, Equatable { let id,title,subtitle:String }
struct NativeSoloWorldRow: Codable, Equatable { let id,name:String }
struct NativeSoloDirectionRow: Codable, Equatable { let code:Int; let title:String }
struct NativeSoloObjectiveRow: Codable, Equatable { let id,label,tip:String }
struct NativeSoloHangarRow: Codable, Equatable { let id:Int; let name,type,hint:String }
struct NativeSoloAcademyRow: Codable, Equatable { let id:Int; let title,goal,hint:String }
struct NativeSoloBranchRow: Codable, Equatable { let lane:Int; let color,name,points:String }
struct NativeSoloRouteRow: Codable, Equatable {
    let index:Int; let id,name:String; let pose,replay,layout:Int; let previousLayout:Int?
    let number:String; let shared:Bool; let dropMetres,lengthMetres:Int
    let subtitle:String; let family:String?; let line:String; let branches:[NativeSoloBranchRow]
}

enum NativeSoloLaunchFault: Error, Equatable {
    case unknownChoice, invalidRoute, invalidDriver, invalidSnapshot, staleOwner, inactive, alreadyRequested, busy, retired, unavailable
}

enum NativeSoloWorld: String, CaseIterable, Hashable, Sendable {
    case isles, neon, moon
    var title:String { NativeSoloLaunchSource.worlds.first(where: {$0.id==rawValue})!.name }
}
enum NativeSoloDirection: Int, CaseIterable, Hashable, Sendable {
    case downhill=1, uphill = -1
    var title:String { NativeSoloLaunchSource.directions.first(where: {$0.code==rawValue})!.title }
}
enum NativeSoloObjective: String, CaseIterable, Hashable, Sendable {
    case practice, attack, slide
    var source:NativeSoloObjectiveRow { NativeSoloLaunchSource.objectives.first(where: {$0.id==rawValue})! }
}
enum NativeSoloHangarRide: Int, CaseIterable, Hashable, Sendable {
    case bike=1, helicopter=2, plane=3
    var source:NativeSoloHangarRow { NativeSoloLaunchSource.rides.first(where: {$0.id==rawValue})! }
}
/// Keep original standalone index and the exact geometry-layout revision;
/// don't map an unknown index, old save, or reverse direction to Canyon.
struct NativeSoloPassChoice: Hashable, Sendable {
    let index, layout:Int
    let direction:NativeSoloDirection
    var row:NativeSoloRouteRow { NativeSoloLaunchSource.routes[index] }
    init(index:Int,layout:Int,direction:Int) throws {
        guard NativeSoloLaunchSource.routes.indices.contains(index),
              NativeSoloLaunchSource.routes[index].index==index,
              NativeSoloLaunchSource.routes[index].layout==layout,
              let dir=NativeSoloDirection(rawValue:direction) else { throw NativeSoloLaunchFault.invalidRoute }
        self.index=index;self.layout=layout;self.direction=dir
    }
}
/// Semantically exact original entry points. Quick mountain practice is
/// distinct from Mountain Trials' Free practice (and from timed/score modes).
enum NativeSoloChoice: Hashable, Sendable {
    case highway(NativeSoloWorld), city, downhill(NativeSoloPassChoice)
    case race(NativeSoloWorld), lastLight(bots:Bool), freeDrift(NativeSoloWorld)
    case mountainTrials(NativeSoloPassChoice, NativeSoloObjective)
    case hangar(NativeSoloHangarRide), academy(lesson:Int)
    var menuID:String {
        switch self {
        case .highway:return "arcade"
        case .city:return "city"
        case .downhill:return "downhill"
        case .race:return "start"
        case .lastLight:return "lightSolo"
        case .freeDrift:return "drift"
        case .mountainTrials:return "tougeEvents"
        case .hangar:return "testFleet"
        case .academy:return "explore"
        }
    }
    var menu:NativeSoloMenuRow { NativeSoloLaunchSource.menuRows.first(where: {$0.id==menuID})! }
    var stableID:String {
        switch self {
        case let .highway(w),let .race(w),let .freeDrift(w):return menuID+"/"+w.rawValue
        case .city:return menuID
        case let .downhill(p):return menuID+"/"+Self.passID(p)
        case let .mountainTrials(p,o):return menuID+"/"+Self.passID(p)+"/"+o.rawValue
        case let .lastLight(b):return menuID+(b ? "/bots" : "/noBots")
        case let .hangar(r):return menuID+"/\(r.rawValue)"
        case let .academy(i):return menuID+"/\(i)"
        }
    }
    private static func passID(_ p:NativeSoloPassChoice)->String { "\(p.index)/layout\(p.layout)/\(p.direction.rawValue)" }
    var valid:Bool { if case let .academy(i)=self { return NativeSoloLaunchSource.academy.indices.contains(i) };return true }
}

enum NativeSoloLaunchCatalog {
    static let recommendedVehicleID=31 // ZXC mobile, not an installed-car assertion.
    static let passes:[NativeSoloPassChoice] = NativeSoloLaunchSource.routes.flatMap { row in
        NativeSoloDirection.allCases.map { try! NativeSoloPassChoice(index:row.index,layout:row.layout,direction:$0.rawValue) }
    }
    static let choices:[NativeSoloChoice] = {
        var all = NativeSoloWorld.allCases.map(NativeSoloChoice.highway)
        all += [.city]
        all += passes.map(NativeSoloChoice.downhill)
        all += NativeSoloWorld.allCases.map(NativeSoloChoice.race)
        all += [.lastLight(bots:true),.lastLight(bots:false)]
        all += NativeSoloWorld.allCases.map(NativeSoloChoice.freeDrift)
        all += passes.flatMap { p in NativeSoloObjective.allCases.map { .mountainTrials(p,$0) } }
        all += NativeSoloHangarRide.allCases.map(NativeSoloChoice.hangar)
        all += NativeSoloLaunchSource.academy.map { .academy(lesson:$0.id) }
        return all
    }()
    static func lookup(stableID:String)throws->NativeSoloChoice {
        guard stableID.utf8.count<=80,let choice=choices.first(where:{$0.stableID==stableID}) else{throw NativeSoloLaunchFault.unknownChoice}
        return choice
    }
}
