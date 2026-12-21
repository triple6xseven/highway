// Obsidian aggregate and broad iridescent reflections. This material uses
// the three already-sampled road noise fields; it doesn't sample the sky,
// allocate a target, or put moving stars under the driver's wheels.
export const blackSunRoadGLSL=`
  vec3 blackSunAsphalt(float x,float s,float grain,float mineral,float fleck,
    float wet,float light,float tire,float curb,float aa,vec3 beacon){
    float a=abs(x);
    // Periods divide the road's 960 m texture phase. No jumping highlights
    // on long runs or as the sliding ribbon reaches a new absolute station.
    float slow=sin(s*.039269908+x*.37);
    float ribbon=x+1.12*slow+.52*sin(s*.078539816)-.48;
    float sheen=1.-smoothstep(.15,3.8,abs(ribbon));
    float layer=.5+.5*slow;
    vec3 indigo=mix(vec3(.085,.108,.29),vec3(.39,.152,.57),layer);
    vec3 teal=vec3(.102,.253,.41);
    float polish=.32+.38*wet+.25*grain;
    vec3 glass=vec3(.074,.042,.148)+vec3(.054,.039,.096)*grain;
    glass+=indigo*(.23+.72*sheen)*polish;
    glass+=teal*(.11+.28*wet)*smoothstep(.22,4.6,x+.38);
    // Mineral sparkle stays subordinated to the lane edges and uses the
    // existing mipmapped grit. Nothing twinkles or blinks with time.
    float crystals=smoothstep(.57,.84,mineral*.78+.23*grain);
    glass+=mix(vec3(.46,.19,.53),vec3(.25,.48,.72),layer)*crystals*(.07+.10*sheen)*(.40+wet*.6);
    glass+=vec3(.234,.185,.294)*light;
    glass*=1.-.195*tire;
    glass=mix(glass,vec3(.132,.073,.214)+.075*fleck,curb*.88);
    // Frosted silver paint and contrasting cyan/violet guard trim.
    // The effect never covers the timing line painted by the caller.
    glass+=vec3(.72,.79,.91)*stripe(a-4.18,.047)*.66;
    glass+=vec3(.88,.81,.94)*stripe(x,.053)*repeatStripe(s,12.,1.95,aa)*.73;
    glass+=beacon*.48*stripe(a-4.68,.083);
    glass+=beacon*.21*exp(-abs(a-4.66)*2.1)*(.51+.47*wet);
    glass+=vec3(.87,.64,.41)*stripe(a-4.88,.079)*repeatStripe(s,16.,.31,aa);
    return glass;
  }
`
