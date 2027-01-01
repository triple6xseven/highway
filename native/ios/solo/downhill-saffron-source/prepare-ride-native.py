"""Private actual native mechanical ride over Saffron; no product Stage, asset or Canyon fallback.
The exact shipped numeric solvers are retained. The isolated route and rail types carry the new identity.
"""
from pathlib import Path
import hashlib,json,sys
sha=lambda b:hashlib.sha256(b).hexdigest()
repo,graph,route,oracle,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert not out.exists()
f={q.name:q.read_bytes() for q in graph.iterdir()}
assert len(f)==345 and sha((json.dumps({k:sha(v) for k,v in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode())=='edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34'
assert sha(oracle.read_bytes())=='5f7dab58cfab630e7551e6210ecc76bc90ed85e006c3b1b5313e2ad9cacf88a0'
assert sha((route/'SaffronPassRoute.swift').read_bytes())=='a19aa7e877f8a4dd8cd9670b95e787012fbfe8b132ab78c635805ecfd7d18a6a'
assert sha((route/'SaffronRouteData.generated.swift').read_bytes())=='ae0816ecb39fc793e89591aa0b0e5273ac12f3ca1ffcc2c28a57fa00a2195927'
def edit(s,a,b):
 assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
rail=f['CanyonRailContact.swift'].decode()
rail=edit(rail,'struct CanyonRailContact {','struct SaffronRailContact {')
rail=edit(rail,'static let halfWidth = 6.4','static let halfWidth = SaffronPassRoute.halfWidth')
rail=edit(rail,'index: Int = 0, layout','index: Int = 1, layout')
rail=edit(rail,'index == 0, layout == 1, direction == 1, courseVersion == 4','vehicleID == 31, mode.handling == .sport, index == 1, layout == 1, direction == 1, courseVersion == 4')
# No rail force/inertia/calculation changed, only own route identity/width.
session=f['GroundedPassSession.swift'].decode().replace('CanyonRailContact','SaffronRailContact').replace('CanyonPassRoute','SaffronPassRoute')
# This is isolated copy for the separate executable only; no installed
# GroundedPassSession or Canyon's original interface is ever modified.
ride=f['GroundedCanyonRide.swift'].decode().replace('GroundedCanyonRide','GroundedSaffronRide').replace('CanyonRailContact','SaffronRailContact').replace('CanyonPassRoute','SaffronPassRoute').replace('CanyonRoadContext','SaffronRoadContext')
ride=edit(ride,'    var vehicleName: String { session.vehicleName }','''    var vehicleName: String { session.vehicleName }
    // Read-only actual committed route projection. No injected world pose.
    func worldPoint()throws->SaffronRoadPoint {try route.point(at:session.state.motion.s,lateral:session.state.motion.x)}
    var routeID:String{route.id}''')
ride=edit(ride,'event: String = "practice", forecast: String = "clear", online: Bool = false,','event: String = "practice", forecast: String = "clear", online: Bool = false, routeIndex:Int=1, layout:Int=1, direction:Int=1,')
ride=edit(ride,'        guard referenceTrig == .platform || allowsPracticePureRoll else { throw GroundedRideError.unsupportedMode }','''        guard vehicleID==31,configuration.handling == .sport,routeIndex==1,layout==1,direction==1,
              !allowsPracticeBacking,!allowsPracticeFlight,!allowsPracticePureRoll,
              configuration.assistMode.speedAssist == 1 && configuration.assistMode.lockAssist == 1 && configuration.assistMode.counterAssist == 1,
              referenceTrig == .platform else {throw GroundedRideError.unsupportedMode}''')
ride=edit(ride,'route = try SaffronPassRoute(mode: configuration.drivetrainMode, referenceTrig: referenceTrig)','route = try SaffronPassRoute(mode:configuration.drivetrainMode,index:routeIndex,layout:layout,direction:direction,referenceTrig:referenceTrig)')
ride=edit(ride,'rail = try SaffronRailContact(vehicleID: vehicleID, mode: configuration.drivetrainMode)','rail = try SaffronRailContact(vehicleID:vehicleID,mode:configuration.drivetrainMode,index:routeIndex,layout:layout,direction:direction)')
test=repo/'native/ios/core/physics/ride/tests/RideChecks.swift';raw=test.read_bytes()
assert sha(raw)=='7ce38571fe703e77c618894aced66f3fbee470ea37966530fc5bec9a9cf8a956'
s=raw.decode().replace('GroundedCanyonRide','GroundedSaffronRide')
s=edit(s,'        let scenarios: [Scenario]','        let scenarios: [Scenario]\n        let sourceTree:String\n        let route:RouteIdentity')
s=edit(s,'    struct Scenario: Decodable {','    struct RouteIdentity:Decodable{let id:String;let index,layout,direction:Int}\n    struct Scenario: Decodable {')
s=edit(s,'        let receipt: GroundedRideReceipt','        let receipt: GroundedRideReceipt\n        let world:SaffronRoadPoint')
s=edit(s,'try require(v.scenarios.count == 9, "scenario count")','try require(v.scenarios.count==4 && v.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && v.route.id=="ridge1" && v.route.index==1 && v.route.layout==1 && v.route.direction==1,"actual Saffron scenarios")')
s=edit(s,'v.coverage.values.allSatisfy({ $0 > 0 })','v.coverage["sourceAwardChanged"]==0 && v.coverage.filter{$0.key != "sourceAwardChanged"}.values.allSatisfy({$0>0})')
s=edit(s,'        var reverseBlocked = 0, takeoffBlocked = 0, continuation = 0, observed = Set<String>()','        var reverseBlocked = 0, takeoffBlocked = 0, continuation = 0, observed = Set<String>(),worldRows=0')
s=edit(s,'try require(ride.vehicleName == scenario.vehicleName, "vehicle registry \\(label)")','try require(ride.vehicleName == scenario.vehicleName && scenario.vehicleID==31 && scenario.handling=="sport" && ride.routeID=="ridge1","vehicle/route registry \\(label)")')
s=edit(s,'                try comparison.all(ride.snapshot, test.expected, at + " state")','                try comparison.all(ride.snapshot, test.expected, at + " state")\n                try comparison.all(try ride.worldPoint(),test.world,at+" actual same-owner world")\n                worldRows+=1')
s=edit(s,'            } else { try require(stopped, "unsupported source branch was not refused \\(label)") }','''            } else if scenario.kind=="cruise-route" {
                try require(!stopped && scenarioHits==0 && ride.snapshot.history.ticks==3600 && ride.snapshot.ground.motion.s>500,"real clear Saffron drive")
                print("SAFFRON_STOCK_RIDE_CLEAR_PASS ticks=3600 station=\\(ride.snapshot.ground.motion.s) noRailHits=true route=ridge1")
            } else {try require(stopped,"unsupported source branch was not refused \\(label)")}''')
s=edit(s,'commands == 7_005 && waiting == 27 && active == 6_975 && contacts == 992 && hits == 14 &&\n                    cooldown == 978 && reverseBlocked == 2 && takeoffBlocked == 1 && continuation == 4_205','commands==5401 && waiting==12 && active==5387 && contacts==123 && hits==3 && cooldown==120 && reverseBlocked==1 && takeoffBlocked==1 && continuation==709 && worldRows==5401')
s=edit(s,'        try rejectScope("attack")','''        try rejectScope("Canyon zero") { _=try GroundedSaffronRide(vehicleID:31,configuration:config(),routeIndex:0) }
        try rejectScope("other ridge") { _=try GroundedSaffronRide(vehicleID:31,configuration:config(),routeIndex:2) }
        try rejectScope("old layout") { _=try GroundedSaffronRide(vehicleID:31,configuration:config(),layout:2) }
        try rejectScope("uphill") { _=try GroundedSaffronRide(vehicleID:31,configuration:config(),direction:-1) }
        try rejectScope("foreign stock car") { _=try GroundedSaffronRide(vehicleID:1,configuration:config()) }
        try rejectScope("unqualified pro") { _=try GroundedSaffronRide(vehicleID:31,configuration:config("pro")) }
        try rejectScope("unqualified reverse") { _=try GroundedSaffronRide(vehicleID:31,configuration:config(),allowsPracticeBacking:true) }
        try rejectScope("unqualified flight") { _=try GroundedSaffronRide(vehicleID:31,configuration:config(),allowsPracticeFlight:true) }
        do{_=try SaffronRailContact(vehicleID:31,mode:config().drivetrainMode,index:0);throw Failure("Canyon rail identity accepted")}catch PassRailError.unsupportedMode{}
        try rejectScope("attack")''')
s=edit(s,'print("PASS \\(commands) commands','print("SAFFRON_ACTUAL_GROUNDED_RIDE_PASS worldRows=\\(worldRows) \\(commands) commands')
out.mkdir()
for name,text in [('SaffronRailContact.swift',rail),('SaffronGroundedSession.swift',session),('GroundedSaffronRide.swift',ride),('RideChecks.swift',s)]:
 (out/name).write_text(text)
print('SAFFRON_RIDE_ISOLATED_SOURCE_PASS railSHA='+sha(rail.encode())+' sessionSHA='+sha(session.encode())+' rideSHA='+sha(ride.encode())+' noProduct=true')
