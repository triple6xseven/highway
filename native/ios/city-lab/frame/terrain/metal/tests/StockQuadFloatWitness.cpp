// Host-only Float arithmetic witness extracted from the byte-verified old
// and new stock AA helpers. Synthetic fine-quad differences; not a CPU
// renderer, real fragment execution, Apple compiler or Metal result.

#include <cmath>
#include <algorithm>
#include <array>
#include <cstdint>
#include <cstring>
#include <iostream>
using std::abs;using std::min;using std::floor;
float simulated=0;
float fwidth(float){return simulated;}
float smoothstep(float a,float b,float x){float t=std::clamp((x-a)/(b-a),0.f,1.f);return t*t*(3.f-2.f*t);}
float cityMod(float x,float y){return x-y*floor(x/y);}
float edgeInk(float d,float w,float aa){
    return 1.f-smoothstep(w-aa,w+aa,abs(d));
  }
float dashInk(float a,float period,float width,float aa){
    float c=abs(cityMod(a+.5f*period,period)-.5f*period);
    return (1.f-smoothstep(width-aa,width+aa,c))*min(1.f,width*2.f/aa);
  }
float line(float d,float w){return edgeInk(d,w,.001f+.62f*fwidth(d));}
float stripe(float a,float period,float width){return dashInk(a,period,width,.001f+.51f*fwidth(a));}
float joinedLine(float d,float w,float dw){return edgeInk(d,w,.001f+.62f*dw);}
float joinedStripe(float a,float period,float width,float dw){return dashInk(a,period,width,.001f+.51f*dw);}
bool exact(float a,float b){uint32_t x,y;std::memcpy(&x,&a,4);std::memcpy(&y,&b,4);return x==y;}
float width(std::array<float,4> v,int j){int x=j&1,y=j>>1;return abs(v[2*y+1]-v[2*y])+abs(v[2+x]-v[x]);}
uint32_t seed=0x5ac17cd3u;float rnd(){seed=1664525u*seed+1013904223u;return (seed>>8)/16777216.f;}
int main(){uint64_t total=0,badFold=0,badFloor=0,badAA=0;for(int n=0;n<20000;n++){
  std::array<float,4> a,s,fold,u,chain,arc,orb;
  float x=9.78f+(rnd()-.5f)*.35f,z=(rnd()-.5f)*240.f,dx=.002f+.25f*rnd(),dz=.002f+.25f*rnd();
  if(n%2){x=10.87f+(rnd()-.5f)*1.4f;}
  for(int j=0;j<4;j++){
    a[j]=abs(x+dx*(j&1)-dz*(j>>1));s[j]=z+.83f*dx*(j&1)+dz*(j>>1);
    fold[j]=abs(a[j]-9.78f);float row=floor((a[j]-10.87f)*1.5f);u[j]=s[j]+row*.742f;
    chain[j]=abs(1.f-abs(a[j]-8.98f)-abs(cityMod(s[j]+1.6f,3.2f)-1.6f));
    arc[j]=std::atan2(s[j],a[j])*44.f;float mid=abs(cityMod(s[j]+16.f,32.f)-16.f),r=std::sqrt(a[j]*a[j]+mid*mid),petal=2.62f+.51f*std::cos(12.f*abs(std::atan2(a[j],mid+.001f)));orb[j]=r-petal;
  }
  for(auto q:{a,s,fold,u,chain,arc,orb})for(int j=0;j<4;j++){
    float d=width(q,j);simulated=d;
    for(float w:{.092f,.064f,.074f,.114f,.19f,.052f,.13f,.76f}){float old=line(q[j],w),fixed=joinedLine(q[j],w,d);if(!exact(old,fixed))return 1;total++;if(!exact(old,joinedLine(q[j],w,0.f)))badAA++;}
    for(auto pair:{std::array<float,2>{1.484f,.012f},std::array<float,2>{4.f,.025f},std::array<float,2>{12.f,.67f},std::array<float,2>{1.7f,.09f},std::array<float,2>{.66667f,.014f}}){float old=stripe(q[j],pair[0],pair[1]),fixed=joinedStripe(q[j],pair[0],pair[1],d);if(!exact(old,fixed))return 2;total++;}
  }
  for(int j=0;j<4;j++){if(!exact(joinedLine(fold[j],.092f,width(fold,j)),joinedLine(fold[j],.092f,width(a,j))))badFold++;if(!exact(joinedStripe(u[j],1.484f,.012f,width(u,j)),joinedStripe(u[j],1.484f,.012f,width(s,j))))badFloor++;}
}
std::cout<<"CITY_STOCK_QUAD_COMPILED_FLOAT_PASS definedLaneComparisons="<<total<<" wrongFoldObserved="<<badFold<<" wrongFloorObserved="<<badFloor<<" zeroAAObserved="<<badAA<<"; CPU quad arithmetic only, no Metal claim\n";
return badFold&&badFloor&&badAA?0:3;}
