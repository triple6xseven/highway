
      varying vec2 tile;
      varying float strength;
      uniform float abyss;
      void main(){
        float mask=1.-smoothstep(0.,.99,abs(tile.x));
        mask*=.83+.17*sin(tile.x*35.);
        mask*=.19+.57*smoothstep(.0,.56,tile.y);
        mask*=1.-smoothstep(.66,1.,tile.y);
        gl_FragColor=vec4(.23,.81,1.,.51*mask*strength*abyss);
      }
    