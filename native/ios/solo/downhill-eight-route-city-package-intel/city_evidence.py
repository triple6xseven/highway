#!/usr/bin/env python3
"""Fail-closed package input admission. No pending or failed Apple artifact is admissible."""
from pathlib import Path
import hashlib,json,re,sys
assert __debug__
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda x:(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
UNION='681772341a43fbbcfe4b307ed351f7df5f3e747de2670d58be98d2b5d78a0a12'
EIGHT='e67e4b191d2678fa8534adbc0f4252d1bc8be2a9b6a0fb8fd0dfb34ee5054d78'
CORE='25bd609e5e105f80758aaa28fda36cb835516a808e29f4f539f344521f4a4520'
FLAGS='4bec8915d6d9e15a729f66d5ab0ebc81456c3cce98be98c74200f53ddc857922'
OWNER='54286e94a0b86967e4133722b6d6b81a66fb575c' # source recipe only, deliberately NOT a qualification claim
CORE_FILES={'plan':'close-metal/metal/PLAN.json','gpu':'close-metal/verified-close/VERIFIED-CLOSE-APPLE.json','raw':'close-metal/metal/close-evidence/RECEIPT.json','default':'close-metal/verified-default/VERIFIED-APPLE.json','defaultRaw':'close-metal/metal/actual/RECEIPT.json','original':'close-metal/verified-default/ORIGINAL-FRAMES-RECEIPT.json','clean':'close-metal/verified-default/ACTUAL-CLEAN-FRAMES.json','sdk':'close-sdk/SDK-RECEIPT.json','graph':'close-composed-graph.json'}
CORE_PORTRAIT_FILES={'portrait':'close-portrait/PORTRAIT-RECEIPT.json','graph':'close-composed-graph.json','log':'close-portrait.log'}
UNION_FILES={'plan':'union-metal/metal/PLAN.json','gpu':'union-metal/verified-close/VERIFIED-CLOSE-APPLE.json','raw':'union-metal/metal/close-evidence/RECEIPT.json','default':'union-metal/verified-default/VERIFIED-APPLE.json','defaultRaw':'union-metal/metal/actual/RECEIPT.json','original':'union-metal/verified-default/ORIGINAL-FRAMES-RECEIPT.json','clean':'union-metal/verified-default/ACTUAL-CLEAN-FRAMES.json','sdk':'union-sdk/SDK-RECEIPT.json','graph':'union-composed-graph.json'}
HOST_FILES={'host':'union-host/HOST-RECEIPT.json','portrait':'union-host/PORTRAIT-RECEIPT.json','routeScope':'union-route-scope/ROUTE-REUSE-RECEIPT.json','priorCityScope':'union-city-prior-scope/PRIOR-CITY-SCOPE-RECEIPT.json','hudGeometry':'union-hud-geometry/HUD-GEOMETRY-RECEIPT.json','hostLog':'union-host.log','hudLog':'union-hud-geometry.log','graph':'union-composed-graph.json'}
DEST_FILES={'city-core-proof':CORE_FILES,'city-core-portrait':CORE_PORTRAIT_FILES,'city-union-proof':UNION_FILES,'city-union-host':HOST_FILES}
def sha(s):return isinstance(s,str) and re.fullmatch('[a-f0-9]{64}',s) is not None
def rev(s):return isinstance(s,str) and re.fullmatch('[a-f0-9]{40}',s) is not None

def load_pins(here):
    p=here/'CITY-PROOF-PINS.json'
    if not p.is_file():raise SystemExit('BLOCKED: exact successful #85 core and current 474/84 union City host/GPU/SDK proof pins not supplied; no package qualification or Apple execution.')
    q=json.loads(p.read_bytes())
    assert set(q)=={'schema','sourceGraph','flagsSHA256','sourceOwnerRevision','core','union','artifacts','innerFileSHA256','unionStageHarnessSHA256','unionMacPinCount','unionMacPinsSHA256','unionHostPinCount','unionHostPinsSHA256'} and q['schema']=='city-eight-route-package-proof-pins-v1' and q['sourceGraph']==UNION and q['flagsSHA256']==FLAGS and q['sourceOwnerRevision']==OWNER and q['unionStageHarnessSHA256']=='70c397ea5cdc3125075dbf8a5a148c356694986d9497d57f3e81dce177178eca' and type(q['unionMacPinCount']) is int and q['unionMacPinCount']==293 and q['unionMacPinsSHA256']=='dd228ecc2afb659f6e43fcf700d1502510c1b9a184ddda1c48f20c954f689fdd' and type(q['unionHostPinCount']) is int and q['unionHostPinCount']==276 and q['unionHostPinsSHA256']=='dbf8feb130c6976495f2802031eed7abe109e550cdcbc18207d95f104cd2fc15'
    for role in ('core','union'):
        r=q[role];assert set(r)=={'run','revision','jobs'} and type(r['run']) is int and r['run']>0 and rev(r['revision']) and isinstance(r['jobs'],list) and r['jobs']
        assert len({j['id'] for j in r['jobs']})==len(r['jobs']) and all(set(j)=={'id','name'} and type(j['id']) is int and j['id']>0 and isinstance(j['name'],str) and j['name'] for j in r['jobs'])
    assert {'qualified','portrait-source','metal-device-sdk'}<={j['name'] for j in q['core']['jobs']} and {'qualified','host-stage','metal-device-sdk'}<={j['name'] for j in q['union']['jobs']}
    assert q['core']['run']!=q['union']['run'] and q['core']['revision']!=q['union']['revision']
    rows=q['artifacts'];assert len(rows)==4 and {p['destination'] for p in rows}==set(DEST_FILES) and len({p['id']for p in rows})==4
    for a in rows:
        assert set(a)=={'id','name','size','digest','destination','run','revision'} and type(a['id']) is int and a['id']>0 and type(a['size']) is int and a['size']>0 and isinstance(a['digest'],str) and a['digest'].startswith('sha256:') and sha(a['digest'][7:])
        role='core' if a['destination'].startswith('city-core-') else 'union';assert a['run']==q[role]['run'] and a['revision']==q[role]['revision']
        names={'city-core-proof':'highway-native-city-close-mac-metal-and-device-sdk','city-core-portrait':'highway-native-city-close-separate-portrait-source','city-union-proof':'highway-native-city-eight-route-union-apple','city-union-host':'highway-native-city-eight-route-union-host'}
        assert a['name']==names[a['destination']]
    assert set(q['innerFileSHA256'])==set(DEST_FILES)
    for dest,files in DEST_FILES.items():assert set(q['innerFileSHA256'][dest])==set(files.values()) and all(sha(d) for d in q['innerFileSHA256'][dest].values())
    return q

def load_files(root,files,pins):
    result={}
    for key,n in files.items():
        q=root/n;assert q.is_file() and not q.is_symlink() and H(q.read_bytes())==pins[n],n
        result[key]=json.loads(q.read_bytes()) if n.endswith('.json') else q.read_bytes()
    return result

def gpu_gate(d,scope,count,flags_hash,files,pins):
    p,g,s=d['plan'],d['gpu'],d['sdk'];assert p['graph']==g['sourceGraph']==s['sourceGraph']==scope
    assert g['actualApple'] is True and g['actualGPU'] is True and g['nativeCloseOffscreenFrames']==6 and g['rerunDefaultWest147Frames']==29 and g['samePhysicalOwner'] and g['samePhysicalSnapshot'] and g['staleSourceRefusals']==5 and g['staleTerminalRefusals']==5 and g['portraitFacadeRefusals']==2 and g['portraitEcoExtentRejected'] and not any(g[k] for k in ('actualUIKit','drawablePresented','physicalIPhone','productActivation'))
    assert g['gpuPlanSHA256']==pins[files['plan']] and g['closeRawReceiptSHA256']==pins[files['raw']] and g['defaultRawAndOriginalReceiptSHA256']==pins[files['default']] and len(p['actualSwiftPins'])==count==g['actualSwiftPins'] and H(C(p['flags']))==flags_hash
    assert len(g['groups'])==2 and len(g['rows'])==6 and all(x['differentCloseColorPixels']>0 and x['differentCloseDepthPixels']>0 and x['restoredDefaultCameraEqual'] for x in g['groups'])
    assert s['actualIPhoneOSSDKTypecheck'] and s['target']=='arm64-apple-ios16.0' and not any(s[k] for k in ('actualLink','actualUIKit','physicalIPhone','productActivation'))
    # Full actual default replay independently verified separately from six camera readbacks.
    old=d['default'];assert old['sourceGraph']==scope and old['actualGPU'] and old['nativeSharedColorDepthFrames']==29 and not old['drawablePresented'] and not old['physicalIPhone'] and not old['productActivation']
    assert p['resourceCount']==282 and len(p['shaderPins'])==22 and p['physicalProductSelection']==147
    assert old['actualSourceReceiptSHA256']==pins[files['defaultRaw']] and old['originalSourceIndependentWindowReceiptSHA256']==pins[files['original']]
    dr,cr,orig=d['defaultRaw'],d['raw'],d['original'];assert dr['graph']==cr['graph']==orig['sourceGraph']==scope and dr['actualGPU'] and cr['actualGPU'] and len(dr['frames'])==29 and len(cr['frames'])==6 and orig['frames']==12 and len(d['clean'])==12 and dr['negative1166']==0 and dr['newOwners']==[110,111,112] and dr['recoverOwners']==[111,112] and dr['staleRefusals']==3 and cr['staleSourceRefusals']==5 and cr['staleTerminalRefusals']==5
    assert not dr['drawablePresented'] and not cr['drawablePresented'] and not dr['physicalIPhone'] and not cr['physicalIPhone']
    return p,g,s

def verify_raw_pairs(root,d,files):
    # Genuine current/original independently read-back receipts must name actual exact bytes.
    for rawkey,verifiedkey,count in (('defaultRaw','default',29),('raw','gpu',6)):
        raw=d[rawkey]['frames'];verified=d[verifiedkey]['rows'];q=root/Path(files[rawkey]).parent;assert len(raw)==len(verified)==count
        names=set();ids=set()
        for f,v in zip(raw,verified):
            width,height=(986,455) if rawkey=='defaultRaw' else (f['width'],f['height']);assert (width,height) in ((986,455),(734,413))
            identity=(f.get('route'),f['label']);assert identity not in ids;ids.add(identity)
            assert f['actualTerminal'] and f['nonBlack']==v.get('nonBlack',v.get('nonblack'))>0 and f['coveredDepth']==v['coveredDepth']>0 and f['label']==v['label']
            if rawkey=='defaultRaw':assert f['route']==v['route'] and f['owner']==v['owner'] and not f['physicalDisplay']
            else:assert f['mode']==v['mode'] and f['noPhysics'] and not f['inputLease'] and not f['drawablePresented']
            for k in ('color','depth'):
                n=f[k];assert Path(n).name==n and n not in names and f[k+'SHA']==v[k+'SHA'];names.add(n);a=q/n;assert a.is_file() and not a.is_symlink() and a.stat().st_size==width*height*4 and H(a.read_bytes())==f[k+'SHA']
        assert len(names)==2*count and {f.name for f in q.glob('*.bin')}==names
    return 35

def verify_city_receipts(here,graph,core_root,core_portrait_root,union_root,host_root):
    pins=load_pins(here);plan=json.loads((here/'GRAPH.json').read_bytes());flags=json.loads((here/'PRODUCT-FLAGS.json').read_bytes())
    assert plan['candidate']==UNION and len(flags)==84 and H(C(flags))==FLAGS
    r={p.name:H(p.read_bytes()) for p in graph.glob('*.swift')};assert len(r)==len(list(graph.iterdir()))==474 and H(C(r))==UNION
    core=load_files(core_root,CORE_FILES,pins['innerFileSHA256']['city-core-proof']);corePortrait=load_files(core_portrait_root,CORE_PORTRAIT_FILES,pins['innerFileSHA256']['city-core-portrait'])
    cp,cg,cs=core['plan'],core['gpu'],core['sdk']
    # Core's exact 61 *Mac* flags are naturally the union Mac flags without the final four downhill route defines; verify relation below, not a fictional digest.
    union=load_files(union_root,UNION_FILES,pins['innerFileSHA256']['city-union-proof']);up,ug,us=gpu_gate(union,UNION,pins['unionMacPinCount'],'da23ecf1b8afb02bdd2ae2512f4e9455a6cfbfa971124349a9da3235c0f05f99',UNION_FILES,pins['innerFileSHA256']['city-union-proof'])
    assert len(cp['flags'])==61 and up['flags']==cp['flags']+['HIGHWAY_NATIVE_EMBER_ROUTE','HIGHWAY_NATIVE_EMBER_PERIODIC_RENDER','HIGHWAY_NATIVE_AURORA_ROUTE','HIGHWAY_NATIVE_AURORA_PERIODIC_RENDER']
    cp,cg,cs=gpu_gate(core,CORE,274,H(C(cp['flags'])),CORE_FILES,pins['innerFileSHA256']['city-core-proof'])
    assert verify_raw_pairs(core_root,core,CORE_FILES)==35 and verify_raw_pairs(union_root,union,UNION_FILES)==35
    cpor=corePortrait['portrait'];assert corePortrait['graph']==core['graph'] and core['graph']['candidate']==CORE and cpor['sourceRevision']==pins['core']['revision'] and cpor['sourceGraph']==CORE and cpor['actualStageHost'] and len(cpor['actualStageSourcePins'])==261 and len(cpor['flags'])==62 and cpor['freshOwners']==2 and cpor['legalLandscapeSources']==2 and cpor['portraitFacadeRefusals']==2 and cpor['sameOwnerBrokenRefusals']==2 and cpor['portraitEcoExtentRejected'] and not any(cpor[k]for k in ('actualGPU','actualDrawable','physicalIPhone','inputLease','productActivation')) and cpor['physicsTicks']==0 and cpor['selectedPhysicalDomain']==147
    assert cg['portraitProofKind']=='separate actual Stage host, no GPU' and cg['portraitProofSHA256']==pins['innerFileSHA256']['city-core-portrait'][CORE_PORTRAIT_FILES['portrait']] and b'CITY_CLOSE_ACTUAL_STAGE_PORTRAIT_ISOLATION_PASS freshOwners=2 legalLandscapeSources=2 portraitFacadeRefusals=2 sameOwnerBrokenRefusals=2' in corePortrait['log']
    assert cs['sourceRevision']==pins['core']['revision'] and cs['sourceCount']==460 and len(cs['flags'])==80 and cs['flags']==flags[:-5]+[flags[-1]] and cs['flagsSHA256']==H(C(cs['flags'])) and cs['actualCityControllerSHA256']=='ab6b2fef0d9ba3d25edf3ecac445f6e8f34c7bd0bd4691a08f7ba6807c45576e'
    assert us['sourceRevision']==pins['union']['revision'] and us['sourceCount']==474 and us['flags']==flags and us['flagsSHA256']==FLAGS and us['actualCityControllerSHA256']==r['CityAsterionProductController.swift']
    assert len(up['flags'])==65 and 'HIGHWAY_CITY_CLOSE_CHASE_SOURCE' in up['flags']
    selected=set(up['actualSwiftPins'])&set(r)
    assert len(selected)==pins['unionMacPinCount']-2 and H(C(up['actualSwiftPins']))==pins['unionMacPinsSHA256'] and 'CityPracticeStage.swift' in selected and set(up['actualSwiftPins'])-set(r)=={'CityHeliosProductVisualAdmission.swift','AppleWestOffscreen.swift'} and up['actualSwiftPins']['CityHeliosProductVisualAdmission.swift']=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51' and up['actualSwiftPins']['AppleWestOffscreen.swift']=='84cad2595facc8e887fd72be8d86e59ea9702fb89d833e4e65f808299fb1ecc1'
    assert all(r[n]==up['actualSwiftPins'][n] for n in selected if n!='CityPracticeStage.swift') and up['actualSwiftPins']['CityPracticeStage.swift']==pins['unionStageHarnessSHA256']
    host=load_files(host_root,HOST_FILES,pins['innerFileSHA256']['city-union-host']);a,b,t=host['host'],host['portrait'],host['routeScope']
    assert a['sourceRevision']==b['sourceRevision']==pins['union']['revision'] and a['sourceGraph']==b['sourceGraph']==UNION and a['actualStageHost'] and a['actualCitySourceComparisons']==599711 and a['sourceSamples']==6970 and a['actualStageRuns']==3 and a['portraitWitnessSHA256']==pins['innerFileSHA256']['city-union-host'][HOST_FILES['portrait']] and not any(a[k]for k in ('actualGPU','actualDrawable','actualUIKit','physicalIPhone','productActivation')) and a['maxDelta']<=2e-7 and a['shortenedRays']==172 and a['secondRays']==291 and a['resetCount']==26 and a['staleSourceRefusals']==2
    assert a['actualStageSourcePins']==b['actualStageSourcePins'] and len(a['actualStageSourcePins'])==pins['unionHostPinCount'] and H(C(a['actualStageSourcePins']))==pins['unionHostPinsSHA256'] and all(r[n]==v for n,v in a['actualStageSourcePins'].items()) and a['flags']==b['flags'] and len(a['flags'])==66 and H(C(a['flags']))=='804789249d5d882332c8fab9ca284b82f86767a5ba8986160be565334d0ea1ad'
    assert b['freshOwners']==2 and b['legalLandscapeSources']==2 and b['portraitFacadeRefusals']==2 and b['sameOwnerBrokenRefusals']==2 and b['actualStageHost'] and b['portraitEcoExtentRejected'] and b['selectedPhysicalDomain']==147 and not any(b[k]for k in ('actualGPU','actualDrawable','physicalIPhone','inputLease','productActivation')) and b['physicsTicks']==0
    assert t['sourceGraph']==UNION and t['priorActualEightRouteGraph']==EIGHT and t['priorActualEightRouteRevision']=='29f8a56ecc8bcce459e2ad86c60d1c679d1f1592' and t['priorActualEightRouteGPU'] and t['exactCurrentSourcePins']==110 and t['sameSourcePins'] and t['sameRendererExtraction'] and t['additionalFlagAbsentFromAllPriorGPUInputs'] and not any(t[k]for k in ('actualUnionRouteGPU','actualUnionSDK','actualUIKit','physicalIPhone','productActivation')) and t['exactPriorRunReceiptSHA256']=='200471b866be0a1ea7871861554e1308589cf7e6edf5fa882bd6e4f7e79fab60' and t['exactPriorRawReceiptSHA256']=='82a0f56b8a67151c35b14b792d9bce758d546ef9e03b607b7c2f960df5907779' and t['exactPriorIndependentReceiptSHA256']=='0d83c9a3ec3690ba86219e3bdff466fd04aea4b7037fa6873a2243b8ba6afed7'
    assert union['graph']==host['graph'] and union['graph']['candidate']==UNION and union['graph']['cameraNetOverlays']==plan['cameraNetOverlays']
    assert H(host['hostLog'])==a['rawHostSHA256'] and host['hostLog'].count(b'CITY_CLOSE_STAGE_SWITCH_PASS')==3 and b'CITY_CLOSE_SOURCE_COMPARISON 6970 599711 ' in host['hostLog']
    assert ug['portraitProofKind']=='separate actual Stage host, no GPU' and ug['portraitProofSHA256']==a['portraitWitnessSHA256']==pins['innerFileSHA256']['city-union-host'][HOST_FILES['portrait']] and ug['sameOwnerBrokenRefusals']==2
    hud=host['hudGeometry'];assert hud['sourceGraph']==UNION and hud['actualPriorGeometryContractChecks']==8512 and hud['oldExact']==1000 and hud['phoneCamera']==250 and hud['fallback']==10 and hud['rejected']==4 and len(hud['actualSourcePins'])==7 and all(r[n]==v for n,v in hud['actualSourcePins'].items()) and not any(hud[k]for k in ('actualUIKit','physicalIPhone','productActivation')) and b'CITY_CAMERA_HUD_GEOMETRY_PASS checks=8512 oldExact=1000 phoneCamera=250 fallback=10 rejected=4 actualUIKit=false physicalIPhone=false' in host['hudLog']
    prior=host['priorCityScope'];assert prior['sourceGraph']==UNION and prior['priorActualCityGraph']==CORE and prior['priorActualCityRevision']==pins['core']['revision'] and prior['priorActualCityGPU'] and prior['priorActualCitySDK'] and prior['priorActualCityFramesIndependentlyVerified']==35 and prior['priorActualCityMacPinsVerified']==274 and prior['priorCityPortraitReceiptSHA256']==cg['portraitProofSHA256'] and prior['hudOnlyMetalSourceInputsUnchanged'] and prior['freshUnionCityGPURequired'] and not any(prior[k]for k in ('actualUnionCityGPU','actualUnionSDK','actualUIKit','physicalIPhone','productActivation'))
    assert all(pins['innerFileSHA256']['city-core-proof'][n]==v for n,v in prior['priorCityProofPins'].items()) and len(prior['priorCityProofPins'])==8
    assert set(prior['sharedUnionInputsChanged'])=={'GroundedFullSceneProjection.swift','GroundedPassSession.swift','NativeDownhillPracticeRoute.swift'} and all(r[n]==v[1] and v[0]!=v[1] for n,v in prior['sharedUnionInputsChanged'].items())
    s={'sourceGraph':UNION,'sourceCount':474,'flagsSHA256':FLAGS,'actualNativeHost':True,'actualGPU':True,'actualIPhoneOSSDKTypecheck':True,'defaultFrames':29,'closeFrames':6,'physicalIPhone':False,'drawablePresented':False,'actualUIKit':False,'productActivation':False,'samePhysicalOwner':True,'samePhysicalSnapshot':True,'actualSwiftPins':pins['unionMacPinCount'],'actualSwiftPinsSHA256':pins['unionMacPinsSHA256'],'actualHostPins':pins['unionHostPinCount'],'actualHostPinsSHA256':pins['unionHostPinsSHA256'],'coreScope':CORE,'coreRevision':pins['core']['revision'],'unionRevision':pins['union']['revision'],'coreGPUReceiptSHA256':pins['innerFileSHA256']['city-core-proof'][CORE_FILES['gpu']],'unionGPUReceiptSHA256':pins['innerFileSHA256']['city-union-proof'][UNION_FILES['gpu']],'unionGPUPlanSHA256':pins['innerFileSHA256']['city-union-proof'][UNION_FILES['plan']],'unionHostReceiptSHA256':pins['innerFileSHA256']['city-union-host'][HOST_FILES['host']],'unionSDKReceiptSHA256':pins['innerFileSHA256']['city-union-proof'][UNION_FILES['sdk']],'unionPortraitReceiptSHA256':pins['innerFileSHA256']['city-union-host'][HOST_FILES['portrait']],'unionHostRawSHA256':pins['innerFileSHA256']['city-union-host'][HOST_FILES['hostLog']],'unionHUDGeometryReceiptSHA256':pins['innerFileSHA256']['city-union-host'][HOST_FILES['hudGeometry']],'priorCityScopeReceiptSHA256':pins['innerFileSHA256']['city-union-host'][HOST_FILES['priorCityScope']],'corePortraitReceiptSHA256':pins['innerFileSHA256']['city-core-portrait'][CORE_PORTRAIT_FILES['portrait']],'unionActualRawColorDepthPairsVerified':35,'coreActualRawColorDepthPairsVerified':35,'actualHUDGeometryChecks':8512,'routeScopeReceiptSHA256':pins['innerFileSHA256']['city-union-host'][HOST_FILES['routeScope']]}
    gate_city_summary(s,UNION);return s

def gate_city_summary(s,graph):
    assert graph==s['sourceGraph']==UNION and s['sourceCount']==474 and s['flagsSHA256']==FLAGS and s['actualNativeHost'] and s['actualGPU'] and s['actualIPhoneOSSDKTypecheck'] and s['defaultFrames']==29 and s['closeFrames']==6 and s['samePhysicalOwner'] and s['samePhysicalSnapshot'] and s['actualSwiftPins']==293 and s['actualSwiftPinsSHA256']=='dd228ecc2afb659f6e43fcf700d1502510c1b9a184ddda1c48f20c954f689fdd' and s['actualHostPins']==276 and s['actualHostPinsSHA256']=='dbf8feb130c6976495f2802031eed7abe109e550cdcbc18207d95f104cd2fc15' and s['coreScope']==CORE and not any(s[k]for k in ('physicalIPhone','drawablePresented','actualUIKit','productActivation'))
    assert rev(s['coreRevision']) and rev(s['unionRevision']) and s['unionActualRawColorDepthPairsVerified']==s['coreActualRawColorDepthPairsVerified']==35 and s['actualHUDGeometryChecks']==8512
    for k in ('coreGPUReceiptSHA256','unionGPUReceiptSHA256','unionGPUPlanSHA256','unionHostReceiptSHA256','unionSDKReceiptSHA256','unionPortraitReceiptSHA256','unionHostRawSHA256','unionHUDGeometryReceiptSHA256','priorCityScopeReceiptSHA256','corePortraitReceiptSHA256','routeScopeReceiptSHA256'):assert sha(s[k])

if __name__=='__main__':
    here=Path(__file__).resolve().parent
    if sys.argv[1:]==['--check-pin-file']:
        load_pins(here);print('BUILD70_EXACT_CITY_PINS_PRESENT_METADATA_CHECK_STILL_REQUIRED',flush=True)
    elif len(sys.argv)==7 and sys.argv[1]=='--verify':
        q=verify_city_receipts(here,*map(lambda x:Path(x).resolve(),sys.argv[2:]));gate_city_summary(q,UNION);print('BUILD70_CURRENT_UNION_CITY_EVIDENCE_PASS',UNION,flush=True)
    else:raise SystemExit('unknown City proof admission action')
