import Foundation

/// New source-grounded GL and Metal projection receipt. Explicitly keep
/// original GL clip/frustum separate from Metal's 0...w depth convention.
struct CityAdvancedChaseProjection {
    let eye,target:SIMD3<Double>
    let fov,near,far,aspect:Double
    let drivingMode:CityChaseMode?
    let view,projection,clip:[SIMD4<Double>]
    let planes:[[Double]]
    init(eye:SIMD3<Double>,target:SIMD3<Double>,fov:Double,near:Double,far:Double,aspect:Double,
         drivingMode:CityChaseMode?=nil,view:[SIMD4<Double>],projection:[SIMD4<Double>],clip:[SIMD4<Double>],planes:[[Double]]) {
        self.eye=eye;self.target=target;self.fov=fov;self.near=near;self.far=far;self.aspect=aspect
        self.drivingMode=drivingMode;self.view=view;self.projection=projection;self.clip=clip;self.planes=planes
    }
    var glProjection:[SIMD4<Double>] {projection}
    var glClip:[SIMD4<Double>] {clip}
    var metalProjection:[SIMD4<Double>] {projection.map{SIMD4($0.x,$0.y,($0.z+$0.w)*0.5,$0.w)}}
    var metalClip:[SIMD4<Float>] {clip.map{SIMD4(Float($0.x),Float($0.y),Float(($0.z+$0.w)*0.5),Float($0.w))}}

    fileprivate static func make(eye:SIMD3<Double>,target:SIMD3<Double>,fov:Double,aspect:Double,targetX:Double=0.5,horizon:Double=0.5,drivingMode:CityChaseMode?=nil)throws->Self {
        func dot(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->Double{a.x*b.x+a.y*b.y+a.z*b.z}
        func cross(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->SIMD3<Double>{SIMD3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)}
        func unit(_ v:SIMD3<Double>)throws->SIMD3<Double>{
            let l=sqrt(dot(v,v));guard l.isFinite,l>1e-9 else{throw CityChaseError.invalidView};return v/l
        }
        let back=try unit(eye-target),right=try unit(cross(SIMD3(0,1,0),back)),up=cross(back,right)
        let view=[SIMD4(right.x,up.x,back.x,0),SIMD4(right.y,up.y,back.y,0),SIMD4(right.z,up.z,back.z,0),
                  SIMD4(-dot(right,eye),-dot(up,eye),-dot(back,eye),1)]
        let near=0.23,far=915.0
        // Original Three PerspectiveCamera.updateProjectionMatrix and
        // Matrix4.makePerspective (WebGL), no widened near/far or crop.
        let baseTop=near*tan((Double.pi/180)*0.5*fov),height=2*baseTop,width=aspect*height,baseLeft = -0.5*width
        let top=horizon==0.5 ? baseTop : baseTop-height*(0.5-horizon)
        let left=targetX==0.5 ? baseLeft : baseLeft+width*(0.5-targetX)
        let r=left+width,b=top-height
        let a=2*near/(r-left),y=2*near/(top-b),c = -(far+near)/(far-near),d = -2*far*near/(far-near)
        let projection=[SIMD4(a,0,0,0),SIMD4(0,y,0,0),SIMD4((r+left)/(r-left),(top+b)/(top-b),c,-1),SIMD4(0,0,d,0)]
        let clip=view.map{projection[0]*$0.x+projection[1]*$0.y+projection[2]*$0.z+projection[3]*$0.w}
        guard clip.allSatisfy({[$0.x,$0.y,$0.z,$0.w].allSatisfy(\.isFinite)}) else{throw CityChaseError.invalidView}
        // Three r187 Frustum.setFromProjectionMatrix: WebGL order right,
        // left, bottom, top, far, near. Not Metal depth planes.
        let sides:[(Int,Double)]=[(0,-1),(0,1),(1,1),(1,-1),(2,-1),(2,1)]
        var planes=[[Double]]()
        for (i,s) in sides{
            let raw=clip.map{$0.w+s*$0[i]},l=sqrt(raw[0]*raw[0]+raw[1]*raw[1]+raw[2]*raw[2])
            guard l.isFinite,l>1e-12 else{throw CityChaseError.invalidView}
            let reciprocal=1/l;planes.append(raw.map{$0*reciprocal})
        }
        return .init(eye:eye,target:target,fov:fov,near:near,far:far,aspect:aspect,drivingMode:drivingMode,view:view,projection:projection,clip:clip,planes:planes)
    }
}

/// Pure camera projection math has no accepted-pose, live frame or render
/// admission power. Actual production use must go through the typed owner.
enum CityAdvancedChaseMath {
    struct Result {
        let view:CityAdvancedChaseProjection
        let first:CityChaseRayReceipt,second:CityChaseRayReceipt?
        let boom,squeezed,terrainHeight:Double
        let terrainInput:CityTerrainVisualInput
    }
    static func validate(dt:Double,width:Int,height:Int,reach:Double,mode:CityChaseMode)throws {
        #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
        guard mode == .stockReducedNoOptics || mode == .stockReducedCloseNoOptics else{throw CityChaseError.unsupportedMode}
        #else
        guard mode == .stockReducedNoOptics else{throw CityChaseError.unsupportedMode}
        #endif
        guard (128...16384).contains(width),(128...16384).contains(height),dt.isFinite,(0...0.1).contains(dt),
              (0.4...2.6).contains(Double(width)/Double(height)),reach.isFinite,(292...464).contains(reach) else{throw CityChaseError.invalidView}
    }
    private static func smooth(_ a:Double,_ b:Double,_ x:Double)->Double {
        let t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)
    }
    static func project(world:CityAdvancedChaseWorld,x:Double,z:Double,bearing:Double,base:Double,grade:Double,
                        dt:Double,reset:Bool,priorBoom:Double?,width:Int,height:Int,reach:Double,tick:Int,shelters:CityShelterLedger?=nil,mode:CityChaseMode = .stockReducedNoOptics)throws->Result {
        try validate(dt:dt,width:width,height:height,reach:reach,mode:mode)
        #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
        let close=mode == .stockReducedCloseNoOptics
        #else
        let close=false
        #endif
        guard [bearing,base,grade].allSatisfy(\.isFinite),abs(grade)<=Double.pi/2,priorBoom.map({$0.isFinite && (0...7.53).contains($0)}) ?? true
        else{throw CityChaseError.invalidView}
        #if HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE
        let framing=NativeRideChaseProfile.cityCommon
        let aspect=Double(width)/Double(height),portrait=aspect<1,want=close ? (portrait ? 7.53:6.14)*0.84 : (portrait ? 7.53:framing.boom),eyeHeight=close ? (portrait ? 2.78:2.32) : (portrait ? 2.78:framing.eyeHeight)
        #else
        let aspect=Double(width)/Double(height),portrait=aspect<1,want=(portrait ? 7.53:6.14)*(close ? 0.84:1),eyeHeight=portrait ? 2.78:2.32
        #endif
        let sn=sin(bearing),cs=cos(bearing)
        let first=try world.boom(.init(x:x,z:z,sn:sn,cs:cs,y:base+1.12,rise:eyeHeight-grade*want-1.12,length:want),shelters:shelters)
        let length:Double
        if reset || priorBoom==nil{length=first.allowed}
        else {let a=1-exp(-5.6*dt);length=min(first.allowed,(1-a)*priorBoom!+a*first.allowed)}
        let squeezed=1-smooth(1.35,min(want,5.15),length)
        let rise=max(eyeHeight,2.4*squeezed)+squeezed*0.93-grade*length
        let second:CityChaseRayReceipt?,final:Double
        if squeezed>0{
            let hit=try world.boom(.init(x:x,z:z,sn:sn,cs:cs,y:base+1.12,rise:rise-1.12,length:length),shelters:shelters)
            second=hit;final=min(length,hit.allowed)
        }else{second=nil;final=length}
        let ex=x-final*sn,ez=z+final*cs,ground=try world.baseHeight(x:ex,z:ez)
        #if HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE
        guard let sharedAhead=framing.targetAhead(squeezed:squeezed)else{throw CityChaseError.invalidView}
        let eye=SIMD3(ex,max(ground+0.71,base+rise),ez),ahead=(close || portrait) ? 5-3.85*squeezed:sharedAhead
        var target=SIMD3(x+ahead*sn,base+((close || portrait) ? 0.91:framing.aimHeight)+ahead*grade,z-ahead*cs)
        #else
        let eye=SIMD3(ex,max(ground+0.71,base+rise),ez),ahead=5-3.85*squeezed
        var target=SIMD3(x+ahead*sn,base+0.91+ahead*grade,z-ahead*cs)
        #endif
        // The actual castle approach gaze from source view.js. Legacy
        // four-tile camera explicitly refused this whole branch.
        let court=abs(CityTileGrid.wrap(x-480))
        if court<65{
            let dz=CityTileGrid.wrap(z-480),arrival=smooth(76,200,dz)*(1-smooth(238,298,dz))
            let facing=smooth(0.38,0.97,cs)
            target.y+=1.74*arrival*facing*(1-smooth(14,65,court))
        }
        #if HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE
        let view=try CityAdvancedChaseProjection.make(eye:eye,target:target,fov:portrait ? 64:(close ? 53:framing.verticalFOV),aspect:aspect,drivingMode:mode)
        #else
        let view=try CityAdvancedChaseProjection.make(eye:eye,target:target,fov:portrait ? 64:53,aspect:aspect,drivingMode:mode)
        #endif
        let input=CityTerrainVisualInput(x:x,z:z,eye:[eye.x,eye.y,eye.z],planes:view.planes,reach:reach,width:width,height:height,tick:tick)
        try CityTerrainVisualContext.validate(input)
        return .init(view:view,first:first,second:second,boom:final,squeezed:squeezed,terrainHeight:ground,terrainInput:input)
    }
}

struct CityAdvancedChaseFrame {
    let id:UUID
    /// Immutable display ordering; neither tick nor Recover is a frame ID.
    let presentationIndex:UInt64
    let sourceContinuity:UUID
    let pose:CityAdvancedVehiclePoseBinding.Frame
    let view:CityAdvancedChaseProjection
    let width,height:Int
    let displaySeconds:Double
    /// Actual effective source cut, including the typed pose's warp reset.
    let resetView:Bool
    let first:CityChaseRayReceipt,second:CityChaseRayReceipt?
    let boom,squeezed,terrainHeight:Double
    let terrainInput:CityTerrainVisualInput
    fileprivate let owner:UUID,run:CityAdvancedVehiclePoseBinding.Run
}

/// Prospective single presentation owner on the actual accepted advanced
/// physical pose. No world/physical subscription, stage mutation or GPU.
@MainActor final class CityAdvancedChaseCamera {
    private weak var binding:CityAdvancedVehiclePoseBinding?
    private let world:CityAdvancedChaseWorld,owner=UUID()
    private let qualifiedShelters:Bool
    let initialSourceContinuity:UUID
    private(set) var currentSourceContinuity:UUID
    private var nextPresentation:UInt64=0
    private var current:CityAdvancedChaseFrame?,previous:CityAdvancedChaseFrame?,priorBoom:Double?
    private var lastDrivingMode:CityChaseMode?
    private var busy=false,retired=false,needsReset=true
    init(binding:CityAdvancedVehiclePoseBinding,world:CityAdvancedChaseWorld,qualifiedShelters:Bool=false){
        self.binding=binding;self.world=world;self.qualifiedShelters=qualifiedShelters
        let continuity=UUID();initialSourceContinuity=continuity;currentSourceContinuity=continuity
    }
    @discardableResult func sample(displaySeconds dt:Double,resetView:Bool,width:Int,height:Int,reach:Double,
                                   mode:CityChaseMode = .stockReducedNoOptics,
                                   poseRun:CityAdvancedVehiclePoseBinding.Run,garageYaw:Double?=nil,garageFitting:Bool=false,
                                   pose:(Double,Bool)throws->CityAdvancedVehiclePoseBinding.Frame?)throws->CityAdvancedChaseFrame? {
        guard !busy else{throw CityChaseError.nestedSample}
        guard !retired,let binding else{throw CityChaseError.retired}
        try CityAdvancedChaseMath.validate(dt:dt,width:width,height:height,reach:reach,mode:mode)
        if let garageYaw {guard garageYaw.isFinite,abs(garageYaw)<=Double.pi,dt==0,mode == .stockReducedNoOptics else{throw CityChaseError.invalidView}}
        if garageYaw==nil,let lastDrivingMode,lastDrivingMode != mode {guard resetView else{throw CityChaseError.resetRequired}}
        guard !needsReset || resetView else{throw CityChaseError.resetRequired}
        guard nextPresentation<UInt64.max else{throw CityChaseError.generationExhausted}
        busy=true;defer{busy=false}
        func abandonIfPoseAdvanced(){
            if let old=previous,(try? binding.withAccepted(old.pose,run:old.run,{_ in true}))==true{return}
            current=nil;needsReset=true;currentSourceContinuity=UUID()
        }
        let requested:CityAdvancedVehiclePoseBinding.Frame
        do{
            guard let next=try pose(dt,resetView) else{abandonIfPoseAdvanced();return nil}
            requested=next
        }catch{abandonIfPoseAdvanced();throw error}
        // The same accepted presentation token is never another camera
        // sample (even if tick/time/position changed in caller's code).
        if let old=previous,old.pose.id==requested.id{throw CityChaseError.duplicateSample}
        do{
            guard let next=try binding.withAccepted(requested,run:poseRun,{actual -> CityAdvancedChaseFrame in
                let p=actual.snapshot.pose,b=p.body
                let ordinary = !b.airborne && p.tumbleRoll==0 && p.tumblePitch==0 && p.bankRate==0 && p.endRate==0
                let qualified=p.terrainFlight.map{CityTerrainCrestFlight.enabled && CityTerrainCrestFlight.valid($0,b,time:p.time) && CityTerrainCrestFlight.supportedRoll(p.tumbleRoll,p.bankRate,p.tumblePitch,p.endRate)} ?? false
                guard b.loose==0,ordinary || qualified,garageYaw==nil || ordinary else{throw CityChaseError.unsupportedMode}
                // Source reset/warp must be a property of the actual
                // accepted advanced pose. Do not silently fake camera-only
                // reset if the pose's own source history was not reset.
                guard requested.displaySeconds==dt else{throw CityChaseError.invalidView}
                guard !resetView || requested.didReset else{throw CityChaseError.resetRequired}
                let a:CityAdvancedChaseMath.Result
                if let yaw=garageYaw {
                    a=try CityAdvancedChaseMath.garage(world:world,x:b.x,z:b.z,bearing:actual.sceneBearing+yaw,base:actual.verticalBase,width:width,height:height,reach:reach,tick:actual.snapshot.ticks,fitting:garageFitting)
                }else{
                    a=try CityAdvancedChaseMath.project(world:world,x:b.x,z:b.z,bearing:actual.sceneBearing,base:actual.verticalBase,grade:p.grade,
                        dt:dt,reset:requested.didReset,priorBoom:priorBoom,width:width,height:height,reach:reach,tick:actual.snapshot.ticks,shelters:qualifiedShelters ? actual.snapshot.streetHistory.shelters:nil,mode:mode)
                }
                return .init(id:UUID(),presentationIndex:nextPresentation,sourceContinuity:currentSourceContinuity,pose:requested,view:a.view,width:width,height:height,displaySeconds:dt,resetView:requested.didReset,
                             first:a.first,second:a.second,boom:a.boom,squeezed:a.squeezed,terrainHeight:a.terrainHeight,
                             terrainInput:a.terrainInput,owner:owner,run:poseRun)
            })else{throw CityChaseError.stalePose}
            nextPresentation+=1;current=next;previous=next;if garageYaw==nil{priorBoom=next.boom;lastDrivingMode=mode};needsReset=false
            return next
        }catch{current=nil;needsReset=true;currentSourceContinuity=UUID();throw error}
    }
    func withAccepted<T>(_ frame:CityAdvancedChaseFrame,_ body:(CityAdvancedChaseFrame)throws->T)throws->T? {
        guard !busy else{throw CityChaseError.nestedSample}
        guard !retired,!needsReset,let binding,let current,current.id==frame.id,frame.owner==owner else{return nil}
        busy=true;defer{busy=false}
        return try binding.withAccepted(frame.pose,run:frame.run){_ in try body(current)}
    }
    /// Explicit Stage epoch invalidation (pause/focus/reselected mode) is
    /// still mandatory. Do not erase boom history merely because no frame
    /// may currently submit. Actual warp/source reset settles it on sample.
    func invalidateFrame()throws {
        guard !busy else{throw CityChaseError.nestedSample}
        current=nil
    }
    func retire()throws{
        guard !busy else{throw CityChaseError.nestedSample}
        retired=true;current=nil;previous=nil;priorBoom=nil;lastDrivingMode=nil;binding=nil
    }
}


extension CityAdvancedChaseMath {
    /// Explicit cosmetic camera, same original projection and obstacle/terrain
    /// solver; look at the frozen car, not a forward road target. Driving
    /// smoothing history is not overwritten by this branch.
    static func garage(world:CityAdvancedChaseWorld,x:Double,z:Double,bearing:Double,base:Double,width:Int,height:Int,
                       reach:Double,tick:Int,fitting:Bool=false)throws->Result {
        try validate(dt:0,width:width,height:height,reach:reach,mode:.stockReducedNoOptics)
        guard [x,z,bearing,base].allSatisfy(\.isFinite) else{throw CityChaseError.invalidView}
        let aspect=Double(width)/Double(height),portrait=aspect<1
        #if HIGHWAY_NATIVE_ORIGINAL_GARAGE
        let lens=OriginalGarageLayout.lens(aspect:aspect,fitting:fitting)
        let want=lens?.arm ?? (portrait ? 7.53:6.14),eyeHeight=lens?.height ?? (portrait ? 2.78:2.32)
        let turn=bearing+(lens?.sourceAngle ?? 0)
        #else
        let want=portrait ? 7.53:6.14,eyeHeight=portrait ? 2.78:2.32
        let turn=bearing
        #endif
        let sn=sin(turn),cs=cos(turn)
        let first=try world.boom(.init(x:x,z:z,sn:sn,cs:cs,y:base+1.12,rise:eyeHeight-1.12,length:want))
        let length=first.allowed
        let squeezed=1-smooth(1.35,min(want,5.15),length)
        let rise=max(eyeHeight,2.4*squeezed)+squeezed*0.93
        let second:CityChaseRayReceipt?,final:Double
        if squeezed>0 {
            let hit=try world.boom(.init(x:x,z:z,sn:sn,cs:cs,y:base+1.12,rise:rise-1.12,length:length))
            second=hit;final=min(length,hit.allowed)
        }else{second=nil;final=length}
        let ex=x-final*sn,ez=z+final*cs,ground=try world.baseHeight(x:ex,z:ez)
        let eye=SIMD3(ex,max(ground+0.71,base+rise),ez),target=SIMD3(x,base+0.91,z)
        #if HIGHWAY_NATIVE_ORIGINAL_GARAGE
        let view:CityAdvancedChaseProjection
        if let lens,abs(final-want)<1e-8,abs(eye.y-(base+eyeHeight))<1e-8 {
            // Original Web source showroom camera is horizontal with actual
            // source lens and asymmetric view offset. Only use when City's
            // actual boom/terrain clears the original exact mount.
            view=try CityAdvancedChaseProjection.make(eye:eye,target:SIMD3(x,eye.y,z),fov:lens.fov,aspect:aspect,targetX:lens.targetX,horizon:lens.horizon)
        }else{
            // Source showroom has no City obstacles. Keep the existing actual
            // safe terrain/solid response instead of claiming exact showroom.
            view=try CityAdvancedChaseProjection.make(eye:eye,target:target,fov:portrait ? 64:53,aspect:aspect)
        }
        #else
        let view=try CityAdvancedChaseProjection.make(eye:eye,target:target,fov:portrait ? 64:53,aspect:aspect)
        #endif
        let input=CityTerrainVisualInput(x:x,z:z,eye:[eye.x,eye.y,eye.z],planes:view.planes,reach:reach,width:width,height:height,tick:tick)
        try CityTerrainVisualContext.validate(input)
        return .init(view:view,first:first,second:second,boom:final,squeezed:squeezed,terrainHeight:ground,terrainInput:input)
    }
}
