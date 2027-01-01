
      uniform float tideTime;
      varying vec2 tile;
      varying float strength;
      void main(){
        tile=uv;
        vec3 p=position;
        p.z+=2160.*floor((cameraPosition.z-p.z)/2160.+.5);
        float phase=float(gl_VertexID/4)*51.35+tideTime*.68;
        p.x+=sin(phase)*(1.43-uv.y);
        float d=distance(cameraPosition,p);
        strength=(.61+.28*cos(phase*.86))*(1.-smoothstep(58.,147.,d))*smoothstep(3.,16.,d);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    