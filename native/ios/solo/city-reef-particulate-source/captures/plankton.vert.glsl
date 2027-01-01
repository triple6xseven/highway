
      uniform vec2 resolution;
      uniform float tideTime,abyss,choirChord;
      uniform vec4 sonar;
      varying vec3 hue;
      varying float bubble;
      void main(){
        float id=position.y;
        float t=tideTime;
        bubble=step(.73,position.z);
        float speed=.018+.043*id+.059*bubble;
        float age=fract(id+t*speed);
        vec3 p=vec3(48.*position.x,21.*age-.3,48.*position.z);
        p.xz+=vec2(.75*cos(t*.72+id*325.),sin(id*137.+t*.83));
        p.xz+=48.*floor((cameraPosition.xz-p.xz)/48.+.5);
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float d=length(mv.xyz);
        float weight=smoothstep(.71,2.4,d)*(1.-smoothstep(12.,23.,d))*smoothstep(.0,.13,age)*(1.-smoothstep(.77,1.,age));
        float r=.01+.018*position.x+bubble*(.018+.046*id);
        float ring=sonar.w*max(0.,1.-abs(length(p.xz-sonar.xy)-sonar.z)*.1);
        gl_PointSize=clamp(r*resolution.y*projectionMatrix[1][1]/max(1.,-mv.z),1.,41.);
        hue=mix(vec3(.29,.82,1.),vec3(.87,.41,1.),step(.95,id));
        hue*=abyss*weight*(.4+.22*sin(t*2.6+id*599.)+.46*ring+.18*choirChord);
      }
    