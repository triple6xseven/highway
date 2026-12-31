#if canImport(UIKit)
import UIKit

@MainActor private final class NativeCityAtlasView:UIView {
    let atlas:NativeCityMapAtlas,snapshot:NativeCityMapSnapshot
    private var nearby=false,showBiomes=false
    private let factor:CGFloat
    init(atlas:NativeCityMapAtlas,snapshot:NativeCityMapSnapshot,factor:CGFloat){
        self.atlas=atlas;self.snapshot=snapshot;self.factor=factor
        super.init(frame:.zero);isOpaque=true;backgroundColor=UIColor(red:0.045,green:0.035,blue:0.13,alpha:1)
        isAccessibilityElement=true
        accessibilityLabel="Original City map. Current area: "+(snapshot.pocket ?? snapshot.district)
        accessibilityHint="Only the bright outlined region is part of the current native preview."
        contentMode = .redraw
    }
    required init?(coder:NSCoder){return nil}
    func update(nearby:Bool,biomes:Bool){
        guard nearby != self.nearby || biomes != showBiomes else{return}
        self.nearby=nearby;showBiomes=biomes;setNeedsDisplay()
    }
    private func ink(_ rgb:UInt32,_ alpha:CGFloat=1)->UIColor {
        UIColor(red:CGFloat((rgb>>16)&255)/255,green:CGFloat((rgb>>8)&255)/255,blue:CGFloat(rgb&255)/255,alpha:alpha)
    }
    override func draw(_ rect:CGRect){
        guard let c=UIGraphicsGetCurrentContext(),bounds.width>0,bounds.height>0 else{return}
        let side=min(bounds.width,bounds.height)
        let box=CGRect(x:(bounds.width-side)/2,y:(bounds.height-side)/2,width:side,height:side)
        let port=NativeCityMapViewport(point:snapshot.point,nearby:nearby),s=side/CGFloat(port.span)
        func screen(_ p:NativeCityMapPoint)->CGPoint{
            let v=port.normalized(p);return .init(x:box.minX+CGFloat(v.x)*side,y:box.minY+CGFloat(v.z)*side)
        }
        func worldRect(_ x:Double,_ z:Double,_ w:Double,_ h:Double)->CGRect{
            let p=screen(.init(x,z));return .init(x:p.x,y:p.y,width:CGFloat(w)*s,height:CGFloat(h)*s)
        }
        func poly(_ rows:[[NativeCityMapPoint]],close:Bool=false)->CGPath {
            let path=CGMutablePath()
            for row in rows{
                guard let first=row.first else{continue}
                path.move(to:screen(first));for p in row.dropFirst(){path.addLine(to:screen(p))}
                if close{path.closeSubpath()}
            }
            return path
        }
        func drawLines(_ rows:[[NativeCityMapPoint]],_ color:UIColor,_ width:CGFloat){
            c.addPath(poly(rows));c.setStrokeColor(color.cgColor);c.setLineWidth(width);c.setLineCap(.round);c.setLineJoin(.round);c.strokePath()
        }
        c.saveGState();defer{c.restoreGState()}
        c.addPath(UIBezierPath(roundedRect:box,cornerRadius:11).cgPath);c.clip()
        c.setFillColor(ink(0x100b27).cgColor);c.fill(box)
        // The nine original atlas thirds, with the original palette.
        for (i,z) in atlas.zones.enumerated(){
            let r=worldRect(Double(i%3)*720,Double(i/3)*720,720,720)
            c.setFillColor(ink(z.color,0.12).cgColor);c.fill(r)
            c.setStrokeColor(ink(z.color,0.22).cgColor);c.setLineWidth(0.65);c.stroke(r)
        }
        let reef2=atlas.reef.map{NativeCityMapPoint($0.x,$0.z+2160)}
        c.addPath(poly([atlas.reef,reef2],close:true));c.setFillColor(ink(0x31dfff,0.13).cgColor);c.setStrokeColor(ink(0x62faff,0.38).cgColor);c.setLineWidth(1);c.drawPath(using:.fillStroke)
        drawLines(atlas.roads,ink(0x9875df,0.48),max(0.7,7*s))
        for trail in atlas.trails{drawLines(trail.lines,ink(trail.color,0.42),max(0.8,8*s))}
        for bypass in atlas.bypasses{drawLines(bypass.lines,ink(bypass.color,0.65),max(1.0,8*s))}
        // Coverage is separate from original road geometry. Dim all
        // unsupported reference-map areas without inventing closed roads.
        let unavailable=CGMutablePath()
        unavailable.addRect(worldRect(0,0,2160,2160))
        for id in snapshot.sealed{let o=NativeCityMapSnapshot.tileOrigin(id);unavailable.addRect(worldRect(o.x,o.z,120,120))}
        c.addPath(unavailable);c.setFillColor(ink(0x09071b,0.46).cgColor);c.fillPath(using:.evenOdd)
        for id in snapshot.sealed{
            let o=NativeCityMapSnapshot.tileOrigin(id);c.setFillColor(ink(0x56ffe0,0.10).cgColor);c.fill(worldRect(o.x,o.z,120,120))
        }
        drawLines(snapshot.scopeEdges.map{[$0.0,$0.1]},ink(0x7dffe7,0.95),1.6)
        func caption(_ title:String,at p:NativeCityMapPoint,color:UIColor){
            guard port.contains(p)else{return}
            let q=screen(p),font=UIFont.systemFont(ofSize:(nearby ? 11:10)*factor,weight:.semibold)
            let attrs:[NSAttributedString.Key:Any]=[.font:font,.foregroundColor:color]
            let text=title as NSString,sz=text.size(withAttributes:attrs)
            guard sz.width+10<=box.width else{return}
            let tx=max(box.minX+4,min(box.maxX-sz.width-4,q.x-sz.width/2))
            let ty=max(box.minY+4,min(box.maxY-sz.height-4,q.y-sz.height/2))
            let label=CGRect(x:tx-3,y:ty-2,width:sz.width+6,height:sz.height+4)
            c.setFillColor(ink(0x100a27,0.82).cgColor);c.addPath(UIBezierPath(roundedRect:label,cornerRadius:4).cgPath);c.fillPath()
            text.draw(at:.init(x:tx,y:ty),withAttributes:attrs)
        }
        if showBiomes {
            // Public district names and authored ellipse bounds only; no
            // collectible locations, event pins, entrances, or guide.
            for area in atlas.vistas {
                guard let rx=area.rx,let rz=area.rz else{continue}
                c.setFillColor(ink(area.color,0.15).cgColor);c.setStrokeColor(ink(area.color,0.7).cgColor);c.setLineWidth(1)
                let e=worldRect(area.x-rx,area.z-rz,rx*2,rz*2);c.fillEllipse(in:e);c.strokeEllipse(in:e)
            }
            for area in atlas.biomes+atlas.vistas{caption(area.name,at:area.point,color:ink(area.color))}
        }else{
            for area in atlas.zones{caption(area.name,at:area.point,color:ink(area.color))}
        }
        // A screen-space marker is constant-size at either zoom. The source
        // orientation is clockwise from north (+Z south); no inferred GPS.
        let p=screen(snapshot.point)
        c.saveGState();c.translateBy(x:p.x,y:p.y);c.rotate(by:CGFloat(snapshot.azimuth))
        let arrow=CGMutablePath();arrow.move(to:.init(x:0,y:-9));arrow.addLine(to:.init(x:6.5,y:7));arrow.addLine(to:.init(x:0,y:4));arrow.addLine(to:.init(x:-6.5,y:7));arrow.closeSubpath()
        c.setStrokeColor(ink(0x0c0718).cgColor);c.setFillColor(UIColor.white.cgColor);c.setLineWidth(2);c.addPath(arrow);c.drawPath(using:.fillStroke);c.restoreGState()
    }
}

/// A real paused UIKit overlay, not a Metal renderer or another simulation.
/// No timer, input handler, save, network operation or hidden discovery data.
@MainActor final class NativeCityMapOverlay:UIView {
    private let title=UILabel(),close=UIButton(type:.system),canvas:NativeCityAtlasView
    private let details=UIScrollView(),stack=UIStackView(),zoom=UIButton(type:.system),labels=UIButton(type:.system)
    private let onClose:()->Void
    private let factor:CGFloat
    private var nearby=false,biomes=false
    init(atlas:NativeCityMapAtlas,snapshot:NativeCityMapSnapshot,interfaceScale:CGFloat,onClose:@escaping()->Void){
        let f=max(0.8,min(1.1,interfaceScale));factor=f
        self.onClose=onClose;canvas=NativeCityAtlasView(atlas:atlas,snapshot:snapshot,factor:f)
        super.init(frame:.zero);backgroundColor=UIColor(red:0.06,green:0.035,blue:0.14,alpha:1);isOpaque=true
        accessibilityIdentifier="city.map.overlay";accessibilityViewIsModal=true
        title.text="Chertogi Goroda · City Map";title.textColor = .white;title.font = .systemFont(ofSize:21*factor,weight:.bold);title.adjustsFontSizeToFitWidth=true;title.minimumScaleFactor=0.65
        configure(close,"Close","city.map.close",#selector(closeTapped))
        configure(zoom,"Nearby view","city.map.zoom",#selector(zoomTapped))
        configure(labels,"Show biomes","city.map.labels",#selector(labelsTapped))
        for v in [title,close,canvas,details]{addSubview(v)}
        stack.axis = .vertical;stack.spacing=8;stack.alignment = .fill
        stack.translatesAutoresizingMaskIntoConstraints=false;details.addSubview(stack)
        NSLayoutConstraint.activate([stack.leadingAnchor.constraint(equalTo:details.contentLayoutGuide.leadingAnchor),
          stack.trailingAnchor.constraint(equalTo:details.contentLayoutGuide.trailingAnchor),
          stack.topAnchor.constraint(equalTo:details.contentLayoutGuide.topAnchor),
          stack.bottomAnchor.constraint(equalTo:details.contentLayoutGuide.bottomAnchor),
          stack.widthAnchor.constraint(equalTo:details.frameLayoutGuide.widthAnchor)])
        details.alwaysBounceVertical=false
        func text(_ value:String,_ color:UIColor,_ size:CGFloat,_ weight:UIFont.Weight = .regular){
            let label=UILabel();label.text=value;label.textColor=color;label.font = .systemFont(ofSize:size*factor,weight:weight)
            label.numberOfLines=0;label.adjustsFontForContentSizeCategory=true;stack.addArrangedSubview(label)
        }
        let mint=UIColor(red:0.49,green:1,blue:0.91,alpha:1)
        text("YOU ARE HERE",mint,12,.semibold)
        text(snapshot.pocket ?? snapshot.district,.white,22,.semibold)
        if let p=snapshot.pocket,p != snapshot.district{text(snapshot.district,.lightGray,13)}
        text("2.16 km original city atlas",.lightGray,13)
        text("Bright outline: qualified native area. Dimmed: reference map only. Driving limits still apply.",mint,13)
        stack.addArrangedSubview(zoom);stack.addArrangedSubview(labels)
        text("SCENIC BIOMES",.white,12,.semibold)
        for p in atlas.vistas{
            let col=Int(p.x/120),row=Int(p.z/120)
            let qualified=snapshot.sealed.contains(row*18+col)
            text(p.name+(qualified ? " · native area":" · map only"),.lightGray,13)
        }
        text("Read-only map. Close, then Resume to drive.",.lightGray,12)
    }
    required init?(coder:NSCoder){return nil}
    private func configure(_ b:UIButton,_ text:String,_ id:String,_ action:Selector){
        b.setTitle(text,for:.normal);b.accessibilityIdentifier=id
        b.titleLabel?.font = .systemFont(ofSize:15*factor,weight:.semibold)
        b.titleLabel?.adjustsFontSizeToFitWidth=true;b.titleLabel?.minimumScaleFactor=0.75
        b.tintColor = .white;b.backgroundColor=UIColor(red:0.27,green:0.15,blue:0.40,alpha:1);b.layer.cornerRadius=9
        b.heightAnchor.constraint(greaterThanOrEqualToConstant:44).isActive=true
        b.addTarget(self,action:action,for:.touchUpInside)
    }
    override func layoutSubviews(){
        super.layoutSubviews()
        let safe=bounds.inset(by:safeAreaInsets)
        guard let plan=NativeCityMapLayout(width:Double(safe.width),height:Double(safe.height))else{
            canvas.isHidden=true;details.isHidden=true;title.text="Map · rotate to landscape"
            title.frame=CGRect(x:safe.minX+8,y:safe.minY+56,width:max(0,safe.width-16),height:44)
            close.frame=CGRect(x:max(safe.minX,safe.maxX-96),y:safe.minY+8,width:min(88,max(0,safe.width)),height:44);return
        }
        title.text="Chertogi Goroda · City Map";canvas.isHidden=false;details.isHidden=false
        func frame(_ r:NativeCityMapLayout.Rect)->CGRect{.init(x:safe.minX+CGFloat(r.x),y:safe.minY+CGFloat(r.y),width:CGFloat(r.w),height:CGFloat(r.h))}
        title.frame=frame(plan.heading);close.frame=frame(plan.close);canvas.frame=frame(plan.map);details.frame=frame(plan.aside)
    }
    @objc private func closeTapped(){onClose()}
    @objc private func zoomTapped(){
        nearby.toggle();zoom.setTitle(nearby ? "Whole city":"Nearby view",for:.normal);canvas.update(nearby:nearby,biomes:biomes)
    }
    @objc private func labelsTapped(){
        biomes.toggle();labels.setTitle(biomes ? "Show districts":"Show biomes",for:.normal);canvas.update(nearby:nearby,biomes:biomes)
    }
}
#endif
