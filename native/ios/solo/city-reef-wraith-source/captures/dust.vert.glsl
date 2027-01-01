
      uniform float clock,strength,station;
      uniform vec2 resolution;
      varying vec4 mote;
      void main(){
        float phase=clock*.83+position.z*7.;
        vec3 p=position;
        p.x+=.62*sin(phase)+.27*cos(phase*1.31);
        p.y+=.86*cos(phase*.66)+.2*sin(phase*1.28);
        p.z=6.-mod(p.z-station,92.);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float d=-mv.z;
        float brightness=.24+.72*pow(.5+.5*sin(phase*2.),3.);
        mote=vec4(mix(vec3(.048,.89,.95),vec3(1.,.64,.21),step(.31,sin(position.x*71.))),
          brightness*strength*smoothstep(1.,8.,d)*(1.-smoothstep(42.,87.,d)));
        gl_PointSize=clamp(.19*resolution.y/max(1.,d),1.,15.);
        gl_Position=projectionMatrix*mv;
      }