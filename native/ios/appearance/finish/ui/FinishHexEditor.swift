import Foundation

/// Local, *unsubmitted* text/slider input only. NativeFinishEditSession
/// remains the sole owner of the actual admitted material selection.
struct FinishHexEditor {
    enum Status: Equatable { case unchanged, invalid, staged(UInt32) }
    private(set) var finish: NativeVehicleFinish
    private(set) var text: String
    private var edited = false

    init(finish: NativeVehicleFinish) {
        self.finish = finish
        self.text = Self.string(finish.paintRGB)
    }

    static func string(_ rgb: UInt32) -> String {
        String(format: "#%06X", rgb)
    }

    var parsed: UInt32? { try? NativeVehicleFinish.parseHex(text) }
    var sliderRGB: UInt32 { parsed ?? finish.paintRGB }
    var status: Status {
        guard edited else { return .unchanged }
        guard let rgb = parsed else { return .invalid }
        // Exact coat equality, not just displayed color equality. Typing a
        // palette RGB deliberately may choose the source's custom coat form.
        return finish.coat == rgb ? .unchanged : .staged(rgb)
    }

    mutating func input(_ value: String) {
        text = value; edited = true
    }

    /// The sliders change only an unsubmitted form. Their exact byte values
    /// are preserved; an invalid text draft falls back to the admitted color.
    @discardableResult
    mutating func channel(_ index: Int, byte: Int) -> Bool {
        guard (0..<3).contains(index), (0...255).contains(byte) else { return false }
        let shift = 16 - 8 * index
        let rgb = (sliderRGB & ~(UInt32(255) << shift)) | (UInt32(byte) << shift)
        input(Self.string(rgb))
        return true
    }

    /// Call only after a complete selection is admitted by the real owner.
    mutating func accepted(_ newFinish: NativeVehicleFinish) {
        self = .init(finish: newFinish)
    }
}
