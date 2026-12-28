import Foundation
import simd

/// Inactive visual-only composition helpers. The integrator continues to
/// own live frame admission, the authenticated STOCK contact maps, physical
/// rack and collision. No vertex mutation, physical wheel width or input.
enum ZxcBodyPresentation {
    enum Failure:Error {case incompatible}

    /// Cache this filtered index buffer at stock resource setup (not when
    /// drawing). Stock retains the original single body index range.
    /// ZxcMaterialMesh has no public/memberwise construction outside its
    /// pinned resource decoder, so these offsets apply to the authentic mesh.
    static func winglessBodyIndices(_ mesh:ZxcMaterialMesh)throws->[UInt32] {
        let n=45_948
        guard mesh.opaqueIndices.count==56_796,
              mesh.opaqueVertices.count==23_484,
              mesh.opticalIndices.count==4_392 else {throw Failure.incompatible}
        var indices=[UInt32]();indices.reserveCapacity(45_600)
        indices.append(contentsOf:mesh.opaqueIndices[0..<12_198])
        indices.append(contentsOf:mesh.opaqueIndices[12_372..<25_956])
        indices.append(contentsOf:mesh.opaqueIndices[26_130..<n])
        guard indices.count==45_600,indices.allSatisfy({$0<19_024})else{throw Failure.incompatible}
        return indices
    }

    struct SplitWheelUniforms {
        let frontLeft,frontRight,rearLeft,rearRight:ZxcMaterialUniforms
    }

    /// Keep the existing renderer's grouped stock path exactly intact.
    /// When widened, all four visual matrices are needed even with no rack.
    /// The original Three wheel instance recomputes *visual* Ackermann from
    /// its relocated rim center; do not mutate the real rack or support maps.
    static func widenedWheelUniforms(stance:Double,rack:ZxcNativeWheelRack?,
                                    chassis:ZxcMaterialUniforms)throws->SplitWheelUniforms? {
        guard [0,0.028,0.067,0.073].contains(stance) else{throw Failure.incompatible}
        if stance==0 {return nil}
        let angle=rack?.angle ?? 0
        guard angle.isFinite,abs(angle)<=ZxcNativeWheelRack.sourceLock+1e-12 else{throw Failure.incompatible}
        func wheel(front:Bool,sign:Double)->ZxcMaterialUniforms {
            let stockX=sign*(front ? 0.849:0.87),newX=sign*((front ? 0.849:0.87)+stance)
            // Source Three instance matrices have Float32 baked centers.
            // Rebase from that stock center, not from an unrounded Double.
            let old=SIMD3(Double(Float(stockX)),Double(Float(0.339)),Double(Float(front ? -1.38:1.38)))
            let new=SIMD3(Double(Float(newX)),old.y,old.z)
            let turn=tan(angle)
            let yaw=front ? -atan2(turn,1-turn*newX/2.76):0
            let c=cos(yaw),s=sin(yaw)
            let r=SIMD3(c,0,-s),u=SIMD3<Double>(0,1,0),b=SIMD3(s,0,c)
            let t=new-r*old.x-u*old.y-b*old.z
            func f(_ p:SIMD3<Double>,_ w:Float)->SIMD4<Float>{SIMD4(Float(p.x),Float(p.y),Float(p.z),w)}
            var result=chassis
            result.model=chassis.model*simd_float4x4(columns:(f(r,0),f(u,0),f(b,0),f(t,1)))
            return result
        }
        return .init(frontLeft:wheel(front:true,sign:-1),frontRight:wheel(front:true,sign:1),
                     rearLeft:wheel(front:false,sign:-1),rearRight:wheel(front:false,sign:1))
    }
}
