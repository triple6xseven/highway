"""Activate the single Native Lab Tidal candidate without modifying legacy source owners."""
from pathlib import Path
import hashlib,json,sys
here=Path(__file__).resolve().parent
base,out=map(Path,sys.argv[1:])
def digest(f):
    return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
original={p.name:p.read_bytes() for p in base.iterdir()}
assert len(original)==331 and digest(original)=='0c3e62a4f9f6c6ca5ab29481e9b8b0663832c0a1797085c0fa3f2e461bb64f2d'
f=dict(original)
def edit(file,old,new):
    s=f[file].decode()
    assert s.count(old)==1,(file,old,s.count(old))
    f[file]=s.replace(old,new).encode()
def flag(value):
    return '#if HIGHWAY_TIDAL_LIVE_CANDIDATE\n'+value+'\n        #endif'
edit('NativeModeSwitchOwner.swift','    case downhill, city','    case downhill, city\n    '+flag('    case tidal'))
edit('NativeSoloLaunchCatalog.swift','    case expandedCity\n    #endif','    case expandedCity\n    #endif\n    '+flag('    case tidal'))
edit('NativeSoloLaunchCatalog.swift','        case .city:return "city"','        case .city:return "city"\n        '+flag('        case .tidal:return "city"'))
edit('NativeSoloLaunchCatalog.swift','        case .city:return menuID','        case .city:return menuID\n        '+flag('        case .tidal:return "city/tidal-preview"'))
edit('NativeSoloLaunchCatalog.swift','        all += [.city]','        all += [.city]\n        '+flag('        all += [.tidal]'))
edit('NativeSoloLaunchGate.swift','        case restrictedCanyonPractice, boundedCityPreview, qualifiedSolo','        case restrictedCanyonPractice, boundedCityPreview, qualifiedSolo\n        '+flag('        case tidalPreview'))
edit('NativeSoloLaunchGate.swift','            case .qualifiedSolo:return "Solo"','            '+flag('            case .tidalPreview:return "Tidal Switchyard · experimental native route"')+'\n            case .qualifiedSolo:return "Solo"')
edit('NativeSoloLaunchGate.swift','            case .qualifiedSolo: break','            '+flag('            case .tidalPreview:\n                guard choice == .tidal,driver.vehicleID==31,driver.handling == .sport,driver.weather == .clear else{throw NativeSoloLaunchFault.invalidSnapshot}')+'\n            case .qualifiedSolo: break')
edit('NativeSoloEditionMenuPublication.swift','            value=try .init(scope:', '            '+flag('            offers[.tidal] = .tidalPreview')+'\n            value=try .init(scope:')
edit('NativeSoloEditionMenuPublication.swift','        case (.city,.boundedCityPreview):mode = .city','        case (.city,.boundedCityPreview):mode = .city\n        '+flag('        case (.tidal,.tidalPreview):mode = .tidal'))
edit('NativeSoloMenuController.swift','            var launch:[UIView]=[button("Events",id:"native.solo.events"){[weak self] in self?.show(.events)}]','            var launch:[UIView]=[button("Events",id:"native.solo.events"){[weak self] in self?.show(.events)}]\n            '+flag('            launch.insert(choose(.tidal,title:"Tidal Switchyard",detail:"ZXC Sport · native district preview"),at:0)'))
name='UnifiedNativeModeApplication.swift'
edit(name,'            if let city=slot.controller as? CityDevController{city.focus(focused)}','            if let city=slot.controller as? CityDevController{city.focus(focused)}\n            '+flag('            if let tidal=slot.controller as? TidalLiveController{tidal.focus(focused)}'))
edit(name,'                case .city:\n                    let city=CityDevController()', '                '+flag('                case .tidal:\n                    let tidal=TidalLiveController(preferences:preferences);tidal.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=tidal')+'\n                case .city:\n                    let city=CityDevController()')
edit(name,'                if let city=slot.controller as? CityDevController{city.focus(false)}','                if let city=slot.controller as? CityDevController{city.focus(false)}\n                '+flag('                if let tidal=slot.controller as? TidalLiveController{tidal.focus(false)}'))
edit(name,'                else {\n                    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW\n                    if let city=slot.controller as? CityAsterionProductController,!retry','                else {\n                    '+flag('                    if let tidal=slot.controller as? TidalLiveController,!retry{tidal.retireForUnifiedMode(completion:done);continue}')+'\n                    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW\n                    if let city=slot.controller as? CityAsterionProductController,!retry')
edit('TidalSportSession.swift','    init(road:String="tidal-quay",fraction:Double=0.13)throws {\n        let m=try TidalDistrictCompiler.compile(),f=try TidalWorldSurface(mesh:m),o=try TidalObstacleField(mesh:m)\n        let map=try HAWorldTopology(HATidalSwitchyard.district())','    convenience init(road:String="tidal-quay",fraction:Double=0.13)throws {try self.init(prepared:TidalPreparedDistrict(),road:road,fraction:fraction)}\n    init(prepared:TidalPreparedDistrict,road:String="tidal-quay",fraction:Double=0.13)throws {\n        let m=prepared.mesh,f=prepared.field,o=prepared.obstacles,map=prepared.topology')
new=[here/n for n in ('TidalLiveClock.swift','TidalLiveDiagnostics.swift','TidalPreparedDistrict.swift','TidalLiveController.swift','TidalLiveHUD.swift','TidalHUDInput.swift','TidalLivePresentation.swift','TidalLiveMetal.swift')]
new += [here.parent/'nextgen'/'lighting'/n for n in ('AfterglowLighting.swift','AfterglowShadowGrid.swift')]
for p in new:
    assert p.name not in f
    f[p.name]=p.read_bytes()
changed=sorted(k for k in original if f[k]!=original[k])
assert changed==sorted(('NativeModeSwitchOwner.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchGate.swift','NativeSoloEditionMenuPublication.swift','NativeSoloMenuController.swift','UnifiedNativeModeApplication.swift','TidalSportSession.swift'))
assert len(f)==341
out.mkdir()
for name,body in f.items():(out/name).write_bytes(body)
print('ASHLEY_TIDAL_LIVE_GRAPH_PASS inputs=341 graphSHA='+digest(f)+' sevenStagedAdapters=true legacyFilesUnchanged=true')
