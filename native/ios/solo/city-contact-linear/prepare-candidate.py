#!/usr/bin/env python3
"""Original pinned terrain diffuse-only, linear contact candidate.
No existing input modified. Usage:
prepare-candidate.py ORIGINAL_MSL ORIGINAL_SWIFT ORIGINAL_ENVELOPE_MSL NEW_DIR
"""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
def sha(x):return hashlib.sha256(x).hexdigest()
def pinned(p,expected):
 b=Path(p).read_bytes()
 if sha(b)!=expected:raise ValueError(f'input drift: {p}')
 return b.decode()
def once(s,a,b):
 if s.count(a)!=1:raise ValueError(f'expected unique unchanged hook: {a}')
 return s.replace(a,b,1)
if len(sys.argv)!=5:raise SystemExit(__doc__)
metal_path,swift_path,envelope_path,out=map(Path,sys.argv[1:])
metal=pinned(metal_path,'efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146')
swift=pinned(swift_path,'81586fbf952162059170d0a3d7b13e5d7a9aac3b006df1334dd9141d1c2f2914')
env=envelope_path.read_text()
assert 'float2 e=max(local-float2(.83f,1.93f),0.f);' in env
# Exact original radius/profile remains untouched; only the receiver changes.
assert hashlib.sha256(env.encode()).hexdigest()=='311d8f66633296b6cf0a5b314e1d4e6f09a4946416fcbe0ee69e8302acaa5cca'
m=once(metal,'constant bool contextOuter [[function_constant(0)]];',env+'\n'+(HERE/'CityGroundAmbientReceiver.metalh').read_text()+'\nconstant bool contextOuter [[function_constant(0)]];')
m=once(m,'fragment float4 cityTerrainContextFragment(constant float& targetHeight [[buffer(1)]],','fragment float4 cityTerrainContextFragment(constant city_contact::Uniform& localContact [[buffer(2)]],constant float& targetHeight [[buffer(1)]],')
# Compute once; unsupported/airborne source is disabled by the CPU.
# Submerged/water finish excluded from this clear-ground candidate. No
# transparent layer or air shader owner is touched. Do not edit derivatives.
m=once(m,'    float phase=cityMod(p.x+edge+area,span)-edge;','''    const float contactVisibility=srcUniform.time.w>.006f ? 1.f : city_contact::visibility(v,localContact);
    float phase=cityMod(p.x+edge+area,span)-edge;''')
hooks=[
 ('stone=srcUniform.groundTint.xyz*(.27f+.29f*n.g+.21f*wet+.21f*fleck);',
  'stone=city_ambient::attenuateDiffuse(srcUniform.groundTint.xyz*(.27f+.29f*n.g+.21f*wet+.21f*fleck),contactVisibility);'),
 ('float3 soil=mix(float3(.066f,.043f,.15f),srcUniform.accent.xyz*.35f,n.b*n.b);',
  'float3 soil=city_ambient::attenuateDiffuse(mix(float3(.066f,.043f,.15f),srcUniform.accent.xyz*.35f,n.b*n.b),contactVisibility);'),
 ('stone=mix(stone,srcUniform.haze.xyz*.52f+.21f*fleck,curb*.7f);',
  'stone=mix(stone,city_ambient::attenuateDiffuse(srcUniform.haze.xyz*.52f+.21f*fleck,contactVisibility),curb*.7f);'),
 ('float3 slab=srcUniform.groundTint.xyz*(.57f+.24f*fleck)+.16f*srcUniform.haze.xyz+.041f*glow;',
  'float3 slab=city_ambient::attenuateDiffuse(srcUniform.groundTint.xyz*(.57f+.24f*fleck)+.16f*srcUniform.haze.xyz,contactVisibility)+.041f*glow;'),
 ('slab=mix(slab,float3(.039f,.042f,.082f)+.24f*stripe(s,.091f,.014f),gutter);',
  'slab=mix(slab,city_ambient::attenuateDiffuse(float3(.039f,.042f,.082f),contactVisibility)+.24f*stripe(s,.091f,.014f),gutter);'),
 ('float3 landscape=bed*(.48f+.85f*wet)+localHue*(.17f*glow+.26f*smoothstep(.71f,.91f,n.b));',
  'float3 landscape=city_ambient::attenuateDiffuse(bed*(.48f+.85f*wet),contactVisibility)+localHue*(.17f*glow+.26f*smoothstep(.71f,.91f,n.b));'),
 ('float3 mineral=soil*(.56f+.54f*n.r+.29f*n.b)+.15f*ink*pocketCover;',
  'float3 mineral=city_ambient::attenuateDiffuse(soil*(.56f+.54f*n.r+.29f*n.b),contactVisibility)+.15f*ink*pocketCover;'),
 ('asphalt+=.16f*fleck+.13f*wet+.04f*n.g;',
  '''asphalt+=.16f*fleck+.13f*wet+.04f*n.g;
        // Only aggregate/base ambient. Original sky reflectance, wet
        // mirror, neon/lamp terms and painted/emissive guidance follow.
        asphalt=city_ambient::attenuateDiffuse(asphalt,contactVisibility);'''),
 ('float3 path=rock*(.43f+.75f*n.r+.36f*n.g+.25f*grooves);',
  'float3 path=city_ambient::attenuateDiffuse(rock*(.43f+.75f*n.r+.36f*n.g+.25f*grooves),contactVisibility);'),
 ('float3 cinder=mix(float3(.105f,.078f,.092f),float3(.30f,.135f,.088f),n.r);',
  'float3 cinder=city_ambient::attenuateDiffuse(mix(float3(.105f,.078f,.092f),float3(.30f,.135f,.088f),n.r),contactVisibility);'),
 ('float3 washed=mix(float3(.173f,.118f,.218f),float3(.28f,.225f,.32f),n.g);',
  'float3 washed=city_ambient::attenuateDiffuse(mix(float3(.173f,.118f,.218f),float3(.28f,.225f,.32f),n.g),contactVisibility);'),
 ('float3 sand=mix(float3(.328f,.206f,.175f),float3(.56f,.39f,.272f),n.r);',
  'float3 sand=city_ambient::attenuateDiffuse(mix(float3(.328f,.206f,.175f),float3(.56f,.39f,.272f),n.r),contactVisibility);'),
 ('float3 pavement=float3(.044f,.018f,.112f)+.033f*fleck+float3(.045f,.018f,.09f)*glow;',
  'float3 pavement=city_ambient::attenuateDiffuse(float3(.044f,.018f,.112f)+.033f*fleck,contactVisibility)+float3(.045f,.018f,.09f)*glow;'),
]
for a,b in hooks:m=once(m,a,b)
# Existing original source additive/multiplied terms, fog, actual geometry,
# textures, all derivative calls and all emissive/air/marking operations stay
# byte-preserved: inverse exact hooks reconstructs original shader.
r=m
for a,b in reversed(hooks):r=once(r,b,a)
r=once(r,'''    const float contactVisibility=srcUniform.time.w>.006f ? 1.f : city_contact::visibility(v,localContact);
    float phase=cityMod(p.x+edge+area,span)-edge;''','    float phase=cityMod(p.x+edge+area,span)-edge;')
r=once(r,'fragment float4 cityTerrainContextFragment(constant city_contact::Uniform& localContact [[buffer(2)]],constant float& targetHeight [[buffer(1)]],','fragment float4 cityTerrainContextFragment(constant float& targetHeight [[buffer(1)]],')
r=once(r,env+'\n'+(HERE/'CityGroundAmbientReceiver.metalh').read_text()+'\nconstant bool contextOuter [[function_constant(0)]];','constant bool contextOuter [[function_constant(0)]];')
assert r==metal, 'untouched original source cannot be exactly reconstructed'
assert 'color*=city_contact::visibility' not in m
s=once(swift,'        let n=draw(input:p.input,clip:p.clip,material:p.material.vectors,staged:p.terrain,encoder:encoder,outer:outer)','''        let s=p.source.sourceReadout.snapshot,b=s.pose.body,g=s.ground
        #if HIGHWAY_CITY_CONTACT_RECEIVER_CANDIDATE
        let contact=CityGroundAmbientReceiver.make(x:b.x,z:b.z,altitude:b.altitude,azimuth:b.azimuth,
            floor:g.y,gx:g.gx,gz:g.gz,isTerrain:g.kind == .terrain,airborne:b.airborne)
        #else
        let contact=CityGroundContact.Uniform.disabled // paired identity control
        #endif
        let n=draw(input:p.input,clip:p.clip,material:p.material.vectors,staged:p.terrain,encoder:encoder,outer:outer,contact:contact)''')
s=once(s,'staged:CityTerrainContextDrawPlan,encoder e:MTLRenderCommandEncoder,outer:Bool?)->Int {','staged:CityTerrainContextDrawPlan,encoder e:MTLRenderCommandEncoder,outer:Bool?,contact:CityGroundContact.Uniform = .disabled)->Int {')
s=once(s,'        var h = Float(v.height); e.setFragmentBytes(&h,length:4,index:1)','''        var h = Float(v.height); e.setFragmentBytes(&h,length:4,index:1)
        var localContact=contact
        e.setFragmentBytes(&localContact,length:32,index:2)''')
out.mkdir(exist_ok=False,parents=True)
(out/'CityTerrainContextCandidate.metal').write_text(m)
(out/'CityTerrainContextMetal.swift').write_text(s)
(out/'CityGroundAmbientReceiver.swift').write_bytes((HERE/'CityGroundAmbientReceiver.swift').read_bytes())
# Exact original source untouched, no baseline replacement, no new texture.
print('CONTACT_AMBIENT_SOURCE_PLAN_PASS hooks='+str(len(hooks))+' originalReconstructionExact=true originalLampAndMarkingTermsExact=true derivativesUnchanged=true noGPU=true')
for p in sorted(out.iterdir()):print(p.name,sha(p.read_bytes()))
