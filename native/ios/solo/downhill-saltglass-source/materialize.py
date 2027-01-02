#!/usr/bin/env python3
"""Private unbanked-layout2 corridor adaptation, no Stage/renderer/product activation.
Reuses existing #83 Ember's single route + rail + ride transaction via exact typed specs;
does not instantiate another physics solver or allow any arbitrary route spec.
"""
from pathlib import Path
import hashlib,json,re,sys
base,prior,source,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes())for p in base.glob('*.swift')};assert len(files)==460 and H(C(files))=='0c8ff2d1d95acb78b86325871607f1e0360c3ee937f948df34adefd641604207'
pins={'AuroraPassRoute.swift':'01cb8a74591a90baaf18c07e9f865a7c0d4268c5bad93d995265cf6b3793cc5d','AuroraRailContact.swift':'e5c2ded1b446ee5ca5c5c3e2e89b9ae57c10878ef95498a648d1a33a7d48fcba','AuroraRouteData.generated.swift':'d6404eee5fa0966e3cb70d14ae6047e5a0ff3b851126de827f1a1c56af8d2590','EmberPassRoute.swift':'13d1cbbfdcee3261d7e9ebbb7bfb6d8fcf471a88874957cf4cd7de7ebdceaa51','EmberRailContact.swift':'461c1a1e0d587fbe9eff7c623abb8d192825209669847aba11c6c3a216bf33ee','EmberRouteData.generated.swift':'e87ac0cbb35b1844ebdcc6c3511f05a59b2e7704205cba4418c3b31d1e84aef2','GroundedAuroraRide.swift':'9372c332d8259cc608b1b6abbad28ec630427800b5e27aa04a4caea493f55f9b','GroundedEmberRide.swift':'9088b4836ae2055feb31615d0d06bace37851b25c682ee4d871a5ca232b6f864','GroundedPassSession.swift':'3b3a817a8751dd654d8e7931ae3ebf68bc0bad60abd3380521d95c9548479327','NativeDownhillPracticeRoute.swift':'4e8dca7d80809800c6bdff513e5b72283b2c569400e7c6d12c29b65c6460430b'}
assert {p.name:H(p.read_bytes())for p in prior.glob('*.swift')}==pins
receipt=(source/'source-receipt.json').read_bytes();assert H(receipt)=='150c01e18d206f71c5ebb53bc197179d0994f1e6d5b279da9fae56e2f60f37a7';r=json.loads(receipt);data=(source/'SaltglassRouteData.generated.swift').read_bytes();assert r['route']['id']=='ridge8' and r['route']['index']==8 and r['route']['layout']==2 and not r['route']['banked'] and not r['route']['divided'] and r['probes']==10396 and H(data)==r['generatedSHA256']=='071a346e9781720b3d9d3adfff70ee199485165320959c7e3af80eacc4ca9aab'
def R(s,a,b):
 assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
route=(prior/'EmberPassRoute.swift').read_text()
route=R(route,'import Foundation','''#if HIGHWAY_NATIVE_EMBER_ROUTE || HIGHWAY_NATIVE_SALTGLASS_ROUTE
import Foundation

/// Only typed, pinned unbanked+undivided downhill corridors enter this
/// existing stock solver. The data protocol is not an admission token.
struct NativeCorridorPlanRow {let x,z:Double}
struct NativeCorridorBand {let cycles,amplitude,slope,curve:Double
    init(_ cycles:Double,_ amplitude:Double,_ radians:Double){
        let omega=cycles*radians
        self.cycles=cycles;self.amplitude=amplitude;slope=amplitude*omega;curve = -amplitude*omega*omega
    }
}
protocol NativeUnbankedCorridorSpec {
    static var sourceRevision:String {get};static var ruleset:String{get};static var version:Int{get}
    static var index:Int{get};static var layout:Int{get};static var id:String{get};static var name:String{get}
    static var length:Double{get};static var halfWidth:Double{get};static var step:Double{get}
    static var knots:[(Double,Double)]{get};static var crests:[(Double,Double,Double)]{get}
    static var centerlineRows:[NativeCorridorPlanRow]?{get}
    static var authoredBase:Double?{get};static var authoredBands:[NativeCorridorBand]{get}
}
extension NativeUnbankedCorridorSpec {
    static var isPinnedCorridor:Bool {
        let type=ObjectIdentifier(Self.self)
        #if HIGHWAY_NATIVE_EMBER_ROUTE
        if type==ObjectIdentifier(EmberRouteData.self){return true}
        #endif
        #if HIGHWAY_NATIVE_SALTGLASS_ROUTE
        if type==ObjectIdentifier(SaltglassRouteData.self){return true}
        #endif
        return false
    }
    static func decodeCenterline(_ literal:String)->[NativeCorridorPlanRow]? {
        let encoded=literal.replacingOccurrences(of:"\\n",with:"")
        guard let data=Data(base64Encoded:encoded),data.count==4801*16 else{return nil}
        let bytes=[UInt8](data)
        func value(_ index:Int)->Double {
            var bits:UInt64=0
            for i in 0..<8 {bits |= UInt64(bytes[index+i]) << (8*i)}
            return Double(bitPattern:bits)
        }
        var rows=[NativeCorridorPlanRow]();rows.reserveCapacity(4801)
        for i in 0..<4801 {
            let x=value(i*16),z=value(i*16+8)
            guard x.isFinite,z.isFinite else{return nil};rows.append(.init(x:x,z:z))
        }
        guard rows.first?.x==0,rows.first?.z==0 else{return nil}
        return rows
    }
}
#if HIGHWAY_NATIVE_EMBER_ROUTE
extension EmberRouteData:NativeUnbankedCorridorSpec {
    static let index=6,layout=1
    static let id="ridge6",name="Ember Circuit"
    static let centerlineRows=decodeCenterline(centerlineBase64)
    static let authoredBase:Double?=nil
    static let authoredBands:[NativeCorridorBand]=[]
}
#endif
#if HIGHWAY_NATIVE_SALTGLASS_ROUTE
extension SaltglassRouteData:NativeUnbankedCorridorSpec {
    static let index=8
    static let id="ridge8",name="Saltglass Causeway"
    static let centerlineRows=decodeCenterline(centerlineBase64)
    static let authoredBase:Double? = -drop/length
    static let authoredBands=harmonics.map{NativeCorridorBand($0.0,$0.1,2*Double.pi/length)}
}
#endif''')
route=R(route,'struct EmberPassRoute {','struct NativeUnbankedCorridorRoute<Spec:NativeUnbankedCorridorSpec> {')
for name in ['sourceRevision','length','halfWidth','step']:
 route=R(route,'    static let '+name+' = EmberRouteData.'+name,'    static var '+name+':'+('String' if name=='sourceRevision' else 'Double')+' {Spec.'+name+'}')
for a,b in [('static let centerlineSamples = 4801','static var centerlineSamples:Int {4801}'),('static let maxStation = 10_000_000.0','static var maxStation:Double {10_000_000.0}'),('static let maxLateral = 10_000.0','static var maxLateral:Double {10_000.0}'),('private static let radians = 2 * Double.pi / EmberRouteData.length','private static var radians:Double {2 * Double.pi / Spec.length}'),('    let index = 6','    let index = Spec.index'),('    let layout = 1','    let layout = Spec.layout'),('    let id = "ridge6"','    let id = Spec.id'),('    let name = "Ember Circuit"','    let name = Spec.name'),('    let version = EmberRouteData.version','    let version = Spec.version')]:
 route=R(route,a,b)
a=route.index('    private struct PlanRow');b=route.index('    init(mode: StockPassMode',a)
route=route[:a]+'''    // Per-concrete spec owns a single immutable decode; no reallocation per tick.
    private static var centerline:[NativeCorridorPlanRow]? {Spec.centerlineRows}

'''+route[b:]
route=R(route,'init(mode: StockPassMode, index: Int = 6, layout: Int = 1,\n         direction: Int = 1, version: Int = EmberRouteData.version','init(mode: StockPassMode, index: Int = Spec.index, layout: Int = Spec.layout,\n         direction: Int = 1, version: Int = Spec.version')
route=R(route,'guard StockPassMode.supportedRuleset == EmberRouteData.ruleset,','guard Spec.isPinnedCorridor, StockPassMode.supportedRuleset == Spec.ruleset,')
route=R(route,'index == 6, layout == 1, direction == 1, version == EmberRouteData.version','index == Spec.index, layout == Spec.layout, direction == 1, version == Spec.version')
route=R(route,'let knots = EmberRouteData.knots','let knots = Spec.knots')
route=R(route,'for (center, width, amplitude) in EmberRouteData.crests','for (center, width, amplitude) in Spec.crests')
route=R(route,'    private func elevation(_ s: Double, _ d: Double) -> (height: Double, grade: Double, vertical: Double) {\n        let q = d * Self.radians','''    /// Original authoredVertical.sample: base*s/base/0, ordered bands,
    /// then the single strict-interior crest term (including final +0).
    private func authoredSample(_ s:Double,_ d:Double,_ order:Int)->Double {
        let base=Spec.authoredBase!
        let q=d*Self.radians
        var value=order==0 ? base*s:order==1 ? base:0
        for band in Spec.authoredBands {
            let angle=band.cycles*q
            value += order==0 ? band.amplitude*referenceTrig.sin(angle):
                order==1 ? band.slope*referenceTrig.cos(angle):band.curve*referenceTrig.sin(angle)
        }
        let c=swell(d)
        return value+(order==0 ? c.height:order==1 ? c.grade:c.vertical)
    }
    private func elevation(_ s: Double, _ d: Double) -> (height: Double, grade: Double, vertical: Double) {
        if Spec.authoredBase != nil{return (authoredSample(s,d,0),authoredSample(s,d,1),authoredSample(s,d,2))}
        let q = d * Self.radians''')
for name,args,order in [('profileHeight','_ s: Double, _ d: Double',0),('profileGrade','_ d: Double',1),('profileVertical','_ d: Double',2)]:
 old='    private func '+name+'('+args+') -> Double {\n        let q = d * Self.radians'
 new='    private func '+name+'('+args+') -> Double {\n        if Spec.authoredBase != nil{return authoredSample('+('s' if order==0 else 'd')+',d,'+str(order)+')}\n        let q = d * Self.radians'
 route=R(route,old,new)
route+='''\n#if HIGHWAY_NATIVE_EMBER_ROUTE
typealias EmberPassRoute=NativeUnbankedCorridorRoute<EmberRouteData>
#endif
#if HIGHWAY_NATIVE_SALTGLASS_ROUTE
typealias SaltglassPassRoute=NativeUnbankedCorridorRoute<SaltglassRouteData>
typealias SaltglassRoadPoint=EmberRoadPoint
typealias SaltglassRoadContext=EmberRoadContext
typealias SaltglassRoadSurface=EmberRoadSurface
typealias SaltglassRoadCorridor=EmberRoadCorridor
#endif
#endif
'''
rail=(prior/'EmberRailContact.swift').read_text()
rail=R(rail,'#if HIGHWAY_NATIVE_EMBER_ROUTE','#if HIGHWAY_NATIVE_EMBER_ROUTE || HIGHWAY_NATIVE_SALTGLASS_ROUTE')
rail=R(rail,'struct EmberRailContact {','struct NativeUnbankedCorridorRail<Spec:NativeUnbankedCorridorSpec> {')
for a,b in [('static let sourceRevision = StockRailData.sourceRevision','static var sourceRevision:String {StockRailData.sourceRevision}'),('static let halfWidth = EmberPassRoute.halfWidth','static var halfWidth:Double {Spec.halfWidth}'),('private static let radius = 0.36','private static var radius:Double {0.36}'),('private static let width = 0.90','private static var width:Double {0.90}'),('private static let length = 2.17','private static var length:Double {2.17}'),('private static let maxCounter = 9_007_199_254_740_991','private static var maxCounter:Int {9_007_199_254_740_991}'),('index: Int = 6, layout: Int = 1','index: Int = Spec.index, layout: Int = Spec.layout'),('direction: Int = 1, courseVersion: Int = 4','direction: Int = 1, courseVersion: Int = Spec.version'),('guard StockPassMode.supportedRuleset == StockRailData.ruleset,','guard Spec.isPinnedCorridor, Spec.ruleset==StockRailData.ruleset, StockPassMode.supportedRuleset == StockRailData.ruleset,'),('index == 6, layout == 1, direction == 1, courseVersion == 4','index == Spec.index, layout == Spec.layout, direction == 1, courseVersion == Spec.version')]:
 rail=R(rail,a,b)
rail=rail[:rail.rindex('#endif')]+'''#if HIGHWAY_NATIVE_EMBER_ROUTE
typealias EmberRailContact=NativeUnbankedCorridorRail<EmberRouteData>
#endif
#if HIGHWAY_NATIVE_SALTGLASS_ROUTE
typealias SaltglassRailContact=NativeUnbankedCorridorRail<SaltglassRouteData>
#endif
#endif
'''
ride=(prior/'GroundedEmberRide.swift').read_text()
ride=R(ride,'#if HIGHWAY_NATIVE_EMBER_ROUTE','#if HIGHWAY_NATIVE_EMBER_ROUTE || HIGHWAY_NATIVE_SALTGLASS_ROUTE')
ride=R(ride,'struct GroundedEmberRide {','struct GroundedUnbankedCorridorRide<Spec:NativeUnbankedCorridorSpec> {')
for a,b in [('private let route: EmberPassRoute','private let route: NativeUnbankedCorridorRoute<Spec>'),('private let rail: EmberRailContact','private let rail: NativeUnbankedCorridorRail<Spec>'),('routeIndex:Int=6, layout:Int=1','routeIndex:Int=Spec.index, layout:Int=Spec.layout'),('guard vehicleID==31,configuration.handling == .sport,routeIndex==6,layout==1,direction==1,','guard Spec.isPinnedCorridor,vehicleID==31,configuration.handling == .sport,routeIndex==Spec.index,layout==Spec.layout,direction==1,'),('        #if !HIGHWAY_NATIVE_EMBER_PURE_ROLL','        if Spec.layout != 1 {guard !allowsPracticeBacking,!allowsPracticeFlight,!allowsPracticePureRoll else{throw GroundedRideError.unsupportedMode}}\n        #if !HIGHWAY_NATIVE_EMBER_PURE_ROLL'),('GroundedPassConfiguration.sourceRevision == EmberPassRoute.sourceRevision','GroundedPassConfiguration.sourceRevision == NativeUnbankedCorridorRoute<Spec>.sourceRevision'),('GroundedPassConfiguration.sourceRevision == EmberRailContact.sourceRevision','GroundedPassConfiguration.sourceRevision == NativeUnbankedCorridorRail<Spec>.sourceRevision'),('route = try EmberPassRoute(','route = try NativeUnbankedCorridorRoute<Spec>('),('rail = try EmberRailContact(','rail = try NativeUnbankedCorridorRail<Spec>('),('try next.advancePracticeCrest(route: route)','guard let live=route as? EmberPassRoute else{throw GroundedPassError.unsupportedContact};try next.advancePracticeCrest(route:live)')]:
 ride=R(ride,a,b)
ride=ride[:ride.rindex('#endif')]+'''#if HIGHWAY_NATIVE_EMBER_ROUTE
typealias GroundedEmberRide=GroundedUnbankedCorridorRide<EmberRouteData>
#endif
#if HIGHWAY_NATIVE_SALTGLASS_ROUTE
typealias GroundedSaltglassRide=GroundedUnbankedCorridorRide<SaltglassRouteData>
typealias SaltglassGroundedRideReceipt=EmberGroundedRideReceipt
#endif
#endif
'''
session=(prior/'GroundedPassSession.swift').read_text()
session=R(session,'    #if HIGHWAY_NATIVE_EMBER_ROUTE\n    mutating func resolveGroundedRail(_ handler: EmberRailContact,','    #if HIGHWAY_NATIVE_EMBER_ROUTE || HIGHWAY_NATIVE_SALTGLASS_ROUTE\n    mutating func resolveGroundedRail<Spec:NativeUnbankedCorridorSpec>(_ handler: NativeUnbankedCorridorRail<Spec>,')
generic=(prior/'NativeDownhillPracticeRoute.swift').read_text()
blocks=list(re.finditer(r'(?m)^    +#if HIGHWAY_NATIVE_EMBER_ROUTE\n[^#]*?^    +#endif',generic));assert len(blocks)==16,len(blocks)
for m in reversed(blocks):
 block=m.group(0).replace('HIGHWAY_NATIVE_EMBER','HIGHWAY_NATIVE_SALTGLASS').replace('Ember Circuit','Saltglass Causeway').replace('Ember','Saltglass').replace('ember','saltglass').replace('ridge6','ridge8').replace('case saltglass=6','case saltglass=8')
 generic=generic[:m.end()]+'\n'+block+generic[m.end():]
generic=R(generic,'var stableID:String {"downhill/"+String(index)+"/layout1/1"}','var stableID:String {"downhill/"+String(index)+"/layout"+String(layout)+"/"+String(direction)}')
generic=R(generic,'    var layout:Int {1}','''    var layout:Int {
        #if HIGHWAY_NATIVE_SALTGLASS_ROUTE
        if self == .saltglass {return 2}
        #endif
        return 1
    }''')
generic=R(generic,'guard layout==1,direction==1,let v=Self(rawValue:index)else','guard direction==1,let v=Self(rawValue:index),layout==v.layout else')
new={'EmberPassRoute.swift':route.encode(),'EmberRailContact.swift':rail.encode(),'GroundedEmberRide.swift':ride.encode(),'GroundedPassSession.swift':session.encode(),'NativeDownhillPracticeRoute.swift':generic.encode(),'SaltglassRouteData.generated.swift':data}
out.mkdir()
for n,raw in new.items():(out/n).write_bytes(raw)
assert {p.name:H(p.read_bytes())for p in base.glob('*.swift')}==files
assert {p.name:H(p.read_bytes())for p in prior.glob('*.swift')}==pins
parents={**files,**pins};outHashes={n:H(v)for n,v in new.items()};candidate={**parents,**outHashes}
print(json.dumps({'base':H(C(files)),'priorComposed':H(C(parents)),'priorLeaves':len(parents),'candidate':H(C(candidate)),'candidateLeaves':len(candidate),'privateLeaves':outHashes,'sourceReceiptSHA256':H(receipt),'productActivation':False},sort_keys=True))
