import Foundation
#if os(iOS) && !targetEnvironment(simulator) && !targetEnvironment(macCatalyst)
import UIKit
import Metal
#endif

/// X31 hardware-only one-shot qualification. The UI starts this explicitly.
/// Deliberately synchronous, because the exact offscreen GPU readback waits
/// for terminal execution. Never use as a gameplay tick or measure FPS here.
@MainActor enum CityX31DeviceProofRunner {
    private static var running=false

    static func run(bundle:Bundle = .main,progress:(String)->Void={_ in})throws->CityX31DeviceProofResult {
        let began=ProcessInfo.processInfo.systemUptime
        func elapsed()->Double {max(0,ProcessInfo.processInfo.systemUptime-began)}
        guard !running else {
            throw CityX31DeviceProofError(phase:"entry",code:CityX31ProofFault.runAlreadyActive.rawValue,
                completedPhases:[],elapsedSeconds:elapsed())
        }
        running=true;defer{running=false}
        var phase="deviceCapability",completed=[String](),durations=[String:Double]()
        var phaseStart=ProcessInfo.processInfo.systemUptime
        func enter(_ next:String) {
            phase=next;phaseStart=ProcessInfo.processInfo.systemUptime;progress(next)
        }
        func finish() {
            durations[phase]=max(0,ProcessInfo.processInfo.systemUptime-phaseStart)
            completed.append(phase)
        }
        // Never allow a simulated or Mac-hosted iPhone app to reach
        // source asset loading, Metal allocation, or a passing result.
        #if os(iOS) && !targetEnvironment(simulator) && !targetEnvironment(macCatalyst)
        do {
            enter("deviceCapability")
            guard let gpu=MTLCreateSystemDefaultDevice(),let queue=gpu.makeCommandQueue()
            else{throw CityX31ProofFault.deviceUnavailable}
            let info=ProcessInfo.processInfo
            try CityX31ProofPolicy.requireDevice(physicalIOSBuild:true,phone:UIDevice.current.userInterfaceIdiom == .phone,
                onMac:info.isiOSAppOnMac || info.isMacCatalystApp,appleFamily:gpu.supportsFamily(.apple4),
                deviceName:gpu.name,defaultIdentity:queue.device === gpu)
            finish()

            enter("fixtureAdmission")
            // Existing owner authenticates all 32 original leaves and
            // real native source owners, before actual Metal scene setup.
            let fixture=try CityX31DeviceFixture.load(in:bundle)
            let proof=try CityX31PerspectiveProof(bytes:fixture.perspective)
            finish()

            enter("metalLibraries")
            guard let root=bundle.resourceURL else{throw CityX31ProofFault.invalidLibrary}
            var libraryReceipts=[String:String]()
            func library(_ name:String,_ required:[String])throws->MTLLibrary {
                let url=root.appendingPathComponent(name+".metallib",isDirectory:false)
                let meta=try url.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey])
                guard meta.isRegularFile==true,meta.isSymbolicLink==false,
                      let size=meta.fileSize,(64...16_777_216).contains(size)
                else{throw CityX31ProofFault.invalidLibrary}
                let bytes=try Data(contentsOf:url)
                guard bytes.count==size else{throw CityX31ProofFault.invalidLibrary}
                let digest=CityArchiveDigest.hex(bytes)
                let lib=try gpu.makeLibrary(URL:url)
                guard lib.device === gpu,Set(required).isSubset(of:Set(lib.functionNames)),
                    CityArchiveDigest.hex(try Data(contentsOf:url))==digest
                else{throw CityX31ProofFault.invalidLibrary}
                libraryReceipts[name+".metallib"]=digest
                return lib
            }
            let terrainLib=try library("Terrain",["cityTerrainContextVertex","cityTerrainContextFragment"])
            let trafficLib=try library("Traffic",["highwayCityTrafficComposedVertex","highwayCityTrafficComposedFragment"])
            let streetLib=try library("Street",["cityX30StreetVertex","cityX30StreetFragment",
                "cityX30StreetGlowVertex","cityX30StreetGlowFragment"])
            finish()

            enter("sourceAdmission")
            let look=CityX31ProofLook()
            let coordinator=try CityX30SharedMetalCoordinator(queue:queue,terrainLibrary:terrainLib,
                trafficLibrary:trafficLib,streetLibrary:streetLib,resources:fixture.visual,legacy:fixture.legacy,
                advanced:fixture.advanced,start:proof.fixture.start,capture:look.capture,accepts:look.accepts)
            let source=coordinator.source
            var sourceRetired=false
            defer{if !sourceRetired{try? source.retire()}}
            let run=try source.resume()
            let input=try proof.fixture.input(source.snapshot)
            let current=try proof.frame(from:source,run:run,input:input)
            let counts=try proof.verify(current,owner:source,resources:fixture.visual)
            finish()

            let w=proof.fixture.width,h=proof.fixture.height
            enter("composedReadback")
            let target=try X30MetalTestTarget(gpu,width:w,height:h)
            let encoded=try coordinator.encode(frame:current,glClipColumns:proof.clip,glViewColumns:proof.view,
                 glProjectionColumns:proof.projection,material:proof.material,color:target.color,depth:target.depth)
            guard encoded.counts==counts else{throw CityX31ProofFault.invalidCounts}
            // Actual coordinator owns one clear+store render pass; readback
            // commits exactly the private source ticket and waits for real
            // terminal completion. No drawable/present can be obtained.
            let accepted=try coordinator.readback(encoded)
            guard accepted.counts==counts,accepted.width==w,accepted.height==h else{throw CityX31ProofFault.invalidCounts}
            let metrics=try CityX31ProofPolicy.metrics(accepted.bgra,width:w,height:h)
            finish()

            enter("terrainReference")
            // Independent real Metal terrain-only baseline, same source
            // camera, asset identity and material. Visible nonterrain pixels
            // must differ from this baseline; draw counters alone don't pass.
            let terrainOnly=try CityTerrainContextMetal(queue:queue,library:terrainLib,mesh:fixture.visual.terrain)
            guard let groundRun=terrainOnly.selectionCache.begin(),
                  let groundFrame=try terrainOnly.selectionCache.select(input,run:groundRun),
                  let groundCommand=queue.makeCommandBuffer() else{throw CityX31ProofFault.sourceMismatch}
            let ground=try X30MetalTestTarget(gpu,width:w,height:h)
            let groundCount=try terrainOnly.encodeOffscreen(commandBuffer:groundCommand,color:ground.color,depth:ground.depth,
                receipt:groundFrame,glClipColumns:proof.clip,material:proof.material)
            guard groundCount==counts.terrain else{throw CityX31ProofFault.invalidCounts}
            let baseline=try ground.submitAndRead(groundCommand,current:{source.current(current)})
            let changed=try CityX31ProofPolicy.changedPixels(accepted.bgra,baseline.bytes,
                rowBytes:baseline.rowBytes,width:w,height:h)
            try CityX31ProofPolicy.requireNonTerrain(changed)
            finish()

            var checks=[String]()
            enter("foreignFrame")
            // Actual independent logical owner, same source inputs, tick and
            // look. A foreign packet cannot replace the accepted owner
            // merely because its numerical contents match.
            let foreign=try CityX31PerspectiveProof.Owner(legacy:fixture.legacy,advanced:fixture.advanced,
                resource:fixture.visual.terrain,cache:.init(fixture.visual.terrain.selection),start:proof.fixture.start,
                capture:look.capture,accepts:look.accepts)
            var foreignRetired=false
            defer{if !foreignRetired{try? foreign.retire()}}
            let foreignRun=try foreign.resume()
            let foreignFrame=try proof.frame(from:foreign,run:foreignRun,input:try proof.fixture.input(foreign.snapshot))
            guard foreign.current(foreignFrame),source.current(current),!source.current(foreignFrame)
            else{throw CityX31ProofFault.sourceMismatch}
            do {
                _=try coordinator.encode(frame:foreignFrame,glClipColumns:proof.clip,glViewColumns:proof.view,
                    glProjectionColumns:proof.projection,material:proof.material,color:target.color,depth:target.depth)
                throw CityX31ProofFault.rejectedCaseAccepted
            } catch CityX30SharedPassFailure.stale {}
            checks.append("foreignFrame");finish()

            enter("staleEncodedTicket")
            // The previous accepted source can encode a second private
            // flight. Change only current appearance token, not physical tick
            // or numeric view. The old ticket must not actually execute.
            let stale=try coordinator.encode(frame:current,glClipColumns:proof.clip,glViewColumns:proof.view,
                glProjectionColumns:proof.projection,material:proof.material,color:target.color,depth:target.depth)
            look.change()
            let next=try proof.frame(from:source,run:run,input:input)
            guard !source.current(current),source.current(next),next.snapshot==current.snapshot
            else{throw CityX31ProofFault.sourceMismatch}
            do {
                _=try coordinator.readback(stale)
                throw CityX31ProofFault.rejectedCaseAccepted
            } catch CityX30SharedPassFailure.stale {}
            checks.append("staleEncodedTicket");finish()

            enter("staleFrame")
            do {
                _=try coordinator.encode(frame:current,glClipColumns:proof.clip,glViewColumns:proof.view,
                    glProjectionColumns:proof.projection,material:proof.material,color:target.color,depth:target.depth)
                throw CityX31ProofFault.rejectedCaseAccepted
            } catch CityX30SharedPassFailure.stale {}
            checks.append("staleFrame");finish()

            enter("wrongDepthDimensions")
            let wrong=try X30MetalTestTarget(gpu,width:w-1,height:h)
            do {
                _=try coordinator.encode(frame:next,glClipColumns:proof.clip,glViewColumns:proof.view,
                    glProjectionColumns:proof.projection,material:proof.material,color:target.color,depth:wrong.depth)
                throw CityX31ProofFault.rejectedCaseAccepted
            } catch CityX30SharedPassFailure.invalidTarget {}
            checks.append("wrongDepthDimensions");finish()

            enter("unchangedAcceptedPixels")
            guard let inspect=queue.makeCommandBuffer() else{throw CityX31ProofFault.deviceUnavailable}
            let preserved=try target.submitAndRead(inspect,current:{source.current(next)})
            let preservedDiff=try CityX31ProofPolicy.changedPixels(accepted.bgra,preserved.bytes,
                rowBytes:preserved.rowBytes,width:w,height:h)
            try CityX31ProofPolicy.requireUnchanged(preservedDiff)
            checks.append("unchangedAcceptedPixels");finish()

            enter("identicalRedraw")
            let freshCounts=try proof.verify(next,owner:source,resources:fixture.visual)
            guard freshCounts==counts else{throw CityX31ProofFault.invalidCounts}
            let fresh=try coordinator.encode(frame:next,glClipColumns:proof.clip,glViewColumns:proof.view,
                glProjectionColumns:proof.projection,material:proof.material,color:target.color,depth:target.depth)
            let redraw=try coordinator.readback(fresh)
            guard redraw.counts==counts,redraw.width==w,redraw.height==h else{throw CityX31ProofFault.invalidCounts}
            try CityX31ProofPolicy.requireIdentical(accepted.bgra,redraw.bgra)
            checks.append("identicalRedraw");finish()

            enter("sourceRetirement")
            try foreign.retire();foreignRetired=true
            try source.retire();sourceRetired=true
            finish()

            enter("proofReport")
            let negativeChecks=try CityX31ProofPolicy.requireNegativeChecks(checks)
            let pixelSHA=CityArchiveDigest.hex(accepted.bgra)
            let measured=elapsed()
            var reportTimes=durations
            reportTimes[phase]=max(0,ProcessInfo.processInfo.systemUptime-phaseStart)
            guard measured.isFinite,reportTimes.values.allSatisfy(\.isFinite) else{throw CityX31ProofFault.invalidMilestones}
            let countReport=["terrain":counts.terrain,"movingTraffic":counts.movingTraffic,
                            "streetOpaque":counts.streetOpaque,"streetGlow":counts.streetGlow]
            let deviceReport=["gpuName":gpu.name,"iosVersion":UIDevice.current.systemVersion,
                "idiom":"phone","appleGPUFamily":"apple4-or-newer"]
            let report:[String:Any]=[
                "schema":"city-x31-device-metal-proof-v1","status":"passed",
                "fixtureSHA256":CityX31ProofPolicy.fixtureSHA256,"fixtureArchiveSHA256":CityX31ProofPolicy.archiveSHA256,
                "perspectiveSHA256":CityX31ProofPolicy.sourceSHA256,"qualifiedSource":CityX31ProofPolicy.sourceRevision,
                "qualifiedSourceTree":CityX31ProofPolicy.sourceTree,
                "device":deviceReport,"librarySHA256":libraryReceipts,
                "pixelSHA256":pixelSHA,"pixelEncoding":"BGRA8Unorm_srgb raw unmodified bytes",
                "width":w,"height":h,"counts":countReport,"coveredPixels":metrics.covered,
                "distinctColors":metrics.colors,"nonTerrainPixels":changed,"elapsedSeconds":measured,
                "phaseSeconds":reportTimes,"completedPhases":completed+[phase],"negativeChecks":negativeChecks,
                "actualGPUReadback":true,"presentationVerified":false,"fpsMeasured":false,
                "scope":"original-source isolated perspective offscreen proof, fixed clear material, terrain + moving traffic + scoped opaque streets + glow; not live gameplay, player car, parked traffic, fragments, complete visual parity, FPS or release"
            ]
            let bytes=try JSONSerialization.data(withJSONObject:report,options:[.prettyPrinted,.sortedKeys])
            guard let text=String(data:bytes,encoding:.utf8) else{throw CityX31ProofFault.invalidImage}
            finish()
            return .init(report:text,bgra:accepted.bgra,width:w,height:h,pixelSHA256:pixelSHA,
                elapsedSeconds:measured,terrainDraws:counts.terrain,movingTrafficDraws:counts.movingTraffic,
                streetOpaqueDraws:counts.streetOpaque,streetGlowDraws:counts.streetGlow,
                coveredPixels:metrics.covered,distinctColors:metrics.colors,nonTerrainPixels:changed,negativeChecks:negativeChecks)
        } catch {
            // Static phase/code only. Do not copy raw NSError text (may
            // contain private sandbox paths) into the app's export.
            let code:String
            if let e=error as? CityX31ProofFault {code=e.rawValue}
            else if let e=error as? CityX30SharedPassFailure {
                switch e {
                case .stale: code="unexpectedStale"
                case .invalidCount: code="invalidDrawCount"
                case .invalidTarget: code="unexpectedTargetRejection"
                case .allocation: code="metalAllocationFailure"
                case .alreadyEncoded: code="outstandingPrivateTicket"
                }
            } else if let e=error as? CityX31DeviceFixture.Failure {
                switch e {
                case .layout: code="fixtureLayoutRejected"
                case .size: code="fixtureSizeRejected"
                case .source: code="fixtureSourceRejected"
                case .schema: code="fixtureSchemaRejected"
                }
            } else if error is X30MetalQAFault {code="metalReadbackFailure"}
            else if error is CityTerrainContextDrawError {code="terrainQualificationRejected"}
            else if error is CityTrafficComposedError {code="trafficQualificationRejected"}
            else if error is CityStreetDrawError {code="streetQualificationRejected"}
            else {code="resourceOrSourceFailure"}
            throw CityX31DeviceProofError(phase:phase,code:code,completedPhases:completed,elapsedSeconds:elapsed())
        }
        #else
        enter("deviceCapability")
        throw CityX31DeviceProofError(phase:phase,code:CityX31ProofFault.unsupportedPlatform.rawValue,
            completedPhases:completed,elapsedSeconds:elapsed())
        #endif
    }
}
