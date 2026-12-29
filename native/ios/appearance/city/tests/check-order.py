#!/usr/bin/env python3
"""Compare the actual portable Swift table to all independently ordered JS triangles.
Usage: SWIFTC=/path/to/swiftc python3 check-order.py ; requires installed three.
Extraction only strips Metal imports, never substitutes an implementation.
"""
from pathlib import Path
import tempfile, subprocess, os
here=Path(__file__).resolve().parent
app=here.parent.parent
with tempfile.TemporaryDirectory() as d:
    tmp=Path(d);out=tmp/'js'
    subprocess.run(['node',here/'source-order.mjs',out],check=True)
    s=(app/'ZxcAccessoryKitStore.swift').read_text()
    start='// BEGIN PORTABLE ORIGINAL ORDER';end='// END PORTABLE ORIGINAL ORDER'
    assert s.count(start)==1 and s.count(end)==1
    sw=tmp/'Order.swift'
    sw.write_text('import Foundation\n'+s.split(start)[1].split(end)[0]+'''
@main enum Check {
    struct Bad:Error {}
    static func main()throws {
        let obj=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        guard let rows=obj as? [[Any]],rows.count==5400 else{throw Bad()}
        var seen=Set<Int>(),spans=0
        for row in rows {
            guard row.count==3,let id=row[0] as? Int,seen.insert(id).inserted,let counts=row[1] as? [Int],let want=row[2] as? [[Int]] else{throw Bad()}
            let code=try NativeBodyKitCode(validating:id)
            let got=try ZxcOriginalAccessoryOrder.ordered(code,counts)
            guard got.map({[$0.mesh,$0.indices.lowerBound,$0.indices.upperBound]})==want else{throw Bad()}
            spans+=got.count
        }
        let mixed=try NativeBodyKitCode(validating:2782)
        for bad in [[],[1,1,1,1,1],[120,168,756,276,12]] {
            do{_=try ZxcOriginalAccessoryOrder.ordered(mixed,bad)}catch{continue}
            throw Bad()
        }
        print("ASHLEY_X34_ACTUAL_SWIFT_ORDER_PASS recipes=5400 spans=\\(spans) malformedCountsRejected=3")
    }
}
''')
    subprocess.run([os.environ.get('SWIFTC','swiftc'),'-module-cache-path',tmp/'modules','-O','-parse-as-library',app/'BodyKitSelection.swift',sw,'-o',tmp/'check'],check=True)
    subprocess.run([tmp/'check',out/'order.json'],check=True)
