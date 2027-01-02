#!/usr/bin/env python3
"""Private genuine Orchard environment projection. Existing product source is not rewritten."""
from pathlib import Path
import hashlib,json,sys
assert __debug__
base,scene,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes())for p in base.iterdir()if p.is_file()and not p.is_symlink()and p.suffix=='.swift'}
assert len(files)==len(list(base.iterdir()))==453 and H(C(files))=='a1a63b0c5db2b62adddeee2af0186c6a1ad1bd0c218ba43ac1f9fb893dcb31b4'
receipt=json.loads((scene/'scene-receipt.json').read_bytes());assert receipt['route']['id']=='ridge5' and receipt['route']['index']==5 and receipt['priorCanyonBytesEqual'] and not receipt['actualGPU']
for n,k,h in [('OrchardFullScenery.json','sceneryManifestSHA','d6ab3c4ef5760a0e782e9b5f1aac8806b006fb1bc05e3bde1211440bb3ec48d1'),('OrchardFullScenery.bin','sceneryBinarySHA','006b870d46a645011da0a9686ccf49342bf9007a06c8c1e9d9524961a7b41fde'),('OrchardSourceAppearance.json','appearanceSHA','078547f76cd3d1c4b81a9516e81f3853e95baf64cdb805cadc5b086480be50b7')]:assert H((scene/n).read_bytes())==receipt[k]==h

def precise(s,a,b):
 assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
def nominal(s):return s.replace('HIGHWAY_NATIVE_VIOLET','HIGHWAY_NATIVE_ORCHARD').replace('Violet','Orchard').replace('violet','orchard').replace('ridge4','ridge5')
domain=nominal((base/'VioletRenderDomain.swift').read_text());domain=precise(domain,'route.index==4','route.index==5')
packets=nominal((base/'VioletRuntimePackets.swift').read_text())
lo=packets.index('    static func make(state:');hi=packets.index('    static func validate',lo)
method='''    static func make(ride:GroundedOrchardRide,route:OrchardPassRoute)throws->Self {
        let snapshot=ride.snapshot,q=snapshot.ground,h=snapshot.history,s=q.suspension,m=q.motion
        guard ride.routeID==route.id,q.vehicleID==31,q.handling=="sport",q.tick==h.ticks,h.ticks>0,
              snapshot.crest==nil,s.tumbleRoll==0,s.tumblePitch==0,s.bankRate==0,h.reverseSpeed==0 else{throw OrchardRuntimePacketError.badPacket}
        let point=try ride.worldPoint(),heading=try route.heading(at:m.s),grade=try route.grade(at:m.s)
        let f=Self(routeID:route.id,routeIndex:route.index,layout:route.layout,direction:route.direction,vehicleID:q.vehicleID,committedTick:q.tick,
            station:m.s,lateral:m.x,relativeYaw:m.yaw,worldYaw:atan2(sin(heading+m.yaw),cos(heading+m.yaw)),heading:heading,grade:grade,time:h.time,brake:q.assists.brake,roll:s.roll,pitch:s.pitch,deflection:s.deflection,world:point,hits:h.hits,airY:0,airPitch:s.airPitch,rigidRoll:0,airborne:false,backing:false)
        try validate(f,route:route);return f
    }
'''
packets=packets[:lo]+method+packets[hi:]
renderer=nominal((base/'VioletRuntimeSceneRenderer.swift').read_text()).replace('HWVIOLT2','HWORCHD2')
renderer=precise(renderer,'route.index==4','route.index==5')
for a,b in [
 ('1203cde34f49b7f010f204345f26edf6b6a7f63c765c79f40b96ac435e8865ad','d6ab3c4ef5760a0e782e9b5f1aac8806b006fb1bc05e3bde1211440bb3ec48d1'),
 ('d6c5e4475dfc6c5feeb58f0c25daba1cdddd17802f0105634f9c842e5ae3f3a0','006b870d46a645011da0a9686ccf49342bf9007a06c8c1e9d9524961a7b41fde'),
 ('fa410af4629c7c348d4628f5c4f519092694a4e4771a80fb13d8874ef88af9cf','078547f76cd3d1c4b81a9516e81f3853e95baf64cdb805cadc5b086480be50b7'),
 ('binary.count==2_851_528','binary.count==9_439_376'),
 ('SIMD3<Float>(0.06480326668529614,0.014443843592229466,0.11953842797895521)','SIMD3<Float>(0.31854677811435356,0.10946171076915331,0.2788942634659966)'),
 ('lowClock:SIMD4(0.705886331657017,0.23530011122649358,0.9999999999999999,','lowClock:SIMD4(1,0.7803952764822494,0.8117674313857164,'),
 ('highHeight:SIMD4(0.050984288964865475,0.0156862745088,0.1058871939374596,','highHeight:SIMD4(0.3411826790956001,0.360790508140886,0.654906460650954,'),
 ('horizonDistance:SIMD4(0.2823529411764706,0.12549019607843137,0.3803921568627451,','horizonDistance:SIMD4(0.6,0.36470588235294116,0.5647058823529412,')]:
 renderer=precise(renderer,a,b)
a='SIMD4(0.5225137597032146,0.17380823694553937,0.7496484143024886,3.32)'
assert renderer.count(a)==4
renderer=renderer.replace(a,'SIMD4(0.8155311501467679,0.6629059413466676,0.7678463595799829,4.1499999999999995)')
lo=renderer.index('    /// Real bundle preflight:');hi=renderer.index('    func draw(',lo)
renderer=renderer[:lo]+renderer[hi:]
math=(base/'NativeRendererMath.swift').read_text().split('// A deterministic monotonic presentation clock;')[0]
cull=(base/'CanyonSceneryData.swift').read_text().split('private struct CanyonManifest:')[0]
uniforms=(base/'CanyonScenery.swift').read_text().split('/// Static authored scenery;')[0]
assert 'static func chase' in math and 'struct CanyonBodyWindow' in cull and 'struct CanyonSceneryUniforms' in uniforms
new={'OrchardRenderDomain.swift':domain,'OrchardRuntimePackets.swift':packets,'OrchardRuntimeSceneRenderer.swift':renderer,'ExactNativeRendererMath.swift':math,'ExactCanyonCulling.swift':cull,'ExactCanyonSceneryUniforms.swift':uniforms}
out.mkdir()
for n,s in new.items():(out/n).write_text(s)
assert {p.name:H(p.read_bytes())for p in base.iterdir()}==files
print('ORCHARD_PRIVATE_METAL_SOURCE_PROJECTION_PASS',json.dumps({n:H(s.encode())for n,s in new.items()},sort_keys=True))
