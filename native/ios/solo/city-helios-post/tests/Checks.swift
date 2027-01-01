import Foundation
@main struct HeliosChecks {
    struct Hit:Decodable{let serial:Int,nx,nz,depth,forward,right,low,high,bottom,top:Double,rounded:Bool}
    struct Wall:Decodable{let serial,owner:Int,input,expected:CityWallState,hit:Hit?,tip,projection,realFloor:Bool,group:String}
    struct Inside:Decodable{let serial,owner:Int,x,z,y,margin:Double,one,placed,full:Bool}
    struct Floor:Decodable{let serial,owner:Int,x,z,altitude,prior,fullY,fullGX,fullGZ:Double,selected:Bool,fullKind:String}
    struct Oracle:Decodable{let walls:[Wall],occupancy:[Inside],floors:[Floor],counts:[String:Int]}
    static func require(_ yes:Bool,_ what:String){if !yes{fatalError(what)}}
    static func kind(_ f:CityFloorSupport)->String{
        switch f.kind{case .terrain:return "terrain";case .pool(let i):return "pool:"+String(i);case .solid(let i):return "solid:"+String(i);case .mouthRail(let i):return "rail:"+String(i)}
    }
    @MainActor static func main()throws{
        let a=CommandLine.arguments;require(a.count==5,"cooked heightRoot prior38 oracle")
        let cooked=URL(fileURLWithPath:a[1]),height=URL(fileURLWithPath:a[2]),archive=URL(fileURLWithPath:a[3]),oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[4])))
        let store=try CityFullCollisionStore(fileURL:cooked.appendingPathComponent("collision.bin"),manifestURL:cooked.appendingPathComponent("collision.json"))
        let heightStore=try CityFullHeightStore(fileURL:height.appendingPathComponent("height.bin"),manifestURL:height.appendingPathComponent("height.json"))
        let sampler=try CityFullGroundSampler(store:heightStore,bendsURL:height.appendingPathComponent("bends.bin"))
        let old=try CityTileArchive(data:Data(contentsOf:archive),scope:.qualifiedAsterionDamageX45)
        let impulse=try CityGroundedWallResponseKernel(archive:old,referenceTrig:.node24LinuxX64)
        var posts=[Int:CityHeliosPostContact](),projections=[Int:CityCollisionSourceProjection]()
        for owner in [170,171,153,152,172]{
            let tile=try store.verifiedTile(owner)
            projections[owner] = .init(source:tile)
            for s in tile.staticRecords where s.heliosPost==true{
                let p=try CityHeliosPostContact(source:tile,serial:s.serial)
                require(posts.updateValue(p,forKey:s.serial)==nil && p.ownerID==owner,"exact post ownership")
            }
            do{_=try CityHeliosPostContact(source:tile,serial:379);fatalError("ordinary tower admitted as post")}
            catch CityHeliosPostContact.Failure.source{}
        }
        require(Set(posts.keys)==Set(1242...1266),"all exact 25 source posts")
        var comparisons=0,maxGeometry=0.0,maxResponse=0.0,face=0,rounded=0,clear=0,tip=0,accepted=0,project=0,negative=0,fullOccupancy=0,fullFloor=0,selectedFloor=0
        func numbers(_ v:[Double],_ w:[Double],_ label:String,_ maxErr:inout Double){
            require(v.count==w.count,"same words")
            for (i,p) in zip(v,w).enumerated(){
                let e=abs(p.0-p.1),bound=max(2e-12,abs(p.1)*2e-13)
                require(e.isFinite&&e<=bound,"\(label)[\(i)] \(p.0) != \(p.1), err \(e)")
                maxErr=max(maxErr,e);comparisons+=1
            }
        }
        func state(_ v:CityWallState,_ w:CityWallState,_ label:String){
            let p=v.body,q=w.body,h=v.history,g=w.history
            require(p.airborne==q.airborne&&p.reverse==q.reverse&&h.hits==g.hits&&h.gameHits==g.gameHits&&h.hitSide==g.hitSide&&(h.hitArm==nil)==(g.hitArm==nil),"discrete state \(label)")
            numbers([p.x,p.z,p.altitude,p.mx,p.mz,p.azimuth,p.s,p.yawRate,p.rollRate,p.pitchRate,p.airV,p.tumbleRoll,p.tumblePitch,p.bankRate,p.endRate],
                    [q.x,q.z,q.altitude,q.mx,q.mz,q.azimuth,q.s,q.yawRate,q.rollRate,q.pitchRate,q.airV,q.tumbleRoll,q.tumblePitch,q.bankRate,q.endRate],label,&maxResponse)
            numbers([h.invulnerable,h.impact,h.impactSpeed,h.scrape,h.bump,h.hitArm ?? 0],[g.invulnerable,g.impact,g.impactSpeed,g.scrape,g.bump,g.hitArm ?? 0],label,&maxResponse)
        }
        for (i,r) in oracle.walls.enumerated(){
            let post=posts[r.serial]!,p=r.input.body,label="wall \(i) serial \(r.serial) \(r.group)"
            let actual=try post.query(x:p.x,z:p.z,altitude:p.altitude,azimuth:p.azimuth)
            if let source=r.hit,let g=actual {
                require(source.serial==r.serial && (g.hit.shape == .roundedCorner)==source.rounded,"\(label) source branch")
                if source.rounded{rounded+=1}else{face+=1}
                numbers([g.hit.nx,g.hit.nz,g.hit.depth,g.forward,g.right,g.low,g.high,g.hit.bottom,g.hit.top,g.hit.projectedX,g.hit.projectedZ],
                        [source.nx,source.nz,source.depth,source.forward,source.right,source.low,source.high,source.bottom,source.top,r.expected.body.x,r.expected.body.z],label,&maxGeometry)
            }else{
                require(r.hit==nil&&actual==nil,"\(label) real source hit/no-hit")
                clear+=1;if r.group=="negativeCorner"{negative+=1}
            }
            do{
                let result=try impulse.postComponentProbe(r.input,post:post)
                require(!r.tip,"tip accepted \(label)")
                require((result.1==nil)==(r.hit==nil),"source strike presence")
                if let hit=result.1{
                    require(hit.projectionOnly==r.projection,"source projection/impulse")
                    accepted+=1;if hit.projectionOnly{project+=1}
                }
                state(result.0,r.expected,label)
            }catch CityWallError.unsupportedTip(let n){require(r.tip&&n==r.serial,"unexpected tip refusal \(label)");tip+=1}
        }
        for (i,r) in oracle.occupancy.enumerated(){
            let p=posts[r.serial]!
            require(try p.contains(x:r.x,y:r.y,z:r.z,margin:r.margin)==r.one,"source strict occupancy \(i)")
            require(try p.contains(x:r.x,y:r.y,z:r.z,margin:r.margin,propPlacement:true)==r.placed && !r.placed,"source propPlacement \(i)")
            if r.owner != 153{
                try sampler.prepare(x:r.x,z:r.z)
                require(try projections[r.owner]!.insideSolid(x:r.x,y:r.y,z:r.z,margin:r.margin,elevation:{try sampler.elevation(x:$0,z:$1)})==r.full,"actual full original occupancy \(i)")
                fullOccupancy+=1
            }
        }
        for (i,r) in oracle.floors.enumerated(){
            let p=posts[r.serial]!
            let y=try p.floor(x:r.x,z:r.z,altitude:r.altitude,priorY:r.prior)
            if r.selected{require(y==r.fullY,"actual selected post top \(i)");selectedFloor+=1}
            if r.owner != 153{
                try sampler.prepare(x:r.x,z:r.z)
                let q=try projections[r.owner]!.support(x:r.x,z:r.z,altitude:r.altitude,elevation:{try sampler.elevation(x:$0,z:$1)})
                require(kind(q)==r.fullKind,"actual full original floor \(i)")
                numbers([q.y,q.gx,q.gz],[r.fullY,r.fullGX,r.fullGZ],"full floor \(i)",&maxGeometry)
                fullFloor+=1
            }
        }
        require(face==oracle.counts["face"]&&rounded==oracle.counts["rounded"]&&clear==oracle.counts["clear"]&&tip==oracle.counts["tip"]&&accepted==oracle.counts["accepted"]&&project==oracle.counts["projection"]&&negative==oracle.counts["negativeCorner"],"complete actual source partition")
        print("HELIOS_POST_HOST_PASS posts=\(posts.count) walls=\(oracle.walls.count) face=\(face) rounded=\(rounded) clear=\(clear) negativeCorners=\(negative) acceptedNonTip=\(accepted) tipsRefused=\(tip) projectionOnly=\(project) occupancy=\(oracle.occupancy.count) fullOccupancy=\(fullOccupancy) fullFloors=\(fullFloor) selectedPostFloors=\(selectedFloor) numericComparisons=\(comparisons) geometryMax=\(maxGeometry) responseMax=\(maxResponse) liveAdmission=false")
    }
}
