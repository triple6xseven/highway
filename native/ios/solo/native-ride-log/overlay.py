"""Apply to one independently verified selected graph, never a web or direct iOS checkout."""
from pathlib import Path
import hashlib,json,sys
D=Path(__file__).parent
def h(b):return hashlib.sha256(b).hexdigest()
def digest(files):return h((json.dumps({n:h(b)for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def one(s,a,b):
    if s.count(a)!=1:raise ValueError('missing or duplicate owner anchor: '+repr(a[:90]))
    return s.replace(a,b)
def city(s):
    s=one(s,'    @objc private func copyReport(){','''    private let nativeRideSender=NativeRideLogSend()
    @objc private func sendReport(){
        guard actualFocus,!closing else{return}
        nativeRideSender.present(from:self,make:{[weak self] in
            guard let self,self.actualFocus,!self.closing else{return nil}
            var result:Data?;self.captureExplicitReport(forSend:true){result=$0};return result
        },status:{[weak self] text in self?.notice=text;self?.refresh()})
    }
    @objc private func copyReport(){
        captureExplicitReport(forSend:false){data in UIPasteboard.general.string=String(decoding:data,as:UTF8.self)}
    }
    private func captureExplicitReport(forSend:Bool,_ accept:(Data)->Void){''')
    s=one(s,'UIPasteboard.general.string=String(decoding:encoded,as:UTF8.self);notice="City log copied locally"',
          'accept(encoded);notice=forSend ? "City log prepared" : "City log copied locally"')
    s=one(s,'pause("Paused · Copy log")','pause(forSend ? "Paused · Send log" : "Paused · Copy log")')
    s=one(s,'        play.isEnabled=false;reset.isEnabled=false;recover.isEnabled=false','''        // Preserve the landscape HUD footprint and existing Copy behavior without an extra column.
        copyLog.removeTarget(self,action:#selector(copyReport),for:.touchUpInside)
        copyLog.setTitle("Logs",for:.normal);copyLog.accessibilityLabel="Ride logs"
        copyLog.menu=UIMenu(children:[
            UIAction(title:"Copy log"){[weak self] _ in self?.copyReport()},
            UIAction(title:"Send log"){[weak self] _ in self?.sendReport()}])
        copyLog.showsMenuAsPrimaryAction=true
        play.isEnabled=false;reset.isEnabled=false;recover.isEnabled=false''')
    return one(s,'    func retireForUnifiedMode(completion:@escaping(NativeEditionRetirementResult)->Void){','    func retireForUnifiedMode(completion:@escaping(NativeEditionRetirementResult)->Void){\n        nativeRideSender.retire()')
def tidal(s):
    s=one(s,'        hud.onCopyLog={[weak self] in self?.copyLog()}','''        hud.onCopyLog={[weak self] in self?.copyLog()}
        hud.onSendLog={[weak self] in self?.sendReport()}''')
    s=one(s,'    private func copyLog(){\n        guard actualFocus,!closing else{return}', '''    private let nativeRideSender=NativeRideLogSend()
    private func sendReport(){
        guard actualFocus,!closing else{return}
        nativeRideSender.present(from:self,make:{[weak self] in self?.localLogData()},
            status:{[weak self] text in self?.hud.showStatus(text)})
    }
    private func copyLog(){
        guard let data=localLogData(),let string=String(data:data,encoding:.utf8)else{return}
        UIPasteboard.general.setItems([["public.utf8-plain-text":string]],options:[.localOnly:true])
        hud.showStatus("Local log copied")
    }
    private func localLogData()->Data?{
        guard actualFocus,!closing else{return nil}''')
    s=one(s,'guard let data=try? JSONSerialization.data(withJSONObject:report,options:[.sortedKeys]),let string=String(data:data,encoding:.utf8)else{return}\n        UIPasteboard.general.setItems([["public.utf8-plain-text":string]],options:[.localOnly:true])\n        hud.showStatus("Local log copied")','return try? JSONSerialization.data(withJSONObject:report,options:[.sortedKeys])')
    return one(s,'retirement=completion;closing=true;epoch=UUID();surface.isPaused=true','nativeRideSender.retire();retirement=completion;closing=true;epoch=UUID();surface.isPaused=true')
def hud(s):
    s=one(s,'    var onCopyLog:(()->Void)?','''    var onCopyLog:(()->Void)?
    var onSendLog:(()->Void)?
    private let sendLog=UIButton(type:.system)
    @objc private func tapSendLog(){guard focusAvailable,!retired else{return};cancelInput();onSendLog?()}''')
    s=one(s,'        configure(menu,"Menu",','''        configure(sendLog,"Send log",#selector(tapSendLog),"tidal.sendLog")
        sendLog.isHidden=true
        configure(menu,"Menu",''')
    s=one(s,'for b in [menu,recover]','for b in [menu,recover,sendLog]')
    s=one(s,'onCopyLog=nil; isHidden = true','onCopyLog=nil;onSendLog=nil; isHidden = true')
    s=one(s,'        let unavailable = next == nil','        sendLog.isHidden=true\n        let unavailable = next == nil')
    s=one(s,'gauge.frame = m.gauge; legend.frame = m.legend','''gauge.frame = m.gauge; legend.frame = m.legend
            // Reserve the existing top strip, never cover a driving pad or Move buttons.
            let size=m.menu.size
            let sf=CGRect(origin:CGPoint(x:m.menu.maxX+8,y:m.menu.minY),size:size)
            if safe.contains(sf),sf.maxX+8<m.legend.maxX-52 {
                sendLog.frame=sf;sendLog.isHidden=false
                let left=max(m.legend.minX,sf.maxX+8)
                legend.frame=CGRect(x:left,y:m.legend.minY,width:m.legend.maxX-left,height:m.legend.height)
            }''')
    return s
if __name__=='__main__':
    base,out=map(Path,sys.argv[1:]);assert not out.exists()
    f={p.name:p.read_bytes()for p in base.glob('*.swift')};assert len(f)==344
    before=digest(f);assert before in {'342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617','7a4824b21c66fba0abe39f4fbdda6993a7a7ca5ecd4f96d25cdcafeae757ebd1','e34fae5923447e54daab317cdb770c4b4b34644c077fde90dcf01652cf5e4805'}
    for n,change in [('CityAsterionProductController.swift',city),('TidalLiveController.swift',tidal),('TidalLiveHUD.swift',hud)]:f[n]=change(f[n].decode()).encode()
    assert 'NativeRideLogSend.swift' not in f
    f['NativeRideLogSend.swift']=(D/'NativeRideLogSend.swift.txt').read_bytes()
    out.mkdir();[(out/n).write_bytes(b)for n,b in f.items()]
    print(json.dumps({'base':before,'graph':digest(f),'sources':len(f),'networkEnabledByDefault':False}))
