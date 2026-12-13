//! Rolling, player-relative ribbon for the floating causeway. All distances are metres.
//! Build with npm run road. No allocator, imports, or per-run growth.
use std::cell::UnsafeCell;

const ROWS: usize = 241;
const HALF: [(f32, f32); 7] = [
    (8.4, 0.),
    (8.46, 0.26),
    (8.58, 0.33),
    (8.58, 0.61),
    (8.54, 0.71),
    (8.54, 0.79),
    (8.95, 0.79),
];
const COLS: usize = HALF.len() * 2;
const STRIDE: usize = 5 * COLS;
const LEN: usize = STRIDE * ROWS;

// One instance is owned by a single browser thread. JavaScript reads this
// static buffer synchronously between updates and never writes through it.
struct Ribbon(UnsafeCell<[f32; LEN]>);
unsafe impl Sync for Ribbon {}
static DATA: Ribbon = Ribbon(UnsafeCell::new([0.; LEN]));

fn knot(i: i64, salt: u32) -> f64 {
    let mut x = (i as u32).wrapping_mul(0x9e3779b9) ^ salt;
    x = (x ^ (x >> 16)).wrapping_mul(0x7feb352d);
    x = (x ^ (x >> 15)).wrapping_mul(0x846ca68b);
    (x ^ (x >> 16)) as f64 / (u32::MAX as f64 * 0.5) - 1.
}

// Cubic B-splines are C2 continuous even at the boundaries of sectors.
fn spline(s: f64, seed: u32) -> f64 {
    let i = s.floor() as i64;
    let t = s - i as f64;
    let u = 1. - t;
    let a = knot(i - 1, seed);
    let b = knot(i, seed);
    let c = knot(i + 1, seed);
    let d = knot(i + 2, seed);
    (a * u * u * u
        + b * (4. - 6. * t * t + 3. * t * t * t)
        + c * (4. - 6. * u * u + 3. * u * u * u)
        + d * t * t * t)
        / 6.
}

fn path(s: f64, seed: u32) -> [f64; 2] {
    let t = ((s - 75.) / 240.).clamp(0., 1.);
    let k = t * t * (3. - 2. * t);
    [
        k * (spline(s / 237., seed) * 49. + spline(s / 119., seed ^ 712) * 8.),
        k * (spline(s / 172., seed ^ 89) * 5.7 + spline(s / 87., seed ^ 456) * 0.84),
    ]
}

#[no_mangle]
pub extern "C" fn columns() -> usize {
    COLS
}
#[no_mangle]
pub extern "C" fn rows() -> usize {
    ROWS
}

#[no_mangle]
pub extern "C" fn update(s: f64, seed: u32, reverse: i32) -> *const f32 {
    let ribbon = unsafe { &mut *DATA.0.get() };
    let p = path(s, seed);
    let a = path(s - 1., seed);
    let b = path(s + 1., seed);
    // Keep the frame centred at the driver even when the visible 448 m
    // extend backwards. The side rails and spline both retain their handedness.
    let direction = if reverse == 0 { 1. } else { -1. };
    for row in 0..ROWS {
        let d = (row as f64 * 2. - 32.) * direction;
        let q = path(s + d, seed);
        let x = (q[0] - p[0] - (b[0] - a[0]) * d * 0.5) as f32;
        let y = (q[1] - p[1] - (b[1] - a[1]) * d * 0.5) as f32;
        for col in 0..COLS {
            let (mut u, v) = HALF[if col < 7 { 6 - col } else { col - 7 }];
            if col < 7 {
                u = -u;
            }
            let start = row * STRIDE + 5 * col;
            ribbon[start..start + 5].copy_from_slice(&[x + u, y + v, -d as f32, u, v]);
        }
    }
    ribbon.as_ptr()
}
