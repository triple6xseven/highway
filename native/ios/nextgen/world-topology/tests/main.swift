import Foundation
private var checks=0
func check(_ ok: @autoclosure () -> Bool, _ why: String) {
    guard ok() else {fatalError(why)}
    checks+=1
}
func rejection(_ d: HAWorldDistrict, _ expected: HACityTopologyError) {
    do { _ = try HAWorldTopology(d); fatalError("accepted invalid district: \(expected)") }
    catch let e as HACityTopologyError {check(e==expected,"expected \(expected), got \(e)")}
    catch {fatalError("unexpected \(error)")}
}
let spec=HATidalSwitchyard.district()
let topo=try HAWorldTopology(spec)
let baseline=Dictionary(uniqueKeysWithValues: spec.nodes.map {($0.id,$0.point)})
for r in spec.roads {
    let len=topo.length(of:r.id)!
    for reverse in [false,true] {
        let arc=HAStreetArc(road:r.id,reverse:reverse)
        if r.oneWay && reverse { check(topo.pose(on:arc,meters:0)==nil,"illegal direction sampled");continue }
        let start=topo.pose(on:arc,meters:0)!, end=topo.pose(on:arc,meters:len)!
        check((start.point-baseline[reverse ? r.to : r.from]!).length<1e-8,"arc starts away from junction")
        check((end.point-baseline[reverse ? r.from : r.to]!).length<1e-8,"arc ends away from junction")
        var prev=start.point, prevF=start.forward, poly=0.0
        for i in 1...64 {
            let pose=topo.pose(on:arc,meters:len*(Double(i)/64))!
            let displacement=pose.point-prev
            check(displacement.dot(pose.forward)>0,"travels backwards")
            check(abs(pose.forward.length-1)<1e-9 && pose.forward.dot(prevF)>0.84,"non-smooth road tangent")
            poly+=displacement.length; prev=pose.point; prevF=pose.forward
        }
        check(abs(poly-len)/len<0.003,"station table drift >0.3%")
        check(topo.pose(on:arc,meters:len+0.01)==nil && topo.pose(on:arc,meters:.nan)==nil,"out of range station")
    }
}
// The three drives connect identical endpoints by distinctly shaped roads.
func route(_ keys: [String]) -> [HAStreetArc] { keys.map { .init(road:$0,reverse:false) } }
let fast=route(["sluice-approach","tidal-quay","kiln-bank"])
let scenic=route(["switchback-rise","glasshouse-crest","orchard-cut"])
let market=route(["sluice-approach","traders-row","lantern-run","orchard-cut"])
let lengths=[fast,scenic,market].map {topo.routeLength(from:"signal",arcs:$0,to:"east-gate")!}
check(Set(lengths.map {Int($0)}).count==3 && lengths[0]<lengths[1] && lengths[2]>lengths[0],"alternatives collapsed")
check(topo.routeLength(from:"signal",arcs:fast.reversed(),to:"east-gate")==nil,"teleport across disjoint route")
check(topo.outgoing(from:"spindle").count==3,"expected three legal departures and a one-way arrival")
check(topo.frontages.count==5 && Set(topo.frontages.map(\.landmark)).count==5,"lost pedestrian program")
var reordered=spec;reordered.nodes.reverse();reordered.roads.reverse()
let rebuilt=try HAWorldTopology(reordered)
for r in spec.roads {check(topo.length(of:r.id)==rebuilt.length(of:r.id),"unstable across reorder")}
var d=spec;d.roads.append(d.roads[0]);rejection(d,.duplicateID)
d=spec;d.nodes.removeAll {$0.id=="signal"};rejection(d,.missingJunction)
d=spec;d.roads.removeAll {$0.id=="sluice-approach"};rejection(d,.deadEnd)
d=spec;d.nodes.append(.init(id:"not valid",point:.init(0,0)));rejection(d,.invalidID)
d=spec;d.frontages.append(.init(id:"parcel",road:"ghost",landmark:"pavilion",station:0.5,side:1,setback:3,length:10,depth:10));rejection(d,.invalidFrontage)
d=spec;d.frontages.append(.init(id:"collision-yard",road:"traders-row",landmark:"wall",station:0.94,side:1,setback:0.5,length:140,depth:15));rejection(d,.invalidFrontage)
d=spec;d.roads.append(.init(id:"unmarked-diagonal",from:"signal",to:"east-gate",c1:.init(-140,15),c2:.init(120,50),width:6,kind:.marketLane,oneWay:false));rejection(d,.illegalCrossing)
d=spec;d.roads.append(.init(id:"duplicate-lane",from:"signal",to:"east-gate",c1:.init(-172,-12),c2:.init(260,50),width:6,kind:.marketLane,oneWay:false));rejection(d,.ambiguousExit)
d=spec;d.nodes.append(contentsOf:[.init(id:"one",point:.init(400,0)),.init(id:"two",point:.init(450,-20)),.init(id:"three",point:.init(450,20))])
func link(_ a: HAPlanNode,_ b: HAPlanNode)->HAPlanRoad {
    let v=b.point-a.point
    return .init(id:a.id+b.id,from:a.id,to:b.id,c1:a.point+v*(1/3),c2:a.point+v*(2/3),width:6,kind:.marketLane,oneWay:false)
}
let nn=Array(d.nodes.suffix(3));for i in 0..<3 {d.roads.append(link(nn[i],nn[(i+1)%3]))}
rejection(d,.disconnected)
// Join geometry is tangent-continuous in either legal direction, without steering the car.
var turnCount=0
for r in spec.roads {
    for reverse in [false,true] where !(reverse && r.oneWay) {
        let arriving=HAStreetArc(road:r.id,reverse:reverse), length=topo.length(of:r.id)!
        for departing in topo.outgoing(from:reverse ? r.from : r.to) {
            if departing.road==r.id {check(topo.turn(from:arriving,to:departing)==nil,"manufactured a U-turn");continue}
            let turn=topo.turn(from:arriving,to:departing)!
            let a=topo.pose(on:arriving,meters:length-turn.trimMeters)!, b=topo.pose(on:departing,meters:turn.trimMeters)!
            let u=turn.pose(at:0)!, v=turn.pose(at:1)!
            check((u.point-a.point).length<1e-8 && (v.point-b.point).length<1e-8,"detached connector")
            check(u.forward.dot(a.forward)>0.999999 && v.forward.dot(b.forward)>0.999999,"tangent discontinuity")
            for j in 0...24 {check(turn.pose(at:Double(j)/24) != nil,"zero tangent inside turn")}
            turnCount+=1
        }
    }
}
check(topo.turn(from:fast[0],to:scenic[2])==nil,"joined nonadjacent roads")
d=spec;let f=spec.frontages[0];d.frontages.append(.init(id:"overlap",road:f.road,landmark:"duplicate-lot",station:f.station,side:f.side,setback:f.setback,length:f.length,depth:f.depth))
rejection(d,.invalidFrontage)
print("Validated \(turnCount) legal directed junction turns with continuous entry/exit tangents.")
print("PASS: \(checks) assertions; \(spec.nodes.count) junctions, \(spec.roads.count) centreline roads, \(spec.roads.reduce(0){$0+($1.oneWay ? 1:2)}) directed arcs, \(topo.frontages.count) off-road pedestrian parcels.")
print("signal → east-gate, metres: quay \(Int(lengths[0].rounded())), terraces \(Int(lengths[1].rounded())), market \(Int(lengths[2].rounded())).")
