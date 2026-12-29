#!/usr/bin/env python3
"""Append X41 read-only test seams AFTER X38 has authenticated all 49 inputs."""
from pathlib import Path
from hashlib import sha256
import sys
HERE=Path(__file__).resolve().parent
out=Path(sys.argv[1])

def replace(s,a,b):
 assert s.count(a)==1,a
 return s.replace(a,b)

# This private access is exclusively in the disposable compiled graph. It
# only opens a read-only existing pose binding on the actual live X38 stage.
p=out/'CityPracticeStage.swift';p.write_text(p.read_text()+'''
@MainActor extension CityPracticeStage {
    func x41VisualBindingForHost(run request:CityStageRun)throws->CityAdvancedVehiclePoseBinding {
        guard live(request),recoveryResources?.npcGround != nil else{throw X41VisualError.stale}
        return try CityAdvancedVehiclePoseBinding(session:session,lease:session.lease)
    }
    func x41VisualCurrentForHost(run request:CityStageRun,wanted:CityStageReadout)->Bool {
        live(request) && recoveryResources?.npcGround != nil && readout==wanted
    }
}
''')
p=HERE.parent/'helios-material-camera-x37/CityHeliosControlledSourceView.swift';raw=p.read_bytes();assert sha256(raw).hexdigest()=='82a5c8ded0ed611d221276cfbd64b9aa930975e2e3d89d34d082f86fc5ad45a4'
(out/'CityHeliosControlledSourceView.swift').write_bytes(raw+b'''
extension CityHeliosControlledSourceView {
    static func x41PaletteWordsForHost(x:Double,z:Double)throws->[Float] {
        try CityHeliosExpandedPalette.sample(x:x,z:z).words
    }
}
''')
p=out/'RuntimeChecks.swift';s=p.read_text()
s=replace(s,'try require(a.count==10,"oracle, legacy, expanded, registry, halo, placement, descriptor, pack, terrain")','try require(a.count==18,"X38 inputs plus X41 witness + resources")')
s=replace(s,'        var comparisons=ErrorCounts(),complete=0,total=0','''        let x41bytes=try bytes(a[10]),x41witness=try X41DynamicWitness.load(x41bytes),visualAudit=X41VisualAudit()
        let x41resources=try X41VisualResources(composedRoot:URL(fileURLWithPath:a[11]),obstacle:URL(fileURLWithPath:a[12]),proofRoot:URL(fileURLWithPath:a[13]),skylineRoot:URL(fileURLWithPath:a[14]),palm:URL(fileURLWithPath:a[15]),westArchive:URL(fileURLWithPath:a[16]))
        // X40 controlled source wet rows are distinct from moving X38
        // routes. Actual X37 and old typed material must continue to refuse
        // all 40, regardless of the standalone Apple's raster outcome.
        try visualAudit.wetControls(try X40RasterFixture.load(URL(fileURLWithPath:a[17])),resources:x41resources)
        try visualAudit.reject(.source){var corrupt=x41bytes;corrupt[100] ^= 1;_=try X41DynamicWitness.load(corrupt)}
        try visualAudit.reject(.source){_=try X41DynamicWitness.load(x41bytes.dropLast())}
        try visualAudit.reject(.unmapped){_=try x41witness.trace("helios133")}
        // Missing exact supplemental geometry is not replaceable by a
        // skyline mesh, old base geometry, or admitted physical set.
        do{_=try CityHeliosFacadeSupplement.load(base:x41resources.facades.base,supplementRoot:URL(fileURLWithPath:a[13]).appendingPathComponent("absent"));throw Fail("absent facade pack admitted")}catch CityHeliosFacadeError.layout{visualAudit.negative+=1}
        do{_=try x41resources.facades.selection(id:0,indices:0..<3);throw Fail("absent detail geometry admitted")}catch CityHeliosFacadeError.missingTile(0){visualAudit.negative+=1}
        var comparisons=ErrorCounts(),complete=0,total=0''')
s=replace(s,'            let pair=[previousID-1,previousID],control=try native(trace.start,pair)','''            let visual=try CityHeliosProductVisualAdmission(stage:stage,run:r,trace:trace.name,witness:x41witness,resources:x41resources)
            let falseTrace=try CityHeliosProductVisualAdmission(stage:stage,run:r,trace:trace.name=="helios134" ? "helios135":"helios134",witness:x41witness,resources:x41resources)
            try visualAudit.reject(.scope){_=try falseTrace.prepare()}
            var visualReceipt=try visual.prepare()
            try visualAudit.check(visualReceipt,owner:visual)
            try visualAudit.reject(.unmapped){_=try visual.prepare()}
            let pair=[previousID-1,previousID],control=try native(trace.start,pair)''')
s=replace(s,'                let actual=stage.readout\n','''                let actual=stage.readout
                try visualAudit.stale(visualReceipt,owner:visual)
                let nextVisual=try visual.prepare()
                try visualAudit.check(nextVisual,owner:visual)
                try require(actual==stage.readout,"visual projection modified physical stage")
                visualReceipt=nextVisual
''')
s=replace(s,'            if count==trace.rows.count{complete+=1}\n            total+=count\n            try stage.retire()','''            if count==trace.rows.count{complete+=1}
            total+=count
            try visualAudit.reject(.unmapped){_=try visual.prepare()}
            // Commit a real extra tick outside the sealed source map. There
            // is no accepted receipt, even if geometry happens to fit.
            let extra=stage.advance(seconds:1/120,run:r){trace.rows.last!.command}
            try require(extra?.committed==1,"unmapped negative stage tick did not commit")
            try visualAudit.reject(.unmapped){_=try visual.prepare()}
            try visualAudit.stale(visualReceipt,owner:visual)
            try require(stage.pause(run:r),"actual stage pause")
            try visualAudit.reject(.stale){_=try visual.prepare()}
            let resumed=try stage.resume()
            try visualAudit.reject(.stale){_=try visual.prepare()}
            try stage.retire()
            try require(stage.advance(seconds:1/120,run:resumed)==nil,"retired stage advanced")''')
s=replace(s,'        try require(complete==2 && total==1200,"source complete replay not qualified")','''        try require(complete==2 && total==1200,"source complete replay not qualified")
        try visualAudit.finish()''')
p.write_text(s)
