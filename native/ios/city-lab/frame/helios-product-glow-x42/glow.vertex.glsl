
        uniform vec2 resolution;
        uniform float reach;
        attribute vec3 tint;
        attribute float extent;
        varying vec3 hue;
        void main(){
          vec3 q=position;
          q.xz+=2160.*floor((cameraPosition.xz-q.xz)/2160.+.5);
          vec4 pos=viewMatrix*vec4(q,1.);
          float d=length(pos.xyz);
          float fade=(1.-smoothstep(.21*reach,0.64*reach,d))*smoothstep(1.,5.,d);
          if(fade==0.||pos.z>=0.){
            gl_Position=vec4(3.,3.,3.,1.);
            gl_PointSize=1.;
            hue=vec3(0.);
          }else{
            float scale=resolution.y*projectionMatrix[1][1]*.5/(-pos.z);
            gl_PointSize=clamp(scale*extent,1.,128.);
            pos.z+=min(1.13,extent*.2);
            gl_Position=projectionMatrix*pos;
            hue=tint*tint*fade;
          }
        }