import Foundation
@main @MainActor enum ProfiledRockChecks {
    typealias O=ProfiledRockOracle
    static func require(_ yes:Bool,_ what:@autoclosure ()->String){O.require(yes,what())}
    static func main()throws {
        let a=CommandLine.arguments;require(a.count==5,"cooked heightRoot combined41 split oracle")
        let cooked=URL(fileURLWithPath:a[1]),height=URL(fileURLWithPath:a[2]),archive=URL(fileURLWithPath:a[3]),root=URL(fileURLWithPath:a[4])
        let entries=try O.entries(root),o=try O.meta(root,entries)
        let store=try CityFullCollisionStore(fileURL:cooked.appendingPathComponent("collision.bin"),manifestURL:cooked.appendingPathComponent("collision.json"))
        let oldBytes=try Data(contentsOf:archive);require(CityArchiveDigest.hex(oldBytes)=="3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69","old41 unchanged byte identity")
        let old=try CityTileArchive(data:oldBytes,scope:.qualifiedAsterionCombinedX47,heightRoot:height)
        require(old.tileIDs.count==41&&old.staticCount==172&&old.streetCount==1519,"old41 actual source boundaries")
        let impulse=try CityGroundedWallResponseKernel(archive:old,referenceTrig:.node24LinuxX64)
        let cache=try CityTileCache(archive:old,capacity:4),lease=cache.begin()
        let wanted=Set(o.family.map(\.serial));require(wanted.count==110&&CityProfiledRockProof.records.map(\.serial)==o.family.map(\.serial)&&o.nulls.count==37,"source partition")
        var rocks=[Int:CityProfiledRockContact](),tiles=[Int:CityFullCollisionTile](),rejected=Set<Int>(),families=[String:Int](),allCells=0,oldCells=0,positive=0
        for m in o.masks {
            let t=try store.verifiedTile(m.id),b=try CitySourceWallBroadphase(source:t)
            require(b.rows==m.rows&&b.nearby==m.nearby&&t.wallRows==m.rows,"full original negative mask \(m.id)")
            var w:CityTileWindow?=nil
            if old.tileIDs.contains(m.id){w=try cache.admit([m.id],lease:lease);require(w != nil,"existing admitted old41")}
            for j in 0..<16{for i in 0..<16 {
                let x=Double(t.x)+7.5*(Double(i)+0.5),z=Double(t.z)+7.5*(Double(j)+0.5)
                let expected=m.rows[j]&(UInt16(1)<<i) != 0 ? m.nearby:[],got=try b.candidates(x:x,z:z)
                require(got==expected,"source order \(m.id)");allCells+=1;if !got.isEmpty{positive+=1}
                if let w{require(try w.wallCandidateIDs(x:x,z:z)==got,"old actual mask same");oldCells+=1}
            }}
            for r in t.staticRecords where r.kind == .rock {
                if wanted.contains(r.serial){let p=try CityProfiledRockContact(source:t,serial:r.serial)
                    require(p.ownerID==t.id&&rocks.updateValue(p,forKey:r.serial)==nil&&old.staticCollider(r.serial)==nil,"owner-local original profile, not new activation")
                    tiles[t.id]=t
                    let k:String;switch p.family{case .orchid:k="orchid";case .fen:k="fen";case .lyra:k="lyra"};families[k,default:0]+=1
                }else{do{_=try CityProfiledRockContact(source:t,serial:r.serial);fatalError("null profile wrongly accepted")}catch CityProfiledRockContact.Failure.source{rejected.insert(r.serial)}}
            }
        }
        require(Set(rocks.keys)==wanted&&rejected==Set(o.nulls)&&families==["orchid":58,"fen":17,"lyra":35]&&allCells==82944&&oldCells==10496&&positive==17193,"all profile source identities and source masks")
        require(cache.retire(lease),"old cache retired")
        let first=o.family[0],source=tiles[first.owner]!,b=source.staticRecords.first{$0.serial==first.serial}!
        let altered=CityFullStaticRecord(serial:b.serial,kind:b.kind,x:b.x,y:b.y,z:b.z,w:b.w.nextUp,d:b.d,h:b.h,top:b.top,area:b.area,
            extensionMouth:b.extensionMouth,heliosPost:b.heliosPost,marketCounter:b.marketCounter,tapeBeachShelter:b.tapeBeachShelter,galleryLamp:b.galleryLamp,glasslineCourt:b.glasslineCourt,
            meetGate:b.meetGate,districtFixture:b.districtFixture,vistaSupport:b.vistaSupport,shelterId:b.shelterId,stage:b.stage,mouthRail:b.mouthRail,orchidStem:b.orchidStem,copperStem:b.copperStem)
        let tampered=CityFullCollisionTile(id:source.id,x:source.x,z:source.z,region:source.region,seed:source.seed,staticOwned:source.staticOwned,staticNearby:source.staticNearby,wallRows:source.wallRows,
            streetOwned:source.streetOwned,contactBins:source.contactBins,staticRecords:source.staticRecords.map{$0.serial==b.serial ? altered:$0},streetRecords:source.streetRecords,pool:source.pool,ramps:source.ramps,encodedBytes:source.encodedBytes)
        do{_=try CityProfiledRockContact(source:tampered,serial:first.serial);fatalError("one-ULP tamper accepted")}catch CityProfiledRockContact.Failure.source{}
        let wrong=try store.verifiedTile((source.id+1)%324)
        do{_=try CityProfiledRockContact(source:wrong,serial:first.serial);fatalError("wrong owner accepted")}catch CityProfiledRockContact.Failure.source{}
        print("PROFILED_ROCK_IDENTITY_PASS count=\(rocks.count) orchid=58 fen=17 lyra=35 nullRejected=37 allMaskCells=\(allCells) old41MaskCells=\(oldCells) positiveMaskCells=\(positive) tamperedRejected=true ownerRejected=true")
        var comparisons=0,geomMax=0.0,responseMax=0.0,wallCount=0,core=0,spur=0,clear=0,projection=0,negativeRect=0,positiveOutsideRect=0,above=0,spurs=[0,0,0,0],spurIDs=[String:Int](),inside=0,floorCount=0,rockFloor=0,roofCorners=0,priorCount=0,priorSelected=0,invalidAir=0
        func numbers(_ v:[Double],_ w:[Double],_ label:String,_ maxErr:inout Double){
            require(v.count==w.count,"same words")
            for (i,p) in zip(v,w).enumerated(){let e=abs(p.0-p.1),bound=max(2e-12,abs(p.1)*2e-13)
                require(e.isFinite&&e<=bound,"\(label)[\(i)] \(p.0) != \(p.1), err \(e)");maxErr=max(maxErr,e);comparisons+=1}
        }
        func state(_ v:CityWallState,_ w:CityWallState,_ label:String){
            let p=v.body,q=w.body,h=v.history,g=w.history
            require(p.airborne==q.airborne&&p.reverse==q.reverse&&h.hits==g.hits&&h.gameHits==g.gameHits&&h.hitSide==g.hitSide&&(h.hitArm==nil)==(g.hitArm==nil),"discrete \(label)")
            numbers([p.x,p.z,p.altitude,p.mx,p.mz,p.azimuth,p.s,p.yawRate,p.rollRate,p.pitchRate,p.airV,p.tumbleRoll,p.tumblePitch,p.bankRate,p.endRate],
                    [q.x,q.z,q.altitude,q.mx,q.mz,q.azimuth,q.s,q.yawRate,q.rollRate,q.pitchRate,q.airV,q.tumbleRoll,q.tumblePitch,q.bankRate,q.endRate],label,&responseMax)
            numbers([h.invulnerable,h.impact,h.impactSpeed,h.scrape,h.bump,h.hitArm ?? 0],[g.invulnerable,g.impact,g.impactSpeed,g.scrape,g.bump,g.hitArm ?? 0],label,&responseMax)
        }
        try O.visit(O.Wall.self,root:root,key:"walls",entries:entries){r in
            let rock=rocks[r.serial]!,p=r.input.body,label="wall \(wallCount) serial \(r.serial) \(r.group)";wallCount+=1
            let got=try rock.query(x:p.x,z:p.z,altitude:p.altitude,azimuth:p.azimuth)
            if let source=r.hit,let g=got {
                require(g.serial==r.serial && !source.hasSolid && !source.hasVertical && !r.tip,"original shaped non-rollable branch \(label)")
                let part:Int;switch g.part{case .core:part=0;core+=1;case .spur(let i):part=i+1;spur+=1;spurs[i]+=1;spurIDs[String(r.serial),default:0]+=1;if p.altitude>=rock.source.top-0.035{above+=1}}
                require(part==r.part,"source ordered core/spur \(label)")
                numbers([g.nx,g.nz,g.depth,g.forward,g.right,g.low,g.high,g.projectedX,g.projectedZ],
                        [source.nx,source.nz,source.depth,source.forward,source.right,source.low,source.high,r.expected.body.x,r.expected.body.z],label,&geomMax)
                if !r.rect{positiveOutsideRect+=1}
                // Airborne, nonzero air velocity and existing rigid angular
                // momentum remain explicitly refused by real grounded owner.
                if invalidAir<110 {
                    var a=r.input;a.body.airborne=true;a.body.airV=1
                    do{_=try impulse.profiledRockComponentProbe(a,rock:rock);fatalError("airborne accepted")}catch CityWallError.unsupportedScope{invalidAir+=1}
                    a=r.input;a.body.tumbleRoll=0.1
                    do{_=try impulse.profiledRockComponentProbe(a,rock:rock);fatalError("tumbling accepted")}catch CityWallError.unsupportedScope{}
                }
            }else{require(r.hit==nil&&got==nil,"source actual hit/no-hit \(label)");clear+=1;if r.rect{negativeRect+=1}}
            let result=try impulse.profiledRockComponentProbe(r.input,rock:rock)
            require((result.1==nil)==(r.hit==nil),"actual shaped pressure response presence \(label)")
            if let strike=result.1 {
                require(strike.projectionOnly==r.projection&&strike.heightArm==0&&strike.rotMass==0&&result.0.body.bankRate==0&&result.0.body.endRate==0,"original actual shaped no trip \(label)")
                if strike.projectionOnly{projection+=1}
            }
            state(result.0,r.expected,label)
        }
        try O.visit(O.Inside.self,root:root,key:"occupancy",entries:entries){r in
            let rock=rocks[r.serial]!;inside+=1
            require(try rock.sourceOccupancy(x:r.x,y:r.y,z:r.z,margin:r.margin)==r.one,"source original prop-point occupancy")
            require(try rock.sourceOccupancy(x:r.x,y:r.y,z:r.z,margin:r.margin,propPlacement:true)==r.placed&&r.placed==r.one,"source prop placement exact")
        }
        try O.visit(O.Floor.self,root:root,key:"floors",entries:entries){r in
            let rock=rocks[r.serial]!;floorCount+=1
            require(try rock.crownContains(x:r.x,z:r.z)==r.crown,"exact painted crown")
            let y=try rock.floor(x:r.x,z:r.z,altitude:r.altitude,priorY:r.prior)
            require((y != nil)==r.selected,"actual original selected support")
            if let y{require(y==r.y&&r.gx==0&&r.gz==0,"original actual flat crown support gradient");rockFloor+=1}
            if r.rect && !r.crown{roofCorners+=1}
        }
        try O.visit(O.Prior.self,root:root,key:"priorFloors",entries:entries){r in
            let rock=rocks[r.serial]!;priorCount+=1
            let y=try rock.floor(x:r.x,z:r.z,altitude:r.altitude,priorY:r.prior)
            require((y != nil)==r.selected,"actual injected strict prior decision")
            if let y{require(y==rock.source.top&&r.prior<y&&r.crown,"crown prior support");priorSelected+=1}
        }
        let c=o.counts
        require(wallCount==77430&&core==c.core&&spur==c.spur&&clear==c.clear&&projection==c.projection&&negativeRect==c.negativeRect&&positiveOutsideRect==c.positiveOutsideRect&&above==c.spurAboveNominal&&spurs==c.spurCases&&spurIDs==c.spurIDs&&spurIDs.count==35&&inside==133650&&floorCount==44550&&rockFloor==c.rockFloor&&roofCorners==c.roofCorners&&priorCount==26730&&priorSelected>0&&invalidAir==110,"all original profile component witnesses")
        print("PROFILED_ROCK_COMPONENT_PASS walls=\(wallCount) core=\(core) spur=\(spur) clear=\(clear) projectionOnly=\(projection) rectangleFalseCandidate=\(negativeRect) actualHitsOutsideRect=\(positiveOutsideRect) allLyra=\(spurIDs.count) spurByIndex=\(spurs) spurAboveNominal=\(above) occupancy=\(inside) floors=\(floorCount) selectedCrown=\(rockFloor) rectOutsideCrown=\(roofCorners) strictPrior=\(priorCount) priorSelected=\(priorSelected) numeric=\(comparisons) geometryMax=\(geomMax) responseMax=\(responseMax) airRefused=\(invalidAir) tumbleRefused=\(invalidAir) liveAdmission=false")
    }
}
