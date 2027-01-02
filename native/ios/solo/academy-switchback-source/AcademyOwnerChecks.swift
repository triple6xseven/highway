import Foundation
@main enum AcademyOwnerChecks {
 struct Failure:Error,CustomStringConvertible {let description:String}
 static func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws {if try !yes(){throw Failure(description:what)}}
 struct State:Decodable {let ground:GroundedPassState,history:GroundedRideHistory,curvature:Double,judge:JudgeFields}
 struct Initial:Decodable {let state:State,lesson:LessonFields,pace:State?}
 struct PreRail:Decodable {let motion:PassMotionState,scrub:GroundedScrubMemory,rollRate,pitchRate:Double,hitBefore:Int,cooldown,impact,impactPeak,impactSpeed,extent:Double}
 struct Departure:Decodable {let station,curvature,slope,vertical:Double;let railGap:Double?}
 struct Step:Decodable {let command:PassAssistCommand,departure:Departure,expected:State,driftObservation:SoloDriftObservation,preRail:PreRail?,lesson:LessonFields,cue:String,pace:State?}
 struct Fixture:Decodable {let schema:Int,sourceRevision,sourceTree,ruleset,sourceMode:String,courseLength,halfWidth:Double,stockVehicle,lesson,neutralActivationRefusals:Int;let initial:Initial,rows:[Step]}
 struct Geometry:Decodable {struct Probe:Decodable{let s,heading,curvature:Double};let headingAndCurvature:[Probe]}
 struct JudgeFields:Codable {let s,x,slip:Double;let side:Int;let rejoin,neutral:Bool;let held,lockout:Double;let reason:Int;let until,smooth,clean:Double;let cleanSectors:Int;let sectorDrift,sideDistance:Double;let arc,arcs:Int;let clipped:Bool;let clips:Int;let transitionAt:Double;let chain:Int;let comboTime,grace,entry:Double;let links,direction,multiplier:Int;let drifting:Bool;let points:Double;let score,bestChain,switches:Int
  init(_ j:SoloDriftJudge){s=j.s;x=j.x;slip=j.slip;side=j.side;rejoin=j.rejoin;neutral=j.neutral;held=j.held;lockout=j.lockout;reason=j.reason;until=j.until;smooth=j.smooth;clean=j.clean;cleanSectors=j.cleanSectors;sectorDrift=j.sectorDrift;sideDistance=j.sideDistance;arc=j.arc;arcs=j.arcs;clipped=j.clipped;clips=j.clips;transitionAt=j.transitionAt;chain=j.chain;comboTime=j.comboTime;grace=j.grace;entry=j.entry;links=j.links;direction=j.direction;multiplier=j.multiplier;drifting=j.drifting;points=j.points;score=j.score;bestChain=j.bestChain;switches=j.switches}
 }
 struct LessonFields:Codable {let index:Int;let started,complete,failed:Bool;let progress,held,peak,topSpeed:Double;let initiated,countered,right,linked:Bool;let steer,throttle,brake,handbrake:Double
  init(_ l:AcademyLesson){index=l.index;started=l.started;complete=l.complete;failed=l.failed;progress=l.progress;held=l.held;peak=l.peak;topSpeed=l.topSpeed;initiated=l.initiated;countered=l.countered;right=l.right;linked=l.linked;steer=l.steer;throttle=l.throttle;brake=l.brake;handbrake=l.handbrake}
 }
 struct Comparison {
  var numeric=0,maxAbsolute=0.0
  mutating func scalar(_ a:Double,_ b:Double,_ name:String)throws {let delta=abs(a-b),limit=max(1e-7,abs(b)*2e-10);guard a.isFinite,b.isFinite,delta<=limit else{throw Failure(description:"\(name): native \(a) vs source \(b), delta \(delta), limit \(limit)")};numeric+=1;maxAbsolute=max(maxAbsolute,delta)}
  mutating func all(_ actual:Any,_ expected:Any,_ whereAt:String)throws {
   try require(Swift.type(of:actual)==Swift.type(of:expected),"\(whereAt) type mismatch")
   if Swift.type(of:actual)==Double.self,let a=actual as? Double,let e=expected as? Double {try scalar(a,e,whereAt);return}
   if Swift.type(of:actual)==Bool.self,let a=actual as? Bool,let e=expected as? Bool {try require(a==e,"\(whereAt) bool mismatch");return}
   if Swift.type(of:actual)==Int.self,let a=actual as? Int,let e=expected as? Int {try require(a==e,"\(whereAt) int mismatch");return}
   if Swift.type(of:actual)==String.self,let a=actual as? String,let e=expected as? String {try require(a==e,"\(whereAt) string mismatch");return}
   let a=Mirror(reflecting:actual),e=Mirror(reflecting:expected)
   if a.displayStyle == .optional || e.displayStyle == .optional {try require(a.displayStyle==e.displayStyle && a.children.count==e.children.count,"\(whereAt) optional mismatch");if let x=a.children.first,let y=e.children.first {try all(x.value,y.value,whereAt+".some")};return}
   try require(a.displayStyle == .struct && e.displayStyle == .struct && a.children.count==e.children.count,"\(whereAt) unsupported state")
   for(x,y)in zip(a.children,e.children){try require(x.label==y.label && x.label != nil,"\(whereAt) field mismatch");try all(x.value,y.value,whereAt+"."+x.label!)}
  }
 }
 static func main()throws {
  let root=URL(fileURLWithPath:CommandLine.arguments[1]);let dec=JSONDecoder()
  let geometry=try dec.decode(Geometry.self,from:Data(contentsOf:root.appendingPathComponent("switchback-geometry.json")))
  var geom=Comparison();for probe in geometry.headingAndCurvature{try geom.scalar(SoloAcademy.curvature(probe.s),probe.curvature,"Switchback curvature");try geom.scalar(SoloAcademy.heading(probe.s),probe.heading,"Switchback heading")};print("ACADEMY_ACTUAL_NATIVE_GEOMETRY_PASS",geom.numeric,geom.maxAbsolute)
  let names=(0..<8).map{"lesson\($0)-success"}+["lesson6-natural-rail","lesson7-timeout"]
  var total=Comparison(),physicsTicks=0,paceTicks=0,railCount=0,completions=0,failures=0
  let neutral=PassAssistCommand(steer:0,throttle:0,brake:0,handbrake:0,nitro:false)
  for name in names {
   let d=try dec.decode(Fixture.self,from:Data(contentsOf:root.appendingPathComponent(name+".json")))
   try require(d.schema==1 && d.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && d.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && d.sourceMode=="switchback-academy" && d.ruleset==GroundedPassConfiguration.ruleset && d.courseLength==1680 && d.halfWidth==8.4 && d.stockVehicle==31 && d.neutralActivationRefusals==3,"source identity")
   var run=try NativeAcademySession(index:d.lesson)
   try total.all(run.player.ground,d.initial.state.ground,name+" initial ground");try total.all(run.player.history,d.initial.state.history,name+" initial history");try total.all(JudgeFields(run.player.judge),d.initial.state.judge,name+" initial judge");try total.all(LessonFields(run.lesson),d.initial.lesson,name+" initial lesson")
   let prior=run.player.snapshot
   for c in [neutral,.init(steer:0.08,throttle:0.05,brake:0.05,handbrake:0.05,nitro:false),.init(steer:0,throttle:0,brake:0,handbrake:0,nitro:true)] {try require(try run.step(c)==nil && run.player.snapshot==prior && !run.lesson.started,"below threshold must refuse without physics")}
   if d.lesson==7{try total.all(run.pace!.ground,d.initial.pace!.ground,name+" pace initial")}
   for (i,row) in d.rows.enumerated(){let tick=i+1,whereAt="\(name) \(tick)";guard let result=try run.step(row.command)else{throw Failure(description:"actual owner premature terminal "+whereAt)}
    try require(result.physical.tick==tick,"actual commit tick");try total.scalar(result.physical.departureCurvature,row.departure.curvature,whereAt+" departure curvature");try total.scalar(result.physical.arrivalCurvature,row.expected.curvature,whereAt+" arrival curvature")
    if let before=row.preRail{try require(result.physical.rail.touched && result.physical.rail.newHit && tick==d.rows.count,"first rail terminal");var expected=row.expected.ground;expected.motion=before.motion;expected.scrub=before.scrub;try total.all(result.physical.preRail,expected,whereAt+" actual pre-rail");try total.scalar(before.extent,result.physical.rail.extent,whereAt+" extent");railCount+=1}else{try require(!result.physical.rail.touched,"unexpected native rail")}
    try total.all(run.player.ground,row.expected.ground,whereAt+" ground");try total.all(run.player.history,row.expected.history,whereAt+" history");physicsTicks+=1
    try total.all(JudgeFields(run.player.judge),row.expected.judge,whereAt+" actual observer")
    if result.paceTick != nil{guard let native=run.pace,let expected=row.pace else{throw Failure(description:"pace scope")};try total.all(native.ground,expected.ground,whereAt+" actual independent pace");try total.all(JudgeFields(native.judge),expected.judge,whereAt+" actual independent pace observer");paceTicks+=1}
    try total.all(LessonFields(run.lesson),row.lesson,whereAt+" lesson");try require(run.cue==row.cue,whereAt+" actual cue")
   }
   let final=run.player.snapshot;try require((run.completed || run.failed) && (try run.step(neutral))==nil && run.player.snapshot==final,"actual terminal cannot advance")
   if run.completed{completions+=1};if run.failed{failures+=1}
   print("ACADEMY_ACTUAL_NATIVE_OWNER_PASS",name,d.rows.count,"complete",run.completed,"failed",run.failed,"lastStation",run.player.ground.motion.s)
  }
  try require(physicsTicks==13525 && paceTicks==267 && railCount==1 && completions==8 && failures==2,"full Academy mode qualification")
  print("ACADEMY_ACTUAL_NATIVE_OWNER_PROOF",physicsTicks,"pace",paceTicks,"actualLegacyRail",railCount,"numeric",total.numeric,"max",total.maxAbsolute,"actualStage=false sourceScopeSwitchbackModeOnly=true")
 }
}
