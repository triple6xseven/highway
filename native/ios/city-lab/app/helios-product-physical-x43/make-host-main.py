"""Replay all three old/new stock routes through the actual input/Stage.

The prior complete lifecycle and source comparator remain intact. Extra
edge and Recover controls operate on the same real Stage, not injected
commands, raw vehicle owner, position or a user-supplied receipt.
"""
from pathlib import Path
from hashlib import sha256
import sys
a=Path(sys.argv[1]).read_bytes()
if sha256(a).hexdigest()!='e4444ba4eadc12484c7e9b874b2ec65ed2543c32e1a3e71443000911d81ff8ef':raise ValueError('X42 harness drift')
s=a.decode().replace('X42_BINDING','X43_PHYSICAL').replace('CityHeliosProductBindingX42','CityHeliosProductBindingX43').replace('CityHeliosPhysicalResourcesX42','CityHeliosPhysicalResourcesX43').replace('CityHeliosDiagnosticRequestX42','CityHeliosDiagnosticRequestX43').replace('--highway-helios-x42','--highway-helios-x43').replace('terrain-helios-13.json','terrain-helios-14.json')
q=Path(__file__).resolve().parent
def change(old,new):
    global s
    if s.count(old)!=1:raise ValueError("nonunique anchor "+old[:100])
    s=s.replace(old,new,1)
change('a.count==10,"oracle, old assets, sealed physical data and traffic"',
       'a.count==13,"old oracle, old assets, exact 14 physical package, outer tape, old terrain, next edge tape"')
change('CityTileArchive(data:expanded,scope:.qualifiedHeliosX36)','CityTileArchive(data:expanded,scope:.qualifiedHelios132X42)')
change('productAssets.terrain==expanded && productAssets.registry==registryBytes',
       'productAssets.terrain==expanded && productAssets.registry==registryBytes && productAssets.scope == .qualifiedHelios132X42')
change('''        try fm.removeItem(at:negative)
        try fm.createSymbolicLink(at:negative,withDestinationURL:packageRoot)''',
'''        try fm.removeItem(at:copied)
        try expanded.write(to:copied)
        let extra=negative.appendingPathComponent("undeclared.bin")
        try Data([0]).write(to:extra)
        do{_=try CityHeliosPhysicalResourcesX43.load(root:negative);throw Fail("extra leaf admitted")}
        catch CityHeliosPhysicalResourcesX43.Failure.invalidRoot{}
        try fm.removeItem(at:negative)
        try fm.createSymbolicLink(at:negative,withDestinationURL:packageRoot)''')
change('CityHeliosDiagnosticRequestX43.parse(["app","--highway-helios-x43-133"]) == .rejected',
       'CityHeliosDiagnosticRequestX43.parse(["app","--highway-helios-x43-133"]) == .route(.heliosOuterWest) &&\n                    CityHeliosDiagnosticRequestX43.parse(["app","--highway-helios-x43-132"]) == .rejected &&\n                    CityHeliosDiagnosticRequestX42.parse(["app","--highway-helios-x42-133"]) == .rejected')
change('''        print("X42_PACKAGE_PASS exact 3 leaves; corrupt/truncated/symlink file and symlink root refused; explicit named launch only")''',
       '''        print("X43_PACKAGE_PASS exact 3 leaves; corrupt/truncated/extra/symlink file and symlink root refused; distinct explicit diagnostic names")''')
change('        let oracle=try JSONDecoder().decode(Oracle.self,from:bytes(a[1]))',
'''        let oracle=try JSONDecoder().decode(Oracle.self,from:bytes(a[1]))
        let outer=try JSONDecoder().decode(Oracle.self,from:bytes(a[10]))
        let next=try JSONDecoder().decode(Oracle.self,from:bytes(a[12]))
        try require(outer.sourceRevision==oracle.sourceRevision&&outer.sourceTree==oracle.sourceTree &&
                    outer.traces.count==1&&outer.traces[0].name=="helios133"&&outer.traces[0].rows.count==600 &&
                    next.sourceRevision==oracle.sourceRevision&&next.sourceTree==oracle.sourceTree &&
                    next.traces.count==1&&next.traces[0].name=="helios133Boundary"&&next.traces[0].rows.count==706,"original outer source identity")
        let oldPhysical=CityHeliosProductAssets(terrain:try bytes(a[11]),registry:registryBytes,npcGround:ground)''')
# The actual prospective product gate must also refuse the newly named 133.
change('        try require(ph.currentLease()==nil && product.readout==p0,"blocked product changed native body")',
'''        try require(ph.currentLease()==nil && product.readout==p0,"blocked product changed native body")
        let product133=try CityHeliosProductBindingX43.blockedProductForHost(assets,physical:productAssets,route:.heliosOuterWest,streamDigest:stream,digest:digest)
        let oh=try attach(product133),po=product133.readout
        do{_=try product133.resume();throw Fail("new 133 product gate bypassed")}catch CityHeliosProductBindingX43.Failure.rendererNotQualified{}
        try require(po==product133.readout&&oh.currentLease()==nil && !product133.presentationAvailable,"blocked 133 changed")
        try product133.retire();try require(product133.resourcesRetired,"blocked outer drain")
        do{_=try CityHeliosProductBindingX43.qualificationForHost(assets,physical:oldPhysical,route:.heliosOuterWest,streamDigest:stream,digest:digest);throw Fail("old package granted new scope")}
        catch CityHeliosProductBindingX43.Failure.invalidStage{}''')
change('for trace in oracle.traces where trace.name != "helios133"{',
       'for trace in oracle.traces.filter({$0.name != "helios133"})+outer.traces{')
change('let route:CityHeliosPreviewRoute=trace.name=="helios134" ? .heliosNorthWest:.heliosNorth',
       'let route:CityHeliosPreviewRoute=trace.name=="helios133" ? .heliosOuterWest : (trace.name=="helios134" ? .heliosNorthWest:.heliosNorth)')
change('                if tile != previous{crossed+=1;previous=tile}',
'''                if tile != previous{crossed+=1;previous=tile;try require(i+1==(route.sourceTileID==133 ? 166 : route.sourceTileID==134 ? 162:161),"original crossing tick")}
                for dx in [-9.0,9.0]{for dz in [-9.0,9.0]{
                    try require(try r.physicsTileIDs.contains(CityTileGrid.owner(r.snapshot.pose.body.x+dx,r.snapshot.pose.body.z+dz)),"physical route escaped lawful footprint")
                }}
                if route == .heliosOuterWest && i+1==404 {try require(r.snapshot.streetHistory.audio?.id==2249 && r.snapshot.streetHistory.total==1,"actual owner132 stone lost")}''')
change('''            try consumer.retire();try require(consumer.resourcesRetired,"actual binding drain");_=try direct.retire(lease:direct.lease)''',
'''            if route == .heliosOuterWest {
                try require(consumer.readout.snapshot.trafficHistory?.destroyed==2,"two original traffic strikes")
                // Cancel old brake and use actual Stage recovery selection.
                let old=consumer.readout
                if let safe=try direct.recoveryPoint(lease:direct.lease){
                    let recovered=try consumer.recover(run:run),reference=try direct.recover(safe,lease:direct.lease)
                    try require(recovered.phase == .paused(.recovered) && recovered.snapshot==reference && consumer.physicalOwnerForHost==owner  &&
                                consumer.activeRun==nil && hh.currentLease()==nil && consumer.inputStatus.liveContacts==0,"qualified 132 Recover changed owner/input")
                    do{_=try consumer.recover(run:run);throw Fail("stale 133 Recover accepted")}catch CityHeliosProductBindingX43.Failure.staleRun{}
                    print("X43_OUTER_RECOVER_PASS actual source receipt, same owner, stale run rejected")
                }else{
                    do{_=try consumer.recover(run:run);throw Fail("unavailable source recovery fabricated")}catch CityHeliosProductBindingX43.Failure.unavailableRecovery{}
                    try require(consumer.readout==old&&consumer.activeRun==run,"unavailable source Recover changed owner")
                    print("X43_OUTER_RECOVER_REFUSED no qualified source receipt")
                }
            }
            try consumer.retire();try require(consumer.resourcesRetired,"actual binding drain");_=try direct.retire(lease:direct.lease)''')
# Replace the old red-only edge harness with the same actual old binder red
# AND a new actual fixed-input route to the next truly absent owner.
start=s.index('        let edge=try CityHeliosProductBindingX43.boundaryForHost')
end=s.index('    }\n}',start)
s=s[:start]+(q/'BoundaryMain.swift.txt').read_text()+s[end:]
Path(sys.argv[2]).write_text(s)
