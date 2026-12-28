import Foundation

#if os(iOS) && canImport(Darwin) && canImport(Metal)
import Darwin
import Metal

// Call only from the opted-in, low-frequency platform sampling hook.
// Mach values describe this process; currentAllocatedSize describes the
// Metal device's resource allocations, not system RAM or GPU residency.
enum NativeDeviceReadings {
    static func sample(device: MTLDevice?) -> NativeDeviceReading {
        #if targetEnvironment(simulator)
        // The simulator's host memory and thermal state do not represent
        // physical iPhone resources. Leave all device metrics unavailable.
        return NativeDeviceReading(physicalFootprintBytes: nil, residentBytes: nil,
                                   metalAllocatedBytes: nil, thermal: nil)
        #else
        let memory = processMemory()
        let allocated: UInt64? = device.flatMap { gpu in
            let bytes = gpu.currentAllocatedSize
            return bytes >= 0 ? UInt64(bytes) : nil
        }
        let thermal: NativeThermalLevel?
        switch ProcessInfo.processInfo.thermalState {
        case .nominal: thermal = .nominal
        case .fair: thermal = .fair
        case .serious: thermal = .serious
        case .critical: thermal = .critical
        @unknown default: thermal = nil
        }
        return NativeDeviceReading(physicalFootprintBytes: memory.footprint, residentBytes: memory.resident,
                                   metalAllocatedBytes: allocated, thermal: thermal)
        #endif
    }

    private static func processMemory() -> (footprint: UInt64?, resident: UInt64?) {
        var info = task_vm_info_data_t()
        let requested = MemoryLayout<task_vm_info_data_t>.size / MemoryLayout<integer_t>.size
        var count = mach_msg_type_number_t(requested)
        let result = withUnsafeMutablePointer(to: &info) { value in
            value.withMemoryRebound(to: integer_t.self, capacity: requested) { words in
                task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), words, &count)
            }
        }
        guard result == KERN_SUCCESS else { return (nil, nil) }
        // Older revision kernels may return fewer words. Do not treat
        // zero-initialized, unwritten tail fields as real observations.
        let returnedBytes = Int(count) * MemoryLayout<integer_t>.size
        func present<Value>(_ key: KeyPath<task_vm_info_data_t, Value>) -> Bool {
            guard let offset = MemoryLayout<task_vm_info_data_t>.offset(of: key) else { return false }
            return offset + MemoryLayout<Value>.size <= returnedBytes
        }
        let footprint = present(\.phys_footprint) ? UInt64(info.phys_footprint) : nil
        let resident = present(\.resident_size) ? UInt64(info.resident_size) : nil
        return (footprint, resident)
    }
}
#endif
