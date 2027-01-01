import Foundation
typealias C=CityGroundContact
typealias V=SIMD3<Float>
var checks=0
func check(_ ok:Bool,_ message:String) {
    guard ok else{fatalError(message)};checks+=1
}
func make(x:Double=0,z:Double=0,altitude:Double=0,a:Double=0,floor:Double=0,gx:Double=0,gz:Double=0,terrain:Bool=true)->C.Uniform {
    C.make(x:x,z:z,altitude:altitude,azimuth:a,floor:floor,gx:gx,gz:gz,isTerrain:terrain)
}
func close(_ a:Float,_ b:Float)->Bool{abs(a-b)<0.00002}
check(MemoryLayout<C.Uniform>.stride==32 && MemoryLayout<C.Uniform>.alignment==16,"ABI")
let flat=make(),rot=make(a:Double.pi/2),shift=make(x:120,z:-240)
check(close(C.visibility(world:.zero,flat),0.57),"core grounding")
check(C.visibility(world:V(4,0,0),flat)==1,"no distant tint")
check(C.visibility(world:V(0,0,0),.disabled)==1,"disabled identity")
check(make(altitude:2) == .disabled,"airborne clearance")
check(make(altitude:0.2,terrain:false) == .disabled,"nonterrain, no below-bridge shade")
check(make(x:.nan) == .disabled && make(gx:3) == .disabled && make(a:.infinity) == .disabled,"reject invalid")
let slope=make(altitude:14,floor:14,gx:0.3,gz:0.12)
check(close(C.visibility(world:V(0.6,14+0.6*0.3+0.5*0.12,0.5),slope),0.57),"slope follows receiver")
check(C.visibility(world:V(0,13,0),slope)==1 && C.visibility(world:V(0,15,0),slope)==1,"separate support surface unaffected")
var previous: Float=0.57
for i in 0...80 {
    let c=C.visibility(world:.zero,make(altitude:Double(i)/100))
    check(c+0.00001>=previous && c<=1,"continuous lift fade");previous=c
}
for x in -35...35 {for z in -35...35 {
    let d=V(Float(x)/10,0,Float(z)/10)
    let v=C.visibility(world:d,flat),r=C.visibility(world:V(-d.z,0,d.x),rot)
    check(v>=0.56999 && v<=1 && v.isFinite,"bounded")
    check(close(v,r),"yaw rotation")
    check(close(v,C.visibility(world:d+V(120,0,-240),shift)),"world anchor, not camera")
    check(close(v,C.visibility(world:-d,flat)),"center symmetry")
}}
print("PASS",checks,"receiver checks, center",C.visibility(world:.zero,flat),"edge",C.visibility(world:V(1.2,0,0),flat),"outside",C.visibility(world:V(4,0,0),flat))
