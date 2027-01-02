#!/usr/bin/env python3
"""Translate only the two actual source special sky programs; exact source pins, explicit Metal texture bindings and GL screen coordinate conversion."""
from pathlib import Path
import hashlib,re,sys
source,base,out=map(Path,sys.argv[1:]);assert not out.exists();H=lambda b:hashlib.sha256(b).hexdigest()
def read(name,pin):
 p=source/(name.lower()+'-scene')/(name+'Sky.fragment.glsl');b=p.read_bytes();assert H(b)==pin;return b.decode()
def replace(s,a,b,n=1):assert s.count(a)==n,(a,s.count(a));return s.replace(a,b)
def common(s):
 s=re.sub(r'\bvec([234])\b',r'float\1',s);s=re.sub(r'\batan\(',r'atan2(',s);s=re.sub(r'\bmod\(',r'glmod(',s);s=s.replace('dFdx','dfdx').replace('dFdy','dfdy');return s
orb=read('Orbital','d6df0b25e4d17e6b4158817cf82edfb3a600ae9aa3bc89216547aa1f2a5513e5');orb=common(orb);orb=replace(orb,'varying float3 ray;','');orb=replace(orb,'uniform sampler2D earthAtlas;','');orb=replace(orb,'uniform float earthReady;','');orb=replace(orb,'float3 orbitalVoid(float3 ray)','float3 orbitalVoid(float3 ray,float2 pixel)');orb=replace(orb,'gl_FragCoord.xy','pixel');orb=replace(orb,'float4 orbitalSample(float2 uv)','float4 orbitalSample(float2 uv,texture2d<float> earthAtlas)');orb=replace(orb,'textureGrad(earthAtlas,uv,orbitGradient(dfdx(uv)),orbitGradient(dfdy(uv)))','earthAtlas.sample(earthSampler,uv,gradient2d(orbitGradient(dfdx(uv)),orbitGradient(dfdy(uv))))');orb=replace(orb,'float3 orbitalEarth(float3 ray)','float3 orbitalEarth(float3 ray,float2 pixel,texture2d<float> earthAtlas,float earthReady)');orb=replace(orb,'orbitalVoid(ray)','orbitalVoid(ray,pixel)',3);orb=replace(orb,'orbitalSample(orbitCoordinates(n))','orbitalSample(orbitCoordinates(n),earthAtlas)');orb=replace(orb,'orbitalSample(orbitCoordinates(high)+float2(.013,.005))','orbitalSample(orbitCoordinates(high)+float2(.013,.005),earthAtlas)');start=orb.index('void main(){');orb=orb[:start]+'''fragment float4 complexOrbitalSkyFragment(SkyOut in [[stage_in]],constant ComplexSceneU&u [[buffer(1)]],texture2d<float> earthAtlas [[texture(0)]]){
    return float4(srgbEOTF(orbitalEarth(normalize(in.ray),float2(in.position.x,u.screen.y-in.position.y),earthAtlas,u.stationFlags.w)),1.);
}
'''
ecl=read('Eclipse','0ae00ea43507ea1c4fecfae261596f0365b105d35bb23219df7817ab48cc918e');ecl=common(ecl);ecl=replace(ecl,'uniform sampler2D rough;','');ecl=replace(ecl,'varying float3 ray;','');ecl=replace(ecl,'const float tau=','constant float tau=');ecl=replace(ecl,'float3 cathedralNebula(float3 r,float az)','float3 cathedralNebula(float3 r,float az,texture2d<float> rough)');ecl=replace(ecl,'float3 cathedralMoon(float3 sky,float3 r,float3 pole,float radius,float3 tint,float2 offset)','float3 cathedralMoon(float3 sky,float3 r,float3 pole,float radius,float3 tint,float2 offset,texture2d<float> rough)');ecl=replace(ecl,'float3 cathedralGiant(float3 sky,float3 r)','float3 cathedralGiant(float3 sky,float3 r,texture2d<float> rough)');ecl=replace(ecl,'float3 cathedralSky(float3 r)','float3 cathedralSky(float3 r,texture2d<float> rough)');ecl=ecl.replace('texture2D(rough,','rough.sample(roughSampler,');ecl=replace(ecl,'mat2(.944,.330,-.330,.944)','float2x2(float2(.944,.330),float2(-.330,.944))');ecl=replace(ecl,'cathedralNebula(r,az)','cathedralNebula(r,az,rough)');ecl=replace(ecl,'float2(.24,.57));','float2(.24,.57),rough);');ecl=replace(ecl,'float2(.51,.89));','float2(.51,.89),rough);');ecl=replace(ecl,'cathedralGiant(sky,r)','cathedralGiant(sky,r,rough)');start=ecl.index('void main(){');ecl=ecl[:start]+'''fragment float4 complexEclipseSkyFragment(SkyOut in [[stage_in]],constant ComplexSceneU&u [[buffer(1)]],texture2d<float> rough [[texture(0)]]){
    return float4(srgbEOTF(cathedralSky(normalize(in.ray),rough)),1.);
}
'''
for block in [orb,ecl]:
 code=re.sub(r'//[^\n]*','',block)
 assert not re.search(r'\b(?:vec[234]|uniform|varying|texture2D|textureGrad|gl_FragCoord|gl_FragColor)\b',code)

s=base.read_text()+'\n// Actual Orbital special sky, earth atlas and analytical shell.\n'+orb+'\n// Actual Eclipse special sky, moons, ring occlusion and skyline.\n'+ecl;out.write_text(s);print('COMPLEX_ORIGINAL_SKY_METAL_SOURCE_PASS bytes='+str(len(s.encode()))+' SHA256='+H(s.encode()))
