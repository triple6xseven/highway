// Shared by the temple mesh and its desktop finish so openings stay
// centered between the existing physical columns instead of drifting.
export const templeFacing=33
export const templeBay=.205
export const asterionFinish=`
    float stoneBand(float y,float lo,float hi,float aa){
      return smoothstep(lo-aa,lo+aa,y)*(1.-smoothstep(hi-aa,hi+aa,y));
    }
    // Segmental masonry arch. The meter-height distance keeps the shallow
    // curve aligned across the different temple heights and bay widths.
    float archHead(vec2 p,float width,float height,float shoulder){
      float a=clamp(abs(p.x)/width,0.,1.3);
      return min(width-abs(p.x),min(p.y,height-p.y-shoulder*a*a));
    }
    vec3 asterion(vec3 stone,vec2 cell,vec2 pixel,float height,float rim,vec3 sight){
      // Polished bands at the plinth and the heavy lintel remain legible
      // before the windows. The original columns cast a broad stone reveal.
      float y=cell.y*height-6.;
      float yAA=max(.02,pixel.y*height);
      float wallAA=max(.003,pixel.x);
      float span=min(5.17,height-7.94);
      float plinth=stoneBand(y,.05,.79,yAA);
      float lintel=stoneBand(y,span+.27,span+1.00,yAA);
      float crown=stoneBand(y,span+1.00,span+1.16,yAA);
      stone=stone*(1.-.26*plinth-.29*lintel)+vec3(.18,.108,.055)*crown;
      float bay=(cell.x-.5)/${templeBay};
      float inner=1.-smoothstep(1.93,2.0,abs(bay));
      vec2 p=vec2(fract(bay)-.5,y-.23);
      float jamb=smoothstep(.35,.47,abs(p.x));
      stone*=1.-inner*jamb*stoneBand(y,.8,span+1.,yAA)*.22;
      float edge=max(.015,min(.12,wallAA/${templeBay}));
      float cut=max(yAA,.53*edge);
      float opening=archHead(p,.335,span-.24,.71);
      float outer=smoothstep(-cut,cut,opening)*inner;
      // The deep rear door shifts inside its unmoving stone moulding.
      float lateral=clamp(sight.x/max(.9,abs(sight.z)),-1.,1.);
      vec2 rear=vec2(p.x+.083*lateral,p.y);
      float interior=smoothstep(-cut,cut,archHead(rear-vec2(0.,.10),.265,span-.47,.53));
      float sideLight=clamp(.65+.78*p.x+.17*step(span-.78,p.y),.4,1.);
      vec3 bronze=mix(vec3(.115,.058,.056),vec3(.40,.235,.141),sideLight);
      vec3 door=mix(vec3(.080,.041,.067),vec3(.25,.113,.083),clamp(.29+.47*rear.y/max(1.0,span),0.,1.));
      float divide=1.-smoothstep(.046-edge,.046+edge,abs(rear.x));
      float transom=stoneBand(rear.y,span-1.36,span-1.11,yAA);
      door+=vec3(.18,.103,.057)*max(divide,transom);
      stone=mix(stone,mix(bronze,door,interior),outer);
      // A restrained row of clerestory bays, one per structural opening.
      // No fictitious second floor on a one-story temple.
      float belowCornice=cell.y*height<height-1.22?1.:0.;
      float topWindow=min(span+5.33,height-7.4);
      float clerestory=height>14.45?belowCornice*inner:0.;
      float bandMask=stoneBand(y,span+2.03,topWindow,yAA);
      float jambUpper=1.-smoothstep(.226-edge,.226+edge,abs(p.x));
      float pane=1.-smoothstep(.165-edge,.165+edge,abs(p.x+.03*lateral));
      vec3 amber=vec3(.23,.135,.117)+vec3(.13,.049,.015)*(1.-rim);
      stone=mix(stone,mix(vec3(.34,.243,.208),amber,pane),jambUpper*bandMask*clerestory);
      return stone;
    }
`
