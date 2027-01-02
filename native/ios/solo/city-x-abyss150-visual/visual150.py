#!/usr/bin/env python3
"""Independent wet150 source/Metal witness. Never select product150."""
from pathlib import Path
import sys,json,shutil,subprocess
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'city-x-glassline149-visual'))
import visual149 as v
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'city-x-abyss150'))
import abyss150 as a
from native149 import ROOT,SOLO,BASE,FLAG,require,pinned,exact,roster,H,C,run
PV=a.FLAG;VIS='HIGHWAY_CITY_X_ABYSS_150_VISUAL_QUALIFICATION'
DRAWS=[0,3855,3856,5457,5462,5463,5464,5466,5467,5490,5491,5691,10544,10545,10684,10934,13323,13324,13325,13413,13414,13415,13911,13912,13913,14071]
TAPE='3a867d1670a5f93b1d7faf0c8990136250b4d7c49405368632ce5a040afce8d7'
def prepare(physical,physical_receipt,out):
    before=roster(physical);rec=json.loads(physical_receipt.read_bytes());require(rec['base']=='2e0bab540d714b46b74a1e98188f285c6b8afda86732c6846c8fb0fa11413679' and rec['candidate']=='2df995810fb6d70d13614f2ea924922c45c42627c0026c9a0cd3ac69a697f73a' and rec['wetOnly43'] and rec['hostOnlyFlag']==PV and rec['productActivation'] is False and rec['count']==451 and H(C(before))==rec['candidate'] and before[v.LEAF]==v.LEAF_PIN,'actual 150 physical receipt and original palette')
    out.mkdir()
    for name in before:shutil.copyfile(physical/name,out/name)
    p=out/v.LEAF;s=p.read_text();s=exact(s,'    private let privateWest147:Bool','    private let privateWest147:Bool\n    private var privateAbyss150:Bool=false')
    s=exact(s,'        if archive.scope == .qualifiedAsterionObservedWestX54 {','''        if archive.scope == .qualifiedAsterionObservedAbyssX {
            #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_STAGE_METAL_TEST && HIGHWAY_CITY_X_ABYSS_150_PHYSICAL_QUALIFICATION && HIGHWAY_CITY_X_GLASSLINE_149_PHYSICAL_QUALIFICATION && HIGHWAY_CITY_X_ABYSS_150_VISUAL_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
            guard archive.scope.extraEnabled,archive.matchedCollisionReceipt != nil,
                  archive.tileIDs==CityExpandedScopeSeal.observedAbyss150.ids,
                  CityExpandedWorldDomain.product == .observedWestOrchid147,
                  CityTileGrid.asterionSceneIDs==CityExpandedScopeSeal.observedWestOrchid147.ids,
                  Set(archive.tileIDs).subtracting(CityTileGrid.asterionSceneIDs)==[43,123,141] else{throw CityAsterionSourcePalette.Failure.scope}
            privateWest147=false;privateAbyss150=true;return
            #else
            throw CityAsterionSourcePalette.Failure.scope
            #endif
        }
        if archive.scope == .qualifiedAsterionObservedWestX54 {''')
    s=exact(s,'CityTileGrid.asterionSceneIDs.contains(id) || (privateWest147 && [110,111,112].contains(id))','CityTileGrid.asterionSceneIDs.contains(id) || (privateWest147 && [110,111,112].contains(id)) || (privateAbyss150 && [43,123,141].contains(id))');p.write_text(s);after=roster(out);require({name for name in before if before[name]!=after[name]}=={v.LEAF} and roster(physical)==before,'strict single source scene leaf');print(json.dumps({'base':rec['candidate'],'candidate':H(C(after)),'count':451,'flags':[FLAG,PV,VIS],'sourceLeaf':v.LEAF,'productActivation':False,'physicalIPhone':False},sort_keys=True),flush=True)

def harnesses(graph,scratch):
    v.harnesses(graph,scratch)
    p=scratch/'AppleWestOffscreen.swift';s=p.read_text();s=exact(s,'name:"glassline-149",hash:"'+v.TAPES['glassline-149']+'",ticks:21233,draws:'+str(v.DRAWS),'name:"abyss43-wet-negative",hash:"'+TAPE+'",ticks:14071,draws:'+str(DRAWS))
    s=s.replace('observedGlassline149','observedAbyss150').replace('qualifyGlassline149Offscreen','qualifyAbyss150Offscreen').replace('observeGlassline149Offscreen','observeAbyss150Offscreen').replace('private Glassline 149','private wet Abyss150').replace('GLASSLINE149_ACTUAL_APPLE_SHARED_SCENE_PASS','ABYSS150_ACTUAL_APPLE_SHARED_SCENE_PASS')
    s=exact(s,'archive.tileIDs.count==149&&archive.staticCount==500&&archive.streetCount==4838','archive.tileIDs.count==150&&archive.staticCount==500&&archive.streetCount==4862')
    s=exact(s,v.ARCHIVES[149][1],a.e.PIN150)
    s=exact(s,'scope.contains(123)&&scope.contains(141)&&scope.contains(111) && !scope.contains(43)','scope.contains(123)&&scope.contains(141)&&scope.contains(111) && scope.contains(43) && !CityAsterionSceneScope.product.contains(43)')
    s=exact(s,'[123,141].contains(f.palette.owner)','f.palette.owner==43');s=exact(s,f'union==[123,141]&&stale==1&&negative==0&&successfulRecover==[141]&&commands=={len(v.DRAWS)+1}',f'union==[43]&&stale==1&&negative==0&&successfulRecover==[43]&&commands=={len(DRAWS)+1}')
    s=exact(s,'let x,z,y,a,mx,mz,yaw,s:Double,owner,hits:Int','let x,z,y,a,mx,mz,yaw,s:Double,owner,hits,trafficDestroyed,streetTotal,closePasses,gear:Int;let streetActive:[Int];let ground:String;let airborne,reverse:Bool')
    s=exact(s,'step.readout.snapshot.wallHistory.gameHits==w.hits','step.readout.snapshot.wallHistory.gameHits==w.hits&&step.readout.snapshot.trafficHistory?.destroyed==w.trafficDestroyed&&step.readout.snapshot.streetHistory.total==w.streetTotal&&step.readout.snapshot.streetHistory.active.map{$0.id}==w.streetActive&&step.readout.snapshot.closePasses==w.closePasses&&step.readout.snapshot.pose.reverse==w.reverse&&step.readout.snapshot.pose.gear==w.gear&&b.airborne==w.airborne&&step.readout.snapshot.ground.kind == .terrain&&w.ground=="terrain"')
    s=exact(s,'if route.draws.contains(tick){','for (a,q) in zip([b.x,b.z,b.altitude,b.azimuth,b.mx,b.mz,step.readout.snapshot.pose.yawRate,step.readout.snapshot.pose.s],[w.x,w.z,w.y,w.a,w.mx,w.mz,w.yaw,w.s]){try require(abs(a-q)<=max(1e-5,abs(q)*2e-13),"full actual original tick numeric")}\n                if route.draws.contains(tick){')
    s=exact(s,'recovered.snapshot.ticks==before.ticks&&abs(b.x','recovered.phase == .paused(.recovered)&&recovered.snapshot.ticks==before.ticks&&recovered.snapshot.pose.time==before.pose.time&&recovered.snapshot.pose.s==before.pose.s&&recovered.snapshot.recoveryWarp==before.recoveryWarp.map{$0+1}&&session.activeRun==nil&&handlers.currentLease()==nil&&b.v==0&&abs(b.azimuth-t.recovery.azimuth)<1e-5&&abs(b.x')
    s=exact(s,'                    let n=try gpu.encode(p,','                    let env=try CityOriginalReefEnvironment.prepare(p.source)\n                    let motion=try need(p.source.reefFauna,"contiguous original wet fauna source")\n                    try require(motion.matches(p.source)&&motion.input.airY==max(0,p.source.sourceReadout.snapshot.pose.body.altitude-p.source.sourceReadout.snapshot.pose.body.kerbLift-p.source.sourceReadout.snapshot.ground.y),"same actual wet source history")\n                    let n=try gpu.encode(p,')
    s=exact(s,'n.player>=5&&current(),"real shared actual source layers"','n.player>=5&&n.reefBoundary==(env.pressureWall ? 1:0)&&n.reefDust==(env.shoalOuter ? 1:0)&&n.reefPlankton==(env.reef ? 1:0)&&current(),"real shared original reef draw gates"')
    s=exact(s,'"physicalDisplay":false,"counts":','"physicalDisplay":false,"reefDraws":[n.reefBoundary,n.reefDust,n.reefPlankton,n.reefGarden,n.reefGliders,n.reefWhale,n.reefShoal,n.reefWraithFar,n.reefWraithNear],"reefGates":[env.pressureWall,env.shoalOuter,env.reef],"counts":');p.write_text(s)
    p=scratch/'AppleStageExtension.swift.txt';s=p.read_text().replace('observedGlassline149','observedAbyss150').replace('qualifyGlassline149Offscreen','qualifyAbyss150Offscreen').replace('observeGlassline149Offscreen','observeAbyss150Offscreen').replace(v.VIS,VIS+' && '+PV);p.write_text(s)
    p=scratch/'run-apple.py';s=p.read_text();s=exact(s,"'"+v.VIS+"']","'"+PV+"','"+VIS+"']");s=exact(s,"==61 and '"+v.VIS+"' in flags","==62 and '"+VIS+"' in flags");s=exact(s,"assert set(actual)==set(res['files'])|{west,glass}","abyss='CityHeliosPhysicalAssetsX44/"+a.WET+"';assert actual[abyss].stat().st_size==2775404 and sha(actual[abyss])=='"+a.e.PIN150+"';assert set(actual)==set(res['files'])|{west,glass,abyss}");s=exact(s,"assert sha(tapes/'glassline-149.json')=='"+v.TAPES['glassline-149']+"'","assert sha(tapes/'abyss43-wet-negative.json')=='"+TAPE+"'");s=exact(s,f"r['completedGPUCommands']=={len(v.DRAWS)+1}",f"r['completedGPUCommands']=={len(DRAWS)+1}");s=exact(s,"'privateVisual149':True","'privateVisual150':True");s=s.replace('WEST147_APPLE_PLAN','ABYSS150_APPLE_PLAN');p.write_text(s)
    p=scratch/'verify-apple.py';s=p.read_text();s=exact(s,"r['newOwners']==[123,141]","r['newOwners']==[43]");s=exact(s,"r['recoverOwners']==[141]","r['recoverOwners']==[43]");s=s.replace(f'=={len(v.DRAWS)+1}',f'=={len(DRAWS)+1}');s=exact(s,"'glassline-149'","'abyss43-wet-negative'",2);s=exact(s,"tapes/'glassline-149.json'","tapes/'abyss43-wet-negative.json'");s=exact(s," and f['tick']>0","");s=exact(s,str(v.DRAWS),str(DRAWS));s=exact(s,' rows.append({',' assert len(f[\'reefDraws\'])==9 and len(f[\'reefGates\'])==3 and f[\'reefDraws\'][:3]==[int(x) for x in f[\'reefGates\']]\n rows.append({');s=exact(s,"'nonblack':nonblack}","'nonblack':nonblack,'reefDraws':f['reefDraws'],'reefGates':f['reefGates']}");s=s.replace("WEST147_APPLE_RAW_AND_ORIGINAL_WINDOWS_PASS","ABYSS150_APPLE_RAW_AND_ORIGINAL_WINDOWS_PASS");p.write_text(s)
    p=scratch/'verify-original-frames.mjs';s=p.read_text();s=exact(s,v.TAPES['glassline-149'],TAPE);s=exact(s,'f.index===21234','f.index===14072',2);s=exact(s,'tape.rows[f.tick-1].state','f.tick===0?{x:0,z:127,owner:189}:tape.rows[f.tick-1].state')
    s=exact(s,"const stemCounts=[123,141].map(i=>meshes.get(i).indices);assert.deepEqual(stemCounts,[9384,8214]);","const stemCounts=[43].map(i=>meshes.get(i).indices);assert.deepEqual(stemCounts,[2316]);")
    s=exact(s,"selected=new Map([[123,new Set()],[141,new Set()]])","selected=new Map([[43,new Set()]])")
    s=exact(s,'if([123,141].includes(f.owner))assert.equal(atlas.oceanDepth(x,z),0);','const depth=atlas.oceanDepth(x,z),boundary=atlas.reefBoundary(x,z),expectedGates=[Math.abs(boundary)<182,depth>.002,depth>.003];assert.deepEqual(f.reefGates,expectedGates);assert.deepEqual(f.reefDraws.slice(0,3),expectedGates.map(Number));if(!(depth>.003))assert(f.reefDraws.slice(3,5).every(n=>n===0));if(!(depth>.002))assert(f.reefDraws.slice(7,9).every(n=>n===0));if(!(depth*.88>.05))assert(f.reefDraws.slice(5,7).every(n=>n===0));if(f.owner===43)assert.equal(depth,1);if(f.index===3855||f.index===10545||f.index===13911)assert.equal(expectedGates[0],false);if(f.index===3856||f.index===10544)assert.equal(expectedGates[0],true);if(f.index===5463)assert.deepEqual(expectedGates.slice(1),[true,false]);if(f.index===5464)assert.deepEqual(expectedGates.slice(1),[true,true]);if(f.index===13912||f.index===14072)assert.equal(expectedGates[0],true);')
    s=exact(s,'assert(centers.has(123)&&centers.has(141));assert([...selected.values()].every(s=>s.size>0));','assert(centers.has(43));assert(selected.get(43).size>0);')
    s=s.replace('petalSourceIndices','selected43SourceIndices').replace('selectedPetalTriangles','selected43Triangles');s=s.replace('WEST147_ORIGINAL_DRAW_WINDOW_PASS','ABYSS150_ORIGINAL_DRAW_WINDOW_PASS');p.write_text(s)

def gpu(graph,owner,resources,qualification,tapes,original,out):
    out.mkdir();scratch=out/'harness';harnesses(graph,scratch)
    run(sys.executable,Path(__file__).parent/'visual-assets150.py',resources,out/'ASSET-JOIN.json')
    run(sys.executable,scratch/'run-apple.py',ROOT,owner,graph,resources,qualification,tapes,original,out/'metal')
    run(sys.executable,scratch/'verify-apple.py',original,resources,tapes,out/'metal/actual',out/'verified')
    p=json.loads((out/'verified/VERIFIED-APPLE.json').read_bytes());require(p['sourceGraph']==H(C(roster(graph))) and p['nativeSharedColorDepthFrames']==len(DRAWS)+1 and p['actualGPU'] and not p['physicalIPhone'] and not p['drawablePresented'] and not p['productActivation'],'exact Metal proof')
    print('ABYSS150_VERIFIED_APPLE',H((out/'verified/VERIFIED-APPLE.json').read_bytes()),json.dumps({k:p[k] for k in ('sourceGraph','nativeSharedColorDepthFrames','originalSourceIndependentWindowReceiptSHA256','actualSourceReceiptSHA256','actualGPU','physicalIPhone','productActivation')},sort_keys=True),flush=True)

def sdk(graph,out):
    require(sys.platform=='darwin' and len(roster(graph))==451,'Apple SDK is required')
    flags=json.loads((SOLO/'downhill-violet-product/PRODUCT-FLAGS.json').read_bytes());require(len(flags)==len(set(flags))==74 and not set([FLAG,PV,VIS]).intersection(flags),'untouched product flags')
    out.mkdir();sdk_path=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
    run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk_path,'-module-name','Abyss150Candidate','-swift-version','5','-parse-as-library','-module-cache-path',out/'cache',*[a for f in flags+[FLAG,PV,VIS] for a in ('-D',f)],*sorted(graph.glob('*.swift')),'-typecheck')
    (out/'SDK.json').write_bytes(C({'graph':H(C(roster(graph))),'sourceCount':451,'actualIPhoneOSSDKTypecheck':True,'newScopeHostOnly':True,'actualLink':False,'physicalIPhone':False,'productActivation':False}))

if __name__=='__main__':
    cmd=sys.argv[1]
    if cmd=='self-test':
        import tempfile
        with tempfile.TemporaryDirectory() as td:harnesses(Path(td),Path(td)/'harness')
        print('ABYSS150_VISUAL_TRANSFORMS_PASS')
    elif cmd=='prepare':prepare(*map(Path,sys.argv[2:]))
    elif cmd=='gpu':gpu(*map(Path,sys.argv[2:]))
    elif cmd=='sdk':sdk(*map(Path,sys.argv[2:]))
    else:raise ValueError(cmd)
