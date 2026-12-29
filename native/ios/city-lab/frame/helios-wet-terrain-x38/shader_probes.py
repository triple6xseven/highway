"""Pinned source extraction and fixed-LOD probe programs. No production edit."""
import hashlib,re,subprocess,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
def sha(x):return hashlib.sha256(x).hexdigest()
SOURCE=HERE.parent/'terrain/fixtures/TerrainFragment.glsl'
METAL=HERE.parent/'terrain/metal/CityStockTerrain.metal'
g=SOURCE.read_text();m=METAL.read_text()
assert sha(g.encode())=='122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d'
assert sha(m.encode())=='a2cd7f420783a390c9295fea3cf5fd5f1a32766059843ec735e224c8b97cdc11'
def between(s,a,b):
    start=s.index(a);return s[start:s.index(b,start+len(a))]
def statements(s,isMetal):
    ns='float3 n=rough.sample(terrainMipSampler,coord/30.f).rgb;' if isMetal else 'vec3 n=texture2D(rough,coord/30.).rgb;'
    x=between(s,ns,'    vec4 lighting=' if not isMetal else '    float4 lighting=')
    b=between(s,'        asphalt=mix(float3(.096f' if isMetal else '        asphalt=mix(vec3(.096',';')+';'
    anchor='if(srcUniform.time.z>.15f&&srcUniform.time.w<shoreHandoff)' if isMetal else 'if(submerged>.15&&abyss<shoreHandoff)'
    wet=between(s,anchor,'    if(srcUniform.squall.x>' if isMetal else '    if(squall.x>')
    fog=between(s,'float3 fogCity(' if isMetal else 'vec3 fogCity(','  float edgeInk(')
    veil=between(s,'float3 veil(' if isMetal else 'vec3 veil(','  float3 fogCity(' if isMetal else '  vec3 fogCity(')
    assert 'float caustic=' in wet
    return x,b,wet,fog,veil
G=statements(g,False);M=statements(m,True)
def verify_context():
    # The actual populated X34 renderer uses generated CityTerrainContext-
    # Fragment, not the standalone stock function. Verify the generator
    # retains this exact stock subgraph, including masks and fog.
    with tempfile.TemporaryDirectory(prefix='x38-context-source-') as name:
        p=Path(name)/'context.metal'
        subprocess.run(['node',str(HERE.parent/'terrain/visual-context-draw/make-context-shader.mjs'),str(p)],check=True)
        s=p.read_text()
        assert 'cityTerrainContextFragment' in s
        assert statements(s,True)==M,'context shader changed wet source expressions'
        return sha(s.encode())
def instrument_branch(wet):
    # Output diagnostic shallow power, while retaining actual branch code.
    a='      color+=';assert wet.count(a)==1;return wet.replace(a,'      shallowProbe=shallow;\n'+a)
def for_gl(s,isMetal):
    if isMetal:
        s=re.sub(r'\bfloat([234])\b',r'vec\1',s).replace('inline ','')
        s=re.sub(r'(?<=\d)f\b','',s);s=re.sub(r'(?<=\.)f\b','',s)
        s=s.replace(',constant CityStockTerrainUniforms& srcUniform','')
        for a,b in [('srcUniform.time.z','submerged'),('srcUniform.time.w','abyss'),('srcUniform.time.x','clock'),('srcUniform.atmosphere.x','reach'),('srcUniform.camera.xyz','cameraPosition'),('srcUniform.camera.y','cameraPosition.y'),('srcUniform.storm','storm'),('srcUniform.haze.xyz','haze')]:
            s=s.replace(a,b)
        s=re.sub(r'rough\.sample\(terrainMipSampler,([^\n;]+)\)',r'textureLod(rough,\1,0.)',s)
    else:s=re.sub(r'texture2D\(rough,([^\n;]+)\)',r'textureLod(rough,\1,0.)',s)
    assert 'srcUniform' not in s and '.sample(' not in s,s
    return s
def gl_program(isMetal,colors):
    n,base,wet,fog,veil=map(lambda x:for_gl(x,isMetal), M if isMetal else G)
    transfer=(for_gl(between(m,'inline float citySRGBChannel(','  float2 dirtRoute('),True) if isMetal else colors)
    resolve='citySRGBToLinear' if isMetal else 'sRGBTransferEOTF'
    # Original sampled n, glow, wet expression. Fixed mip0 is a labelled
    # diagnostic replacement, not original derivative-driven raster LOD.
    return '''#version 300 es
precision highp float; precision highp int;
uniform highp sampler2D rough,probe; uniform int stage;
out vec4 outColor;
float clock,submerged,abyss,reach; vec3 cameraPosition,haze; vec4 storm;
'''+transfer+'\n'+veil+'\n'+fog+'''
void main(){
 int i=int(gl_FragCoord.x);
 vec4 a=texelFetch(probe,ivec2(0,i),0),b=texelFetch(probe,ivec2(1,i),0),c=texelFetch(probe,ivec2(2,i),0),d=texelFetch(probe,ivec2(3,i),0);
 vec3 world=a.xyz;vec2 coord=world.xz;clock=a.w;cameraPosition=b.xyz;submerged=b.w;haze=c.xyz;abyss=c.w;reach=d.x;storm=vec4(0.);
 float dist=length(world-cameraPosition);const float shoreHandoff=.38;
'''+n+'''
 vec3 asphalt;
'''+base+'''
 vec3 color=asphalt;float shallowProbe=0.;
'''+instrument_branch(wet)+'''
 float waveProbe=textureLod(rough,coord/40.+vec2(.001,.007)*clock,0.).b;
 float activeProbe=float(submerged>.15&&abyss<shoreHandoff);
 if(stage==0)outColor=vec4(n.g,waveProbe,glow,activeProbe);
 else if(stage==1)outColor=vec4(color-asphalt,shallowProbe);
 else outColor='''+resolve+'''(vec4(veil(fogCity(color,dist),dist,world),1.));
}
'''
# Produce a fully compilable standalone appended probe: constant uniforms
# supplied from fixed ABI buffer, not instantiated from thread local data.
def apple_probe():
    n,base,wet,_,_=M
    def fixed(s):return re.sub(r'rough\.sample\(terrainMipSampler,([^\n;]+)\)',r'rough.sample(terrainMipSampler,\1,level(0.f))',s)
    return m+'''
// X38 standalone test only. Original stock draw above remains byte-exact.
struct X38WetResult{float4 sampled,delta,linear;};
kernel void cityX38WetTerrainProbe(device const float4* world [[buffer(0)]],device X38WetResult* result [[buffer(1)]],constant CityStockTerrainUniforms* rows [[buffer(2)]],constant uint& count [[buffer(3)]],texture2d<float> rough [[texture(0)]],uint id [[thread_position_in_grid]]){
 if(id>=count)return;
 constant CityStockTerrainUniforms& srcUniform=rows[id];
 float3 v=world[id].xyz;float2 coord=v.xz;const float shoreHandoff=.38f;
 float dist=length(v-srcUniform.camera.xyz);
'''+fixed(n)+'''
 float3 asphalt;
'''+base+'''
 float3 color=asphalt;float shallowProbe=0.f;
'''+instrument_branch(fixed(wet))+'''
 float waveProbe=rough.sample(terrainMipSampler,coord/40.f+float2(.001f,.007f)*srcUniform.time.x,level(0.f)).b;
 result[id].sampled=float4(n.g,waveProbe,glow,float(srcUniform.time.z>.15f&&srcUniform.time.w<shoreHandoff));
 result[id].delta=float4(color-asphalt,shallowProbe);
 result[id].linear=citySRGBToLinear(float4(veil(fogCity(color,dist,srcUniform),dist,v,srcUniform),1.f));
}
'''
if __name__=='__main__':
    import sys
    assert len(sys.argv)==2
    print("context exact expressions",verify_context());Path(sys.argv[1]).write_text(apple_probe())
