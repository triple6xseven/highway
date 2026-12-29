"""Run the *same* X41 source comparator through the X42 product binder."""
from pathlib import Path
from hashlib import sha256
import sys
a=Path(sys.argv[1]).read_bytes()
if sha256(a).hexdigest()!='06f56d8573dce6a026224ad6a6ae019f1c4ade08dfede96af6f36e96a6dda0ad':
    raise ValueError('unreviewed X41 source comparator')
s=a.decode().replace('CityHeliosProductSession','CityHeliosProductBindingX42')
def change(old,new):
    global s
    if s.count(old)!=1:raise ValueError('missing or duplicate host anchor')
    s=s.replace(old,new,1)
change('        let productAssets=CityHeliosProductAssets(terrain:expanded,registry:registryBytes,npcGround:ground)',
'''        let packageRoot=URL(fileURLWithPath:a[3]).deletingLastPathComponent()
        let productAssets=try CityHeliosPhysicalResourcesX42.load(root:packageRoot)
        try require(productAssets.terrain==expanded && productAssets.registry==registryBytes,"actual package owned bytes")
        // Real path/byte negatives against disposable scratch only; the
        // pinned package and subsequent replay remain unchanged.
        let fm=FileManager.default,negativeRoot=packageRoot.deletingLastPathComponent().appendingPathComponent("bad",isDirectory:true)
        try fm.createDirectory(at:negativeRoot,withIntermediateDirectories:false)
        defer{try? fm.removeItem(at:negativeRoot)}
        let negative=negativeRoot.appendingPathComponent(CityHeliosPhysicalResourcesX42.directoryName,isDirectory:true)
        try fm.copyItem(at:packageRoot,to:negative)
        let copied=negative.appendingPathComponent("terrain-helios-13.json")
        var corrupt=expanded;corrupt[0]^=1
        try corrupt.write(to:copied)
        do{_=try CityHeliosPhysicalResourcesX42.load(root:negative);throw Fail("same length corruption admitted")}
        catch CityHeliosPhysicalResourcesX42.Failure.invalidBytes("terrain-helios-13.json"){}
        try fm.removeItem(at:copied)
        try fm.createSymbolicLink(at:copied,withDestinationURL:URL(fileURLWithPath:a[3]))
        do{_=try CityHeliosPhysicalResourcesX42.load(root:negative);throw Fail("symlink admitted")}
        catch CityHeliosPhysicalResourcesX42.Failure.invalidLeaf("terrain-helios-13.json"){}
        try fm.removeItem(at:copied)
        try Data([0]).write(to:copied)
        do{_=try CityHeliosPhysicalResourcesX42.load(root:negative);throw Fail("truncated file admitted")}
        catch CityHeliosPhysicalResourcesX42.Failure.invalidLeaf("terrain-helios-13.json"){}
        try fm.removeItem(at:negative)
        try fm.createSymbolicLink(at:negative,withDestinationURL:packageRoot)
        do{_=try CityHeliosPhysicalResourcesX42.load(root:negative);throw Fail("symlink root admitted")}
        catch CityHeliosPhysicalResourcesX42.Failure.invalidRoot{}
        try require(CityHeliosDiagnosticRequestX42.parse(["app","unrelated"]) == .none &&
                    CityHeliosDiagnosticRequestX42.parse(["app","--highway-helios-x42-134"]) == .route(.heliosNorthWest) &&
                    CityHeliosDiagnosticRequestX42.parse(["app","--highway-helios-x42-135"]) == .route(.heliosNorth) &&
                    CityHeliosDiagnosticRequestX42.parse(["app","--highway-helios-x42-133"]) == .rejected &&
                    CityHeliosDiagnosticRequestX42.parse(["app","--highway-helios-x42-134","--highway-helios-x42-135"]) == .rejected &&
                    CityHeliosDiagnosticRequestX42.parse(["app","--highway-helios-x42-134","--highway-helios-x42-134"]) == .rejected,
                    "exact diagnostic start options")
        print("X42_PACKAGE_PASS exact 3 leaves; corrupt/truncated/symlink file and symlink root refused; explicit named launch only")''')
change('        let lifecycle=try open(.heliosNorthWest),initial=lifecycle.readout,identity=lifecycle.physicalOwnerForHost',
'''        let refused=try open(.heliosNorthWest),rf=try need(refused.handlers(),"failed attach offer")
        try require(!refused.confirmAttachment(false) && !refused.confirmAttachment(true) && refused.handlers()==nil &&
                    rf.currentLease()==nil,"failed attach retained input")
        refused.setFocused(true);refused.certifyLayout(true)
        do{_=try refused.resume();throw Fail("failed attachment resumed")}
        catch CityHeliosProductBindingX42.Failure.ineligible{}
        try refused.retire();try require(refused.resourcesRetired,"failed attachment retirement")
        let lifecycle=try open(.heliosNorthWest),initial=lifecycle.readout,identity=lifecycle.physicalOwnerForHost''')
change('product.readout.phase == .retired && product.readout.physicsHeightBytes==0 && product.readout.visualHeightBytes==0','product.resourcesRetired && product.readout.phase == .retired && product.readout.physicsHeightBytes==0 && product.readout.visualHeightBytes==0')
change('try consumer.retire();_=try direct.retire(lease:direct.lease)','try consumer.retire();try require(consumer.resourcesRetired,"actual binding drain");_=try direct.retire(lease:direct.lease)')
change('c.handlers()==nil && c.confirmAttachment(true) && !c.confirmAttachment(true)','c.handlers()==nil && c.confirmAttachment(true) && !c.confirmAttachment(true) && c.attachmentConfirmed')
change('rf.currentLease()==nil,"failed attach retained input"','rf.currentLease()==nil && !refused.attachmentConfirmed,"failed attach retained input"')
change('!lifecycle.inputStatus.accepting && lifecycle.activeRun==nil && lifecycle.handlers()==nil','!lifecycle.inputStatus.accepting && lifecycle.activeRun==nil && lifecycle.handlers()==nil && !lifecycle.attachmentConfirmed')
s=s.replace('X41_PRODUCT','X42_BINDING')
Path(sys.argv[2]).write_text(s)
