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

    /// Local Double affine transforms before the caller's committed chassis
    /// model. City has actual independent axle spin; Canyon currently opts
    /// into the zero-phase path. Neither path computes a new spin/rack.
    struct SplitLocalWheels {
        let frontLeft,frontRight,rearLeft,rearRight:ZxcNativeWheelTransform
    }

    static func widenedLocalWheels(stance:Double,rack:ZxcNativeWheelRack?,
                                  frontSpin:Double,rearSpin:Double)throws->SplitLocalWheels? {
        guard [0,0.028,0.067,0.073].contains(stance),
              frontSpin.isFinite,rearSpin.isFinite,
              abs(frontSpin)<=2*Double.pi,abs(rearSpin)<=2*Double.pi else{throw Failure.incompatible}
        if stance==0 {return nil}
        let angle=rack?.angle ?? 0
        guard angle.isFinite,abs(angle)<=ZxcNativeWheelRack.sourceLock+1e-12 else{throw Failure.incompatible}
        let turn=tan(angle)
        func wheel(front:Bool,sign:Double)->ZxcNativeWheelTransform {
            let stockX=sign*(front ? 0.849:0.87),newX=sign*((front ? 0.849:0.87)+stance)
            // Source Three instance matrices have Float32 baked centers.
            // Rebase from that stock center, not from an unrounded Double.
            let old=SIMD3(Double(Float(stockX)),Double(Float(0.339)),Double(Float(front ? -1.38:1.38)))
            let new=SIMD3(Double(Float(newX)),old.y,old.z)
            let yaw=front ? -atan2(turn,1-turn*newX/2.76):0
            let spin = -(front ? frontSpin:rearSpin)
            let c=cos(yaw),s=sin(yaw),cp=cos(spin),sp=sin(spin)
            // Original Euler order YXZ, z=0. R = Ry(yaw) * Rx(-spin).
            let r=SIMD3(c,0,-s),u=SIMD3(s*sp,cp,c*sp),b=SIMD3(s*cp,-sp,c*cp)
            let t=new-r*old.x-u*old.y-b*old.z
            return .init(axes:.init(right:r,up:u,back:b),translation:t)
        }
        return .init(frontLeft:wheel(front:true,sign:-1),frontRight:wheel(front:true,sign:1),
                     rearLeft:wheel(front:false,sign:-1),rearRight:wheel(front:false,sign:1))
    }

    /// Keep the existing renderer's grouped stock path exactly intact.
    /// When widened, all four visual matrices are needed even with no rack.
    /// The original Three wheel instance recomputes *visual* Ackermann from
    /// its relocated rim center; do not mutate the real rack or support maps.
    static func widenedWheelUniforms(stance:Double,rack:ZxcNativeWheelRack?,
                                    chassis:ZxcMaterialUniforms)throws->SplitWheelUniforms? {
        guard let local=try widenedLocalWheels(stance:stance,rack:rack,frontSpin:0,rearSpin:0)else{return nil}
        func uniform(_ t:ZxcNativeWheelTransform)->ZxcMaterialUniforms {
            func f(_ p:SIMD3<Double>,_ w:Float)->SIMD4<Float>{SIMD4(Float(p.x),Float(p.y),Float(p.z),w)}
            var result=chassis
            result.model=chassis.model*simd_float4x4(columns:(f(t.axes.right,0),f(t.axes.up,0),f(t.axes.back,0),f(t.translation,1)))
            return result
        }
        return .init(frontLeft:uniform(local.frontLeft),frontRight:uniform(local.frontRight),
                     rearLeft:uniform(local.rearLeft),rearRight:uniform(local.rearRight))
    }
}
