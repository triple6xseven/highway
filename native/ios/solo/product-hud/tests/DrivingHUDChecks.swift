import Foundation
@main enum DrivingHUDChecks {
    static func main()throws {
        var assertions=0,layouts=0,hidden=0
        func check(_ actual:Bool,_ reason:String="check"){precondition(actual,reason);assertions+=1}
        let sizes=NativeSoloSettings.interfaceChoices
        let screens:[(CGFloat,CGFloat,CGFloat,CGFloat,CGFloat)]=[
            (568,320,12,12,8),(667,375,12,12,8),(736,414,12,12,8),
            (812,375,56,56,29),(896,414,56,56,29),(844,390,59,12,29),
            (844,390,12,59,29),(932,430,71,71,29),(1024,768,12,12,29)]
        let stock=NativeDrivingHUDScale.factory
        check(stock.cityButtonWidths==[54,52,54,56,70,54] && stock.cityWidth==458 && stock.cityHeight==44 && stock.cityGap==4)
        for key in NativeArrowControl.allCases{check(stock.arrowFont(key)==13)}
        for rejected in [-100,0,79,81,99,101,111,200,Int.max]{check(NativeDrivingHUDScale(percent:rejected)==nil)}
        func qualify(_ v:CGRect,_ safe:CGRect,_ all:[CGRect],_ heading:CGRect?,_ context:String) {
            guard let layout=NativeArrowSurfaceLayout.make(viewport:v,safe:safe,occupied:all,heading:heading) else{fatalError("layout refused "+context)}
            layouts+=1;check(layout==NativeArrowSurfaceLayout.make(viewport:v,safe:safe,occupied:Array(all.reversed()),heading:heading),context)
            for control in NativeArrowControl.allCases {
                let frame=layout.frames[control]!
                check(safe.contains(frame) && frame.width>=44 && frame.height>=44,context)
                check(!all.contains(where:{$0.intersects(frame)}),context)
                check(layout.control(at:CGPoint(x:frame.midX,y:frame.midY))==control,context)
                check(NativeArrowControl.allCases.filter{$0 != control}.allSatisfy{!layout.frames[$0]!.intersects(frame)},context)
                if control == .left || control == .right {check(frame.maxX<safe.midX,context)}
                else if control != .gasLock {check(frame.minX>safe.midX,context)}

            }
            for item in all {check(layout.control(at:CGPoint(x:item.midX,y:item.midY))==nil,context)}
        }
        for percent in sizes {
            var settings=NativeSoloSettings();settings.interfaceScale=percent
            let scale=NativeDrivingHUDScale(NativeSoloAppliedPreferences(settings))
            check(scale.factor==CGFloat(percent)/100)
            check(scale.cityButtonWidths.allSatisfy{$0>=44})
            check(scale.cityHeight>=44)
            for control in NativeArrowControl.allCases {
                let limit:CGFloat = control == .nitro || control == .handbrake ? 1:1.1
                check(scale.arrowFont(control)<=13*limit && scale.arrowFont(control)>=10.4-0.00001)
            }
            for (w,h,l,r,b) in screens {
                let v=CGRect(x:0,y:0,width:w,height:h)
                let safe=CGRect(x:l,y:8,width:w-l-r,height:h-8-b)
                let context="\(w)x\(h) \(percent)%"
                // City exact authored widths/spaces/height; conservative
                // centered safe-area cap with 3pt top and 6pt width reserve.
                let cw=min(safe.width-6,max(scale.cityWidth,scale.cityMinimumWidth))
                check(cw>=scale.cityMinimumWidth,context)
                let city=CGRect(x:safe.midX-cw/2,y:safe.minY+3,width:cw,height:scale.cityHeight)
                check(safe.contains(city),context)
                qualify(v,safe,[city],nil,"City "+context)
                // Canyon's actual fixed constraint widths and measured
                // optional sibling policy. Text widths are conservative
                // illustrative envelopes, not measured UIKit font metrics.
                for wanted in [CGFloat(142),CGFloat(214)] {
                    let topHeight=scale.target(44),badgeWidth=scale.target(220)
                    let badge=CGRect(x:safe.maxX-badgeWidth,y:safe.minY,width:badgeWidth,height:topHeight)
                    let head=CGRect(x:safe.minX,y:safe.minY,width:min(scale.size(wanted),badge.minX-safe.minX-8),height:scale.size(46))
                    let actionsWidth=2*scale.target(96)+scale.size(8)
                    let actions=CGRect(x:safe.maxX-actionsWidth,y:safe.maxY-topHeight,width:actionsWidth,height:topHeight)
                    let metric=CGRect(x:safe.minX,y:safe.maxY-scale.size(32),width:min(scale.size(214),actions.minX-safe.minX-8),height:scale.size(32))
                    var occupied=[head,badge,metric,actions]
                    for item in occupied {check(safe.contains(item),context)}
                    let selector=CGRect(x:safe.maxX-scale.target(106),y:badge.maxY+6,width:scale.target(106),height:topHeight)
                    var nextX=selector.minX-8
                    for width in [CGFloat(92),72,84] {
                        let sized=scale.target(width),item=CGRect(x:nextX-sized,y:selector.minY,width:sized,height:topHeight)
                        nextX=item.minX-8
                        if safe.contains(item) && !item.intersects(selector) && !occupied.contains(where:{$0.intersects(item)}) {occupied.append(item)}
                        else {hidden+=1}
                    }
                    if safe.contains(selector) && !occupied.contains(where:{$0.intersects(selector)}) {occupied.append(selector)}else{hidden+=1}
                    qualify(v,safe,occupied,head,"Canyon "+context)
                }
                // A fixed physical layout cannot depend on font preference.
                let fixed=CGRect(x:safe.midX-100,y:safe.minY,width:200,height:44)
                let before=NativeArrowSurfaceLayout.make(viewport:v,safe:safe,occupied:[fixed],heading:nil)
                check(before != nil)
                for key in NativeArrowControl.allCases {
                    _=scale.arrowFont(key)
                    check(before==NativeArrowSurfaceLayout.make(viewport:v,safe:safe,occupied:[fixed],heading:nil))
                }
            }
        }
        let v=CGRect(x:0,y:0,width:896,height:414)
        check(NativeArrowSurfaceLayout.make(viewport:v,safe:v,occupied:[v],heading:nil)==nil)
        print("ASHLEY_DRIVING_HUD_LAYOUT_PASS assertions=\(assertions) sizes=7 screenModels=9 layouts=\(layouts) optionalHidden=\(hidden) realArrowLayout=true uiRuntime=false")
    }
}
