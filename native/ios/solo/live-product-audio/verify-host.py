"""Compile against actual X35 physical owners, not invented Swift fixtures."""
import sys,tempfile,subprocess,os
from pathlib import Path
import importlib.util
q=Path(__file__).with_name('overlay.py');spec=importlib.util.spec_from_file_location('audio_overlay',q);overlay=importlib.util.module_from_spec(spec);spec.loader.exec_module(overlay)
names='CityRecoverTransition CityCheckpoint CityGreenStart CityTrafficRegistry CityTrafficResponse CityStreetResponse CityGroundedWallResponse CityTileArchive CityContact CityVehicleSupport CityVehicleMotion CityVehicleControls CityVehicleTyres PassReferenceTrig PassMotion PassMotionData.generated PassAssists PassAssistData.generated PassDrivetrain StockPassData.generated TickClock PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated GroundedPassSession PassSessionData.generated CanyonPassRoute CanyonRouteData.generated CanyonRailContact StockRailData.generated CityVehicleSession LandscapeArrowInput LandscapeArrowData.generated GroundedCanyonRide GroundedZxcSportLab GroundedRideFrameAdapter'.split()
def verify(files,fixture):
    by={p.stem:p for p in files}
    with tempfile.TemporaryDirectory() as tmp:
        t=Path(tmp)
        cmd=[os.environ.get('SWIFTC','swiftc'),'-swift-version','5','-O','-parse-as-library','-module-cache-path',str(t/'cache')]
        if sys.platform=='linux':cmd+=['-use-ld=lld']
        extra=['VehicleVoice','VehicleVoice.generated','VehicleRoadAudio','VehicleAudioSession','NativeDriveAudioTelemetry']
        subprocess.run([*cmd,*[str(by[n]) for n in names+extra],str(overlay.HERE/'tests/LiveAudioChecks.swift'),'-o',str(t/'checks')],check=True)
        subprocess.run([str(t/'checks'),str(fixture)],check=True)
        subprocess.run([*cmd,str(overlay.HERE/'CityFirstPresentationGate.swift'),str(overlay.HERE/'tests/CityFirstFrameChecks.swift'),'-o',str(t/'city-gate')],check=True)
        subprocess.run([str(t/'city-gate')],check=True)
if __name__=='__main__':
    d=Path(sys.argv[1]);fixture=Path(sys.argv[2])
    with tempfile.TemporaryDirectory() as tmp:
        files=overlay.apply(sorted(d.glob('*.swift')),Path(tmp)/'overlay')
        verify(files,fixture)
