"""Compose only the intersecting actual X43 owners; never replace the Stage twice."""
from pathlib import Path
from hashlib import sha256
import sys,tempfile,subprocess
Q=Path(__file__).resolve().parent
RENDER=Q.parent/'helios-product-render-bridge-x43'
PHYSICAL_PLAIN='9400c28b72d7350f72141f8259d26cf64185cba6ee325035bca9c7247501abd0'
PHYSICAL_POPULATED='716354243c147640a2352e6a66f052133f0a553c55fb592b8c2bd61ea22803fa'
PHYSICAL_BINDER='d335d0f7aaed0ccfcfb05be02919c17c85f9a3ac9eae397cd67ed15f33191d8d'
def sha(b):return sha256(b).hexdigest()
def read(path,digest):
    raw=Path(path).read_bytes()
    if sha(raw)!=digest:raise ValueError('unreviewed exact source '+str(path))
    return raw
def change(s,a,b):
    if s.count(a)!=1:raise ValueError('missing or duplicate exact anchor '+a[:90])
    return s.replace(a,b,1)
def stage(source,out):
    raw=Path(source).read_bytes()
    if sha(raw) not in (PHYSICAL_PLAIN,PHYSICAL_POPULATED):raise ValueError('not exact physical X43 Stage')
    original=read(RENDER/'make-stage-bridge.py','8a3ec3892a2aaa83ab0068745541b9f60bca1ad8dfff25dc3f937ac6f87d78ce').decode()
    bridge=read(RENDER/'StageBridge.swift.txt','dffeb27547b2d038e805f053ea7871baa3a442da0d2434ff23cb43ba3357d59c')
    # Retarget only the two exact input digests. The actual original
    # Stage mutation/interval/command transform and appended owner stay
    # byte-identical; its unique anchors must all still match physical.
    script=change(original,'22a274dc54d616121c2dec4f425a4e56866b91ec369144233b3fddeb982e08cb',PHYSICAL_PLAIN)
    script=change(script,'ef17325d71a6f6908c3fb23e8c0c6d78ffdedee54d3ae9c0446210a5b578b554',PHYSICAL_POPULATED)
    with tempfile.TemporaryDirectory(prefix='x44-stage-join-') as name:
        d=Path(name);(d/'StageBridge.swift.txt').write_bytes(bridge);(d/'overlay.py').write_text(script)
        subprocess.run([sys.executable,d/'overlay.py',source,out],check=True)
    s=Path(out).read_text()
    for mark in ('private var heliosX43Source:HeliosSourceX43?','guard [.qualifiedHeliosX36,.qualifiedHelios132X42].contains(helios.scope)','case heliosOuterWest,heliosNorthWest,heliosNorth','extension CityHeliosProductSession {','func x43RecordInterval(seconds:Double,run request:CityStageRun)'):
        if s.count(mark)!=1:raise ValueError('joined Stage owner anchor drift '+mark)
    print('X44 joined exact Stage',sha(Path(out).read_bytes()))
def reverse_stage(render_source,forward):
    """Independently apply only physical Stage transforms to prior render.
    Both exact patch orders must produce identical joined bytes."""
    raw=Path(render_source).read_bytes()
    plain='00341e89fafccff5fb4f729dd5ecf3a41d73bea3574d472e871276689396a04a'
    populated='00a7eefaa7582c36c0674d4d5ce82576c923b44b6e92247b720bec10971d8482'
    if sha(raw) not in (plain,populated):raise ValueError('not exact render X43 Stage')
    physical=read(Q.parent/'helios-product-physical-x43'/'make-stage-scope.py',
        'b0ca288d43bd80a45a51c1025fb1f7b50de56ba1580db9ade4d91ed52c2b5d27').decode()
    # Execute exact Stage-only excerpt, with original helper definitions;
    # neither VehicleSession nor binder is affected in this reverse check.
    start=physical.index('# The X42 native physical owner')
    stage_start=physical.index('# Exact plain host and exact populated actual product Stage')
    end=physical.index('# The new binding is additive',stage_start)
    script=physical[:start]+physical[stage_start:end]
    script=change(script,'22a274dc54d616121c2dec4f425a4e56866b91ec369144233b3fddeb982e08cb',plain)
    script=change(script,'ef17325d71a6f6908c3fb23e8c0c6d78ffdedee54d3ae9c0446210a5b578b554',populated)
    with tempfile.TemporaryDirectory(prefix='x44-stage-reverse-') as name:
        d=Path(name);(d/'overlay.py').write_text(script);(d/'CityPracticeStageX41.swift').write_bytes(raw)
        subprocess.run([sys.executable,d/'overlay.py',d],check=True)
        if (d/'CityPracticeStage.swift').read_bytes()!=Path(forward).read_bytes():
            raise ValueError('noncommuting physical/visual Stage transforms')
    print('X44 Stage transform orders identical',sha(Path(forward).read_bytes()))
def binder(source,out):
    read(source,PHYSICAL_BINDER)
    script=read(RENDER/'make-binding-host-overlay.py','1fd927e499ac0c58cb5f3eb6dbbe012d736f5552b03693ce1c0771872d809c0c').decode()
    # Original render delegation operates on the same private Session;
    # X43 physical binder's loader, explicit scope and all original
    # lifecycle methods remain byte-identical.
    script=change(script,'b654582ea251729252bc15f2fd6e950eea506528cf4b4a6fa2663992dc401b91',PHYSICAL_BINDER)
    script=change(script,'extension CityHeliosProductBindingX42 {','extension CityHeliosProductBindingX43 {')
    with tempfile.TemporaryDirectory(prefix='x44-binder-join-') as name:
        f=Path(name)/'overlay.py';f.write_text(script)
        subprocess.run([sys.executable,f,source,out],check=True)
    print('X44 joined X43 actual binder',sha(Path(out).read_bytes()))
def resources(source,out):
    s=read(source,'af80ae2e925ce226b8041677847efbbd3315903d97535ed6a3a96fd7c34fdb22').decode()
    # Optional visual extension is retained in the *same* Stage source
    # resource value. It is not a shared-frame receipt, no blocker is
    # cleared. Nil remains default for existing callers.
    s=change(s,'    let palms:CityAdvancedPalmCatalogue\n}', '''    let palms:CityAdvancedPalmCatalogue
    let extensionAssets:CityHeliosVisualResourcesX43?
    init(terrain:CityTerrainVisualResource,world:CityAdvancedChaseWorld,facades:CityHeliosFacadeSupplement,
         skyline:CitySkylineVisualResources,palms:CityAdvancedPalmCatalogue,extensionAssets:CityHeliosVisualResourcesX43?=nil){
        self.terrain=terrain;self.world=world;self.facades=facades;self.skyline=skyline;self.palms=palms;self.extensionAssets=extensionAssets
    }
    /// Explicit one-time native owner load before opening the same Stage
    /// source. No auto-discovery, no per-frame reads, no drawing grant.
    func loadingVisualExtension(root:URL?)throws->Self {
        guard let root else{return self}
        guard extensionAssets==nil else{throw CityHeliosVisualResourcesX43.Failure.layout}
        let ext=try CityHeliosVisualResourcesX43.load(root:root)
        return .init(terrain:terrain,world:world,facades:facades,skyline:skyline,palms:palms,extensionAssets:ext)
    }
}''')
    with Path(out).open('x') as f:f.write(s)
    print('X44 optional visual source resource',sha(Path(out).read_bytes()))
if __name__=='__main__':
    mode,source,out=sys.argv[1:]
    {'stage':stage,'reverse-stage':reverse_stage,'binder':binder,'resources':resources}[mode](Path(source),Path(out))
