"""Time the exact Build49 Mac offscreen route; no iOS link or new IPA."""
import hashlib
import importlib.util
import platform
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
BASE = HERE.parent / "city-asterion-product-drawable"
ADMISSION = HERE.parent / "city-expanded-admission"
GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"
RESOURCE = "726353cfa74df979985c38ddce3e61a4d08930ca19f3d8908ec82b28536406c7"
SHADER = "389439274c395b4da4274365e47968bf7e23397c6dc5461efe8a1ad3c92b981c"

def read(path, digest):
    b = path.read_bytes()
    assert hashlib.sha256(b).hexdigest() == digest, path
    return b

def edit(s, old, new):
    assert s.count(old) == 1, old[:100]
    return s.replace(old, new, 1)

def probe_source():
    prefix = read(BASE / "AppleProductSmoke.swift", "e00d1ea53aff927acdc7ae7526bcdbec5416ab45290064322d799be64bb7ad79").decode()
    prefix = prefix.split("        // Actual product (not the qualificationForMetalTest constructor).")[0]
    prefix = edit(prefix, "a.count==7", "a.count==8")
    prefix = edit(prefix, "CityHeliosPhysicalResourcesX44.load(root:physicalRoot)", "CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:.extended38)")
    prefix = edit(prefix, "CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionX44)", "CityTileArchive(data:physical.terrain,scope:physical.scope)")
    relic = read(HERE.parent / "city-expanded-relic-gpu" / "AppleRelicTail.swift.txt", "08213cfe122ddf7f8046854e71bae2d7f949710d8de85bd3a9bdd0e0ceed2261").decode()
    copy = relic[relic.index("        func copied("):relic.index("        func draw(")]
    tail = read(ADMISSION / "AppleContinuousTail.swift.txt", "841d085b1f991090b0b54faad9588b1b0073725e804f5eeee02011d51a2cb8dc").decode()
    tail = edit(tail, "a[8]", "a[7]")
    tail = edit(tail, "        var peakAllocated=device.currentAllocatedSize,renderedOwners=Set<Int>()",
r'''        var peakAllocated=device.currentAllocatedSize,renderedOwners=Set<Int>()
        struct Timing {
            let tick:Int,owner:Int,priorOwner:Int,ids:[Int],priorIDs:[Int],ns:UInt64
        }
        var timings=[Timing](),observedTimes=[(Int,UInt64)]()
        timings.reserveCapacity(journey.rows.count+1)
        observedTimes.reserveCapacity(journey.rows.count)
''')
    tail = edit(tail, '            let step=try nonnil(routeStage.advance(at:800+Double(t)*TickClock.stepSeconds,run:routeRun),"actual Apple physical callback")',
r'''            let advanceStart=DispatchTime.now().uptimeNanoseconds
            let advanceResult=routeStage.advance(at:800+Double(t)*TickClock.stepSeconds,run:routeRun)
            let advanceNS=DispatchTime.now().uptimeNanoseconds-advanceStart
            let step=try nonnil(advanceResult,"actual Apple physical callback")''')
    tail = edit(tail, "            let changed=routeOwners.last != at,windowChanged=routeWindow != ids",
r'''            let priorOwner=routeOwners.last!,priorIDs=routeWindow
            let changed=priorOwner != at,windowChanged=priorIDs != ids
            timings.append(.init(tick:t,owner:at,priorOwner:priorOwner,ids:ids,priorIDs:priorIDs,ns:advanceNS))''')
    tail = edit(tail, '                try need(try routeStage.observeExpandedQualificationForMetalTest(run:routeRun,width:w,height:h),"no material/draw work on skipped actual Apple interval")',
r'''                let observeStart=DispatchTime.now().uptimeNanoseconds
                let observed=try routeStage.observeExpandedQualificationForMetalTest(run:routeRun,width:w,height:h)
                let observeNS=DispatchTime.now().uptimeNanoseconds-observeStart
                try need(observed,"no material/draw work on skipped actual Apple interval")
                observedTimes.append((t,observeNS))''')
    tail = edit(tail, "        func p95(_ v:[Double])->Double{",
r'''        try need(timings.count==11263&&timings.enumerated().allSatisfy{$0.offset==$0.element.tick && $0.element.ns>0}&&observedTimes.count==routeSkipped,"complete timing samples")
        let committed=timings.dropFirst()
        let steady=committed.filter{$0.owner==$0.priorOwner && $0.ids==$0.priorIDs}
        let ownerOnly=committed.filter{$0.owner != $0.priorOwner && $0.ids==$0.priorIDs}
        let windowChanges=committed.filter{$0.ids != $0.priorIDs}
        try need(steady.count==11250&&ownerOnly.count==7&&windowChanges.count==5,"same exact transition partition as optimized host")
        func stats(_ group:String,_ rows:[(Int,UInt64)])throws{
            let s=rows.sorted{$0.1<$1.1}
            let max=try nonnil(s.last,"nonempty timing group")
            func q(_ fraction:Double)->Double{
                Double(s[min(s.count-1,Int(ceil(Double(s.count)*fraction))-1)].1)/1e6
            }
            print("ASHLEY_APPLE_STAGE_LATENCY group=\(group) count=\(s.count) p50Ms=\(q(0.5)) p95Ms=\(q(0.95)) p99Ms=\(q(0.99)) maxMs=\(Double(max.1)/1e6) maxTick=\(max.0) over8_33=\(s.filter{$0.1>8_333_333}.count) over16_67=\(s.filter{$0.1>16_666_667}.count)")
            for r in s.suffix(3).reversed(){print("ASHLEY_APPLE_STAGE_TAIL group=\(group) tick=\(r.0) ms=\(Double(r.1)/1e6)")}
        }
        print("ASHLEY_APPLE_STAGE_BASE baselineNs=\(timings[0].ns) ticks=11262 warmupExcluded=true")
        try stats("steady.advance",steady.map{($0.tick,$0.ns)})
        try stats("ownerOnly.advance",ownerOnly.map{($0.tick,$0.ns)})
        try stats("windowChange.advance",windowChanges.map{($0.tick,$0.ns)})
        try stats("observed.scene",observedTimes)
        for r in committed where r.owner != r.priorOwner || r.ids != r.priorIDs {
            print("ASHLEY_APPLE_STAGE_SEAM tick=\(r.tick) owner=\(r.priorOwner)->\(r.owner) tiles=\(r.priorIDs)->\(r.ids) advanceMs=\(Double(r.ns)/1e6)")
        }
        print("ASHLEY_APPLE_STAGE_LATENCY_PASS ticks=11262 windows=5 ownerOnly=7 steady=11250 actualOffscreen=true actualDrawable=false physicalDevice=false")
        func p95(_ v:[Double])->Double{''')
    return prefix + copy + tail + "    }\n}\n"

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m

def run(*a):
    subprocess.run(list(map(str, a)), check=True)

def main():
    if len(sys.argv)==3 and sys.argv[1]=="--emit-probe":
        Path(sys.argv[2]).write_text(probe_source())
        return
    check_plan = sys.argv[1:2] == ["--check-plan"]
    owner, graph, registry, facades, damage, route = map(lambda p:Path(p).resolve(),sys.argv[2:] if check_plan else sys.argv[1:])
    assert check_plan or platform.system()=="Darwin", "actual Mac Metal only"
    sys.path.insert(0,str(BASE))
    import overlay
    files={p.name:p.read_bytes() for p in graph.iterdir()}
    assert len(files)==314 and overlay.digest(files)==GRAPH
    damage_bytes=read(damage,"52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4")
    read(route,"1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293")
    build=load("build39",HERE.parent/"product-package/build.py")
    plan=load("package_plan",BASE/"package-plan.py")
    with tempfile.TemporaryDirectory(prefix="hwy-city-apple-profile-") as name:
        d=Path(name)
        _,manifest,*_=build.assembly.prepare(owner,d)
        flags=manifest["default_flags"]+[overlay.FLAG,"HIGHWAY_CITY_EXPANDED_RELICS","HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE"]
        rows,old_shader,shader_paths=build.assembly.asset_and_shaders(owner,d)
        assert build.assembly.sha(build.assembly.canonical(rows))==build.recipe.RESOURCE_SHA
        assert build.assembly.sha(build.assembly.canonical(old_shader))==build.recipe.SHADER_SHA
        prior=d/"old-facades"
        run(sys.executable,owner/"native/ios/city-lab/frame/helios-facade-loader-x36/prepare.py","--prepare",prior)
        extra=plan.plan(owner,registry,facades,prior)
        extra["CityHeliosPhysicalAssetsX44/terrain-asterion-38.json"]=damage_bytes
        full=plan.asset_rows(rows,extra)
        shader_paths,shader_rows=plan.shaders(owner,d,shader_paths)
        assert len(full)==95 and plan.sha(plan.canonical(full))==RESOURCE
        assert len(shader_paths)==13 and plan.sha(plan.canonical(shader_rows))==SHADER
        physical=d/"CityHeliosPhysicalAssetsX44"
        physical.mkdir()
        for n,b in extra.items():
            if n.startswith("CityHeliosPhysicalAssetsX44/"):
                (d/n).write_bytes(b)
        maclibs=d/"maclibs";maclibs.mkdir()
        for title,sources in ([] if check_plan else shader_paths.items()):
            airs=[]
            for j,source in enumerate(sources):
                air=d/f"{title}-macosx-{j}.air"
                run("xcrun","--sdk","macosx","metal","-std=metal3.0","-mmacosx-version-min=13.0","-fno-fast-math","-c",source,"-o",air)
                airs.append(air)
            run("xcrun","--sdk","macosx","metallib",*airs,"-o",maclibs/(title+".metallib"))
        # Identical offscreen inventory and only the established test-only
        # physical-owner extension; no UIKit, app target or extra edition.
        names={r["name"] for r in manifest["candidate"]}
        assert len(names)==192 and build.gpu.EXCLUDED<=names
        additional=set("CityMechanicalConfigurationX44.swift NativeGarageInitialAppearance.swift CityBuildingGlowOrder.swift CityBuildingGlowFrameMetal.swift CityBuildingGlowMetal.swift CityLandmarkDrawData.swift CityLandmarksMetal.swift NativeRelicHunt.swift NativeRelicCatalog.generated.swift NativeRelicDrawPlan.swift NativeCityRelicProgress.swift CityHeliosProductBindingX44.swift CityX44StreetPlacements.swift CityStreetSharedPacket.swift CityAsterionSourcePalette.swift CityBiomeAir.swift CityAsterionScenePacket.swift CityAsterionSceneMetal.swift CityAsterionParkedSort.swift CityAsterionCorePacket.swift CityAsterionDecoration.swift CityFacadeDynamic.swift CityBiomeAirMetal.swift CityShelterLedger.swift CityFirstPresentationGate.swift CityDriveLaunchReceipt.swift CityAsterionPresentationProof.swift CityPracticeFrameEvents.swift".split())
        include=(names-build.gpu.EXCLUDED)|additional
        assert include<=set(files)
        selected=[]
        for n in sorted(include):
            p=graph/n
            if n=="CityX33PreviewResources.swift":
                s=p.read_text()
                p=d/n;p.write_text(edit(s,build.gpu.LOADER,"#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n"))
            if n=="CityPracticeStage.swift":
                ext=read(ADMISSION/"AppleQualificationExtension.swift.txt","45d933b686b83620fa638071ff508f2098c0a6da20995837222ca65e774303ab").decode()
                p=d/n;p.write_text((graph/n).read_text()+"\n"+ext)
            selected.append(p)
        macflags=[f for f in flags if f not in ("HIGHWAY_NATIVE_UNIFIED_X34","HIGHWAY_RESTRICTED_PRACTICE")]+["HIGHWAY_CITY_STAGE_METAL_TEST"]
        probe=d/"AppleStageLatency.swift";probe.write_text(probe_source())
        if check_plan:
            print(f"ASHLEY_APPLE_STAGE_PLAN_PASS graphSHA={GRAPH} resources={len(full)} shaders={len(shader_paths)} macSwift={len(selected)} noMetal=true noIPA=true",flush=True)
            return
        run("xcrun","--sdk","macosx","swiftc","-swift-version","5","-parse-as-library","-O","-module-cache-path",d/"mac-cache",*[x for f in macflags for x in ("-D",f)],*selected,probe,"-o",d/"probe")
        for i in (1,2):
            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)
            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)
        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)

if __name__=="__main__":
    main()
