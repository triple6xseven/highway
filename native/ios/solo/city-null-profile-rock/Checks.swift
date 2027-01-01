import Foundation
@main @MainActor enum NullRockChecks {
    struct Hit:Decodable{let serial:Int,nx,nz,depth,forward,right,low,high,bottom,top:Double,rounded:Bool}
    struct Wall:Decodable{let serial,owner:Int,input,expected:CityWallState,hit:Hit?,tip,projection:Bool,group:String}
    struct Inside:Decodable{let serial,owner:Int,x,z,y,margin:Double,one,placed,full:Bool}
    struct Floor:Decodable{let serial,owner:Int,x,z,altitude,prior,y,gx,gz:Double,selected,fullMatches:Bool,kind:String}
    struct Ray:Decodable{let serial,owner:Int,x,z,sn,cs,y,rise,length,one,full:Double}
    struct Mask:Decodable{let id:Int,rows:[UInt16],nearby:[Int]}
    struct Family:Decodable{let serial,owner,area:Int,nearby:[Int],x,y,z,w,d,h,top:Double}
    struct Oracle:Decodable{let family:[Family],profiled:[Int],walls:[Wall],occupancy:[Inside],floors:[Floor],camera:[Ray],masks:[Mask],counts:[String:Int]}
    static func require(_ yes:Bool,_ what:String){if !yes{fatalError(what)}}
    static func main()throws{
        let a=CommandLine.arguments;require(a.count==5,"cooked heightRoot combined41 oracle")
        let cooked=URL(fileURLWithPath:a[1]),height=URL(fileURLWithPath:a[2]),archive=URL(fileURLWithPath:a[3]),oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[4])))
        let store=try CityFullCollisionStore(fileURL:cooked.appendingPathComponent("collision.bin"),manifestURL:cooked.appendingPathComponent("collision.json"))
        let oldBytes=try Data(contentsOf:archive)
        require(CityArchiveDigest.hex(oldBytes)=="3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69","exact old41 byte identity")
        let old=try CityTileArchive(data:oldBytes,scope:.qualifiedAsterionCombinedX47,heightRoot:height)
        require(old.tileIDs.count==41 && old.staticCount==172 && old.streetCount==1519,"old selected domain unchanged")
        let impulse=try CityGroundedWallResponseKernel(archive:old,referenceTrig:.node24LinuxX64)
        let cache=try CityTileCache(archive:old,capacity:4),lease=cache.begin()
        var rocks=[Int:CityNullProfileRockContact](),tiles=[Int:CityFullCollisionTile](),rejectProfiled=Set<Int>(),widenedCells=0,oldCells=0,totalCells=0,positiveCells=0,zeroCells=0
        let expected=Set(oracle.family.map(\.serial))
        require(CityNullRockProof.records.map(\.serial)==oracle.family.map(\.serial)&&expected.count==37&&oracle.profiled.count==110,"actual original null-profile identity partition")
        // Authenticated per-owner bytes and original source candidate masks,
        // never a global physical admission of the entire storage pack.
        for r in oracle.masks {
            let t=try store.verifiedTile(r.id),m=try CitySourceWallBroadphase(source:t)
            require(t.id==r.id&&m.rows==r.rows&&m.nearby==r.nearby&&t.wallRows==r.rows,"source all-row mask/list identity \(r.id)")
            var oldWindow:CityTileWindow?=nil
            if old.tileIDs.contains(r.id){oldWindow=try cache.admit([r.id],lease:lease);require(oldWindow != nil,"old41 real resident tile")}
            for j in 0..<16{for i in 0..<16{
                let x=Double(t.x)+7.5*(Double(i)+0.5),z=Double(t.z)+7.5*(Double(j)+0.5)
                let want=r.rows[j]&(UInt16(1)<<i) != 0 ? r.nearby:[]
                let got=try m.candidates(x:x,z:z)
                require(got==want,"actual source 16x16 candidate order")
                totalCells+=1;if got.isEmpty{zeroCells+=1}else{positiveCells+=1}
                if let w=oldWindow{
                    require(try w.wallCandidateIDs(x:x,z:z)==got,"old41 actual active mask unchanged")
                    oldCells+=1
                }
            }}
            for b in t.staticRecords where b.kind == .rock {
                // A raw source tile may reference another owner's rock.
                // All 37 null records in this exact tree are owner-local.
                if expected.contains(b.serial){
                    let rock=try CityNullProfileRockContact(source:t,serial:b.serial)
                    require(rock.ownerID==t.id && rocks.updateValue(rock,forKey:b.serial)==nil && old.staticCollider(b.serial)==nil,
                            "null record exact source not old41 static activation")
                    tiles[t.id]=t
                }else {
                    do{_=try CityNullProfileRockContact(source:t,serial:b.serial);fatalError("profiled rock admitted")}
                    catch CityNullProfileRockContact.Failure.source{rejectProfiled.insert(b.serial)}
                }
            }
            if t.staticRecords.contains(where:{expected.contains($0.serial)}){
                // Counterexample: treating the null rock as an ordinary
                // broadphase rectangle suppresses original candidate cells.
                let cx=Double(t.x)+60,cz=Double(t.z)+60,h=CityTileGrid.wallHull
                var naive=[UInt16](repeating:0,count:16)
                for b in t.staticRecords {
                    let x=CityTileGrid.wrap(b.x-cx)+60,z=CityTileGrid.wrap(b.z-cz)+60
                    let stem=b.kind == .canopy ? 4.6:(b.galleryLamp==true || b.orchidStem != nil || b.copperStem != nil) ? b.w*0.5:0
                    let trim:Double=b.kind == .tower ? 0.21:b.kind == .rib ? 0.14:0
                    let keepRock=b.kind == .rock && !expected.contains(b.serial)
                    let w=h+max(stem,keepRock ? b.w*0.66:b.w*0.5+trim)
                    let d=h+max(stem,keepRock ? (b.area==6 ? max(b.d*0.66,0.37*b.d+0.275*b.w):b.d*0.66):b.d*0.5+trim)
                    let i0=max(0,Int(floor((x-w)/7.5))),i1=min(15,Int(floor((x+w)/7.5)))
                    let j0=max(0,Int(floor((z-d)/7.5))),j1=min(15,Int(floor((z+d)/7.5)))
                    if i1<i0 || j1<j0{continue}
                    let bits=(UInt16.max<<i0)&(UInt16.max>>(15-i1))
                    for j in j0...j1{naive[j] |= bits}
                }
                for j in 0..<16{widenedCells+=(r.rows[j]&(~naive[j])).nonzeroBitCount}
            }
        }
        require(Set(rocks.keys)==expected&&rejectProfiled==Set(oracle.profiled)&&totalCells==82_944&&oldCells==10_496&&widenedCells>0&&positiveCells>0&&zeroCells>0,"complete mask and exact shape cohort")
        require(cache.retire(lease),"old41 unchanged lease retired")
        // Explicit wrong record owner and one-bit geometry tamper negatives.
        let first=oracle.family[0],source=tiles[first.owner]!,b=source.staticRecords.first{$0.serial==first.serial}!
        let altered=CityFullStaticRecord(serial:b.serial,kind:b.kind,x:b.x,y:b.y,z:b.z,w:b.w.nextUp,d:b.d,h:b.h,top:b.top,area:b.area,
            extensionMouth:b.extensionMouth,heliosPost:b.heliosPost,marketCounter:b.marketCounter,tapeBeachShelter:b.tapeBeachShelter,galleryLamp:b.galleryLamp,glasslineCourt:b.glasslineCourt,
            meetGate:b.meetGate,districtFixture:b.districtFixture,vistaSupport:b.vistaSupport,shelterId:b.shelterId,stage:b.stage,mouthRail:b.mouthRail,orchidStem:b.orchidStem,copperStem:b.copperStem)
        let tampered=CityFullCollisionTile(id:source.id,x:source.x,z:source.z,region:source.region,seed:source.seed,staticOwned:source.staticOwned,staticNearby:source.staticNearby,wallRows:source.wallRows,
            streetOwned:source.streetOwned,contactBins:source.contactBins,staticRecords:source.staticRecords.map{$0.serial==b.serial ? altered:$0},streetRecords:source.streetRecords,pool:source.pool,ramps:source.ramps,encodedBytes:source.encodedBytes)
        do{_=try CityNullProfileRockContact(source:tampered,serial:first.serial);fatalError("tampered source rock accepted")}
        catch CityNullProfileRockContact.Failure.source{}
        let other=try store.verifiedTile((source.id+1)%324)
        do{_=try CityNullProfileRockContact(source:other,serial:first.serial);fatalError("wrong owner rock accepted")}
        catch CityNullProfileRockContact.Failure.source{}
        print("NULL_ROCK_MASK_PASS null=\(rocks.count) profiledRejected=\(rejectProfiled.count) allSourceCells=\(totalCells) positive=\(positiveCells) zero=\(zeroCells) old41ActualCells=\(oldCells) naiveFalseNegativeCandidateCells=\(widenedCells) tamperedRejected=true wrongOwnerRejected=true")
        var comparisons=0,maxGeometry=0.0,maxResponse=0.0,face=0,rounded=0,clear=0,tip=0,accepted=0,project=0,negative=0,selectedFloor=0,fullFloorSame=0,cameraLimited=0,cameraClear=0,fullBoomSame=0,maxCamera=0.0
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
            let rock=rocks[r.serial]!,p=r.input.body,label="wall \(i) serial \(r.serial) \(r.group)"
            let actual=try rock.query(x:p.x,z:p.z,altitude:p.altitude,azimuth:p.azimuth)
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
                let result=try impulse.nullRockComponentProbe(r.input,rock:rock)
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
            let rock=rocks[r.serial]!
            require(try rock.contains(x:r.x,y:r.y,z:r.z,margin:r.margin)==r.one,"source strict occupancy \(i)")
            require(try rock.contains(x:r.x,y:r.y,z:r.z,margin:r.margin,propPlacement:true)==r.placed&&r.placed==r.one,"source propPlacement \(i)")
        }
        for (i,r) in oracle.floors.enumerated(){
            let rock=rocks[r.serial]!
            let y=try rock.floor(x:r.x,z:r.z,altitude:r.altitude,priorY:r.prior)
            require((y != nil)==r.selected,"source selected rock floor \(i) \(r.kind)")
            if let y{require(y==r.y&&r.gx==0&&r.gz==0,"actual literal rock top support \(i)");selectedFloor+=1}
            if r.fullMatches{fullFloorSame+=1}
        }
        for (i,r) in oracle.camera.enumerated(){
            let rock=rocks[r.serial]!
            let y=try rock.cameraLimit(x:r.x,z:r.z,sn:r.sn,cs:r.cs,y:r.y,rise:r.rise,length:r.length,allowed:r.length)
            numbers([y],[r.one],"actual source one-rock camera \(i)",&maxCamera)
            if y<r.length{cameraLimited+=1}else{cameraClear+=1}
            if r.one==r.full{fullBoomSame+=1}
        }
        require(face==oracle.counts["face"]&&rounded==oracle.counts["rounded"]&&clear==oracle.counts["clear"]&&tip==oracle.counts["tip"]&&accepted==oracle.counts["accepted"]&&project==oracle.counts["projection"]&&negative==oracle.counts["negativeCorner"]&&cameraLimited==oracle.counts["boomLimited"]&&cameraClear==oracle.counts["boomClear"]&&fullBoomSame==oracle.counts["fullBoomEqual"],"complete actual source partition")
        print("NULL_ROCK_COMPONENT_PASS rocks=\(rocks.count) walls=\(oracle.walls.count) face=\(face) rounded=\(rounded) clear=\(clear) negativeCorners=\(negative) acceptedNonTip=\(accepted) tipsRefused=\(tip) projectionOnly=\(project) occupancy=\(oracle.occupancy.count) floorQueries=\(oracle.floors.count) selectedRockFloors=\(selectedFloor) sourceFullFloorEqual=\(fullFloorSame) camera=\(oracle.camera.count) cameraLimited=\(cameraLimited) cameraClear=\(cameraClear) sourceFullCameraEqual=\(fullBoomSame) numericComparisons=\(comparisons) geometryMax=\(maxGeometry) responseMax=\(maxResponse) cameraMax=\(maxCamera) liveAdmission=false")
    }
}
