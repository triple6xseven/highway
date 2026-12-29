varying vec3 v;
      void main(){
        v=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
        gl_Position.z=gl_Position.w;
      }