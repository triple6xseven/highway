#!/usr/bin/env python3
"""Adapt the two authenticated source Stage probes to the exact hardened scope41 graph.
No code graph mutation; generation of one disposable @main test suite only.
"""
from pathlib import Path
import hashlib,sys
EAST='8b496a9f21a4e7d5a0d87e3148fa2c78dfefb810fd2fa3744aa1231fb00bfb9b';SOUTH='97c34d883bb36220f6a3f88818f3b50df402feb8df901bb369c0d00ac8c75e1f'
ETAPE='cde6cd52c27408e5a4ce27758e9f10926a019adb32266eed76b019a7a96544ff';STAPE='73625df354ea4469c8c74e8401cd5c15cfd42a2860b2e03f36f641db1f872a22'
def pinned(p,h):
 b=p.read_bytes();assert hashlib.sha256(b).hexdigest()==h,p;return b.decode()
def edit(s,a,b,n=1):
 assert s.count(a)==n,(a[:120],s.count(a),n);return s.replace(a,b)
def adapt(s,which):
 east=which=='East';tape=ETAPE if east else STAPE;scope='.hostEast172' if east else '.hostSW205';factory='qualificationForEast172Host' if east else 'qualificationForSW205RoadHost';observe='observeEast172SourceHost' if east else 'observeSW205RoadSourceHost'
 s=edit(s,'@main @MainActor enum StageChecks {',f'@MainActor enum {which}RouteChecks {{')
 a=s.index('    static func main()throws {');b=s.index('        require(w.rows.count==',a)
 s=s[:a]+'''    static func run(root:URL,route:URL)throws {
        let physicalRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true)
        let heightRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let oldDomain=CityExpandedWorldDomain.extended39,newDomain=CityExpandedWorldDomain.extended41
        require(CityExpandedWorldDomain.product == oldDomain && newDomain.available && CityTileGrid.asterionSceneIDs==newDomain.tileIDs,"explicit candidate only, shipping selection stays39")
        let old=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:oldDomain,heightRoot:heightRoot)
        let candidate=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:newDomain,heightRoot:heightRoot)
        let reg=try CityTrafficRegistry(data:candidate.registry)
        require(old.registry==candidate.registry,"same traffic owner bytes")
        let routeBytes=try Data(contentsOf:route)
        require(CityArchiveDigest.hex(routeBytes)=="'''+tape+'''","exact independent original input tape")
        let w=try JSONDecoder().decode(Witness.self,from:routeBytes)
'''+s[b:]
 a=s.index('        let old=CityHeliosProductAssets(');b=s.index('        let point=NativeInputPoint',a);s=s[:a]+s[b:]
 s=edit(s,'let isNew=physical.scope == '+scope,'let isNew=physical.scope == newDomain.scope\n            let domain=isNew ? newDomain:oldDomain')
 s=edit(s,f'CityHeliosProductSession.{factory}(legacy.stageAssets,physical:physical,streamDigest:stream,digest:digest)', 'CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)')
 s=edit(s,f'session.{observe}(run:run,width:986,height:455)','session.observeSelectedOrbitalHost(run:run,width:986,height:455)')
 s=edit(s,'let run=try session.resume(),owner=session.physicalOwnerForHost', '''let run=try session.resume(),owner=session.physicalOwnerForHost
            let start=session.readout.snapshot
            require(start.ticks==0 && start.pose.body.x==0 && start.pose.body.z==127 && start.pose.body.azimuth==0 && session.readout.physicsTileIDs==CityTileGrid.scopeIDs,"actual default Orbital constructor")''')
 s=edit(s,'func frame(_ id:Int)throws {','@MainActor func frame(_ id:Int)throws {')
 # Report actual typed unexpected fault, not only generic fail-fast.
 s=edit(s,'                    require(!isNew && step.readout.snapshot==prev', '                    print("SCOPE41_'+which.upper()+'_REFUSAL isNew=\\(isNew) tick=\\(i+1) phase=\\(step.readout.phase) evidence=\\(String(describing:session.routeStopEvidence))")\n                    require(!isNew && step.readout.snapshot==prev')
 s=edit(s,'                require(!session.presentationAvailable,"source packet cannot fake display")','                require(!session.presentationAvailable,"source packet cannot fake display")')
 s=edit(s,'maxResidual=max(maxResidual,err)','maxResidual=max(maxResidual,err)')
 if east:
  s=edit(s,'map.sealed.count==39','map.sealed==newDomain.tileIDs && map.sealed.count==41')
  s=edit(s,'            var mapGrant=NativeCityMapAdmission()','            var mapChecks=0\n            var mapGrant=NativeCityMapAdmission()')
  s=edit(s,'                var arrivalHalo=Set<Int>()','''                let liveMap=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:s.ticks,sealed:domain.tileIDs,resident:step.readout.physicsTileIDs,atlas:atlas)
                require(liveMap.tile==q.owner && liveMap.point == NativeCityMapPoint(p.x+1080,p.z+1080),"exact per-tick source map marker")
                // Only 171↔172 becomes an internal seam; other combined
                // owner additions are checked by archive/map tests.
                if i==0 {
                    let edge=NativeCityMapSnapshot.tileOrigin(172)
                    let seam=(NativeCityMapPoint(edge.x,edge.z),NativeCityMapPoint(edge.x,edge.z+120))
                    let outline=liveMap.scopeEdges.contains{$0.0==seam.0 && $0.1==seam.1}
                    require(outline != isNew,"171↔172 exact old/new outline")
                }
                mapChecks+=1
                var arrivalHalo=Set<Int>()''')
  s=edit(s,'maxResidual=\\(maxResidual) actualDisplay=false','maxResidual=\\(maxResidual) mapChecks=\\(mapChecks) actualDisplay=false')
  s=s.replace('EAST172_STAGE_','SCOPE41_EAST172_STAGE_')
 else:
  s=edit(s,'        var baselineEdges=0\n','')
  s=edit(s,'var mapChecks=0, facade205=false, frameCount=0','var mapChecks=0, facade205=false, ground205=false, frameCount=0')
  s=edit(s,'if id==205 {visual205.formUnion(newIDs);facade205 = facade205 || p.facadeRows.contains{ $0.mesh.id==205 }}','''if id==205 {
                        visual205.formUnion(newIDs);facade205 = facade205 || p.facadeRows.contains{$0.mesh.id==205}
                        ground205 = ground205 || f.terrain.flatMap(\\.rows).contains{$0.owner==205}
                    }''')
  s=edit(s,'[0.0,0.4].contains(row.command.brake),"literal Stage-representable tape")','[0.0,0.4].contains(row.command.brake) && row.command.handbrake==0 && !row.command.nitro,"literal Stage-representable tape")')
  s=edit(s,'if isNew{require(!edge && map.scopeEdges.count==baselineEdges+2,"real 205 scope outline")}\n                    else{require(edge,"old 187 scope edge");baselineEdges=map.scopeEdges.count}','require(edge != isNew,"187↔205 exact old/new outline; no assumption about total perimeter after east addition")')
  s=edit(s,'&& !visual205.isEmpty && facade205,"no actual new-owner street geometry selected")','&& !visual205.isEmpty && facade205 && ground205,"no actual new-owner street/terrain/facade geometry selected")')
  s=edit(s,'                require(session.advance(at:2000,run:run)==nil && session.readout.snapshot==recovered.snapshot,"stale run after recover")','''                let m=try NativeCityMapSnapshot(x:body.x,z:body.z,azimuth:body.azimuth,tick:recovered.snapshot.ticks,sealed:domain.tileIDs,resident:recovered.physicsTileIDs,atlas:atlas)
                require(m.tile==205 && m.sealed==newDomain.tileIDs && m.sealed.count==41 && m.point==NativeCityMapPoint(body.x+1080,body.z+1080),"exact recovered map marker")
                do{_=try NativeCityMapSnapshot(x:body.x,z:body.z,azimuth:body.azimuth,tick:recovered.snapshot.ticks,sealed:oldDomain.tileIDs,resident:recovered.physicsTileIDs,atlas:atlas);fatalError("old sealed mask accepted new resident")}catch NativeCityMapError.invalidScope{}
                var mapGrant=NativeCityMapAdmission()
                let ticket=need(mapGrant.begin(focused:true,paused:true),"paused map grant")
                require(mapGrant.begin(focused:true,paused:true)==nil && mapGrant.close(ticket) && !mapGrant.close(ticket) && session.activeRun==nil && handlers.currentLease()==nil,"map never reopens drive")
                print("SCOPE41_SW205_STAGE_MAP_PASS owner=\\(m.tile) marker=\\(m.point.x),\\(m.point.z) sealed=\\(m.sealed.count) oldRejected=true paused=true")
                require(session.advance(at:2000,run:run)==nil && session.readout.snapshot==recovered.snapshot,"stale run after recover")''')
  s=edit(s,'facade205=\\(facade205) actualDisplay=false','facade205=\\(facade205) ground205=\\(ground205) actualDisplay=false')
  s=s.replace('SW205_STAGE_','SCOPE41_SW205_STAGE_').replace('SCOPE41_SCOPE41_SW205_STAGE_','SCOPE41_SW205_STAGE_')
 return s
if __name__=='__main__':
 east,south,out=map(Path,sys.argv[1:]);s=adapt(pinned(east,EAST),'East')+'\n'+adapt(pinned(south,SOUTH),'South')
 s+='''
@main @MainActor enum CombinedRoutes {
    static func main()throws{
        let a=CommandLine.arguments
        precondition(a.count==4,"resource root, exact East172 tape, exact SW205 tape")
        let root=URL(fileURLWithPath:a[1],isDirectory:true)
        let domain=CityExpandedWorldDomain.extended41
        let p=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName),domain:domain,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName))
        let legacy=try CityPracticeResourceBundle.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1/CityPracticeAssets"))
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        // Actual selected drawable factory, then prove it refuses input
        // without real display. Separate real physical-only test sessions
        // below use the same Orbital owner graph, never a fake permit.
        let normal=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:p,domain:domain,streamDigest:stream,digest:digest)
        precondition(normal.gate == .asterionDrawablePreview && normal.readout.phase == .paused(.initial) && normal.readout.snapshot.pose.body.x==0 && normal.readout.snapshot.pose.body.z==127 && normal.readout.physicsTileIDs==CityTileGrid.scopeIDs && !normal.presentationAvailable)
        let handlers=normal.handlers()!;precondition(normal.confirmAttachment(true));normal.setFocused(true);normal.certifyLayout(true)
        let initial=try normal.beginDrawablePreview(),interval=normal.initialDrawableInterval(run:initial)!
        precondition(interval.committed==0 && handlers.currentLease()==nil && !normal.presentationAvailable && !normal.inputStatus.accepting)
        precondition(normal.advance(at:900,run:initial)==nil && normal.readout.snapshot.ticks==0)
        try normal.retire()
        print("SCOPE41_ACTUAL_INITIAL_HOST_PASS originalOrbital=true zeroTicks=true noFakePermit=true shippingProduct39=true")
        try EastRouteChecks.run(root:root,route:URL(fileURLWithPath:a[2]))
        try SouthRouteChecks.run(root:root,route:URL(fileURLWithPath:a[3]))
        print("SCOPE41_BOTH_STAGE_HOST_PASS actualSelectedFactory=true originalEastAndSouth=true old39Atomic=true new41=true physicalDevice=false")
    }
}
''';out.write_text(s)
 print('SCOPE41_ROUTES_SOURCE_LOCKED',hashlib.sha256(s.encode()).hexdigest())
