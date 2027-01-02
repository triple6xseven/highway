import Foundation

struct SoloHighwayLifePlan {
    let batches:[String:[SoloHighwaySceneryInstance]]
    /// Exact point draw counts, not substitute animation or material shader.
    let motesPointCount,wraithDustPointCount:Int
}

/// Existing visual owner keeps one state across the Highway scene, not per
/// car model. Fauna scatter retains only the original clock history and is
/// reset across large discontinuities; Wraiths/Ramps/Prisms use route state.
final class SoloHighwayLifePlanner {
    private var scatter=0.0,lastTime=0.0
    func reset(){scatter=0;lastTime=0}

    func update(_ f:SoloHighwaySceneryFrame,ribbon:SoloHighwayRibbon,ramps:[SoloHighwayRamp],
                airY:Double,nitro:Double,aspect:Double,circuit:Bool=false)throws->SoloHighwayLifePlan{
        try f.validate()
        guard (!circuit||ramps.isEmpty),ribbon.current == .init(station:f.station,seed:f.seed,width:try SoloHighwayRibbon.checkedWidth(wide:f.wide,circuit:circuit),reverse:f.reverse),
              airY.isFinite,(0...100).contains(airY),nitro.isFinite,(0...1).contains(nitro),aspect.isFinite,aspect>0,aspect<=8,
              ramps.count<=6,ramps.allSatisfy({r in
                  r.s.isFinite && abs(r.s-f.station)<=1000&&r.x.isFinite&&abs(r.x)<=16&&r.length.isFinite&&r.length>0&&r.length<=20&&r.height.isFinite&&r.height>0&&r.height<=5
              }) else{throw SoloHighwayFailure.invalidSample}
        let a=try SoloHighwayRoute.atmosphere(station:f.station,start:SoloHighwayDistrict(rawValue:f.start)!)
        let offset=f.reverse ? (f.eco ? 127.0:157):0,s=f.station-offset,t=f.clock
        var batches=[String:[SoloHighwaySceneryInstance]]()
        let names=["fauna.whale","fauna.shoal","wraith.near","wraith.far","ramp.fixed","ramp.truck","prism.collectible"]
        let capacities=[3,160,12,12,6,6,3]
        let caps=Dictionary(uniqueKeysWithValues:zip(names,capacities))
        for (key,n) in caps{var rows=[SoloHighwaySceneryInstance]();rows.reserveCapacity(n);batches[key]=rows}
        func add(_ id:String,_ matrix:SIMD16<Float>,_ opacity:Double=1) {
            guard let cap=caps[id],batches[id,default:[]].count<cap,opacity>0 else{return}
            batches[id,default:[]].append(.init(matrix:matrix,opacity:Float(opacity),board:.zero))
        }
        let dt=min(0.1,max(0,t-lastTime))
        var localScatter=(t<lastTime||t-lastTime>0.5) ? 0:scatter
        let submerged=max(0,a.sea-a.magic)
        if submerged<=0.05{localScatter=0}
        else {
            let action=min(1,nitro+0.56*airY)
            localScatter+=(action-localScatter)*(1-exp(-(action>localScatter ? 6:1.75)*dt))
            func fauna(_ id:String,_ d:Double,_ x:Double,_ y:Double,_ yaw:Double,_ roll:Double,_ size:Double)throws {
                var p=try ribbon.sample(distance:d-offset,lateral:x);p.y+=y
                add(id,SoloHighwaySceneryPlanner.matrix(position:p,scale:.init(repeating:size),yaw:yaw,roll:roll))
            }
            if f.menu{try fauna("fauna.whale",63,18+6*sin(t*0.36),9+1.1*cos(t*0.56),0.05,0.14,1.04)}
            var n=Int(floor((s-55)/134))
            while Double(n)*134<s+209{
                let b=Double(n),phase=t*0.22+b*2.399,d=b*134+14*cos(phase)-s
                if !f.menu&&d>=(-30)&&d<=195{
                    try fauna("fauna.whale",d,17*sin(phase),12.8+1.54*sin(phase*2.2),atan2(-0.68*sin(phase),cos(phase)),0.078*sin(t*0.74+b),1.35+0.19*sin(b*2))
                };n+=1
            }
            let members=f.eco ? 13:24
            n=Int(floor((s-27)/43))
            while Double(n)*43<s+174{
                let b=Double(n),d=b*43-s
                if d>=(-19)&&d<=166{
                    let side=n%2==0 ? 1.0:-1,wave=t*0.62+b*2.36,x=side*(11+4.4*cos(wave)),y=6.9+1.9*sin(wave)
                    let burst=localScatter*(1-SoloHighwaySceneryPlanner.smooth(d,5,74))
                    for i in 0..<members{
                        let j=Double(i),phase=j*2.4+b*1.77
                        let spread=(0.16+0.84*j/Double(members))*(1+burst*0.8),drift=sin(wave+phase*0.57)
                        let fx=side*(spread*3.43*sin(phase)+burst*6.2)+x
                        let fy=y+spread*1.77*cos(phase)+drift*0.56+burst*(2.3+drift)
                        try fauna("fauna.shoal",d+spread*5.2*drift,fx,fy,1.57+side*(0.8*sin(wave)-burst*0.8)+drift*0.16,
                                  cos(phase+t*2)*0.18+burst*0.52,0.66+0.26*cos(j*13.47+b)+f.flow*0.15)
                    }
                };n+=1
            }
        }
        var dust=0
        if a.magic>0.002{
            dust=f.eco ? 87:178
            let far=f.eco ? 139.0:186,near=f.eco ? 21.0:44
            func wraith(_ d:Double,_ x:Double,_ h:Double,_ r:Double,_ seed:Double)throws {
                guard d>=(-6),d<=far+6,batches["wraith.near",default:[]].count+batches["wraith.far",default:[]].count<12 else{return}
                let phase=seed+t*0.49
                var p=try ribbon.sample(distance:d+0.97*sin(phase)-offset,lateral:x+0.77*cos(phase*0.81),roadside:true)
                p.y+=h+0.57*sin(phase*1.48)+0.09*r*sin(t*(1.46+0.128*r)+r*7.451)
                let id=d>near+6*r ? "wraith.far":"wraith.near"
                add(id,SoloHighwaySceneryPlanner.matrix(position:p,scale:.init(repeating:r),yaw:seed+t*0.079,roll:0.174*cos(phase*1.31),pitch:0.16*sin(phase)))
            }
            if f.menu{
                let portrait=aspect<0.94
                try wraith(95,-8,13,4.12,3);try wraith(59,7.8,8.5,1.42,8)
                try wraith(43,portrait ? -3:1.9,8.4,1.97,4);try wraith(28,portrait ? 8.5:12.3,7.12,3.18,1)
            }else{
                var i=Int(ceil((s+194)/46)),end=Int(floor((s-23)/46))
                while i>=end{
                    let b=Double(i),d=b*46+SoloHighwaySceneryPlanner.hash(i*112+7)*15-s,side=i%2==0 ? 1.0:-1
                    let r=SoloHighwaySceneryPlanner.hash(i*91+2),center=i%5==3
                    let x=side*(center ? 2:9.6+r*4.1),height=center ? 17.8:8.4+SoloHighwaySceneryPlanner.hash(i*756)*5.3
                    if !f.eco&&r>0.44{try wraith(d+8,x-side*4.6,height+4.4,1.16+r*0.68,b*2.79)}
                    try wraith(d,x,height,center ? 4.71:2.32+r*1.42,b*4.76+0.15)
                    i-=1
                }
            }
        }
        if !f.menu{
            let end=min(328,284+144*f.factor)
            for r in ramps{
                let d=r.s-f.station,depth=f.reverse ? -d:d
                if depth < -18||depth>=end{continue}
                let matrix=try ribbon.rampMatrix(station:r.s,lateral:r.x,height:r.height,length:r.length,truck:r.truck)
                add(r.truck ? "ramp.truck":"ramp.fixed",SIMD16<Float>(matrix.map(Float.init)),SoloHighwaySceneryPlanner.opacity(depth,end))
            }
        }
        if f.wide && !f.reverse{
            for prism in try SoloHighwayTraffic.visiblePrisms(seed:f.seed,station:f.station){
                let p=try ribbon.sample(distance:prism.station-f.station,lateral:prism.lateral)
                add("prism.collectible",SoloHighwaySceneryPlanner.matrix(position:p,scale:.init(repeating:1),yaw:0))
            }
        }
        lastTime=t;scatter=localScatter
        return .init(batches:batches,motesPointCount:f.eco ? 0:330,wraithDustPointCount:dust)
    }
}
