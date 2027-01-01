
      uniform float tideTime,choirChord;
      varying vec3 v,hue;
      varying float glint;
      void main(){
        vec3 p=position;
        float reach=abs(p.x)*.2;
        float phase=tideTime*1.41+instanceMatrix[0].w*1.75-reach*2.35-p.z*.29;
        float wave=sin(phase);
        p.y+=reach*reach*(2.03*wave+.34);
        p.x*=1.-reach*reach*.103*wave*wave;
        float tail=max(0.,p.z-2.);
        p.y+=tail*.18*sin(phase-p.z*.69);
        p.x+=.22*tail*cos(phase-.65*p.z);
        v=(instanceMatrix*vec4(p,1.)).xyz;
        hue=sqrt(color.rgb);
        glint=pow(.5+.5*wave,5.)*(.46+.4*choirChord);
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }
    