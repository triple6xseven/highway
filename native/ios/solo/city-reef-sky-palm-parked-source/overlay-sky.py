#!/usr/bin/env python3
"""Private authenticated observed91 source-only sky packet supplement.
No live renderer or legacy input widening; depends on Stage's narrow current
reef source authority supplied by the independent source/terrain owner.
Usage: overlay-sky.py EXACT_CITYADVANCEDSKYGEOMETRY_SWIFT NEW_SWIFT
"""
from pathlib import Path
import hashlib,sys
p,out=map(Path,sys.argv[1:]);raw=p.read_bytes();sha=lambda b:hashlib.sha256(b).hexdigest();assert sha(raw)=='7341775f49c0ea55d9029c0f02c3f1dd148e4eb73a3c4f0d42eaada472764001';s=raw.decode()
def edit(a,b):
 global s
 assert s.count(a)==1,(a[:120],s.count(a));s=s.replace(a,b)
marker='    private static func make(view:[SIMD4<Double>],projection:[SIMD4<Double>],clip:[SIMD4<Double>],'
insert='''    #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    /// Separate source-only qualification. `f` is the actual current
    /// privately minted Stage frame from withObserved91ReefSource. No raw
    /// palette argument, no drawable, no full scene/CorePacket, no old48
    /// scope widening and no permit to use this packet after the wrapper.
    @MainActor static func prepareObserved91ReefSource(_ f:CityAsterionSourceFrame)throws->Self {
        let c=f.camera,t=c.terrainInput,p=f.palette.words,s=f.sourceReadout.snapshot,b=s.pose.body
        let m=try CityStockTerrainUniforms.observed91ReefSourceCandidate(f).vectors
        guard f.observed91ReefSourceQualified,!f.productionAvailable,m.count==16,p.count==16,
              s==c.pose.pose.snapshot,t.tick==s.ticks,t.x==b.x,t.z==b.z,t.reach==305.76,
              f.palette.owner==(try CityTileGrid.owner(b.x,b.z)),f.sourceReadout.physicsTileIDs.contains(f.palette.owner),
              t.eye==[c.view.eye.x,c.view.eye.y,c.view.eye.z],
              m[0]==SIMD4(Float(c.view.eye.x),Float(c.view.eye.y),Float(c.view.eye.z),0),
              m[1]==SIMD4(p[0],p[1],p[2],0),m[2]==SIMD4(p[3],p[4],p[5],0),m[3]==SIMD4(p[6],p[7],p[8],0),
              m[12].y==Float(s.pose.time*0.31),m[12].z==p[12],m[12].w==p[13],
              p[13]>0,(0...1).contains(p[13]),(p[13]...1).contains(p[12]),m[13]==SIMD4(305.76,660.04,p[14],0),
              m[10] == .zero,m[11] == .zero,m[14]==SIMD4(0,0,0,38),m[15] == .zero else{throw CityAdvancedSkyError.invalidSource}
        let sky:[SIMD4<Float>]=[m[0],m[1],m[2],m[3],m[12],.init(m[13].z,0,0,0),m[10],m[11]]
        let v=c.view
        return try make(view:v.view,projection:v.glProjection,clip:v.glClip,eye:t.eye,width:t.width,height:t.height,sourceSky:sky,maximumWet:1,maximumAbyss:1)
    }
    #endif
'''
edit(marker,insert+marker)
edit('eye:[Double],width:Int,height:Int,sourceSky:[SIMD4<Float>],maximumWet:Float)throws->Self{','eye:[Double],width:Int,height:Int,sourceSky:[SIMD4<Float>],maximumWet:Float,maximumAbyss:Float=0)throws->Self{')
edit('(0...maximumWet).contains(sourceSky[4].z),sourceSky[4].w==0,','(0...maximumWet).contains(sourceSky[4].z),(0...maximumAbyss).contains(sourceSky[4].w),')
# The exact old guard is restored when new private method is removed.
assert s.replace(insert,'').replace(',maximumAbyss:Float=0','').replace('(0...maximumAbyss).contains(sourceSky[4].w)','sourceSky[4].w==0').encode()==raw
assert not out.exists();out.write_text(s);print('OBSERVED91_REEF_SKY_SOURCE_OVERLAY_PASS base='+sha(raw)+' candidate='+sha(out.read_bytes())+' oldPrepareDepth0=true actualSourceOnly=true shaderUnchanged=true')
