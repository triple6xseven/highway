// Helios wheel-clamp deck, in the existing road pass. The lane is brushed
// steel; white guide rails border graphite induction tiles with amber power
// contacts. No screen-space reflection, extra texture fetch or geometry.
export const orbitalRoadGLSL=`
  vec3 orbitalDeck(float x,float s,float grain,float mineral,float fleck,
    float wet,float light,float tire,float curb,float aa,vec3 beacon){
    float a=abs(x);
    float joint=repeatStripe(s,8.,.055,aa);
    float seamPitch=repeatStripe(s,8.,.16,aa);
    float inductionStrip=smoothstep(3.92,4.04,a)*(1.-smoothstep(4.44,4.51,a));
    float contact=repeatStripe(s,8.,.44,aa)*stripe(a-4.28,.071);
    float socket=repeatStripe(s,8.,.69,aa)*stripe(a-4.28,.125);
    float rivet=repeatStripe(s,8.,.083,aa)*stripe(a-3.85,.071);
    float center=1.-smoothstep(.15,4.35,a);

    float inlay=repeatStripe(s,16.,.53,aa);
    float shine=.26+wet*.39;
    // Violet steel and a little rose at the wet grazing angle. The white
    // dashed centre and continuous edge guides retain their own contrast.
    vec3 seam=vec3(.078,.087,.148);
    vec3 panel=mix(vec3(.082,.114,.204),vec3(.161,.221,.335),.46*grain+.54*center);
    panel+=vec3(.061,.083,.15)*mineral+vec3(.162,.181,.258)*(shine*center)+vec3(.17,.18,.222)*light;
    panel*=1.-.12*tire;
    panel=mix(panel,seam,joint*.79);
    panel+=vec3(.049,.064,.088)*clamp(seamPitch-joint,0.,1.)*(.44+.56*center);
    panel=mix(panel,vec3(.107,.123,.179)+.035*grain,inductionStrip*.92);
    panel=mix(panel,vec3(.048,.056,.084),socket*.82);
    panel+=contact*vec3(.79,.43,.13)*.52+rivet*vec3(.59,.66,.76)*.40;
    panel=mix(panel,vec3(.255,.326,.403)+.05*fleck,curb*.86);
    panel-=curb*seamPitch*.14;
    panel+=vec3(.72,.79,.87)*stripe(x,.054)*repeatStripe(s,16.,2.55,aa)*.73;
    panel+=vec3(.49,.69,.87)*stripe(a-3.98,.039)*.52;
    // Read the lane from continuous fine edge light plus paired warm studs.
    panel+=beacon*(.48*stripe(a-4.55,.064)+.13*exp(-abs(a-4.57)*2.1));
    panel+=vec3(.96,.61,.262)*stripe(a-4.91,.094)*inlay*.87;
    panel+=vec3(.30,.70,.76)*stripe(a-2.96,.053)*repeatStripe(s,8.,.12,aa)*.35;
    return panel;
  }
`
