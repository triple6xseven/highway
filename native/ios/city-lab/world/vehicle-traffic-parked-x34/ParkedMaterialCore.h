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
P3 parkedSurface(P3 v,P3 n,P3 paint,float kind,P3 eye,P3 zenith,P3 haze,P3 accent,float clock,float reach,float horizon) {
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
    float facing=0.48+0.14*n.z-0.1*n.x+0.16*n.y;
    P3 base=zenith*0.62+P3(0.023,0.011,0.078)+accent*0.065;
    P3 silhouette=solidFace?mix(base,haze,mix(facing,1.0,smoothstep(0.59*reach,horizon,dist))):haze;
    P3 lit=mix(color,silhouette,smoothstep(reach*0.22,cutoff*0.94,dist));
    return P3(parkedEOTF(lit.x),parkedEOTF(lit.y),parkedEOTF(lit.z));
}
