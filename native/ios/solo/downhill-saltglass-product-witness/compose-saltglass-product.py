#!/usr/bin/env python3
import pathlib,hashlib,json,sys,shutil,re
base,physics,out=map(pathlib.Path,sys.argv[1:]);here=pathlib.Path(__file__).parent;H=lambda b:hashlib.sha256(b).hexdigest();C=lambda m:(json.dumps(m,sort_keys=True,separators=(',',':'))+'\n').encode();scan=lambda p:{f.name:H(f.read_bytes()) for f in p.glob('*.swift')};a,b=scan(base),scan(physics);assert len(a)==474 and H(C(a))=='e67e4b191d2678fa8534adbc0f4252d1bc8be2a9b6a0fb8fd0dfb34ee5054d78';assert len(b)==476 and H(C(b))=='f05bbf93b788123b02c7e9c2750026c5b69adb187805bdc8e941101c4f02122d';out.mkdir()
for f in base.glob('*.swift'):shutil.copyfile(f,out/f.name)
core=['EmberPassRoute.swift','EmberRailContact.swift','GroundedEmberRide.swift','GroundedPassSession.swift','NativeDownhillPracticeRoute.swift','NativeDownhillTrialRun.swift','NativePracticePBOwner.swift','SaltglassRouteData.generated.swift','NativeLayout2TrialWitnessAdmission.swift']
for name in core:shutil.copyfile(physics/name,out/name)
for name in ['Layout2RuntimePackets.swift','Layout2RuntimeSceneRenderer.swift']:shutil.copyfile(here/name,out/name)
# The private product witness composes only the Saltglass route's flag. Other
# qualified mechanics remain present conditionally but no other render/Stage
# type, asset, or menu authorization is selected automatically.
def edit(name,fn):
 p=out/name;old=p.read_text();new=fn(old);assert new!=old,name;p.write_text(new)
def insert_after(s,a,v):assert s.count(a)==1,(a,s.count(a));return s.replace(a,a+v)
def append_clone(s,marker,needle,transform):
 # Find a single original #if/endif block with target content, handling nested #if.
 lines=s.splitlines(keepends=True); starts=[]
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
def clone_aurora(s,needle,extra=lambda v:v):
 return append_clone(s,'HIGHWAY_NATIVE_AURORA_ROUTE',needle,lambda v:extra(v.replace('HIGHWAY_NATIVE_AURORA_ROUTE','HIGHWAY_NATIVE_SALTGLASS_ROUTE').replace('Aurora','Saltglass').replace('aurora','saltglass').replace('ridge7','ridge8').replace('index==7','index==8').replace('layout==1','layout==2')))
# Pure menu/presentation/lease ownership. Type/layout gate used consistently by
# every existing menu and exact current launch request, not just catalogue index.
def launch(s):
 s=clone_aurora(s,'case restrictedAuroraPractice')
 s=clone_aurora(s,'case .restrictedAuroraPractice:return',lambda v:v.replace('Last Saltglass','Saltglass Causeway'))
 s=clone_aurora(s,'if index==7{return true}',lambda v:v.replace('HIGHWAY_NATIVE_SALTGLASS_ROUTE','HIGHWAY_NATIVE_SALTGLASS_ROUTE && HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION'))
 s=clone_aurora(s,'guard case let .downhill(p)=choice,p.index==7')
 old='''        return (0...4).contains(index)
    }
    #endif''';new='''        return (0...4).contains(index)
    }
    static func supportsMountainTrialPass(_ p:NativeSoloPassChoice)->Bool {
        guard p.direction == .downhill,supportsMountainTrialRoute(p.index) else{return false}
        #if HIGHWAY_NATIVE_SALTGLASS_ROUTE && HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION
        if p.index==8{return p.layout==2}
        #endif
        return p.layout==1
    }
    #endif''';assert s.count(old)==1;s=s.replace(old,new)
 old='p.layout==1,p.direction == .downhill,NativeSoloLaunchSnapshot.supportsMountainTrialRoute(p.index)';assert s.count(old)==1;s=s.replace(old,'NativeSoloLaunchSnapshot.supportsMountainTrialPass(p)');return s
edit('NativeSoloLaunchGate.swift',launch)
def publication(s):
 s=insert_after(s,'    private let auroraResourcesReady:Bool\n','    private let saltglassResourcesReady:Bool\n');s=s.replace('auroraResourcesReady:Bool=false){','auroraResourcesReady:Bool=false,saltglassResourcesReady:Bool=false){').replace('self.auroraResourcesReady=auroraResourcesReady}','self.auroraResourcesReady=auroraResourcesReady;self.saltglassResourcesReady=saltglassResourcesReady}')
 s=clone_aurora(s,'if auroraResourcesReady {offers[',lambda v:v.replace('index:7,layout:1','index:8,layout:2'))
 s=clone_aurora(s,'case let (.downhill(p),.restrictedAuroraPractice)')
 old='if case let .downhill(p)=key {for objective';assert s.count(old)==1;s=s.replace(old,'if case let .downhill(p)=key,NativeSoloLaunchSnapshot.supportsMountainTrialPass(p) {for objective')
 old='NativeSoloLaunchSnapshot.supportsMountainTrialRoute(p.index) && p.direction == .downhill && p.layout==1';assert s.count(old)==1;return s.replace(old,'NativeSoloLaunchSnapshot.supportsMountainTrialPass(p)')
edit('NativeSoloEditionMenuPublication.swift',publication)
def menu(s):
 s=clone_aurora(s,'case let (.downhill(p),.restrictedAuroraPractice)')
 old='p.direction == .downhill && p.layout==1 && NativeSoloLaunchSnapshot.supportsMountainTrialRoute(p.index)';assert s.count(old)==1;return s.replace(old,'NativeSoloLaunchSnapshot.supportsMountainTrialPass(p)')
edit('OriginalNativeMenuModel.swift',menu)
edit('NativeDownhillPreparation.swift',lambda s:clone_aurora(s,'case .aurora:guard request.qualification'))
edit('NativeOriginalDrivingCamera.swift',lambda s:clone_aurora(s,'case .aurora:return .chase'))
edit('CanyonModeStageController.swift',lambda s:clone_aurora(s,'if practiceRoute == .aurora && generation.mode'))
def app(s):
 lines=s.splitlines(keepends=True);idx=next(i for i,l in enumerate(lines) if l.strip().startswith('#if HIGHWAY_NATIVE_EMBER_ROUTE && HIGHWAY_NATIVE_AURORA_ROUTE') and 'HIGHWAY_NATIVE_SAFFRON_ROUTE' in l);line=lines[idx+1];assert 'menuPublication=NativeSoloEditionMenuPublication' in line and 'auroraResourcesReady:' in line
 lines[idx] = lines[idx].replace('#if ','#elseif ',1);lines.insert(idx,line.rstrip('\n')[:-1]+',saltglassResourcesReady:SaltglassRuntimeSceneRenderer.packageResourcesReady())\n');lines.insert(idx,'        #if HIGHWAY_NATIVE_SALTGLASS_ROUTE && HIGHWAY_NATIVE_EMBER_ROUTE && HIGHWAY_NATIVE_AURORA_ROUTE && HIGHWAY_NATIVE_ORCHARD_ROUTE && HIGHWAY_NATIVE_VIOLET_ROUTE && HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE\n');return ''.join(lines)
edit('UnifiedNativeModeApplication.swift',app)
def projection(s):
 for needle in ['case aurora(AuroraRuntimePacket','case aurora(AuroraRuntimeSceneRenderer','case .aurora:return .aurora','init(binding:ZxcSportTouchBinding,aurora:','case .aurora(let asset):','func drawAurora(']:
  def extra(v):
   if needle.startswith('init('):
    start=v.index('        #if HIGHWAY_NATIVE_AURORA_PURE_ROLL');end=v.index('        #endif',start)+len('        #endif');v=v[:start]+'        requiresContactSupport=false;requiresSteeredWheels=false'+v[end:]
   if needle.startswith('func draw'):v=v.replace('[.sky,.ridge,.road,.body]','[.sky,.ridge,.road,.body,.far]')
   return v
  s=clone_aurora(s,needle,extra)
 # Test-only direct omission control on the exact live frame token and exact
 # renderer owner. No product render invocation or alternate camera path.
 marker='    #if HIGHWAY_NATIVE_AURORA_ROUTE && HIGHWAY_NATIVE_AURORA_PERIODIC_RENDER'
 witness='''    #if HIGHWAY_NATIVE_SALTGLASS_ROUTE && HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION
    func drawSaltglassWitness(_ encoder:MTLRenderCommandEncoder,frame:GroundedFullSceneFrame,layers:Layout2SceneLayers)throws->SaltglassRuntimeSceneRenderer.Counts {
        try validateForEncoding(frame)
        guard case .saltglass(let asset)=environmentOwner,case .saltglass(let packet,let width,let height)=frame.environment else{throw GroundedFullSceneError.staleFrame}
        return try asset.draw(encoder,packet:packet,camera:frame.pose.camera,width:width,height:height,layers:layers)
    }
    #endif
'''
 # Insert at the end of the actual class, after the last typed draw block.
 at=s.rfind('\n}');assert at>0;s=s[:at]+'\n'+witness+s[at:]
 s=append_clone(s,'HIGHWAY_NATIVE_AURORA_ROUTE && HIGHWAY_NATIVE_AURORA_PERIODIC_RENDER','if case .aurora(let asset)=environmentOwner',lambda b:b.replace('AURORA','SALTGLASS').replace('Aurora','Saltglass').replace('aurora','saltglass'))
 # All prior routes are 6.4 m. For the new typed route use its own exact
 # bound, rather than copying the old Canyon authority into a reusable seam.
 old='abs(p.lateral)<=CanyonPassRoute.halfWidth,abs(p.x)<100_000';assert s.count(old)==1;s=s.replace(old,'abs(p.lateral)<=qualifiedHalfWidth(p.practiceRoute),abs(p.x)<100_000')
 marker='    // Call once for the admitted drawable, AFTER the independent binding';assert s.count(marker)==1;s=s.replace(marker,'''    private func qualifiedHalfWidth(_ route:NativeDownhillPracticeRoute)->Double {
        #if HIGHWAY_NATIVE_SALTGLASS_ROUTE
        if route == .saltglass{return SaltglassRouteData.halfWidth}
        #endif
        return CanyonPassRoute.halfWidth
    }
'''+marker)
 return s
edit('GroundedFullSceneProjection.swift',projection)
def renderer(s):
 for needle in ['case .aurora:\n                let full=try','case .aurora:\n                let cfg','if frame.practiceRoute == .aurora {']:
  # cfg ordering differs; locate by exact sourceHeading rather than line above.
  if 'let cfg' in needle:needle='sourceHeading=Float(try AuroraPassRoute'
  s=clone_aurora(s,needle)
 return s
edit('NativeRenderer.swift',renderer)
m=scan(out);changed={k:m[k] for k in m if a.get(k)!=m[k]};g={'baseGraph':H(C(a)),'baseLeaves':len(a),'mechanicalWitness':H(C(b)),'candidateGraph':H(C(m)),'candidateLeaves':len(m),'changed':changed,'newFlags':['HIGHWAY_NATIVE_SALTGLASS_ROUTE','HIGHWAY_NATIVE_SALTGLASS_PERIODIC_RENDER','HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION'],'privateScope':[8],'productActivation':False};print(json.dumps(g,sort_keys=True,indent=2))
