"""X34 use exact original Eco resolution while preserving UIKit HUD/controls."""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'CityPracticeSurface.swift'
PIN='b55f5431782f942509594dcc031e360ab8dfa6056a96ce689309580ed1812fae'
def main():
    if len(sys.argv)!=2:raise ValueError('fresh disposable Swift output required')
    d=Path(sys.argv[1]);b=OLD.read_bytes()
    if d.exists() or d.resolve()==OLD.resolve() or hashlib.sha256(b).hexdigest()!=PIN:raise ValueError('source/target drift')
    s=b.decode()
    old='''        let scale=window.screen.nativeScale,w=bounds.width*scale,h=bounds.height*scale
        guard scale.isFinite,scale>0,w.isFinite,h.isFinite,(128...16384).contains(w),(128...16384).contains(h) else{return nil}
        let width=Int(w.rounded()),height=Int(h.rounded())
        guard (0.4...2.6).contains(Double(width)/Double(height)) else{return nil}
        return .init(width:width,height:height,scale:scale)'''
    new='''        // The entire admitted lane is fixed source Eco. Do not spend a
        // 3× screen's full native drawable on an intentionally Eco scene.
        guard let e=CitySourceEcoResolution.extent(pointsWidth:Double(bounds.width),pointsHeight:Double(bounds.height),nativeScale:Double(window.screen.nativeScale)) else{return nil}
        return .init(width:e.width,height:e.height,scale:CGFloat(e.scale))'''
    if s.count(old)!=1:raise ValueError('exact measured extent seam drift')
    d.write_text(s.replace(old,new))
    print(d.name,hashlib.sha256(d.read_bytes()).hexdigest())
if __name__=='__main__':main()
