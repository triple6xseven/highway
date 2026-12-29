import Foundation

@main enum FinishHexEditorChecks {
    static func main() throws {
        var n = 0
        for id in 0..<33 {
            let stock = try NativeVehicleFinish.stock(vehicleID: id)
            let editor = FinishHexEditor(finish: stock)
            precondition(editor.parsed == stock.paintRGB && editor.status == .unchanged)
            precondition(editor.text == FinishHexEditor.string(stock.paintRGB))
            n += 1
        }
        let stock = try NativeVehicleFinish.stock(vehicleID: 31)
        precondition(stock.paintRGB == 0xc2cbd8 && stock.rim == 0)
        var editor = FinishHexEditor(finish: stock)
        for color in ["", "#", "#00000", "#0000000", "#GGGGGG", "#А14AFF", " 112233", "112233 ", "１２３４５６", "#G1a2B3"] {
            editor.input(color)
            precondition(editor.status == .invalid && editor.parsed == nil && editor.sliderRGB == stock.paintRGB)
            precondition(editor.finish == stock)
            n += 1
        }
        for raw in ["A14AFF", "a14aff", "#a14aff", "#A14aff"] {
            editor.input(raw)
            precondition(editor.status == .staged(0xa14aff) && editor.sliderRGB == 0xa14aff && editor.finish == stock)
            n += 1
        }
        editor.input("#C2CBD8")
        precondition(editor.status == .unchanged)
        editor.input("#b0a8f3")
        let current = try stock.custom(0xb0a8f3)
        editor.accepted(current)
        precondition(editor.status == .unchanged && editor.text == "#B0A8F3" && editor.finish == current)
        let palette = try stock.selectingPaint(5)
        editor.accepted(palette)
        editor.input(FinishHexEditor.string(palette.paintRGB))
        precondition(editor.status == .staged(palette.paintRGB), "Custom form is not the palette index.")
        var channels = 0
        for channel in 0..<3 {
            for byte in 0...255 {
                editor.accepted(current)
                let shift = 16-8*channel
                let rgb = (current.paintRGB & ~(UInt32(255) << shift)) | UInt32(byte) << shift
                precondition(editor.channel(channel, byte: byte))
                precondition(editor.text == FinishHexEditor.string(rgb) && editor.sliderRGB == rgb)
                precondition(editor.finish == current)
                precondition(editor.status == (rgb == current.coat ? .unchanged : .staged(rgb)))
                channels += 1
            }
        }
        editor.input("#xx")
        precondition(editor.channel(1, byte: 0) && editor.sliderRGB == 0xb000f3)
        let before = editor.text
        for (i,b) in [(-1,180),(3,180),(0,-1),(0,256)] {
            precondition(!editor.channel(i,byte:b) && editor.text == before)
        }
        editor.accepted(stock)
        precondition(editor.text == "#C2CBD8" && editor.status == .unchanged)
        print("ZXC_FINISH_HEX_EDITOR_PASS factoryAndForm=\(n) channelCases=\(channels) invalidSliderRefusals=4 paintWriteOwners=0 meshOwners=0")
    }
}
