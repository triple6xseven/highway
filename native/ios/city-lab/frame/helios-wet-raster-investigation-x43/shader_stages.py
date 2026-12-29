#!/usr/bin/env python3
"""Instrument the exact original GLSL and unchanged generated MSL raster.
Diagnostics only: return raw intermediate values, never modify production.
"""
from pathlib import Path
from hashlib import sha256
import sys
HERE=Path(__file__).resolve().parent
STAGES=['finalLinear','worldDist','roughWet','cityInk','localInk','laneAS','roadDerivatives','preMarks','postMarks','preCaustic','causticInputs','displayFog','worldDerivatives','laneShiftTrail','markTerms','surfaceFlags','textureGradients','markFootprint']

def glsl():
 p=HERE.parent/'terrain/fixtures/TerrainFragment.glsl';b=p.read_bytes();assert sha256(b).hexdigest()=='122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d';s=b.decode()
 def edit(a,b):
  nonlocal s;assert s.count(a)==1,a;s=s.replace(a,b)
 edit('  void main(){','''  uniform int diagStage;
  void main(){
    vec4 diagAA=vec4(0.),diagBefore=vec4(0.),diagAfter=vec4(0.),diagWetBase=vec4(0.),diagWet=vec4(0.),diagTerms=vec4(0.),diagFlags=vec4(0.),diagFootprint=vec4(0.);
    vec4 diagWorldGrad=vec4(abs(dFdx(v.x)),abs(dFdy(v.x)),abs(dFdx(v.z)),abs(dFdy(v.z)));
''')
 edit('      float da=fwidth(a);','''      diagBefore=vec4(color,markings);
      diagFlags=vec4(road,yard,court,markings);
      float da=fwidth(a);''')
 edit('      float crossAA=.001+.62*fwidth(max(lane.x,lane.y));','''      float crossAA=.001+.62*fwidth(max(lane.x,lane.y));
      diagAA=vec4(da,ds,acrossAA,crossAA);
      diagFootprint=vec4(aa,repeatAA,fwidth(s),fwidth(max(lane.x,lane.y)));
      diagTerms=vec4(edgeInk(a-10.32,.095,aa),edgeInk(a-9.69,.105,aa),edgeInk(a-.166,.058,aa),dashInk(s,11.,2.15,ds));''')
 edit('    if(court>.0){','    diagAfter=vec4(color,1.);\n    if(court>.0){')
 edit('    if(submerged>.15&&abyss<shoreHandoff){','    diagWetBase=vec4(color,1.);diagWet=vec4(0.,0.,0.,glow);\n    if(submerged>.15&&abyss<shoreHandoff){')
 edit('      color+=vec3(.19,.89,1.)*shallow*pow(submerged,2.)*(.25*exp(-caustic*6.)+.059*glow);','      diagWet=vec4(wave,caustic,shallow,glow);\n      color+=vec3(.19,.89,1.)*shallow*pow(submerged,2.)*(.25*exp(-caustic*6.)+.059*glow);')
 final='sRGBTransferEOTF(vec4(veil(fogCity(color,dist),dist,v),1.))'
 vals=[final,'vec4(v,dist)','vec4(n,wet)','lighting','localInk','vec4(lane,a,s)','diagAA','diagBefore','diagAfter','diagWetBase','diagWet','vec4(veil(fogCity(color,dist),dist,v),1.)','diagWorldGrad','vec4(laneShift,float(hasDistrictFinish),trailMark)','diagTerms','diagFlags','vec4(length(dFdx(coord/30.)),length(dFdy(coord/30.)),length(dFdx(coord/vec2(80.,160.))),length(dFdy(coord/vec2(80.,160.))))','diagFootprint']
 edit('    gl_FragColor='+final+';', '\n'.join('    '+('if' if i==0 else 'else if')+'(diagStage=='+str(i)+')gl_FragColor='+v+';' for i,v in enumerate(vals))+'\n    else gl_FragColor=vec4(-1.);')
 return s

def metal(path):
 b=Path(path).read_bytes();assert sha256(b).hexdigest()=='efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146';s=b.decode()
 def edit(a,b):
  nonlocal s;assert s.count(a)==1,a;s=s.replace(a,b)
 edit('fragment float4 cityTerrainContextFragment(constant float& targetHeight [[buffer(1)]],','fragment float4 cityTerrainContextFragment(constant uint& diagStage [[buffer(2)]],constant float& targetHeight [[buffer(1)]],')
 edit('    float3 v=stageIn.world;','''    float3 v=stageIn.world;
    float4 diagAA=float4(0.f),diagBefore=float4(0.f),diagAfter=float4(0.f),diagWetBase=float4(0.f),diagWet=float4(0.f),diagTerms=float4(0.f),diagFlags=float4(0.f),diagFootprint=float4(0.f);
    float4 diagWorldGrad=float4(abs(dfdx(v.x)),abs(dfdy(v.x)),abs(dfdx(v.z)),abs(dfdy(v.z)));''')
 edit('      float da=fwidth(a);','''      diagBefore=float4(color,markings);
      diagFlags=float4(road,yard,court,markings);
      float da=fwidth(a);''')
 edit('      float crossAA=.001f+.62f*fwidth(max(lane.x,lane.y));','''      float crossAA=.001f+.62f*fwidth(max(lane.x,lane.y));
      diagAA=float4(da,ds,acrossAA,crossAA);
      diagFootprint=float4(aa,repeatAA,fwidth(s),fwidth(max(lane.x,lane.y)));
      diagTerms=float4(edgeInk(a-10.32f,.095f,aa),edgeInk(a-9.69f,.105f,aa),edgeInk(a-.166f,.058f,aa),dashInk(s,11.f,2.15f,ds));''')
 edit('    if(court>.0f){','    diagAfter=float4(color,1.f);\n    if(court>.0f){')
 edit('    if(srcUniform.time.z>.15f&&srcUniform.time.w<shoreHandoff){','    diagWetBase=float4(color,1.f);diagWet=float4(0.f,0.f,0.f,glow);\n    if(srcUniform.time.z>.15f&&srcUniform.time.w<shoreHandoff){')
 edit('      color+=float3(.19f,.89f,1.f)*shallow*pow(srcUniform.time.z,2.f)*(.25f*exp(-caustic*6.f)+.059f*glow);','      diagWet=float4(wave,caustic,shallow,glow);\n      color+=float3(.19f,.89f,1.f)*shallow*pow(srcUniform.time.z,2.f)*(.25f*exp(-caustic*6.f)+.059f*glow);')
 final='citySRGBToLinear(float4(veil(fogCity(color,dist,srcUniform),dist,v,srcUniform),1.f))'
 vals=[final,'float4(v,dist)','float4(n,wet)','lighting','localInk','float4(lane,a,s)','diagAA','diagBefore','diagAfter','diagWetBase','diagWet','float4(veil(fogCity(color,dist,srcUniform),dist,v,srcUniform),1.f)','diagWorldGrad','float4(laneShift,float(hasDistrictFinish),trailMark)','diagTerms','diagFlags','float4(length(dfdx(coord/30.f)),length(dfdy(coord/30.f)),length(dfdx(coord/float2(80.f,160.f))),length(dfdy(coord/float2(80.f,160.f))))','diagFootprint']
 edit('    return '+final+';', '\n'.join('    if(diagStage=='+str(i)+')return '+v+';' for i,v in enumerate(vals))+'\n    return float4(-1.f);')
 return s

if __name__=='__main__':
 if len(sys.argv)==4:
  assert sys.argv[1]=='--metal';p=Path(sys.argv[3]);p.write_text(metal(sys.argv[2]));print('X43_METAL_STAGES',len(STAGES),sha256(p.read_bytes()).hexdigest())
 else:
  p=Path(sys.argv[1]);p.write_text(glsl());print('X43_GLSL_STAGES',len(STAGES),sha256(p.read_bytes()).hexdigest())
