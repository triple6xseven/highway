#!/usr/bin/env python3
import pathlib,hashlib,json,sys,shutil
base,physics,source,out=map(pathlib.Path,sys.argv[1:]);here=pathlib.Path(__file__).parent;H=lambda b:hashlib.sha256(b).hexdigest();C=lambda m:(json.dumps(m,sort_keys=True,separators=(',',':'))+'\n').encode();scan=lambda p:{f.name:H(f.read_bytes())for f in p.glob('*.swift')};a,b=scan(base),scan(physics);assert len(a)==483 and H(C(a))=='881ab91bdad68a3e2950751790ee788c7900e0ec2b1694838d6506a07bb8a394';assert len(b)==476 and H(C(b))=='f05bbf93b788123b02c7e9c2750026c5b69adb187805bdc8e941101c4f02122d';out.mkdir()
for f in base.glob('*.swift'):shutil.copyfile(f,out/f.name)
shutil.copyfile(physics/'BasslineRouteData.generated.swift',out/'BasslineRouteData.generated.swift')
for n in ['BasslineQuietVisualResources.swift']:shutil.copyfile(here/n,out/n)
d=source/'scene';f=lambda n:d/('Bassline'+n);m=json.loads(f('FullScenery.json').read_bytes());p=json.loads(f('RibbonPlan.json').read_bytes());v=json.loads(f('SourceAppearance.json').read_bytes());assert m['schemaVersion']==4 and m['route']['halfWidth']==12.4 and m['route']['index']==16 and v['road']['passPaint']==6 and v['road']['activeAudio'] is False
A=lambda x:json.dumps(x,separators=(',',':'));h=v['fog']['hex'];rgb=[((h>>r)&255)/255 for r in [16,8,0]]
spec=f'''#if HIGHWAY_NATIVE_BASSLINE_ROUTE && HIGHWAY_PRIVATE_BASSLINE_QUIET_VISUAL_WITNESS
import Foundation
// Quiet visual source witness. This concrete type is never registered in a
// product menu, Stage, capability registry or an airborne admission.
extension BasslineRouteData:NativeLayout2RenderSpec {{
    static let sceneStem="Bassline",sceneMagic="HWBASS04",sceneSchema=4,sceneBytes={m['binary']['byteLength']}
    static let manifestPin="{H(f('FullScenery.json').read_bytes())}",binaryPin="{H(f('FullScenery.bin').read_bytes())}"
    static let appearancePin="{H(f('SourceAppearance.json').read_bytes())}",ribbonPlanPin="{H(f('RibbonPlan.json').read_bytes())}",ribbonRowsPin="{H(f('RibbonRows.bin').read_bytes())}"
    static let crossSection:[Float]={A(p['sourceCrossSectionUV'])},physicalCrossSectionX:[Float]={A(p['physicalCrossSectionX'])}
    static let skyFragment="basslineQuietSkyFragment",ridgeVertex="",roadFragment="basslineQuietRoadFragment"
    static let fog:[Float]={A(v['fog']['linear'])},horizon:[Float]={A(rgb)}
    static let skyLow:[Float]={A(v['sky']['skyLow'])},skyHigh:[Float]={A(v['sky']['skyHigh'])}
    static let ridgeTints:[[Float]]=[],ridgeScale:[Float]=[],ridgeRotation:Float=0,ridgeLayers=0
    static let farMist:[Float]={A(v['far']['mistLinear'])}
    static let farVertices={m['far']['vertices']['count']},farIndices={m['far']['indices']['count']},haloCount={sum(x['halos']['points']['count']for x in m['sections'])}
    static let fogNear:Float={v['fog']['near']},fogFar:Float={v['fog']['far']},emptyHaloSections={sum(x['halos']['points']['count']==0 for x in m['sections'])},farAnchorCount=12
    // Schema4 fourth anchor word is never a wet flag. The old schema3 runtime
    // renderer must, and does, refuse this payload. The quiet visual resource
    // decoder has a separate typed city register tag, not wet semantics.
    static let wetFarVertices=0,periodicWitness=true
}}
typealias BasslineQuietRuntimePacket=Layout2RuntimePacket<BasslineRouteData>
typealias BasslineQuietRollingRoad=Layout2RollingRoad<BasslineRouteData>
typealias BasslineQuietRenderDomain=Layout2RenderDomain<BasslineRouteData>
#endif
''';(out/'BasslineQuietVisualSpec.swift').write_text(spec)
p=out/'Layout2RuntimePackets.swift';s=p.read_text();needle='        return false\n    }\n}\nenum Layout2RuntimePacketError';assert s.count(needle)==1;s=s.replace(needle,'''        #if HIGHWAY_NATIVE_BASSLINE_ROUTE && HIGHWAY_PRIVATE_BASSLINE_QUIET_VISUAL_WITNESS
        if ObjectIdentifier(Self.self)==ObjectIdentifier(BasslineRouteData.self) {return index==16 && id=="ridge16" && halfWidth==12.4}
        #endif
'''+needle);p.write_text(s)
# A private mechanical enum case must be explicitly refused, not fall
# through to an old route, if someone manufactures a downhill preparation.
p=out/'NativeDownhillPreparation.swift';s=p.read_text();marker='        switch selected {\n';assert s.count(marker)==1;s=s.replace(marker,marker+'        #if HIGHWAY_NATIVE_BASSLINE_ROUTE && HIGHWAY_PRIVATE_BASSLINE_QUIET_VISUAL_WITNESS\n        case .bassline:return nil\n        #endif\n');p.write_text(s)
m=scan(out);print(json.dumps({'baseGraph':H(C(a)),'baseLeaves':len(a),'mechanicalWitness':H(C(b)),'candidateGraph':H(C(m)),'candidateLeaves':len(m),'changed':{k:m[k]for k in m if a.get(k)!=m[k]},'newFlags':['HIGHWAY_NATIVE_BASSLINE_ROUTE','HIGHWAY_PRIVATE_BASSLINE_QUIET_VISUAL_WITNESS'],'privateHostComponentOnly':True,'publicMenu':False,'productActivation':False},indent=2,sort_keys=True))
