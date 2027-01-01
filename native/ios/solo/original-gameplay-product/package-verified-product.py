#!/usr/bin/env python3
"""Build a single same-Bundle, unsigned Native Lab IPA AFTER verified gameplay.

This tool does not qualify itself or infer that CI success means playability.
Independent actual Apple GPU/Stage, UIKit and linkage evidence is mandatory.
It never signs, installs, uploads, changes the Worker, or modifies the donor.
"""
from pathlib import Path
import argparse,hashlib,importlib.util,json,math,os,plistlib,re,struct,tempfile,zipfile
if not __debug__:raise RuntimeError("Packaging requires enabled assertions")
here=Path(__file__).resolve().parent
s=importlib.util.spec_from_file_location('validate',here/'validate-resources.py')
v=importlib.util.module_from_spec(s);s.loader.exec_module(v)
sha=v.sha;canon=v.canon
P=v.PREFIX
HEX64=re.compile('[a-f0-9]{64}')
HEX40=re.compile('[a-f0-9]{40}')
def load(p):
    assert p.is_file() and not p.is_symlink(),p
    return json.loads(p.read_bytes())
def macho(b):
    assert len(b)>1_000_000 and b[:4]==b'\xcf\xfa\xed\xfe'
    _,cpu,_,kind,n,extent,_,_=struct.unpack_from('<8I',b)
    assert cpu==0x100000c and kind==2 and 32+extent<=len(b)
    pos=32;platforms=[]
    for _ in range(n):
        assert pos+8<=32+extent
        cmd,size=struct.unpack_from('<2I',b,pos)
        assert size>=8 and pos+size<=32+extent and cmd!=0x1d
        if cmd==0x32:
            assert size>=24;platforms.append(struct.unpack_from('<II',b,pos+8))
        pos+=size
    assert pos==32+extent and platforms==[(2,0x100000)]
def metal(b):
    assert len(b)>=88 and b[:4]==b'MTLB' and struct.unpack_from('<Q',b,16)[0]==len(b)
    assert struct.unpack_from('<HH',b,12)==(16,0)
    ts=re.findall(rb'air64(?:_[A-Za-z0-9]+)?-apple-ios([0-9]+)\.([0-9]+)(?:\.([0-9]+))?',b)
    assert ts and all(tuple(int(v or b'0') for v in x)==(16,0,0) for x in ts)
def checked_inputs(donor,assets,apple,gatefile,proofdir):
    graph=load(here/'GRAPH.json');flags=load(here/'PRODUCT-FLAGS.json')
    assert graph.get('readyForIntegratedLink') is True, 'not a qualified integrated-link source graph'
    needed={'HIGHWAY_CITY_EXPANDED_134_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_134_RENDER_QUALIFIED','HIGHWAY_CITY_EXPANDED_136_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_136_RENDER_QUALIFIED','HIGHWAY_CITY_SUNRISE_RAMP_QUALIFICATION','HIGHWAY_CITY_WET_WHALE_SEMANTIC_QUALIFIED','HIGHWAY_NATIVE_ORIGINAL_MENU','HIGHWAY_NATIVE_ORIGINAL_GARAGE','HIGHWAY_NATIVE_FOXFIRE_ROUTE','HIGHWAY_NATIVE_SAFFRON_ROUTE','HIGHWAY_NATIVE_CANYON_PERIODIC_RENDER','HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS','HIGHWAY_NATIVE_ORIGINAL_SHOWROOM','HIGHWAY_NATIVE_ORIGINAL_GARAGE_FLEET','HIGHWAY_NATIVE_ORIGINAL_GARAGE_STRIPE','HIGHWAY_TIDAL_LIVE_CANDIDATE','HIGHWAY_CITY_NAMED_TRAVEL_MATCHED_136_CANDIDATE','HIGHWAY_CITY_WET_CORE_SOURCE_CANDIDATE','HIGHWAY_CITY_WET_REEF_EFFECTS_SOURCE_CANDIDATE','HIGHWAY_CITY_WET_FAUNA_SOURCE_CANDIDATE','HIGHWAY_CITY_ORIGINAL_KEEP_SOURCE_CANDIDATE','HIGHWAY_CITY_ORIGINAL_KEEP_RENDER_QUALIFIED'}
    # Complete actual 134/136/named travel and same unified @main prerequisites
    # (not just the advertised mode names). A missing flag must not silently
    # fall back to the old 48-owner product or an alternate menu.
    needed.update({
        'HIGHWAY_CITY_DRY_REEF_BOUNDARY_SOURCE_CANDIDATE',
        'HIGHWAY_CITY_EXPANDED_134_SCOPE_QUALIFICATION','HIGHWAY_CITY_EXPANDED_136_SCOPE_QUALIFICATION',
        'HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE',
        'HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE',
        'HIGHWAY_CITY_FULL_FACADE_SOURCE_CANDIDATE','HIGHWAY_CITY_FULL_FOREST_SOURCE_CANDIDATE',
        'HIGHWAY_CITY_FULL_ORIGINAL_INK_SOURCE_CANDIDATE','HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE',
        'HIGHWAY_CITY_NAMED_TRAVEL_MATCHED_CANDIDATE','HIGHWAY_CITY_TERRAIN_CREST_QUALIFICATION',
        'HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE',
        'HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW','HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW',
        'HIGHWAY_NATIVE_SAFFRON_UPRIGHT','HIGHWAY_NATIVE_SAFFRON_PURE_ROLL','HIGHWAY_NATIVE_SAFFRON_PERIODIC_RENDER',
        'HIGHWAY_NATIVE_FOXFIRE_UPRIGHT','HIGHWAY_NATIVE_FOXFIRE_PURE_ROLL','HIGHWAY_NATIVE_FOXFIRE_PERIODIC_RENDER'})
    assert len(flags)==len(set(flags)) and needed<=set(flags),'real broad product/source gates missing'
    assert not any('HOST_ONLY' in f or f.endswith('_TEST') or f=='HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW' for f in flags)
    resource_proof=v.verify(donor,assets)
    linkpath=apple/'LINK-RECEIPT.json';link=load(linkpath)
    assert link['schema']=='highway-original-gameplay-product-apple-v1' and link['graph']==graph['productGraph']
    assert link['sources']==graph['sourceCount'] and link['flags']==flags
    assert link['target']=='arm64-apple-ios16.0' and HEX40.fullmatch(link['sourceRevision'])
    assert link['actualAppleTypecheck'] is True and link['actualiPhoneOSLink'] is True
    assert link['graphManifestSHA256']==sha((here/'GRAPH.json').read_bytes()) and link['resourcePinsSHA256']==sha((here/'RESOURCE-PINS.json').read_bytes())
    assert link['metalSourcesSHA256']==sha((here/'METAL-SOURCES.json').read_bytes())
    review_raw=(here/'REVIEWED-ACTIVATION.json').read_bytes();review=json.loads(review_raw)
    assert graph['reviewedActivationSHA256']==link['reviewedActivationSHA256']==sha(review_raw)
    assert review['schema']=='highway-native-original-activation-review-v1' and review['sourceGraph']==graph['productGraph'] and review['sourceCount']==graph['sourceCount']
    assert review['whaleContributionScope']=='EXACT_VISIBLE_DORMANT_VERIFIED_EMPTY' and review['readyForFinalIntegratedLink'] is True
    assert review['physicalIPhone'] is False and review['releaseQualified'] is False and review['positiveFinalUIKitGateComplete'] is False
    assert review['whaleVerifierSHA256']==sha((here/'city-wet-witness/verify-semantic.py').read_bytes())
    assert review['strictOriginalCrossAPI']=='FAILED' and review['priorStrictSameAppleFullScene']=='FAILED' and review['priorSameAppleRawProductReplayExactlyEqual'] is False
    assert set(review['reviewedAddedFlags'])<=set(flags)
    gate=load(gatefile)
    assert gate['schema']=='highway-original-product-independently-verified-gate-v1'
    assert gate['sourceGraph']==graph['productGraph'] and gate['linkedRevision']==link['sourceRevision']
    assert gate['linkReceiptSHA256']==sha(linkpath.read_bytes())
    assert gate['resourceInventorySHA256']==resource_proof['newAssetInventorySHA256']
    assert gate['physicalIPhone'] is False
    required={'realCityBroadMetal','realSunriseSourceFlightWall','realOriginalWhaleSemanticReview','realOriginalKeepSharedScene','realThreeDownhillMetal','realOriginalUIKitSimulatorViews','realOriginalStripeMetal','originalMenuOneCity','singleTapLogWirePreserved'}
    assert set(gate['checks'])==required and all(gate['checks'][k] is True for k in required)
    # Evidence is reviewed and independently downloaded by integrator before
    # minting a gate. Require exact raw file pins, not labels or guesses.
    pins=gate['evidenceFiles']
    names={'city','cityPlan','fauna','sunrise','sunriseHost','whale','keep','downhill','downhillPlan','downhillRun','uikit','stripe','logWire','officialApple'}
    assert set(pins)==names
    for role,receipt in pins.items():
        name=receipt['file'];assert v.leaf(name) and HEX64.fullmatch(receipt['sha256'])
        path=proofdir/name;assert path.is_file() and not path.is_symlink()
        assert sha(path.read_bytes())==receipt['sha256']
    city=load(proofdir/pins['city']['file'])
    assert city['sourceGraph']==graph['productGraph'] and city['actualApple'] is True and city['oneExistingSharedPass'] is True
    assert all(type(city[k]) is int and city[k]>0 for k in ('actualDry','actualWet','gpuFrames'))
    # Actual independent original Three source live replay, not merely
    # nonempty GPU planes. Bind every completed witness to its official
    # aggregate plan and same City ZIP below.
    plan=load(proofdir/pins['cityPlan']['file'])
    assert plan['schema']==1 and plan['fullProductGraph']==graph['productGraph'] and plan['fullSourceLeaves']==graph['sourceCount']
    assert plan['actualApple'] is True and plan['actualGPU'] is True
    assert plan['physicalIPhone'] is False and plan['productActivation'] is False
    for field,role in {'actualStageReceiptSHA':'city','actualOriginalLiveSHA':'fauna','actualSemanticSHA':'whale','actualSunriseSHA':'sunrise','actualKeepSHA':'keep'}.items():
        assert plan[field]==pins[role]['sha256'],field
    fauna=load(proofdir/pins['fauna']['file'])
    assert fauna['schema']==1 and fauna['sourceGraph']==graph['productGraph']
    assert all(fauna[x] is True for x in ('actualNativeSourceCallbacks','originalThreeR187','actualLiveSourceHistoryAndOrder'))
    assert fauna['physicalIPhone'] is False and fauna['productActivation'] is False
    assert fauna['sourcePins']=={
        'src/fauna.js':'ef9e1c699340b46c1ae13c8df87e5fbb9ea4d15f41416dd4e07194fadf8ade69',
        'src/wraiths.js':'96c7f8f5ec0b7d60658d0a8852fdcbf01c8d25e89d32f074ac6b2a78caa27ab2',
        'src/city/air.js':'40acf9c6a2b9cd34ff415e9428f16111c21d87f966b2014b853d906e2565b78e',
        'src/city/atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2',
        'node_modules/three/build/three.core.js':'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578'}
    expected_routes={'alt223':(5935,5936,7,0),'helios-west-152':(2522,2524,6,1),
        'north-spine':(12582,12585,19,2),'west-lateral':(12783,12785,14,1),
        'west-bridge':(14767,14769,17,1),'sunrise':(1116,1117,9,0),
        'keep-astral':(180,181,3,0),'keep-corridor':(1670,1671,6,0)}
    assert len(city['routes'])==len(fauna['routes'])==len(expected_routes)
    assert {r['route']:(r['ticks'],r['sourceCallbacks']) for r in city['routes']}=={k:v[:2] for k,v in expected_routes.items()}
    assert {r['route']:(r['callbacks'],r['draws'],r['explicitReopens']) for r in fauna['routes']}=={k:v[1:] for k,v in expected_routes.items()}
    assert fauna['callbackCount']==sum(v[1] for v in expected_routes.values())==51568
    assert fauna['drawCount']==sum(v[2] for v in expected_routes.values())==81
    assert fauna['explicitReopens']==sum(v[3] for v in expected_routes.values())==city['phaseCuts']==5
    assert len(city['cases'])==5 and city['gpuFrames']==fauna['drawCount']+3*len(city['cases'])==96
    assert city['actualDry']+city['actualWet']==fauna['drawCount']
    assert type(fauna['checkedWords']) is int and fauna['checkedWords']>=11792
    assert type(fauna['zeroCancellationResidues']) is int and 0<=fauna['zeroCancellationResidues']<=fauna['checkedWords']
    assert math.isfinite(fauna['maximumZeroResidual']) and 0<=fauna['maximumZeroResidual']<=1e-15
    assert len(fauna['variants'])==len(set(fauna['variants'])) and {'far→shoal','far→shoal→whale','whale→far'}<=set(fauna['variants'])
    sunrise=load(proofdir/pins['sunrise']['file'])
    assert sunrise['productGraph']==graph['productGraph'] and sunrise['actualAppleSharedScene'] is True
    assert sunrise['physicalTicks']==1116 and sunrise['actualNamedArrival'] is True
    assert sunrise['matchedOriginalRampIndices']==108 and len(sunrise['actualFrames'])>=9 and sunrise['actualSourceRampDrawSamplesBeforeLaunch']
    assert sunrise['sourceTapeSHA']=='61a53b52680ecf348212c2052364157a89366713c30fbe6d25a1634bf329fb51'
    assert sunrise['sourceCheckpointSHA']=='568d4d57529f394ae14830255151cc368851bad75dc4ad05c667ecea26c43220'
    sunrise_host=proofdir/pins['sunriseHost']['file'];hostlog=sunrise_host.read_text()
    assert sha(sunrise_host.read_bytes())=='4eb6164557d52881201a8d5c1612ac05b782d30932ac14a22888db86140ae3ea'
    assert 'SUNRISE_ACTUAL_STAGE_FLIGHT_PASS ticks=1116' in hostlog and 'checkpointSourceTicks=1116 noSourceMotionTapeInput=true' in hostlog
    assert 'SUNRISE_ACTUAL_SOURCE_FLOOR_STOP_PASS samples=5202' in hostlog and 'SUNRISE_ACTUAL_WALL_PASS ticks=1919 hits=1' in hostlog
    assert 'noFakeSerial=true' in hostlog
    assert any('sunrise' in r['route'].lower() and r['ticks']>=1116 for r in city['routes']),'missing real Sunrise Apple route'
    whale=load(proofdir/pins['whale']['file'])
    assert whale['productGraph']==graph['productGraph'] and whale['actualApple'] is True
    # Scope is the actual original whale contribution, never a declaration
    # of full shared-scene raw determinism. The old strict cross-API result
    # remains FAILED. The reviewed native diagnostic computes exact coverage
    # and empty isolation, reports any same-domain A/A raw failure verbatim.
    assert whale['diagnosticOnly'] is True and whale['sameAppleWhaleContributionScope']=='EXACT_VISIBLE_DORMANT_VERIFIED_EMPTY'
    assert whale['nativeHorizonFloat32Model']==review['nativeHorizonFloat32Model'] and whale['nativeHorizonRecords']==2670
    assert whale['strictOriginalCrossAPI']=='FAILED' and whale['automaticProductFlagGrant'] is False
    assert whale['physicalIPhone'] is False and whale['releaseQualified'] is False
    assert len(whale['cases'])==5 and len([c for c in whale['cases'] if c['coverage']>0])>=2
    raw_failures=whale['fullSceneRawFailures'];assert isinstance(raw_failures,list)
    assert whale['sameAppleRawProductReplayExactlyEqual'] is (not raw_failures)
    assert whale['strictSameAppleFullScene']==('FAILED' if raw_failures else 'PASS')
    # Exact visible/dormant/raw-depth checks and independent original/replay
    # zero-coverage predicate were executed by verifier for every case.
    for r in raw_failures:
        case=next(c for c in whale['cases'] if c['id']==r['case'])
        assert case['instances']>0 and case['coverage']==r['isolatedCoverage']==0
        assert r['strictFullSceneColor']=='FAILED' and r['isolatedOriginalReplayColorDepthWinnerExactlyClear'] is True
        assert r['crossOnlyAffectedByteCount']==0 and r['sameDomainAffectedByteCount']>0
        assert len(r['allRawPairs'])==6 and set(r['rawColorSHA'])=={'A0','A1','B0','B1'}
    keep=load(proofdir/pins['keep']['file'])
    assert keep['sourceGraph']==graph['productGraph'] and keep['actualApple'] is True and keep['actualSharedPass'] is True
    assert keep['independentOriginalThree'] is True and keep['full324'] is False
    assert {758,762,777,778,779,780}<=set(keep['actualVisibleColliderSerials'])
    assert len(keep['sourcePhysicalColliderModelMapping'])==9 and keep['actualPositiveKeepFrames']>0 and keep['actualPositiveAuraFrames']>0
    assert len(keep['actualNamedRouteRawFrames'])==9
    near=keep['nearActualRealCollider'];assert near['serial']==780 and near['physicalOwner']==266 and near['actualOriginalOpacity']==1 and 36<near['actualDistance']<40
    down=load(proofdir/pins['downhill']['file'])
    assert down['actualAppleMac'] is True and down['actualMetal'] is True and down['frames']>=30 and down['actualCommands']>=60
    assert down['physicalIPhone'] is False and down['canyonPeriodicRender'] is True
    # The source-native route IDs are canyon, ridge1 (Saffron), ridge2
    # (Foxfire), not the human-facing localization strings.
    drives={r['routeID']:r for r in down['drives'] if not r['replay']}
    assert len(down['drives'])==4 and set(drives)=={'canyon','ridge1','ridge2'}
    assert drives['canyon']['station']>=7201 and drives['canyon']['ticks']==38053
    assert all(drives[r]['station']>=2500 and drives[r]['ticks']>1000 and drives[r]['takeoffs']>0 and drives[r]['landings']>0 for r in ('ridge1','ridge2'))
    downplan=load(proofdir/pins['downhillPlan']['file'])
    assert downplan['graph']==graph['productGraph'] and downplan['sourceCount']==graph['sourceCount']
    assert downplan['flags']==flags
    downrun=load(proofdir/pins['downhillRun']['file'])
    assert downrun['graph']==graph['productGraph'] and downrun['sourceRevision']==link['sourceRevision'] and downrun['flags']==flags
    assert downrun['actualAppleMac'] is True and downrun['actualMetal'] is True and downrun['canyonPeriodicRender'] is True
    assert downrun['oldCanyonFirstLapAB']==6 and len(downrun['canyonPeriodicRenderedSeams'])==3 and downrun['canyonPeriodicRenderedUntil']>=7201
    assert downrun['actualCandidateReceiptSHA256']==pins['downhill']['sha256'] and downrun['sourcePlanSHA256']==pins['downhillPlan']['sha256']
    ui=load(proofdir/pins['uikit']['file'])
    assert ui['graph']==graph['productGraph'] and ui['actualUIKitSimulator'] is True and ui['foregroundActive'] is True
    minimum={'menu':70,'settingsHUDPause':25,'garage':90,'thumbStoreHitTest':20}
    assert set(ui['suites'])==set(minimum) and all(type(ui['suites'][k]) is int and ui['suites'][k]>=v for k,v in minimum.items())
    assert ui['ok'] is True and ui['sourceRevision']==link['sourceRevision'] and ui['schema']=='highway-original-native-ui-simulator-witness-v1'
    assert ui['orientation'] in (3,4) and ui['width']>ui['height']>=240
    assert ui['sourceCount']==graph['sourceCount'] and ui['productLinkReceiptSHA256']==gate['linkReceiptSHA256']
    assert ui['simulatorTarget']=='arm64-apple-ios16.0-simulator'
    assert ui['fixtureVersionOnly'] is True and ui['releaseQualified'] is False and ui['applicationActive'] is True
    assert len(ui['witnessSourcesSHA256'])==5 and all(HEX64.fullmatch(h) for h in ui['witnessSourcesSHA256'].values())
    assert HEX64.fullmatch(ui['witnessExecutableSHA256'])
    safe,frame=ui['safeArea'],ui['safeLayout']
    assert len(safe)==len(frame)==4 and all(math.isfinite(x) and x>=0 for x in [ui['width'],ui['height'],*safe,*frame])
    assert frame[2]>500 and frame[3]>200 and frame[0]+frame[2]<=ui['width']+0.01 and frame[1]+frame[3]<=ui['height']+0.01
    assert all(ui[k] is False for k in ('productAppStarted','actualStage','actualMetalDisplayedFrame','physicalTouch','physicalIPhone'))
    stripe=(proofdir/pins['stripe']['file']).read_text()
    assert 'ORIGINAL_STRIPE_ACTUAL_METAL_PASS' in stripe and 'depthExact=true' in stripe and 'exactPlayerEntryInventory=6' in stripe
    assert 'ORIGINAL_STRIPE_LINKED_IPHONEOS_PLAYER '+link['metalLibrarySHA256']['Player'] in stripe
    logw=(proofdir/pins['logWire']['file']).read_text()
    assert logw.count('NATIVE_RIDE_ONE_TAP_STATE_PASS 160')==2 and 'NATIVE_RIDE_LOG_WIRE_PASS canonical native HTTPS body' in logw
    wire=graph['owners']['NativeRideLogSend.swift']
    assert wire['before']=='233c1080e15366962fe8ce32dabd2215a1202200957988844ac6fed6383aa182' and wire['after']=='ea5be4a860f25fb173e533a3ec10a7f5df235dbab357e02c51b645b0c79b3c45'
    official=load(proofdir/pins['officialApple']['file'])
    assert official['sourceGraph']==graph['productGraph'] and official['sourceRevision']==link['sourceRevision']
    assert official['workflowJobConclusion']=='success'
    # Actual end-to-end product + City/Downhill/Stripe jobs already passed
    # on the exact linked revision. A separate actual UIKit-only rerun is
    # admissible ONLY against that exact official prior link/foundation and
    # the explicit failed first test receipt. No new player binary or graph.
    if official['workflowRunConclusion']=='success':
        assert 'uikitRequalification' not in official
        assert ui['witnessRevision']==link['sourceRevision']
        ui_run=official['workflowRunID']
    else:
        assert official['workflowRunConclusion']=='failure'
        assert official['workflowRunID']==53213456495 and link['sourceRevision']=='eae4e6f86909d0315820cfe6a610c6231190a614'
        assert gate['linkReceiptSHA256']=='919eaa8b6c7c8dbd4e899137fc49a2d077a54080b66d07754f55ff2d60f6e0b3'
        prev=official['priorUIKitFailure']
        assert prev['workflowJobID']==164796086570 and prev['conclusion']=='failure' and prev['artifactID']==18432687795
        prevzip=proofdir/prev['artifactFile'];assert v.leaf(prev['artifactFile']) and prevzip.is_file() and not prevzip.is_symlink()
        assert sha(prevzip.read_bytes())==prev['artifactSHA256']=='83ced317a0e3243140803a763718ca41ef034316b9572aab2fa0ded1ce4f534e'
        with zipfile.ZipFile(prevzip) as z:
            names=[n for n in z.namelist() if Path(n).name=='UIKIT-PROCESS-RECEIPT.json']
            assert len(names)==1 and z.testzip() is None
            before=z.read(names[0]);assert sha(before)==prev['receiptSHA256']=='b97f9aa2038fdc0207b1717eb677b52854849c75e6fd852ef33cc520d8943b34'
            oldui=json.loads(before);assert oldui['ok'] is False and oldui['sourceRevision']==link['sourceRevision'] and oldui['graph']==graph['productGraph']
            assert oldui['suites']=={'garage':98,'menu':108,'settingsHUDPause':36} and 'actual binding resume' in oldui['error']
        requal=official['uikitRequalification']
        assert requal['workflowRunConclusion']=='success' and requal['workflowJobConclusion']=='success'
        assert requal['sourceRevision']==link['sourceRevision'] and requal['linkReceiptSHA256']==gate['linkReceiptSHA256']
        assert HEX40.fullmatch(requal['witnessRevision']) and ui['witnessRevision']==requal['witnessRevision'] and ui['witnessRevision']!=link['sourceRevision']
        ui_run=requal['workflowRunID'];assert type(ui_run) is int and ui_run>0 and ui_run!=official['workflowRunID']
    assert all(type(official[k]) is int and official[k]>0 for k in ('workflowRunID','workflowJobID','artifactID'))
    assert official['artifactName']=='highway-native-original-gameplay-apple-build'
    assert official['linkReceiptSHA256']==sha(linkpath.read_bytes()) and official['metalLibrarySHA256']==link['metalLibrarySHA256']
    assert official['executableSHA256']==link['executableSHA256']
    az=proofdir/official['artifactFile'];assert v.leaf(official['artifactFile']) and az.is_file() and not az.is_symlink()
    assert sha(az.read_bytes())==official['artifactSHA256']
    with zipfile.ZipFile(az) as z:
        names=z.namelist();assert len(names)==len(set(names)) and z.testzip() is None
        for n in ('HighwayNative','LINK-RECEIPT.json',*(x+'.metallib' for x in link['metalLibrarySHA256'])):
            matches=[p for p in names if p==n or p.endswith('/'+n) and '/product-link/' in '/'+p]
            assert len(matches)==1,(n,matches)
            assert sha(z.read(matches[0]))==sha((apple/n).read_bytes()),n
    # The independent qualification jobs use one exact SDK-built foundation.
    # Require the official raw artifact ZIP for each corresponding proof.
    qarts=official['qualificationArtifacts']
    proof_roles={'city':('city','cityPlan','fauna','sunrise','whale','keep'),'downhill':('downhill','downhillPlan','downhillRun'),'stripe':('stripe',),'uikit':('uikit',)}
    expected_names={'city':'highway-native-original-city-qualification','downhill':'highway-native-original-downhill-qualification','stripe':'highway-native-original-stripe-qualification','uikit':'highway-native-original-uikit-qualification'}
    assert set(qarts)==set(proof_roles)
    for k,roles in proof_roles.items():
        art=qarts[k]
        assert art['workflowRunID']==(ui_run if k=='uikit' else official['workflowRunID']) and art['conclusion']=='success'
        assert type(art['artifactID']) is int and art['artifactID']>0 and art['artifactName']==expected_names[k]
        assert v.leaf(art['file']) and HEX64.fullmatch(art['sha256'])
        zpath=proofdir/art['file'];assert zpath.is_file() and not zpath.is_symlink() and sha(zpath.read_bytes())==art['sha256']
        with zipfile.ZipFile(zpath) as z:
            names=z.namelist();assert len(names)==len(set(names)) and z.testzip() is None
            for role in roles:
                leaf=Path(pins[role]['file']).name
                matches=[n for n in names if Path(n).name==leaf]
                assert len(matches)==1 and sha(z.read(matches[0]))==pins[role]['sha256'],(k,role,matches)
    exe=(apple/'HighwayNative').read_bytes();assert len(exe)==link['executableBytes'] and sha(exe)==link['executableSHA256'];macho(exe)
    libplan=load(here/'METAL-SOURCES.json')
    assert {x['library'] for x in libplan}==set(link['metalLibrarySHA256'])
    libraries={}
    for spec in libplan:
        n=spec['library'];raw=(apple/(n+'.metallib')).read_bytes();assert sha(raw)==link['metalLibrarySHA256'][n]
        metal(raw);libraries[n]=raw
    return graph,link,gate,resource_proof,exe,libraries,libplan
def package(donor,assets,apple,gatefile,proofdir,out,build,version):
    assert not out.exists() and out.suffix=='.ipa'
    assert re.fullmatch('[1-9][0-9]{1,5}',build) and int(build)>61
    assert version==f'0.1.{int(build)-31}'
    graph,link,gate,resource_proof,exe,newlibs,libplan=checked_inputs(donor,assets,apple,gatefile,proofdir)
    with zipfile.ZipFile(donor) as z:
        infos=z.infolist();old={i.filename:z.read(i) for i in infos}
    data=dict(old)
    info=plistlib.loads(old[P+'Info.plist']);manifest=json.loads(old[P+'X44EngineeringBuildManifest.json'])
    rev=link['sourceRevision'];info.update(CFBundleShortVersionString=version,CFBundleVersion=build,HighwayNativeSourceRevision=rev,HighwaySourceRevision=rev)
    fmt=plistlib.FMT_BINARY if old[P+'Info.plist'].startswith(b'bplist') else plistlib.FMT_XML
    data[P+'Info.plist']=plistlib.dumps(info,fmt=fmt,sort_keys=True)
    data[P+'HighwayNative']=exe
    newp=load(here/'RESOURCE-PINS.json')['files']
    for n,pin in newp.items():
        raw=(assets/n).read_bytes();assert P+n not in data and len(raw)==pin['bytes'] and sha(raw)==pin['sha256']
        data[P+n]=raw
    manifest['resources'].update(newp)
    replacements=set()
    for spec in libplan:
        n=spec['library'];path=P+n+'.metallib'
        if path in old:
            assert spec.get('donorReplacement',{}).get('sha256')==sha(old[path])
            replacements.add(path)
        else:assert 'donorReplacement' not in spec
        data[path]=newlibs[n];manifest['libraries'][n]=sha(newlibs[n])
    assert replacements=={P+'Player.metallib'}
    historical={k:manifest.pop(k) for k in ('owner_source','tidal_combined_graph_sha256','tidal_actual_apple_artifact_sha256','source_projection_sha256','metal_source_sha256') if k in manifest}
    whale=load(proofdir/gate['evidenceFiles']['whale']['file'])
    manifest['historical_build60_provenance']=historical
    manifest.update(build=build,version=version,source=rev,source_graph_sha256=graph['productGraph'],executable_sha256=sha(exe),
        donor_ipa_sha256=v.DONOR_SHA,expanded_city_physical_scope=136,resource_inventory_sha256=sha(canon(manifest['resources'])),
        mode='Same-bundle original Native Lab gameplay candidate: three original Downhill and broad 136 City',
        actual_apple_native_qualification=True,runtime_verified=False,physical_device_verified=False,release_qualified=False,
        product_gate_sha256=sha(gatefile.read_bytes()),product_flags=link['flags'],product_metal_sources_sha256=link['metalSourcesSHA256'],
        reviewed_activation_sha256=link['reviewedActivationSHA256'],whale_semantic_scope=whale['sameAppleWhaleContributionScope'],
        whale_full_scene_raw_strict=whale['strictSameAppleFullScene'],whale_original_cross_api_strict=whale['strictOriginalCrossAPI'])
    data[P+'X44EngineeringBuildManifest.json']=canon(manifest)
    changed={n for n in old if data[n]!=old[n]}
    assert changed=={P+'Info.plist',P+'HighwayNative',P+'X44EngineeringBuildManifest.json',P+'Player.metallib'}
    assert info['CFBundleIdentifier']==v.BUNDLE and info['HighwayNativeLogReceiverEnabled'] is True
    assert not any('_CodeSignature' in n or n.endswith('embedded.mobileprovision') for n in data)
    with tempfile.TemporaryDirectory(dir=out.parent,prefix='verified-original-native-') as name:
        work=Path(name)/out.name
        with zipfile.ZipFile(work,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=9,allowZip64=False) as z:
            for i in infos:z.writestr(i,data[i.filename])
            for n in sorted(set(data)-set(old)):
                i=zipfile.ZipInfo(n,(2027,1,1,0,0,0));i.compress_type=zipfile.ZIP_DEFLATED;i.external_attr=0o100644<<16
                z.writestr(i,data[n])
        with zipfile.ZipFile(work) as z:
            assert len(z.infolist())==len(data) and set(z.namelist())==set(data) and z.testzip() is None
            assert all(z.read(n)==raw for n,raw in data.items())
        # Atomic exclusive publication: never overwrite an existing file.
        os.link(work,out)
    print(json.dumps({'ipaSHA256':sha(out.read_bytes()),'bytes':out.stat().st_size,'files':len(data),'sourceGraph':graph['productGraph'],'sourceRevision':rev,'build':build,'version':version,'physicalIPhone':False,'unsigned':True,'sameBundle':True},sort_keys=True))
if __name__=='__main__':
    a=argparse.ArgumentParser()
    for n in ('donor','assets','apple','gate','proof','output'):a.add_argument(n,type=Path)
    a.add_argument('--build',required=True);a.add_argument('--version',required=True)
    q=a.parse_args();package(q.donor,q.assets,q.apple,q.gate,q.proof,q.output,q.build,q.version)
