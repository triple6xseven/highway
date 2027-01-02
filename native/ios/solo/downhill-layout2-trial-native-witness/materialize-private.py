#!/usr/bin/env python3
import hashlib,json,pathlib,shutil,sys
parent=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]);out.mkdir();H=lambda b:hashlib.sha256(b).hexdigest()
files={p.name:H(p.read_bytes()) for p in sorted(parent.glob('*.swift'))};digest=lambda m:H((json.dumps(m,sort_keys=True,separators=(',',':'))+'\n').encode());assert len(files)==475 and digest(files)=='58b980119d06001bf634d8d5b4e61321b366ef6bc85f46552d633756866e633b'
# Existing exact selected leaf digest uses name : SHA pairs; verify actual parent via compose.py separately.
for p in parent.glob('*.swift'):shutil.copyfile(p,out/p.name)
changes={}
def change(name,old,new):
 p=out/name;v=p.read_text();assert v.count(old)==1,(name,v.count(old));p.write_text(v.replace(old,new));changes[name]={'prior':files[name],'next':H(p.read_bytes())}
change('GroundedEmberRide.swift','if Spec.layout == 1 && !configuration.practice && (event=="attack" || event=="slide")', '''let trialLayoutAdmitted:Bool
        #if HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION
        trialLayoutAdmitted=Spec.layout == 1 || NativeLayout2TrialWitnessAdmission.admits(Spec.self)
        #else
        trialLayoutAdmitted=Spec.layout == 1
        #endif
        if trialLayoutAdmitted && !configuration.practice && (event=="attack" || event=="slide")''')
change('NativeDownhillTrialRun.swift','guard route.layout == 1, objective != .practice,', '''let trialLayoutAdmitted:Bool
        #if HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION
        trialLayoutAdmitted=route.layout == 1 || NativeLayout2TrialWitnessAdmission.admits(route)
        #else
        trialLayoutAdmitted=route.layout == 1
        #endif
        guard trialLayoutAdmitted, objective != .practice,''')
p=out/'NativeDownhillTrialRun.swift';v=p.read_text();old='guard route.layout == 1,tape.profile.variant==31,tape.ruleset==GroundedPassConfiguration.ruleset';assert v.count(old)==1;v=v.replace(old,'''let replayLayoutAdmitted:Bool
        #if HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION
        replayLayoutAdmitted=route.layout == 1 || NativeLayout2TrialWitnessAdmission.admits(route)
        #else
        replayLayoutAdmitted=route.layout == 1
        #endif
        guard replayLayoutAdmitted,tape.profile.variant==31,tape.ruleset==GroundedPassConfiguration.ruleset''');p.write_text(v);changes['NativeDownhillTrialRun.swift']['next']=H(p.read_bytes())
change('NativePracticePBOwner.swift','guard route.layout==1,route.direction==1,q.vehicleID==31,','''let pbLayoutAdmitted:Bool
        #if HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION
        pbLayoutAdmitted=route.layout == 1 || NativeLayout2TrialWitnessAdmission.admits(route)
        #else
        pbLayoutAdmitted=route.layout == 1
        #endif
        guard pbLayoutAdmitted,route.direction==1,q.vehicleID==31,''')
new=pathlib.Path(__file__).with_name('NativeLayout2TrialWitnessAdmission.swift');shutil.copyfile(new,out/new.name);candidate={p.name:H(p.read_bytes()) for p in sorted(out.glob('*.swift'))};assert len(candidate)==476;assert set(k for k in files if files[k]!=candidate[k])==set(changes);receipt={'parentGraph':'58b980119d06001bf634d8d5b4e61321b366ef6bc85f46552d633756866e633b','parentLeaves':475,'candidateLeaves':476,'candidateGraph':digest(candidate),'changedParentLeaves':changes,'newLeaf':{new.name:H(new.read_bytes())},'privateOnlyFlag':'HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION','forceArithmeticChange':False,'productActivation':False,'layout2FlightAdmission':False};print(json.dumps(receipt,sort_keys=True,indent=2))
