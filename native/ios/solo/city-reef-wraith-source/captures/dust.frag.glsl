
      varying vec4 mote;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=dot(p,p);
        float glint=.42*exp(-4.*r)+.76*exp(-21.*r);
        gl_FragColor=vec4(mote.rgb,mote.a*glint);
      }