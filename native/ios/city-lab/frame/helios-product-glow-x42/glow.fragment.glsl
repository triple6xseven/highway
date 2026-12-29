
        varying vec3 hue;
        void main(){
          float r=2.*length(gl_PointCoord-.5);
          gl_FragColor=vec4(hue,.78*exp(-r*7.)+.12*(1.-smoothstep(.15,.96,r)));
        }