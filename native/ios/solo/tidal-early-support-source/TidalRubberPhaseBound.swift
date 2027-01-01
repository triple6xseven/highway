import Foundation

/// Offline proof of the worst wheel-spin phase for a real stock rubber
/// ring against ONE certified source terrain plane. Do not equate an
/// outer orbit's first possible contact to actual rendered spin contact.
struct TidalRubberPhaseBound {
    typealias V=TidalAirborneBoxContact.V
    typealias C=TidalAirborneBoxContact
    typealias P=TidalTyrePlaneSweep
    struct Bound {
        let count:Int,maxAngularGap,normalGapUpper,pointDiskRadius:Double
        let actualSourcePlaneCertified,allPhasesIntersect:Bool
    }
    static func qualify(_ w:P.Witness,profile p:P.Profile,path:P.Path,mesh:TidalStockGeometryWitness,field:TidalWorldSurface)throws->Bound? {
        guard w.witnessKind == .normalSupport,p.shape == .stockRubberOrbit,w.shape == .stockRubberOrbit,p.wheel==w.wheel else{return nil}
        var angles=[Double](),minRadius=Double.infinity,maxRadius=0.0,maxAxialError=0.0
        for v in mesh.wheels[p.wheel] where v.trim{
            let q=v.local-p.center,r=hypot(q.y,q.z),ax=abs(q.x-w.ringAxial)
            if ax<=1e-8 && abs(r-w.ringRadius)<=1e-6{angles.append(atan2(q.z,q.y));minRadius=min(minRadius,r);maxRadius=max(maxRadius,r);maxAxialError=max(maxAxialError,ax)}
        }
        angles=Array(Set(angles)).sorted();guard angles.count>=3 else{return nil}
        var gap=angles[0]+2*Double.pi-angles.last!;for i in 1..<angles.count{gap=max(gap,angles[i]-angles[i-1])}
        guard gap<Double.pi else{return nil}
        let q=try C.geometry(path.pose(w.fraction)),r=path.rack(w.fraction),x=p.wheel==0 ? -0.849:0.849,t=tan(r),steer=p.wheel<2 ? -atan2(t,1-t*x/2.76):0,axis=q.car.right*cos(steer)-q.car.back*sin(steer)
        let axial=C.dot(axis,w.face.normal),radial=sqrt(max(0,1-axial*axial))
        // For ANY wheel spin phase some authentic ring vertex is <= half the
        // largest exact angular gap from the ideal radial support point.
        // The worst projected loss is therefore bounded by that ring's
        // minimum radius * cos(maxGap/2), including tiny source FP variation.
        let upper=w.normalGap+abs(axial)*maxAxialError+radial*(w.ringRadius-minRadius*cos(gap*0.5))+1e-9
        let disk=maxAxialError+abs(w.ringRadius-minRadius)+abs(maxRadius-w.ringRadius)+2*maxRadius*sin(gap*0.25)+1e-8
        let cert=field.stablePlaneDisk(w.face,x:w.point.x,z:w.point.z,radius:disk)
        return .init(count:angles.count,maxAngularGap:gap,normalGapUpper:upper,pointDiskRadius:disk,actualSourcePlaneCertified:cert,allPhasesIntersect:cert&&upper<=0)
    }
}
