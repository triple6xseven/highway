#version 300 es
precision highp float;
#define WHALE 1
#define varying in
out vec4 outColor;
#define gl_FragColor outColor
vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}

  uniform float clock, depthMix;
  varying vec3 vPaint, local;
  varying vec2 skin;
  varying float horizonFade;

      void main(){
        if(horizonFade<.003)discard;
        vec3 c=vPaint;
        #ifdef WHALE
          if(skin.x>.5){
            // Fine dotted rows bend with the body instead of sliding over it.
            vec2 grid=vec2(1.87*local.x,skin.y*18.);
            grid.y+=.21*sin(local.x*1.04+grid.y*.25);
            grid.x+=.32*floor(grid.y)+.11*sin(grid.y*2.);
            vec2 d=fract(grid)-.5;
            float radius=.148+.042*cos(floor(grid.x)*4.7+floor(grid.y)*1.46);
            float aa=min(.24,.54*length(fwidth(grid)));
            float dots=1.-smoothstep(radius-aa,radius+aa+.015,length(d));
            float back=smoothstep(-.76,.26,local.y);
            float shine=.85+.15*sin(clock*2.+.72*local.x);
            c+=back*shine*(dots*vec3(.76,1.,1.)+exp(-dot(d,d)*19.)*vec3(.0,.32,.43));
            float line=abs(fract(local.x*.95+.1*local.y)-.5);
            c+=back*(1.-smoothstep(.0,.058,line))*vec3(.03,.11,.14);
            float slit=abs(fract((local.x-3.68)*3.04-local.y*local.y*.29)-.5);
            float gillMask=step(3.68,local.x)*step(local.x,5.31)*(1.-smoothstep(.54,.93,abs(local.y)));
            c=mix(c,vec3(.015,.07,.19),gillMask*(1.-smoothstep(.056,.2,slit)));
          }
        #endif
        gl_FragColor=sRGBTransferEOTF(vec4(c,horizonFade));
      }
    