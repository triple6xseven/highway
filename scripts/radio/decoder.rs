//! One WebAssembly instance per live station. The worker writes compressed
//! bytes into input, reads one interleaved PCM frame and advances by consumed.
//! The decoder retains its synthesis filters and bit reservoir between reads.
use nanomp3_core::{Decoder, MAX_SAMPLES_PER_FRAME};
use std::cell::RefCell;

const CAPACITY: usize = 32768;

struct Stream {
    decoder: Decoder,
    input: [u8; CAPACITY],
    output: [f32; MAX_SAMPLES_PER_FRAME],
    rate: u32,
    channels: u8,
    samples: usize,
}

thread_local! {
    static STREAM: RefCell<Stream> = const { RefCell::new(Stream {
        decoder: Decoder::new(),
        input: [0; CAPACITY],
        output: [0.0; MAX_SAMPLES_PER_FRAME],
        rate: 0,
        channels: 0,
        samples: 0,
    }) };
}

#[no_mangle]
pub extern "C" fn input() -> *mut u8 {
    STREAM.with_borrow_mut(|s| s.input.as_mut_ptr())
}

#[no_mangle]
pub extern "C" fn output() -> *const f32 {
    STREAM.with_borrow(|s| s.output.as_ptr())
}

#[no_mangle]
pub extern "C" fn decode(offset: usize, len: usize) -> usize {
    STREAM.with_borrow_mut(|s| {
        s.samples = 0;
        if offset > CAPACITY || len > CAPACITY - offset {
            return 0;
        }
        let (used, result) = s.decoder.decode(&s.input[offset..offset + len], &mut s.output);
        if let Ok(frame) = result {
            s.samples = frame.samples_produced;
            s.rate = frame.sample_rate;
            s.channels = frame.channels.num();
        }
        used
    })
}

#[no_mangle]
pub extern "C" fn rate() -> u32 {
    STREAM.with_borrow(|s| s.rate)
}

#[no_mangle]
pub extern "C" fn channels() -> u8 {
    STREAM.with_borrow(|s| s.channels)
}

#[no_mangle]
pub extern "C" fn samples() -> usize {
    STREAM.with_borrow(|s| s.samples)
}
