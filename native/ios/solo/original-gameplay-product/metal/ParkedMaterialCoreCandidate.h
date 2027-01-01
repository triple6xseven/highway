// Literal restricted original mobile facade equations: only sealed parked
// tags 0, 2, 7; clear, non-PC, non-abyss, non-squall, no added art. Inputs
// are authored UNORM bytes decoded in vertex shader, display-space palette.
// This shared core is compiled by Metal and the original-source GLES check.
float parkedEOTF(float c) {
    return c <= 0.04045 ? c*0.0773993808 : pow(c*0.9478672986+0.0521327014,2.4);
}
bool parkedDissolve(float d,float cutoff,P2 glPixel) {
    float threshold=fract(52.982*fract(dot(glPixel,P2(0.06711056,0.00583715))));
    return d>cutoff*0.76 && (d>=cutoff || smoothstep(cutoff*0.76,cutoff,d)>threshold);
}
#ifdef PARKED_REEF
// Original ocean.js, stock repeat/trilinear texture; no extra auxiliary pass.
P3 parkedWaterPattern(P2 point,float tideTime,PARKED_TEX_DECL) {
    P2 current=P2(.007,-.009)*tideTime;
    P2 st=point/45.;
    P2 move=.019*P2(sin(st.y*12.56637+1.23*tideTime),cos(st.x*12.56637+tideTime));
    P3 wide=PARKED_RGB(tideMap,point.yx/30.+move-current);
    P3 fine=PARKED_RGB(tideMap,st+current+.041*wide.gb-move.yx);
    return fine*(.73+.43*wide.g)+wide*.36;
}
float parkedFilteredSun(P3 world,float tideTime,PARKED_TEX_DECL) {
    P3 wave=parkedWaterPattern(world.xz-world.y*P2(.52,-.22),tideTime,tideMap);
    return (.85*wave.r+.34*wave.g)*(.41+.44*wave.b);
}
// Original paving.js fogCity under the admitted original clear storm==0.
P3 parkedFogCity(P3 c,float range,P3 haze,float reach,float abyss) {
    float r=reach;
    P3 dry=mix(c,haze,smoothstep(r*.23,r*.91,range)*.85+smoothstep(r*.68,r,range)*.15);
    if(abyss<.001)return dry;
    P3 scatter=P3(.061,.48,.61)+.31*haze;
    float depth=1.-exp(-.009*max(range-5.,0.));
    P3 tinted=c*mix(P3(1.),P3(.21,.76,.92),depth);
    P3 wet=mix(tinted,mix(scatter,haze,smoothstep(59.,199.,range)),depth);
    return mix(dry,wet,abyss);
}
#endif
P3 parkedSurface(P3 v,P3 n,P3 paint,float kind,P3 eye,P3 zenith,P3 haze,P3 accent,float clock,float reach,float horizon
#ifdef PARKED_REEF
    ,float tideTime,float abyss,PARKED_TEX_DECL
#endif
) {
    float dist=length(v-eye);
    bool solidFace=kind<1.5;
    float cutoff=solidFace?reach:0.88*reach;
    float light=0.54+0.30*n.y+0.18*n.z-0.12*n.x;
    float rim=1.0-abs(dot(n,eye-v))/max(0.001,dist);
    P3 color=paint;
    if(kind<0.5) color*=light;
    else if(kind<2.5) color*=1.22;
    else {
        float flash=0.14*sin(2.7*clock+0.31*v.y);
        color*=(0.65+rim*0.54+abs(n.x)*0.22+flash);
        color+=P3(0.22,0.20,0.26)*pow(rim,2.0);
    }
#ifdef PARKED_REEF
    // Exact original facade order: caustics then tint then nested fog then
    // normal skyline blend and EOTF. Do not double fog or alter alpha.
    if(abyss>.01&&dist<reach){
        float pattern=parkedFilteredSun(v+P3(v.y*.44,0.,v.y*.07),tideTime,tideMap);
        color+=abyss*P3(.18,.79,1.)*pattern*(.3+.44*max(0.,n.y)+.38*rim);
        color*=mix(P3(1.),P3(.61,.8,.97),abyss);
        color=mix(color,parkedFogCity(color,dist,haze,reach,abyss),abyss);
    }
#endif
    float facing=0.48+0.14*n.z-0.1*n.x+0.16*n.y;
    P3 base=zenith*0.62+P3(0.023,0.011,0.078)+accent*0.065;
    P3 silhouette=solidFace?mix(base,haze,mix(facing,1.0,smoothstep(0.59*reach,horizon,dist))):haze;
    P3 lit=mix(color,silhouette,smoothstep(reach*0.22,cutoff*0.94,dist));
    return P3(parkedEOTF(lit.x),parkedEOTF(lit.y),parkedEOTF(lit.z));
}
