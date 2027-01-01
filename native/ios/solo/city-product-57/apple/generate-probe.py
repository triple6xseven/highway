#!/usr/bin/env python3
"""Generate bounded selected-product 48 Apple offscreen proof from exact prior 41 probe.
Source-only generator. It changes no product owner implementation.
"""
from pathlib import Path
import hashlib,sys
p,out=map(Path,sys.argv[1:]);raw=p.read_bytes();sha=lambda b:hashlib.sha256(b).hexdigest();assert sha(raw)=='2da9e96143d86c8e4392d0af7f030eb510ac464e65a3db3fed0fb0632340a30e';s=raw.decode();prefix=s.split('        // One executable/compilation; each real Stage gets its own fresh')[0];tail=s[len(prefix):];
def edit(text,a,b,n=1):
 assert text.count(a)==n,(a[:120],text.count(a),n);return text.replace(a,b)
prefix=edit(prefix,'a.count==11','a.count==12')
a='''        #if HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE
        let expectedProduct=CityExpandedWorldDomain.extended41
        let domain=CityExpandedWorldDomain.product
        #else
        let expectedProduct=CityExpandedWorldDomain.extended39
        let domain=CityExpandedWorldDomain.extended41
        #endif
        try need(CityExpandedWorldDomain.product == expectedProduct && domain == .extended41 && domain.available,"actual compiled default and explicitly authenticated scope41")'''
b='''        // This is the actual strict product48 selector, not a scope qualification override.
        let expectedProduct=CityExpandedWorldDomain.extended48
        let domain=CityExpandedWorldDomain.product
        try need(domain == expectedProduct && domain.available && CityTileGrid.asterionSceneIDs==domain.tileIDs,"actual compiled product48 selected domain")
        #if HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION
        let testLight=true
        #else
        let testLight=false
        #endif'''
prefix=edit(prefix,a,b).replace('archive.tileIDs.count==41','archive.tileIDs.count==48').replace('archive.seekReads==41','archive.seekReads==48').replace('SCOPE41','SCOPE48').replace('scope=41','scope=48').replace('futureActivationFlag=\\(expectedProduct == .extended41)','actualProductFlag=true').replace('let palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:lab.appendingPathComponent("frame/advanced-palm-city-x34/fixtures/PalmCityPlacements.json")),archive:archive)','let palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:lab.appendingPathComponent("frame/advanced-palm-city-x34/fixtures/PalmCityPlacements.json")),archive:archive)\n        try need(palms.physicalIDs.count==26&&palms.matchesPhysicalArchive(archive),"actual exact wave48 palm source")')
start=tail.index('        struct RouteState:Decodable');end=tail.index('        let atlas=',start)
new='''        struct Hit:Decodable {let id,seq:Int;let at,vx,vz:Double,sound:String,vxNegZero,vzNegZero:Bool}
        struct RouteState:Decodable {
            let x,z,y,a,mx,mz,yaw,s:Double,ground:String,hits:Int,reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int,roadDistance:Double,district:String,zone:Int
            let streetEvents:[Hit]?
        }
        struct RouteRow:Decodable {let command:PassAssistCommand,state:RouteState}
        struct Point:Decodable {let x,z,azimuth:Double,s:Double?}
        struct Route:Decodable {
            let label,sourceRevision,sourceTree:String,sourceNoTravel:Bool,spawn:Point,owners:[Int],rows:[RouteRow],first:[String:Int],roadTicks,recoverOwner:Int,trafficTicks:[Int],recovery:Point,recoveryDelta:Double
        }
        struct Spec {let label,sha:String,ticks:Int,owners:[Int],first:[Int:Int],roadTicks,recoverOwner:Int,trafficTicks:[Int],route:Route}
        struct Expected {let label,sha:String,ticks:Int,owners:[Int],first:[Int:Int],roadTicks,recoverOwner:Int,trafficTicks:[Int]}
        var expected:[Expected]=[
            .init(label:"east-clean",sha:"21802f6b72c8ca6a5318065c956336635a6259caf0487bcf7990b32bc5135aad",ticks:4170,owners:[189,190,191,173,155,137],first:[190:1056,191:1983,173:2044,155:3047,137:3945],roadTicks:4146,recoverOwner:137,trafficTicks:[]),
            .init(label:"south206",sha:"c93c842239266192224a382aa7ee224960aeeb6e08d7d72a3f81e0c2e828c0c1",ticks:2321,owners:[189,188,206],first:[188:2,206:2145],roadTicks:2321,recoverOwner:206,trafficTicks:[]),
            .init(label:"south208209",sha:"c83a8488aa8750b7c992d5a0bf0a184fc0ac0ebd3b3d97ad058dfed8d426fa7d",ticks:4242,owners:[189,190,208,209],first:[190:1334,208:3764,209:3938],roadTicks:4043,recoverOwner:209,trafficTicks:[]),
            .init(label:"east-traffic",sha:"bd2fabd2f53c854ab070163ffc8a8af5b6f4a32d329519047840e72bc2f8bb1f",ticks:5478,owners:[189,190,191,173,155,137],first:[190:1340,191:2604,173:2741,155:3980,137:5179],roadTicks:5478,recoverOwner:137,trafficTicks:[2616,2894])]
        if testLight {expected.append(.init(label:"south-urn",sha:"095f069826bfe2708b95ca86a983452fed3e5cb9fe074f498bd9cf1505cfddd0",ticks:4558,owners:[189,190,208,209],first:[190:1334,208:3764,209:3938],roadTicks:4041,recoverOwner:209,trafficTicks:[]))}
        var specs=[Spec]()
        for (i,e) in expected.enumerated(){
            let data=try Data(contentsOf:URL(fileURLWithPath:a[7+i]));try need(CityArchiveDigest.hex(data)==e.sha,"exact original route bytes \\(e.label)")
            let r=try JSONDecoder().decode(Route.self,from:data),first=Dictionary(uniqueKeysWithValues:r.first.map{(Int($0.key)!,$0.value)})
            try need(r.sourceRevision==CityTileGrid.sourceRevision&&r.sourceTree==CityTileGrid.sourceTree&&r.sourceNoTravel&&r.label==e.label&&r.rows.count==e.ticks&&r.owners==e.owners&&first==e.first&&r.roadTicks==e.roadTicks&&r.recoverOwner==e.recoverOwner&&r.trafficTicks==e.trafficTicks&&r.spawn.x==0&&r.spawn.z==127&&r.spawn.azimuth==0&&r.spawn.s==0&&r.recoveryDelta>8&&r.recoveryDelta<24,"exact source route identity \\(e.label)")
            specs.append(.init(label:e.label,sha:e.sha,ticks:e.ticks,owners:e.owners,first:e.first,roadTicks:e.roadTicks,recoverOwner:e.recoverOwner,trafficTicks:e.trafficTicks,route:r))
        }
        let newIDs:Set<Int>=[137,155,173,191,206,208,209]
'''
tail=tail[:start]+new+tail[end:];tail=tail.replace('CityExpandedWorldDomain.extended39','CityExpandedWorldDomain.extended41').replace('scope41','scope48').replace('Scope41','Scope48').replace('SCOPE41','SCOPE48').replace('map.sealed.count==41','map.sealed.count==48').replace('old39 accepted','old41 accepted')
tail=edit(tail,'var owners=[189],rendered=Set<Int>(),newProps=Set<Int>(),window=routeStage.readout.physicsTileIDs','var owners=[189],rendered=Set<Int>(),newProps=[Int:Set<Int>](),window=routeStage.readout.physicsTileIDs')
tail=edit(tail,'var routeMax=0.0,firstEntry=0,frames=0,observed=0,peak=window.count,roadTicks=0,mapChecks=0,windowChanges=0','var routeMax=0.0,first=[Int:Int](),frames=0,observed=0,peak=window.count,roadTicks=0,mapChecks=0,windowChanges=0,trafficTicks=[Int](),lastTraffic=0')
tail=edit(tail,'var targetGround=false,targetFacade=false','''var groundOwners=Set<Int>(),facadeOwners=Set<Int>(),originalUrnVisible=false,actualUrnHidden=false,seenUrnHit=false
            // Fixed first/middle/last samples for every genuinely driven new owner;
            // include traffic/prop event frames, not a gratuitous full-rate GPU soak.
            let traversed=Set(journey.owners).intersection(newIDs)
            var midSamples=Set<Int>()
            for id in traversed {
                let ts=journey.rows.enumerated().filter{$0.element.state.owner==id}.map{$0.offset+1}
                try need(!ts.isEmpty,"actual witness owner interval")
                for n in [0,ts.count/3,ts.count/2,ts.count*2/3,ts.count-1]{midSamples.insert(ts[n])}
            }
            if spec.label=="south-urn"{midSamples.formUnion([4250,4260,4270,4278,4279,4280,4290,4300,4310,4330,4340,4350])}''')
a='''                    if id==spec.target{
                        newProps.formUnion(Set(street.batches.flatMap(\\.ids)).intersection(spec.props))
                        targetGround = targetGround || f.terrain.flatMap(\\.rows).contains{$0.owner==spec.target}
                        targetFacade = targetFacade || p.facadeRows.contains{$0.mesh.id==spec.target}
                    }'''
b='''                    if traversed.contains(id){
                        var props=newProps[id,default:[]]
                        for sid in street.batches.flatMap(\\.ids){if let q=archive.streetCollider(sid),try CityTileGrid.owner(q.x,q.z)==id{props.insert(sid)}}
                        newProps[id]=props
                        if f.terrain.flatMap(\\.rows).contains(where:{$0.owner==id}){groundOwners.insert(id)}
                        if p.facadeRows.contains(where:{$0.mesh.id==id}){facadeOwners.insert(id)}
                    }
                    if spec.label=="south-urn" {
                        let snap=p.source.sourceReadout.snapshot,visible=street.batches.flatMap(\\.ids).contains(3958)
                        if snap.streetHistory.total==0 && visible{originalUrnVisible=true}
                        if snap.streetHistory.active.contains(where:{$0.id==3958}) {
                            try need(!visible,"actual source render hides original broken urn")
                            let b=snap.pose.body
                            let i=X44StreetInput(eye:p.source.camera.view.eye,planes:p.source.camera.terrainInput.planes,body:SIMD3(b.x,b.altitude,b.z),trafficClock:snap.trafficHistory!.clock,reach:p.source.camera.terrainInput.reach)
                            let undamaged=try selector.select(i).batches.flatMap(\\.ids).contains(3958)
                            actualUrnHidden = actualUrnHidden || undamaged
                        }
                    }'''
tail=edit(tail,a,b)
tail=edit(tail,'props=\\(newProps.sorted())','propsByOwner=\\(newProps.mapValues{$0.sorted()})',2)
a='''                    if let district=q.district{try need(map.district==district,"original district marker")}
                    if let zone=q.zone{try need(atlas.zone(b.x,b.z)==zone,"original zone marker")}
                    if q.roadDistance<8&&(spec.label=="east172"||id==spec.target){roadTicks+=1}'''
b='''                    try need(map.district==q.district&&atlas.zone(b.x,b.z)==q.zone,"original district/zone marker")
                    if q.roadDistance<8{roadTicks+=1}
                    if let hits=q.streetEvents {
                        try need(s.streetHistory.active.count==hits.count,"exact source hit count")
                        for (h,j) in zip(s.streetHistory.active,hits){try need(h.id==j.id&&h.seq==j.seq&&h.sound==j.sound&&abs(h.at-j.at)<1e-5&&h.vx==j.vx&&h.vz==j.vz&&(h.vx==0&&h.vx.sign == .minus)==j.vxNegZero&&(h.vz==0&&h.vz.sign == .minus)==j.vzNegZero,"exact source event words")}
                        if s.streetHistory.total>0{try need(s.streetHistory.total==1&&s.streetHistory.revision==1&&s.streetHistory.active.map(\\.id)==[3958]&&s.streetHistory.audio?.id==3958&&s.streetHistory.queue.map(\\.id)==[3958],"actual same original single urn hit");seenUrnHit=true}
                    }'''
tail=edit(tail,a,b)
tail=edit(tail,'                if id==spec.target&&firstEntry==0{firstEntry=t}','''                if changed&&first[id]==nil{first[id]=t}
                let traffic=s.trafficHistory?.destroyed ?? -1,trafficChanged=traffic != lastTraffic
                if trafficChanged{trafficTicks.append(t);lastTraffic=traffic}''')
tail=edit(tail,'if t==0||changed||swap||t==journey.rows.count','if t==0||changed||swap||trafficChanged||midSamples.contains(t)||t==journey.rows.count')
a='''            try need(owners==journey.owners&&rendered==Set(owners)&&firstEntry==spec.entry&&frames+observed==journey.rows.count+1&&mapChecks==journey.rows.count&&targetGround&&targetFacade && !newProps.isEmpty,"all exact original rendered owners and target geometry \\(spec.label)")
            if let expected=spec.expectedRoadTicks{try need(roadTicks==expected,"original road coverage")}'''
b='''            let propOwners=Set(newProps.filter{!$0.value.isEmpty}.keys)
            try need(owners==journey.owners&&rendered==Set(owners)&&first==spec.first&&frames+observed==journey.rows.count+1&&mapChecks==journey.rows.count&&groundOwners==traversed&&facadeOwners==traversed&&propOwners==traversed&&roadTicks==spec.roadTicks&&trafficTicks==spec.trafficTicks,"all exact original rendered owners, event and actual terrain/facades/props \\(spec.label)")
            if spec.label=="south-urn"{try need(seenUrnHit&&originalUrnVisible&&actualUrnHidden,"original actual visible→broken urn state and hit")}
            else{try need(!seenUrnHit,"no candidate prop state on baseline tape")}'''
tail=edit(tail,a,b)
tail=tail.replace('spec.recovery.','journey.recovery.').replace('firstEntry=\\(firstEntry)','firstEntry=\\(first)').replace('targetGround=\\(targetGround) targetFacade=\\(targetFacade)','groundOwners=\\(groundOwners.sorted()) facadeOwners=\\(facadeOwners.sorted()) trafficTicks=\\(trafficTicks) urnHit=\\(seenUrnHit) urnVisible=\\(originalUrnVisible) urnHidden=\\(actualUrnHidden)')
tail=edit(tail,'try need(ticks==14140&&frames+observed==14143&&CityExpandedWorldDomain.product == expectedProduct,"all exact routes; compiled selection unchanged")','try need(ticks==(testLight ? 20769:16211)&&frames+observed==ticks+specs.count&&CityExpandedWorldDomain.product == expectedProduct,"all exact routes; actual product selection unchanged")')
tail=edit(tail,'routes=3 ticks=', 'routes=\\(specs.count) lightQualification=\\(testLight) ticks=')
tail=tail.replace('sameHardenedSource=true','sameSelectedProductSource=true').replace('futureActivationFlag=\\(expectedProduct == .extended41)','actualProductFlag=true')
out.write_text(prefix+tail)
