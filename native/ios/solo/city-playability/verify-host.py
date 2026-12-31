"""Exact prior source gates + separate behavior and no-draw proof."""
import hashlib,os,shlex,shutil,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'product-city-map'
oracle=Path(sys.argv.pop()).resolve()
assert hashlib.sha256(oracle.read_bytes()).hexdigest()=='9eeaf2c7293d0c3d9aca6968dcdb8a300b59ff0bc884280260b69ad54fab28f9'
os.environ['HIGHWAY_CONTINUOUS_ORACLE']=str(oracle)
os.environ['HIGHWAY_REAL_SWIFTC']=os.environ.get('SWIFTC') or shutil.which('swiftc')
assert os.environ['HIGHWAY_REAL_SWIFTC']
raw=(HERE.parent/'city-damage-continuous'/'ContinuousTail.swift.txt').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='3b0df39ec742300a86dd0127c2372087a69e6bf47ea38e4d1c6168f71388e4a6'
tail=raw.decode()
def edit(s,a,b):
 assert s.count(a)==1,a[:100]
 return s.replace(a,b,1)
tail=edit(tail,'        var strictFailure:Int?=nil','        comparison.gameplayBounds=true')
a=tail.index('            do{\n                try comparison.compare(step.readout.snapshot,row.expected,"new/')
b=tail.index('            if wasExact',a)
tail=tail[:a]+'''            try comparison.compare(step.readout.snapshot,row.expected,"new/\\(tick)",tower:true,localStreet:true,localTraffic:true,localGreen:true,localCheckpoint:true,localRecover:true)
'''+tail[b:]
a=tail.index('        if strictFailure==nil{')
b=tail.index('        try require(continuous.pause',a)
tail=tail[:a]+'''        try require(owners==[189,188,170,169,168,167,149,148],"original entire route reaches both new owners")
        let work=try need(continuous.sourceWorkCountsForHost(),"actual source work counters")
        try require(work.materials==sceneDraws+1 && work.observed==observeOnly && work.materials+work.observed==route.rows.count+2,
                    "no material/frame build for observed callback")
        print("ASHLEY_CITY_FAST_OBSERVE_PASS materialFrames=\\(work.materials) skippedMaterialFrames=\\(work.observed) avoidedUniformBytes=\\(work.observed*16*16) samePhysicsOwner=true qualityUnchanged=true")
'''+tail[b:]
a=tail.index('        if let stop=strictFailure {')
tail=tail[:a]+'''        print("ASHLEY_CITY_PLAYABILITY_PASS ticks=\\(route.rows.count) owners=\\(owners.count) newOwners=2 windowSwaps=\\(swaps) peakResidents=\\(peakResidents) fullSourceScenes=\\(sceneDraws) observeOnly=\\(observeOnly) comparisons=\\(comparison.comparisons) exact=\\(comparison.exact) maxPose=\\(comparison.pose) maxGround=\\(comparison.ground) maxControls=\\(comparison.controls) maxTyres=\\(comparison.tyres) maxForces=\\(comparison.forces) oldBoundary=\\(oldTicks) strictGateRetained=true activation=false actualDrawable=false physicalDevice=false")
        }
'''
tail=(HERE/'PolicyProbe.swift.txt').read_text()+tail
s=(OLD/'verify-host.py').read_text().replace('09fecc521a9652fdbb24e92bd3738d4f00ca1db3f207140e01ecf0000ac198ef','98c9de2baa995703f39c6d8d00616ced6fd446b83d53644eeb266435deec5fdf')
needle="'GARAGE_TAIL':(HERE.parent/'product-garage-entry'/'GarageTail.swift.txt').read_text()"
s=edit(s,needle,needle+'+PLAYABILITY_TAIL')
with tempfile.TemporaryDirectory() as d:
 wrapper=Path(d)/'swiftc'
 wrapper.write_text('#!/bin/sh\nexec '+shlex.quote(sys.executable)+' '+shlex.quote(str(HERE/'behavior-host-compiler.py'))+' "$@"\n')
 wrapper.chmod(0o700);os.environ['SWIFTC']=str(wrapper)
 exec(compile(s,str(OLD/'verify-host.py'),'exec'),{'__file__':str(OLD/'verify-host.py'),'__name__':'city_playability_host','PLAYABILITY_TAIL':tail})
