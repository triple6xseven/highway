import Foundation

/// Source-only guest lobby candidate; no UIKit route or automatic connection.
/// The execution adapter must bind every callback to the exact run token.
@MainActor final class NativeOnlineForegroundOwner {
    struct Focus:Equatable {fileprivate let token:UUID}
    struct Run:Equatable {fileprivate let token:UUID}
    struct Ticket:Equatable {let run:Run;fileprivate let id:UUID}
    struct Selection:Equatable {
        let id:RelayScopeID,tag:RelayScopeTag,local:RelayEndpoint,driver:NativeOnlineLobbyWire.Driver
        init?(id:RelayScopeID,tag:RelayScopeTag,local:RelayEndpoint,driver:NativeOnlineLobbyWire.Driver){
            // Exact RoutePeer.expand domain, not the broader Worker grammar.
            guard local.role == .guest,local.rawValue.utf8.count==25,
                  local.rawValue.utf8.dropFirst().allSatisfy({(48...57).contains($0)||(97...102).contains($0)})else{return nil}
            self.id=id;self.tag=tag;self.local=local;self.driver=driver
        }
    }
    struct Directory:Equatable {let run:Run;fileprivate let revision:UUID;let rooms:[RelayEndpoint]}
    struct Card:Equatable {let run:Run;fileprivate let revision:UUID;let room:RelayEndpoint;let preview:NativeOnlineLobbyWire.Preview}
    struct LobbySeat:Equatable {
        let run:Run,room:RelayEndpoint,rideID:UInt32,host:NativeOnlineLobbyWire.Profile,rulesRevision:Int64
        // Host-authorized lobby seat and compatible advertised wire only.
        // Never a driving permit or authenticated human/friend identity.
        let localSeat=1
        let canDrive=false
    }
    enum Phase:Equatable {case idle,opening,waitingDirectory,directory,dialing,awaitingEncryption,awaitingPreview,card,knockPending,awaitingAllow,seatAllowed,lobby,retiring,retirementBlocked}
    enum Command:Equatable {case start(Selection),dial(RelayEndpoint),send(RelayEndpoint,String),leave(RelayEndpoint),stop}
    struct Effect:Equatable {let ticket:Ticket;let command:Command;fileprivate init(ticket:Ticket,command:Command){self.ticket=ticket;self.command=command}}
    enum Completion {case accepted,refused,notConstructed}
    enum Event {
        case directoryReady,directory([RelayEndpoint]),encryptedPeer(RelayEndpoint)
        case decrypted(RelayEndpoint,String),peerClosed(RelayEndpoint),ended(RelaySocketTransport.EndReason)
    }
    enum RetirementCause:Equatable {case userStop,pause,focusLost,timeout,badClock,roomWithdrawn,refused,invalidPeerPacket,unsupportedGameplay,transportEnded}
    enum LocalRelease:Equatable {case notConstructed,ended(RelaySocketTransport.EndReason)}
    struct Retirement:Equatable {
        let run:Run,cause:RetirementCause,release:LocalRelease
        let localLeaveRequested:Bool,localPeerClosedObserved:Bool
        // No API in today's transport proves a remote close frame or app Bye
        // delivery. Keep both separate from actual local owner retirement.
        let remoteByeConfirmed=false,cleanWebSocketHandshakeConfirmed=false
    }
    private final class Active {
        let run:Run,focus:Focus,selection:Selection
        var now,deadline:UInt64
        var pending:Effect?
        var transportAcquired=false
        var directory:Directory?,selected:RelayEndpoint?,encrypted=false,card:Card?
        var profile:NativeOnlineLobbyWire.Profile?,rulesRevision:Int64?,leaveRequested=false,peerClosed=false
        var retireCause:RetirementCause?
        init(run:Run,focus:Focus,selection:Selection,now:UInt64,deadline:UInt64){
            self.run=run;self.focus=focus;self.selection=selection;self.now=now;self.deadline=deadline
        }
    }
    private var active:Active?
    private var usedLocals=Set<RelayEndpoint>()
    private(set) var focus:Focus?
    private(set) var phase:Phase = .idle
    private(set) var membership:LobbySeat?
    private(set) var lastRetirement:Retirement?
    var directory:Directory?{phase == .directory ? active?.directory:nil}
    var card:Card?{phase == .card ? active?.card:nil}
    var run:Run?{active?.run}
    var nextDeadline:UInt64?{phase == .retirementBlocked ? nil:active?.deadline}
    var canDrive:Bool{false}
    private func issue(_ a:Active,_ command:Command)->[Effect]{
        let e=Effect(ticket:.init(run:a.run,id:UUID()),command:command);a.pending=e;return [e]
    }
    private func deadline(_ a:Active,_ after:UInt64)->Bool{
        let (v,overflow)=a.now.addingReportingOverflow(after);guard !overflow else{return false};a.deadline=v;return true
    }
    func permits(_ e:Effect)->Bool{
        guard let a=active,a.run==e.ticket.run,a.pending==e else{return false}
        if phase == .retiring || phase == .retirementBlocked {
            switch e.command{case .leave,.stop:return true;default:return false}
        }
        return focus==a.focus
    }
    /// Idempotent focus notification itself never opens a socket.
    func foreground(_ eligible:Bool,now:UInt64)->[Effect]{
        if eligible{if focus==nil{focus = .init(token:UUID())};return []}
        focus=nil;return retire(.focusLost,now:now,rotate:false)
    }
    func pause(now:UInt64)->[Effect]{focus=nil;return retire(.pause,now:now,rotate:false)}
    func stop(now:UInt64)->[Effect]{retire(.userStop,now:now,rotate:true)}
    func begin(focus expected:Focus,selection:Selection,now:UInt64)->[Effect]{
        guard focus==expected,active==nil,phase == .idle,now<=UInt64.max-16_000,
              usedLocals.count<4096,usedLocals.insert(selection.local).inserted else{return []}
        let a=Active(run:.init(token:UUID()),focus:expected,selection:selection,now:now,deadline:now+16_000)
        active=a;membership=nil;phase = .opening;return issue(a,.start(selection))
    }
    private func advance(_ a:Active,_ now:UInt64)->[Effect]?{
        guard a.retireCause==nil else{return []}
        guard now>=a.now else{return retire(.badClock,now:a.now,rotate:true)}
        a.now=now
        guard now<a.deadline else{return retire(.timeout,now:now,rotate:true)}
        return nil
    }
    func poll(now:UInt64)->[Effect]{
        guard let a=active else{return []}
        if phase == .retiring && now>=a.deadline {phase = .retirementBlocked;return []}
        if phase == .retirementBlocked{return []}
        return advance(a,now) ?? []
    }
    func select(_ room:RelayEndpoint,from shown:Directory,focus expected:Focus,now:UInt64)->[Effect]{
        guard let a=active,focus==expected,expected==a.focus,a.directory==shown,phase == .directory,
              room.role == .room,shown.rooms.contains(room)else{return []}
        if let stop=advance(a,now){return stop}
        a.selected=room;phase = .dialing
        guard deadline(a,12_200)else{return retire(.badClock,now:now,rotate:true)}
        return issue(a,.dial(room))
    }
    func join(from shown:Card,focus expected:Focus,now:UInt64)->[Effect]{
        guard let a=active,focus==expected,expected==a.focus,phase == .card,a.card==shown,
              a.encrypted,shown.room==a.selected,let wire=NativeOnlineLobbyWire.knock(ride:shown.preview.rideID,driver:a.selection.driver)else{return []}
        if let stop=advance(a,now){return stop}
        phase = .knockPending
        guard deadline(a,33_000)else{return retire(.badClock,now:now,rotate:true)}
        return issue(a,.send(shown.room,wire))
    }
    /// Only actual executor admission receipts may advance issued work.
    /// Queued send is NOT a host allow, nor is queued Bye a delivery receipt.
    func complete(_ e:Effect,result:Completion,now:UInt64)->[Effect]{
        guard let a=active,permits(e)else{return []}
        a.pending=nil
        if a.retireCause != nil {
            switch e.command{
            case .leave:
                return issue(a,.stop)
            case .stop:
                if case .notConstructed=result,!a.transportAcquired{return finish(a,.notConstructed)}
                // Wait for actual .ended even after executor accepted stop.
                return []
            default:return []
            }
        }
        if case .start=e.command,case .notConstructed=result{
            a.retireCause = .refused;rotateFocus();return finish(a,.notConstructed)
        }
        if let stop=advance(a,now){return stop}
        guard case .accepted=result else{return retire(.refused,now:now,rotate:true)}
        switch e.command{
        case .start:a.transportAcquired=true;phase = .waitingDirectory
        case .dial:phase = .awaitingEncryption
        case .send:phase = .awaitingAllow
        case .leave,.stop:return retire(.invalidPeerPacket,now:now,rotate:true)
        }
        return []
    }
    func receive(_ run:Run,event:Event,now:UInt64)->[Effect]{
        guard let a=active,a.run==run else{return []}
        // Retirement callbacks remain recognizable even after focus is lost;
        // all gameplay/selection callbacks are revoked immediately.
        if case .ended(let reason)=event{
            if a.retireCause==nil{a.retireCause = .transportEnded;rotateFocus()}
            return finish(a,.ended(reason))
        }
        if a.retireCause != nil {
            if case .peerClosed(let peer)=event,peer==a.selected{a.peerClosed=true}
            return []
        }
        if let stop=advance(a,now){return stop}
        switch event{
        case .directoryReady:
            guard phase == .waitingDirectory else{
                return phase == .opening ? retire(.invalidPeerPacket,now:now,rotate:true):[]
            }
            phase = .directory;a.directory = .init(run:run,revision:UUID(),rooms:[])
            guard deadline(a,180_000)else{return retire(.badClock,now:now,rotate:true)}
            return []
        case .directory(let rooms):
            guard phase != .opening && phase != .waitingDirectory,rooms.count<=12,
                  rooms.allSatisfy({$0.role == .room}),Set(rooms).count==rooms.count else{return retire(.invalidPeerPacket,now:now,rotate:true)}
            let sorted=rooms.sorted{$0.rawValue<$1.rawValue}
            if sorted != a.directory?.rooms{a.directory = .init(run:run,revision:UUID(),rooms:sorted)}
            // Original LanLink ignores directory withdrawals while its exact
            // selected knock awaits consent. The host can hide its room before
            // the encrypted allow reaches the guest. Keep the one channel;
            // this is not admission, and actual peer close/deny/deadline still
            // retire. Withdrawal before a user knock still invalidates its card.
            let requestedOrAdmitted = phase == .knockPending || phase == .awaitingAllow || phase == .seatAllowed || phase == .lobby
            if let peer=a.selected,!requestedOrAdmitted,!sorted.contains(peer){return retire(.roomWithdrawn,now:now,rotate:true)}
            return []
        case .encryptedPeer(let peer):
            guard peer==a.selected else{return []}
            if a.encrypted{return []}
            guard phase == .awaitingEncryption else{return retire(.invalidPeerPacket,now:now,rotate:true)}
            a.encrypted=true;phase = .awaitingPreview;return []
        case .decrypted(let peer,let text):
            guard peer==a.selected,a.encrypted else{return []}
            guard let packet=NativeOnlineLobbyWire.decode(text)else{return retire(.invalidPeerPacket,now:now,rotate:true)}
            switch packet{
            case .preview(let preview):
                if phase == .awaitingPreview || phase == .card{
                    if a.card?.preview != preview{
                        a.card = .init(run:run,revision:UUID(),room:peer,preview:preview)
                        guard deadline(a,30_000)else{return retire(.badClock,now:now,rotate:true)}
                    }
                    phase = .card;return []
                }
                return a.card?.preview == preview ? []:retire(.invalidPeerPacket,now:now,rotate:true)
            case .allow:
                if phase == .seatAllowed || phase == .lobby{return []}
                guard phase == .awaitingAllow else{return retire(.invalidPeerPacket,now:now,rotate:true)}
                phase = .seatAllowed
                guard deadline(a,8_500)else{return retire(.badClock,now:now,rotate:true)}
                return []
            case .profile(let profile):
                guard phase == .seatAllowed || phase == .lobby,profile.driver==a.card?.preview.driver,
                      a.profile==nil || a.profile==profile else{return retire(.invalidPeerPacket,now:now,rotate:true)}
                a.profile=profile;return confirm(a,now:now)
            case .rules(let revision):
                guard phase == .seatAllowed || phase == .lobby,a.rulesRevision==nil || a.rulesRevision==revision else{return retire(.invalidPeerPacket,now:now,rotate:true)}
                a.rulesRevision=revision;return confirm(a,now:now)
            case .refused:return retire(.refused,now:now,rotate:true)
            case .driving:return retire(.unsupportedGameplay,now:now,rotate:true)
            case .ignored:return []
            }
        case .peerClosed(let peer):
            guard peer==a.selected else{return []};a.peerClosed=true;return retire(.transportEnded,now:now,rotate:true)
        case .ended:return [] // handled first, even while retiring
        }
    }
    private func confirm(_ a:Active,now:UInt64)->[Effect]{
        guard phase == .seatAllowed,let profile=a.profile,let revision=a.rulesRevision,let card=a.card else{return []}
        membership = .init(run:a.run,room:card.room,rideID:card.preview.rideID,host:profile,rulesRevision:revision)
        phase = .lobby
        // A bounded inspection lobby, not a long-lived drive heartbeat.
        guard deadline(a,30_000)else{return retire(.badClock,now:now,rotate:true)}
        return []
    }
    private func rotateFocus(){if focus != nil{focus = .init(token:UUID())}}
    private func retire(_ cause:RetirementCause,now:UInt64,rotate:Bool)->[Effect]{
        guard let a=active else{if rotate{rotateFocus()};return []}
        guard a.retireCause==nil else{if rotate{rotateFocus()};return []}
        a.retireCause=cause;if rotate{rotateFocus()};membership=nil;phase = .retiring
        a.card=nil;a.directory=nil;a.profile=nil;a.rulesRevision=nil;a.pending=nil
        a.now=max(now,a.now);if !deadline(a,8_500){a.deadline=UInt64.max}
        if a.encrypted,!a.peerClosed,let selected=a.selected{
            a.leaveRequested=true;return issue(a,.leave(selected))
        }
        return issue(a,.stop)
    }
    private func finish(_ a:Active,_ release:LocalRelease)->[Effect]{
        guard active===a,let cause=a.retireCause else{return []}
        lastRetirement = .init(run:a.run,cause:cause,release:release,localLeaveRequested:a.leaveRequested,localPeerClosedObserved:a.peerClosed)
        active=nil;membership=nil;phase = .idle
        return []
    }
}
