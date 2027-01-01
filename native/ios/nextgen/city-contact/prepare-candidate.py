"""Opt-in paired candidate only. Input sources remain untouched.
Usage: python3 prepare-candidate.py generatedTerrain.metal compiledTerrain.swift newDirectory
The parent integrator owns graph inclusion, shader manifest and builds."""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
EXPECTED_METAL="efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146"
EXPECTED_SWIFT="81586fbf952162059170d0a3d7b13e5d7a9aac3b006df1334dd9141d1c2f2914"
def exact(path,wanted):
    raw=Path(path).read_bytes()
    if hashlib.sha256(raw).hexdigest()!=wanted:
        raise ValueError(f"source drift {path}: regenerate audited overlay, do not apply blind")
    return raw.decode("utf-8")
def once(s,old,new):
    if s.count(old)!=1: raise ValueError(f"hook missing or ambiguous: {old}")
    return s.replace(old,new,1)
if len(sys.argv)!=4: raise SystemExit(__doc__)
metal=exact(sys.argv[1],EXPECTED_METAL)
swift=exact(sys.argv[2],EXPECTED_SWIFT)
out=Path(sys.argv[3])
metal=once(metal,'constant bool contextOuter [[function_constant(0)]];',
           (HERE/'CityGroundContact.metalh').read_text()+'\nconstant bool contextOuter [[function_constant(0)]];')
metal=once(metal,'fragment float4 cityTerrainContextFragment(constant float& targetHeight [[buffer(1)]],',
    'fragment float4 cityTerrainContextFragment(constant city_contact::Uniform& localContact [[buffer(2)]],constant float& targetHeight [[buffer(1)]],')
# This is original display-referred terrain color (EOTF below); preserve
# original emitted head/rear light layered afterwards, and original fog fate.
metal=once(metal,'    float2 delta=coord-srcUniform.lampOrigin.xy;',
    '''    // Visual-only local player contact on current terrain; original
    // roughness, road inlays, existing atlas and lamp code stay unmodified.
    color*=city_contact::visibility(v,localContact);
    float2 delta=coord-srcUniform.lampOrigin.xy;''')
swift=once(swift,'        let n=draw(input:p.input,clip:p.clip,material:p.material.vectors,staged:p.terrain,encoder:encoder,outer:outer)',
    '''        // Same immutable accepted source snapshot. Missing/solid support
        // is not a permission to paint the terrain below that separate surface.
        let s=p.source.sourceReadout.snapshot,b=s.pose.body,g=s.ground
        #if HIGHWAY_CITY_CONTACT_RECEIVER_CANDIDATE
        let contact=CityGroundContact.make(x:b.x,z:b.z,altitude:b.altitude,azimuth:b.azimuth,
            floor:g.y,gx:g.gx,gz:g.gz,isTerrain:g.kind == .terrain)
        #else
        let contact=CityGroundContact.Uniform.disabled // paired identity control
        #endif
        let n=draw(input:p.input,clip:p.clip,material:p.material.vectors,staged:p.terrain,encoder:encoder,outer:outer,contact:contact)''')
swift=once(swift,'staged:CityTerrainContextDrawPlan,encoder e:MTLRenderCommandEncoder,outer:Bool?)->Int {',
    'staged:CityTerrainContextDrawPlan,encoder e:MTLRenderCommandEncoder,outer:Bool?,contact:CityGroundContact.Uniform = .disabled)->Int {')
swift=once(swift,'        var h = Float(v.height); e.setFragmentBytes(&h,length:4,index:1)',
    '''        var h = Float(v.height); e.setFragmentBytes(&h,length:4,index:1)
        var localContact=contact
        e.setFragmentBytes(&localContact,length:32,index:2)''')
out.mkdir(parents=True,exist_ok=False)
(out/'CityTerrainContextCandidate.metal').write_text(metal)
(out/'CityTerrainContextMetal.swift').write_text(swift)
print("Candidate only; shaders and owner must be used together. Files:")
for p in sorted(out.iterdir()):print(p.name,hashlib.sha256(p.read_bytes()).hexdigest())
