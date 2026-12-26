/*! @license
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
*/
// Dedicated single-mip variant of Three.js FXAAShader (MIT; algorithm:
// NVIDIA FXAA, Jasper Flick / Dave Hoskins). Keep the original thresholds,
// subpixel weights, step sequence, tie and endpoint rules. Only work proven
// unable to affect the final sample is skipped. See lens-fxaa-search.mjs
// for an RGBA comparison against the installed unmodified Three shader.
export const lensFxaaGLSL=`
uniform sampler2D tDiffuse;
uniform vec2 resolution;
varying vec2 vUv;
const int EDGE_STEP_COUNT=6;
const float EDGE_GUESS=8.,edgeSteps[6]=float[6](1.,1.5,2.,2.,2.,4.);
struct LuminanceData {float m,n,e,s,w,ne,nw,se,sw,highest,lowest,contrast;};
struct EdgeData {bool isHorizontal;float pixelStep,oppositeLuminance,gradient;};

// Explicit LOD makes these samples well-defined even when edge lanes
// follow different loop exits. Every target supplied by the lens has one mip.
vec4 Sample(sampler2D image,vec2 uv){return textureLod(image,uv,0.);}
float SampleLuminance(sampler2D image,vec2 uv){return dot(Sample(image,uv).rgb,vec3(.3,.59,.11));}
float SampleLuminance(sampler2D image,vec2 texSize,vec2 uv,float x,float y){
  return SampleLuminance(image,uv+texSize*vec2(x,y));
}
bool ShouldSkipPixel(LuminanceData l){return l.contrast<max(.0312,.063*l.highest);}
float DeterminePixelBlendFactor(LuminanceData l){
  float mean=2.*(l.n+l.e+l.s+l.w);
  mean+=l.ne+l.nw+l.se+l.sw;
  float t=clamp(abs(mean*(1./12.)-l.m)/l.contrast,0.,1.);
  t=smoothstep(0.,1.,t);return t*t;
}
EdgeData DetermineEdge(vec2 texSize,LuminanceData l){
  EdgeData e;
  float h=abs(l.n+l.s-2.*l.m)*2.+abs(l.ne+l.se-2.*l.e)+abs(l.nw+l.sw-2.*l.w);
  float v=abs(l.e+l.w-2.*l.m)*2.+abs(l.ne+l.nw-2.*l.n)+abs(l.se+l.sw-2.*l.s);
  e.isHorizontal=h>=v;e.pixelStep=e.isHorizontal?texSize.y:texSize.x;
  float plus=e.isHorizontal?l.n:l.e,minus=e.isHorizontal?l.s:l.w;
  float dp=abs(plus-l.m),dn=abs(minus-l.m);
  if(dp<dn){e.pixelStep=-e.pixelStep;e.oppositeLuminance=minus;e.gradient=dn;}
  else{e.oppositeLuminance=plus;e.gradient=dp;}
  return e;
}
float tangentDistance(vec2 a,vec2 b,bool horizontal){return horizontal?a.x-b.x:a.y-b.y;}
float lensEdgeBlend(sampler2D image,vec2 texSize,LuminanceData l,EdgeData e,vec2 uv){
  vec2 edgeUV=uv,stepUV;
  if(e.isHorizontal){edgeUV.y+=e.pixelStep*.5;stepUV=vec2(texSize.x,0.);}
  else{edgeUV.x+=e.pixelStep*.5;stepUV=vec2(0.,texSize.y);}
  float level=(l.m+e.oppositeLuminance)*.5,threshold=e.gradient*.25;
  vec2 pos=edgeUV+stepUV*edgeSteps[0];
  float pd=SampleLuminance(image,pos)-level;
  bool end=abs(pd)>=threshold;
  for(int i=1;i<EDGE_STEP_COUNT&&!end;i++){
    pos+=stepUV*edgeSteps[i];pd=SampleLuminance(image,pos)-level;end=abs(pd)>=threshold;
  }
  if(!end)pos+=stepUV*EDGE_GUESS;
  float plus=tangentDistance(pos,uv,e.isHorizontal);
  bool middle=l.m-level>=0.,reject=(pd>=0.)==middle;
  vec2 neg=edgeUV-stepUV*edgeSteps[0];
  // From here the negative distance can only increase. If the positive
  // endpoint already wins the actual floating-point distance/tie comparison
  // AND rejects the offset, reading further cannot change the image.
  float minus=tangentDistance(uv,neg,e.isHorizontal);
  if(reject&&plus<=minus)return 0.;
  float nd=SampleLuminance(image,neg)-level;end=abs(nd)>=threshold;
  for(int i=1;i<EDGE_STEP_COUNT&&!end;i++){
    neg-=stepUV*edgeSteps[i];minus=tangentDistance(uv,neg,e.isHorizontal);
    if(reject&&plus<=minus)return 0.;
    nd=SampleLuminance(image,neg)-level;end=abs(nd)>=threshold;
  }
  if(!end){neg-=stepUV*EDGE_GUESS;minus=tangentDistance(uv,neg,e.isHorizontal);}
  if(((plus<=minus?pd:nd)>=0.)==middle)return 0.;
  return .5-min(plus,minus)/(plus+minus);
}
vec4 ApplyFXAA(sampler2D image,vec2 texSize,vec2 uv){
  vec4 color=Sample(image,uv);
  LuminanceData l;
  l.m=dot(color.rgb,vec3(.3,.59,.11));
  l.n=SampleLuminance(image,texSize,uv,0.,1.);l.e=SampleLuminance(image,texSize,uv,1.,0.);
  l.s=SampleLuminance(image,texSize,uv,0.,-1.);l.w=SampleLuminance(image,texSize,uv,-1.,0.);
  l.highest=max(max(max(max(l.n,l.e),l.s),l.w),l.m);
  l.lowest=min(min(min(min(l.n,l.e),l.s),l.w),l.m);
  l.contrast=l.highest-l.lowest;
  if(!ShouldSkipPixel(l)){
    l.ne=SampleLuminance(image,texSize,uv,1.,1.);l.nw=SampleLuminance(image,texSize,uv,-1.,1.);
    l.se=SampleLuminance(image,texSize,uv,1.,-1.);l.sw=SampleLuminance(image,texSize,uv,-1.,-1.);
    EdgeData e=DetermineEdge(texSize,l);
    float blend=DeterminePixelBlendFactor(l);
    // Upper bound follows from the non-negative tangent distances above.
    if(blend<.5)blend=max(blend,lensEdgeBlend(image,texSize,l,e,uv));
    if(e.isHorizontal)uv.y+=e.pixelStep*blend;else uv.x+=e.pixelStep*blend;
    color=Sample(image,uv);
  } return color;
}
`
