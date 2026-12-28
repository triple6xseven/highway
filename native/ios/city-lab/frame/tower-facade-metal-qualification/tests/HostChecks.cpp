#include "TowerFacadeKernel.h"
#include <array>
#include <cstdint>
#include <cstring>
#include <fstream>
#include <iostream>
#include <map>
#include <string>
#include <vector>

static_assert(sizeof(TowerFacadeProbe)==192);
struct PackedVertex {float p[3];uint8_t tint[4];float uv[2];};
static_assert(sizeof(PackedVertex)==24);
[[noreturn]] void fail(const std::string& msg){std::cerr<<"FAIL: "<<msg<<"\n";std::exit(1);}
void need(bool pass,const std::string& msg){if(!pass)fail(msg);}
template<class T>std::vector<T> bytes(const char* path,size_t count){
    std::ifstream in(path,std::ios::binary);need(in.good(),"missing exact input");std::vector<T> data(count);
    in.read(reinterpret_cast<char*>(data.data()),count*sizeof(T));need(in.gcount()==std::streamsize(count*sizeof(T))&&in.peek()==EOF,"wrong exact input length");return data;
}
float delta(float4 a,float4 b){float4 d=a-b;return tower_max(tower_max(tower_abs(d.x),tower_abs(d.y)),tower_max(tower_abs(d.z),tower_abs(d.w)));}
float3 xyz(const PackedVertex& v){return float3{v.p[0],v.p[1],v.p[2]};}
float2 uv(const PackedVertex& v){return float2{v.uv[0],v.uv[1]};}
float3 paint(const PackedVertex& v){return float3{float(v.tint[0]),float(v.tint[1]),float(v.tint[2])}/255.0f;}
int main(int argc,char** argv){
    need(argc==4,"probes.bin TowerVertices.bin TowerIndices.bin");
    auto raw=bytes<uint8_t>(argv[1],16+3234*192);need(std::memcmp(raw.data(),"TFQ1",4)==0,"probe ABI");
    uint32_t version,count,stride;std::memcpy(&version,raw.data()+4,4);std::memcpy(&count,raw.data()+8,4);std::memcpy(&stride,raw.data()+12,4);need(version==1&&count==3234&&stride==192,"exact probe header");
    auto verts=bytes<PackedVertex>(argv[2],792);auto indices=bytes<uint16_t>(argv[3],3234);
    const std::array<float2,3> pixel={float2{20,20},float2{12,30},float2{30,12}};
    std::map<int,int> counts;std::map<int,float> maxColor;float maxUV=0,maxWorld=0,minNormalDot=1;int door=0,upper=0,roof=0;
    for(size_t i=0;i<count;i++){
        TowerFacadeProbe p;std::memcpy(&p,raw.data()+16+i*192,192);int kind=int(p.positionKind.w);counts[kind]++;
        int slot=tower_slot(kind);need(slot>=-1,"unqualified source kind");
        float2 canonical=tower_address(p);float2 diff=canonical-p.sourceUV.xy;float uvError=tower_max(tower_abs(diff.x),tower_abs(diff.y));maxUV=tower_max(maxUV,uvError);
        need(uvError<=0.000002f,"actual source UV mismatch row "+std::to_string(i)+" kind "+std::to_string(kind));
        const float4 color=tower_finish(p,p.sourceRGBA),expected=p.expected;
        const float colorError=delta(color,expected);maxColor[kind]=tower_max(maxColor[kind],colorError);
        need(std::isfinite(colorError)&&colorError<=0.000002f&&color.w==1.0f&&expected.w==1.0f,"actual source color/opaque alpha row "+std::to_string(i)+" kind "+std::to_string(kind)+" delta "+std::to_string(colorError));
        // Independent source geometry reconstruct: original indexed triangle
        // order and packed explicit UV, raw byte paint/kind. No generic face.
        size_t tri=i/3,first=tri*3,base=first<1674?0:410,limit=base==0?410:382;
        need(indices[first]<limit&&indices[first+1]<limit&&indices[first+2]<limit,"actual local index bounds");
        const auto a=verts[base+indices[first]],b=verts[base+indices[first+1]],c=verts[base+indices[first+2]];
        need(a.tint[3]==kind&&b.tint[3]==kind&&c.tint[3]==kind,"raw kind is not alpha");
        const float sx=(pixel[i%3].x+0.5f-4.0f)/56.0f,sy=(pixel[i%3].y+0.5f-4.0f)/56.0f,sz=1.0f-sx-sy;
        const float3 pos=xyz(a)*sz+xyz(b)*sx+xyz(c)*sy,worldErr=pos-p.positionKind.xyz;
        const float d=tower_max(tower_abs(worldErr.x),tower_max(tower_abs(worldErr.y),tower_abs(worldErr.z)));maxWorld=tower_max(maxWorld,d);need(d<0.00015f,"actual source vertex interpolation");
        const float2 sourceUV=uv(a)*sz+uv(b)*sx+uv(c)*sy,du=sourceUV-p.tileWall.xy;need(tower_max(tower_abs(du.x),tower_abs(du.y))<0.00002f,"explicit original corner UV");
        const float3 pc=paint(a)*sz+paint(b)*sx+paint(c)*sy,dp=pc-p.paintRim.xyz;need(tower_max(tower_abs(dp.x),tower_max(tower_abs(dp.y),tower_abs(dp.z)))<0.000002f,"raw RGB display paint");
        const float3 normal=tower_gl_normal((xyz(b)-xyz(a))/56.0f,-(xyz(c)-xyz(a))/56.0f);
        const float nDot=tower_dot(normal,p.normalDistance.xyz);minNormalDot=tower_min(minNormalDot,nDot);
        need(nDot>0.99f,"actual lower-left source derivative normal row "+std::to_string(i));
        if(kind==1){if(tower_abs(p.normalDistance.y)>=0.5f)roof++;else if(p.positionKind.y>=0.16f&&p.positionKind.y<4.32f)door++;else upper++;}
    }
    need(counts==std::map<int,int>{{0,1512},{1,180},{2,1080},{4,432},{15,12},{19,6},{22,12}},"all seven authentic material kinds");
    need(door==8&&upper==112&&roof==60,"actual door/upper/roof counts");
    for(const auto& item:std::array<std::array<float,3>,4>{{{{-1,1,0}},{{0,1,.5f}},{{1,1,1}},{{-1,2,.25f}}}}){
        float4 clip=tower_gl_to_metal_clip(float4{.3f,-.2f,item[0],item[1]});need(clip.x==.3f&&clip.y==-.2f&&clip.w==item[1]&&clip.z/clip.w==item[2],"GL to Metal exact depth clip mapping");
    }
    TowerFacadeProbe wrong={};wrong.positionKind.w=33;need(tower_slot(33)==-2&&tower_finish(wrong,float4{0,0,0,0}).w==0,"unsupported kind must not draw");
    std::cout<<"TOWER_FACADE_SHARED_KERNEL_HOST_PASS rows="<<count<<" triangles=1078 kinds=7 door="<<door<<" upper="<<upper<<" roof="<<roof<<" maxUV="<<maxUV<<" maxWorldMetres="<<maxWorld<<" minSourceNormalDot="<<minNormalDot<<" maxScalar:";
    for(auto v:maxColor)std::cout<<" "<<v.first<<"="<<v.second;
    std::cout<<"; real source GLES witness / portable same kernel C++, not Metal execution\n";
}
