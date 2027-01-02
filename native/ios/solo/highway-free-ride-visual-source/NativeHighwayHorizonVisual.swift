import Foundation
/// Exact original mobile Highway horizon packet: existing camera projection,
/// actual district atmosphere and original wide sea row culling. No camera,
/// physics, rendering authority, scene mesh construction or alternative Stage.
struct NativeHighwayHorizonVisual {
    enum Fault:Error{case mismatchedFrame,invalidFrustum}
    struct Range:Equatable{let start,count:Int}
    let sky,sunPosition,solarDirection,right,up,forward:[Double]
    let sunRadius:Double,sunVisible:Bool,ridges:[[Double]],seaRange:Range,seaBaseY:Double
    static let sourceGeometryPins:[String:String]=["ridge0":"8bf91d071a8afad00a64d5cf0ee17bf1faca69066161230514c54f1deeeb2d4d","ridge1":"2821045123211347f2e04728f5d168e68d1927b41f436d3a4f4c2989e71b8adf","sky":"5b4686af8a2f3ee8f2146c125110ac5f5fe72a8e36ed22c2279b5e35594f0cfa","sun":"b57f5fa4fb1f4d00b002fde40520411a440a0f88fdd1fd50c40c5d8d46d96de1","sea":"d2bb4335c581df737bc6b916058a4ba250e4d864c7d7a70d40b47f671dbae881"]
    private static func matrix(_ a:[Double],_ b:[Double])->[Double]{var r=[Double](repeating:0,count:16);for j in 0..<4{for i in 0..<4{for k in 0..<4{r[j*4+i]+=a[k*4+i]*b[j*4+k]}}};return r}
    private static func length(_ p:SIMD3<Double>)->Double{sqrt(p.x*p.x+p.y*p.y+p.z*p.z)}
    static func seaWindow(view c:NativeOriginalHighwayChase.Pose,wide:Bool)throws->Range {
        guard c.viewInverse.count==16,c.projection.count==16 else{throw Fault.invalidFrustum}
        let m=matrix(c.projection,c.viewInverse)
        let pairs=[(0,-1.0),(0,1.0),(1,1.0),(1,-1.0),(2,-1.0),(2,1.0)]
        let width=930.0,depth=500.0,rows=100.0,stride=depth/rows,step=130*6,y = -3.6-(wide ? 55:0),z = -depth*0.5-204,height=0.28+0.31
        var lo=0.0,hi=rows
        for (i,s) in pairs {
            let normal=SIMD3(m[3]+s*m[i],m[7]+s*m[4+i],m[11]+s*m[8+i]),norm=length(normal),constant=m[15]+s*m[12+i]
            guard norm.isFinite,norm>0,constant.isFinite else{throw Fault.invalidFrustum}
            let reciprocal=1/norm,n=normal*reciprocal,c=constant*reciprocal,support=c+width*0.5*abs(n.x)+n.y*y+height*abs(n.y)+n.z*z+0.1,slope=n.z*stride
            guard support.isFinite,slope.isFinite else{throw Fault.invalidFrustum}
            if slope>0{lo=max(lo,floor(-support/slope))}else if slope<0{hi=min(hi,ceil(-support/slope))}else if support<0{hi=0;break}
        }
        // Source geometry start/count computed in units of index elements,
        // not bytes. Never adopt the narrow Academy window for wide Highway.
        let start=Int(min(rows,lo))*step,count=Int(max(0,hi-lo))*step
        guard start>=0,count>=0,start+count<=78000 else{throw Fault.invalidFrustum}
        return .init(start:start,count:count)
    }
    init(snapshot p:HighwayFreeRideSourceRide.Snapshot,visual:NativeHighwayVisualDomain.Packet,view c:NativeOriginalHighwayChase.Pose)throws {
        let s=p.ground.motion.s,sea=visual.atmosphere.sea,magic=visual.atmosphere.magic,aspect=visual.presentation.aspect
        guard p.ground.tick==visual.tick,s==visual.station,c.flow==visual.presentation.flow,[c.fov,c.sun,c.scale,aspect,sea,magic].allSatisfy(\.isFinite),c.position.count==3,c.viewInverse.count==16,(0...1).contains(sea),(0...1).contains(magic),!visual.presentation.eco else{throw Fault.mismatchedFrame}
        let v=c.viewInverse,eye=SIMD3(c.position[0],c.position[1],c.position[2]),r=SIMD3(v[0],v[4],v[8]),u=SIMD3(v[1],v[5],v[9]),f=SIMD3(-v[2],-v[6],-v[10]),k=338*2*tan(c.fov*Double.pi/360),moon=magic>0.5,size=k*c.scale*(moon ? 0.047:0.099)
        let solar=eye+f*338+r*((c.sun-0.5)*k*aspect)+u*(k*c.scale*(moon ? 0.086:0.046+0.24*sea)),radius=size*(moon ? 1:1-0.46*sea),visible=moon || sea<0.998,d=solar-eye
        func values(_ p:SIMD3<Double>)->[Double]{[p.x,p.y,p.z]}
        sky=values(eye);sunPosition=values(solar);sunRadius=radius;sunVisible=visible;solarDirection=moon || !visible ? [0,0,0]:values(d/Self.length(d));right=values(r);up=values(u);forward=values(f)
        let ridgeX=solar.x*0.81,ridgeShift=s*0.00091
        let ridge0:[Double]=[ridgeX+sin(ridgeShift)*32,0,-290],ridge1:[Double]=[ridgeX+sin(ridgeShift+1)*32,0,-243]
        ridges=[ridge0,ridge1]
        seaBaseY = -58.6;seaRange=try Self.seaWindow(view:c,wide:true)
        guard [sky,sunPosition,solarDirection,right,up,forward,ridges[0],ridges[1],[sunRadius]].allSatisfy({$0.allSatisfy(\.isFinite)}) else{throw Fault.invalidFrustum}
    }
    /// Existing road-only 304-byte HWU layout, fill the previously reserved
    /// horizon values. Scenery-specific dust fields remain a separate owner.
    func fillingHorizon(in roadWords:[Float])throws->[Float]{
        guard roadWords.count==76 else{throw Fault.mismatchedFrame};var w=roadWords
        func copy(_ block:Int,_ v:[Double]){for i in 0..<4{w[16+4*block+i]=Float(v[i])}}
        copy(7,sunPosition+[sunRadius]);copy(8,[ridges[0][0],ridges[1][0],0,0]);copy(12,right+[0]);copy(13,up+[0]);copy(14,forward+[0]);return w
    }
}
