#!/usr/bin/env python3
"""Private genuine Pearl environment projection. Existing product source is not rewritten."""
from pathlib import Path
import hashlib,json,sys
assert __debug__
base,scene,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes())for p in base.iterdir()if p.is_file()and not p.is_symlink()and p.suffix=='.swift'}
assert len(files)==len(list(base.iterdir()))==435 and H(C(files))=='c8fef4c43d3218bd19638280945938255344a0ff47efd4fbf842c1f7ace48df3'
receipt=json.loads((scene/'scene-receipt.json').read_bytes());assert receipt['route']['id']=='ridge3' and receipt['route']['index']==3 and receipt['priorCanyonBytesEqual'] and not receipt['actualGPU']
for n,k,h in [('PearlFullScenery.json','sceneryManifestSHA','6abfb46441e81de86b9998f91e6245899a98b8a0d9f50b09833bc7a24f96dd8a'),('PearlFullScenery.bin','sceneryBinarySHA','4dd8ba2e49669a3b8ebfaf100caa7eb7fd7bff9332e64ce81cbd7c667925b362'),('PearlSourceAppearance.json','appearanceSHA','5d8ff24165c9739416339213a65ac00fb09afea398b420cf2e2b0071190f252f')]:assert H((scene/n).read_bytes())==receipt[k]==h

def precise(s,a,b):
 assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
def nominal(s):return s.replace('HIGHWAY_NATIVE_FOXFIRE','HIGHWAY_NATIVE_PEARL').replace('Foxfire','Pearl').replace('foxfire','pearl').replace('ridge2','ridge3')
domain=nominal((base/'FoxfireRenderDomain.swift').read_text());domain=precise(domain,'route.index==2','route.index==3')
packets=nominal((base/'FoxfireRuntimePackets.swift').read_text())
lo=packets.index('    static func make(state:');hi=packets.index('    static func validate',lo)
# Actual committed native ride values feed the independent offscreen witness;
# no false GroundedRideFrameState, forged UI lease or product Stage is made.
method='''    static func make(ride:GroundedPearlRide,route:PearlPassRoute)throws->Self {
        let snapshot=ride.snapshot,q=snapshot.ground,h=snapshot.history,s=q.suspension,m=q.motion
        guard ride.routeID==route.id,q.vehicleID==31,q.handling=="sport",q.tick==h.ticks,h.ticks>0,
              snapshot.crest?.airborne==false,snapshot.crest?.airY==0,s.tumbleRoll==0,s.tumblePitch==0,s.bankRate==0,h.reverseSpeed==0 else{throw PearlRuntimePacketError.badPacket}
        let point=try ride.worldPoint(),heading=try route.heading(at:m.s),grade=try route.grade(at:m.s)
        let f=Self(routeID:route.id,routeIndex:route.index,layout:route.layout,direction:route.direction,vehicleID:q.vehicleID,committedTick:q.tick,
            station:m.s,lateral:m.x,relativeYaw:m.yaw,worldYaw:atan2(sin(heading+m.yaw),cos(heading+m.yaw)),heading:heading,grade:grade,time:h.time,brake:q.assists.brake,roll:s.roll,pitch:s.pitch,deflection:s.deflection,world:point,hits:h.hits,airY:0,airPitch:s.airPitch,rigidRoll:0,airborne:false,backing:false)
        try validate(f,route:route);return f
    }
'''
packets=packets[:lo]+method+packets[hi:]
renderer=nominal((base/'FoxfireRuntimeSceneRenderer.swift').read_text()).replace('HWFOXFR2','HWPEARL2')
renderer=precise(renderer,'route.index==2','route.index==3')
for a,b in [('625f995dd85125b397451e8d280c068198292833857023ab21a0e64c5665dc48','6abfb46441e81de86b9998f91e6245899a98b8a0d9f50b09833bc7a24f96dd8a'),('2a51d25d7afcb26dbae42a1cd45628d014a3447816c5f102927329e16f0f51de','4dd8ba2e49669a3b8ebfaf100caa7eb7fd7bff9332e64ce81cbd7c667925b362'),('53973c1df00db65bbd9352725c742c65f80c19b2212aab0ace75de91d7f72cf9','5d8ff24165c9739416339213a65ac00fb09afea398b420cf2e2b0071190f252f'),('binary.count==5_004_628','binary.count==2_917_368'),('SIMD3<Float>(0.02217388478862708,0.05612849004241121,0.06480326668529614)','SIMD3<Float>(0.171441100722554,0.29613827078752575,0.3813260114221238)'),('lowClock:SIMD4(0.5019664769269617,0.847061083962765,0.6980432782313128,','lowClock:SIMD4(0.9137268125404129,0.866668659123583,0.8352965356023098,'),('highHeight:SIMD4(0.09412231523416364,0.082357421664284,0.1803978064860461,','highHeight:SIMD4(0.2627511990234358,0.42745702006025194,0.5960834594367269,'),('horizonDistance:SIMD4(0.1607843137254902,0.2627450980392157,0.2823529411764706,','horizonDistance:SIMD4(0.45098039215686275,0.5803921568627451,0.6509803921568628,')]:renderer=precise(renderer,a,b)
assert renderer.count('SIMD4(0.56,1.42,0.88,1.66)')==2
renderer=renderer.replace('SIMD4(0.56,1.42,0.88,1.66)','SIMD4(1.15,1.68,1.64,2.4899999999999998)').replace('SIMD4(0.67,1.13,0.77,1.66)','SIMD4(0.83,1.18,1.29,2.4899999999999998)').replace('SIMD4(0.94,0.76,0.82,1.66)','SIMD4(0.52,0.88,1.04,2.4899999999999998)').replace('foxRidges','pearlRidges')
# Product Bundle/Stage integration is an explicit later gate, not a fake owner.
lo=renderer.index('    /// Real bundle preflight:');hi=renderer.index('    func draw(',lo)
renderer=renderer[:lo]+renderer[hi:]
# Copy existing renderer math and culling components verbatim; extraction only
# excludes unrelated replay/asset consumers, never rewrites the code used.
math=(base/'NativeRendererMath.swift').read_text().split('// A deterministic monotonic presentation clock;')[0]
cull=(base/'CanyonSceneryData.swift').read_text().split('private struct CanyonManifest:')[0]
uniforms=(base/'CanyonScenery.swift').read_text().split('/// Static authored scenery;')[0]
assert 'static func chase' in math and 'struct CanyonBodyWindow' in cull and 'struct CanyonSceneryUniforms' in uniforms
new={'PearlRenderDomain.swift':domain,'PearlRuntimePackets.swift':packets,'PearlRuntimeSceneRenderer.swift':renderer,'ExactNativeRendererMath.swift':math,'ExactCanyonCulling.swift':cull,'ExactCanyonSceneryUniforms.swift':uniforms}
out.mkdir()
for n,s in new.items():(out/n).write_text(s)
assert {p.name:H(p.read_bytes())for p in base.iterdir()}==files
print('PEARL_PRIVATE_METAL_SOURCE_PROJECTION_PASS',json.dumps({n:H(s.encode())for n,s in new.items()},sort_keys=True))
