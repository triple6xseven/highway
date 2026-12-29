import Foundation

/// Cosmetic peer pose owner only. No local travel, game score, collision,
/// source weather or race clock effects are possible through this value.
struct NativeCityRemoteSeat {
    let seat:Int
    init(seat:Int){self.seat=seat}
    private(set) var pose=NativeCityWirePose()
    private var previous:NativeCityPosePacket?
    private(set) var lastReceived:Double?
    private var lead=0.0,haloID:Int64=0,haloUntil=0.0,tread:Int64=0
    private(set) var distanceTravelled=0.0
    private(set) var gap:Double?
    var seq:Int64?{previous?.seq}
    var warp:Int64?{previous?.warp}
    private func distance(_ a:NativeCityWirePose,_ b:NativeCityWirePose)->Double{
        hypot(NativeCityWirePose.wrap(a.x-b.x),NativeCityWirePose.wrap(a.z-b.z))
    }
    @discardableResult mutating func receive(_ p:NativeCityPosePacket,now:Double,motionRTTms:Double,away:Bool=false)->Bool{
        guard p.seat==seat,now.isFinite,now>=0,motionRTTms.isFinite,motionRTTms>=0,
              lastReceived.map({now >= $0}) ?? true,previous.map({p.seq>$0.seq}) ?? true else{return false}
        if previous==nil || previous?.warp != p.warp || distance(pose,p.pose)>48{pose=p.pose}
        lead=NativeCityWirePose.clamp(motionRTTms*0.0005,0,0.085)
        if !away {
            if let h=p.halo,h>=1025,h<=Int64(Int32.max)*1024+900 {
                let id=h/1024,left=h%1024
                if left>0,left<=900,id>=haloID {
                    if id==haloID{haloUntil=min(haloUntil,now+Double(left))}
                    else{haloID=id;haloUntil=now+Double(left)}
                }
            }
            if let t=p.tread,(-800...800).contains(t),t != 0,p.pose.brake>=0.45,p.pose.airY<=0.05,abs(p.pose.tumbleRoll)<=1.1,abs(p.pose.tumblePitch)<=1.1,hypot(p.pose.mx,p.pose.mz)<=8.5{tread=t}
            else{tread=0}
        }else{tread=0}
        previous=p;lastReceived=now;return true
    }
    var speed:Double{hypot(pose.mx,pose.mz)}
    func recoveryFX(now:Double)->Double {
        guard let lastReceived,now.isFinite,now>=lastReceived,haloID>0 else{return 0}
        return min(900,max(0,haloUntil-now))*0.001
    }
    func wheelCue(now:Double,away:Bool)->Double {
        guard !away,let lastReceived,now.isFinite,now>=lastReceived,now-lastReceived<=570 else{return 0}
        return Double(tread)*0.1
    }
    @discardableResult mutating func step(dt:Double,now:Double,local:NativeCityWirePose)->Bool{
        guard let b=previous?.pose,let lastReceived,dt.isFinite,(0...0.1).contains(dt),now.isFinite,now>=lastReceived else{return false}
        let age=0.001*(now-lastReceived),t=NativeCityWirePose.clamp(age+lead,0,0.145)
        let advance=age<0.13 ? min(dt,0.065):0,m=1-exp(-min(0.1,dt)*21)
        let x=pose.x+advance*pose.mx,z=pose.z+advance*pose.mz
        pose.x=NativeCityWirePose.wrap(x+m*NativeCityWirePose.wrap(b.x+t*b.mx-x))
        pose.z=NativeCityWirePose.wrap(z+m*NativeCityWirePose.wrap(b.z+t*b.mz-z))
        func ang(_ a:Double,_ b:Double)->Double{NativeCityWirePose.angle(a+m*NativeCityWirePose.angle(b-a))}
        func mix(_ a:Double,_ b:Double)->Double{a+m*(b-a)}
        pose.azimuth=ang(pose.azimuth,b.azimuth);pose.slip=ang(pose.slip,b.slip)
        pose.altitude=mix(pose.altitude,b.altitude);pose.mx=mix(pose.mx,b.mx);pose.mz=mix(pose.mz,b.mz)
        pose.steer=mix(pose.steer,b.steer);pose.pitch=mix(pose.pitch,b.pitch);pose.roll=mix(pose.roll,b.roll)
        pose.airPitch=mix(pose.airPitch,b.airPitch);pose.airY=mix(pose.airY,b.airY);pose.strut=mix(pose.strut,b.strut);pose.airV=mix(pose.airV,b.airV)
        pose.brake=mix(pose.brake,b.brake);pose.nitro=mix(pose.nitro,b.nitro);pose.impact=mix(pose.impact,b.impact);pose.afterglow=mix(pose.afterglow,b.afterglow)
        if pose.tumbleRoll != 0 || b.tumbleRoll != 0{pose.tumbleRoll=ang(pose.tumbleRoll,b.tumbleRoll)}
        if pose.tumblePitch != 0 || b.tumblePitch != 0{pose.tumblePitch=ang(pose.tumblePitch,b.tumblePitch)}
        pose.adrenaline=b.adrenaline
        distanceTravelled+=speed*dt;gap=distance(pose,local)
        return true
    }
}
