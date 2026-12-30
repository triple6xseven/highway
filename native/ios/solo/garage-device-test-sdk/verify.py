#!/usr/bin/env python3
"""The 286 app sources already typechecked on iPhoneOS. Check ONLY the four
real UI test files with the actual Xcode XCTest Swift support search path.
No test execution, signing, simulator, runtime admission or app rebuild.
"""
import hashlib,platform,subprocess,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
TESTS={
 'native/ios/appearance/ui/tests/NativeCityGarageTestRoute.swift':'33c911b194802f93966a57fc5b09087a4145c69c400df1a74f917ef11d95f5b9',
 'native/ios/appearance/ui/tests/GarageBodyBoardUITests.swift':'f64522232ce02e81c6b6b5102062a204e00a26227b61dfc29184a83abac55e36',
 'native/ios/appearance/ui/tests/GarageBodyLookShelfUITests.swift':'06df8d94d8687816ac716a7d6178201099e05dcf374c8775940db1b249201305',
 'native/ios/appearance/finish/ui/tests/GarageFinishBoardUITests.swift':'6dd3356995837510bcbdabb2367a87074a6a1b84397ae89b4c1f15b8f51d7bf6',
}
def main():
 if platform.system()!='Darwin':raise ValueError('actual Apple SDK required')
 paths=[]
 for n,h in TESTS.items():
  p=ROOT/n
  if p.is_symlink() or hashlib.sha256(p.read_bytes()).hexdigest()!=h:raise ValueError('UI test drift '+n)
  paths.append(p)
 sdk=Path(subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip())
 sdk_platform=Path(subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-platform-path'],text=True).strip())
 # Match Xcode's actual SwiftDriver test-target search paths, observed in
 # prior successful device/Simulator qualification. The missing -I caused
 # XCTest Objective-C APIs to resolve but Swift XCTAssert helpers to fail.
 support=sdk_platform/'Developer/usr/lib';frameworks=sdk_platform/'Developer/Library/Frameworks';private=sdk_platform/'Developer/Library/PrivateFrameworks';sdk_frameworks=sdk/'Developer/Library/Frameworks'
 if not support.is_dir() or not (frameworks/'XCTest.framework').is_dir():raise ValueError('actual XCTest Swift support unavailable')
 with tempfile.TemporaryDirectory(prefix='hwy-garage-xctest-sdk-') as name:
  d=Path(name);cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',str(sdk),'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',str(d/'modules'),'-I',str(support),'-F',str(frameworks),'-F',str(private),'-F',str(sdk_frameworks)]
  # This is a genuine XCTest import/typecheck, not a local mock. Confirm the
  # exact missing symbols resolve before typechecking the existing UI files.
  probe=d/'XCTestSupportProbe.swift';probe.write_text('import XCTest\nfunc sdkProbe(){ XCTAssertTrue(true); XCTAssertGreaterThanOrEqual(1,0); XCTFail("compile only") }\n')
  subprocess.run(cmd+[str(probe)],check=True);print('ASHLEY_GARAGE_XCTEST_SWIFT_SUPPORT_PASS actualXCTest=true executed=false',flush=True)
  subprocess.run(cmd+list(map(str,paths)),check=True)
  print('ASHLEY_GARAGE_ROUTE_XCTEST_IPHONEOS_TYPECHECK_PASS testFiles=4 actualXCTest=true executed=false physicalDevice=false',flush=True)
if __name__=='__main__':main()
