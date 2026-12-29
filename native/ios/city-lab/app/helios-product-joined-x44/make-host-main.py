"""Add X43 actual visual receipts to exact joined physical14 Stage host."""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent
p=Path(sys.argv[1]);s=p.read_text()
def change(a,b):
    global s
    if s.count(a)!=1:raise ValueError('host anchor absent or duplicate '+a[:90])
    s=s.replace(a,b,1)
change('a.count==13,"old oracle, old assets, exact 14 physical package, outer tape, old terrain, next edge tape"',
       'a.count==21,"X43 physical inputs and X44 explicit visual source assets"')
change('        var cmp=ErrorCounts(),matches=0',
'''        let witness=try X41DynamicWitness.load(bytes(a[13]))
        let original=try X41VisualResources(composedRoot:URL(fileURLWithPath:a[14]),obstacle:URL(fileURLWithPath:a[15]),proofRoot:URL(fileURLWithPath:a[16]),skylineRoot:URL(fileURLWithPath:a[17]),palm:URL(fileURLWithPath:a[18]),westArchive:URL(fileURLWithPath:a[19]))
        let baseRender=CityHeliosRenderResourcesX43(terrain:original.terrain,world:original.world,facades:original.facades,skyline:original.skyline,palms:original.palms)
        try require(baseRender.extensionAssets==nil && baseRender.loadingVisualExtension(root:nil).extensionAssets==nil,"implicit extension loading")
        let root=URL(fileURLWithPath:a[20])
        let renderResources=try baseRender.loadingVisualExtension(root:root)
        try require(renderResources.extensionAssets != nil,"actual optional root loader absent")
        do{_=try renderResources.loadingVisualExtension(root:root);throw Fail("second optional visual owner")}
        catch CityHeliosVisualResourcesX43.Failure.layout{}
        do{_=try baseRender.loadingVisualExtension(root:root.appendingPathComponent("absent",isDirectory:true));throw Fail("wrong visual root admitted")}
        catch CityHeliosVisualResourcesX43.Failure.layout{}
        print("X44_OPTIONAL_VISUAL_PASS exact real extension owner, nil default, duplicate/malformed root refused; no renderer grant")
        let audit=X43Audit()
        // Actual current source receipt is invalidated by same physical
        // owner Recover; no visual comparison is fabricated after Recover.
        let recovery=try open(.heliosNorthWest)
        _=try attach(recovery)
        let rr=try recovery.resume(),recoveryIdentity=recovery.physicalOwnerForHost
        try require(try recovery.x43OpenRenderSource(run:rr,resources:renderResources),"recover joined source owner")
        _=recovery.advance(at:50,run:rr)
        let recoverVisual=try need(recovery.x43PrepareRenderSource(run:rr,width:896,height:414),"pre-recover source receipt")
        let renderRecovered=try recovery.recover(run:rr)
        try require(renderRecovered.phase == .paused(.recovered) && recovery.physicalOwnerForHost==recoveryIdentity,"Recover replaced joined owner")
        try audit.stale(recoverVisual,consumer:recovery)
        let rr2=try recovery.resume()
        try require(try recovery.x43OpenRenderSource(run:rr2,resources:renderResources),"explicit after-recover source")
        _=recovery.advance(at:60,run:rr2)
        let afterRecover=try need(recovery.x43PrepareRenderSource(run:rr2,width:896,height:414),"new source after Recover")
        try require(afterRecover.camera.resetView && afterRecover.sourceReadout.snapshot==renderRecovered.snapshot &&
                    afterRecover.camera.id != recoverVisual.camera.id && recovery.physicalOwnerForHost==recoveryIdentity,"Recover source continuity")
        let locked=try CityHeliosProductBindingX43.blockedProductForHost(assets,physical:productAssets,route:.heliosOuterWest,streamDigest:stream,digest:digest)
        _=try attach(locked)
        let lockedBefore=locked.readout
        try require(try !locked.x43OpenRenderSource(run:rr2,resources:renderResources) && locked.x43PrepareRenderSource(run:rr2,width:896,height:414)==nil,"blocked physical product acquired joined source")
        try require(locked.readout==lockedBefore && locked.activeRun==nil && !locked.presentationAvailable,"blocked source changed product")
        try locked.retire();try recovery.retire()
        try audit.stale(afterRecover,consumer:recovery)
        var cmp=ErrorCounts(),matches=0''')
change('            let owner=consumer.physicalOwnerForHost\n',
'''            let owner=consumer.physicalOwnerForHost
            let outerVisual=route == .heliosOuterWest
            let views=outerVisual ? [] : try witness.trace(trace.name)
            var outerRefusal:(tick:Int,reason:String)?,outerStructural=0
            var rendered:CityHeliosRenderReceiptX43?
            try require(try consumer.x43OpenRenderSource(run:run,resources:renderResources),"real Stage joined source opened")
            try require(try !consumer.x43OpenRenderSource(run:run,resources:renderResources),"second Stage source owner")
            try require(try consumer.x43PrepareRenderSource(run:run,width:896,height:414)==nil,"source before actual callback")
            func sampleOuter(tick:Int)throws {
                let current=consumer.readout
                if let previous=rendered {try audit.stale(previous,consumer:consumer)}
                if outerRefusal != nil {
                    try require(try consumer.x43PrepareRenderSource(run:run,width:896,height:414)==nil,"unsupported renderer reopened")
                }else{
                    do {
                        guard let frame=try consumer.x43PrepareRenderSource(run:run,width:896,height:414)else{throw Fail("outer source disappeared without explicit refusal")}
                        try require(frame.tick==tick && frame.sourceReadout==current && !frame.productionAvailable &&
                                    frame.blockers.contains(.sharedMetalFrame),"outer structural source false authority")
                        do{try consumer.x43RequireRenderFrame(frame);throw Fail("outer unqualified frame admitted")}
                        catch CityHeliosRenderFailureX43.typedMaterialUnavailable{}
                        catch CityHeliosRenderFailureX43.productBlocked{}
                        rendered=frame;outerStructural+=1
                    }catch CityHeliosRenderFailureX43.scope {
                        outerRefusal=(tick,"expanded source scope")
                    }catch CityChaseError.unsupportedMode {
                        outerRefusal=(tick,"actual camera pose unsupported")
                    }
                }
                try require(consumer.readout==current && consumer.activeRun==run && consumer.physicalOwnerForHost==owner &&
                            !consumer.presentationAvailable,"visual refusal modified actual physical owner")
            }
''')
change('            try require(first.due==0,"first callback not neutral clock")',
'''            try require(first.due==0,"first callback not neutral clock")
            if outerVisual {try sampleOuter(tick:0)}
            else {
                let frame=try need(consumer.x43PrepareRenderSource(run:run,width:896,height:414),"first joined actual source")
                rendered=frame;try audit.abortControls(frame,consumer:consumer)
                try audit.compare(frame,views[0],consumer:consumer)
                try require(try consumer.x43PrepareRenderSource(run:run,width:896,height:414)==nil,"duplicate source sample")
            }''')
change('                let r=actual.readout,control=try direct.step(row.command,lease:direct.lease)',
'''                let r=actual.readout,control=try direct.step(row.command,lease:direct.lease)
                if outerVisual {try sampleOuter(tick:i+1)}
                else {
                    if let previous=rendered{try audit.stale(previous,consumer:consumer)}
                    let frame=try need(consumer.x43PrepareRenderSource(run:run,width:896,height:414),"joined actual committed source")
                    try audit.compare(frame,views[i+1],consumer:consumer);rendered=frame
                    try require(frame.sourceReadout==r && consumer.readout==r,"render preparation mutated actual Stage")
                }''')
change('            if route == .heliosOuterWest {\n                try require(consumer.readout.snapshot.trafficHistory?.destroyed==2',
'''            if route == .heliosOuterWest {
                guard let refusal=outerRefusal else{throw Fail("new owner132 silently admitted renderer")}
                try require(refusal.tick<=166 && outerStructural<=166,"unsupported source crossed 132")
                print("X44_OUTER_VISUAL_REFUSED firstTick=\\(refusal.tick) reason=\\(refusal.reason) structuralOnly=\\(outerStructural)")
                try require(consumer.readout.snapshot.trafficHistory?.destroyed==2''')
change('            try consumer.retire();try require(consumer.resourcesRetired,"actual binding drain");_=try direct.retire(lease:direct.lease)',
'''            if !outerVisual {
                guard let last=rendered else{throw Fail("missing actual source at end")}
                try require(consumer.pause(run:run),"explicit joined pause")
                try audit.stale(last,consumer:consumer)
                let resumed=try consumer.resume()
                try require(try consumer.x43OpenRenderSource(run:resumed,resources:renderResources),"explicit new source owner")
                _=consumer.advance(at:30,run:resumed)
                _=consumer.advance(at:30+dt,run:resumed) // skip one actual source interval
                try require(try consumer.x43PrepareRenderSource(run:resumed,width:896,height:414)==nil && !consumer.x43OpenRenderSource(run:resumed,resources:renderResources),"missed joined interval resurrected source")
            }
            try consumer.retire()
            if let last=rendered {try audit.stale(last,consumer:consumer)}
            try require(consumer.resourcesRetired,"actual joined binding drain");_=try direct.retire(lease:direct.lease)''')
change('        let exitH=try attach(exit),exitRun=try exit.resume(),exitID=exit.physicalOwnerForHost,src=next.traces[0]',
'''        let exitH=try attach(exit),exitRun=try exit.resume(),exitID=exit.physicalOwnerForHost,src=next.traces[0]
        try require(try exit.x43OpenRenderSource(run:exitRun,resources:renderResources),"edge joined source opened")''')
change('        try require(first.due==0&&first.committed==0,"boundary initial clock")',
'''        try require(first.due==0&&first.committed==0,"boundary initial clock")
        let edgeVisual=try need(exit.x43PrepareRenderSource(run:exitRun,width:896,height:414),"actual edge initial source")
        try require(!edgeVisual.productionAvailable && exit.x43CurrentRenderSource(edgeVisual),"edge initial structural source")''')
# Deliberately skip source sampling on this independent physical-edge
# trace; stale visual receipt cannot survive actual next-owner refusal.
change('        try exit.restart();try require(exit.readout==exitInitial && exit.physicalOwnerForHost != exitID && exit.activeRun==nil,"fresh exact named outer Restart")',
'''        // Original source proof retained; current renderer must refuse
        // the earlier real visual receipt when owner131 refused physics.
        try audit.stale(edgeVisual,consumer:exit)
        try require(try exit.x43PrepareRenderSource(run:exitRun,width:896,height:414)==nil,"refused edge obtained render source")
        try exit.restart();try require(exit.readout==exitInitial && exit.physicalOwnerForHost != exitID && exit.activeRun==nil,"fresh exact named outer Restart")''')
change('        try require(matches==1800,"source touch coverage")',
       '        try require(matches==1800,"source touch coverage")\n        try audit.finish()')
# Keep actual original X43 visual source comparator byte-identical except
# concrete binder type. Test helper private funcs live in this same file.
raw=(q.parent/'helios-product-render-bridge-x43'/'HostChecks.swift').read_bytes()
if sha256(raw).hexdigest()!='7ff7c1fae5746762fdb327b7397de917aa74120d61751e24c5778b65f7ad4d8a':
    raise ValueError('unreviewed X43 source comparator')
s+='\n'+raw.decode().replace('CityHeliosProductBindingX42','CityHeliosProductBindingX43')
p.write_text(s)
