
  uniform float abyss,tideTime;
  uniform sampler2D tideMap;
  // 45 m and 30 m both divide the circumference. Crossing the map seam
  // therefore keeps wave illumination continuous.
  vec3 waterPattern(vec2 point){
    vec2 current=vec2(.007,-.009)*tideTime;
    vec2 st=point/45.;
    vec2 move=.019*vec2(sin(st.y*12.56637+1.23*tideTime),cos(st.x*12.56637+tideTime));
    vec3 wide=texture2D(tideMap,point.yx/30.+move-current).rgb;
    vec3 fine=texture2D(tideMap,st+current+.041*wide.gb-move.yx).rgb;
    return fine*(.73+.43*wide.g)+wide*.36;
  }
  float filteredSun(vec3 world){
    vec3 wave=waterPattern(world.xz-world.y*vec2(.52,-.22));
    return (.85*wave.r+.34*wave.g)*(.41+.44*wave.b);
  }

      varying vec3 v;
      varying vec2 uvWall;
      void main(){
        float d=distance(v,cameraPosition);
        if(d>179.)discard;
        float t=tideTime,s=uvWall.x,y=uvWall.y;
        float crest=40.+1.2*sin(s*.073+t*.71)+.73*sin(s*.181-t*.92);
        if(y>crest)discard;
        vec3 wave=waterPattern(vec2(s+.89*y,y*.73));
        float seam=pow(max(0.,cos(s*.41+sin(y*.19+t*.64)*.63+t*.44)),11.);
        float foam=(1.-smoothstep(.0,1.9,crest-y))*.64;
        float shore=exp(-abs(y-.21)*1.12)*(.47+.55*wave.g);
        float nearGate=smoothstep(.65,3.8,d);
        float fade=(1.-smoothstep(102.,179.,d))*nearGate;
        vec3 color=mix(vec3(.052,.31,.52),vec3(.44,.94,1.),clamp(wave.r*.76+foam+shore*.52,0.,1.));
        float stream=.52+.48*cos(s*.16+y*.065+t*.42);
        color+=vec3(.12,.48,.60)*(seam+.39*stream);
        float alpha=clamp(.39+.26*wave.r+.16*seam+foam+.43*shore,.0,.93)*fade;
        gl_FragColor=vec4(color,alpha);
      }
    