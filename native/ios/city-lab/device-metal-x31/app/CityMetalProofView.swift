import Foundation
import SwiftUI
import UIKit

@MainActor final class CityMetalProofController: ObservableObject {
    @Published private(set) var state=CityMetalProofState()
    @Published var sharePackage:CityMetalProofSharePackage?
    @Published private(set) var notice:String?
    @Published private(set) var preview:UIImage?
    private var activeExport:CityMetalProofSharePackage?

    func start(){
        guard let id=state.begin()else{return}
        notice=nil
        // The runner is deliberately synchronous @MainActor. Give SwiftUI a
        // scheduling/frame opportunity to display the working state FIRST.
        // Its phase label isn't a frame-time profiler or continuous spinner.
        Task { @MainActor in
            await Task.yield()
            do {try await Task.sleep(nanoseconds:180_000_000)}catch{
                state.fail(id,phase:"preflight",code:"cancelled");return
            }
            guard state.accepts(id)else{return}
            guard UIApplication.shared.applicationState == .active else{
                state.fail(id,phase:"preflight",code:CityMetalProofUIError.appNotActive.rawValue);return
            }
            do{
                let result=try CityX31DeviceProofRunner.run(progress:{ label in state.progress(id,label) })
                state.progress(id,"Verifying report and image")
                let metrics=CityMetalProofMetrics(terrainDraws:result.terrainDraws,movingTrafficDraws:result.movingTrafficDraws,
                    streetOpaqueDraws:result.streetOpaqueDraws,streetGlowDraws:result.streetGlowDraws,coveredPixels:result.coveredPixels,
                    distinctColors:result.distinctColors,nonTerrainPixels:result.nonTerrainPixels,negativeChecks:result.negativeChecks,elapsedSeconds:result.elapsedSeconds)
                let capture=try CityMetalProofCapture(report:result.report,bgra:result.bgra,width:result.width,height:result.height,pixelSHA256:result.pixelSHA256,metrics:metrics)
                let image=UIImage(data:capture.png)
                if state.complete(id,capture){preview=image}
            }catch let e as CityX31DeviceProofError {
                state.fail(id,phase:e.phase,code:e.code,completedPhases:e.completedPhases,elapsedSeconds:e.elapsedSeconds)
            }catch let e as CityMetalProofUIError {
                state.fail(id,phase:"ui-verification",code:e.rawValue)
            }catch {
                // No arbitrary localized errors or user/device data in logs.
                state.fail(id,phase:"runner",code:"runnerFailed")
            }
        }
    }
    func copy(_ data:Data){
        guard let text=String(data:data,encoding:.utf8)else{notice="Report is not UTF-8.";return}
        UIPasteboard.general.setItems([["public.utf8-plain-text":text]],options:[.localOnly:true])
        notice="JSON copied to this phone's clipboard."
    }
    func share(_ saved:CityMetalProofState.Saved){prepare{try .verified(saved)}}
    func share(_ f:CityMetalProofFailure){prepare{try .failed(f)}}
    private func prepare(_ work:()throws->CityMetalProofSharePackage){
        guard !state.isRunning,sharePackage==nil else{return}
        activeExport?.discard();activeExport=nil
        do{let p=try work();activeExport=p;sharePackage=p;notice=nil}
        catch{notice="Could not prepare local export (exportFailed)."}
    }
    func finishedShare(){activeExport?.discard();activeExport=nil;sharePackage=nil}
}

@MainActor struct CityMetalProofView: View {
    @StateObject private var model=CityMetalProofController()
    var body:some View {
        ScrollView {
            VStack(alignment:.leading,spacing:18){
                Text("Highway City Metal Proof").font(.largeTitle.bold()).accessibilityAddTraits(.isHeader)
                Text("X31 · isolated native iPhone test").font(.headline).foregroundStyle(.secondary)
                Text("Runs one offscreen Metal experiment using the fixed City source fixture. It does not launch a playable city, verify on-screen presentation, or measure FPS.").fixedSize(horizontal:false,vertical:true)
                Button(action:model.start){Label(model.state.isRunning ? "Proof running…":"Run Metal proof",systemImage:model.state.isRunning ? "hourglass":"play.fill").frame(maxWidth:.infinity,minHeight:26)}
                    .buttonStyle(.borderedProminent).controlSize(.large).disabled(model.state.isRunning)
                statusPanel
                if let failure=model.state.failure {failurePanel(failure)}
                if let saved=model.state.previous {capturePanel(saved)}
                if let notice=model.notice {Text(notice).font(.footnote).foregroundStyle(.secondary).textSelection(.enabled)}
                Text("Nothing is automatically uploaded. Use Copy or Share to export local diagnostics. A previous successful capture stays available if a later attempt fails.").font(.footnote).foregroundStyle(.secondary).fixedSize(horizontal:false,vertical:true)
            }.padding(16).frame(maxWidth:820).frame(maxWidth:.infinity,alignment:.center)
        }.sheet(item:$model.sharePackage,onDismiss:model.finishedShare){package in CityMetalProofActivity(items:package.files)}
    }
    @ViewBuilder private var statusPanel:some View {
        switch model.state.status {
        case .idle:
            Text("Ready. No experiment has run yet.").font(.subheadline)
        case .running(let n,let phase):
            VStack(alignment:.leading,spacing:8){
                HStack{ProgressView();Text("Attempt \(n) · Running").font(.headline)}
                Text(phase).font(.subheadline)
                Text("The interface may briefly pause during the synchronous GPU/readback test.").font(.footnote).foregroundStyle(.secondary)
            }.frame(maxWidth:.infinity,alignment:.leading).padding(12).background(.thinMaterial,in:RoundedRectangle(cornerRadius:12))
        case .passed(let n):
            Label("Attempt \(n) · Offscreen proof passed",systemImage:"checkmark.seal.fill").font(.headline).foregroundStyle(Color.green)
        case .failed(let f):
            Label("Attempt \(f.attempt) · Latest proof failed",systemImage:"exclamationmark.triangle.fill").font(.headline).foregroundStyle(Color.orange)
        }
    }
    private func failurePanel(_ f:CityMetalProofFailure)->some View {
        VStack(alignment:.leading,spacing:8){
            Text("Latest attempt failure").font(.headline)
            Text("Phase: \(f.phase)\nCode: \(f.code)").font(.system(.footnote,design:.monospaced)).textSelection(.enabled)
            if !f.completedPhases.isEmpty{Text("Completed before failure: \(f.completedPhases.joined(separator:", "))").font(.footnote).textSelection(.enabled)}
            Text("No successful capture is attributed to this attempt.").font(.footnote).foregroundStyle(.secondary)
            ViewThatFits(in:.horizontal){
                HStack{failureCopy(f);Button("Share failure JSON"){model.share(f)}.buttonStyle(.bordered)}.fixedSize(horizontal:true,vertical:false)
                VStack(alignment:.leading){failureCopy(f);Button("Share failure JSON"){model.share(f)}.buttonStyle(.bordered)}
            }
        }.frame(maxWidth:.infinity,alignment:.leading).padding(12).background(.thinMaterial,in:RoundedRectangle(cornerRadius:12))
    }
    private func capturePanel(_ saved:CityMetalProofState.Saved)->some View {
        let c=saved.capture,m=c.metrics
        let newest:Bool={if case .passed(let n)=model.state.status{return n==saved.attempt};return false}()
        return VStack(alignment:.leading,spacing:11){
            Text(newest ? "Verified capture · Attempt \(saved.attempt)":"Previous verified capture · Attempt \(saved.attempt)").font(.title2.bold()).accessibilityAddTraits(.isHeader)
            if !newest{Text("This is not the latest attempt's result.").font(.footnote).foregroundStyle(.secondary)}
            if let image=model.preview{
                Image(uiImage:image).resizable().aspectRatio(contentMode:.fit).frame(maxWidth:.infinity)
                    .background(Color.black).clipShape(RoundedRectangle(cornerRadius:8))
                    .accessibilityLabel("Actual captured offscreen City image, transparency preview")
            }else{Text("Preview unavailable. The verified source PNG is still available for export.").font(.footnote)}
            Text("\(c.width) × \(c.height) · \(c.gpuName) · iOS \(c.iosVersion)").font(.caption).textSelection(.enabled)
            LazyVGrid(columns:[GridItem(.adaptive(minimum:150),spacing:8)],alignment:.leading,spacing:8){
                metric("Terrain draws",m.terrainDraws);metric("Moving traffic draws",m.movingTrafficDraws)
                metric("Street opaque draws",m.streetOpaqueDraws);metric("Additive glow draws",m.streetGlowDraws)
                metric("Covered pixels",m.coveredPixels);metric("Distinct colours",m.distinctColors)
                metric("Non-terrain pixels",m.nonTerrainPixels)
                VStack(alignment:.leading,spacing:3){Text("Negative controls").font(.caption).foregroundStyle(.secondary);Text("\(m.negativeChecks.count) / \(CityMetalProofCapture.controls.count)").font(.headline.monospacedDigit())}.frame(maxWidth:.infinity,alignment:.leading)
            }
            Text("Total proof duration: \(m.elapsedSeconds.formatted(.number.precision(.fractionLength(2)))) s (not FPS)").font(.subheadline).textSelection(.enabled)
            DisclosureGroup("Passed negative controls"){
                ForEach(m.negativeChecks,id:\.self){name in Label(name,systemImage:"checkmark").font(.footnote.monospaced())}
            }
            Text("Raw BGRA SHA-256").font(.caption).foregroundStyle(.secondary)
            Text(c.pixelSHA256).font(.system(.footnote,design:.monospaced)).textSelection(.enabled)
            Text("Exported PNG preserves the raw channel values and alpha in RGBA order. The displayed preview composites transparency.").font(.footnote).foregroundStyle(.secondary)
            ViewThatFits(in:.horizontal){
                HStack{captureCopy(c);captureShare(saved)}.fixedSize(horizontal:true,vertical:false)
                VStack(alignment:.leading){captureCopy(c);captureShare(saved)}
            }.disabled(model.state.isRunning)
        }.frame(maxWidth:.infinity,alignment:.leading).padding(12).background(.thinMaterial,in:RoundedRectangle(cornerRadius:12))
    }
    private func failureCopy(_ f:CityMetalProofFailure)->some View {Button("Copy failure JSON"){if let json=try? f.json(){model.copy(json)}}.buttonStyle(.bordered)}
    private func captureCopy(_ c:CityMetalProofCapture)->some View {Button(action:{model.copy(c.report)}){Label("Copy report JSON",systemImage:"doc.on.doc")}.buttonStyle(.bordered)}
    private func captureShare(_ s:CityMetalProofState.Saved)->some View {Button(action:{model.share(s)}){Label("Share JSON + PNG",systemImage:"square.and.arrow.up")}.buttonStyle(.borderedProminent)}
    private func metric(_ label:String,_ number:Int)->some View {
        VStack(alignment:.leading,spacing:3){Text(label).font(.caption).foregroundStyle(.secondary);Text(number,format:.number).font(.headline.monospacedDigit())}.frame(maxWidth:.infinity,alignment:.leading)
    }
}

private struct CityMetalProofActivity:UIViewControllerRepresentable {
    let items:[URL]
    func makeUIViewController(context:Context)->UIActivityViewController {UIActivityViewController(activityItems:items,applicationActivities:nil)}
    func updateUIViewController(_ vc:UIActivityViewController,context:Context){}
}
