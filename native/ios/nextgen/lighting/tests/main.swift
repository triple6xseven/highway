import Foundation
typealias L = AfterglowLighting
typealias G = AfterglowShadowGrid
typealias V = SIMD3<Float>
let f=L.Frame.dusk
var checks=0
func check(_ value: Bool,_ message: String) {
    if !value {fatalError(message)}
    checks+=1
}
func close(_ a: Float,_ b: Float,_ eps: Float=0.00001)->Bool {abs(a-b) <= eps}
func sample(_ n: V,_ v: V = V(0,1,1),_ rough: Float=0.6,_ m: Float=0,_ ao: Float=1,_ vis: Float=1)->V {
    L.shade(f,albedo:V(repeating:0.28),normal:n,toEye:v,roughness:rough,metalness:m,ao:ao,sunVisible:vis)
}
check(MemoryLayout<L.Frame>.stride==64 && MemoryLayout<L.Frame>.alignment==16,"frame ABI")
check(MemoryLayout<G.GPUPage>.stride==48 && MemoryLayout<G.GPUPage>.alignment==16,"page ABI")
check(close(L.decodeSRGB(0.5),0.21404114)&&close(L.encodeSRGB(0.18),0.4613561),"color-space reference")
for i in 0...255 {let a=Float(i)/255;check(close(L.encodeSRGB(L.decodeSRGB(a)),a,0.000002),"sRGB round trip")}
let sun=L.rgb(f.toSunExposure), north=V(0,1,0)
let lit=sample(sun), away=sample(-sun), ambient=sample(sun,V(0,1,1),0.6,0,1,0)
check(lit.x>lit.z && lit.x>away.x*2 && lit.x>ambient.x*2,"warm directional key & retained ambient")
let sky=sample(north,north,0.6,0,1,0)
check(sky.z > sky.x && sky.x>0,"shadow retains cool ambient")
check(sample(-sun,north,0.6,0,0,1) == .zero,"backside no direct radiation")
check(sample(north,north,0.6,0,0,0) == .zero,"zero direct and indirect")
let specV=L.unit(2*L.dot(north,sun)*north-sun)
check(sample(north,specV,0.21,1).x > sample(north,specV,0.88,1).x,"roughness widens specular")
check(close(L.contactVisibility(.zero,radii:SIMD2(1,2),gap:0),0.48),"parked contact")
check(L.contactVisibility(.zero,radii:SIMD2(1,2),gap:0.8)==1 && L.contactVisibility(SIMD2(2,0),radii:SIMD2(1,2),gap:0)==1,"no airborne/far floating mark")
let page=G.layout(anchor:.zero,toSun:sun)!
check(page.near.worldTexel==0.1875 && page.far.worldTexel==0.5625 && G.Layout.rawDepthBytes==1_048_576,"raw shadow budget")
let tiny=G.layout(anchor:V(0.05,0.01,0),toSun:sun)!
check(page.near==tiny.near && page.far==tiny.far,"stationary shadow under small camera jitter")
let stepped=G.layout(anchor:L.unit(L.rgb(page.near.u))*page.near.worldTexel,toSun:sun)!
let a=page.near.uvz(.zero),b=stepped.near.uvz(.zero)
check(close(abs(a.x-b.x),1/512) && close(a.y,b.y) && close(a.z,b.z),"single texel step")
check(page.near.uvz(sun).z < page.near.uvz(-sun).z,"caster depth sign")
check(G.layout(anchor:V(.nan,0,0),toSun:sun)==nil && G.layout(anchor:.zero,toSun:.zero)==nil,"invalid geometry refused")
check(G.farMix(distance:34)==0 && G.farMix(distance:38)==0.5 && G.farMix(distance:42)==1,"cascade blend")
check(G.unshadowedMix(distance:112)==0 && G.unshadowedMix(distance:120)==0.5 && G.unshadowedMix(distance:128)==1,"far fade")
let k=G.CacheKey(page:page.near,casterRevision:1), changed=G.CacheKey(page:page.near,casterRevision:2)
check(G.update(near:true,batchCount:8,key:k,previous:nil) == .render,"cold")
check(G.update(near:true,batchCount:8,key:k,previous:k) == .reuse,"warm")
check(G.update(near:true,batchCount:8,key:changed,previous:k) == .render,"invalidate")
check(G.update(near:false,batchCount:5,key:k,previous:k) == .contactOnly,"over-budget refuses stale map")
let grille:[V]=[.zero,north,-north,sun,-sun,V(1,0,0),V(1,0.005,0),V(0.01,0,1)]
for n in grille {for v in grille {for m:Float in [0,0.5,1]{for r:Float in [0,0.2,0.55,1]{for s:Float in [0,0.5,1]{
    let c=sample(n,v,r,m,1,s)
    check(c.x.isFinite && c.y.isFinite && c.z.isFinite && min(c.x,min(c.y,c.z))>=0 && max(c.x,max(c.y,c.z))<=1.00001,"finite bounded grazing or degenerate input")
}}}}}
print("PASS",checks,"checks; warm key",lit,"unlit sky",sky,"near/far texel",page.near.worldTexel,page.far.worldTexel,"raw depth bytes",G.Layout.rawDepthBytes)
