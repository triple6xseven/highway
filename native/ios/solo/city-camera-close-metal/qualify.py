#!/usr/bin/env python3
"""Private #85 Mac Metal + full iPhoneOS SDK typecheck, never an IPA or presentation claim."""
from pathlib import Path
import hashlib,json,subprocess,sys,platform,shutil,array,math
assert __debug__
here=Path(__file__).resolve().parent
P=json.loads((here/'GRAPH.json').read_bytes())
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
def sha(p):assert p.is_file()and not p.is_symlink();return H(p.read_bytes())
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def roster(graph):
    d={p.name:sha(p)for p in graph.glob('*.swift')};assert len(d)==len(list(graph.iterdir()))==P['sourceCount'] and H(C(d))==P['candidate'] and all(d[n]==h for n,h in P['overlays'].items());return d
def flags(repo):
    b=json.loads((repo/'native/ios/solo/downhill-orchard-product/PRODUCT-FLAGS.json').read_bytes())
    assert len(b)==len(set(b))==79 and H(C(b))=='513f7c7c19499adb53a486152adad9f72fff20f15bc83596214d787ec59a6022'
    f=json.loads((here/'PRODUCT-FLAGS.json').read_bytes());assert f==b+['HIGHWAY_CITY_CLOSE_CHASE_SOURCE'] and len(f)==len(set(f))==80 and H(C(f))==P['flagsSHA256']
    assert all(x in f for x in ('HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE','HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION','HIGHWAY_NATIVE_ORCHARD_ROUTE'))
    assert not any(x in f for x in ('HIGHWAY_CITY_STAGE_HOST_ONLY','HIGHWAY_CITY_STAGE_METAL_TEST','HIGHWAY_NATIVE_VIOLET_UPRIGHT','HIGHWAY_NATIVE_ORCHARD_UPRIGHT'))
    return f
def exact(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b,1)
def materialize(repo,src,graph,dest):
    roster(graph);assert sha(src)=='c391a43ebe6cacf4781e28c3e43357f94e70d80ad0d679b019cb540a6b2f7c3e'
    s=src.read_text()
    s=exact(s,'ROOT = Path(__file__).resolve().parents[4]','ROOT = Path('+repr(str(repo))+')')
    # Same exact three generic-owner additions as Build68's previous actual GPU run.
    s=exact(s,"names.append('NativeRideChaseProfile.swift'); flags+=","names+=['NativeRideChaseProfile.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchSource.generated.swift']; flags+=")
    s=exact(s,"py=exact(py,'len(roster)==442','len(roster)==451')","""py=exact(py,'len(roster)==442','len(roster)==460')
    py=exact(py,"names=sorted(selected)+['NativeRideChaseProfile.swift']","names=sorted(selected)+['NativeRideChaseProfile.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchSource.generated.swift']")
    py=exact(py,'len(names)==len(set(names))==270','len(names)==len(set(names))==272')
    py=exact(py,'len(paths)==272 and len({p.name for p in paths})==272','len(paths)==274 and len({p.name for p in paths})==274')""")
    # No modification of Agent X's checked source; only private generated helper.
    env={'__name__':'city_close_composed','__file__':str(src)};exec(compile(s,str(src),'exec'),env)
    env['gpu_harnesses'](graph,dest)
    harness=dest/'AppleWestOffscreen.swift';prior=harness.read_text()
    anchor='        var output=[[String:Any]](),union=Set<Int>(),stale=0,commands=0,negative=0,successfulRecover=Set<Int>()'
    assert prior.count(anchor)==1 and (here/'CloseOffscreenFrames.swift.txt').is_file()
    harness.write_text(exact(prior,anchor,(here/'CloseOffscreenFrames.swift.txt').read_text()+'\n'+anchor))
    py=dest/'run-apple.py';s=py.read_text();s=exact(s,"'HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION']","'HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION','HIGHWAY_CITY_CLOSE_CHASE_SOURCE']");s=exact(s,'len(flags)==len(set(flags))==60','len(flags)==len(set(flags))==61');py.write_text(s)
    # The inherited 29-frame verifier stays exactly generated as in #80.
    proof=json.loads((dest/'SOURCE-GRAPH.json').read_bytes());assert proof=={'candidate':P['candidate'],'productActivation':False}
    print('CITY_CLOSE_MAC_HARNESS_MATERIALIZED',P['candidate'],sha(harness),sha(py),flush=True)
    return env

def verify_close(raw,old,plan,portrait,out):
    assert not out.exists();out.mkdir()
    prior=json.loads((old/'VERIFIED-APPLE.json').read_bytes());assert prior['sourceGraph']==P['candidate'] and prior['nativeSharedColorDepthFrames']==29 and prior['actualGPU'] and not prior['physicalIPhone'] and not prior['drawablePresented'] and not prior['productActivation']
    a=json.loads((raw/'RECEIPT.json').read_bytes());assert a['graph']==P['candidate'] and a['actualApple'] and a['actualGPU'] and a['samePhysicalSnapshot'] and a['samePhysicalOwner'] and not a['actualUIKit'] and not a['physicalIPhone'] and not a['drawablePresented'] and not a['productActivation'] and a['selectedPhysicalDomain']==147 and a['completedGPUCommands']==6 and a['staleSourceRefusals']==a['staleTerminalRefusals']==5 and a['portraitEcoExtentRejected'] is True
    pr=json.loads(plan.read_bytes());assert pr['graph']==P['candidate'] and len(pr['actualSwiftPins'])==274 and len(pr['flags'])==61 and 'HIGHWAY_CITY_CLOSE_CHASE_SOURCE' in pr['flags'] and pr['physicalProductSelection']==147
    neg=json.loads(portrait.read_bytes());assert neg['sourceGraph']==P['candidate'] and neg['actualStageHost'] and neg['selectedPhysicalDomain']==147 and neg['freshOwners']==2 and neg['legalLandscapeSources']==2 and neg['portraitFacadeRefusals']==2 and neg['sameOwnerBrokenRefusals']==2 and neg['portraitEcoExtentRejected'] and not any(neg[k]for k in ('actualGPU','actualDrawable','physicalIPhone','inputLease','productActivation')) and neg['physicsTicks']==0 and 'HIGHWAY_CITY_WET_FAUNA_SOURCE_CANDIDATE' in neg['flags'] and 'HIGHWAY_CITY_STAGE_HOST_ONLY' in neg['flags'] and len(neg['flags'])==62 and len(neg['actualStageSourcePins'])==261 and neg['actualStageSourcePins']['CityPracticeStage.swift']==P['overlays']['CityPracticeStage.swift']
    f=a['frames'];assert len(f)==6 and all(len({x[k]for x in f})==6 for k in ('epoch','camera','source','command')) and all(len({x[k]for x in f})==1 for k in ('stage','owner','physicalTick','physicalTile'))
    names=set();rows=[];groups=[]
    for i,(w,h) in enumerate(((986,455),(734,413))):
        c=f[3*i:3*i+3];assert [v['mode']for v in c]==['chase','close','chase'] and all(x['width']==w and x['height']==h for x in c)
        assert all(c[0][k]==c[2][k]for k in ('fov','eye','target','clip','boom','skyDraws','skylineDraws','skylineRows','playerDraws','terrainDraws'))
        assert c[0]['eye']!=c[1]['eye'] and c[0]['clip']!=c[1]['clip'] and c[0]['boom']==c[2]['boom']==7.53 and abs(c[1]['boom']-6.14*.84)<1e-10 and c[1]['fov']==53 and c[0]['fov']==68 and w>h
        samples=[]
        for j,x in enumerate(c):
            assert x['label']==f'{w}x{h}-{j}-{x["mode"]}' and x['physicalPose']==[0,127,0,0] and x['physicalTick']==0 and x['physicalTile']==189 and x['actualTerminal'] and x['noPhysics'] and not x['inputLease'] and not x['drawablePresented'] and x['skyDraws']==1 and x['skylineDraws']>0 and x['skylineRows']>0 and x['playerDraws']>=5 and x['terrainDraws']>0
            assert all(math.isfinite(z)for z in x['eye']+x['target']+[v for col in x['clip'] for v in col])
            planes=[]
            for k in ('color','depth'):
                n=x[k];assert Path(n).name==n and n not in names and n==x['label']+'-'+k+'.bin';names.add(n);b=(raw/n).read_bytes();assert len(b)==w*h*4 and H(b)==x[k+'SHA'];planes.append(b)
            col,dep=planes;nonblack=sum(bool(col[j]or col[j+1]or col[j+2])for j in range(0,len(col),4));depth=array.array('f');depth.frombytes(dep)
            if sys.byteorder!='little':depth.byteswap()
            assert all(math.isfinite(z)and 0<=z<=1 for z in depth);covered=sum(z<1 for z in depth);assert nonblack==x['nonBlack']>0 and covered==x['coveredDepth']>0
            samples.append(planes);rows.append({k:x[k]for k in ('label','width','height','mode','fov','boom','eye','skyDraws','skylineDraws','skylineRows','playerDraws','colorSHA','depthSHA','nonBlack','coveredDepth')})
        def changed(a,b):return sum(a[j:j+4]!=b[j:j+4]for j in range(0,len(a),4))
        colorDiff=changed(samples[0][0],samples[1][0]);depthDiff=changed(samples[0][1],samples[1][1]);assert colorDiff>0 and depthDiff>0
        groups.append({'width':w,'height':h,'differentCloseColorPixels':colorDiff,'differentCloseDepthPixels':depthDiff,'restoredDefaultColorChangedPixels':changed(samples[0][0],samples[2][0]),'restoredDefaultColorMaxChannelDelta':max(abs(a-b) for a,b in zip(samples[0][0],samples[2][0])),'restoredDefaultColorEqual':samples[0][0]==samples[2][0],'restoredDefaultDepthEqual':samples[0][1]==samples[2][1],'restoredDefaultCameraEqual':True})
    assert {p.name for p in raw.iterdir()}==names|{'RECEIPT.json'}
    r={'sourceGraph':P['candidate'],'actualApple':True,'actualGPU':True,'nativeCloseOffscreenFrames':6,'rerunDefaultWest147Frames':29,'actualUIKit':False,'physicalIPhone':False,'drawablePresented':False,'productActivation':False,'samePhysicalOwner':True,'samePhysicalSnapshot':True,'staleSourceRefusals':5,'staleTerminalRefusals':5,'portraitProofKind':'separate actual Stage host, no GPU','portraitFacadeRefusals':neg['portraitFacadeRefusals'],'sameOwnerBrokenRefusals':neg['sameOwnerBrokenRefusals'],'portraitProofSHA256':sha(portrait),'portraitEcoExtentRejected':True,'actualSwiftPins':len(pr['actualSwiftPins']),'gpuPlanSHA256':sha(plan),'closeRawReceiptSHA256':sha(raw/'RECEIPT.json'),'defaultRawAndOriginalReceiptSHA256':sha(old/'VERIFIED-APPLE.json'),'groups':groups,'rows':rows}
    (out/'VERIFIED-CLOSE-APPLE.json').write_bytes(C(r));print('CITY_CLOSE_ACTUAL_MAC_COLOR_DEPTH_VERIFIED',P['candidate'],groups,flush=True)

def gpu(repo,src,graph,owner,resources,qualification,tapes,original,tail,portrait,out):
    assert sys.platform=='darwin' and platform.machine()=='x86_64' and not out.exists()
    r=roster(graph);neg=json.loads(portrait.read_bytes());rev=subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip()
    assert neg['sourceRevision']==rev and neg['sourceGraph']==P['candidate'] and neg['fixtureSHA256']==sha(here/'PortraitIsolationChecks.swift') and len(neg['actualStageSourcePins'])==261 and all(r[n]==v for n,v in neg['actualStageSourcePins'].items()) and neg['freshOwners']==neg['sameOwnerBrokenRefusals']==neg['portraitFacadeRefusals']==neg['legalLandscapeSources']==2 and neg['actualStageHost'] and not any(neg[k]for k in ('actualGPU','actualDrawable','physicalIPhone','inputLease','productActivation')) and neg['physicsTicks']==0
    out.mkdir();scratch=out/'harness';env=materialize(repo,src,graph,scratch)
    new_tapes=out/'tapes';new_tapes.mkdir()
    for name in list(env['TAPES'])[:2]:shutil.copyfile(tapes/(name+'.json'),new_tapes/(name+'.json'))
    env['continued_tape'](tapes,tail,new_tapes/'west-other-stem-contact.json')
    run(sys.executable,scratch/'run-apple.py',repo,owner,graph,resources,qualification,new_tapes,original,out/'metal')
    plan=out/'metal/PLAN.json';p=json.loads(plan.read_bytes());assert len(p['actualSwiftPins'])==274 and all(r[n]==v for n,v in p['actualSwiftPins'].items() if n in r and n!='CityPracticeStage.swift');assert p['actualSwiftPins']['CityPracticeStage.swift']==H((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+(scratch/'AppleStageExtension.swift.txt').read_bytes()) and p['actualSwiftPins']['AppleWestOffscreen.swift']==sha(scratch/'AppleWestOffscreen.swift')
    run(sys.executable,scratch/'verify-apple.py',original,resources,new_tapes,out/'metal/actual',out/'verified-default')
    verify_close(out/'metal/close-evidence',out/'verified-default',plan,portrait,out/'verified-close')

def sdk(repo,graph,out):
    assert sys.platform=='darwin' and not out.exists();r=roster(graph);f=flags(repo)
    out.mkdir();sdk_path=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
    version=subprocess.check_output(['xcrun','--sdk','iphoneos','swiftc','-version'],text=True).strip()
    with (out/'SDK-RESULTS.txt').open('w')as log:
        run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk_path,'-module-name','CityCloseCandidate','-swift-version','5','-parse-as-library','-module-cache-path',out/'cache','-whole-module-optimization',*[a for flag in f for a in ('-D',flag)],*sorted(graph.glob('*.swift')),'-typecheck',stdout=log,stderr=subprocess.STDOUT)
    rev=subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip();assert len(rev)==40
    (out/'SDK-RECEIPT.json').write_bytes(C({'sourceRevision':rev,'sourceGraph':P['candidate'],'flags':f,'flagsSHA256':P['flagsSHA256'],'sourceCount':len(r),'actualIPhoneOSSDKTypecheck':True,'target':'arm64-apple-ios16.0','swiftVersion':version,'actualCityControllerSHA256':r['CityAsterionProductController.swift'],'actualLink':False,'actualUIKit':False,'physicalIPhone':False,'productActivation':False}))
    print('CITY_CLOSE_FULL_ACTUAL_IPHONEOS_SDK_TYPECHECK_PASS',P['candidate'],flush=True)

if __name__=='__main__':
    a=sys.argv[1];paths=[Path(x).resolve()for x in sys.argv[2:]]
    if a=='materialize':materialize(*paths)
    elif a=='gpu':gpu(*paths)
    elif a=='sdk':sdk(*paths)
    else:raise SystemExit('unknown action')
