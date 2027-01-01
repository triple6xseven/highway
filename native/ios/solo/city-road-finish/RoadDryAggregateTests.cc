// Host numerical proof of the exact included MSL helper. Not an Apple shader compile.
#include <cassert>
#include <cmath>
#include <algorithm>
#include <cstdint>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <vector>
using std::abs;using std::max;using std::min;using std::clamp;
struct float2 {float x,y;float2(float a,float b):x(a),y(b){}};
struct float3 {float r,g,b;};
inline float smoothstep(float a,float b,float x){float t=clamp((x-a)/(b-a),0.f,1.f);return t*t*(3.f-2.f*t);}
#include "RoadDryAggregate.metalh"
int main(int argc,char **argv){
 assert(argc==2);std::ifstream f(argv[1],std::ios::binary);std::vector<uint8_t> v((std::istreambuf_iterator<char>(f)),{});assert(v.size()==512u*512u*4u);
 size_t n=0,zeros=0,active=0;float mmin=1.f,mmax=0.f;const std::vector<float> aa={-1,0,.3199f,.32f,.3201f,.45f,.99f,1.2f,4.0f,4.77f,4.78f,4.7801f,5,5.2199f,5.22f,5.2301f,6,8,8.5499f,8.55f,8.56f,9.2f,10.5f,22,60};
 auto test=[&](float a,float d,float s,float c,float wet,float abyss,float rain,float mirror){float m=roadDryAggregateMask(a,d,s,c,wet,abyss,rain,mirror);assert(std::isfinite(m)&&m>=0.f&&m<=1.f+1e-6f);++n;mmin=min(mmin,m);mmax=max(mmax,m);bool outside=mirror>.5f||d>=36||a<=.32f||a>=8.55f||abs(a-5.f)<=.22f||s<=0||c>=1||max(max(wet,abyss),rain)>=.25f;if(outside){assert(m==0.f);++zeros;}else if(m>0){++active;}return m;};
 for(float a:aa)for(float d:{0.f,13.999f,14.f,15.f,23.f,35.9f,36.f,36.001f,100.f})for(float s:{0.f,.1f,.6f,1.f})for(float c:{0.f,.4f,.999f,1.f})for(float w:{0.f,.05f,.12f,.2499f,.25f,.2501f,.77f})for(float abyss:{0.f,.04f,.25f,1.f})for(float rain:{0.f,.05f,.25f,1.f})for(float mirror:{0.f,1.f})test(a,d,s,c,w,abyss,rain,mirror);
 // Four one-sided weather / distance probes plus lane-protected bands.
 float last=1,largest=0;for(int i=0;i<=100000;++i){float w=i*(.25f/100000.f);float m=test(2,7,1,0,w,0,0,0);assert(m<=last+2e-6f);largest=max(largest,last-m);last=m;}assert(last==0&&largest<.00002f);
 for(float z:{0.32f,8.55f,4.78f,5.22f}){float a=test(z-1e-5f,5,1,0,0,0,0,0),b=test(z+1e-5f,5,1,0,0,0,0,0);assert(abs(a-b)<.0001f);}
 double sum[3]={},deltaSum=0,deltaSquare=0,sheenSum=0,sheenSquare=0;float deltaMin=100,deltaMax=-100,sheenMin=100,sheenMax=-100;size_t texel=0,terms=0;
 for(size_t i=0;i<v.size();i+=4){float3 x{v[i]/255.f,v[i+1]/255.f,v[i+2]/255.f};sum[0]+=x.r;sum[1]+=x.g;sum[2]+=x.b;++texel;
  for(float m:{0.f,.05f,.25f,.5f,.75f,1.f}){auto q=roadDryAggregateTerms(x,m);assert(std::isfinite(q.x)&&std::isfinite(q.y)&&abs(q.x)<.022f&&q.y>.60f&&q.y<1.26f);if(m==0)assert(q.x==0.f&&q.y==1.f);++terms;
   if(m==1){deltaMin=min(deltaMin,q.x);deltaMax=max(deltaMax,q.x);sheenMin=min(sheenMin,q.y);sheenMax=max(sheenMax,q.y);deltaSum+=q.x;deltaSquare+=q.x*q.x;sheenSum+=q.y;sheenSquare+=q.y*q.y;}
  }
 }
 assert(std::abs(sum[0]/texel-.49751612)<2e-8&&std::abs(sum[1]/texel-.49054625)<2e-8&&std::abs(sum[2]/texel-.45068455)<2e-8);
 assert(std::abs(deltaSum/texel)<1e-8&&std::abs(sheenSum/texel-.945)<1e-7);
 std::cout<<std::setprecision(10)<<"ROAD_HELPER_HOST_PASS cases="<<n<<" excluded="<<zeros<<" active="<<active<<" texelTerms="<<terms<<" diffuseMin="<<deltaMin<<" diffuseMax="<<deltaMax<<" diffuseMean="<<deltaSum/texel<<" diffuseStd="<<std::sqrt(deltaSquare/texel-std::pow(deltaSum/texel,2))<<" sheenMin="<<sheenMin<<" sheenMax="<<sheenMax<<" sheenMean="<<sheenSum/texel<<" sheenStd="<<std::sqrt(sheenSquare/texel-std::pow(sheenSum/texel,2))<<" biomeFadeMaxStep="<<largest<<" noApple=true\n";
}
