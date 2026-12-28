
  uniform sampler2D heightField,bendField;
  const float extent=2160.;
  vec2 fieldUV(vec2 p){
    return (p+1080.+1.5)/extent;
  }

  vec2 dirtRoute(vec2 p){
    vec2 a=mod(p+1080.,2160.)-1080.;
    if(abs(a.x-(-1020.))<36. && a.y<=1080. && a.y>=360.)
      return vec2(abs(a.x-(-1020.)-sin(((1080.)-a.y)*0.02617993877991494)*(4.4)),1.);
if(abs(a.x-(-540.))<36. && a.y<=-360. && a.y>=-1080.)
      return vec2(abs(a.x-(-540.)-sin(((-360.)-a.y)*0.02617993877991494)*(-5.7)),2.);
if(abs(a.x-(180.))<36. && a.y<=720. && a.y>=360.)
      return vec2(abs(a.x-(180.)-sin(((720.)-a.y)*0.02617993877991494)*(5.1)),3.);
    return vec2(60.,0.);
  }

  attribute vec2 tileOrigin;
  varying vec3 v;
  varying float laneShift;
  flat varying int hasDistrictFinish;
  varying vec4 localInk;
  varying vec2 trailMark;
  uniform sampler2D gardens;
  void main(){
    // Tile bounds, not interpolated vertex classifications. A settled tile is
    // block/2 wide at every LOD; allow a metre beyond its half width for the
    // wrapped translation. An entire primitive takes the same material path.
    const float pad=31.;
    vec2 center=tileOrigin;
    vec2 central=mod(center+1080.,extent)-1080.;
    // These three footprints (including pad) end before the map seam.
    vec2 court=central-480.;
    float temple=central.x+480.;
    hasDistrictFinish=int((abs(central.x)<73.+pad&&abs(central.y)<73.+pad)
      ||(abs(court.x)<218.+pad&&abs(court.y)<249.+pad)
      ||(abs(temple)<19.43+pad&&abs(central.y)<247.+pad));
    vec4 p=vec4(position,1.);
    p.xz+=tileOrigin;
    vec2 uv=fieldUV(p.xz);
    p.y=texture2D(heightField,uv).r;
    v=p.xyz;
    trailMark=dirtRoute(p.xz);
    localInk=texture2D(gardens,p.xz/extent+.5);
    laneShift=texture2D(bendField,vec2(uv.y,.5)).r;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
