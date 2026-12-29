from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
def change(a,b):
    global s
    if s.count(a)!=1:raise ValueError('host anchor absent or duplicate '+a[:80])
    s=s.replace(a,b,1)
change('try require(a.count==10,"oracle, old assets, sealed physical data and traffic")',
       'try require(a.count==17,"X42 actual physical resources + X41 original source bytes")')
change('        var cmp=ErrorCounts(),matches=0',
'''        let witness=try X41DynamicWitness.load(bytes(a[10]))
        let original=try X41VisualResources(composedRoot:URL(fileURLWithPath:a[11]),obstacle:URL(fileURLWithPath:a[12]),proofRoot:URL(fileURLWithPath:a[13]),skylineRoot:URL(fileURLWithPath:a[14]),palm:URL(fileURLWithPath:a[15]),westArchive:URL(fileURLWithPath:a[16]))
        let renderResources=CityHeliosRenderResourcesX43(terrain:original.terrain,world:original.world,facades:original.facades,skyline:original.skyline,palms:original.palms)
        let audit=X43Audit()
        // Actual same-owner Recover with a CURRENT visual receipt. This
        // is separate from qualified moving route comparisons.
        let recovery=try open(.heliosNorthWest)
        _=try attach(recovery)
        let rr=try recovery.resume(),recoveryIdentity=recovery.physicalOwnerForHost
        try require(try recovery.x43OpenRenderSource(run:rr,resources:renderResources),"recover source owner")
        _=recovery.advance(at:50,run:rr)
        let recoverVisual=try need(recovery.x43PrepareRenderSource(run:rr,width:896,height:414),"pre-recover source receipt")
        let renderRecovered=try recovery.recover(run:rr)
        try require(renderRecovered.phase == .paused(.recovered) && recovery.physicalOwnerForHost==recoveryIdentity,"Recover replaced source physical owner")
        try audit.stale(recoverVisual,consumer:recovery)
        let rr2=try recovery.resume()
        try require(try recovery.x43OpenRenderSource(run:rr2,resources:renderResources),"explicit after-recover source")
        _=recovery.advance(at:60,run:rr2)
        let afterRecover=try need(recovery.x43PrepareRenderSource(run:rr2,width:896,height:414),"new source after Recover")
        try require(afterRecover.camera.resetView && afterRecover.sourceReadout.snapshot==renderRecovered.snapshot &&
                    afterRecover.camera.id != recoverVisual.camera.id && recovery.physicalOwnerForHost==recoveryIdentity,"Recover source continuity")
        let locked=try CityHeliosProductBindingX42.blockedProductForHost(assets,physical:productAssets,route:.heliosNorthWest,streamDigest:stream,digest:digest)
        _=try attach(locked)
        let lockedBefore=locked.readout
        try require(try !locked.x43OpenRenderSource(run:rr2,resources:renderResources) && locked.x43PrepareRenderSource(run:rr2,width:896,height:414)==nil,"blocked physical product acquired source")
        try require(locked.readout==lockedBefore && locked.activeRun==nil && !locked.presentationAvailable,"blocked source changed product")
        try locked.retire();try recovery.retire()
        try audit.stale(afterRecover,consumer:recovery)
        var cmp=ErrorCounts(),matches=0''')
change('            let owner=consumer.physicalOwnerForHost\n',
'''            let owner=consumer.physicalOwnerForHost
            let views=try witness.trace(trace.name)
            try require(try consumer.x43OpenRenderSource(run:run,resources:renderResources),"real Stage source opened")
            try require(try !consumer.x43OpenRenderSource(run:run,resources:renderResources),"second Stage source owner")
            try require(try consumer.x43PrepareRenderSource(run:run,width:896,height:414)==nil,"source before actual callback")
''')
change('            try require(first.due==0,"first callback not neutral clock")',
'''            try require(first.due==0,"first callback not neutral clock")
            var rendered=try need(consumer.x43PrepareRenderSource(run:run,width:896,height:414),"first actual source receipt")
            try audit.abortControls(rendered,consumer:consumer)
            try audit.compare(rendered,views[0],consumer:consumer)
            try require(try consumer.x43PrepareRenderSource(run:run,width:896,height:414)==nil,"duplicate source sample")''')
change('                let r=actual.readout,control=try direct.step(row.command,lease:direct.lease)',
'''                try audit.stale(rendered,consumer:consumer)
                rendered=try need(consumer.x43PrepareRenderSource(run:run,width:896,height:414),"actual source after committed tick")
                try audit.compare(rendered,views[i+1],consumer:consumer)
                let r=actual.readout,control=try direct.step(row.command,lease:direct.lease)
                try require(r==rendered.sourceReadout && consumer.readout==r,"render preparation changed physical owner")''')
change('            try consumer.retire();try require(consumer.resourcesRetired,"actual binding drain");_=try direct.retire(lease:direct.lease)',
'''            try require(consumer.pause(run:run),"explicit same owner pause")
            try audit.stale(rendered,consumer:consumer)
            let resumed=try consumer.resume()
            try require(try consumer.x43OpenRenderSource(run:resumed,resources:renderResources),"explicit new source owner")
            _=consumer.advance(at:30,run:resumed)
            // Deliberately skip source sampling once. No catch-up, arbitrary
            // reconstructed display interval, or mid-run camera reset.
            _=consumer.advance(at:30+dt,run:resumed)
            try require(try consumer.x43PrepareRenderSource(run:resumed,width:896,height:414)==nil && !consumer.x43OpenRenderSource(run:resumed,resources:renderResources),"missed interval resurrected source")
            try consumer.retire();try audit.stale(rendered,consumer:consumer)
            try require(consumer.resourcesRetired,"actual binding drain");_=try direct.retire(lease:direct.lease)''')
change('        try require(matches==1200,"source touch coverage")',
       '        try require(matches==1200,"source touch coverage")\n        try audit.finish()')
p.write_text(s)
