#!/usr/bin/env python3
import pathlib,hashlib,json,sys,shutil,re
base,physics,sources,out=map(pathlib.Path,sys.argv[1:]);here=pathlib.Path(__file__).parent;H=lambda b:hashlib.sha256(b).hexdigest();C=lambda m:(json.dumps(m,sort_keys=True,separators=(',',':'))+'\n').encode();scan=lambda p:{f.name:H(f.read_bytes()) for f in p.glob('*.swift')};a,b=scan(base),scan(physics);assert len(a)==480 and H(C(a))=='9e3c437b93f4ac1e5cf18e8f64fde5fb49182b1cb6d7dee7080ce6a7a316a890';assert len(b)==476 and H(C(b))=='f05bbf93b788123b02c7e9c2750026c5b69adb187805bdc8e941101c4f02122d';out.mkdir()
for f in base.glob('*.swift'):shutil.copyfile(f,out/f.name)
for name in ['SunlineRouteData.generated.swift','LanternRestRouteData.generated.swift','BlackSunRouteData.generated.swift']:shutil.copyfile(physics/name,out/name)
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
scopes=[('Sunline',11,'Sunline'),('LanternRest',12,'Lantern Rest'),('BlackSun',13,'Black Sun')]
flagsName={'Sunline':'SUNLINE','LanternRest':'LANTERN_REST','BlackSun':'BLACK_SUN'}
caseName={'Sunline':'sunline','LanternRest':'lanternRest','BlackSun':'blackSun'}
def translate(v,name,index,title):
 return v.replace('Saltglass Causeway',title).replace('SALTGLASS',flagsName[name]).replace('Saltglass',name).replace('saltglass',caseName[name]).replace('ridge8',f'ridge{index}').replace('index==8',f'index=={index}').replace('index:8,layout:2',f'index:{index},layout:2')
def clone(s,needle,suffix=''):
 for args in scopes:s=append_clone(s,'HIGHWAY_NATIVE_SALTGLASS_ROUTE'+suffix,needle,lambda v:translate(v,*args))
 return s
def launch(s):
 for needle in ['case restrictedSaltglassPractice','case .restrictedSaltglassPractice:return','guard case let .downhill(p)=choice,p.index==8']:s=clone(s,needle)
 for needle in ['if index==8{return true}','if p.index==8{return p.layout==2}']:s=clone(s,needle,' && HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION')
 return s
edit('NativeSoloLaunchGate.swift',launch)
def publication(s):
 marker='    private let saltglassResourcesReady:Bool\n';s=ins(s,marker,''.join('    private let '+caseName[n]+'ResourcesReady:Bool\n' for n,_,_ in scopes))
 a='vesperResourcesReady:Bool=false){';s=rep(s,a,a[:-2]+''.join(','+caseName[n]+'ResourcesReady:Bool=false' for n,_,_ in scopes)+'){')
 a='self.vesperResourcesReady=vesperResourcesReady}';s=rep(s,a,a[:-1]+''.join(';self.'+caseName[n]+'ResourcesReady='+caseName[n]+'ResourcesReady' for n,_,_ in scopes)+'}')
 return clone(clone(s,'if saltglassResourcesReady {offers['),'case let (.downhill(p),.restrictedSaltglassPractice)')
edit('NativeSoloEditionMenuPublication.swift',publication)
for p,needle in [('OriginalNativeMenuModel.swift','case let (.downhill(p),.restrictedSaltglassPractice)'),('NativeDownhillPreparation.swift','case .saltglass:guard request.qualification'),('NativeOriginalDrivingCamera.swift','case .saltglass:return .chase'),('CanyonModeStageController.swift','if practiceRoute == .saltglass && generation.mode')]:edit(p,lambda s:clone(s,needle))
def app(s):
 lines=s.splitlines(keepends=True);idx=next(i for i,l in enumerate(lines) if l.strip().startswith('#if HIGHWAY_NATIVE_KESTREL_ROUTE && HIGHWAY_NATIVE_VESPER_ROUTE'));header,line=lines[idx:idx+2];assert 'vesperResourcesReady:' in line;lines[idx]=header.replace('#if ','#elseif ',1)
 from itertools import combinations
 variants=[]
 for count in (3,2,1):
  for subset in combinations(scopes,count):
   cond=' && '.join('HIGHWAY_NATIVE_'+flagsName[n]+'_ROUTE' for n,_,_ in subset);extras=','.join(caseName[n]+'ResourcesReady:'+n+'RuntimeSceneRenderer.packageResourcesReady()' for n,_,_ in subset);first='#if' if count==3 else '#elseif';variants.extend([header.replace('#if ',first+' '+cond+' && ',1),line.rstrip('\n')[:-1]+','+extras+')\n'])
 lines[idx:idx]=variants;return ''.join(lines)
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
 s=rep(s,'static var periodicWitness:Bool{get}','static var periodicWitness:Bool{get}\n    static var physicalCrossSectionX:[Float]{get};static var ridgeLayers:Int{get};static var wetFarVertices:Int{get};static var roadFragment:String{get}')
 pos=s.index('extension NativeLayout2RenderSpec {');extensions='';folder={'Sunline':'sunline','LanternRest':'lantern-rest','BlackSun':'black-sun'}
 for name,index,title in scopes:
  d=sources/folder[name]/'scene';src=lambda suffix:d/(name+suffix);m=json.loads(src('FullScenery.json').read_text());a=json.loads(src('SourceAppearance.json').read_text());r=json.loads(src('RibbonPlan.json').read_text());magic=m['binary']['magic'];empty=sum(x['halos']['points']['count']==0 for x in m['sections']);halos=sum(x['halos']['points']['count']for x in m['sections']);flag=flagsName[name];wet={'Sunline':168,'LanternRest':0,'BlackSun':0}[name];assert a['road']['passPaint']==index-10 and m['skyline']=={'sourceVisible':False,'packed':False,'reason':'Original passSky hides all legacy skyline ridge meshes for route>=11'} and a['sky']['sourceVisibleRidgeLayers']==0
  A=lambda x:json.dumps(x,separators=(',',':'))
  extensions+=f'''#if HIGHWAY_NATIVE_{flag}_ROUTE
extension {name}RouteData:NativeLayout2RenderSpec {{
    static let sceneStem="{name}",sceneMagic="{magic}",sceneSchema={m['schemaVersion']},sceneBytes={m['binary']['byteLength']}
    static let manifestPin="{H(src('FullScenery.json').read_bytes())}"
    static let binaryPin="{H(src('FullScenery.bin').read_bytes())}"
    static let appearancePin="{H(src('SourceAppearance.json').read_bytes())}"
    static let ribbonPlanPin="{H(src('RibbonPlan.json').read_bytes())}"
    static let ribbonRowsPin="{H(src('RibbonRows.bin').read_bytes())}"
    static let crossSection:[Float]={A(r['sourceCrossSectionUV'])}
    static let physicalCrossSectionX:[Float]={A(r['physicalCrossSectionX'])}
    static let skyFragment="{caseName[name]}SkyFragment",ridgeVertex="",roadFragment="{caseName[name]}RoadFragment"
    static let fog:[Float]={A(a['fog']['linear'])},horizon:[Float]={A(a['fog']['horizonSRGB'])}
    static let skyLow:[Float]={A(a['sky']['skyLow'])},skyHigh:[Float]={A(a['sky']['skyHigh'])}
    static let ridgeTints:[[Float]]=[],ridgeScale:[Float]=[],ridgeRotation:Float=0,ridgeLayers=0
    static let farMist:[Float]={A(a['far']['mistLinear'])}
    static let farVertices={m['far']['vertices']['count']},farIndices={m['far']['indices']['count']},haloCount={halos}
    static let fogNear:Float={a['fog']['near']},fogFar:Float={a['fog']['far']},emptyHaloSections={empty},farAnchorCount={a['far']['sourceAnchorCount']},wetFarVertices={wet}
    #if HIGHWAY_NATIVE_{flag}_PERIODIC_RENDER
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
 s=rep(s,'extension NativeLayout2RenderSpec {\n    static var renderPinned','''extension NativeLayout2RenderSpec {
    static var physicalCrossSectionX:[Float]{stride(from:0,to:crossSection.count,by:2).map{crossSection[$0]}}
    static var ridgeLayers:Int{3}
    static var wetFarVertices:Int{0}
    static var roadFragment:String{"saffronRoadFragment"}
    static var renderPinned''')
 s=rep(s,'&& version==4 && halfWidth==6.4 && sourceRevision','&& version==4 && sourceRevision');s=s.replace('return index==8 && id=="ridge8"','return index==8 && halfWidth==6.4 && id=="ridge8"').replace('return index==9 && id=="ridge9"','return index==9 && halfWidth==6.4 && id=="ridge9"').replace('return index==10 && id=="ridge10"','return index==10 && halfWidth==6.4 && id=="ridge10"')
 a='''        return false
    }
}
enum Layout2RuntimePacketError''';v=''
 for name,index,title in scopes:v+=f'        #if HIGHWAY_NATIVE_{flagsName[name]}_ROUTE\n        if ObjectIdentifier(Self.self)==ObjectIdentifier({name}RouteData.self) {{return index=={index} && id=="ridge{index}" && halfWidth=={[8.9,6.4,5.3][index-11]}}}\n        #endif\n'
 s=rep(s,a,v+a)
 s=rep(s,'theta=packet.heading,co=cos(theta),sn=sin(theta),uv=Spec.crossSection','theta=packet.heading,co=cos(theta),sn=sin(theta),uv=Spec.crossSection,physical=Spec.physicalCrossSectionX')
 s=rep(s,'guard uv.count==28,abs(Double(abs(uv[12])-Float(Spec.halfWidth))) < 1e-6','guard uv.count==28,physical.count==14,abs(Double(abs(physical[6])-Float(Spec.halfWidth))) < 1e-6,abs(Double(abs(physical[7])-Float(Spec.halfWidth))) < 1e-6')
 s=rep(s,'let x=uv[col*2],y=uv[col*2+1],w=Double(x);','let x=uv[col*2],y=uv[col*2+1],w=Double(physical[col]);')
 return s
edit('Layout2RuntimePackets.swift',packets)
def metal(s):
 s=rep(s,'let columns,rowsPerColumn,indexCount:Int;let indices:CanyonPackedSpan;let layers:[Layer]','let columns,rowsPerColumn,indexCount:Int?;let indices:CanyonPackedSpan?;let layers:[Layer]?;let sourceVisible,packed:Bool?;let reason:String?')
 s=rep(s,'private let bodyPipeline,ridgePipeline,skyPipeline,roadPipeline,haloPipeline,farPipeline:MTLRenderPipelineState','private let bodyPipeline,skyPipeline,roadPipeline,haloPipeline,farPipeline:MTLRenderPipelineState\n    private let ridgePipeline:MTLRenderPipelineState?')
 s=rep(s,'parsed.sections.map(\\.index)==Array(0..<20),parsed.skyline.layers.map(\\.layer)==[0,1,2],parsed.skyline.columns==288,parsed.skyline.rowsPerColumn==5,parsed.skyline.indexCount==6912','parsed.sections.map(\\.index)==Array(0..<20)')
 a='''        try span(parsed.skyline.indices,2,6912)
        for l in parsed.skyline.layers {try span(l.vertices,24,1445);guard l.vertices.count==1445,l.sourceClipDepthGL==0.999994-Double(l.layer)*0.000002 else{throw Failure.invalid("ridge depth")}}'''
 b='''        if Spec.ridgeLayers==3 {
            guard parsed.skyline.sourceVisible==nil,parsed.skyline.packed==nil,let layers=parsed.skyline.layers,layers.map(\\.layer)==[0,1,2],let ix=parsed.skyline.indices,parsed.skyline.columns==288,parsed.skyline.rowsPerColumn==5,parsed.skyline.indexCount==6912 else{throw Failure.invalid("authored ridge identity")}
            try span(ix,2,6912)
            for l in layers {try span(l.vertices,24,1445);guard l.vertices.count==1445,l.sourceClipDepthGL==0.999994-Double(l.layer)*0.000002 else{throw Failure.invalid("ridge depth")}}
        }else{
            guard Spec.ridgeLayers==0,parsed.skyline.sourceVisible==false,parsed.skyline.packed==false,parsed.skyline.reason=="Original passSky hides all legacy skyline ridge meshes for route>=11",parsed.skyline.indices==nil,parsed.skyline.layers==nil,parsed.skyline.indexCount==nil,parsed.skyline.columns==nil,parsed.skyline.rowsPerColumn==nil else{throw Failure.invalid("exact source zero skyline")}
        }''';s=rep(s,a,b)
 s=rep(s,'var anchorSet=Set<[UInt32]>()','var anchorSet=Set<[UInt32]>(),wetCount=0')
 s=rep(s,'Float(bitPattern:v[9])==0 else{throw Failure.invalid("far dry source vertex")};anchorSet.insert','(v[9]==0 || Float(bitPattern:v[9])==1) else{throw Failure.invalid("far typed source wet/dry vertex")};if Float(bitPattern:v[9])==1{wetCount+=1};anchorSet.insert')
 s=rep(s,'anchorSet.count==Spec.farAnchorCount,s.reduce','anchorSet.count==Spec.farAnchorCount,wetCount==Spec.wetFarVertices,s.reduce')
 s=rep(s,'descriptorCount==106','descriptorCount==(Spec.ridgeLayers==3 ? 106:102)')
 s=rep(s,'ridgePipeline=try pipeline(sceneLibrary,Spec.ridgeVertex,"layout2RidgeFragment");','ridgePipeline=Spec.ridgeLayers==3 ? try pipeline(sceneLibrary,Spec.ridgeVertex,"layout2RidgeFragment"):nil;')
 s=rep(s,'roadPipeline=try pipeline(sharedLibrary,"saffronRoadVertex","saffronRoadFragment");','roadPipeline=try pipeline(sharedLibrary,"saffronRoadVertex",Spec.roadFragment,fragmentLibrary:Spec.roadFragment=="saffronRoadFragment" ? nil:sceneLibrary);')
 s=rep(s,'[Spec.skyFragment,Spec.ridgeVertex,"layout2RidgeFragment","layout2FarVertex","layout2FarFragment"].allSatisfy','([Spec.skyFragment,"layout2FarVertex","layout2FarFragment"]+(Spec.ridgeLayers==3 ? [Spec.ridgeVertex,"layout2RidgeFragment"]:[Spec.roadFragment])).allSatisfy')
 s=rep(s,'if layers.contains(.ridge){\n            en.setRenderPipelineState(ridgePipeline)\n            for l in m.skyline.layers.reversed(){','if layers.contains(.ridge),let ridgePipeline,let ridgeLayers=m.skyline.layers,let ridgeIndices=m.skyline.indices{\n            en.setRenderPipelineState(ridgePipeline)\n            for l in ridgeLayers.reversed(){')
 s=s.replace('m.skyline.indices.count','ridgeIndices.count').replace('m.skyline.indices.offset','ridgeIndices.offset')
 a=s.rindex('\n#endif');s=s[:a]+''.join(f'\n#if HIGHWAY_NATIVE_{flagsName[n]}_ROUTE\ntypealias {n}RuntimeSceneRenderer=Layout2RuntimeSceneRenderer<{n}RouteData>\n#endif' for n,_,_ in scopes)+s[a:]
 return s
edit('Layout2RuntimeSceneRenderer.swift',metal)
m=scan(out);changed={k:m[k] for k in m if a.get(k)!=m[k]};g={'baseGraph':H(C(a)),'baseLeaves':len(a),'mechanicalWitness':H(C(b)),'candidateGraph':H(C(m)),'candidateLeaves':len(m),'changed':changed,'newFlags':[f'HIGHWAY_NATIVE_{flagsName[n]}_{f}' for n,_,_ in scopes for f in ['ROUTE','PERIODIC_RENDER']],'privateScope':[8,9,10,11,12,13],'productActivation':False};print(json.dumps(g,sort_keys=True,indent=2))
