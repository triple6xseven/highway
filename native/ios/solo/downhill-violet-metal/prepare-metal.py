#!/usr/bin/env python3
"""Private genuine Violet environment projection. Existing product source is not rewritten."""
from pathlib import Path
import hashlib,json,sys
assert __debug__
base,scene,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes())for p in base.iterdir()if p.is_file()and not p.is_symlink()and p.suffix=='.swift'}
assert len(files)==len(list(base.iterdir()))==443 and H(C(files))=='2f8fdc2845c85de4d01c641d1b1312dfd40b0a13c600dd7b84027303738e4a8a'
receipt=json.loads((scene/'scene-receipt.json').read_bytes());assert receipt['route']['id']=='ridge4' and receipt['route']['index']==4 and receipt['priorCanyonBytesEqual'] and not receipt['actualGPU']
for n,k,h in [('VioletFullScenery.json','sceneryManifestSHA','1203cde34f49b7f010f204345f26edf6b6a7f63c765c79f40b96ac435e8865ad'),('VioletFullScenery.bin','sceneryBinarySHA','d6c5e4475dfc6c5feeb58f0c25daba1cdddd17802f0105634f9c842e5ae3f3a0'),('VioletSourceAppearance.json','appearanceSHA','fa410af4629c7c348d4628f5c4f519092694a4e4771a80fb13d8874ef88af9cf')]:assert H((scene/n).read_bytes())==receipt[k]==h

def precise(s,a,b):
 assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
def nominal(s):return s.replace('HIGHWAY_NATIVE_PEARL','HIGHWAY_NATIVE_VIOLET').replace('Pearl','Violet').replace('pearl','violet').replace('ridge3','ridge4')
domain=nominal((base/'PearlRenderDomain.swift').read_text());domain=precise(domain,'route.index==3','route.index==4')
packets=nominal((base/'PearlRuntimePackets.swift').read_text())
lo=packets.index('    static func make(state:');hi=packets.index('    static func validate',lo)
# Actual committed native ride values feed the independent offscreen witness;
# no false GroundedRideFrameState, forged UI lease or product Stage is made.
method='''    static func make(ride:GroundedVioletRide,route:VioletPassRoute)throws->Self {
        let snapshot=ride.snapshot,q=snapshot.ground,h=snapshot.history,s=q.suspension,m=q.motion
        guard ride.routeID==route.id,q.vehicleID==31,q.handling=="sport",q.tick==h.ticks,h.ticks>0,
              snapshot.crest?.airborne==false,snapshot.crest?.airY==0,s.tumbleRoll==0,s.tumblePitch==0,s.bankRate==0,h.reverseSpeed==0 else{throw VioletRuntimePacketError.badPacket}
        let point=try ride.worldPoint(),heading=try route.heading(at:m.s),grade=try route.grade(at:m.s)
        let f=Self(routeID:route.id,routeIndex:route.index,layout:route.layout,direction:route.direction,vehicleID:q.vehicleID,committedTick:q.tick,
            station:m.s,lateral:m.x,relativeYaw:m.yaw,worldYaw:atan2(sin(heading+m.yaw),cos(heading+m.yaw)),heading:heading,grade:grade,time:h.time,brake:q.assists.brake,roll:s.roll,pitch:s.pitch,deflection:s.deflection,world:point,hits:h.hits,airY:0,airPitch:s.airPitch,rigidRoll:0,airborne:false,backing:false)
        try validate(f,route:route);return f
    }
'''
packets=packets[:lo]+method+packets[hi:]
renderer=nominal((base/'PearlRuntimeSceneRenderer.swift').read_text()).replace('HWPEARL2','HWVIOLT2')
renderer=precise(renderer,'route.index==3','route.index==4')
for a,b in [
 ('6abfb46441e81de86b9998f91e6245899a98b8a0d9f50b09833bc7a24f96dd8a','1203cde34f49b7f010f204345f26edf6b6a7f63c765c79f40b96ac435e8865ad'),
 ('4dd8ba2e49669a3b8ebfaf100caa7eb7fd7bff9332e64ce81cbd7c667925b362','d6c5e4475dfc6c5feeb58f0c25daba1cdddd17802f0105634f9c842e5ae3f3a0'),
 ('5d8ff24165c9739416339213a65ac00fb09afea398b420cf2e2b0071190f252f','fa410af4629c7c348d4628f5c4f519092694a4e4771a80fb13d8874ef88af9cf'),
 ('binary.count==2_917_368','binary.count==2_851_528'),
 ('SIMD3<Float>(0.171441100722554,0.29613827078752575,0.3813260114221238)','SIMD3<Float>(0.06480326668529614,0.014443843592229466,0.11953842797895521)'),
 ('lowClock:SIMD4(0.9137268125404129,0.866668659123583,0.8352965356023098,','lowClock:SIMD4(0.705886331657017,0.23530011122649358,0.9999999999999999,'),
 ('highHeight:SIMD4(0.2627511990234358,0.42745702006025194,0.5960834594367269,','highHeight:SIMD4(0.050984288964865475,0.0156862745088,0.1058871939374596,'),
 ('horizonDistance:SIMD4(0.45098039215686275,0.5803921568627451,0.6509803921568628,','horizonDistance:SIMD4(0.2823529411764706,0.12549019607843137,0.3803921568627451,')]:
 renderer=precise(renderer,a,b)
tint='SIMD4(0.5225137597032146,0.17380823694553937,0.7496484143024886,3.32)'
assert renderer.count('SIMD4(1.15,1.68,1.64,2.4899999999999998)')==2
renderer=renderer.replace('SIMD4(1.15,1.68,1.64,2.4899999999999998)',tint).replace('SIMD4(0.83,1.18,1.29,2.4899999999999998)',tint).replace('SIMD4(0.52,0.88,1.04,2.4899999999999998)',tint).replace('Three source per-layer violetRidges scene-linear multipliers.','Original route4 common ridge tint and +3.32 rotation, all three layers.')
# Product Bundle/Stage integration is an explicit later gate, not a fake owner.
lo=renderer.index('    /// Real bundle preflight:');hi=renderer.index('    func draw(',lo)
renderer=renderer[:lo]+renderer[hi:]
# Copy existing renderer math and culling components verbatim; extraction only
# excludes unrelated replay/asset consumers, never rewrites the code used.
math=(base/'NativeRendererMath.swift').read_text().split('// A deterministic monotonic presentation clock;')[0]
cull=(base/'CanyonSceneryData.swift').read_text().split('private struct CanyonManifest:')[0]
uniforms=(base/'CanyonScenery.swift').read_text().split('/// Static authored scenery;')[0]
assert 'static func chase' in math and 'struct CanyonBodyWindow' in cull and 'struct CanyonSceneryUniforms' in uniforms
new={'VioletRenderDomain.swift':domain,'VioletRuntimePackets.swift':packets,'VioletRuntimeSceneRenderer.swift':renderer,'ExactNativeRendererMath.swift':math,'ExactCanyonCulling.swift':cull,'ExactCanyonSceneryUniforms.swift':uniforms}
out.mkdir()
for n,s in new.items():(out/n).write_text(s)
assert {p.name:H(p.read_bytes())for p in base.iterdir()}==files
print('VIOLET_PRIVATE_METAL_SOURCE_PROJECTION_PASS',json.dumps({n:H(s.encode())for n,s in new.items()},sort_keys=True))
