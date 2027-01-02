import Foundation

/// Only the exact original ordinary stock ZXC reduced-motion Chase with
/// disabled fisheye, no glance/rear/cinematic, non-ridge grounded pose.
/// No claim for these rejected alternate mounts or optical paths.
enum CityChaseMode:Equatable {
    case stockReducedNoOptics,normalMotion,wideFisheye,classicFisheye,rearOrGlance,cockpitOrBonnet,ridgeOrCinematic
    #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
    case stockReducedCloseNoOptics
    #endif
}
struct CityChaseProjection {
    let eye,target:SIMD3<Double>
    let fov,near,far,aspect:Double
    let view,projection,clip:[SIMD4<Double>]
    var metalClip:[SIMD4<Float>] {clip.map{SIMD4(Float($0.x),Float($0.y),Float($0.z),Float($0.w))}}
    fileprivate static func make(eye:SIMD3<Double>,target:SIMD3<Double>,fov:Double,aspect:Double)throws->Self {
        func dot(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->Double{a.x*b.x+a.y*b.y+a.z*b.z}
        func cross(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->SIMD3<Double>{SIMD3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)}
        func unit(_ v:SIMD3<Double>)throws->SIMD3<Double>{let l=sqrt(dot(v,v));guard l.isFinite,l>1e-9 else{throw CityChaseError.invalidView};return v/l}
        // THREE.PerspectiveCamera.lookAt, world vertical up. Original
        // rotateZ(0) is identity in reduced motion; convert GL z only.
        let back=try unit(eye-target),right=try unit(cross(SIMD3(0,1,0),back)),up=cross(back,right)
        let view=[SIMD4(right.x,up.x,back.x,0),SIMD4(right.y,up.y,back.y,0),SIMD4(right.z,up.z,back.z,0),SIMD4(-dot(right,eye),-dot(up,eye),-dot(back,eye),1)]
        let near=0.23,far=915.0,half=tan(fov*Double.pi/360),depth=far/(near-far)
        let projection=[SIMD4(1/(aspect*half),0,0,0),SIMD4(0,1/half,0,0),SIMD4(0,0,depth,-1),SIMD4(0,0,near*depth,0)]
        let clip=view.map{projection[0]*$0.x+projection[1]*$0.y+projection[2]*$0.z+projection[3]*$0.w}
        guard clip.allSatisfy({[$0.x,$0.y,$0.z,$0.w].allSatisfy(\.isFinite)}) else{throw CityChaseError.invalidView}
        return .init(eye:eye,target:target,fov:fov,near:near,far:far,aspect:aspect,view:view,projection:projection,clip:clip)
    }
}
struct CityChaseFrame {
    let pose:CityVehiclePoseFrame
    let view:CityChaseProjection
    let width,height:Int
    let first:CityChaseRayReceipt
    let second:CityChaseRayReceipt?
    let boom,squeezed,terrainHeight:Double
    let tileIDs:[Int]
    fileprivate let owner:UUID,generation:UInt64
    fileprivate let world:UUID
}

/// Only the *remaining* original camera boom history. Reuse already
/// verified committed pose sceneBearing/verticalBase and source display
/// sample timing. No duplicate yaw/base spring, pose/clock/physics owner,
/// terrain interpolation or network authority. No sampling from encoding.
@MainActor final class CityChaseCamera {
    private weak var binding:CityVehiclePoseBinding?
    private var world:CityChaseWorld
    private let owner=UUID()
    private var generation:UInt64=0
    private var current:CityChaseFrame?
    private var priorBoom:Double?
    private var previousPose:CityVehiclePoseFrame?
    private var sampling=false,reading=false,retired=false,needsReset=true
    init(binding:CityVehiclePoseBinding,world:CityChaseWorld)throws {
        guard world.accepted else{throw CityChaseError.staleWorld};self.binding=binding;self.world=world
    }
    private static func smooth(_ a:Double,_ b:Double,_ x:Double)->Double {let t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
    /// New *authenticated current* window from the same existing cache.
    /// Preserve source boom across valid cache changes. Old frame cannot
    /// be submitted under a new revision or a foreign cache owner.
    func replaceWorld(_ next:CityChaseWorld)throws {
        guard !sampling,!reading else{throw CityChaseError.nestedSample};guard !retired else{throw CityChaseError.retired}
        guard next.accepted,next.cacheIdentity==world.cacheIdentity else{throw CityChaseError.staleWorld}
        if next.identity != world.identity {world=next;current=nil}
    }
    /// Orchestrate EXACTLY ONE existing pose-owner presentation sample. Pass
    /// the identical dt/reset to the stage's genuine reduced pose sampling
    /// closure; never substitute physics time for display time. The first
    /// view requires a real explicit cut/reselected Chase, as does recovery
    /// after a pose was sampled but the bounded camera query failed.
    @discardableResult func sample(displaySeconds dt:Double,resetView:Bool,width:Int,height:Int,mode:CityChaseMode = .stockReducedNoOptics,
                                  pose:(Double,Bool)throws->CityVehiclePoseFrame?)throws->CityChaseFrame? {
        guard !sampling,!reading else{throw CityChaseError.nestedSample}
        guard !retired,let binding else{throw CityChaseError.retired}
        guard mode == .stockReducedNoOptics else{throw CityChaseError.unsupportedMode}
        guard (128...16_384).contains(width),(128...16_384).contains(height),dt.isFinite,(0...0.1).contains(dt)else{throw CityChaseError.invalidView}
        let aspect=Double(width)/Double(height)
        guard (0.4...2.6).contains(aspect)else{throw CityChaseError.invalidView}
        guard world.accepted else{throw CityChaseError.staleWorld}
        guard !needsReset || resetView else{throw CityChaseError.resetRequired}
        guard generation<UInt64.max else{throw CityChaseError.generationExhausted}
        sampling=true;defer{sampling=false}
        // A stage callback can refuse before sampling, or report failure
        // after advancing the real presentation generation. Distinguish the
        // latter by the existing pose admission, never by a guessed tick.
        func abandonIfPoseAdvanced() {
            if let old=previousPose,(try? binding.withAccepted(old,{_ in true}))==true{return}
            current=nil;needsReset=true
        }
        let requested:CityVehiclePoseFrame
        do {
            guard let accepted=try pose(dt,resetView)else{abandonIfPoseAdvanced();return nil}
            requested=accepted
        }catch {abandonIfPoseAdvanced();throw error}
        // Same immutable pose token is not another display sample. Do not
        // use repeated callbacks, GPU attempts or a paused redraw to advance
        // the camera twice. A new accepted generation may share a phys tick.
        if let old=previousPose,try binding.withAccepted(old,{_ in true})==true{throw CityChaseError.duplicateSample}
        do {
            guard let next=try binding.withAccepted(requested,{actual -> CityChaseFrame in
                let p=actual.snapshot.pose,b=p.body
                guard !b.airborne,b.loose==0,p.tumbleRoll==0,p.tumblePitch==0,p.bankRate==0,p.endRate==0,
                      abs(CityTileGrid.wrap(b.x-480))>=65 else{throw CityChaseError.unsupportedMode}
                let bearing=actual.sceneBearing,base=actual.verticalBase,sn=sin(bearing),cs=cos(bearing)
                guard bearing.isFinite,base.isFinite,p.grade.isFinite else{throw CityChaseError.invalidView}
                let portrait=aspect<1,want=portrait ? 7.53:6.14,heightAbove=portrait ? 2.78:2.32,grade=p.grade
                let first=try world.boom(.init(x:b.x,z:b.z,sn:sn,cs:cs,y:base+1.12,rise:heightAbove-grade*want-1.12,length:want))
                let length:Double
                if resetView || priorBoom==nil{length=first.allowed}
                else {
                    let f=1-exp(-5.6*dt),old=priorBoom!
                    length=min(first.allowed,(1-f)*old+f*first.allowed)
                }
                let squeeze=1-Self.smooth(1.35,min(want,5.15),length),rise=max(heightAbove,2.4*squeeze)+squeeze*0.93-grade*length
                let second:CityChaseRayReceipt?,final:Double
                if squeeze>0 {
                    let test=try world.boom(.init(x:b.x,z:b.z,sn:sn,cs:cs,y:base+1.12,rise:rise-1.12,length:length));second=test;final=min(length,test.allowed)
                }else{second=nil;final=length}
                let x=b.x-final*sn,z=b.z+final*cs,ground=try world.baseHeight(x:x,z:z)
                let eye=SIMD3(x,max(ground+0.71,base+rise),z),ahead=5-3.85*squeeze
                let target=SIMD3(b.x+ahead*sn,base+0.91+ahead*grade,b.z-ahead*cs)
                let view=try CityChaseProjection.make(eye:eye,target:target,fov:portrait ? 64:53,aspect:aspect)
                return .init(pose:actual,view:view,width:width,height:height,first:first,second:second,boom:final,squeezed:squeeze,terrainHeight:ground,tileIDs:world.tileIDs,owner:owner,generation:generation+1,world:world.identity)
            })else{throw CityChaseError.stalePose}
            generation+=1;priorBoom=next.boom;previousPose=next.pose;current=next;needsReset=false
            return next
        }catch {
            // The pose sample may already have advanced presentation (not
            // physics). Never continue boom history through a missing camera
            // interval or publish an old camera as a current valid frame.
            current=nil;needsReset=true;throw error
        }
    }
    func withAccepted<T>(_ frame:CityChaseFrame,_ body:(CityChaseFrame)throws->T)throws->T? {
        guard !sampling,!reading else{throw CityChaseError.nestedSample}
        guard !retired,!needsReset,let binding,let current,current.generation==generation,frame.generation==generation,frame.owner==owner,
              frame.world==world.identity,world.accepted else{return nil}
        reading=true;defer{reading=false}
        return try binding.withAccepted(frame.pose){_ in try body(current)}
    }
    /// Enclosing stage epoch still governs same-tick pause/resume. Do not
    /// turn camera invalidation into a gameplay cut or erase boom history.
    func invalidateFrame()throws {
        guard !sampling,!reading else{throw CityChaseError.nestedSample};current=nil
    }
    func retire()throws {
        guard !sampling,!reading else{throw CityChaseError.nestedSample};retired=true;current=nil;binding=nil
    }
}
