import Foundation

enum FleetLampError: Error { case incompatible }
struct FleetLampMatrix {
    let c0,c1,c2,c3:SIMD4<Float>
    init(glClipFromLocal m:[Float])throws{
        guard m.count==16, m.allSatisfy({$0.isFinite}) else{throw FleetLampError.incompatible}
        c0=SIMD4(m[0],m[1],m[2],m[3]);c1=SIMD4(m[4],m[5],m[6],m[7])
        c2=SIMD4(m[8],m[9],m[10],m[11]);c3=SIMD4(m[12],m[13],m[14],m[15])
    }
}
enum FleetLampParameters{
    // cars.js: glow.material.opacity=(.57+brake*.41)*coverage.y.
    // The dry halo material is not ZXC's specialized glazing/analytic ramp.
    static func opacity(vehicleID:Int,brake:Double,coverage:Double)throws->Float{
        guard (0..<33).contains(vehicleID),vehicleID != 31,(0...1).contains(brake),(0...1).contains(coverage) else{throw FleetLampError.incompatible}
        return Float((0.57+brake*0.41)*coverage)
    }
}
