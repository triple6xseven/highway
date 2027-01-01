import Foundation
@main @MainActor enum NorthRectChecks {
    struct Entry:Decodable{let name,sha256:String}
    struct Hit:Decodable{let serial:Int,nx,nz,depth,forward,right,low,high,bottom,top:Double,rounded:Bool}
    struct Wall:Decodable{let serial,owner:Int,input,expected:CityWallState,hit:Hit?,tip,projection:Bool,group:String,fullSame:Bool,fullIDs:[Int]}
    struct Inside:Decodable{let serial:Int,x,z,y,margin:Double,live,placed:Bool}
    struct Floor:Decodable{let serial:Int,x,z,prior,altitude,y:Double,selected,fullSame:Bool}
    struct Meta:Decodable{let records:[Int],counts:[String:Int],acceptedIDs:[String:Int]}
    static func require(_ yes:Bool,_ what:@autoclosure ()->String){if !yes{fatalError(what())}}
    static func main()throws{
        let a=CommandLine.arguments;require(a.count==6,"catalogue collisionRoot heightRoot old48 rectOracle")
        let catalogue=try CityNorth118Capabilities(data:Data(contentsOf:URL(fileURLWithPath:a[1]))),collision=URL(fileURLWithPath:a[2]),height=URL(fileURLWithPath:a[3]),root=URL(fileURLWithPath:a[5])
        let store=try CityFullCollisionStore(fileURL:collision.appendingPathComponent("collision.bin"),manifestURL:collision.appendingPathComponent("collision.json")),h=try CityFullHeightStore(fileURL:height.appendingPathComponent("height.bin"),manifestURL:height.appendingPathComponent("height.json"))
        let old=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[4])),scope:.qualifiedAsterionWaveX48,heightRoot:height)
        let contact=try CityContactOwner(archive:old),lease=contact.begin()
        require(try contact.admit([189],lease:lease) != nil,"actual old48 test-only window")
        let kernel=try CityGroundedWallResponseKernel(archive:old,referenceTrig:.node24LinuxX64)
        let fileIndex=try Data(contentsOf:root.appendingPathComponent("files.json"));require(CityArchiveDigest.hex(fileIndex)=="a174265c90e570372a1462a6285392f2877e07907cf94d002669f02ed222775e","original source rect oracle seal")
        let files=try JSONDecoder().decode([Entry].self,from:fileIndex)
        func data(_ name:String)throws->Data{
            let d=try Data(contentsOf:root.appendingPathComponent(name));require(CityArchiveDigest.hex(d)==files.first(where:{$0.name==name})!.sha256,"source oracle chunk exact");return d
        }
        let m=try JSONDecoder().decode(Meta.self,from:data("meta.json"))
        var sources=[Int:CityNorthRectSource](),owners=[Int:CityNorth118Capabilities.VerifiedOwner](),rejected=0
        for p in catalogue.staticReviewRows {
            let v:CityNorth118Capabilities.VerifiedOwner
            if let local=owners[p.owner]{v=local}else{v=try catalogue.verifyOwner(p.owner,collision:store,height:h);owners[p.owner]=v}
            switch p.review{
            case .towerFacePrimitive,.ordinaryRectComponent,.flaggedRectPlacementSkip:
                let rect=try CityNorthRectSource(catalogue:catalogue,owned:v,serial:p.serial);require(sources.updateValue(rect,forKey:p.serial)==nil,"exact source shape identity")
            default:
                do{_=try CityNorthRectSource(catalogue:catalogue,owned:v,serial:p.serial);fatalError("different source shape accepted")}catch CityNorthRectSource.Failure.source{rejected+=1}
            }
        }
        require(Set(sources.keys)==Set(m.records)&&sources.count==222&&rejected==45,"exact new rectangle identities, prior and null rejected")
        let foreign=try catalogue.verifyOwner(25,collision:store,height:h)
        do{_=try CityNorthRectSource(catalogue:catalogue,owned:foreign,serial:9);fatalError("nearby reference promoted to source owner")}catch CityNorthRectSource.Failure.source{}
        var n=0,comparisons=0,geometryMax=0.0,responseMax=0.0,face=0,rounded=0,clear=0,tip=0,accepted=0,projection=0,negative=0,acceptedIDs=[String:Int](),fullSame=0,fullDifferent=0,fullMulti=0,airRefused=0,inside=0,livePositive=0,placementSkipped=0,floorCount=0,floorSelected=0,fullFloorSame=0
        func numbers(_ v:[Double],_ w:[Double],_ label:String,_ maxErr:inout Double){
            require(v.count==w.count,"same words")
            for (i,p) in zip(v,w).enumerated(){let e=abs(p.0-p.1),bound=max(2e-12,abs(p.1)*2e-13)
                require(e.isFinite&&e<=bound,"\(label)[\(i)] \(p.0) != \(p.1), err \(e)");maxErr=max(maxErr,e);comparisons+=1}
        }
        func state(_ v:CityWallState,_ w:CityWallState,_ label:String){
            let p=v.body,q=w.body,h=v.history,g=w.history
            require(p.airborne==q.airborne&&p.reverse==q.reverse&&h.hits==g.hits&&h.gameHits==g.gameHits&&h.hitSide==g.hitSide&&(h.hitArm==nil)==(g.hitArm==nil),"discrete state \(label)")
            numbers([p.x,p.z,p.altitude,p.mx,p.mz,p.azimuth,p.s,p.yawRate,p.rollRate,p.pitchRate,p.airV,p.tumbleRoll,p.tumblePitch,p.bankRate,p.endRate],
                    [q.x,q.z,q.altitude,q.mx,q.mz,q.azimuth,q.s,q.yawRate,q.rollRate,q.pitchRate,q.airV,q.tumbleRoll,q.tumblePitch,q.bankRate,q.endRate],label,&responseMax)
            numbers([h.invulnerable,h.impact,h.impactSpeed,h.scrape,h.bump,h.hitArm ?? 0],[g.invulnerable,g.impact,g.impactSpeed,g.scrape,g.bump,g.hitArm ?? 0],label,&responseMax)
        }
        for f in files where f.name.hasPrefix("walls-"){
            for r in try JSONDecoder().decode([Wall].self,from:data(f.name)){
                let p=r.input.body,rect=sources[r.serial]!,label="wall \(n) id \(r.serial) \(r.group)";n+=1
                let actual=try contact.northRectComponentProbe(rect,x:p.x,z:p.z,altitude:p.altitude,azimuth:p.azimuth,lease:lease)
                if let hit=r.hit,let g=actual {
                    require(g.serial==r.serial&&hit.serial==r.serial&&(g.shape == .roundedCorner)==hit.rounded,"real source geometry \(label)")
                    if hit.rounded{rounded+=1}else{face+=1}
                    numbers([g.nx,g.nz,g.depth,g.bottom,g.top,g.projectedX,g.projectedZ],[hit.nx,hit.nz,hit.depth,hit.bottom,hit.top,r.expected.body.x,r.expected.body.z],label,&geometryMax)
                    if airRefused<222 {
                        var a=r.input;a.body.airborne=true;a.body.airV=1.5
                        do{_=try kernel.northRectComponentProbe(a,rect:rect,geometry:contact,lease:lease);fatalError("airborne accepted")}catch CityWallError.unsupportedScope{airRefused+=1}
                    }
                }else{require(r.hit==nil&&actual==nil,"real original clear or hit \(label)");clear+=1;if r.group=="negativeCorner"{negative+=1}}
                do{
                    let got=try kernel.northRectComponentProbe(r.input,rect:rect,geometry:contact,lease:lease)
                    require(!r.tip&&r.hit?.rounded != true&&(got.1==nil)==(r.hit==nil),"source admitted face or clear \(label)")
                    if let s=got.1,let expected=r.hit{
                        require(s.projectionOnly==r.projection,"original projection only")
                        numbers([s.nx,s.nz,s.depth,s.pressureLow,s.pressureHigh],[expected.nx,expected.nz,expected.depth,expected.low,expected.high],label,&responseMax)
                        accepted+=1;acceptedIDs[String(r.serial),default:0]+=1;if s.projectionOnly{projection+=1}
                    }
                    state(got.0,r.expected,label)
                }catch CityWallError.unsupportedRounded(let id){require(id==r.serial&&r.hit?.rounded==true,"real rounded guard \(label)")}
                 catch CityWallError.unsupportedTip(let id){require(id==r.serial&&r.tip&&r.hit?.rounded==false,"real original tip guard \(label)");tip+=1}
                if r.fullSame{fullSame+=1}else{fullDifferent+=1};if r.fullIDs.count>1{fullMulti+=1}
            }
        }
        for f in files where f.name.hasPrefix("occupancy-"){
            for r in try JSONDecoder().decode([Inside].self,from:data(f.name)){
                let rect=sources[r.serial]!
                require(try rect.occupancy(x:r.x,y:r.y,z:r.z,margin:r.margin)==r.live,"actual original live point occupancy")
                require(try rect.occupancy(x:r.x,y:r.y,z:r.z,margin:r.margin,propPlacement:true)==r.placed,"actual original source placement bypass")
                inside+=1;if r.live{livePositive+=1};if r.live  && !r.placed{placementSkipped+=1}
            }
        }
        for f in files where f.name.hasPrefix("floors-"){
            for r in try JSONDecoder().decode([Floor].self,from:data(f.name)){
                let rect=sources[r.serial]!,y=try rect.floor(x:r.x,z:r.z,altitude:r.altitude,prior:r.prior)
                require((y != nil)==r.selected&&(y ?? r.prior)==r.y,"actual original slab decision at prior/altitude inputs")
                floorCount+=1;if r.selected{floorSelected+=1};if r.fullSame{fullFloorSame+=1}
            }
        }
        let observed:[String:Int]=["face":face,"rounded":rounded,"clear":clear,"tip":tip,"acceptedFace":accepted,"projection":projection,"negativeCorner":negative,"fullSame":fullSame,"fullDifferent":fullDifferent,"fullMulti":fullMulti,"livePositive":livePositive,"placementSkipped":placementSkipped,"floorSelected":floorSelected,"fullFloorSame":fullFloorSame]
        require(observed.allSatisfy{m.counts[$0.key]==$0.value}&&acceptedIDs==m.acceptedIDs&&acceptedIDs.count==222&&n==60990&&inside==53280&&floorCount==56832&&airRefused==222,"complete typed source original witnesses")
        require(contact.retire(lease),"old test window retired")
        print("NORTH118_RECT_SOURCE_PASS ids=222 towers=141 ordinary=63 flagged=18 walls=\(n) geometryFace=\(face) roundedRefused=\(rounded) clear=\(clear) actualTipRefused=\(tip) acceptedFace=\(accepted) projectionOnly=\(projection) negativeCorners=\(negative) occupancy=\(inside) livePositive=\(livePositive) flaggedPlacementSkipped=\(placementSkipped) slabFloors=\(floorCount) selected=\(floorSelected) fullWorldDifferent=\(fullDifferent) fullMultiUnsupported=\(fullMulti) airRefused=\(airRefused) comparisons=\(comparisons) geometryMax=\(geometryMax) responseMax=\(responseMax) noActivation=true")
    }
}
