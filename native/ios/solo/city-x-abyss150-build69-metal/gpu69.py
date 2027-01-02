#!/usr/bin/env python3
"""Actual selected City150 Metal projection on exact composed Build69 source.
City-specific 274-file/66-flag projection, not the full game or six-route rendering.
"""
from pathlib import Path
import importlib.util,json,sys,tempfile
SOLO=Path(__file__).resolve().parent.parent
spec=importlib.util.spec_from_file_location('city150_selected_metal',SOLO/'city-x-abyss150-product-metal/product-metal150.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);n=m.n;c=m.c
require=n.require;exact=n.exact
GRAPH='5307f077f95c1d29f58cc5144e09363829c2c9ff81299fe4d9cf78d6b5ab08e9'
FLAGS='b472bb2a74d845487d4584be09edae841b279ebb79c3a49cce227626bd26b9db'
DONOR='0c8ff2d1d95acb78b86325871607f1e0360c3ee937f948df34adefd641604207'
DELTAS={'GroundedFullSceneProjection.swift':'f8b11510d25082d71e976fe010d809bb50a6c72e1380359050740495cfcc84fb','GroundedPassSession.swift':'e0e956de959cbed09ad87f63e027fa5f50a5e8df03eafb2d353e53956a2fc7b7','NativeDownhillPracticeRoute.swift':'c53410371f87d007137535d6325480677d19c8484c65bf3e89038e64be576207'}
def check(candidate):
    graph=candidate/'selected';before=n.roster(graph);r=json.loads((candidate/'HANDOFF69.json').read_bytes());f=json.loads(n.pinned(candidate/'PRIVATE-PRODUCT-FLAGS.json',FLAGS))
    require(len(before)==460 and n.H(n.C(before))==GRAPH==r['candidate69'] and r['donorGraph']==DONOR and r['sourceCount']==460 and r['unchangedDonorLeaves']==453 and not r['publicActivation'] and not r['actualCurrentLink'],'exact composed graph')
    require(len(f)==len(set(f))==85 and 'HIGHWAY_NATIVE_ORCHARD_ROUTE' in f and 'HIGHWAY_NATIVE_ORCHARD_PERIODIC_RENDER' in f and not any(a in f for a in ('HIGHWAY_CITY_STAGE_HOST_ONLY','HIGHWAY_CITY_STAGE_METAL_TEST')),'exact unmodified private device flags')
    require(all(before[k]==v for k,v in DELTAS.items()),'actual donor postimages')
    return before
def harnesses(graph,scratch):
    m.harnesses(graph,scratch)
    driver=scratch/'run-apple.py';s=exact(driver.read_text(),'len(roster)==453','len(roster)==460');driver.write_text(s)
def gpu(candidate,owner,resources,qualification,tapes,original,out):
    graph=candidate/'selected';before=check(candidate);out.mkdir();scratch=out/'harness';harnesses(graph,scratch)
    for lane,script,label in [('city-x-glassline149-visual','visual-assets149.py','ASSET149.json'),('city-x-abyss150-visual','visual-assets150.py','ASSET150.json')]:n.run(sys.executable,SOLO/lane/script,resources,out/label)
    n.run(sys.executable,scratch/'run-apple.py',n.ROOT,owner,graph,resources,qualification,tapes,original,out/'metal')
    n.run(sys.executable,scratch/'verify-apple.py',original,resources,tapes,out/'metal/actual',out/'verified')
    m.verify_first(out/'metal/actual/selected-first',GRAPH,out/'verified')
    r=json.loads((out/'verified/VERIFIED-APPLE.json').read_bytes());plan=json.loads((out/'metal/PLAN.json').read_bytes())
    require(r['sourceGraph']==GRAPH and r['nativeSharedColorDepthFrames']==27 and r['actualGPU'] and not r['physicalIPhone'] and not r['drawablePresented'] and not r['productActivation'],'same exact Build69 City wet proof')
    require(plan['graph']==GRAPH and len(plan['actualSwiftPins'])==274 and len(plan['flags'])==66 and plan['resourceCount']==284 and len(plan['shaderPins'])==22 and plan['physicalProductSelection']==150 and all(plan['actualSwiftPins'][k]==v for k,v in DELTAS.items()) and not any('ORCHARD' in f for f in plan['flags']),'actual City-specific projection with three donor postimages')
    require(n.roster(graph)==before,'immutable composed graph')
    receipt={'graph':GRAPH,'privateDeviceFlagsSHA256':FLAGS,'deviceFlagCount':85,'actualCityTestFlagCount':66,'actualCitySwiftInputs':274,'compiledDonorDeltaLeaves':DELTAS,'actualMetal':True,'nativeSharedColorDepthFrames':27,'actualSelectedFirstFrame':True,'orchardFlagsEnabled':False,'actualSharedSixRoute':False,'actualLink':False,'actualPresentation':False,'physicalIPhone':False,'publicActivation':False,'verifiedCityReceiptSHA256':n.H((out/'verified/VERIFIED-APPLE.json').read_bytes()),'verifiedFirstReceiptSHA256':n.H((out/'verified/SELECTED-FIRST-VERIFIED.json').read_bytes())}
    (out/'verified/BUILD69-CITY-METAL.json').write_bytes(n.C(receipt));print('CITY150_BUILD69_ACTUAL_CITY_PROJECTION_PASS',json.dumps(receipt,sort_keys=True),flush=True)
if __name__=='__main__':
    if sys.argv[1]=='self-test':
        with tempfile.TemporaryDirectory() as td:
            out=Path(td)/'harness';harnesses(Path(td),out)
            for x in out.glob('*.py'):compile(x.read_text(),str(x),'exec')
        print('CITY150_BUILD69_METAL_TRANSFORM_PASS')
    elif sys.argv[1]=='gpu':gpu(*map(Path,sys.argv[2:]))
    else:raise ValueError(sys.argv[1])
