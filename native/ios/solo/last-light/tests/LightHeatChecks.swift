import Foundation
private struct Site:Decodable{let id:Int;let x,z:Double;let site:LightArcSite}
private struct Row:Decodable{let observation:LightDriverObservation;let sites:[Site];let result:LightHeatReadout?;let challenge,accepted:Bool}
private struct Trial:Decodable{let seed:UInt32;let bots:Bool;let kind:String;let initial:LightHeatReadout;let rows:[Row]}
private struct Fixture:Decodable{let trials:[Trial]}
@main struct LightHeatChecks{
 static func main()throws{
  let f=try JSONDecoder().decode(Fixture.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
  var ticks=0,queries=0,snapshots=0,values=0,peak=0.0
  var phases=Set<String>(),reasons=Set<String>(),pickup=0,wins=0
  var context=""
  func check(_ b:Bool,_ what:String){if !b{fatalError("\(context): \(what)")}}
  func number(_ a:Double,_ b:Double,_ key:String){
   let diff=abs(a-b);peak=max(peak,diff);values+=1
   check(diff<=1e-7*max(1,abs(b)),"\(key) actual \(a) vs original \(b)")
  }
  func compare(_ a:LightHeatReadout,_ b:LightHeatReadout){
   snapshots+=1;phases.insert(a.phase)
   check(a.phase==b.phase && a.alive==b.alive && a.revision==b.revision && a.finish==b.finish && a.cells==b.cells && a.cars.count==b.cars.count,"heat state \(a.phase)/\(a.revision)/\(a.cells) vs \(b.phase)/\(b.revision)/\(b.cells)")
   number(a.elapsed,b.elapsed,"elapsed");number(a.ringX,b.ringX,"ring x");number(a.ringZ,b.ringZ,"ring z");number(a.radius,b.radius,"radius")
   for (p,q) in zip(a.cars,b.cars){
    check(p.id==q.id && p.rank==q.rank && p.place==q.place && p.pickups==q.pickups && p.wins==q.wins && p.out==q.out && p.pairTarget==q.pairTarget,"rival \(p.id) state \(p) vs \(q)")
    number(p.x,q.x,"\(p.id) x");number(p.z,q.z,"\(p.id) z");number(p.azimuth,q.azimuth,"\(p.id) azimuth");number(p.v,q.v,"\(p.id) v");number(p.charge,q.charge,"\(p.id) charge")
    if !p.out.isEmpty{reasons.insert(p.out)}
    pickup=max(pickup,p.pickups);wins=max(wins,p.wins)
   }
  }
  for t in f.trials{
   let c=try NativeLightCourse()
   let h=try NativeLightHeat(course:c,bots:t.bots,seed:t.seed)
   context="\(t.kind), seed \(t.seed) initial";compare(h.readout,t.initial)
   for (i,row) in t.rows.enumerated(){
    context="\(t.kind) seed \(t.seed) tick \(i)"
    if row.challenge{check(h.challenge()==row.accepted,"challenge result")}
    var index=0
    try h.step(observation:row.observation,geometry:{id,x,z in
     check(index<row.sites.count,"unexpected geometry query");let s=row.sites[index];index+=1;queries+=1
     check(id==s.id,"geometry rival");number(x,s.x,"geometry x");number(z,s.z,"geometry z");return s.site
    })
    check(index==row.sites.count,"missing geometry query \(index)/\(row.sites.count)")
    ticks+=1;if let result=row.result{compare(h.readout,result)}
   }
  }
  // Invalid pose and missing observations cannot silently admit a captain.
  for invalid in [true,false]{
   let h=try NativeLightHeat(course:NativeLightCourse(),bots:false,seed:29)
   let o:LightDriverObservation?=invalid ? .init(point:.init(x:Double.nan,z:-104),azimuth:0,altitude:0,groundHeight:0,warp:0,ridge:false,prototype:false,away:false):nil
   for _ in 0..<90{try h.step(observation:o,geometry:{_,_,_ in nil})}
   check(h.readout.phase=="done" && h.readout.cars[0].out=="left","invalid/missing pose must eliminate")
   check(!h.challenge(),"completed heat refuses challenges")
  }
  check(phases.contains("done") && phases.contains("dash") && pickup>=3 && wins>0 && reasons.contains("left") && reasons.contains("timeout"),"incomplete scenario coverage \(phases) \(reasons) \(pickup) \(wins)")
  print("NATIVE_LIGHT_HEAT_PASS trials=\(f.trials.count) ticks=\(ticks) snapshots=\(snapshots) geometry=\(queries) numeric=\(values) maxResidual=\(peak) phases=\(phases.sorted()) reasons=\(reasons.sorted()) liveCity=false")
 }
}
