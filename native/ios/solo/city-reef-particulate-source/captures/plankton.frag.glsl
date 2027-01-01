
      varying vec3 hue;
      varying float bubble;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float r=length(uv);
        float glow=1.-smoothstep(.01,.87,r);
        float rim=(1.-smoothstep(.04,.2,abs(r-.73)))*.61;
        float sparkle=1.-smoothstep(.0,.4,length(uv+vec2(.34,.46)));
        gl_FragColor=vec4(hue,mix(glow,.08*glow+rim+sparkle,bubble));
      }
    