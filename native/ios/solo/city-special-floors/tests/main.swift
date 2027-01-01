import Foundation
typealias F=CitySpecialFloor
struct Row:Decodable {
    let x,z,altitude:String
    let prior:[String],selected:F.Structure?,result:[String],priorHadRamp:Bool,group:String
}
struct Oracle:Decodable {
    let version:Int,dawnBase:String,synthetic,composed:[Row],counts:[String:Int]
}
func double(_ word:String)->Double {Double(bitPattern:UInt64(word,radix:16)!)}
func fail(_ s:String)->Never{fatalError(s)}
var checks=0
func check(_ ok:Bool,_ s:String){if !ok{fail(s)};checks+=1}
guard CommandLine.arguments.count==2 else{fail("usage: checks oracle.json")}
let oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
check(oracle.version==1,"oracle schema")
check(F.dawnBase.bitPattern==double(oracle.dawnBase).bitPattern,"exact authored base")
var counts:[String:Int]=["retainedRamp":0,"dawnDialCourt":0,"parkingLower":0,"parkingUpper":0,"unchanged":0]
func checkRow(_ r:Row,_ i:Int,_ name:String)throws {
    let x=double(r.x),z=double(r.z),a=double(r.altitude)
    let selected=try F.select(x:x,z:z,altitude:a,priorY:double(r.prior[0]))
    check(selected?.structure==r.selected,"\(name) \(i) \(r.group) structure x \(x) z \(z) altitude \(a) prior \(double(r.prior[0])) expected \(String(describing:r.selected)) got \(String(describing:selected))")
    let actual=selected.map{[$0.y,$0.gx,$0.gz].map(\.bitPattern)} ?? r.prior.map{double($0).bitPattern}
    let expected=r.result.map{double($0).bitPattern}
    for j in 0..<3 {check(actual[j]==expected[j],"\(name) \(i) \(r.group) word \(j): \(actual[j]) != \(expected[j])")}
    counts[selected?.structure.rawValue ?? "unchanged",default:0]+=1
    if selected != nil && r.priorHadRamp{counts["retainedRamp",default:0]+=1}
}
for (i,r) in oracle.synthetic.enumerated(){try checkRow(r,i,"synthetic")}
for (i,r) in oracle.composed.enumerated(){try checkRow(r,i,"composed")}
check(counts==oracle.counts,"complete original fixture partition")
check(oracle.synthetic.count==83328 && oracle.composed.count==17856,"every sample included")
func pick(_ x:Double,_ z:Double,_ a:Double,_ prior:Double)throws->F.Selection?{
    try F.select(x:x,z:z,altitude:a,priorY:prior)
}
check(try pick(-513,76,0,0)?.structure == .dawnDialCourt,"court inside")
check(try pick(-505,83,3,0)==nil,"outer box corner must remain floor-free")
check(try pick(-505,80,3,0)?.y == 0.23,"outer bevel exact corner")
check(try pick(-513,76,100,0.43)==nil,"court tie kept prior")
check(try pick(386,220,0,0)?.structure == .parkingLower,"parking tie replaces prior")
check(try pick(386,220,0,0)?.gz == -0.125,"parking entry normal")
check(try pick(454,198,14,14)?.gz == 7.0/36.0,"parking top ties retain signed incline")
check(try pick(420,180,14,7)==nil,"no invented ramp between climbs")
check(try pick(-513+2160,76,100,-100)==nil,"do not manufacture wrapped court")
check(try pick(386,192+2160,100,-100)==nil,"do not manufacture wrapped parking")
check(F.Structure.dawnDialCourt.ownerID==166 && F.Structure.parkingLower.ownerID==192 && F.Structure.parkingUpper.ownerID==192,"canonical tile ownership")
do{
    _=try pick(.nan,76,0,0);fail("nonfinite accepted")
}catch F.Failure.nonfinite{checks+=1}
print("PASS \(checks) exact checks; \(oracle.synthetic.count) synthetic and \(oracle.composed.count) real full floorAt prior/after rows; partition \(counts)")
