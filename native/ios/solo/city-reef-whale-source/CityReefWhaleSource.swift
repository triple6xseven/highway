import Foundation

/// Isolated original fixed reef whale source selection. A matrix/geometry
/// packet is NOT a drawable, physical owner, or authorization. The stable
/// source assets are reused; a renderer must still own the GPU submission.
enum CityReefWhaleSourceError: Error { case invalidInput }
struct CityReefWhaleSourceFrame: Equatable {
    let shoalVisible: Bool
    let groupTranslation: [Double]
    let words: [UInt32]
    var instances: Int { words.count/16 }
}
enum CityReefWhaleSource {
    private struct Pocket {
        let x,z,y,scale,rx,rz,phase,period: Double
        init(_ x:Double,_ z:Double,_ y:Double,_ scale:Double,_ rx:Double,_ rz:Double,_ phase:Double,_ period:Double){self.x=x;self.z=z;self.y=y;self.scale=scale;self.rx=rx;self.rz=rz;self.phase=phase;self.period=period}
    }
    private static let pockets:[Pocket] = [
        .init(-180,-1140,30,2.38,11,9,0.25,82),
        .init(60,-900,24,2.40,12,10,1.4,78),
        .init(-60,-780,30,2.32,11,10,2.8,87),
        .init(180,-660,29,1.75,13,11,1.1,62),
        .init(-300,-540,23,2.28,12,10,4.7,79),
        .init(180,-420,25,1.85,13,10,3.8,72)
    ]
    private static func wrap(_ n:Double)->Double { n-2160*floor((n+1080)/2160) }
    static func sample(x:Double,z:Double,tideTime:Double,depth:Double)throws->CityReefWhaleSourceFrame {
        guard [x,z,tideTime,depth].allSatisfy({$0.isFinite}),
              abs(x)<=1_000_000,abs(z)<=1_000_000,(0...1_000_000).contains(tideTime),(0...1).contains(depth) else { throw CityReefWhaleSourceError.invalidInput }
        guard depth>0.002 else{return .init(shoalVisible:false,groupTranslation:[0,0,0],words:[])}
        let diverS=175+840-wrap(z+840),diverX=wrap(x),group=[x-wrap(x),0,z]
        guard depth*0.88>0.05 else{return .init(shoalVisible:true,groupTranslation:group,words:[])}
        var words=[UInt32]();words.reserveCapacity(96)
        for p in pockets {
            let turn=p.phase+2*Double.pi*tideTime.truncatingRemainder(dividingBy:p.period)/p.period
            let c=cos(turn),s=sin(turn)
            let px=p.x+p.rx*c,py=p.y+1.25*sin(2*turn),pz=p.z+p.rz*s
            let yaw=atan2(-p.rz*c,-p.rx*s),roll=0.058*c
            let d=175-pz-diverS
            let dx=px-diverX
            guard dx*dx+d*d<=224*224 else{continue}
            // Original Three Euler YXZ at x=0, Quaternion and Matrix4.compose.
            // Keep the original local coast adapter arithmetic and the
            // separate periodic shoal translation; do not flatten them.
            let c1=cos(0.0),s1=sin(0.0),c2=cos(yaw/2),s2=sin(yaw/2),c3=cos(roll/2),s3=sin(roll/2)
            let qx=s1*c2*c3+c1*s2*s3
            let qy=c1*s2*c3-s1*c2*s3
            let qz=c1*c2*s3-s1*s2*c3
            let qw=c1*c2*c3+s1*s2*s3
            let x2=qx+qx,y2=qy+qy,z2=qz+qz
            let xx=qx*x2,xy=qx*y2,xz=qx*z2,yy=qy*y2,yz=qy*z2,zz=qz*z2,wx=qw*x2,wy=qw*y2,wz=qw*z2
            let sc=p.scale
            let m:[Double] = [
                (1-(yy+zz))*sc,(xy+wz)*sc,(xz-wy)*sc,0,
                (xy-wz)*sc,(1-(xx+zz))*sc,(yz+wx)*sc,0,
                (xz+wy)*sc,(yz-wx)*sc,(1-(xx+yy))*sc,0,
                (px/1.52)*1.52,5+(py-5),-d,1
            ]
            words.append(contentsOf:m.map{Float($0).bitPattern})
        }
        guard words.count<=96 else { throw CityReefWhaleSourceError.invalidInput }
        return .init(shoalVisible:true,groupTranslation:group,words:words)
    }
}
