#!/usr/bin/env python3
"""Actual selected City150 first frame and shared Metal wet route, private only."""
from pathlib import Path
import array,json,math,subprocess,sys,tempfile
SOLO=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(SOLO/'city-x-abyss150-product-candidate'))
import product150 as p
c=p.combined;n=c.n;exact=n.exact;require=n.require
FIRST_SHA='7b3a0dfe91d4e8cc8234ebbeeb89573beae3c5d2431c23b699a320724e72099a'
FIRST_REF='edf36f0e95ca2615318c25ca3a3028fbe02869fb'
FIRST_PATH='native/ios/solo/city-tidal-drawable-diagnostics/AppleFirstDrawable.swift'
def first_code():
    data=subprocess.check_output(['git','-C',str(n.ROOT),'show',FIRST_REF+':'+FIRST_PATH])
    require(n.H(data)==FIRST_SHA,'exact existing actual selected-first fixture')
    s=data.decode()
    start=s.index('        var receipts=[[String:Any]]()');end=s.index('        let output:[String:Any]=')
    body=s[start:end]
    body=exact(body,'        var receipts=[[String:Any]]()', '''        let firstOut=out.appendingPathComponent("selected-first",isDirectory:true)
        try FileManager.default.createDirectory(at:firstOut,withIntermediateDirectories:false)
        var receipts=[[String:Any]]()''')
    body=exact(body,'to:out.appendingPathComponent("offscreen-color.bgra")','to:firstOut.appendingPathComponent("offscreen-color.bgra")')
    body=exact(body,'to:out.appendingPathComponent("offscreen-depth.bin")','to:firstOut.appendingPathComponent("offscreen-depth.bin")')
    # Existing real factory and first-draw identity are untouched. No synthetic
    # presentation acknowledgment: the true iPhone display remains untested.
    body+=r'''        let selectedFirst:[String:Any]=["graph":graph,"scope":domain.tileIDs.count,"actualMetal":true,"physicalIPhone":false,"actualPresentation":false,"realLayerAvailable":drawable != nil,"frames":receipts]
        try JSONSerialization.data(withJSONObject:selectedFirst,options:[.sortedKeys,.withoutEscapingSlashes]).write(to:firstOut.appendingPathComponent("RECEIPT.json"))
        print("CITY150_PRIVATE_ACTUAL_SELECTED_FIRST_PASS graph=\(graph) frames=\(receipts.count) layer=\(drawable != nil) physicalIPhone=false presented=false")
'''
    return body
def harnesses(graph,scratch):
    c.gpu_harnesses(graph,scratch)
    f=scratch/'AppleWestOffscreen.swift';s=f.read_text()
    s=exact(s,'import Metal\n','import Metal\nimport QuartzCore\n')
    s=exact(s,'CityExpandedWorldDomain.product == .observedWestOrchid147&&CityTileGrid.asterionSceneIDs==CityExpandedScopeSeal.observedWestOrchid147.ids,"private wet Abyss150, unchanged product147"','CityExpandedWorldDomain.product == .observedAbyss150&&CityTileGrid.asterionSceneIDs==CityExpandedScopeSeal.observedAbyss150.ids,"private selected City150"')
    for owner in (43,123,141):
        s=exact(s,f'!CityAsterionSceneScope.product.contains({owner})',f'CityAsterionSceneScope.product.contains({owner})')
    s=exact(s,'scope.contains(123)&&scope.contains(141)&&scope.contains(111)','scope == .product && scope.contains(123)&&scope.contains(141)&&scope.contains(111) && !scope.contains(109) && !scope.contains(166)')
    s=exact(s,'do{_=try CityHeliosProductSession.openSelectedDrawablePreview(legacy.stageAssets,physical:physical,domain:domain);throw GateFailure.message("unqualified selected drawable accepted")}catch CityHeliosProductSession.Failure.invalidStage{}', '''let previous=CityExpandedWorldDomain.observedWestOrchid147
        let previousPhysical=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName),domain:previous,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName))
        do{_=try CityHeliosProductSession.openSelectedDrawablePreview(legacy.stageAssets,physical:previousPhysical,domain:previous);throw GateFailure.message("unselected old147 drawable accepted")}catch CityHeliosProductSession.Failure.invalidStage{}
        do{_=try CityHeliosProductSession.openSelectedDrawablePreview(legacy.stageAssets,physical:previousPhysical,domain:domain);throw GateFailure.message("old147 bytes admitted as City150")}catch CityHeliosProductSession.Failure.invalidStage{}
        let intermediate=CityExpandedWorldDomain.observedGlassline149
        let intermediatePhysical=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName),domain:intermediate,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName))
        do{_=try CityHeliosProductSession.openSelectedDrawablePreview(legacy.stageAssets,physical:intermediatePhysical,domain:intermediate);throw GateFailure.message("unselected149 drawable accepted")}catch CityHeliosProductSession.Failure.invalidStage{}
        do{_=try CityHeliosProductSession.openSelectedDrawablePreview(legacy.stageAssets,physical:intermediatePhysical,domain:domain);throw GateFailure.message("149 bytes admitted as City150")}catch CityHeliosProductSession.Failure.invalidStage{}''')
    anchor='        var output=[[String:Any]](),union=Set<Int>(),stale=0,commands=0,negative=0,successfulRecover=Set<Int>()'
    s=exact(s,anchor,first_code()+anchor)
    s=exact(s,'"productSelection":147','"productSelection":150')
    s=exact(s,'product147=true physicalIPhone=false','privateProduct150=true physicalIPhone=false')
    f.write_text(s)
    f=scratch/'AppleStageExtension.swift.txt';s=f.read_text()
    s=exact(s,'CityExpandedWorldDomain.product == .observedWestOrchid147,','CityExpandedWorldDomain.product == .observedAbyss150,')
    s=exact(s,'CityTileGrid.asterionSceneIDs==CityExpandedScopeSeal.observedWestOrchid147.ids','CityTileGrid.asterionSceneIDs==CityExpandedScopeSeal.observedAbyss150.ids')
    s=exact(s,'// still refuse West147; no drawable or presentation permit is minted.','// select City150 separately; this offscreen route mints no presentation permit.')
    f.write_text(s)
    f=scratch/'run-apple.py';s=f.read_text()
    s=exact(s,repr(c.ORCHID)+']',repr(c.ORCHID)+','+repr(p.P)+','+repr(p.R)+']')
    s=exact(s,'len(flags)==len(set(flags))==64','len(flags)==len(set(flags))==66')
    s=exact(s,"'physicalProductSelection':147","'physicalProductSelection':150")
    s=exact(s,"r['productSelection']==147","r['productSelection']==150")
    f.write_text(s)
    f=scratch/'verify-apple.py';s=f.read_text()
    s=exact(s,"r['productSelection']==147","r['productSelection']==150")
    s=exact(s,"names|{'RECEIPT.json'}","names|{'RECEIPT.json','selected-first'}")
    f.write_text(s)
def verify_first(root,graph,out):
    r=json.loads((root/'RECEIPT.json').read_bytes())
    require(r['graph']==graph and r['scope']==150 and r['actualMetal'] and not r['physicalIPhone'] and not r['actualPresentation'],'exact selected product receipt')
    frames=r['frames'];require(len(frames)==1+int(r['realLayerAvailable']),'offscreen and optional OS framebuffer')
    a=frames[0];require(a['kind']=='privateOffscreen' and a['width']==986 and a['height']==455 and a['tick']==0 and a['terminal'] and a['terrain']>0 and a['facade']>0 and a['sky']==1 and a['player']>=5 and not a['actualPresentation'],'real selected scene zero tick')
    color=n.pinned(root/'offscreen-color.bgra',a['colorSHA']);depth=n.pinned(root/'offscreen-depth.bin',a['depthSHA'])
    require(len(color)==len(depth)==986*455*4,'raw planes')
    nonblack=sum(bool(color[i]or color[i+1]or color[i+2])for i in range(0,len(color),4))
    z=array.array('f');z.frombytes(depth)
    if sys.byteorder!='little':z.byteswap()
    require(nonblack==a['nonBlack']>400000 and all(math.isfinite(x)and 0<=x<=1 for x in z)and any(x<1 for x in z),'nonblack color finite covered depth')
    if r['realLayerAvailable']:
        b=frames[1];require(b['kind']=='realFramebufferOnlyLayer' and b['framebufferOnly'] and b['discardDepthAfterPass'] and b['terminal'] and b['tick']==0 and not b['actualPresentation'],'actual optional OS attachment')
    require({x.name for x in root.iterdir()}=={'RECEIPT.json','offscreen-color.bgra','offscreen-depth.bin'},'exact first evidence')
    (out/'SELECTED-FIRST-VERIFIED.json').write_bytes(n.C({'graph':graph,'scope':150,'actualSelectedFactory':True,'actualMetal':True,'firstFrameNonBlack':nonblack,'coveredDepth':sum(x<1 for x in z),'realLayerAvailable':r['realLayerAvailable'],'physicalIPhone':False,'actualPresentation':False,'receiptSHA256':n.H((root/'RECEIPT.json').read_bytes())}))
def gpu(candidate,base,receipt,flags,owner,resources,qualification,tapes,original,out):
    before=p.check_candidate(candidate,base,receipt,flags);graph=candidate/'selected';digest=n.H(n.C(before))
    out.mkdir();scratch=out/'harness';harnesses(graph,scratch)
    for lane,script,label in [('city-x-glassline149-visual','visual-assets149.py','ASSET149.json'),('city-x-abyss150-visual','visual-assets150.py','ASSET150.json')]:
        n.run(sys.executable,SOLO/lane/script,resources,out/label)
    n.run(sys.executable,scratch/'run-apple.py',n.ROOT,owner,graph,resources,qualification,tapes,original,out/'metal')
    n.run(sys.executable,scratch/'verify-apple.py',original,resources,tapes,out/'metal/actual',out/'verified')
    verify_first(out/'metal/actual/selected-first',digest,out/'verified')
    r=json.loads((out/'verified/VERIFIED-APPLE.json').read_bytes())
    require(r['sourceGraph']==digest and r['nativeSharedColorDepthFrames']==27 and r['actualGPU'] and not r['physicalIPhone'] and not r['drawablePresented'] and not r['productActivation'],'same private product wet proof')
    require(n.roster(graph)==before,'immutable candidate graph')
    print('CITY150_PRIVATE_SELECTED_METAL_VERIFIED',digest,'wet=27 first=1 noPhysicalIPhone noPublicRelease')
if __name__=='__main__':
    if sys.argv[1]=='self-test':
        with tempfile.TemporaryDirectory() as td:
            out=Path(td)/'harness';harnesses(Path(td),out)
            for x in out.glob('*.py'):compile(x.read_text(),str(x),'exec')
            s=(out/'AppleWestOffscreen.swift').read_text();require(s.count('CITY150_PRIVATE_ACTUAL_SELECTED_FIRST_PASS')==1 and s.count('beginDrawablePreview()')==1 and s.count('qualifyAbyss150Offscreen(')==1,'first and wet proof distinct')
        print('CITY150_PRIVATE_METAL_TRANSFORMS_PASS')
    elif sys.argv[1]=='gpu':gpu(*map(Path,sys.argv[2:]))
    else:raise ValueError(sys.argv[1])
