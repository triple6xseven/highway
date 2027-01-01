#version 300 es
precision highp float;
#define WHALE 1
#define attribute in
#define varying out
uniform mat4 modelViewMatrix,projectionMatrix;
in vec3 position;in vec2 uv;in mat4 instanceMatrix;

  uniform float clock, depthMix;
  varying vec3 vPaint, local;
  varying vec2 skin;
  varying float horizonFade;

      attribute vec3 pigment;
      void main(){
        float n=float(gl_InstanceID);
        vec3 p=position;
        local=p;
        skin=uv;
        vPaint=pigment;
        #ifdef WHALE
          float t=clamp(.41-p.x*.0535,0.,1.);
          float phase=clock*2.15 + p.x*.235 + instanceMatrix[3].x*.032;
          p.z+=t*t*(2.44*sin(phase)+.31*sin(phase*1.7));
          p.x+=t*t*.6*cos(phase)*cos(phase);
          p.y+=smoothstep(1.75,6.,abs(p.z))*.73*sin(clock*1.64);
          vPaint+=.095*vec3(.2,.8,1.)*sin(clock*1.32+p.x*1.14+p.z*2.1);
        #else
          float t=clamp(.45-p.x*.7,0.,1.);
          p.z+=t*t*.27*sin(n*3.2+p.x*3.1+clock*12.);
          vPaint=mix(vPaint,vPaint.brg,fract(n*.618)*.74);
          vPaint*=1.+.32*cos(n+clock*3.);
        #endif
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);
        horizonFade=(1.-smoothstep(46.,158.,length(mv.xyz)))*smoothstep(.05,.76,depthMix);
        gl_Position=projectionMatrix*mv;
      }
    