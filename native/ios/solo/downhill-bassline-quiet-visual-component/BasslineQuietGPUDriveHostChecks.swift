import Foundation
@main @MainActor enum BasslineQuietGPUDriveHostChecks {
 static func main()throws {let a=CommandLine.arguments,root=URL(fileURLWithPath:a[1]),cfg=try GroundedZxcSportLab.configuration(objective:.attack),route=try BasslinePassRoute(mode:cfg.drivetrainMode);var count=0;try BasslineQuietGPUDrive.run(root,observe:{b,t in let p=try BasslineQuietRuntimePacket.make(state:b.snapshot,route:route);try BasslineQuietGPUDrive.require(p.committedTick==t && !b.ghostRenderingAvailable && !p.airborne,"actual GPU component's committed quiet packet");count+=1});try BasslineQuietGPUDrive.require(count==10882,"grid plus actual source ticks");print("BASSLINE_QUIET_GPU_DRIVE_COMPONENT_HOST_PASS",count,"noGhostGPU",true,"noAudio",true)}
}
