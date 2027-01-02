import Foundation

struct SoloHighwaySceneryFrame:Equatable,Codable {
    let station:Double,seed:UInt32
    let wide,reverse,menu,eco,reduced:Bool
    let clock,flow,detail,factor:Double
    let start:Int
    func validate()throws{
        guard station.isFinite,(0...4_000_000).contains(station),clock.isFinite,abs(clock)<=1e7,
              flow.isFinite,(0...1).contains(flow),detail.isFinite,(0...4).contains(detail),
              factor.isFinite,(0...1).contains(factor),(0...2).contains(start)else{throw SoloHighwayFailure.invalidSample}
    }
}
struct SoloHighwaySceneryInstance:Equatable{
    let matrix:SIMD16<Float>
    let opacity:Float
    let board:SIMD4<Float>
}
struct SoloHighwaySceneryPlan {
    let batches:[String:[SoloHighwaySceneryInstance]]
}

/// Native recreation of the real original coastline, district, abbey and
/// overhead viaduct instance policies. No baked sample frames masquerading
/// as an endless world. No new renderer; bounds and geometry live separately.
enum SoloHighwaySceneryPlanner {
    static func smooth(_ x:Double,_ a:Double,_ b:Double)->Double{
        if x<=a{return 0};if x>=b{return 1}
        let t=(x-a)/(b-a);return t*t*(3-2*t)
    }
    static func hash(_ n:Int)->Double{
        var x=UInt32(truncatingIfNeeded:n);x=(x^(x>>16))&*0x7feb352d;x=(x^(x>>15))&*0x846ca68b
        return Double(x^(x>>16))/4294967296
    }
    static func opacity(_ distance:Double,_ end:Double)->Double{
        if distance>=end{return 0};if distance<=0.69*end{return 1}
        let t=(end-distance)/((1-0.69)*end);return t*t*(3-2*t)
    }
    static func matrix(position p:SIMD3<Double>,scale:SIMD3<Double>,yaw:Double,roll:Double=0,pitch:Double=0)->SIMD16<Float>{
        let c1=cos(pitch/2),c2=cos(yaw/2),c3=cos(roll/2),s1=sin(pitch/2),s2=sin(yaw/2),s3=sin(roll/2)
        // Three.js Euler YXZ -> Quaternion -> Matrix4.compose exactly.
        let x=s1*c2*c3+c1*s2*s3,y=c1*s2*c3-s1*c2*s3,z=c1*c2*s3-s1*s2*c3,w=c1*c2*c3+s1*s2*s3
        let x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2
        let elements=[(1-(yy+zz))*scale.x,(xy+wz)*scale.x,(xz-wy)*scale.x,0,
                      (xy-wz)*scale.y,(1-(xx+zz))*scale.y,(yz+wx)*scale.y,0,
                      (xz+wy)*scale.z,(yz-wx)*scale.z,(1-(xx+yy))*scale.z,0,p.x,p.y,p.z,1]
        return SIMD16<Float>(elements.map(Float.init))
    }
    static func plan(_ f:SoloHighwaySceneryFrame,ribbon:SoloHighwayRibbon,circuit:Bool=false)throws->SoloHighwaySceneryPlan{
        try f.validate()
        guard ribbon.current == .init(station:f.station,seed:f.seed,width:try SoloHighwayRibbon.checkedWidth(wide:f.wide,circuit:circuit),reverse:f.reverse)else{throw SoloHighwayFailure.invalidSample}
        let far=284+144*f.factor,cityOffset=f.reverse ? far:0,station=f.station-cityOffset
        let start=SoloHighwayDistrict(rawValue:f.start)!
        var batches=[String:[SoloHighwaySceneryInstance]]()
        let supported=SoloHighwaySceneryCatalog.ids.indices.filter{
            let id=SoloHighwaySceneryCatalog.ids[$0]
            return (id.hasPrefix("coast.")&&id != "coast.motes")||id.hasPrefix("district.")||id.hasPrefix("viaduct.")||id.hasPrefix("abbey.")
        }
        let caps=Dictionary(uniqueKeysWithValues:supported.map{(SoloHighwaySceneryCatalog.ids[$0],SoloHighwaySceneryCatalog.capacities[$0])})
        for (k,c) in caps{var a=[SoloHighwaySceneryInstance]();a.reserveCapacity(c);batches[k]=a}
        func add(_ id:String,_ p:SIMD3<Double>,_ scale:SIMD3<Double>,_ yaw:Double,_ roll:Double,_ distance:Double,_ end:Double,_ gain:Double=1,_ board:SIMD4<Float> = .zero){
            let alpha=gain*opacity(distance,end)
            guard alpha>0,let cap=caps[id],batches[id,default:[]].count<cap else{return}
            batches[id,default:[]].append(.init(matrix:matrix(position:p,scale:scale,yaw:yaw,roll:roll),opacity:Float(alpha),board:board))
        }
        func wet(_ s:Double)throws->Double{try SoloHighwayRoute.atmosphere(station:s,start:start).sea}
        func coast(_ id:String,_ d:Double,_ x:Double,_ y:Double,_ scale:Double,
                   _ angle:Double=0,_ roll:Double=0,_ end:Double?=nil,_ gain:Double=1)throws{
            let end=end ?? far,depth=abs(d-cityOffset)
            guard d>=(-28),depth<end else{return}
            var p=try ribbon.sample(distance:d-cityOffset,lateral:x,roadside:true);p.y+=y
            let stretch=f.wide&&(["coast.gate","coast.lamp","coast.bridge"].contains(id)) ? 1.87:1
            add(id,p,.init(scale*stretch,scale,scale),angle + (try ribbon.yaw(distance:d-cityOffset)),roll,depth,end,gain)
        }
        #if HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if circuit {
            var i=Int(floor((station-12)/8))
            while Double(i)*8<station+184 {
                let d=Double(i)*8-station,k=SoloAcademy.curvature(Double(i)*8+9)
                if abs(k)>=0.006 {
                    let sign=k<0 ? -1.0:1.0
                    var p=try ribbon.sample(distance:d-cityOffset,lateral: -9.6*sign,roadside:true);p.y=1.77
                    add("coast.chevron",p,.init(sign,1,1),(try ribbon.yaw(distance:d-cityOffset))+sign*1.03,0,abs(d-cityOffset),184)
                };i+=1
            }
        }
        #endif
        var i=Int(floor((station-15)/5.5))
        while Double(i)*5.5<station+far{
            let d=Double(i)*5.5-station
            try coast("coast.marker",d,8.62,0.92,1);try coast("coast.marker",d,-8.62,0.92,1);i+=1
        }
        i=Int(floor((station-28)/21))
        while Double(i)*21<station+far{
            let sector=Int(floor(Double(i)/9)),d=Double(i)*21-station
            let depth=try wet(Double(i)*21)
            let type=circuit ? 0.48:depth>0.52 ? 0.43:sector<=0 ? 0:hash(Int(f.seed)+sector*721)
            if type>0.80{
                if i%4==0{try coast("coast.bridge",d,0,0,1)}
            }else if type>0.64&&i%9<5{
                try coast("coast.gate",d,0,0,1);try coast("coast.gate",d+10,0,0,1)
            }else{
                if i>(f.menu ? 4:2)&&(type>0.31||i%3==0){try coast("coast.lamp",d,0,0,1)}
                for side in [-1,1]{
                    let key=i*51+side*23+Int(f.seed),sign=Double(side)
                    if depth>0.47||i<=0||(i>2&&hash(key)<type*0.88){continue}
                    if f.menu&&side==1&&i>=2&&i<=4{continue}
                    let spacing=i<3 ? 0:hash(key+4)*13
                    let depth=i==1 ? (side<0 ? 24:14):d+station+spacing
                    let size=i<3 ? (side>0 ? 0.98:1.13):0.59+hash(key+5)*0.81
                    try coast("coast.palm",depth-station,sign*(9.53+hash(key+8)*1.1),-0.8,size,i==1 ? (side>0 ? .pi:0):hash(key+6)*6.28,sign*0.075)
                    if hash(key+2)>0.5{try coast("coast.palm",depth-station+6,sign*11,-1,size*0.75,hash(key+7)*6.28,0,124+f.factor*270)}
                }
            }
            i+=1
        }
        if !f.menu{
            var school=Int(floor((station-96)/465))
            while Double(school)*465<station+far{
                let d=Double(school)*465+70*hash(Int(f.seed)+school)-station,dir=school%2 != 0 ? 1.0:-1
                for j in 0..<3{
                    let a=Double(j)
                    try coast("coast.manta",d+18*a,dir*(d*0.34-23+a*6),17+3*sin(f.clock*0.54+a)-a*1.9,2.75-a*0.58,dir*1.35,0.17*cos(f.clock*0.61+a))
                }
                school+=1
            }
            if f.flow>0.01{
                let x=(91*(1-f.flow)-24)+11*sin(f.clock*0.32)
                for j in 0..<3{let a=Double(j);try coast("coast.manta",48+13*a,x-a*6,12+sin(f.clock+a)+a*3.4,1.35-a*0.19,-0.46,0.22,far,min(1,f.flow*4))}
            }
        }

        func district(_ id:String,_ d:Double,_ x:Double,_ y:Double,_ w:Double,_ h:Double?=nil,_ l:Double?=nil,
                      _ yaw:Double=0,_ end:Double?=nil,_ gain:Double=1)throws{
            let end=end ?? far,depth=abs(d-cityOffset)
            guard d>=(-42),depth<end else{return}
            var p=try ribbon.sample(distance:d-cityOffset,lateral:x,roadside:true);p.y+=y
            add(id,p,.init(id=="district.portal"&&f.wide ? w*1.85:w,h ?? w,l ?? w),yaw + (try ribbon.yaw(distance:d-cityOffset)),0,depth,end,gain)
        }
        let middle=smooth(f.detail,0.05,0.95),high=f.menu ? 1:smooth(f.detail,1.05,1.95),ultra=smooth(f.detail,2.05,2.95)
        i=Int(floor((station-42)/35))
        while Double(i)*35<station+far+15{
            let d=Double(i)*35-station,at=try SoloHighwayRoute.atmosphere(station:Double(i)*35,start:start)
            let rise=smooth(at.sea-at.magic,0.1,0.97)
            for side in [-1,1]{
                let sign=Double(side),index=i*569+side*811,n=hash(index+4)
                if at.sea>0.2{
                    if rise>0{
                        for j in 0..<(ultra>0 ? 9:middle>0 ? 6:3){
                            let alpha=j<3 ? 1:j<6 ? middle:ultra,rand=hash(index+j*31),x=sign*(19+rand*19+Double(j)*6)
                            let h=(14+hash(index+j*41)*56)*rise,w=3+rand*8,z=d+hash(index+31*j)*34
                            try district("district.tower",z,x,h*0.5-6,w,h,w*(0.56+0.61*n),0,far,alpha)
                            try district("district.tower",z,x,h-6,w*(0.19+0.45*rand),2+rand*17,w*(0.77-0.48*rand),0,far,alpha)
                            if j==0||j==2{try district("district.billboard",z-w*0.44-0.1,x,h*0.53-5,w*0.58,min(h*0.49,16),1)}
                        }
                    }
                    if abs(d-cityOffset)<190{
                        for j in 0..<(f.eco ? 6:14){
                            let ht=(hash(index*11+j)*20+f.clock*1.75).truncatingRemainder(dividingBy:22)
                            let x=sign*(9.6+hash(index*7+j)*6)+0.8*sin(ht)
                            try district("district.bubble",d+Double(j*2),x,ht-1,0.035+0.126*hash(index*3+j),nil,nil,0,158)
                        }
                    }
                }
                if at.sea<0.6&&i%2 != 0{
                    let z=d+9*hash(index+8),x=sign*(31+hash(index+9)*44)
                    if f.menu&&side==1&&i>3{continue}
                    let h=11+14*n+sin(f.clock*0.51+Double(i))*0.78,r=7+hash(index+13)*7
                    try district("district.cliff",z,x,h,r,r*(0.79+0.26*n),r*(0.54+0.44*n))
                    try district("district.cliff",z+3,x+r*0.42,h-2,r*0.54,r*0.87,r*0.46)
                    try district("district.palm",z,x-1,h+0.16*r,1.05,1.05,1.05,0,169+f.factor*242)
                    if high>0{
                        try district("district.palm",z+2,x+r*0.42,h+0.2*r,0.76,0.76,0.76,2.4,far,high)
                        try district("district.palm",z,x-r*0.52,h+0.19*r,0.56,0.56,0.56,1.7,far,high)
                        try district("district.cliff",z+5,x-1.25*r,h*0.74,r*0.21,r*0.47,r*0.27,0,far,high)
                    }
                    for k in 0..<3{
                        let dx=Double(k-1)*r*0.29
                        try district("district.falls",z-r*0.69,x+dx,h+0.214*r,r*(k==1 ? 0.4:0.145),h+9,4)
                    }
                    if i%4==1{try district("district.wave",z+17,x+sign*10,-10,sign*19,16+7*n,17,sign * -0.29)}
                }
            };i+=1
        }
        let gateStart=floor(station/2520)*2520
        for trigger in [gateStart+470,gateStart+1260,gateStart+2100,gateStart+2520+470] {
            for j in -1...1{try district("district.portal",trigger-station+Double(j)*7.5,0,0,1)}
        }

        // Overhead crossing deck and independent crossing vehicles/signs.
        if f.wide{
            let regular=smooth(f.detail,0.03,0.96)
            var base=SIMD3<Double>.zero,depth=0.0
            func anchor(_ d:Double)throws {
                depth=abs(d-cityOffset);base=try ribbon.sample(distance:d-cityOffset,lateral:0)
            }
            func place(_ id:String,_ x:Double,_ y:Double,_ z:Double,_ yaw:Double=0,_ w:Double=1,_ h:Double=1,
                       _ reverse:Bool=false,_ gain:Double=1,_ board:SIMD4<Float> = .zero){
                let c=cos(yaw),s=sin(yaw)
                let p=SIMD3(base.x+c*x+s*z,base.y+y,base.z-s*x+c*z)
                add(id,p,.init(w,h,1),reverse ? yaw+Double.pi:yaw,0,depth,far,gain,board)
            }
            i=max(0,Int(floor((station-250)/350)))
            while Double(i)*350<station+far{
                let a=Double(i),d=161+350*a+48*sin(a*9.137)-station
                if d>=(-27)&&d<=far {
                    try anchor(d)
                    let yaw=0.122*sin(a*2.7+0.61),y=13.1+Double(i%3)*1.44
                    place("viaduct.deck",0,y,0,yaw)
                    for side in [-1,1]{
                        let sign=Double(side),row=(i*3+(side<0 ? 0:1))%8
                        place("viaduct.sign",sign*8,y-2.16,4.52,yaw,11.52,2.52,false,1,.init(Float(row),side>0 ? 1:0,0,0))
                        let speed=(side>0 ? 19.0:24)*(f.reduced ? 0.65:1)
                        for j in 0..<10{
                            if regular==0&&j%2 != 0{continue}
                            let phase=(Double(j)+0.21*sin(Double(j*23+side*7)))*152/10
                            let x=((phase+f.clock*speed+152+a*61+3*sign).truncatingRemainder(dividingBy:152)-76)*sign
                            place("viaduct.shuttle",x,y,sign*1.74,yaw,1,1,side<0,j%2 != 0 ? regular:1)
                        }
                    }
                };i+=1
            }
            i=Int(floor((station-18)/13))
            while Double(i)*13<station+far{
                let d=Double(i)*13-station
                if i>=0&&i%15<=9 && !(regular==0&&i%2==1){
                    try anchor(d)
                    for side in [-1,1]{place("viaduct.light",Double(side)*16.72,0,0,0,1,1,false,i%2 != 0 ? regular:1)}
                };i+=1
            }
            let km=max(1,Int(ceil((station-18)/1000))),d=Double(km)*1000-station
            if d<far{
                try anchor(d);let side=km%2==0 ? -1.0:1
                place("viaduct.light",side*18.6,-0.36,0)
                place("viaduct.sign",side*18.6,2.37,0.64,-side*0.29,4.8,1.74,false,1,.init(0,side>0 ? 1:0,1,Float(km%10000)))
            }
        }
        let strength=try SoloHighwayRoute.atmosphere(station:f.station,start:start).magic
        if strength>0.002{
            let end=far*0.78,offset=f.reverse ? end:0,s=f.station-offset,lift = -53*(1-strength)*(1-strength)
            func abbey(_ id:String,_ d:Double,_ x:Double,_ h:Double,_ w:Double,_ yaw:Double,_ roll:Double=0)throws {
                guard d>=(-20),d<=end else{return}
                var p=try ribbon.sample(distance:d-offset,lateral:x,roadside:true);p.y+=h+lift
                add(id,p,.init(id=="abbey.arch"&&f.wide ? w*1.85:w,w,w),yaw + (try ribbon.yaw(distance:d-offset)),roll,abs(d-offset),end)
            }
            if f.menu{
                for side in [-1.0,1]{
                    try abbey("abbey.nave",side==1 ? 38:44,side*27,0,0.99,-side*0.28)
                    try abbey("abbey.tower",side==1 ? 22:34,side*16,-4,0.79,-side*0.19)
                    try abbey("abbey.tower",72,side*49,-2,1.72,-side*0.27)
                    try abbey("abbey.nave",91,side==1 ? 52:side*25,-2,1.43,-side*0.45)
                }
            }else{
                i=Int(floor((s-52)/39))
                while Double(i)*39<s+end+16{
                    for side in [-1,1]{
                        let sign=Double(side),a=Double(i),d=Double(i*39+side*7)-s
                        let r=0.5+0.5*sin(a*17.64+sign*3.86),spire=0.5+0.5*cos(a*2.35-sign*0.96)
                        try abbey("abbey.nave",d,sign*(24+8*r),-2+3*spire,0.86+0.37*r,-sign*(0.18+r*0.39))
                        try abbey("abbey.tower",d+19,sign*(16.8+4*r),-4+5*spire,0.66+0.45*spire,-sign*(0.14+0.43*r))
                        if !f.eco{
                            try abbey("abbey.tower",d-7,sign*(44+r*9),-3,1.23+r*0.86,-sign*0.28)
                            if (i+side)%3==0{try abbey("abbey.tower",d+5,sign*31,65+8*r,0.91,-sign*0.37,.pi)}
                        }
                    }
                    if i%4==2||i%4 == -2{try abbey("abbey.arch",Double(i)*39+15-s,0,0,1,0)}
                    i+=1
                }
            }
        }
        return .init(batches:batches)
    }
}
