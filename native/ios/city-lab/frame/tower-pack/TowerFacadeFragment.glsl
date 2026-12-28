
  float coverageThreshold(){
    return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  }
  bool dissolve(float distanceM,float start,float end){
    return distanceM>start && (distanceM>=end || smoothstep(start,end,distanceM)>coverageThreshold());
  }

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

  uniform vec4 storm,squall;
  uniform vec3 zenith,haze,accent,marker;
  uniform float clock,submerged,reach,horizonRange,twilight,detail,fullMirror;
  uniform sampler2D rough;
  // Advect two banks over the repeating world in whole spatial cycles.
  // Bright window cores penetrate farther than concrete at street level.
  vec3 veil(vec3 c, float range, vec3 world){
    if(storm.z<.002||abyss>.99||range<=6.)return c;
    // The veil starts at six metres. Its two moving waves displace the
    // top of the bank by at most 4+3 m. Above 26+7 m the layer is zero;
    // past the last tint band even its moving hue is entirely overwritten.
    bool above=world.y-cameraPosition.y>=33.;
    bool distant=range>=.82*reach;
    float current=0.,bank=0.;
    if(!above||!distant){
      vec2 p=world.xz*.002908882;
      current=sin(p.x*19.+p.y*11.+clock*.081);
      if(!above){
        float eddy=sin(p.y*33.-p.x*8.-clock*.063);
        float layer=1.-smoothstep(1.,26.,world.y-cameraPosition.y+current*4.+eddy*3.);
        bank=layer*(.62+.23*current+.15*eddy);
      }
    }
    float reachFog=smoothstep(6.,66.,range);
    float thick=storm.z*(.25+.75*storm.z)*reachFog*(.26+.54*bank);
    float hot=smoothstep(.57,1.18,max(c.x,max(c.y,c.z)));
    vec3 cloud=haze;
    if(!distant){
      vec3 glow=mix(vec3(.21,.49,.59),vec3(.53,.19,.53),.5+.5*current);
      cloud=mix(haze,glow,.48+.27*bank);
      cloud=mix(cloud,haze,smoothstep(.44*reach,.82*reach,range));
    }
    return mix(c,cloud,thick*(1.-.55*hot)*(1.-abyss));
  }
  vec3 fogCity(vec3 c, float range){
    float r=reach*(1.-.44*storm.z);
    vec3 dry=mix(c,haze,smoothstep(r*.23,r*.91,range)*.85+smoothstep(r*.68,r,range)*.15);
    if(abyss<.001)return dry;
    vec3 scatter=vec3(.061,.48,.61)+.31*haze;
    float depth=1.-exp(-.009*max(range-5.,0.));
    vec3 tinted=c*mix(vec3(1.),vec3(.21,.76,.92),depth);
    vec3 wet=mix(tinted,mix(scatter,haze,smoothstep(59.,199.,range)),depth);
    return mix(dry,wet,abyss);
  }
  float edgeInk(float d,float w,float aa){
    return 1.-smoothstep(w-aa,w+aa,abs(d));
  }
  float line(float d,float w){return edgeInk(d,w,.001+.62*fwidth(d));}
  float dashInk(float a,float period,float width,float aa){
    float c=abs(mod(a+.5*period,period)-.5*period);
    return (1.-smoothstep(width-aa,width+aa,c))*min(1.,width*2./aa);
  }
  float stripe(float a,float period,float width){return dashInk(a,period,width,.001+.51*fwidth(a));}

  vec3 skylinePaint(vec3 n,float d){
    float facing=.48+.14*n.z-.1*n.x+.16*n.y;
    vec3 base=zenith*.62+vec3(.023,.011,.078)+accent*.065;
    return mix(base,haze,mix(facing,1.,smoothstep(.59*reach,horizonRange,d)));
  }

  uniform vec4 lampOrigin;
  uniform vec3 lampSpread;
  vec3 rearLight(vec2 surfacePoint, float fleck, float wet, float brake, float lift){
    vec2 delta=surfacePoint-lampOrigin.xy;
    if(dot(delta,delta)>196.)return vec3(0.);
    float back=dot(delta,vec2(-lampOrigin.w,lampOrigin.z));
    float side=abs(dot(delta,lampOrigin.zw)+.07*fleck);
    float lamp=side-lampSpread.x;
    float bounce=exp(-lamp*lamp*lampSpread.y);
    bounce=mix(bounce,max(bounce,1.-smoothstep(.63,1.08,side)),lampSpread.z);
    bounce*=exp(-lift-abs(back)*.51)*smoothstep(-.56,.17,back);
    // Only the actual tail lamps illuminate here. Fixed cyan rails at
    // +/-1m used to light the road even during an ordinary drift and
    // contradict custom exhaust colours. The nozzle-aligned, depth-tested
    // plume pass already reflects the displayed nitro's actual colour.
    return vec3(1.,.03,.095)*bounce*(.62+.38*wet+.4*fleck+brake*.48);
  }

  varying vec3 v,paint;
  varying vec2 streetUV,tile;
  uniform sampler2D adverts,stores,passes;
  uniform vec3 carEye;
  uniform float lift;
  flat varying float kind;
  #ifdef FACADE_RELIEF
    uniform float facadeRelief;
    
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
      float bay=(cell.x-.5)/0.205;
      float inner=1.-smoothstep(1.93,2.0,abs(bay));
      vec2 p=vec2(fract(bay)-.5,y-.23);
      float jamb=smoothstep(.35,.47,abs(p.x));
      stone*=1.-inner*jamb*stoneBand(y,.8,span+1.,yAA)*.22;
      float edge=max(.015,min(.12,wallAA/0.205));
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

    float recess(vec2 cell,vec2 span,vec2 aa){
      vec2 edge=smoothstep(-aa,aa,span-abs(cell));
      return edge.x*edge.y;
    }
    vec3 glassline(vec2 cell,vec2 floorAA,vec2 view,vec3 wall,float tenant){
      // A broad cast-metal frame sits in front of the glazing. Only the
      // rear plane shifts as we approach at an angle; the sill stays fixed.
      vec2 opening=vec2(.391,.386);
      float frame=recess(cell,opening,floorAA);
      vec2 pane=cell+view*vec2(.078,.039);
      float glass=recess(pane,vec2(.329,.304),floorAA);
      vec3 mullion=vec3(.041,.032,.082)+wall*.78;
      float stanchion=1.-smoothstep(.028-floorAA.x,.028+floorAA.x,abs(pane.x));
      float seal=1.-smoothstep(.028-floorAA.y,.028+floorAA.y,abs(pane.y-.16));
      float sill=smoothstep(.22,.38,-cell.y);
      vec3 trim=mullion*(.57+sill*1.12)+haze*(.035+.19*sill);
      vec3 room=mix(vec3(.029,.031,.067)+zenith*.2,
                    mix(accent,vec3(.97,.64,.65),step(.74,tenant))*.53,step(.58,tenant));
      room*=.63+.37*clamp(1.3*(pane.y+.5),0.,1.);
      room=mix(room,mullion,.93*max(stanchion,seal));
      // Spandrels between floors, not a speckled normal/noise texture.
      float belt=1.-smoothstep(.034-floorAA.y,.034+floorAA.y,abs(cell.y+.432));
      return mix(wall+(.15*wall+.038*haze)*belt,mix(trim,room,glass),frame);
    }
  #endif
  void main(){
    float dist=length(v-cameraPosition);
    vec3 n=normalize(cross(dFdx(v),dFdy(v)));
    bool solidFace=kind<1.5||kind==4.||kind==5.;
    #ifdef FACADE_RELIEF
      solidFace=solidFace||kind==33.;
    #endif
    float cutoff=solidFace?reach:.88*reach;
    #ifndef INSIDE_FACADE
      if(dissolve(dist,cutoff*.76,cutoff))discard;
    #endif
    vec3 color=paint;
    float light=.54+.3*n.y+.18*n.z-.12*n.x;
    vec2 wall=vec2(abs(n.z)>.5?streetUV.x:streetUV.y,v.y);
    float rim=1.-abs(dot(n,cameraPosition-v))/max(.001,dist);
    if(kind<.5)color*=light;
    else if(kind<1.5){
      color=color*light+.12*zenith+.16*haze*rim;
      if(abs(n.y)<.5){
        float style=fract(dot(paint,vec3(3.1,7.3,9.7)));
        vec2 bay=vec2(1.7+style*2.15,3.1+fract(style*5.)*1.5);
        vec2 uv=wall/bay+style*14.;
        // A street-level shop replaces the upper-floor finish completely.
        // Take gradients before the material split: quads crossing the sill
        // still need neighbouring lanes for the upper-floor stripe widths.
        vec2 inkAA=.001+.51*fwidth(uv);
        float tenant=.83;
        float door=step(.16,v.y)*(1.-step(4.32,v.y));
        if(door>0.){
          float glass=.34+.24*sin(floor(wall.x/5.)*3.);
          color=mix(zenith*.18,accent*.68+.24*paint,glass);
          color*=1.-.88*max(stripe(wall.x,2.4,.079),stripe(v.y,3.52,.066));
          color+=accent*.32*line(v.y-1.6,.044);
        }else{
          tenant=fract(52.982*fract(dot(floor(uv),vec2(.06711056,.00583715))));
          float glass=dashInk(uv.x,1.,.21+.21*style,inkAA.x)*dashInk(uv.y,1.,.34-.18*style,inkAA.y);
          color+=mix(accent,vec3(1.,.51,.77),step(.74,tenant))*glass*(.055+.42*step(.61,tenant));
          color+=paint*dashInk(uv.y,1.,.033,inkAA.y)*.57;
        }
        #ifdef FACADE_RELIEF
          // The local tile coordinate is seam-stable. Only Glassline gets
          // this glazing and only until its large features become subpixel.
          if(facadeRelief>.5){
            const vec2 lobbyBay=vec2(4.2,4.16);
            vec2 wallAA=.65*fwidth(wall);
            vec2 aa=clamp(wallAA/mix(bay,lobbyBay,door),vec2(.001),vec2(.17));
            float blend=(1.-smoothstep(27.,60.,dist))*(1.-smoothstep(.077,.16,max(aa.x,aa.y)));
            if(blend>.001&&streetUV.x>360.&&abs(streetUV.y)<360.){
              vec2 grid=door>0.?vec2(wall.x,v.y-.16)/lobbyBay:uv;
              vec3 sight=cameraPosition-v;
              float face=abs(dot(n,sight));
              float lateral=abs(n.z)>.5?sight.x:sight.z;
              vec2 slope=clamp(vec2(lateral,sight.y)/max(1.,face),vec2(-1.),vec2(1.));
              vec3 metal=paint*light+.12*zenith+.16*haze*rim;
              color=mix(color,glassline(fract(grid)-.5,aa,slope,metal,tenant),blend);
            }
          }
        #endif
        color+=accent*.77*line(v.y-4.39,.077);
      }
    }else if(kind<2.5)color*=1.22;
    else if(kind<3.5){
      float dx=abs(mod(v.x+60.,120.)-60.);
      float stripe=1.-smoothstep(.085,.35,abs(mod(v.z-.59*dx+clock*4.,4.)-2.));
      color+=vec3(.31,.98,1.)*stripe*(1.-smoothstep(3.,4.,dx));
      color+=vec3(.81,.23,.55)*line(dx-6.57,.14);
    }else if(kind<4.5
    #ifdef FACADE_RELIEF
      ||kind==33.
    #endif
    ){
      color*=light+.19*texture2D(rough,wall/24.).g;
      #ifdef FACADE_RELIEF
        if(kind==33.&&facadeRelief>.5&&abs(n.z)>.7){
          // Recover the box's authored height without another vertex
          // attribute. Perspective affects both derivatives equally.
          vec2 uvPixel=fwidth(tile);
          vec3 sight=cameraPosition-v;
          float height=fwidth(v.y)/max(.00001,uvPixel.y);
          float fade=(1.-smoothstep(24.,53.,dist))*(1.-smoothstep(.015,.039,uvPixel.x));
          if(fade>.001)color=mix(color,asterion(color,tile,.65*uvPixel,height,rim,sight),fade);
        }
      #endif
    }else if(kind<5.5){
      float ribs=.5+.5*cos(tile.x*12.566);
      color*=light+.15+.09*texture2D(rough,wall/8.).g-.26*ribs;
      color+=rim*.12*haze;
    }else if(kind<6.5){
      vec2 uv=2.*tile-1.;
      vec2 q=vec2(uv.x*2.7,uv.y*4.4);
      float arch=length(vec2(uv.x,max(0.,2.*uv.y-1.)));
      float lead=1.-max(stripe(q.x+q.y,.72,.035),stripe(q.x-q.y,.72,.035));
      float shard=.52+.43*cos(floor((q.x+q.y)/.72)*2.+floor((q.x-q.y)/.72));
      color=mix(zenith,paint*(.43+.75*shard)+vec3(.11,.04,.32),lead*(1.-smoothstep(.88,.96,arch)));
      color+=vec3(.64,.42,.13)*line(arch-.924,.018);
    }else if(kind<7.5){
      float flash=.14*sin(2.7*clock+.31*v.y);
      color*=(.65+rim*.54+abs(n.x)*.22+flash);
      color+=vec3(.22,.2,.26)*pow(rim,2.);
    }else if(kind==8.){
      float slot=abs(n.x)<.1&&abs(n.z)<.1?max(fwidth(tile.x),fwidth(tile.y)):0.;
      float axis=abs(mod(streetUV.x+60.,120.)-60.)<12.?tile.x:tile.y;
      color*=1.-.72*stripe(axis-.2,.2,.04)*(1.-smoothstep(.04,.18,slot));
    }else if(kind<9.5){
      vec2 water=vec2(tile.x*1.5,v.y*.023+clock*.24);
      float flow=texture2D(rough,water).b+texture2D(rough,2.*water).g;
      float gleam=pow(abs(tile.x-.5)*2.,4.);
      color+=vec3(.47,.36,.15)*flow*flow+.39*gleam;
    }else if(kind<10.5){
      color*=.45+.53*tile.y+.17*rim+.1*sin(1.7*clock+.4*v.y);
      color+=.13*accent*pow(tile.x,3.);
    }else if(kind<11.5){
      // Ridge deck vertices share edges using only the across-road UV.
      vec3 grain=texture2D(rough,streetUV/17.).rgb;
      float lane=abs(tile.y-.5)*2.;
      float noise=.55*grain.g+.33*grain.r+.12*grain.b;
      vec2 delta=v.xz-lampOrigin.xy;
      float longitudinal=dot(delta,vec2(lampOrigin.w,-lampOrigin.z))-2.15;
      float side=abs(dot(delta,lampOrigin.zw));
      float sheen=pow(max(0.,lane-.015),6.)*(.09+.29*noise);
      vec3 edge=mix(vec3(.24,.87,1.),paint,step(.5,tile.y));
      color=vec3(.143,.121,.211)+vec3(.21,.205,.29)*noise+.11*rim*haze;
      color+=edge*sheen+.082*accent*pow(1.-lane,5.);
      color+=vec3(.78,.93,1.)*exp(-.073*abs(longitudinal)-abs(side-.72)/max(.4,.1*longitudinal+.32))
        *smoothstep(1.,3.,longitudinal)*.56*exp(-lift);
      color+=rearLight(v.xz,noise,.42,carEye.x,lift);
      float pad=max(.001,fwidth(lane));
      color+=vec3(.63,.59,.56)*(1.-smoothstep(.007,.007+pad,abs(lane-.914)))*(.009/(.009+pad));
    }else if(kind==32.){
      float glow=1.-smoothstep(.0,.56,distance(tile,vec2(.5,.4)));
      color=mix(.48*paint,vec3(.82,.93,1.),glow);
    }else if(kind>=40.){
      color=texture2D(passes,vec2(tile.x,1.-(kind-40.+.025+.95*(1.-tile.y))/17.)).rgb;
    }else if(kind>19.5){
      vec2 panel=vec2(tile.x,1.-(kind-20.+.015+.97*(1.-tile.y))*.25);
      color=texture2D(stores,panel).rgb;
      float gleam=pow(max(0.,cos(tile.x*18.+tile.y*1.5+dot(normalize(v-cameraPosition).xz,vec2(4.,2.)))),12.);
      color=color*(1.-rim*.37)+.23*haze*(rim+gleam);
    }else{
      vec2 panel=vec2(tile.x,1.-(kind-12.+(1.-tile.y))*.125);
      color=texture2D(adverts,panel).rgb;
      float scan=.91+.09*sin(tile.y*104.+clock*3.);
      color*=mix(scan,1.,smoothstep(20.,100.,dist));
    }
    if(abyss>.01&&dist<reach){
      float pattern=filteredSun(v+vec3(v.y*.44,0.,v.y*.07));
      color+=abyss*vec3(.18,.79,1.)*pattern*(.3+.44*max(0.,n.y)+.38*rim);
      color*=mix(vec3(1.),vec3(.61,.8,.97),abyss);
      color=mix(color,fogCity(color,dist),abyss);
    }
    vec3 silhouette=solidFace?skylinePaint(n,dist):haze;
    vec3 lit=mix(color,silhouette,smoothstep(reach*.22,cutoff*.94,dist));
    if(storm.z>.001){
      float bright=smoothstep(.64,1.07,max(lit.x,max(lit.y,lit.z)));
      lit=mix(lit,haze,storm.z*smoothstep(26.,.55*reach,dist)*(.87-.39*bright));
      lit=veil(lit,dist,v);
    }
    if(squall.x>.001&&n.y>.72&&abyss<.1)
      lit=mix(lit,vec3(.59,.62,.86),.35*squall.x*(1.-smoothstep(22.,110.,dist)));
    gl_FragColor=sRGBTransferEOTF(vec4(lit,1.));

  }
