import Foundation

private struct Witness:Decodable {
    let sourceRevision,sourceTree:String
    let ids:[Int],rows:[Row]
    struct Row:Decodable {
        let id:Int,x,z,azimuth:Double
        let sourcePoint:Point?,checks:[Probe],required:[Int]
    }
    struct Point:Decodable {let x,z,azimuth:Double;let negativeZeroX,negativeZeroZ,negativeZeroAzimuth:Bool}
    struct Probe:Decodable {let x,z:Double}
}
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func check(_ ok:Bool,_ why:String)throws{if !ok{throw Failure(why)}}
@main private enum Checks {
  @MainActor static func main() {
    do {try run()} catch {
      FileHandle.standardError.write(Data(("X36_CHECKPOINT_FAIL: "+String(describing:error)+"\n").utf8));exit(1)
    }
  }
  @MainActor static func run()throws {
    let args=CommandLine.arguments;guard args.count==3 else{throw Failure("archive + source oracle")}
    let archive=try CityTileArchive.load(from:URL(fileURLWithPath:args[1]),scope:.qualifiedHeliosX36)
    let witness=try JSONDecoder().decode(Witness.self,from:Data(contentsOf:URL(fileURLWithPath:args[2])))
    try check(witness.sourceRevision==CityTileGrid.sourceRevision && witness.sourceTree==CityTileGrid.sourceTree && witness.ids==archive.tileIDs && witness.rows.count==1872,"witness/source mismatch")
    let owner=try CityContactOwner(archive:archive,capacity:4),lease=owner.begin()
    let kernel=try CityCheckpointKernel(archive:archive,referenceTrig:.node24LinuxX64)
    var selected=0,refused=0,queries=0
    func body(_ x:Double,_ z:Double,_ azimuth:Double)->CitySupportVehicleBody{
      .init(x:x,z:z,altitude:0,mx:0,mz:0,v:0,vx:0,azimuth:azimuth,airborne:false,loose:0,kerbLift:0,heaveRate:0,deflection:0,strut:0,strutRate:0,pitchRate:0,rollRate:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false)
    }
    for row in witness.rows{
      let available=row.required.filter(archive.tileIDs.contains),missing=available.count != row.required.count
      try check(available.contains(row.id) && available.count<=4,"cohort window overflow")
      guard let w=try owner.admit(available,lease:lease) else{throw Failure("actual lease lost")}
      var probes=[(UInt64,UInt64)]()
      do {
        let decision=try kernel.select(body(row.x,row.z,row.azimuth),history:.init(),window:w,floor:{x,z in
          probes.append((x.bitPattern,z.bitPattern))
          return try owner.floor(x:x,z:z,altitude:w.baseHeight(x:x,z:z),lease:lease)
        },insideSolid:{x,y,z in try owner.insideSolid(x:x,y:y,z:z,margin:2.5,lease:lease)})
        try check(!missing,"silently skipped a required source read")
        if let want=row.sourcePoint,let got=decision {
          // JSON loses signed zero; explicit flags in the original oracle preserve it.
          func word(_ v:Double,_ negZero:Bool)->UInt64{(negZero ? -0.0:v).bitPattern}
          try check(got.point.x.bitPattern==word(want.x,want.negativeZeroX) && got.point.z.bitPattern==word(want.z,want.negativeZeroZ) &&
                    got.point.azimuth.bitPattern==word(want.azimuth,want.negativeZeroAzimuth) && got.point.s==nil && got.checked==row.checks.count,"wrong source point/order")
        }else{try check(row.sourcePoint==nil && decision==nil,"lost/extra safe target")}
        try check(probes.count==row.checks.count,"missing competitive read")
        selected+=1
      }catch CityTileError.unavailableTile{
        try check(missing,"unexpected missing source terrain");refused+=1
      }
      try check(probes.count<=row.checks.count && zip(probes,row.checks).allSatisfy{Double(bitPattern:$0.0)==$1.x && Double(bitPattern:$0.1)==$1.z},"queried different ordered source coordinates")
      queries+=probes.count
    }
    // A loader that admits the envelope rather than the set is not sufficient.
    guard let w=try owner.admit([151],lease:lease) else{throw Failure("new window missing")}
    for id in [152,153,172] {
      let (x,z)=CityTileGrid.origin(id)
      do {
        _=try kernel.select(body(x+1,z+1,0),history:.init(),window:w,
          floor:{_,_ in throw Failure("excluded center reached floor")},
          insideSolid:{_,_,_ in throw Failure("excluded center reached occupancy")})
        throw Failure("excluded center selected")
      }catch CityCheckpointError.invalidCandidate{}
    }
    try check(owner.retire(lease) && selected==758 && refused==1114,"cohort mismatch")
    print("X36_NATIVE_RECOVER_PASS admitted=\(selected) expectedRefusals=\(refused) excludedCenters=3 orderedQueries=\(queries) pure source selection only; no session/start/app deploy")
  }
}
