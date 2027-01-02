import Foundation

/// Literal original stock geometry only. Render contact support does not
/// write physics or steer the car. The owner's existing car mesh draws this pose.
final class HighwayStockVisualSupport {
    enum Fault:Error{case sourceAsset,invalidSnapshot,invalidFrame}
    static let shellSHA="eb96fa8630d0899131b116bbf49363eab1f24f532a3f4648f946607f39755378"
    static let wheelSHA="2a37bcb411db620c7a1b36b83024fb8b1b38b8a057e724dab3d275fd1ed9413f"
    private struct Cell {
        var points=[SIMD3<Double>]()
        var lo=SIMD3<Double>(repeating:.infinity),hi=SIMD3<Double>(repeating:-.infinity)
        mutating func add(_ p:SIMD3<Double>){points.append(p);for i in 0..<3{lo[i]=min(lo[i],p[i]);hi[i]=max(hi[i],p[i])}}
    }
    private let cells:[Cell],line:[SIMD2<Double>]
    static let wheelCenters=[SIMD3<Double>(-0.849,0.339,-1.38),SIMD3<Double>(0.849,0.339,-1.38),SIMD3<Double>(-0.87,0.339,1.38),SIMD3<Double>(0.87,0.339,1.38)]
    static let wheelScale=[-0.922,0.922,-1.068,1.068]
    static func dot(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->Double{a.x*b.x+a.y*b.y+a.z*b.z}
    init(shell:Data,wheel:Data,sha256:(Data)->String)throws{
        func rows(_ d:Data,_ count:Int,_ digest:String)throws->[SIMD3<Double>] {
            guard d.count==count*12,sha256(d)==digest else{throw Fault.sourceAsset}
            let x:[SIMD3<Double>]=d.withUnsafeBytes{b in stride(from:0,to:b.count,by:12).map{i in
                func f(_ k:Int)->Double{Double(Float(bitPattern:UInt32(littleEndian:b.loadUnaligned(fromByteOffset:i+k,as:UInt32.self))))}
                return SIMD3(f(0),f(4),f(8))
            }}
            guard x.allSatisfy({$0.x.isFinite && $0.y.isFinite && $0.z.isFinite}) else{throw Fault.sourceAsset};return x
        }
        let shellPoints=try rows(shell,20628,Self.shellSHA),wheelPoints=try rows(wheel,1118,Self.wheelSHA)
        var map=[Cell](repeating:.init(),count:512)
        func cell(_ x:Double,_ scale:Double,_ origin:Double)->Int{max(0,min(7,Int(x*scale+origin)))}
        for p in shellPoints{map[cell(p.x,3.4,4)+8*cell(p.y,4,0)+64*cell(p.z,1.66,4)].add(p)}
        cells=map.filter{!$0.points.isEmpty}
        var radii=[Double:Double]();for p in wheelPoints{let r=p.y*p.y+p.z*p.z;radii[p.x]=max(radii[p.x] ?? -1,r)}
        var h=[SIMD2<Double>]();for x in radii.keys.sorted(){let r=sqrt(radii[x]!);while h.count>=2{let a=h[h.count-2],b=h.last!;if (b.x-a.x)*(r-b.y)<(b.y-a.y)*(x-b.x){break};h.removeLast()};h.append(.init(x,r))};line=h
    }
    private func extremum(_ n:SIMD3<Double>)->Double{
        var best=Double.infinity
        for cell in cells{let b=SIMD3(n.x<0 ? cell.hi.x:cell.lo.x,n.y<0 ? cell.hi.y:cell.lo.y,n.z<0 ? cell.hi.z:cell.lo.z);if Self.dot(n,b)>=best{continue};for p in cell.points{best=min(best,Self.dot(n,p))}}
        return best
    }
    func contactLift(air:Double,gz:Double,pivot:Double,dx:Double,dz:Double,pitch:Double,yaw:Double,roll:Double,springPitch:Double,springRoll:Double,springY:Double,wheels:[[Double]])->Double {
        let cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch),cr=cos(roll),sr=sin(roll)
        let u=gz*sy,b = -gz*cy,v=cp+b*sp,nz = -sp+b*cp,nx=u*cr+v*sr,ny = -u*sr+v*cr
        let cq=cos(springPitch),sq=sin(springPitch),ca=cos(springRoll),sa=sin(springRoll),vy=ny*cq+nz*sq,X=nx*ca+vy*sa,Y = -nx*sa+vy*ca,Z = -ny*sq+nz*cq
        var bottom=extremum(.init(X,Y,Z))+ny*springY-Y*0.347
        let n=SIMD3(nx,ny,nz),nn=Self.dot(n,n)
        for id in 0..<4{let m=wheels[id],ax=nx*m[0]+ny*m[1]+nz*m[2],radial=sqrt(max(0,nn-pow(ax/Self.wheelScale[id],2)));var a=Double.infinity;for h in line{a=min(a,h.x*ax-h.y*radial)};bottom=min(bottom,Self.dot(n,Self.wheelCenters[id])+a)}
        return max(pivot,gz*dz-air-bottom)
    }
}
struct NativeHighwayStockVisual {
    typealias Fault=HighwayStockVisualSupport.Fault
    struct Root:Equatable {let position,rotation,quaternion:[Double]}
    struct Pose:Equatable {
        let first,root:Root;let grade:Double,near,supported:Bool
        let chassis,sprung,shell,preSupportShell,lampOrigin,lampSpread:[Double];let wheels:[[Double]]
        let angle,frontSpin,rearSpin:Double
    }
    private let support:HighwayStockVisualSupport,ribbon=SoloHighwayRibbon()
    let generation:UUID,seed:UInt32,reduced:Bool
    private var last:HighwayFreeRideSourceRide.Snapshot?,retired=false,angle=0.0,rate=0.0,frontSpin=0.0,rearSpin=0.0
    init(generation:UUID,seed:UInt32,reduced:Bool,support:HighwayStockVisualSupport){self.generation=generation;self.seed=seed;self.reduced=reduced;self.support=support}
    mutating func retire(){retired=true}
    static func clamp(_ x:Double,_ a:Double,_ b:Double)->Double{max(a,min(b,x))}
    static func quaternion(_ pitch:Double,_ yaw:Double,_ roll:Double)->[Double]{let c1=cos(pitch/2),c2=cos(yaw/2),c3=cos(roll/2),s1=sin(pitch/2),s2=sin(yaw/2),s3=sin(roll/2);return [s1*c2*c3+c1*s2*s3,c1*s2*c3-s1*c2*s3,c1*c2*s3-s1*s2*c3,c1*c2*c3+s1*s2*s3]}
    static func matrix(_ p:SIMD3<Double>,_ pitch:Double,_ yaw:Double,_ roll:Double,_ scaleX:Double=1)->[Double]{let q=quaternion(pitch,yaw,roll),x=q[0],y=q[1],z=q[2],w=q[3],x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2;return [(1-(yy+zz))*scaleX,(xy+wz)*scaleX,(xz-wy)*scaleX,0,xy-wz,1-(xx+zz),yz+wx,0,xz+wy,yz-wx,1-(xx+yy),0,p.x,p.y,p.z,1]}
    static func multiply(_ a:[Double],_ b:[Double])->[Double]{var c=Array(repeating:0.0,count:16);for j in 0..<4{for i in 0..<4{for k in 0..<4{c[j*4+i]+=a[k*4+i]*b[j*4+k]}}};return c}
    private static func root(_ pos:SIMD3<Double>,_ pitch:Double,_ yaw:Double,_ roll:Double)->Root{.init(position:[pos.x,pos.y,pos.z],rotation:[pitch,yaw,roll],quaternion:quaternion(pitch,yaw,roll))}
    mutating func advance(_ p:HighwayFreeRideSourceRide.Snapshot,generation:UUID,displayDelta dt:Double,shock:Double)throws->Pose {
        let m=p.ground.motion,q=p.ground.suspension,a=p.ground.assists,t=p.events.time
        guard !retired,generation==self.generation,p.ground.vehicleID==31,p.ground.handling=="sport",[dt,shock,t,m.s,m.x,m.yaw,q.airPitch,q.tumbleRoll,q.pitch,q.roll,q.deflection].allSatisfy(\.isFinite),dt>=0,dt<=0.1,q.tumblePitch==0,q.endRate==0,last.map({p.ground.tick>$0.ground.tick || p==$0}) ?? true else{throw Fault.invalidSnapshot}
        let reset=last==nil,prior=last?.events.time ?? t,delta=a.wheelAngle,slip=m.slip,breakaway=min(1,abs(slip)*2.8),catching=delta*slip<0,extra=catching && !reduced ? 0.18*breakaway*max(0,1-abs(delta)/0.78):0,target=delta*(1+extra)
        var angle=self.angle,rate=self.rate,frontSpin=self.frontSpin,rearSpin=self.rearSpin
        if reset || reduced{angle=target;rate=0}else if dt>0{let w=catching ? 49.0:38.0,decay=exp(-w*dt),error=angle-target,transient=(rate+w*error)*dt;angle=target+(error+transient)*decay;rate=(rate-w*transient)*decay}
        let radius=StockPassTireData.profiles[31].radius,tau=2*Double.pi
        if reset{frontSpin=(m.s/radius).truncatingRemainder(dividingBy:tau);rearSpin=frontSpin}else if t>prior{let elapsed=(t-prior)/radius;frontSpin=(frontSpin+m.frontWheel*elapsed).truncatingRemainder(dividingBy:tau);rearSpin=(rearSpin+m.rearWheel*elapsed).truncatingRemainder(dividingBy:tau)}
        let wheels=(0..<4).map{id -> [Double] in let wc=HighwayStockVisualSupport.wheelCenters[id],turn=tan(angle),wy=id<2 ? -atan2(turn,1-turn*wc.x/2.76):0;return Self.matrix(wc,id<2 ? -frontSpin:-rearSpin,wy,0,HighwayStockVisualSupport.wheelScale[id])}
        let grade=atan((SoloHighwayRoute.height(m.s+1)-SoloHighwayRoute.height(m.s-1))*0.5),yaw = -m.yaw,roll=q.tumbleRoll,air=p.crest.airY,springPitch=q.pitch+shock*0.19,springRoll=q.roll,springY=0.347+q.deflection+shock*0.15
        var pitch=grade+q.airPitch,pos=SIMD3(m.x,air,0.0)
        if roll != 0 {let cg=0.445,across=cg*sin(roll),forward=cg*sin(pitch)*(1-cos(roll)),dx=cos(yaw)*across+sin(yaw)*forward,dz=cos(yaw)*forward-sin(yaw)*across,pivot=cg*cos(pitch)*(1-cos(roll)),gz = -tan(grade);pos.x+=dx;pos.z+=dz;pos.y+=air>3.1*(1+abs(gz)) ? pivot:support.contactLift(air:air,gz:gz,pivot:pivot,dx:dx,dz:dz,pitch:pitch,yaw:yaw,roll:roll,springPitch:springPitch,springRoll:springRoll,springY:springY,wheels:wheels)}
        let preChassis=Self.matrix(pos,pitch,yaw,roll),preSprung=Self.multiply(preChassis,Self.matrix(.init(0,springY,0),springPitch,0,springRoll)),preShell=Self.multiply(preSprung,Self.matrix(.init(0,-0.347,0),0,0,0));let opticalY=(0.680+0.690)/2,opticalZ=(2.230+2.228)/2;let lampOrigin=[preShell[12]+opticalY*preShell[4]+opticalZ*preShell[8],preShell[14]+opticalY*preShell[6]+opticalZ*preShell[10],preShell[0],preShell[2]],lampSpread=[(0.520+0.760)/2,10.6,0]
        let first=Self.root(pos,pitch,yaw,roll),near=roll==0 && abs(m.x)<13.4 && pos.y<0.37 && abs(q.airPitch)>0.009 && (p.crest.airborne ? p.air.flightGravity>9.81 : air==0 && p.air.recovery>0)
        var supported=false
        if near{_=try ribbon.update(.init(station:m.s,seed:seed,width:.freeRide8,reverse:false));let sy=sin(yaw),cy=cos(yaw),slope=tan(grade),x=pos.x,y=pos.y,pad=0.0015,f=HighwayStockVisualSupport.wheelCenters[0],b=HighwayStockVisualSupport.wheelCenters[2]
            func axle(_ w:SIMD3<Double>,_ pitch:Double)throws->Double{let c=cos(pitch),s=sin(pitch),z=w.z*c+w.y*s,d = -z*cy+(slope==0 ? 0:slope>0 ? 1.0:-1.0)*abs(sy*w.x);let floor=try ribbon.sample(distance:d,lateral:x+sy*z).y,bottom=y+w.y*c-w.z*s-0.338*hypot(1,slope)-0.118*abs(sy*slope);return bottom-floor}
            var front=try axle(f,pitch),rear=try axle(b,pitch)
            if min(front,rear) < -pad{let old=pitch,lo=(pad-front)/(-f.z),hi=(rear-pad)/b.z,d=lo<=hi ? Self.clamp(0,lo,hi):0.5*(lo+hi);pitch=Self.clamp(pitch+d,min(pitch,grade),max(pitch,grade));if pitch != old{front=try axle(f,pitch);rear=try axle(b,pitch)};pos.y+=Self.clamp(pad-min(front,rear),0,0.024);supported=pos.y != y || pitch != old}
        }
        let chassis=Self.matrix(pos,pitch,yaw,roll),sprung=Self.multiply(chassis,Self.matrix(.init(0,springY,0),springPitch,0,springRoll)),shell=Self.multiply(sprung,Self.matrix(.init(0,-0.347,0),0,0,0))
        guard chassis.allSatisfy(\.isFinite),shell.allSatisfy(\.isFinite) else{throw Fault.invalidFrame};self.last=p;self.angle=angle;self.rate=rate;self.frontSpin=frontSpin;self.rearSpin=rearSpin
        return .init(first:first,root:Self.root(pos,pitch,yaw,roll),grade:grade,near:near,supported:supported,chassis:chassis,sprung:sprung,shell:shell,preSupportShell:preShell,lampOrigin:lampOrigin,lampSpread:lampSpread,wheels:wheels,angle:angle,frontSpin:frontSpin,rearSpin:rearSpin)
    }
}
