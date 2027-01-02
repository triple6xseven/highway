#!/usr/bin/env python3
"""Private Glassline149 source palette + authentic Apple shared renderer witness."""
from pathlib import Path
import hashlib,json,shutil,subprocess,sys
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/"city-x-glassline149"))
from native149 import ROOT,SOLO,BASE,FLAG,ARCHIVES,TAPES,require,pinned,exact,roster,H,C,run
VIS='HIGHWAY_CITY_X_GLASSLINE_149_VISUAL_QUALIFICATION'
LEAF='CityAsterionSourcePalette.swift';LEAF_PIN='67cdbf4de150dacf67f56a390e61fd7bef935662018327f727e838c3b2855d0b'
DRAWS=[0,5457,5691,10684,10934,19347,19348,19437,19438,19527,19528,20544,20545,20634,20635,20723,20724,21233]

def prepare(physical,physical_receipt,out):
    before=roster(physical);rec=json.loads(physical_receipt.read_bytes());require(rec['base']==BASE and rec['count']==451 and H(C(before))==rec['candidate'] and before[LEAF]==LEAF_PIN,'actual physical graph receipt')
    out.mkdir()
    for n in before:shutil.copyfile(physical/n,out/n)
    p=out/LEAF;s=p.read_text()
    s=exact(s,'    private let privateWest147:Bool','    private let privateWest147:Bool\n    private var privateGlassline149:Bool=false')
    s=exact(s,'        if archive.scope == .qualifiedAsterionObservedWestX54 {','''        if archive.scope == .qualifiedAsterionObservedGlasslineX {
            #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_STAGE_METAL_TEST && HIGHWAY_CITY_X_GLASSLINE_149_PHYSICAL_QUALIFICATION && HIGHWAY_CITY_X_GLASSLINE_149_VISUAL_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
            guard archive.scope.extraEnabled,archive.matchedCollisionReceipt != nil,
                  archive.tileIDs==CityExpandedScopeSeal.observedGlassline149.ids,
                  CityExpandedWorldDomain.product == .observedWestOrchid147,
                  CityTileGrid.asterionSceneIDs==CityExpandedScopeSeal.observedWestOrchid147.ids,
                  Set(archive.tileIDs).subtracting(CityTileGrid.asterionSceneIDs)==[123,141] else{throw CityAsterionSourcePalette.Failure.scope}
            privateWest147=false;privateGlassline149=true;return
            #else
            throw CityAsterionSourcePalette.Failure.scope
            #endif
        }
        if archive.scope == .qualifiedAsterionObservedWestX54 {''')
    s=exact(s,'CityTileGrid.asterionSceneIDs.contains(id) || (privateWest147 && [110,111,112].contains(id))','CityTileGrid.asterionSceneIDs.contains(id) || (privateWest147 && [110,111,112].contains(id)) || (privateGlassline149 && [123,141].contains(id))')
    p.write_text(s);after=roster(out);require({n for n in before if before[n]!=after[n]}=={LEAF} and roster(physical)==before,'exact single source scene leaf only')
    result={'base':rec['candidate'],'candidate':H(C(after)),'count':451,'changedLeaf':LEAF,'before':before[LEAF],'after':after[LEAF],'flags':[FLAG,VIS],'productActivation':False,'physicalIPhone':False};print(json.dumps(result,sort_keys=True),flush=True);return result

def harnesses(graph,scratch):
    scratch.mkdir();prior=SOLO/'city-west-orchid147-visual';g=H(C(roster(graph)));(scratch/'SOURCE-GRAPH.json').write_bytes(C({'candidate':g,'productActivation':False}))
    s=pinned(prior/'AppleWestOffscreen.swift','c91cb42c15200c528684a163f4edca7de7c30d7bc1fdf426b4bef2096f39b442').decode()
    a=s.index('    static let routes:[Route]=[');b=s.index('    static func main()',a)
    s=s[:a]+f'''    static let routes:[Route]=[.init(name:"glassline-149",hash:"{TAPES['glassline-149']}",ticks:21233,draws:{str(DRAWS)},refusal:false)]
'''+s[b:]
    s=exact(s,'let domain=CityExpandedWorldDomain.observedWestOrchid147','let domain=CityExpandedWorldDomain.observedGlassline149')
    s=exact(s,'CityExpandedWorldDomain.product == .observedNorthCorridor144&&CityTileGrid.asterionSceneIDs==CityExpandedScopeSeal.observedNorthCorridor144.ids,"private West147 physical+source, product144"','CityExpandedWorldDomain.product == .observedWestOrchid147&&CityTileGrid.asterionSceneIDs==CityExpandedScopeSeal.observedWestOrchid147.ids,"private Glassline 149, unchanged product147"')
    s=exact(s,'archive.tileIDs.count==147&&archive.staticCount==492&&archive.streetCount==4758','archive.tileIDs.count==149&&archive.staticCount==500&&archive.streetCount==4838')
    s=exact(s,ARCHIVES[147][1],ARCHIVES[149][1])
    s=exact(s,'scope.contains(110)&&scope.contains(111)&&scope.contains(112) && !scope.contains(109) && !scope.contains(166)','scope.contains(123)&&scope.contains(141)&&scope.contains(111) && !scope.contains(43) && !scope.contains(122) && !scope.contains(140) && !CityAsterionSceneScope.product.contains(123) && !CityAsterionSceneScope.product.contains(141)')
    s=exact(s,'qualifyWest147Offscreen','qualifyGlassline149Offscreen')
    s=exact(s,'observeWest147Offscreen','observeGlassline149Offscreen')
    s=exact(s,'[110,111,112].contains(f.palette.owner)','[123,141].contains(f.palette.owner)')
    s=exact(s,'union==[110,111,112]&&stale==3&&negative==1&&successfulRecover==[111,112]&&commands==26',f'union==[123,141]&&stale==1&&negative==0&&successfulRecover==[141]&&commands=={len(DRAWS)+1}')
    s=exact(s,'"productSelection":144','"productSelection":147')
    s=exact(s,'WEST147_ACTUAL_APPLE_SHARED_SCENE_PASS','GLASSLINE149_ACTUAL_APPLE_SHARED_SCENE_PASS')
    s=exact(s,'product144=true','product147=true')
    (scratch/'AppleWestOffscreen.swift').write_text(s)
    ex=pinned(prior/'AppleStageExtension.swift.txt','6765398701e1f877222990d85ce4983404a4d3ef94610990d155a44a539ca015').decode()
    ex=exact(ex,'HIGHWAY_CITY_WEST_ORCHID_147_VISUAL_SOURCE_QUALIFICATION','HIGHWAY_CITY_X_GLASSLINE_149_VISUAL_QUALIFICATION && HIGHWAY_CITY_X_GLASSLINE_149_PHYSICAL_QUALIFICATION')
    ex=exact(ex,'qualifyWest147Offscreen','qualifyGlassline149Offscreen');ex=exact(ex,'observeWest147Offscreen','observeGlassline149Offscreen')
    ex=exact(ex,'let domain=CityExpandedWorldDomain.observedWestOrchid147','let domain=CityExpandedWorldDomain.observedGlassline149');ex=exact(ex,'.observedNorthCorridor144','.observedWestOrchid147',2)
    (scratch/'AppleStageExtension.swift.txt').write_text(ex)
    py=pinned(prior/'run-apple.py','756e69b7523cbdf4e39ed9312ef6a544fc8c742dbc16c3b0adfcd4d83c5b4efc').decode()
    py=exact(py,'len(roster)==442','len(roster)==451')
    py=exact(py,"'HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE']","'HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED','"+FLAG+"','"+VIS+"']")
    py=exact(py,"len(flags)==len(set(flags))==57 and not any('WEST_ORCHID_147_PRODUCT' in f for f in flags)","len(flags)==len(set(flags))==61 and '"+VIS+"' in flags")
    py=exact(py,"assert set(actual)==set(res['files'])|{west}","glass='CityHeliosPhysicalAssetsX44/"+ARCHIVES[149][0]+"';assert set(actual)==set(res['files'])|{west,glass};assert actual[glass].stat().st_size==2759339 and sha(actual[glass])=='"+ARCHIVES[149][1]+"'")
    a=py.index('for name,h in [(');b=py.index('out.mkdir();extension=',a);py=py[:a]+f"assert sha(tapes/'glassline-149.json')=='{TAPES['glassline-149']}'\n"+py[b:]
    py=exact(py,"'physicalProductSelection':144","'physicalProductSelection':147");py=exact(py,"'privateVisual147':True","'privateVisual149':True")
    py=exact(py,"r['productSelection']==144 and r['completedGPUCommands']==26",f"r['productSelection']==147 and r['completedGPUCommands']=={len(DRAWS)+1}")
    (scratch/'run-apple.py').write_text(py)
    verify=pinned(prior/'verify-apple.py','5b29dd864df6340ce99c0b4a190803fd3c090d0ed45c0c76d344ad29395be903').decode()
    verify=exact(verify,"r['productSelection']==144 and r['newOwners']==[110,111,112] and r['completedGPUCommands']==26 and r['negative1166']==1 and r['staleRefusals']==3 and r['recoverOwners']==[111,112]",f"r['productSelection']==147 and r['newOwners']==[123,141] and r['completedGPUCommands']=={len(DRAWS)+1} and r['negative1166']==0 and r['staleRefusals']==1 and r['recoverOwners']==[141]")
    verify=exact(verify,"len(fs)==26 and len({(f['route'],f['label'])for f in fs})==26 and len({f['actualSource'] for f in fs})==26 and len({f['actualCamera'] for f in fs})==26",f"len(fs)=={len(DRAWS)+1} and len({{(f['route'],f['label'])for f in fs}})=={len(DRAWS)+1} and len({{f['actualSource'] for f in fs}})=={len(DRAWS)+1} and len({{f['actualCamera'] for f in fs}})=={len(DRAWS)+1}")
    a=verify.index('expected={');b=verify.index('for route,labels',a);verify=verify[:a]+f"expected={{'glassline-149':set(map(str,{DRAWS}))|{{'recover'}}}}\n"+verify[b:]
    verify=exact(verify,"clean=[f for f in fs if f['route']=='west-three-orchid-final'and f['owner']in(110,111,112)]","clean=[f for f in fs if f['route']=='glassline-149' and f['tick']>0]")
    verify=exact(verify,"tapes/'west-three-orchid-final.json'","tapes/'glassline-149.json'")
    (scratch/'verify-apple.py').write_text(verify)
    js=(prior/'verify-original-frames.mjs').read_text();js=exact(js,'a999382640f0c2c6d02eeb1f7dcbb12e718698364f256c3da21fff401cc4d7ca',TAPES['glassline-149'])
    js=exact(js,"const stemCounts=[110,111,112].map(i=>meshes.get(i).kinds['10']);assert.deepEqual(stemCounts,[840,840,1260]);","const stemCounts=[123,141].map(i=>meshes.get(i).indices);assert.deepEqual(stemCounts,[9384,8214]);")
    js=exact(js,"selected=new Map([[110,new Set()],[111,new Set()],[112,new Set()]])","selected=new Map([[123,new Set()],[141,new Set()]])")
    js=exact(js,'f.index===11923','f.index===21234',2)
    js=exact(js,'assert([110,111,112].includes(f.owner)&&f.physical.includes(f.owner)&&f.physical.length<=4);','assert(f.physical.includes(f.owner)&&f.physical.length<=4);')
    js=exact(js,'assert.equal(atlas.oceanDepth(x,z),0);','assert.equal(u.abyss.value,atlas.oceanDepth(x,z));if([123,141].includes(f.owner))assert.equal(atlas.oceanDepth(x,z),0);')
    js=exact(js,'if(m.kind[i/3]===10){petals++;selected.get(id)?.add(i);}','if(selected.has(id)){petals++;selected.get(id)?.add(i);}')
    js=exact(js,'assert.deepEqual([...centers].sort(),[110,111,112]);','assert(centers.has(123)&&centers.has(141));assert([...selected.values()].every(s=>s.size>0));')
    (scratch/'verify-original-frames.mjs').write_text(js)

def gpu(graph,owner,resources,qualification,tapes,original,out):
    out.mkdir();scratch=out/'harness';harnesses(graph,scratch)
    run(sys.executable,Path(__file__).parent/'visual-assets149.py',resources,out/'ASSET-JOIN.json')
    run(sys.executable,scratch/'run-apple.py',ROOT,owner,graph,resources,qualification,tapes,original,out/'metal')
    run(sys.executable,scratch/'verify-apple.py',original,resources,tapes,out/'metal/actual',out/'verified')
    p=json.loads((out/'verified/VERIFIED-APPLE.json').read_bytes());require(p['sourceGraph']==H(C(roster(graph))) and p['nativeSharedColorDepthFrames']==len(DRAWS)+1 and p['actualGPU'] and not p['physicalIPhone'] and not p['drawablePresented'] and not p['productActivation'],'exact Metal proof')

def sdk(graph,out):
    require(sys.platform=='darwin' and len(roster(graph))==451,'Apple SDK is required')
    flags=json.loads((SOLO/'downhill-violet-product/PRODUCT-FLAGS.json').read_bytes());require(len(flags)==len(set(flags))==74 and FLAG not in flags and VIS not in flags,'untouched product flags')
    out.mkdir();sdk_path=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
    run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk_path,'-module-name','Glassline149Candidate','-swift-version','5','-parse-as-library','-module-cache-path',out/'cache',*[a for f in flags+[FLAG,VIS] for a in ('-D',f)],*sorted(graph.glob('*.swift')),'-typecheck')
    (out/'SDK.json').write_bytes(C({'graph':H(C(roster(graph))),'sourceCount':451,'actualIPhoneOSSDKTypecheck':True,'newScopeHostOnly':True,'actualLink':False,'physicalIPhone':False,'productActivation':False}))

if __name__=='__main__':
    action=sys.argv[1];paths=list(map(Path,sys.argv[2:]))
    if action=='prepare':prepare(*paths)
    elif action=='gpu':gpu(*paths)
    elif action=='sdk':sdk(*paths)
    elif action=='self-test':
        import tempfile
        with tempfile.TemporaryDirectory() as td:harnesses(Path(td),Path(td)/'harness')
        print('VISUAL_HARNESS_TRANSFORMS_PASS')
    else: raise ValueError(action)
