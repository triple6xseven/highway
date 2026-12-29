#if canImport(UIKit)
import UIKit

/// An embedded, landscape-friendly inspector, not another UIWindow, player, render loop or app.
/// The caller supplies real preview/receipt/restore endpoints for its CURRENT car. An unbound
/// host must not supply a synthetic "true" presentation callback.
@MainActor final class NativeVinylBoardController: UIViewController {
    typealias Preview = @MainActor (VinylPreview, CGImage?) throws -> Void
    enum Outcome { case saved(VinylRecord), cancelled(VinylRecord), retired }

    private let edit: VinylEdit
    private let displayPreview: Preview
    private let restore:@MainActor (VinylRecord)throws->Void
    private let wasDisplayed: @MainActor (VinylPreview)->Bool
    private let activeScope: @MainActor ()->Bool
    private var closed = false
    private let closeHandler:@MainActor (Outcome)->Void
    private weak var textInput:UITextField?
    private var current: VinylPreview?
    private var layerIndex = 0, page = 0
    private var controlEpoch = VinylControlEpoch()
    private let column = UIStackView(), scroll = UIScrollView(), swatch = UIImageView(), status = UILabel()
    private init(edit:VinylEdit, isCurrent:@escaping @MainActor ()->Bool, preview:@escaping Preview,
                 displayed:@escaping @MainActor (VinylPreview)->Bool, restore:@escaping @MainActor (VinylRecord)throws->Void, finish:@escaping @MainActor (Outcome)->Void) {
        self.edit=edit; activeScope=isCurrent; displayPreview=preview; wasDisplayed=displayed; self.restore=restore; closeHandler=finish
        super.init(nibName:nil,bundle:nil)
    }
    @available(*,unavailable) required init?(coder:NSCoder){fatalError()}
    static func open(in parent:UIViewController, vehicleID:Int, store:VinylFileStore,
                     isCurrent:@escaping @MainActor ()->Bool, preview:@escaping Preview,
                     displayed:@escaping @MainActor (VinylPreview)->Bool, restore:@escaping @MainActor (VinylRecord)throws->Void, finish:@escaping @MainActor (Outcome)->Void) throws -> NativeVinylBoardController {
        guard isCurrent() else { throw VinylFault.scope }
        let board = try NativeVinylBoardController(edit:VinylEdit(vehicleID:vehicleID,store:store),isCurrent:isCurrent,preview:preview,displayed:displayed,restore:restore,finish:finish)
        board.loadViewIfNeeded()
        // Fail BEFORE attaching orphaned controls if the borrowed owner cannot accept this generation.
        try board.refresh()
        guard isCurrent(),!board.closed else {throw VinylFault.scope}
        parent.addChild(board); parent.view.addSubview(board.view); board.view.translatesAutoresizingMaskIntoConstraints=false
        let guide = parent.view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([board.view.widthAnchor.constraint(equalTo:guide.widthAnchor,multiplier:0.62),
                                     board.view.trailingAnchor.constraint(equalTo:guide.trailingAnchor),
                                     board.view.topAnchor.constraint(equalTo:guide.topAnchor),
                                     board.view.bottomAnchor.constraint(equalTo:guide.bottomAnchor)])
        board.didMove(toParent:parent)
        return board
    }
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor.systemBackground.withAlphaComponent(0.94)
        swatch.contentMode = .scaleAspectFit
        swatch.backgroundColor = .secondarySystemBackground
        swatch.accessibilityLabel = "Vinyl sheet: sides, roof, nose and tail"
        let region = UIStackView(arrangedSubviews:[swatch,scroll])
        region.axis = .horizontal; region.spacing = 12; region.translatesAutoresizingMaskIntoConstraints=false
        view.addSubview(region)
        status.textColor = .secondaryLabel; status.font = .preferredFont(forTextStyle:.footnote); status.numberOfLines=2
        status.translatesAutoresizingMaskIntoConstraints=false; view.addSubview(status)
        column.axis = .vertical; column.alignment = .fill; column.spacing = 4; column.translatesAutoresizingMaskIntoConstraints=false
        scroll.addSubview(column)
        NSLayoutConstraint.activate([region.leadingAnchor.constraint(equalTo:view.leadingAnchor,constant:8),region.trailingAnchor.constraint(equalTo:view.trailingAnchor,constant:-8),
                                     region.topAnchor.constraint(equalTo:view.topAnchor,constant:4),region.bottomAnchor.constraint(equalTo:status.topAnchor,constant:-2),
                                     status.leadingAnchor.constraint(equalTo:region.leadingAnchor),status.trailingAnchor.constraint(equalTo:region.trailingAnchor),
                                     status.bottomAnchor.constraint(equalTo:view.bottomAnchor,constant:-3),swatch.widthAnchor.constraint(equalTo:region.widthAnchor,multiplier:0.34),
                                     column.leadingAnchor.constraint(equalTo:scroll.contentLayoutGuide.leadingAnchor), column.trailingAnchor.constraint(equalTo:scroll.contentLayoutGuide.trailingAnchor),
                                     column.topAnchor.constraint(equalTo:scroll.contentLayoutGuide.topAnchor), column.bottomAnchor.constraint(equalTo:scroll.contentLayoutGuide.bottomAnchor),
                                     column.widthAnchor.constraint(equalTo:scroll.frameLayoutGuide.widthAnchor)])
    }
    private func run(epoch: UUID, _ action:()throws->Void) {
        guard !closed, controlEpoch.accepts(epoch) else {return}
        do {
            guard parent != nil, edit.isOpen else {throw VinylFault.inactive}
            guard activeScope() else {throw VinylFault.scope}
            try action()
        } catch {
            guard !closed else {return}
            // Focus/background loss is not actual Stage destruction. Keep the
            // route and rollback requirement; only the Stage may retire it.
            if !activeScope() {status.text = "Garage paused. Return to this scene to finish or cancel.";return}
            status.text = "Not applied. Check the preview and try again."
            if current == nil { rebuild() }
        }
    }
    private func button(_ title:String,_ action:@escaping (NativeVinylBoardController)throws->Void) -> UIButton {
        let b=UIButton(type:.system); b.setTitle(title,for:.normal); b.titleLabel?.adjustsFontSizeToFitWidth=true
        b.heightAnchor.constraint(greaterThanOrEqualToConstant:44).isActive=true
        let epoch=controlEpoch.current
        b.addAction(UIAction { [weak self] _ in guard let self else{return}; self.run(epoch:epoch){try action(self)} },for:.touchUpInside)
        return b
    }
    private func menu(_ title:String,_ choices:[String],_ select:@escaping(NativeVinylBoardController,Int)throws->Void)->UIButton {
        let b=UIButton(type:.system); b.setTitle(title,for:.normal); b.heightAnchor.constraint(greaterThanOrEqualToConstant:44).isActive=true
        b.showsMenuAsPrimaryAction=true
        let epoch=controlEpoch.current
        b.menu=UIMenu(children:choices.enumerated().map { index,name in UIAction(title:name) { [weak self] _ in
            guard let self else{return}; self.run(epoch:epoch) { try select(self,index) }
        }})
        return b
    }
    private func row(_ buttons:[UIView]) {
        let row=UIStackView(arrangedSubviews:buttons);row.distribution = .fillEqually;row.spacing=3;column.addArrangedSubview(row)
    }
    private func updateSelection(_ field:Int,_ value:Int) throws {
        guard edit.draft.indices.contains(layerIndex) else {throw VinylFault.scope}
        let l=edit.draft[layerIndex]
        let n=try VinylLayer(l.motif,l.face,field==0 ? value:l.x,field==1 ? value:l.y,field==2 ? value:l.width,
                             field==3 ? value:l.angle,l.rgb,l.label)
        try edit.replace(at:layerIndex,with:n);try refresh()
    }
    private func slider(_ field:Int,_ title:String,_ value:Int,_ range:ClosedRange<Int>) {
        let l=UILabel();l.text="\(title): \(value)";l.font = .preferredFont(forTextStyle:.footnote)
        let s=UISlider();s.minimumValue=Float(range.lowerBound);s.maximumValue=Float(range.upperBound);s.value=Float(value)
        s.accessibilityLabel=title; s.isContinuous=false; s.heightAnchor.constraint(greaterThanOrEqualToConstant:44).isActive=true
        let epoch=controlEpoch.current
        s.addAction(UIAction { [weak self,weak s] _ in guard let self,let s else{return}
            guard s.value.isFinite else{return}
            self.run(epoch:epoch){try self.updateSelection(field,Int(s.value.rounded()))}
        },for:.valueChanged)
        row([l,s])
    }
    private func rebuild() {
        controlEpoch.invalidate(); textInput=nil
        for v in column.arrangedSubviews {column.removeArrangedSubview(v);v.removeFromSuperview()}
        row([button("Cancel") { c in try c.cancelAndClose() }, button("Apply design") { c in
            if let field=c.textInput {
                guard field.markedTextRange == nil, c.edit.draft.indices.contains(c.layerIndex), c.edit.draft[c.layerIndex].motif == 16 else {throw VinylFault.scope}
                let l=c.edit.draft[c.layerIndex], text=VinylLayer.words(field.text ?? "")
                if !(l.label ?? "").utf8.elementsEqual(text.utf8) {
                    try c.edit.replace(at:c.layerIndex,with:VinylLayer(l.motif,l.face,l.x,l.y,l.width,l.angle,l.rgb,text))
                    try c.refresh(rebuildControls:false)
                }
            }
            guard let p=c.current else{throw VinylFault.scope}
            let saved=try c.edit.apply(p,displayed:{ c.activeScope() && c.wasDisplayed($0) && c.activeScope() && !c.closed })
            c.finish(.saved(saved))
        }])
        row([menu(VinylCatalog.collections[page], VinylCatalog.collections){ c,i in c.page=i;c.rebuild() },
             menu("Preview look",Array(VinylCatalog.rows[page*6..<page*6+6]).map(\.name)){ c,i in
                try c.edit.selectLook(c.page*6+i);c.layerIndex=0;try c.refresh()
             }])
        row([menu("Add sticker",VinylCatalog.motifs){c,id in
            let side=c.edit.draft.indices.contains(c.layerIndex) ? c.edit.draft[c.layerIndex].face : 0
            try c.edit.append(VinylLayer.new(motif:id,face:side));c.layerIndex=c.edit.draft.count-1;try c.refresh()
        },button("Clear layers"){ c in try c.edit.clear();c.layerIndex=0;try c.refresh() }])
        guard edit.draft.indices.contains(layerIndex) else{return}
        let layer=edit.draft[layerIndex]
        row([button("Previous layer"){c in guard !c.edit.draft.isEmpty else{throw VinylFault.scope};c.layerIndex=(c.layerIndex+c.edit.draft.count-1)%c.edit.draft.count;c.rebuild()},
             button("Next layer"){c in guard !c.edit.draft.isEmpty else{throw VinylFault.scope};c.layerIndex=(c.layerIndex+1)%c.edit.draft.count;c.rebuild()},

             menu(VinylCatalog.faces[layer.face],VinylCatalog.faces){c,i in
                guard c.edit.draft.indices.contains(c.layerIndex) else{throw VinylFault.scope}
                try c.edit.replace(at:c.layerIndex,with:c.edit.draft[c.layerIndex].changed(face:i));try c.refresh()
             }])
        row([button("Copy"){ c in try c.edit.duplicate(c.layerIndex);c.layerIndex+=1;try c.refresh() },
             button("Delete"){ c in try c.edit.remove(at:c.layerIndex);c.layerIndex=max(0,min(c.layerIndex,c.edit.draft.count-1));try c.refresh() },
             button("Lower"){ c in try c.edit.move(c.layerIndex,by:-1);c.layerIndex-=1;try c.refresh() },
             button("Raise"){ c in try c.edit.move(c.layerIndex,by:1);c.layerIndex+=1;try c.refresh() }])
        row([menu("Ink color",["Pearl","Ink","Rose","Tangerine","Solar","Mint","Cobalt","Iris"]){ c,i in
            guard c.edit.draft.indices.contains(c.layerIndex), VinylCatalog.inkColors.indices.contains(i) else{throw VinylFault.scope}
            let l=c.edit.draft[c.layerIndex]
            try c.edit.replace(at:c.layerIndex,with:VinylLayer(l.motif,l.face,l.x,l.y,l.width,l.angle,VinylCatalog.inkColors[i],l.label))
            try c.refresh()
        }])
        if layer.motif == 16 {
            let field=UITextField();textInput=field;field.borderStyle = .roundedRect;field.placeholder="Decal text";field.accessibilityLabel="Decal text";field.text=layer.label
            // Stage committed IME changes; Apply checks the final native field again.
            let epoch=controlEpoch.current
            field.addAction(UIAction { [weak self,weak field] _ in guard let self,let field,field.markedTextRange == nil else{return}
                self.run(epoch:epoch) {
                    guard self.edit.draft.indices.contains(self.layerIndex), self.edit.draft[self.layerIndex].motif == 16 else{throw VinylFault.scope}
                    let l=self.edit.draft[self.layerIndex]
                    try self.edit.replace(at:self.layerIndex,with:VinylLayer(l.motif,l.face,l.x,l.y,l.width,l.angle,l.rgb,VinylLayer.words(field.text ?? "")))
                    try self.refresh(rebuildControls:false)
                }
            },for:.editingChanged)
            column.addArrangedSubview(field)
        }
        slider(0,"Across",layer.x,0...1000);slider(1,"Down",layer.y,0...1000)
        slider(2,"Width",layer.width,2...160);slider(3,"Rotation",layer.angle,-180...180)
    }
    private func refresh(rebuildControls:Bool=true) throws {
        guard !closed,activeScope() else {throw VinylFault.scope}
        let p=try edit.preview()
        // Keep Apply unavailable if rasterization or visible preview refused this revision.
        current=nil
        let image=p.layers.isEmpty ? nil : try NativeVinylAtlas.image(p.layers)
        guard activeScope() else {throw VinylFault.scope}
        try displayPreview(p,image)
        guard !closed,activeScope() else {throw VinylFault.scope}
        current=p;swatch.image=image.map { UIImage(cgImage:$0) }
        if rebuildControls { rebuild() }
        status.text = "\(p.layers.count) layers · Preview only"
    }
    private func finish(_ outcome:Outcome) {
        guard !closed else{return}; closed=true
        controlEpoch.invalidate(); textInput=nil
        current=nil; swatch.image=nil
        willMove(toParent:nil);view.removeFromSuperview();removeFromParent()
        closeHandler(outcome)
    }
    func cancelAndClose()throws {
        guard !closed else{return}
        guard activeScope() else{throw VinylFault.scope}
        let saved=try edit.cancel { [self] record in
            guard !closed, activeScope() else {throw VinylFault.scope}
            try restore(record)
            guard !closed, activeScope() else {throw VinylFault.scope}
        }
        guard activeScope() else{throw VinylFault.scope}
        finish(.cancelled(saved))
    }
    /// The stage invalidated its scope; do not write or restore over another live car.
    func retire() {finish(.retired)}
}
#endif
