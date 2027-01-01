#!/usr/bin/env python3
"""Independent reverse-token validation of source-only Metal candidate, no GPU claims."""
import re,hashlib,sys
from pathlib import Path
here=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1]) if len(sys.argv)>1 else Path('/tmp/hwy-city-reef91/source')
gl={k:(here/'captures'/f'{k}.glsl').read_text() for k in ('garden.vert','garden.frag','manta.vert','manta.frag')}
pins=['9ec9526d992e96ec193727bacf82bfbd6291d2f3b7966af13247cb9b832eb1a9','a2cef80931ab748ce78070f514329143be96c26f30731e33e1f4cbf4303440b1','0f97ecb4b9a18b008cf79eecd517faa84615d800a81089f5840aa29fdb20f7ba','fe67cf6ee552f543937e6c711c03a4252b35096baa8ae8de964bb24270825bf1']
assert [hashlib.sha256(s.encode()).hexdigest() for s in gl.values()]==pins
def body(s):
    return s.split('void main(){',1)[1].rsplit('}',1)[0]
def fn(s,marker):
    i=s.index(marker);j=s.index('}',i)
    return s[i:j+1]
def tokens(s):
    s=re.sub(r'//[^\n]*','',s);s=re.sub(r'/\*.*?\*/','',s,flags=re.S)
    s=re.sub(r'((?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?)f\b',r'\1',s)
    s=re.sub(r'\bfloat([234])\b',r'vec\1',s)
    return re.findall(r'\d+\.\d*|\.\d+|\w+|\S',s)
def section(s,name):
    return s.split('// BEGIN '+name,1)[1].split('// END '+name,1)[0]
def verify(s):
    count=0
    for name in ('garden vertex body','garden fragment body','manta vertex body','manta fragment body'):
        x=section(s,name)
        if 'vertex' in name:x=x.replace('float4 glPosition=','gl_Position=')
        else:
            x=x.replace('cross(dfdx(v),-dfdy(v))','cross(dFdx(v),dFdy(v))')
            x=x.replace('filteredSun(v,src,tideMap)','filteredSun(v)')
            x=x.replace('return sRGBTransferEOTF(','gl_FragColor=sRGBTransferEOTF(')
            x=x.replace(',src),1.f)', '),1.f)')
        key=name.split()[0]+('.vert' if 'vertex' in name else '.frag')
        assert tokens(x)==tokens(body(gl[key])),name
        count+=len(tokens(x))
    for name,marker in (('waterPattern','vec3 waterPattern('),('filteredSun','float filteredSun('),('fogCity','vec3 fogCity(')):
        # Actual Garden and Manta helpers must be source-identical.
        source1=fn(gl['garden.frag'],marker);source2=fn(gl['manta.frag'],marker)
        assert tokens(source1)==tokens(source2),name
        x=section(s,'original '+name)
        x=x.replace(',constant CityReefGardenUniform& src,texture2d<float> tideMap','').replace(',constant CityReefGardenUniform& src','')
        x=x.replace('tideMap.sample(reefGardenTideSampler,','texture2D(tideMap,')
        x=x.replace(',src,tideMap)',')').replace('src.eyeTide.w','tideTime')
        for o,n in [('src.reachStorm.x','reach'),('src.reachStorm.y','storm.z'),('src.hazeAbyss.xyz','haze'),('src.hazeAbyss.w','abyss')]:x=x.replace(o,n)
        assert tokens(x)==tokens(source1),name
        count+=len(tokens(x))
    # The only authorized changes outside shaders' recovered source bodies.
    for t in ['float4 tone=float4(in.tone),sonar=src.sonar;', 'float4 color=in.color;', 'uchar4 tone [[attribute(1)]];', 'float4 color [[attribute(1)]];', 'viewMatrix,glProjection;', 'device const float4x4* matrices [[buffer(2)]]', 'sampler reefGardenTideSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear)', 'texture2d<float> tideMap [[texture(0)]]', 'return float4(select(pow(c.rgb*.9478672986f+float3(.0521327014f),float3(2.4f)),c.rgb*.0773993808f,c.rgb<=float3(.04045f)),c.a);']:
        assert t in s,t
    assert s.count('out.position.z=.5f*(out.position.z+out.position.w);')==2
    assert s.count('texture2d<float> tideMap [[texture(0)]]')==2
    assert s.count('constant CityReefGardenUniform& src [[buffer(1)]]')==4
    return count
orig=(here/'CityReefGardenManta.metal').read_text()
count=verify(orig)
r187=(src/'node_modules/three/src/renderers/shaders/ShaderChunk/colorspace_pars_fragment.glsl.js').read_text()
assert 'value.rgb * 0.9478672986 + vec3( 0.0521327014 )' in r187 and 'vec3( 2.4 )' in r187 and 'value.rgb * 0.0773993808' in r187 and 'lessThanEqual( value.rgb, vec3( 0.04045 ) )' in r187
ocean=(src/'src/city/ocean.js').read_text()
for t in ('map.wrapT=map.wrapS=T.RepeatWrapping','map.minFilter=T.LinearMipmapLinearFilter','map.magFilter=T.LinearFilter','map.generateMipmaps=true'):
    assert t in ocean,t
mutants=[('cross(dfdx(v),-dfdy(v))','cross(dfdx(v),dfdy(v))'),('tone.rgb/255.f','tone.rgb'),('instanceMatrix[0].w*1.75f','instanceMatrix[0].w*1.7f'),('range-5.f','range-6.f'),('tideMap.sample(reefGardenTideSampler,','tideMap.read('),('sqrt(color.rgb)','color.rgb'),('uchar4 tone [[attribute(1)]]','float4 tone [[attribute(1)]]'),('.9478672986f','.9488f')]
for a,b in mutants:
    assert a in orig,a
    try:verify(orig.replace(a,b,1))
    except AssertionError:pass
    else:raise AssertionError(a)
print(f'GARDEN_MANTA_MSL_SOURCE_PASS originalBodies=4 helpers=3 matchedTokens={count} mutationNegatives={len(mutants)} exactR187EOTF=true sharedTideMip=true sha={hashlib.sha256(orig.encode()).hexdigest()} actualAppleGPU=false')
