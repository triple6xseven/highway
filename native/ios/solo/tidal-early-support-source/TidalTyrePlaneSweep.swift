import Foundation

/// Offline first-support candidate for an actual source physical tyre or
/// exact stock rubber rotating envelope. Sweeps the *specified* interpolated
/// source pose against actual source indexed upward floor triangles. Does
/// not synthesize landing, change the normal owner or assume an analytic
/// road is a triangle. Unknown competing surfaces always remain explicit.
struct TidalTyrePlaneSweep {
    typealias V=TidalAirborneBoxContact.V
    typealias C=TidalAirborneBoxContact
    typealias Plane=TidalWorldSurface.SupportPlane
    typealias G=TidalFiniteSupportGJK
    enum Failure:Error,Equatable {case invalidInput,missingSourcePlane,uncertain}
    enum Shape:String {case sourcePhysicalCylinder,stockRubberOrbit}
    struct Ring:Equatable,Hashable {let axial,radius:Double}
    struct Profile {
        let wheel:Int,shape:Shape,center:V,rings:[Ring]
        static let source=PassSuspensionData.profiles[31]
        static func physical(_ i:Int)throws->Profile {
            guard (0..<4).contains(i)else{throw Failure.invalidInput}
            let side=i&1 != 0 ? 1.0:-1.0,axle=source.wheelbase*((i<2 ? 1.0:0)-source.frontWeight),r=StockPassData.profiles[31].radius,h=0.31*r
            return .init(wheel:i,shape:.sourcePhysicalCylinder,center:.init(side*source.track*0.5,r,-axle),rings:[.init(axial:-h,radius:r),.init(axial:h,radius:r)])
        }
        static func rubber(_ i:Int,mesh:TidalStockGeometryWitness)throws->Profile {
            guard (0..<4).contains(i)else{throw Failure.invalidInput}
            // Actual neutral authored stock wheel centers from the pinned
            // ZxcNativeWheelRack and TidalLivePresentation. Revolve only
            // authentic outer rubber vertex rings: conservative over wheel
            // spin phase, NOT a reconstruction of actual displayed spin.
            let x=(i&1 != 0 ? 1.0:-1.0)*(i<2 ? 0.849:0.87),z=i<2 ? -1.38:1.38,c=V(x,0.339,z)
            let rings=Set(mesh.wheels[i].filter(\.trim).compactMap{v -> Ring? in
                let q=v.local-c,r=hypot(q.y,q.z);return .init(axial:q.x,radius:r)
            }).sorted{if $0.axial==$1.axial{return $0.radius<$1.radius};return $0.axial<$1.axial}
            guard !rings.isEmpty,rings.allSatisfy({abs($0.axial)<0.25&&$0.radius<0.36}),rings.contains(where:{abs($0.radius-0.338)<1e-6})else{throw Failure.invalidInput}
            return .init(wheel:i,shape:.stockRubberOrbit,center:c,rings:rings)
        }
    }
    struct Path {
        let before,after:C.Pose,beforeRack,afterRack:Double
        func pose(_ t:Double)->C.Pose{t==0 ? before:t==1 ? after:C.interpolate(before,after,t)}
        func rack(_ t:Double)->Double{beforeRack+(afterRack-beforeRack)*t}
        var angleTravel:Double{
            func d(_ a:Double,_ b:Double)->Double{abs(atan2(sin(b-a),cos(b-a)))}
            let yaw=d(before.azimuth,after.azimuth),pitch=abs(after.pitch-before.pitch),bank=abs(after.bank-before.bank),roll=d(before.rigidRoll,after.rigidRoll)
            // Source Ackermann derivative is bounded by 3.0 over the source
            // rack lock; our actual centered tape rack changes are tiny.
            return yaw+pitch+bank+roll+3*abs(afterRack-beforeRack)
        }
        var movementBound:Double{C.norm(after.origin-before.origin)+4*angleTravel}
        func projectedBound(_ axis:V,_ width:Double)->Double{(abs(C.dot(after.origin-before.origin,axis))+4*angleTravel)*width*0.5}
    }
    enum WitnessKind:String {case normalSupport,volumeIntersection}
    struct Witness {
        let witnessKind:WitnessKind
        let wheel:Int,shape:Shape,face:Plane,fraction:Double,point:V,normalGap,verticalGap,sourceHeight,ringRadius,ringAxial:Double
    }
    enum FaceStatus {case clear,retained(Witness),crossing(clearUntil:Double,touchBy:Double,witness:Witness,localPlaneCertified:Bool),uncertain(Double)}
    struct Analysis {
        let faceCount,clearFaces,uncertainFaces:Int,roadPossible:Bool
        let retained:[Witness],crossings:[(Double,Double,Witness,Bool)],firstUncertain:Double?
        var earliest: (Double,Double,Witness,Bool)?{crossings.min(by:{$0.1<$1.1})}
    }
    private struct Wheel {let center,axis:V,rings:[Ring]
        func feature(_ n:V)->(V,Ring){
            let axial=C.dot(axis,n),radial=n-axis*axial,m=C.norm(radial),q=m>1e-12 ? radial/m:V.zero
            var best=rings[0],value=Double.infinity
            for ring in rings{let v=ring.axial*axial-ring.radius*m;if v<value{best=ring;value=v}}
            return (center+axis*best.axial-q*best.radius,best)
        }
        func support(_ n:V)->V{feature(n).0}
    }
    private func wheel(_ profile:Profile,_ path:Path,_ t:Double)throws->Wheel {
        let pose=path.pose(t),g=try C.geometry(pose),a=g.car,root=g.com-a.up*PassSuspensionData.profiles[31].cgHeight,rack=path.rack(t)
        guard rack.isFinite,abs(rack)<=0.8552113334772214+1e-12 else{throw Failure.invalidInput}
        // Source Ackermann steering axes, same x signs as stock front rack.
        let x=profile.wheel==0 ? -0.849:0.849,turn=tan(rack),steer=profile.wheel<2 ? -atan2(turn,1-turn*x/2.76):0
        let axis=a.right*cos(steer)-a.back*sin(steer)
        return .init(center:root+a.right*profile.center.x+a.up*profile.center.y+a.back*profile.center.z,axis:axis,rings:profile.rings)
    }
    private func witness(_ wheel:Wheel,_ profile:Profile,_ t:Double,_ face:Plane,_ field:TidalWorldSurface)throws->Witness?{
        let (p,ring)=wheel.feature(face.normal),g=C.dot(p-face.a,face.normal)
        guard g<=1e-10,ring.radius>=0.30,let f=field.contact(x:p.x,z:p.z),f.kind != .road,
              let selected=field.sourceSupportPlane(x:p.x,z:p.z),selected.normal==face.normal,
              abs(selected.y(x:p.x,z:p.z)-face.y(x:p.x,z:p.z))<1e-8 else{return nil}
        let gap=p.y-f.height
        guard abs(g-gap*f.normal.y)<1e-8,gap<=1e-9 else{return nil}
        return .init(witnessKind:.normalSupport,wheel:profile.wheel,shape:profile.shape,face:selected,fraction:t,point:p,normalGap:g,verticalGap:gap,sourceHeight:f.height,ringRadius:ring.radius,ringAxial:ring.axial)
    }
    private func convexProbe(_ w:Wheel,_ f:Plane)->G.Result {
        let low=min(f.a.y,f.b.y,f.c.y,w.support(.init(0,1,0)).y)-4
        return G.probe(wheel:.init(maximum:{w.support(-$0)}),terrain:.init(top:f.vertices,bottom:low),seed:w.center-(f.a+f.b+f.c)/3)
    }
    private func intersectionWitness(_ w:Wheel,_ p:Profile,_ t:Double,_ f:Plane,_ field:TidalWorldSurface)throws->Witness? {
        if let h=try witness(w,p,t,f,field){return h}
        guard case let .intersection(point,_,residual)=convexProbe(w,f),residual<=1e-8,
              let native=field.contact(x:point.x,z:point.z),native.kind != .road,
              let chosen=field.sourceSupportPlane(x:point.x,z:point.z),native.height>=f.y(x:point.x,z:point.z)-1e-7,
              point.y<native.height-1e-9 else{return nil}
        let vertical=point.y-native.height
        return .init(witnessKind:.volumeIntersection,wheel:p.wheel,shape:p.shape,face:chosen,fraction:t,point:point,normalGap:vertical*native.normal.y,verticalGap:vertical,sourceHeight:native.height,ringRadius:0,ringAxial:0)
    }
    /// A finite triangle cannot touch if min support against its plane OR
    /// any outside XZ edge of its vertical prism is separating. The bound is
    /// conservative across all rotating tyre points for the whole interval.
    /// Potential edge/road or competing-face contact without a confirmed
    /// source-selected plane support stays uncertain, not cleared.
    private func axes(_ f:Plane)->[(V,V)] {
        let q=f.vertices,center=(f.a+f.b+f.c)/3
        var result=[(f.normal,f.a)]
        for i in 0..<3{let a=q[i],b=q[(i+1)%3],d=b-a,n0=V(d.z,0,-d.x),m=C.norm(n0);if m>1e-10{let n=n0/m;result.append((C.dot(center-a,n)>0 ? -n:n,a))}}
        return result
    }
    private func sweepFace(_ f:Plane,_ profile:Profile,_ path:Path,_ field:TidalWorldSurface)throws->FaceStatus {
        let a=try wheel(profile,path,0)
        if let h=try intersectionWitness(a,profile,0,f,field){return .retained(h)}
        let normals=axes(f);var firstPossible:Double?,actual:(Double,Witness)?,work=0,exhausted=false
        func search(_ l:Double,_ h:Double)throws {
            if actual != nil||exhausted{return};work+=1;if work>1024{exhausted=true;if firstPossible==nil{firstPossible=l};return}
            let mid=(l+h)*0.5,w=try wheel(profile,path,mid)
            for(n,p) in normals{
                let gap=C.dot(w.support(n)-p,n)
                if gap>path.projectedBound(n,h-l)+1e-9{return}
            }
            if case let .separated(n,gap)=convexProbe(w,f),gap>path.projectedBound(n,h-l)+1e-9{return}
            if h-l<=1e-6 {
                if firstPossible==nil{firstPossible=l}
                if let hit=try intersectionWitness(w,profile,mid,f,field){actual=(mid,hit);return}
                let e=try wheel(profile,path,h)
                if let hit=try intersectionWitness(e,profile,h,f,field){actual=(h,hit)}
                return
            }
            try search(l,mid);try search(mid,h)
        }
        try search(0,1)
        if let l=firstPossible,let (h,w)=actual,h-l<=1e-5{
            let radius=path.movementBound*(h-l)+1e-8,cert=field.stablePlaneDisk(w.face,x:w.point.x,z:w.point.z,radius:radius)
            return .crossing(clearUntil:l,touchBy:h,witness:w,localPlaneCertified:cert)
        }
        if let l=firstPossible{return .uncertain(l)}
        return exhausted ? .uncertain(0):.clear
    }
    func analyze(profile p:Profile,path:Path,field:TidalWorldSurface)throws->Analysis {
        guard path.movementBound<=2,path.angleTravel<=0.2,p.rings.count<=2048 else{throw Failure.invalidInput}
        let mid=try wheel(p,path,0.5),radius=0.65+path.movementBound*0.5
        let faces=field.supportCandidates(x:mid.center.x,z:mid.center.z,radius:radius),road=field.roadCouldOverride(x:mid.center.x,z:mid.center.z,radius:radius)
        guard !faces.isEmpty,faces.count<=256 else{throw Failure.missingSourcePlane}
        var clear=0,uncertain=0,first:Double?,retained=[Witness](),crossings=[(Double,Double,Witness,Bool)]()
        for f in faces{switch try sweepFace(f,p,path,field){case .clear:clear+=1;case .retained(let h):retained.append(h);case .crossing(let l,let u,let h,let cert):crossings.append((l,u,h,cert));case .uncertain(let t):uncertain+=1;first=min(first ?? t,t)}}
        return .init(faceCount:faces.count,clearFaces:clear,uncertainFaces:uncertain,roadPossible:road,retained:retained,crossings:crossings,firstUncertain:first)
    }
    struct Endpoint {let witnesses:[Witness],uncertainFaces:Int,roadPossible:Bool,faceCount:Int}
    func endpoint(profile p:Profile,path:Path,t:Double,field:TidalWorldSurface)throws->Endpoint {
        let w=try wheel(p,path,t),faces=field.supportCandidates(x:w.center.x,z:w.center.z,radius:0.65),road=field.roadCouldOverride(x:w.center.x,z:w.center.z,radius:0.65)
        var hits=[Witness](),unknown=0
        for f in faces{
            if axes(f).contains(where:{C.dot(w.support($0.0)-$0.1,$0.0)>1e-9}){continue}
            if case .separated=convexProbe(w,f){continue}
            if let h=try intersectionWitness(w,p,t,f,field){hits.append(h)}else{unknown+=1}
        }
        return .init(witnesses:hits,uncertainFaces:unknown,roadPossible:road,faceCount:faces.count)
    }
    func normalGap(profile p:Profile,path:Path,t:Double,face f:Plane)throws->Double{let w=try wheel(p,path,t);return C.dot(w.support(f.normal)-f.a,f.normal)}
    /// Exact normal-relative support of one real source-selected triangle at
    /// a pose. Candidate source face IDs discovered from original index;
    /// no substitute centre-height plane. Useful for genuine retained or
    /// penetration witness and checking source centre gate.
    func witnesses(profile p:Profile,path:Path,t:Double,field:TidalWorldSurface)throws->[Witness]{
        let w=try wheel(p,path,t);let faces=field.supportCandidates(x:w.center.x,z:w.center.z,radius:0.65)
        return try faces.compactMap{try intersectionWitness(w,p,t,$0,field)}
    }
}
