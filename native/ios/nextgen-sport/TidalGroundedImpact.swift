import Foundation

/// New convex hull geometry supplies contact pressure bounds. The source
/// City wall response's stock mass, inertia, bounce, tangential response,
/// suspension rates and tipping gates are retained. Unlike the separately
/// qualified old rounded tower solver, this is a convex upright pilot.
struct TidalGroundedImpact {
    struct Result {let mx,mz,rate,rollRate,pitchRate,speed:Double}
    private static let setup=PassSuspensionData.profiles[31],inertia=PassSessionData.profiles[31].inertia
    private static func clamp(_ x:Double,_ l:Double,_ h:Double)->Double{min(h,max(l,x))}
    private static func pressure(_ v:Double)->Double{v/sqrt(v*v+0.002)}
    static func resolve(hit:TidalObstacleField.Hit,obstacle:TidalDistrictMesh.Obstacle,
                        x:Double,z:Double,y:Double,a:Double,mx:Double,mz:Double,rate:Double,roll:Double,pitch:Double)throws->Result {
        let n=hit.normal,t=SIMD2(-n.y,n.x),sn=sin(a),cs=cos(a)
        let forward=sn*n.x-cs*n.y,right=cs*n.x+sn*n.y
        let radius=0.135,L=2.38-radius,W=1.14-radius
        let center=SIMD2(x-obstacle.center.x,z-obstacle.center.z)
        func dot(_ v:SIMD2<Double>,_ q:SIMD2<Double>)->Double{v.x*q.x+v.y*q.y}
        var low=Double.infinity,high = -Double.infinity,near = -Double.infinity
        func vertex(_ p:SIMD2<Double>){
            let face=dot(p,n),arm=dot(center-p,t)
            if face>near+1e-8{near=face;low=arm;high=arm}
            else if abs(face-near)<=1e-8{low=min(low,arm);high=max(high,arm)}
        }
        switch obstacle.shape{
        case let .box(r0,f0,width,length):
            let r=SIMD2(r0.x,r0.z)*width/2,f=SIMD2(f0.x,f0.z)*length/2
            vertex(r+f);vertex(r-f);vertex(-r+f);vertex(-r-f)
        case let .taperedPolygon(r0,r1,sides):
            let v=clamp((y-obstacle.center.y)/obstacle.height,0,1),r=r0+(r1-r0)*v
            for i in 0..<sides{let angle=Double(i)*2*Double.pi/Double(sides);vertex(.init(cos(angle)*r,sin(angle)*r))}
        }
        let arm=clamp(W*pressure(right)*forward-L*pressure(forward)*right,low,high)
        let speed = -(mx*n.x+mz*n.y+arm*rate)
        if speed<=0{return .init(mx:mx,mz:mz,rate:rate,rollRate:roll,pitchRate:pitch,speed:0)}
        let s=setup,cg=s.cgHeight,ratio=s.mass/inertia,bounce=0.035+0.17*speed/(speed+8)
        let hitY=0.5*(max(0.09,hit.bottom-y)+min(1.19,hit.top-y)),heightArm=cg-hitY
        let rollK=0.14*s.track*s.track+0.38*cg*cg,pitchK=0.17*s.wheelbase*s.wheelbase+cg*cg
        let rotMass=(abs(heightArm*right*speed)>1.9 || abs(heightArm*forward*speed)>3.2) ? heightArm*heightArm*(right*right/rollK+forward*forward/pitchK):0
        let push=(1+bounce)*speed/(1+arm*arm*ratio+rotMass),lever=radius+L*abs(forward)+W*abs(right)
        let spin=rate+push*arm*ratio,glide=mz*n.x-mx*n.y-lever*spin
        let drag=clamp(glide/(1+lever*lever*ratio),-push*0.17,push*0.17)
        let across=push*right-drag*forward,along=push*forward+drag*right
        let impulse=heightArm*along,axle=s.wheelbase*(impulse<0 ? 1-s.frontWeight:s.frontWeight)
        let pivot=pitchK+axle*axle+cg*cg,omega=impulse/pivot
        let end=along != 0 && !(0.5*pivot*omega*omega<9.81*(hypot(axle,cg)-cg))
        let edge=s.track*0.5,edgeK=rollK+cg*cg+edge*edge,tipRate=across*heightArm/edgeK
        let tip = !(0.5*edgeK*tipRate*tipRate<9.81*(hypot(cg,edge)-cg))
        guard !end,!tip else{throw TidalSportSession.Failure.unsupportedFlight}
        return .init(mx:mx+n.x*push+n.y*drag,mz:mz+n.y*push-n.x*drag,rate:clamp(spin+lever*drag*ratio,-4.8,4.8),rollRate:clamp(roll-across*0.059,-1.28,1.28),pitchRate:clamp(pitch+along*0.045,-0.95,0.95),speed:speed)
    }
}
