#pragma once
// Direct dry/near stock GLSL material seam for ORIGINAL tower kinds
// 0/1/2/4/15/19/22. Shared by Clang host witnesses and actual MSL.
// This does not authorize weather, distance blending, epochs or native draw.
#if defined(__METAL_VERSION__)
#include <metal_stdlib>
using namespace metal;
#define TOWER_MATH(name) metal::name
#else
#include <cmath>
using float2 = float __attribute__((ext_vector_type(2)));
using float3 = float __attribute__((ext_vector_type(3)));
using float4 = float __attribute__((ext_vector_type(4)));
#define TOWER_MATH(name) std::name
#endif

// Twelve aligned float4 lanes, direct from actual GLES probe. No row
// pointers/trailing padding/platform-defined bool in the buffer ABI.
struct TowerFacadeProbe {
    float4 positionKind, normalDistance, paintRim, camera;
    float4 tileWall, derivatives, zenithClock, hazeReach, accent;
    float4 sourceRGBA, sourceUV, expected;
};
struct TowerFacadeResult { float4 color, address, sampled; };

inline float tower_min(float a,float b){return a<b?a:b;}
inline float tower_max(float a,float b){return a>b?a:b;}
inline float tower_clamp(float x){return tower_min(1.0f,tower_max(0.0f,x));}
inline float tower_abs(float x){return x<0.0f?-x:x;}
inline float tower_mix(float a,float b,float t){return a+(b-a)*t;}
inline float3 tower_mix3(float3 a,float3 b,float t){return a+(b-a)*t;}
inline float tower_step(float a,float x){return x<a?0.0f:1.0f;}
inline float tower_ss(float a,float b,float x){const float t=tower_clamp((x-a)/(b-a));return t*t*(3.0f-2.0f*t);}
inline float tower_floor(float x){return TOWER_MATH(floor)(x);}
inline float tower_fract(float x){return x-tower_floor(x);}
inline float tower_mod(float x,float y){return x-y*tower_floor(x/y);}
inline float tower_sin(float x){return TOWER_MATH(sin)(x);}
inline float tower_cos(float x){return TOWER_MATH(cos)(x);}
inline float tower_pow(float x,float y){return TOWER_MATH(pow)(x,y);}
inline float tower_line(float d,float w,float aa){const float e=0.001f+0.62f*aa;return 1.0f-tower_ss(w-e,w+e,tower_abs(d));}
inline float tower_dash(float a,float period,float width,float aa){
    const float c=tower_abs(tower_mod(a+0.5f*period,period)-0.5f*period);
    return (1.0f-tower_ss(width-aa,width+aa,c))*tower_min(1.0f,width*2.0f/aa);
}
inline float tower_stripe(float a,float period,float width,float aa){return tower_dash(a,period,width,0.001f+0.51f*aa);}
inline float tower_dot(float3 a,float3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
inline float3 tower_cross(float3 a,float3 b){return float3{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
inline float tower_length(float3 a){return TOWER_MATH(sqrt)(tower_dot(a,a));}
inline float3 tower_unit(float3 a){return a/tower_length(a);}
// GLSL dFdy is lower-left/up. Metal's raster y derivative is down.
inline float3 tower_gl_normal(float3 dx,float3 dyDown){return tower_unit(tower_cross(dx,-dyDown));}
inline float4 tower_gl_to_metal_clip(float4 clip){return float4{clip.x,clip.y,0.5f*(clip.z+clip.w),clip.w};}
inline float tower_eotf(float x){return x<=0.04045f?x*0.0773993808f:tower_pow(x*0.9478672986f+0.0521327014f,2.4f);}
inline int tower_slot(int kind){
    switch(kind){case 0:case 1:case 2:return -1;case 4:return 0;case 15:case 19:return 1;case 22:return 2;default:return -2;}
}
// Exact original GLUV, canonical source-upload row order. No second flip.
inline float2 tower_address(TowerFacadeProbe p){
    int kind=int(p.positionKind.w);float2 tile=p.tileWall.xy;
    switch(kind){
        case 4:return p.tileWall.zw/24.0f;
        case 15:case 19:return float2{tile.x,1.0f-(float(kind)-12.0f+(1.0f-tile.y))*0.125f};
        case 22:return float2{tile.x,1.0f-(float(kind)-20.0f+0.015f+0.97f*(1.0f-tile.y))*0.25f};
        default:return float2{0.0f,0.0f};
    }
}
inline float4 tower_finish(TowerFacadeProbe p,float4 tex){
    const int kind=int(p.positionKind.w);
    const float3 v=p.positionKind.xyz,n=p.normalDistance.xyz,paint=p.paintRim.xyz;
    const float dist=p.normalDistance.w,rim=p.paintRim.w,clock=p.zenithClock.w;
    const float2 tile=p.tileWall.xy,wall=p.tileWall.zw,wallAA=p.derivatives.xy,inkAA=p.derivatives.zw;
    const float3 zenith=p.zenithClock.xyz,haze=p.hazeReach.xyz,accent=p.accent.xyz;
    float3 color=paint;
    const float light=0.54f+0.3f*n.y+0.18f*n.z-0.12f*n.x;
    switch(kind){
        case 0:color*=light;break;
        case 1:{
            color=color*light+0.12f*zenith+0.16f*haze*rim;
            if(tower_abs(n.y)<0.5f){
                const float style=tower_fract(tower_dot(paint,float3{3.1f,7.3f,9.7f}));
                const float2 bay={1.7f+style*2.15f,3.1f+tower_fract(style*5.0f)*1.5f};
                const float2 uv=wall/bay+float2{style*14.0f,style*14.0f};
                const float door=tower_step(0.16f,v.y)*(1.0f-tower_step(4.32f,v.y));
                if(door>0.0f){
                    const float glass=0.34f+0.24f*tower_sin(tower_floor(wall.x/5.0f)*3.0f);
                    color=tower_mix3(zenith*0.18f,accent*0.68f+0.24f*paint,glass);
                    color*=1.0f-0.88f*tower_max(tower_stripe(wall.x,2.4f,0.079f,wallAA.x),tower_stripe(v.y,3.52f,0.066f,wallAA.y));
                    color+=accent*0.32f*tower_line(v.y-1.6f,0.044f,wallAA.y);
                }else{
                    const float tenant=tower_fract(52.982f*tower_fract(tower_floor(uv.x)*0.06711056f+tower_floor(uv.y)*0.00583715f));
                    const float glass=tower_dash(uv.x,1.0f,0.21f+0.21f*style,inkAA.x)*tower_dash(uv.y,1.0f,0.34f-0.18f*style,inkAA.y);
                    color+=tower_mix3(accent,float3{1.0f,0.51f,0.77f},tower_step(0.74f,tenant))*glass*(0.055f+0.42f*tower_step(0.61f,tenant));
                    color+=paint*tower_dash(uv.y,1.0f,0.033f,inkAA.y)*0.57f;
                }
                color+=accent*0.77f*tower_line(v.y-4.39f,0.077f,wallAA.y);
            }
            break;
        }
        case 2:color*=1.22f;break;
        case 4:color*=light+0.19f*tex.y;break;
        case 15:case 19:{
            color=tex.xyz;
            const float scan=0.91f+0.09f*tower_sin(tile.y*104.0f+clock*3.0f);
            color*=tower_mix(scan,1.0f,tower_ss(20.0f,100.0f,dist));break;
        }
        case 22:{
            color=tex.xyz;const float3 eye=(v-p.camera.xyz)/dist;
            const float gleam=tower_pow(tower_max(0.0f,tower_cos(tile.x*18.0f+tile.y*1.5f+eye.x*4.0f+eye.z*2.0f)),12.0f);
            color=color*(1.0f-rim*0.37f)+0.23f*haze*(rim+gleam);break;
        }
        default:return float4{-1.0f,-1.0f,-1.0f,0.0f}; // unsupported, never a visual fallback
    }
    // Dry, near source only: original silhouette blend/dissolve/weather
    // is inactive by admission. Shader returns linear RGB, opaque alpha.
    return float4{tower_eotf(color.x),tower_eotf(color.y),tower_eotf(color.z),1.0f};
}
#undef TOWER_MATH
