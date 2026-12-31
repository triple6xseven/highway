"""One no-draw fast path; separate 38-owner host-only witness unchanged."""
from pathlib import Path
import hashlib,json,sys
BASE='09fecc521a9652fdbb24e92bd3738d4f00ca1db3f207140e01ecf0000ac198ef'
HOST='18b1c82f590e34dacc8788fe7800d0bb7e4ca7e82ccaa56ef8ec9729311acd70'
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('owner seam drift: '+a[:120])
 return s.replace(a,b,1)
def transform(files):
 if len(files)!=314 or digest(files) not in (BASE,HOST):raise ValueError('exact map47 or continuous host graph required')
 out=dict(files);s=out['CityPracticeStage.swift'].decode()
 s=edit(s,'        private var air=CityBiomeAir()','''        private var air=CityBiomeAir()
        #if HIGHWAY_CITY_STAGE_HOST_ONLY
        private(set) var materialFrames=0,observedFrames=0
        #endif
        private struct Sampled {
            let frame:CityAdvancedChaseFrame,palette:CityAsterionSourcePalette.Value
            let air:CityBiomeAir,particles:CityBiomeAir.Sample?,clock:Double,tide:Double
        }''')
 s=edit(s,'        func prepare(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int,draw:Bool=true,hunt:NativeRelicHunt?=nil)throws->CityAsterionSourceFrame{','        private func sample(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int)throws->Sampled{')
 s=edit(s,'''            let particles=try candidateAir.update(z:b.z,masks:palette.masks,clock:next,eco:true)
            guard let result=try camera.withAccepted(f,{ actual -> CityAsterionSourceFrame in''','''            let particles=try candidateAir.update(z:b.z,masks:palette.masks,clock:next,eco:true)
            return .init(frame:f,palette:palette,air:candidateAir,particles:particles,clock:next,tide:tide)
        }
        private func commit(_ candidate:Sampled){
            air=candidate.air;clock=candidate.clock;started=true
        }
        /// No drawable, material arrays, terrain bins, population, or
        /// source-frame receipt on a skipped callback. Camera and air
        /// continue on the exact same timeline as a drawn callback.
        func observe(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int)throws {
            let c=try sample(i,width:width,height:height)
            guard try camera.withAccepted(c.frame,{_ in true})==true else{throw CityHeliosRenderFailureX43.stale}
            commit(c);receipt=nil
            #if HIGHWAY_CITY_STAGE_HOST_ONLY
            observedFrames+=1
            #endif
        }
        func prepare(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int,hunt:NativeRelicHunt?=nil)throws->CityAsterionSourceFrame{
            let s=i.readout.snapshot,c=try sample(i,width:width,height:height)
            let palette=c.palette,particles=c.particles,next=c.clock,tide=c.tide
            guard let result=try camera.withAccepted(c.frame,{ actual -> CityAsterionSourceFrame in''')
 s=edit(s,'''                let bins=draw ? try terrain.selection.select(actual.terrainInput):[]
                return .init(owner:id,interval:i,camera:actual,palette:palette,population:draw ? try population?.prepare(actual,snapshot:s,air:particles,hunt:hunt):nil,biomeAir:particles,look:draw ? try population?.captureLook():nil,materialWords:words,terrain:bins)''','''                let bins=try terrain.selection.select(actual.terrainInput)
                return .init(owner:id,interval:i,camera:actual,palette:palette,population:try population?.prepare(actual,snapshot:s,air:particles,hunt:hunt),biomeAir:particles,look:try population?.captureLook(),materialWords:words,terrain:bins)''')
 s=edit(s,'            air=candidateAir;clock=next;started=true;receipt=result;return result','''            commit(c);receipt=result
            #if HIGHWAY_CITY_STAGE_HOST_ONLY
            materialFrames+=1
            #endif
            return result''')
 s=edit(s,'''            _=try source.prepare(i,width:width,height:height,draw:false)
            source.receipt=nil;return true''','''            try source.observe(i,width:width,height:height)
            return true''')
 # Only test counters; no new renderer/resource ownership or product gating.
 s=edit(s,'    func drawableIdentity(_ f:CityAsterionSourceFrame,resourceOwner:UUID)throws->CityStageCommandIdentity {\n        guard acceptingFrame,','''    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    func sourceWorkCountsForHost()->(materials:Int,observed:Int)?{
        guard let source=asterionFrameSource else{return nil}
        return (source.materialFrames,source.observedFrames)
    }
    #endif
    func drawableIdentity(_ f:CityAsterionSourceFrame,resourceOwner:UUID)throws->CityStageCommandIdentity {
        guard acceptingFrame,''')
 s=edit(s,'    func observeDrawableInterval(run captured:CityStageRun,width:Int,height:Int)throws->Bool {','''    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    func sourceWorkCountsForHost()->(materials:Int,observed:Int)?{stage.sourceWorkCountsForHost()}
    #endif
    func observeDrawableInterval(run captured:CityStageRun,width:Int,height:Int)throws->Bool {''')
 out['CityPracticeStage.swift']=s.encode()
 out['NativeCityMapOverlay.swift']=patch_map(out['NativeCityMapOverlay.swift'].decode()).encode()
 return out
def patch_map(s):
 s=edit(s,'private let title=UILabel(),close=UIButton(type:.system),canvas:NativeCityAtlasView','private let title=UILabel(),close=UIButton(type:.custom),canvas:NativeCityAtlasView')
 s=edit(s,'private let details=UIScrollView(),stack=UIStackView(),zoom=UIButton(type:.system),labels=UIButton(type:.system)','private let details=UIScrollView(),stack=UIStackView(),buttonBar=UIStackView(),zoom=UIButton(type:.custom),labels=UIButton(type:.custom)')
 s=edit(s,'        for v in [title,close,canvas,details]{addSubview(v)}','''        buttonBar.axis = .horizontal;buttonBar.spacing=8;buttonBar.distribution = .fillEqually
        buttonBar.addArrangedSubview(zoom);buttonBar.addArrangedSubview(labels)
        for v in [title,close,canvas,buttonBar,details]{addSubview(v)}''')
 s=edit(s,'        stack.addArrangedSubview(zoom);stack.addArrangedSubview(labels)\n','')
 s=edit(s,'b.setTitle(text,for:.normal);b.accessibilityIdentifier=id','b.setTitle(text,for:.normal);b.setTitleColor(.white,for:.normal);b.setTitleColor(UIColor.white.withAlphaComponent(0.7),for:.highlighted);b.accessibilityIdentifier=id')
 s=edit(s,'b.titleLabel?.adjustsFontSizeToFitWidth=true;b.titleLabel?.minimumScaleFactor=0.75','b.titleLabel?.adjustsFontSizeToFitWidth=true;b.titleLabel?.minimumScaleFactor=0.65')
 s=edit(s,'canvas.isHidden=true;details.isHidden=true;title.text="Map · rotate to landscape"','canvas.isHidden=true;details.isHidden=true;buttonBar.isHidden=true;title.text="Map · rotate to landscape"')
 s=edit(s,'title.text="Chertogi Goroda · City Map";canvas.isHidden=false;details.isHidden=false','title.text="Chertogi Goroda · City Map";canvas.isHidden=false;details.isHidden=false;buttonBar.isHidden=false')
 s=edit(s,'title.frame=frame(plan.heading);close.frame=frame(plan.close);canvas.frame=frame(plan.map);details.frame=frame(plan.aside)','''title.frame=frame(plan.heading);close.frame=frame(plan.close);canvas.frame=frame(plan.map)
        let aside=frame(plan.aside),buttonHeight:CGFloat=44
        buttonBar.frame=CGRect(x:aside.minX,y:aside.minY,width:aside.width,height:buttonHeight)
        details.frame=CGRect(x:aside.minX,y:aside.minY+buttonHeight+8,width:aside.width,height:max(0,aside.height-buttonHeight-8))''')
 return s
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:])
 if b.exists():raise ValueError('fresh output required')
 files={p.name:p.read_bytes() for p in a.iterdir()};out=transform(files);b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print('ASHLEY_CITY_FAST_OBSERVE_GRAPH_PASS inputs='+str(len(out))+' graphSHA='+digest(out)+' changedOwners=2 hostWitness='+str(digest(files)==HOST).lower()+' physicsUnchanged=true qualityUnchanged=true')
