// Sunline's light is a directional aperture in the existing sky draw, not
// an extra billboard. The sea reflection can reuse the same authored axis.
export const sunlineSun=Object.freeze({
  axis:Object.freeze([.025,.145,-1]),radiusSlope:.215,
  top:Object.freeze([1,.565,.445]),bottom:Object.freeze([.987,.396,.624])
})
const glVec=xs=>'vec3('+xs.map(n=>Number.isInteger(n)?n.toFixed(1):String(n)).join(',')+')'

export const sunlineSkyGLSL=`
  vec3 sunlineSunAxis(){return normalize(${glVec(sunlineSun.axis)});}
  float sunlineCut(float y,float middle,float thick,float aa){
    return 1.-smoothstep(thick-aa,thick+aa,abs(y-middle));
  }
  vec3 sunlineSky(vec3 r,vec3 low,vec3 high){
    vec3 pole=sunlineSunAxis();
    float toward=dot(r,pole);
    float facing=smoothstep(-.40,.94,dot(r.xz,pole.xz));
    float y=r.y,az=atan(r.x,-r.z);
    vec3 horizon=mix(vec3(.20,.20,.43),vec3(.87,.41,.58),.41+.45*facing);
    vec3 sky=mix(horizon,mix(high,vec3(.103,.082,.30),.57),smoothstep(-.033,.50,y));
    sky=mix(sky,vec3(.079,.067,.216),smoothstep(.25,.90,y));
    float haze=exp(-abs(y-.017)*22.)*(.19+.23*facing);
    sky=mix(sky,mix(low,vec3(1.,.64,.52),.54),haze);
    // Hand-composed long stratocumulus shelves leave the sun unobscured.
    // Azimuth repeats at the rear seam; no grain texture or new GPU objects.
    float wing=.36+.64*(1.-smoothstep(.48,.985,facing));
    float top=y-(.192+.023*sin(3.*az-.4)+.011*cos(9.*az+.93));
    float mid=y-(.093+.017*cos(5.*az+1.6)+.006*sin(13.*az));
    float body=smoothstep(-.025,-.016,top)*(1.-smoothstep(.001,.043,top));
    float rim=exp(-abs(top+.014)*124.)*.36;
    sky=mix(sky,vec3(.34,.20,.43),wing*.59*body);
    sky+=vec3(.536,.156,.208)*rim*(.28+.47*facing);
    sky+=vec3(.45,.21,.25)*exp(-abs(mid)*77.)*wing*.36;
    float band=y-(.004+.005*sin(17.*az)+.009*cos(4.*az));
    sky=mix(sky,vec3(.319,.198,.39),.37*exp(-abs(band)*45.));
    if(toward>.80){
      vec3 right=normalize(cross(pole,vec3(0.,1.,0.)));
      vec3 up=cross(right,pole);
      vec2 uv=vec2(dot(r,right),dot(r,up))/(toward*${sunlineSun.radiusSlope});
      float radius=length(uv);
      float edge=max(.0017,.70*fwidth(radius));
      float disk=1.-smoothstep(1.-edge,1.+edge,radius);
      // Narrow cuts approach the equator and grow toward the lower edge.
      // Cut fragments retain the sky behind them, including the soft halo.
      float aa=max(.0017,.68*fwidth(uv.y));
      float gaps=max(sunlineCut(uv.y,-.122,.013,aa),sunlineCut(uv.y,-.267,.020,aa));
      gaps=max(gaps,sunlineCut(uv.y,-.411,.029,aa));
      gaps=max(gaps,sunlineCut(uv.y,-.575,.040,aa));
      gaps=max(gaps,sunlineCut(uv.y,-.761,.047,aa));
      gaps=max(gaps,sunlineCut(uv.y,-.919,.038,aa));
      vec3 gold=vec3(1.,.759,.568);
      vec3 tint=mix(${glVec(sunlineSun.bottom)},${glVec(sunlineSun.top)},smoothstep(-.83,.56,uv.y));
      tint=mix(tint,gold,.34*smoothstep(.56,1.,uv.y));
      // One faint upper aperture rim, with a much softer broad glow.
      float rim=exp(-abs(radius-1.228)*105.)*smoothstep(-.26,.32,uv.y);
      sky+=vec3(.19,.084,.093)*exp(-1.78*radius*radius)+vec3(.063,.028,.049)*rim;
      sky=mix(sky,tint,disk*(1.-gaps));
    }
    return sky;
  }
`
