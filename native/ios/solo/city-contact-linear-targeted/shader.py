"""Private diagnostics: instrument exact authored road-strip and lamp additive terms.
The original and candidate lit shaders are unchanged by this module.
"""
from pathlib import Path
import hashlib,sys,subprocess,importlib.util
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
BASE='efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146'
LINEAR='996093d2f2b0526b7c1871c79ad295884181aa1b737270c18839dccd10848a6f'
def sha(b):return hashlib.sha256(b).hexdigest()
def pinned(p,h):
 b=Path(p).read_bytes();assert sha(b)==h,p;return b.decode()
def once(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
# Raw, pre-composite authored RGB additions. This is diagnostic evidence of
# the actual original terms, not final emitted radiance or a PBR channel.
# Identical source expressions, evaluated once per real fragment.
TERMS=[
 ('asphalt','neon*lamp*(.4f+.49f*n.g)'),
 ('color','(float3(1.f,.017f,.38f)*ink.g+float3(.024f,.63f,.94f)*ink.b)*(.18f+.43f*pools+.15f*fleck)'),
 ('color','edgeInk(a-10.32f,.095f,aa)*neon*markings*1.1f'),
 ('color','edgeInk(a-9.69f,.105f,aa)*float3(.66f,.83f,.97f)*markings'),
 ('color','neon*edgeInk(a-10.f,.15f,aa)*dashInk(s,3.2f,.43f,ds)*markings'),
 ('color','neon*edgeInk(a-10.87f,.13f,aa)*dashInk(s,6.4f,.74f,ds)*markings'),
 ('color','edgeInk(a-5.f,.077f,aa)*dashInk(s,11.f,2.15f,ds)*float3(.62f,.67f,.91f)*markings*guide'),
 ('color','edgeInk(a-.166f,.058f,aa)*float3(1.f,.72f,.23f)*markings*guide'),
 ('color','float3(.59f,.62f,.65f)*edgeInk(crossDist,1.62f,crossAA)*dashInk(across,1.3f,.34f,acrossAA)*road*(1.f-yard)'),
 ('pavement','gold*(trim+.68f*line(chain,.074f))*.87f'),
 ('pavement','mix(gold,cool,.46f+.38f*cos(.11f*srcUniform.time.x-z*.11f))*emblem*(.55f+1.8f*srcUniform.effects.z)'),
 ('color','court*cool*(.56f*line(radius-45.f,.113f)+.33f*line(radius-42.f,.061f)+.74f*line(radius-73.f,.181f))'),
 ('color','court*gold*line(radius-44.f,.06f)'),
 ('color','float3(1.f,.55f,.144f)*lighting.a*(.175f+.4f*pools+.16f*wet+.25f*shine)*(1.f+.33f*srcUniform.storm.y)'),
 ('color','float3(.78f,.93f,1.f)*exp(-.073f*front-abs(side-.72f)/max(.4f,.1f*front+.32f))*smoothstep(1.f,3.f,front)*(.29f+.29f*srcUniform.atmosphere.z)*exp(-srcUniform.effects.y)'),
 ('color','rearLight(coord,fleck,wet,srcUniform.carEye.x,srcUniform.effects.y,srcUniform)'),
]
# Marker uses independent A / E sentinel bytes. A final same-scene pixel
# showing both prescribed sentinels is directly visible terrain evidence,
# complemented by exact depth unprojection; overpainted pixels unattributed.
def diagnostic(s,env,linear):
 old=s
 if not linear:
  s=once(s,'constant bool contextOuter [[function_constant(0)]];',env+'\nconstant bool contextOuter [[function_constant(0)]];')
  s=once(s,'fragment float4 cityTerrainContextFragment(constant float& targetHeight [[buffer(1)]],','fragment float4 cityTerrainContextFragment(constant city_contact::Uniform& localContact [[buffer(2)]],constant float& targetHeight [[buffer(1)]],')
 s=once(s,'constant bool contextOuter [[function_constant(0)]];', '''// Independent diagnostic sum of original selected additive RGB terms.
inline float3 contactDiagnosticTerm(float3 v,thread float3& sum){sum+=v;return v;}
constant bool contextOuter [[function_constant(0)]];''')
 s=once(s,'fragment float4 cityTerrainContextFragment(constant city_contact::Uniform& localContact [[buffer(2)]],','fragment float4 cityTerrainContextFragment(constant uint& diagnosticMode [[buffer(3)]],constant city_contact::Uniform& localContact [[buffer(2)]],')
 s=once(s,'    float3 color=float3(0.f);','    float3 diagnosticEmission=float3(0.f);\n    float3 color=float3(0.f);')
 for lhs,rhs in TERMS:s=once(s,lhs+'+='+rhs+';',lhs+'+=contactDiagnosticTerm('+rhs+',diagnosticEmission);')
 # Independent A/E sentinel. G holds rounded visibility byte and the old
 # shader is never made darker to perform its diagnostic.
 red,blue=(173,219) if linear else (41,201)
 diag=f'''    if(diagnosticMode==0u){{
        float vis=srcUniform.time.w>.006f ? 1.f : city_contact::visibility(v,localContact);
        float q=round(clamp(vis,0.f,1.f)*255.f)/255.f;
        return float4(citySRGBChannel({red}.f/255.f),citySRGBChannel(q),citySRGBChannel({blue}.f/255.f),1.f);
    }}
    // Encode actual Float32 sum, all 32 bits, into BGRA8/sRGB. The
    // separate marker pass plus identical scene depth identifies pixels
    // where later alpha blending cannot hide/alter the terrain payload.
    uint bits=as_type<uint>(diagnosticEmission[min(2u,diagnosticMode-1u)]);
    return float4(citySRGBChannel(float(bits&255u)/255.f),citySRGBChannel(float((bits>>8u)&255u)/255.f),citySRGBChannel(float((bits>>16u)&255u)/255.f),float((bits>>24u)&255u)/255.f);'''
 s=once(s,'    return citySRGBToLinear(float4(veil(fogCity(color,dist,srcUniform),dist,v,srcUniform),1.f));',diag)
 return s

def prepare(repo,owner,graph,original_msl,merged_buildings,out):
 solo=repo/'native/ios/solo';contact=repo/'native/ios/nextgen/city-contact';linear=solo/'city-contact-linear'
 old=pinned(original_msl,BASE)
 terrain=graph/'CityTerrainContextMetal.swift'
 pinned(terrain,'81586fbf952162059170d0a3d7b13e5d7a9aac3b006df1334dd9141d1c2f2914')
 env=pinned(contact/'CityGroundContact.metalh','311d8f66633296b6cf0a5b314e1d4e6f09a4946416fcbe0ee69e8302acaa5cca')
 generated=out/'contact-linear'
 subprocess.run([sys.executable,str(linear/'prepare-candidate.py'),str(original_msl),str(terrain),str(contact/'CityGroundContact.metalh'),str(generated)],check=True)
 candidate=generated/'CityTerrainContextCandidate.metal';new=pinned(candidate,LINEAR)
 ownerText=pinned(generated/'CityTerrainContextMetal.swift','1601e49582c31c9fb6cdcd870374a8cf9cea08a06e364a32d69ba87cabfb332c')
 ownerText=once(ownerText,'''        #if HIGHWAY_CITY_CONTACT_RECEIVER_CANDIDATE
        let contact=CityGroundAmbientReceiver.make(x:b.x,z:b.z,altitude:b.altitude,azimuth:b.azimuth,
            floor:g.y,gx:g.gx,gz:g.gz,isTerrain:g.kind == .terrain,airborne:b.airborne)
        #else
        let contact=CityGroundContact.Uniform.disabled // paired identity control
        #endif''','''        let contact=CityContactTargetSwitch.enabled ? CityGroundAmbientReceiver.make(x:b.x,z:b.z,altitude:b.altitude,azimuth:b.azimuth,
            floor:g.y,gx:g.gx,gz:g.gz,isTerrain:g.kind == .terrain,airborne:b.airborne) : .disabled''')
 ownerText=once(ownerText,'''        var localContact=contact
        e.setFragmentBytes(&localContact,length:32,index:2)''','''        if CityContactTargetSwitch.bindContact {
            var localContact=contact
            e.setFragmentBytes(&localContact,length:32,index:2)
        }
        if let value=CityContactTargetSwitch.diagnosticMode {
            var mode=value
            e.setFragmentBytes(&mode,length:4,index:3)
        }''')
 ownerText+='''\n// Disposable @MainActor test bridge only. Shipping owner unchanged.
@MainActor enum CityContactTargetSwitch {
    static var bindContact=false,enabled=false
    static var diagnosticMode:UInt32?=nil
}\n'''
 privateOwner=generated/'CityTerrainContextMetal.swift';privateOwner.write_text(ownerText)
 # Reuse actual old Buildings tag diagnostic exactly; never apply gradient
 # or modify baseline facade lit source in this test.
 oldBuilding=Path(merged_buildings).read_text()
 oldBuilding=once(oldBuilding,'return float4(x34EOTF(lit.x),x34EOTF(lit.y),x34EOTF(lit.z),1.f);','return float4(x34EOTF(169.f/255.f),x34EOTF(kind/255.f),x34EOTF(231.f/255.f),1.f);')
 outputs={'TerrainContactLinear':candidate}
 for name,text in [('TerrainEmissionOriginal',diagnostic(old,env,False)),('TerrainEmissionLinear',diagnostic(new,env,True)),('BuildingsTagOriginal',oldBuilding)]:
  p=generated/(name+'.metal');p.write_text(text);outputs[name]=p
 assert sha(outputs['BuildingsTagOriginal'].read_bytes())=='6283f66dfb48eba0b71ccd3c02b4020923132efc108e6d0a8c5e273397fd3e2f'
 print('CONTACT_TARGET_SHADER_PLAN terms='+str(len(TERMS))+' candidateExact='+LINEAR+' stockUnchanged=true',flush=True)
 for name,p in outputs.items():print(name,sha(p.read_bytes()),flush=True)
 return {n:[p] for n,p in outputs.items()},privateOwner,[contact/'CityGroundContact.swift',generated/'CityGroundAmbientReceiver.swift']
