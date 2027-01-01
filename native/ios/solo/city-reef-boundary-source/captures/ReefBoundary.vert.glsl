
      attribute float station;
      varying vec3 v;
      varying vec2 uvWall;
      void main(){
        v=(modelMatrix*vec4(position,1.)).xyz;
        uvWall=vec2(station,position.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }
    