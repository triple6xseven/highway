#if canImport(UIKit)
import UIKit

private enum ProbeError:Error {case invalid(String)}
@main @MainActor final class CityMapProbeApp:UIResponder,UIApplicationDelegate {
    var window:UIWindow?
    func application(_ application:UIApplication,didFinishLaunchingWithOptions options:[UIApplication.LaunchOptionsKey:Any]?=nil)->Bool {
        let w=UIWindow(frame:UIScreen.main.bounds);w.rootViewController=UIViewController();w.makeKeyAndVisible();window=w
        DispatchQueue.main.async{[weak self] in self?.run()}
        return true
    }
    private func run(){
        let folder=FileManager.default.urls(for:.documentDirectory,in:.userDomainMask)[0].appendingPathComponent("MapProbe",isDirectory:true)
        do{
            try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
            try verify(folder)
            try Data("ASHLEY_CITY_MAP_UIKIT_PASS mapSizes=2 states=4 buttons=3 overlay=true landscapeComponent=true actualUIKit=true physicalDevice=false\n".utf8).write(to:folder.appendingPathComponent("receipt.txt"),options:.atomic)
        }catch{
            try? Data("ASHLEY_CITY_MAP_UIKIT_FAIL \(String(describing:error))\n".utf8).write(to:folder.appendingPathComponent("receipt.txt"),options:.atomic)
        }
    }
    private func verify(_ folder:URL)throws{
        func need(_ ok:Bool,_ what:String)throws{if !ok{throw ProbeError.invalid(what)}}
        func button(_ root:UIView,_ id:String)->UIButton?{
            if root.accessibilityIdentifier==id{return root as? UIButton}
            for child in root.subviews {if let found=button(child,id){return found}}
            return nil
        }
        let atlas=try NativeCityMapAtlas.load(),scope=[126,127,128,129,130,131,132,133,134,135,136,144,145,146,147,149,150,151,154,162,163,164,165,168,169,170,171,180,182,183,185,186,187,188,189,190]
        let frozen=try NativeCityMapSnapshot(x:0,z:127,azimuth:0,tick:120,sealed:scope,resident:[170,171,188,189],atlas:atlas)
        func canvasView(_ root:UIView)->UIView?{
            if root.accessibilityLabel?.hasPrefix("Original City map.")==true{return root}
            for child in root.subviews {if let found=canvasView(child){return found}}
            return nil
        }
        func layoutTree(_ v:UIView){v.setNeedsLayout();v.layoutIfNeeded();for child in v.subviews{layoutTree(child)}}
        func render(_ p:NativeCityMapOverlay,_ name:String)throws->Data{
            layoutTree(p)
            guard let canvas=canvasView(p),canvas.bounds.width>100,canvas.bounds.height>100 else{throw ProbeError.invalid("actual canvas layout")}
            func display(_ v:UIView){v.layer.setNeedsDisplay();v.layer.displayIfNeeded();for child in v.subviews{display(child)}}
            display(p)
            func raster(_ v:UIView)->UIImage{
                let format=UIGraphicsImageRendererFormat();format.scale=1;format.opaque=true
                return UIGraphicsImageRenderer(bounds:v.bounds,format:format).image{v.layer.render(in:$0.cgContext)}
            }
            let image=raster(p),mapImage=raster(canvas)
            guard let cg=image.cgImage,let data=image.pngData(),let pixels=mapImage.cgImage?.dataProvider?.data,
                  let mapData=mapImage.pngData() else{throw ProbeError.invalid("actual rendered map")}
            let raw=pixels as Data
            let sample=Set(stride(from:0,to:raw.count,by:97).map{raw[$0]})
            try need(cg.width==Int(p.bounds.width) && cg.height==Int(p.bounds.height) && raw.count>10000 && sample.count>8,"nonblank rendered map")
            try data.write(to:folder.appendingPathComponent(name+".png"))
            // Compare the map CANVAS pixels, not text changes on the buttons.
            return mapData
        }
        for (i,size) in [CGSize(width:772,height:394),CGSize(width:520,height:280)].enumerated(){
            var closed=0
            let panel=NativeCityMapOverlay(atlas:atlas,snapshot:frozen,interfaceScale:i==0 ? 1:1.1,onClose:{closed+=1})
            panel.frame=CGRect(origin:.zero,size:size);layoutTree(panel)
            guard let close=button(panel,"city.map.close"),let zoom=button(panel,"city.map.zoom"),let label=button(panel,"city.map.labels") else{throw ProbeError.invalid("real map controls")}
            let closeRect=panel.convert(close.bounds,from:close)
            try need(panel.bounds.contains(closeRect)&&closeRect.width>=44&&closeRect.height>=44,"reachable close")
            for b in [zoom,label]{try need(b.bounds.width>=44&&b.bounds.height>=44,"44 point toggle")}
            let a=try render(panel,i==0 ? "overview":"compact")
            if i==0{
                zoom.sendActions(for:.touchUpInside);try need(zoom.title(for:.normal)=="Whole city","actual nearby toggle")
                let b=try render(panel,"nearby");try need(a != b,"nearby changes actual pixels")
                zoom.sendActions(for:.touchUpInside);label.sendActions(for:.touchUpInside)
                try need(label.title(for:.normal)=="Show districts","actual biome toggle")
                let c=try render(panel,"biomes");try need(a != c,"biome overlay changes actual pixels")
            }
            close.sendActions(for:.touchUpInside);try need(closed==1,"actual close control")
        }
    }
}
#endif
