import Foundation
// Decode ASCII Xcode project with Foundation itself, not generator output.
let file = URL(fileURLWithPath: CommandLine.arguments[1])
let plist = try PropertyListSerialization.propertyList(from: Data(contentsOf: file), options: [], format: nil)
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: plist))
