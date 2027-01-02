#!/usr/bin/env python3
import pathlib,hashlib,json,sys,shutil,re
base,physics,sources,out=map(pathlib.Path,sys.argv[1:]);here=pathlib.Path(__file__).parent;H=lambda b:hashlib.sha256(b).hexdigest();C=lambda m:(json.dumps(m,sort_keys=True,separators=(',',':'))+'\n').encode();scan=lambda p:{f.name:H(f.read_bytes()) for f in p.glob('*.swift')};a,b=scan(base),scan(physics);assert len(a)==478 and H(C(a))=='7069256a40d5e62d3e766484488c34d18ed01b269aeffa8b117ab7b8d67254b3';assert len(b)==476 and H(C(b))=='f05bbf93b788123b02c7e9c2750026c5b69adb187805bdc8e941101c4f02122d';out.mkdir()
for f in base.glob('*.swift'):shutil.copyfile(f,out/f.name)
for name in ['KestrelRouteData.generated.swift','VesperRouteData.generated.swift']:shutil.copyfile(physics/name,out/name)
def edit(name,fn):
 p=out/name;old=p.read_text();new=fn(old);assert new!=old,name;p.write_text(new)
def rep(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
def ins(s,a,v):return rep(s,a,a+v)
def append_clone(s,marker,needle,transform):
 lines=s.splitlines(keepends=True);starts=[]
 for i,l in enumerate(lines):
  if re.match(r'^\s*#if '+re.escape(marker)+r'\s*$',l):
   depth=1;j=i+1
   while j<len(lines) and depth:
    if lines[j].lstrip().startswith('#if '):depth+=1
    elif lines[j].lstrip().startswith('#endif'):depth-=1
    j+=1
   block=''.join(lines[i:j]);
   if needle in block:starts.append((j,block))
 assert len(starts)==1,(marker,needle,len(starts));j,block=starts[0];lines.insert(j,transform(block));return ''.join(lines)
scopes=[('Kestrel',9,'Kestrel Shelf'),('Vesper',10,'Vesper Relay')]
def translate(v,name,index,title):
 return v.replace('Saltglass Causeway',title).replace('SALTGLASS',name.upper()).replace('Saltglass',name).replace('saltglass',name.lower()).replace('ridge8',f'ridge{index}').replace('index==8',f'index=={index}').replace('index:8,layout:2',f'index:{index},layout:2')
def clone(s,needle,suffix=''):
 for args in scopes:s=append_clone(s,'HIGHWAY_NATIVE_SALTGLASS_ROUTE'+suffix,needle,lambda v:translate(v,*args))
 return s
def launch(s):
 for needle in ['case restrictedSaltglassPractice','case .restrictedSaltglassPractice:return','guard case let .downhill(p)=choice,p.index==8']:s=clone(s,needle)
 for needle in ['if index==8{return true}','if p.index==8{return p.layout==2}']:s=clone(s,needle,' && HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION')
 return s
edit('NativeSoloLaunchGate.swift',launch)
def publication(s):
 s=ins(s,'    private let saltglassResourcesReady:Bool\n','    private let kestrelResourcesReady:Bool\n    private let vesperResourcesReady:Bool\n');s=rep(s,'saltglassResourcesReady:Bool=false){','saltglassResourcesReady:Bool=false,kestrelResourcesReady:Bool=false,vesperResourcesReady:Bool=false){');s=rep(s,'self.saltglassResourcesReady=saltglassResourcesReady}','self.saltglassResourcesReady=saltglassResourcesReady;self.kestrelResourcesReady=kestrelResourcesReady;self.vesperResourcesReady=vesperResourcesReady}')
 return clone(clone(s,'if saltglassResourcesReady {offers['),'case let (.downhill(p),.restrictedSaltglassPractice)')
edit('NativeSoloEditionMenuPublication.swift',publication)
for p,needle in [('OriginalNativeMenuModel.swift','case let (.downhill(p),.restrictedSaltglassPractice)'),('NativeDownhillPreparation.swift','case .saltglass:guard request.qualification'),('NativeOriginalDrivingCamera.swift','case .saltglass:return .chase'),('CanyonModeStageController.swift','if practiceRoute == .saltglass && generation.mode')]:edit(p,lambda s:clone(s,needle))
def app(s):
 lines=s.splitlines(keepends=True);idx=next(i for i,l in enumerate(lines) if l.strip().startswith('#if HIGHWAY_NATIVE_SALTGLASS_ROUTE && HIGHWAY_NATIVE_EMBER_ROUTE'));header,line=lines[idx:idx+2];assert 'saltglassResourcesReady:' in line;lines[idx]=header.replace('#if ','#elseif ',1)
 # Both new routes get independent preflight; compiling either does not hide the other.
 for cond,extra in reversed([('HIGHWAY_NATIVE_KESTREL_ROUTE && HIGHWAY_NATIVE_VESPER_ROUTE','kestrelResourcesReady:KestrelRuntimeSceneRenderer.packageResourcesReady(),vesperResourcesReady:VesperRuntimeSceneRenderer.packageResourcesReady()'),('HIGHWAY_NATIVE_KESTREL_ROUTE','kestrelResourcesReady:KestrelRuntimeSceneRenderer.packageResourcesReady()'),('HIGHWAY_NATIVE_VESPER_ROUTE','vesperResourcesReady:VesperRuntimeSceneRenderer.packageResourcesReady()')]):
  first='#if' if ' && HIGHWAY_NATIVE_VESPER_ROUTE' in cond else '#elseif';lines[idx:idx]=[header.replace('#if ',first+' '+cond+' && ',1),line.rstrip('\n')[:-1]+','+extra+')\n']
 return ''.join(lines)
edit('UnifiedNativeModeApplication.swift',app)
def projection(s):
 for needle in ['case saltglass(SaltglassRuntimePacket','case saltglass(SaltglassRuntimeSceneRenderer','case .saltglass:return .saltglass','init(binding:ZxcSportTouchBinding,saltglass:','case .saltglass(let asset):','func drawSaltglass(','if route == .saltglass{return SaltglassRouteData.halfWidth}']:s=clone(s,needle)
 s=clone(s,'if case .saltglass(let asset)=environmentOwner',' && HIGHWAY_NATIVE_SALTGLASS_PERIODIC_RENDER') if False else s
 for args in scopes:s=append_clone(s,'HIGHWAY_NATIVE_SALTGLASS_ROUTE && HIGHWAY_NATIVE_SALTGLASS_PERIODIC_RENDER','if case .saltglass(let asset)=environmentOwner',lambda v:translate(v,*args))
 return clone(s,'func drawSaltglassWitness(',' && HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION')
edit('GroundedFullSceneProjection.swift',projection)
def renderer(s):
 for needle in ['case .saltglass:\n                let full=try','sourceHeading=Float(try SaltglassPassRoute','if frame.practiceRoute == .saltglass {']:s=clone(s,needle)
 return s
edit('NativeRenderer.swift',renderer)
def packets(s):
 s=rep(s,'static var farMist:[Float]{get};static var farVertices:Int{get};static var farIndices:Int{get};static var haloCount:Int{get}','static var farMist:[Float]{get};static var farVertices:Int{get};static var farIndices:Int{get};static var haloCount:Int{get}\n    static var fogNear:Float{get};static var fogFar:Float{get};static var emptyHaloSections:Int{get};static var farAnchorCount:Int{get};static var periodicWitness:Bool{get}')
 s=rep(s,'static let farVertices=261,farIndices=1161,haloCount=3','static let farVertices=261,farIndices=1161,haloCount=3\n    static let fogNear:Float=23,fogFar:Float=281.4,emptyHaloSections=19,farAnchorCount=9\n    #if HIGHWAY_NATIVE_SALTGLASS_PERIODIC_RENDER\n    static let periodicWitness=true\n    #else\n    static let periodicWitness=false\n    #endif')
 pos=s.index('extension NativeLayout2RenderSpec {');extensions=''
 for name,index,title in scopes:
  d=sources/(name.lower()+'-scene');src=lambda suffix:d/(name+suffix);m=json.loads(src('FullScenery.json').read_text());a=json.loads(src('SourceAppearance.json').read_text());r=json.loads(src('RibbonPlan.json').read_text());magic=m['binary']['magic'];empty=sum(x['halos']['points']['count']==0 for x in m['sections']);halos=sum(x['halos']['points']['count']for x in m['sections']);
  assert (m['route']['index'],m['route']['layout'],m['route']['halfWidth'],a['road']['passPaint'],a['far']['allVerticesDry'],a['far']['sourceAnchorCount'])==(index,2,6.4,0,True,9)
  assert a['rough']['sourceRGBA8SHA']=='23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3';assert a['sky']['sourcePCCloudRan'] is False
  A=lambda x:json.dumps(x,separators=(',',':'))
  extensions+=f'''#if HIGHWAY_NATIVE_{name.upper()}_ROUTE
extension {name}RouteData:NativeLayout2RenderSpec {{
    static let sceneStem="{name}",sceneMagic="{magic}",sceneSchema={m['schemaVersion']},sceneBytes={m['binary']['byteLength']}
    static let manifestPin="{H(src('FullScenery.json').read_bytes())}"
    static let binaryPin="{H(src('FullScenery.bin').read_bytes())}"
    static let appearancePin="{H(src('SourceAppearance.json').read_bytes())}"
    static let ribbonPlanPin="{H(src('RibbonPlan.json').read_bytes())}"
    static let ribbonRowsPin="{H(src('RibbonRows.bin').read_bytes())}"
    static let crossSection:[Float]={A(r['sourceCrossSectionUV'])}
    static let skyFragment="{name.lower()}SkyFragment",ridgeVertex="layout2ScaledRidgeVertex"
    static let fog:[Float]={A(a['fog']['linear'])}
    static let horizon:[Float]={A(a['fog']['horizonSRGB'])}
    static let skyLow:[Float]={A(a['sky']['skyLow'])}
    static let skyHigh:[Float]={A(a['sky']['skyHigh'])}
    static let ridgeTints:[[Float]]={A(a['sky']['ridgeTints'])}
    static let ridgeScale:[Float]={A(a['sky']['ridgeScaleY'])},ridgeRotation:Float={a['sky']['routeRotationOffset']}
    static let farMist:[Float]={A(a['far']['mistLinear'])}
    static let farVertices={m['far']['vertices']['count']},farIndices={m['far']['indices']['count']},haloCount={halos}
    static let fogNear:Float={a['fog']['near']},fogFar:Float={a['fog']['far']},emptyHaloSections={empty},farAnchorCount={a['far']['sourceAnchorCount']}
    #if HIGHWAY_NATIVE_{name.upper()}_PERIODIC_RENDER
    static let periodicWitness=true
    #else
    static let periodicWitness=false
    #endif
}}
typealias {name}RuntimePacket=Layout2RuntimePacket<{name}RouteData>
typealias {name}RenderDomain=Layout2RenderDomain<{name}RouteData>
typealias {name}RollingRoad=Layout2RollingRoad<{name}RouteData>
#endif
'''
 s=s[:pos]+extensions+s[pos:]
 old='''        ObjectIdentifier(Self.self)==ObjectIdentifier(SaltglassRouteData.self) && isPinnedCorridor && index==8 && layout==2 && id=="ridge8" && version==4 && halfWidth==6.4 && sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && ruleset==GroundedPassConfiguration.ruleset'''
 new='''        guard isPinnedCorridor && layout==2 && version==4 && halfWidth==6.4 && sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && ruleset==GroundedPassConfiguration.ruleset else{return false}
        if ObjectIdentifier(Self.self)==ObjectIdentifier(SaltglassRouteData.self) {return index==8 && id=="ridge8"}
        #if HIGHWAY_NATIVE_KESTREL_ROUTE
        if ObjectIdentifier(Self.self)==ObjectIdentifier(KestrelRouteData.self) {return index==9 && id=="ridge9"}
        #endif
        #if HIGHWAY_NATIVE_VESPER_ROUTE
        if ObjectIdentifier(Self.self)==ObjectIdentifier(VesperRouteData.self) {return index==10 && id=="ridge10"}
        #endif
        return false''';s=rep(s,old,new)
 s=rep(s,'''        #if HIGHWAY_NATIVE_SALTGLASS_PERIODIC_RENDER
        return Spec.renderPinned && s.isFinite && (0...(Route.maxStation-500)).contains(s)
        #else
        return Spec.renderPinned && s.isFinite && (0...2400).contains(s)
        #endif''','''        Spec.renderPinned && s.isFinite && (0...(Spec.periodicWitness ? Route.maxStation-500:2400)).contains(s)''')
 s=rep(s,'''        #if HIGHWAY_NATIVE_SALTGLASS_PERIODIC_RENDER
        let cycle=floor''','''        guard Spec.periodicWitness else{return .zero}
        let cycle=floor''');s=rep(s,'''        #else
        return .zero
        #endif''','')
 return s
edit('Layout2RuntimePackets.swift',packets)
def metal(s):
 s=rep(s,'anchorSet.count==9,s.reduce(0,{$0+$1.points.count})==Spec.haloCount,s.filter({$0.points.count==0}).count==19','anchorSet.count==Spec.farAnchorCount,s.reduce(0,{$0+$1.points.count})==Spec.haloCount,s.filter({$0.points.count==0}).count==Spec.emptyHaloSections')
 s=rep(s,'fogColorNear:view(fog,23),fogEndScreen:SIMD4(281.4,Float(height),0,0)','fogColorNear:view(fog,Spec.fogNear),fogEndScreen:SIMD4(Spec.fogFar,Float(height),0,0)')
 s=rep(s,'typealias SaltglassRuntimeSceneRenderer=Layout2RuntimeSceneRenderer<SaltglassRouteData>','''typealias SaltglassRuntimeSceneRenderer=Layout2RuntimeSceneRenderer<SaltglassRouteData>
#if HIGHWAY_NATIVE_KESTREL_ROUTE
typealias KestrelRuntimeSceneRenderer=Layout2RuntimeSceneRenderer<KestrelRouteData>
#endif
#if HIGHWAY_NATIVE_VESPER_ROUTE
typealias VesperRuntimeSceneRenderer=Layout2RuntimeSceneRenderer<VesperRouteData>
#endif''')
 return s
edit('Layout2RuntimeSceneRenderer.swift',metal)
m=scan(out);changed={k:m[k] for k in m if a.get(k)!=m[k]};g={'baseGraph':H(C(a)),'baseLeaves':len(a),'mechanicalWitness':H(C(b)),'candidateGraph':H(C(m)),'candidateLeaves':len(m),'changed':changed,'newFlags':['HIGHWAY_NATIVE_KESTREL_ROUTE','HIGHWAY_NATIVE_KESTREL_PERIODIC_RENDER','HIGHWAY_NATIVE_VESPER_ROUTE','HIGHWAY_NATIVE_VESPER_PERIODIC_RENDER'],'privateScope':[8,9,10],'productActivation':False};print(json.dumps(g,sort_keys=True,indent=2))
