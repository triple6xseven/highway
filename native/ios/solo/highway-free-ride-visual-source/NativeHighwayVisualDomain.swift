import Foundation

/// Authenticated literal original meet-plaza rows, captured from the exact
/// source function. No generated signage or arbitrary replacement geometry.
struct HighwayPlazaDescriptors:Decodable {
    let schema:Int,sourceRevision,sourceSHA256:String
    let frames,panels:[[Double]]
    static let digest="6c8b3e9d9238f5697e45fde1cd20b15687f615f05ebfe35afe3345108fbbfd9e"
    static func checked(_ data:Data,sha256:(Data)->String)throws->Self {
        guard sha256(data)==digest else{throw NativeHighwayVisualDomain.Fault.sourceAsset}
        let d=try JSONDecoder().decode(Self.self,from:data)
        guard d.schema==1,d.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274",d.frames.count==282,d.panels.count==15,
              d.frames.allSatisfy({$0.count==8 && $0.allSatisfy(\.isFinite) && $0[6]>=0 && $0[6]<=0xffffff && $0[6].rounded()==$0[6]}),
              d.panels.allSatisfy({$0.count==7 && $0.allSatisfy(\.isFinite) && (0...2).contains($0[6]) && $0[6].rounded()==$0[6]}) else{throw NativeHighwayVisualDomain.Fault.sourceAsset}
        return d
    }
}
/// One scoped packet from the actual existing R4 committed ride snapshot.
/// No input, physics, frame clock, renderer, Metal command or replay owner.
final class NativeHighwayVisualDomain {
    enum Fault:Error{case sourceAsset,invalidSnapshot,invalidPresentation,staleFrame,nestedFrame,unsupportedPool}
    struct Presentation {let clock,flow,detail,factor,aspect:Double;let eco,reduced:Bool}
    struct Batch:Equatable {
        let id:String,count:Int
        let matrix,opacity,livery,board,atlas,instanceColor:[Float]?
    }
    struct Packet {
        let tick:Int,station,time:Double
        let atmosphere:SoloHighwayAtmosphere
        let road:[Float],batches:[String:Batch]
        let visibleTraffic:Int,plazaVisible:Bool
        let playerLateral,airY,rawYaw,rawPitch,rigidRoll,grade,score:Double
        let presentation:Presentation
        fileprivate let owner:UUID,serial:UInt64
    }
    private static let sceneryIDs=SoloHighwaySceneryCatalog.ids
    private static let extraIDs=["npc.shape0","npc.shape1","npc.shape2","npc.shadow","plaza.building","plaza.display"]
    static let allIDs=sceneryIDs+extraIDs
    let generation:UUID,seed:UInt32,start:SoloHighwayDistrict
    private let ribbon=SoloHighwayRibbon(),life=SoloHighwayLifePlanner(),plaza:HighwayPlazaDescriptors
    private var activeSerial:UInt64?,lastSerial:UInt64=0,lastSnapshot:HighwayFreeRideSourceRide.Snapshot?,lastClock:Double?
    private var retired=false
    init(generation:UUID,seed:UInt32,start:SoloHighwayDistrict,plaza:HighwayPlazaDescriptors){self.generation=generation;self.seed=seed;self.start=start;self.plaza=plaza}
    func retire(){retired=true}
    func validateForEncoding(_ packet:Packet)throws{guard !retired,packet.owner==generation,activeSerial==packet.serial else{throw Fault.staleFrame}}
    private static func matrix64(_ p:SIMD3<Double>,_ scale:SIMD3<Double>,_ yaw:Double,_ roll:Double=0,_ pitch:Double=0)->[Double]{
        let c1=cos(pitch/2),c2=cos(yaw/2),c3=cos(roll/2),s1=sin(pitch/2),s2=sin(yaw/2),s3=sin(roll/2)
        let x=s1*c2*c3+c1*s2*s3,y=c1*s2*c3-s1*c2*s3,z=c1*c2*s3-s1*s2*c3,w=c1*c2*c3+s1*s2*s3
        let x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2
        return [(1-(yy+zz))*scale.x,(xy+wz)*scale.x,(xz-wy)*scale.x,0,(xy-wz)*scale.y,(1-(xx+zz))*scale.y,(yz+wx)*scale.y,0,(xz+wy)*scale.z,(yz-wx)*scale.z,(1-(xx+yy))*scale.z,0,p.x,p.y,p.z,1]
    }
    private static func srgb(_ hex:Int)->[Float]{
        func convert(_ a:Int)->Double{let c=Double(a&255)/255;return c<0.04045 ? c*0.0773993808:pow(c*0.9478672986+0.0521327014,2.4)}
        return [Float(convert(hex>>16)),Float(convert(hex>>8)),Float(convert(hex))]
    }
    private struct Rows {var matrices=[Float](),opacity=[Float](),livery=[Float](),atlas=[Float](),colors=[Float]();var count:Int{matrices.count/16}}
    private func npcRows(_ p:HighwayFreeRideSourceRide.Snapshot,_ factor:Double)throws->[String:Batch]{
        let m=p.ground.motion,end=min(298,(284+144*factor)*0.92),colors=[0xddddff,0x4973a6,0xc6749a,0x348e92].map(Self.srgb)
        var rows=[Rows(),Rows(),Rows(),Rows()],visible=0
        for car in p.traffic {
            // Actual belowDeck and original source distantCar visibility.
            if car.s<28 && (2...5).contains(car.lane){continue}
            let d=car.s-m.s,depth=d
            if depth < -15 || depth>=end || (depth < -3.8 && abs(car.x-m.x)<2.06){continue}
            let matrix:[Double]
            if car.airY != 0 || car.airPitch != 0 {
                let a=try ribbon.sample(distance:d,lateral:car.x),b=try ribbon.sample(distance:d+1,lateral:car.x),t=b-a
                matrix=Self.matrix64(a+SIMD3(0,car.airY,0),SIMD3(repeating:1),-atan2(t.x,-t.z),0,atan(t.y)+car.airPitch)
            }else{
                let back=try ribbon.sample(distance:d-1.377,lateral:car.x),front=try ribbon.sample(distance:d+1.377,lateral:car.x),f=front-back
                let center=(back+front)*0.5
                matrix=try SoloHighwayTraffic.roadFrame(x:center.x,y:center.y,z:center.z,fx:f.x,fz:f.z,gx:0,gz:f.y/f.z)
            }
            guard matrix.count==16,matrix.allSatisfy(\.isFinite) else{throw Fault.invalidSnapshot}
            let slot=car.id%40,index=slot%3,paint=slot%4,opacity=SoloHighwaySceneryPlanner.opacity(depth,end)
            if opacity>0{rows[index].matrices+=matrix.map(Float.init);rows[index].opacity.append(Float(opacity));rows[index].livery+=colors[paint]+[Float(car.brake)]}
            if car.airY==0 && abs(depth)<116{
                var shadow=matrix
                for i in 0..<4{shadow[12+i]+=matrix[4+i]*0.018}
                rows[3].matrices+=shadow.map(Float.init)
            }
            visible+=1;if visible==40{break}
        }
        var out=[String:Batch]()
        for (i,id) in ["npc.shape0","npc.shape1","npc.shape2","npc.shadow"].enumerated(){let r=rows[i];out[id] = .init(id:id,count:r.count,matrix:r.matrices,opacity:i==3 ? nil:r.opacity,livery:i==3 ? nil:r.livery,board:nil,atlas:nil,instanceColor:nil)}
        return out
    }
    private func plazaRows(station s:Double)throws->[String:Batch]{
        var building=Rows(),display=Rows()
        if s<39 {
            for row in plaza.frames {
                let x=row[0],y=row[1],d=row[2]-s,w=row[3],h=row[4],length=row[5],color=Int(row[6]),roll=row[7]
                let at=try ribbon.sample(distance:d,lateral:x),toward=try ribbon.sample(distance:d+1,lateral:x),pitch=length>2 ? atan(toward.y-at.y):0
                building.matrices+=Self.matrix64(at+SIMD3(0,y,0),SIMD3(w,h,length),0,roll,pitch).map(Float.init)
                building.opacity.append(1)
                // Source THREE.Color.setHex().multiplyScalar(1.48) stores
                // final instanceColor as Float32. Keep multiply before cast.
                func c(_ n:Int)->Float{let v=Double(n&255)/255,z=v<0.04045 ? v*0.0773993808:pow(v*0.9478672986+0.0521327014,2.4);return Float(z*1.48)}
                building.colors += [c(color>>16),c(color>>8),c(color)]
            }
            let ranges:[[Float]]=[[0.504,0.492],[0.275,0.194],[0.021,0.213]]
            for row in plaza.panels {
                let x=row[0],y=row[1],d=row[2]-s,w=row[3],h=row[4],yaw=row[5],atlas=Int(row[6])
                let at=try ribbon.sample(distance:d,lateral:x)
                display.matrices+=Self.matrix64(at+SIMD3(0,y,0),SIMD3(w,h,1),yaw).map(Float.init)
                display.opacity.append(1);display.atlas+=ranges[atlas]
            }
        }
        return ["plaza.building":.init(id:"plaza.building",count:building.count,matrix:building.matrices,opacity:building.opacity,livery:nil,board:nil,atlas:nil,instanceColor:building.colors),"plaza.display":.init(id:"plaza.display",count:display.count,matrix:display.matrices,opacity:display.opacity,livery:nil,board:nil,atlas:display.atlas,instanceColor:nil)]
    }
    func withFrame<T>(generation:UUID,serial:UInt64,snapshot p:HighwayFreeRideSourceRide.Snapshot,presentation v:Presentation,_ consume:(Packet)throws->T)throws->T{
        guard !retired,generation==self.generation,serial>lastSerial else{throw Fault.staleFrame};guard activeSerial==nil else{throw Fault.nestedFrame}
        let m=p.ground.motion,q=p.ground.suspension
        guard p.ground.vehicleID==31,p.ground.handling=="sport",p.ground.tick>=0,p.traffic.count==40,Set(p.traffic.map(\.id))==Set(0..<40),
              p.traffic.allSatisfy({[$0.s,$0.x,$0.v,$0.brake,$0.airY,$0.airPitch].allSatisfy(\.isFinite)}),q.tumblePitch==0,q.endRate==0,
              [m.s,m.x,m.yaw,q.airPitch,q.tumbleRoll,p.crest.airY,p.events.time].allSatisfy(\.isFinite),m.s>=0,p.crest.airY>=0,
              lastSnapshot.map({p.ground.tick>$0.ground.tick || p==$0}) ?? true else{throw Fault.invalidSnapshot}
        guard [v.clock,v.flow,v.detail,v.factor,v.aspect].allSatisfy(\.isFinite),v.clock>=0,(0...1).contains(v.flow),(0...4).contains(v.detail),(0...1).contains(v.factor),(0.4...2.6).contains(v.aspect),lastClock.map({v.clock >= $0}) ?? true else{throw Fault.invalidPresentation}
        let f=SoloHighwaySceneryFrame(station:m.s,seed:seed,wide:true,reverse:false,menu:false,eco:v.eco,reduced:v.reduced,clock:v.clock,flow:v.flow,detail:v.detail,factor:v.factor,start:start.rawValue)
        _=try ribbon.update(.init(station:m.s,seed:seed,width:.freeRide8,reverse:false))
        let world=try SoloHighwaySceneryPlanner.plan(f,ribbon:ribbon),living=try life.update(f,ribbon:ribbon,ramps:p.ramps,airY:p.crest.airY,nitro:p.ground.assists.nitro,aspect:v.aspect)
        let objects=world.batches.merging(living.batches){_,_ in fatalError("overlapping actual source scene owners")}
        var out=[String:Batch]()
        for id in Self.sceneryIDs {
            if id=="coast.motes" || id=="wraith.dust"{out[id] = .init(id:id,count:id=="coast.motes" ? living.motesPointCount:living.wraithDustPointCount,matrix:nil,opacity:nil,livery:nil,board:nil,atlas:nil,instanceColor:nil);continue}
            let rows=objects[id] ?? []
            out[id] = .init(id:id,count:rows.count,matrix:rows.flatMap{r in (0..<16).map{r.matrix[$0]}},opacity:["prism.collectible","fauna.whale","fauna.shoal","wraith.near","wraith.far"].contains(id) ? nil:rows.map(\.opacity),livery:nil,board:id=="viaduct.sign" ? rows.flatMap{[$0.board.x,$0.board.y,$0.board.z,$0.board.w]}:nil,atlas:nil,instanceColor:nil)
        }
        out.merge(try npcRows(p,v.factor)){_,_ in fatalError("NPC owner overlap")}
        out.merge(try plazaRows(station:m.s)){_,_ in fatalError("plaza owner overlap")}
        guard Set(out.keys)==Set(Self.allIDs),out.values.allSatisfy({$0.count>=0}) else{throw Fault.unsupportedPool}
        let road=ribbon.withVertices{Array($0)},atmosphere=try SoloHighwayRoute.atmosphere(station:m.s,start:start)
        let visible=(out["npc.shape0"]?.count ?? 0)+(out["npc.shape1"]?.count ?? 0)+(out["npc.shape2"]?.count ?? 0)
        let grade=atan((SoloHighwayRoute.height(m.s+1)-SoloHighwayRoute.height(m.s-1))*0.5)
        let packet=Packet(tick:p.ground.tick,station:m.s,time:p.events.time,atmosphere:atmosphere,road:road,batches:out,visibleTraffic:visible,plazaVisible:m.s<39,playerLateral:m.x,airY:p.crest.airY,rawYaw:m.yaw,rawPitch:q.airPitch,rigidRoll:q.tumbleRoll,grade:grade,score:Double(p.awards.score),presentation:v,owner:generation,serial:serial)
        lastSerial=serial;lastSnapshot=p;lastClock=v.clock;activeSerial=serial;defer{activeSerial=nil};return try consume(packet)
    }
}
