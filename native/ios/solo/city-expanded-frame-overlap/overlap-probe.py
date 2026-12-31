"""Generate a real Metal pair test, not a drawable or product admission."""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
def pinned(p,sha):
 b=p.read_bytes();assert hashlib.sha256(b).hexdigest()==sha
 return b.decode()
def source():
 prefix=pinned(HERE.parent/'city-asterion-product-drawable/AppleProductSmoke.swift','e00d1ea53aff927acdc7ae7526bcdbec5416ab45290064322d799be64bb7ad79')
 prefix=prefix.split('        // Actual product (not the qualificationForMetalTest constructor).')[0]
 def edit(s,a,b):
  assert s.count(a)==1,a[:100]
  return s.replace(a,b,1)
 prefix=edit(prefix,'a.count==7','a.count==10')
 prefix=edit(prefix,'CityHeliosPhysicalResourcesX44.load(root:physicalRoot)','CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:.extended38)')
 prefix=edit(prefix,'CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionX44)','CityTileArchive(data:physical.terrain,scope:physical.scope)')
 tail=pinned(HERE.parent/'city-expanded-admission/AppleContinuousTail.swift.txt','841d085b1f991090b0b54faad9588b1b0073725e804f5eeee02011d51a2cb8dc')
 head=tail[:tail.index('        for t in 0...journey.rows.count {')]
 head=edit(head,'a[8]','a[7]')
 loop=tail[tail.index('        for t in 0...journey.rows.count {'):tail.index('            if t==0 || changed || windowChanged || t%240==0 || t==journey.rows.count {')]
 return prefix+head+'''
        let mode=a[8]
        try need(["A1","A2","B","C"].contains(mode),"known pair mode")
        let overlap=mode=="B" || mode=="C"
        let captureRoot=URL(fileURLWithPath:a[9],isDirectory:true)
        try FileManager.default.createDirectory(at:captureRoot,withIntermediateDirectories:false)
        let suspectTicks:Set<Int>=[0,1,8880,8881,9120,9121,9360,9361]
        let secondColor=try target(.bgra8Unorm_srgb)
        // Allocate identical targets in every mode; C alone uses a distinct
        // depth target for the second command as a hazard counterexample.
        let secondDepth=try target(.depth32Float)
        let depths=[depth,mode=="C" ? secondDepth:depth]
        let secondRead=try nonnil(device.makeBuffer(length:row*h,options:.storageModeShared),"second color readback")
        let secondZ=try nonnil(device.makeBuffer(length:row*h,options:.storageModeShared),"second depth readback")
        let colors=[color,secondColor],colorReads=[readback,secondRead],depthReads=[depthReadback,secondZ]
        // All lanes allocate identical two-slot targets before the run.
        // A1/A2/B share tracked depth. C has independent second depth;
        // every mode shares the same actual queue. Blit precedes reuse.
        struct Flight {
            let cmd:MTLCommandBuffer,tick:Int,owner:Int,slot:Int
            let counts:CityAsterionSceneMetal.Counts
        }
        var pending=[Flight](),busyAtSecond=0,pairs=0,peakPending=0
        var pairedNS:UInt64=0,firstNS:UInt64=0
        let firsts=Set(stride(from:0,through:11040,by:240)).union([1908,3960,5873,8937,10252])
        let seconds=Set(firsts.map{$0+1})
        try need(firsts.isDisjoint(with:seconds),"nonoverlapping adjacent pairs")
        func packed(_ b:MTLBuffer)->Data {
            var data=Data();data.reserveCapacity(w*h*4)
            for y in 0..<h {data.append(b.contents().advanced(by:y*row).assumingMemoryBound(to:UInt8.self),count:w*4)}
            return data
        }
        func hash(_ b:MTLBuffer)->String {CityArchiveDigest.hex(packed(b))}
        func flush()throws {
            for item in pending {
                item.cmd.waitUntilCompleted()
                try need(item.cmd.status == .completed,"real pair command terminal")
            }
            for item in pending {
                let c=item.counts
                let color=colorReads[item.slot],z=depthReads[item.slot]
                let rawColor=color.contents().assumingMemoryBound(to:UInt32.self)
                let rawDepth=z.contents().assumingMemoryBound(to:UInt32.self)
                var colored=false,geometry=false
                for y in 0..<h {for x in 0..<w {
                    let i=y*row/4+x,d=Float(bitPattern:rawDepth[i])
                    try need(d.isFinite&&(0...1).contains(d),"real finite depth")
                    colored = colored || rawColor[i]&0x00ffffff != 0
                    geometry = geometry || d<1
                }}
                try need(colored&&geometry,"actual nonblank color and depth")
                if suspectTicks.contains(item.tick) {
                    let prefix=String(item.tick)
                    try packed(color).write(to:captureRoot.appendingPathComponent(prefix+".bgra"))
                    try packed(z).write(to:captureRoot.appendingPathComponent(prefix+".depth"))
                }
                let draws=[c.terrain,c.facade,c.street,c.traffic,c.skyline,c.streetGlow,c.player,c.sky,c.palms,c.parked,c.optics,c.rail,c.relic,c.building,c.air,c.dynamicIndices]
                print("ASHLEY_CITY_PAIR_FRAME tick=\\(item.tick) owner=\\(item.owner) color=\\(hash(color)) depth=\\(hash(z)) draws=\\(draws.map(String.init).joined(separator:","))")
            }
            pending.removeAll(keepingCapacity:true)
        }
'''+loop+'''
            if firsts.contains(t) || seconds.contains(t) {
                let isFirst=firsts.contains(t),slot=isFirst ? 0:1
                if isFirst {try need(pending.isEmpty,"no previous pair");firstNS=DispatchTime.now().uptimeNanoseconds}
                else if overlap {
                    try need(pending.count==1,"first actual submission retained")
                    if pending[0].cmd.status != .completed && pending[0].cmd.status != .error {busyAtSecond+=1}
                }
                let f=try nonnil(routeStage.prepareAsterionSource(run:routeRun,width:w,height:h),"live route source")
                // No object/receipt UUIDs: capture stable actual source
                // values to distinguish material, view, population and GPU.
                let pop=try nonnil(f.population,"actual population")
                let material=f.materialWords.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
                let camera=f.camera.view.glClip.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
                func wordHash<T>(_ words:[T])->String {words.withUnsafeBytes{CityArchiveDigest.hex(Data($0))}}
                let traffic=(pop.traffic.sedan+pop.traffic.truck).flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
                let parkedWords=(pop.parked?.selection.batches.flatMap{$0.columns} ?? []).flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
                let dynWords=(pop.decoration?.matrices ?? []).flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
                let glowIDs=pop.decoration?.glow.ids ?? []
                var facadeWords=[UInt64]()
                for r in pop.facades.rows {
                    facadeWords += [UInt64(r.mesh.id),UInt64(r.start),UInt64(r.count),r.inner ? 1:0,r.offsetX.bitPattern,r.offsetZ.bitPattern,r.clipZ.bitPattern,UInt64(r.runs.count)]
                    for run in r.runs {facadeWords += [UInt64(run.lowerBound),UInt64(run.upperBound)]}
                }
                let drawOrder=pop.decoration?.order.map{$0.rawValue}.joined(separator:",") ?? ""
                print("ASHLEY_CITY_PAIR_SOURCE tick=\\(t) material=\\(wordHash(material)) camera=\\(wordHash(camera)) traffic=\\(wordHash(traffic)) parked=\\(wordHash(parkedWords)) dynamic=\\(wordHash(dynWords)) glow=\\(wordHash(glowIDs)) facades=\\(wordHash(facadeWords)) order=\\(drawOrder)")
                let cmd=try nonnil(queue.makeCommandBuffer(),"one real queue")
                let counts=try nonnil(routeStage.withAsterionScene(f){p,auth,run,current in
                    let n=try routeGPU.encode(p,authority:auth,run:run,command:cmd,color:colors[slot],depth:depths[slot],current:current)
                    try need(current()&&n.terrain>0&&n.facade>0&&n.player>0,"same actual world")
                    return n
                },"actual one shot packet")
                try need(try routeStage.withAsterionScene(f){_,_,_,_ in true}==nil,"no source replay")
                let blit=try nonnil(cmd.makeBlitCommandEncoder(),"ordered same-command readback")
                for (texture,buffer) in [(colors[slot],colorReads[slot]),(depths[slot],depthReads[slot])] {
                    blit.copy(from:texture,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:w,height:h,depth:1),
                        to:buffer,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*h)
                }
                blit.endEncoding()
                pending.append(.init(cmd:cmd,tick:t,owner:at,slot:slot,counts:counts))
                peakPending=max(peakPending,pending.count)
                cmd.commit()
                // In A, wait immediately; in B, encode next tick while the
                // prior resource is retained. Readback hashing after the
                // complete pair is identical and outside the inner encode.
                if !overlap && isFirst {cmd.waitUntilCompleted()}
                if !isFirst {
                    for item in pending{item.cmd.waitUntilCompleted()}
                    pairedNS+=DispatchTime.now().uptimeNanoseconds-firstNS
                    try flush();pairs+=1
                }
                routeRenders+=1;renderedOwners.insert(at)
                peakAllocated=max(peakAllocated,device.currentAllocatedSize)
            }else{
                try need(pending.isEmpty,"pairs adjacent, never stale")
                try need(try routeStage.observeExpandedQualificationForMetalTest(run:routeRun,width:w,height:h),"exact skipped interval")
                routeSkipped+=1
            }
        }
        try need(routeOwners==[189,188,170,169,168,167,149,148]&&pairs==firsts.count&&routeRenders==2*pairs&&pending.isEmpty,"exact original route all pairs")
        try need(routeStage.pause(run:routeRun)&&routeHandlers.currentLease()==nil && !routeStage.presentationAvailable,"no invented drawable")
        withExtendedLifetime(secondDepth) {}
        try routeStage.retire()
        try need(routeStage.readout.physicsHeightBytes==0,"physical cache released")
        print("ASHLEY_CITY_PAIR_PASS mode=\\(mode) width=\\(w) height=\\(h) pairs=\\(pairs) frames=\\(routeRenders) maxRetained=\\(peakPending) busyAtSecond=\\(busyAtSecond) totalPairMs=\\(Double(pairedNS)/1e6) peakMetalBytes=\\(peakAllocated) actualOffscreen=true actualPresented=false physicalDevice=false")
    }
}
'''
if __name__=='__main__':Path(sys.argv[1]).write_text(source())
