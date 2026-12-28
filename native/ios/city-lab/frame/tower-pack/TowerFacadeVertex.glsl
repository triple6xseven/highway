attribute vec4 tint;
      uniform mat4 marbleArch[3];
      uniform mat4 shelterParts[28];
      varying vec3 v,paint;
      varying vec2 streetUV,tile;
      flat varying float kind;
      void main(){
        vec4 local=vec4(position,1.);
        kind=tint.w;
        if(kind>=200.&&kind<228.){
          local=shelterParts[int(kind)-200]*local;
          kind=4.;
        }
        if(kind>=160.&&kind<184.){
          int tag=int(kind)-160;
          local=marbleArch[tag/8]*local;
          kind=float(tag%8);
        }
        #ifdef USE_INSTANCING
          local=instanceMatrix*local;
        #endif
        v=(modelMatrix*local).xyz;
        streetUV=local.xz;
        int corner=gl_VertexID%4;
        tile=vec2((corner==1||corner==2)?1.:0.,corner>1?1.:0.);
        paint=tint.rgb/255.;
        #ifdef USE_INSTANCING_COLOR
          if(kind==2.)paint*=instanceColor;
        #endif
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }