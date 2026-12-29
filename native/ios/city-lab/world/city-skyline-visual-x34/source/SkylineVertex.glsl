
    varying vec3 v,n;
    void main(){
      v=(instanceMatrix*vec4(position,1.)).xyz;
      v.xz+=2160.*floor((cameraPosition.xz-instanceMatrix[3].xz)/2160.+.5);
      n=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
    }