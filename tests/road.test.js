import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const binary = await readFile(new URL('../public/road.wasm', import.meta.url))
const { instance } = await WebAssembly.instantiate(binary)
const { memory, update, rows, columns } = instance.exports
const buffer = memory.buffer
const ptr = update(0, 0)
const stride = columns() * 5
const data = new Float32Array(buffer, ptr, rows() * stride)
const edge = stride / 2 // right-hand boundary of the driveable surface

test('all road updates reuse the original WebAssembly allocation and JS view', () => {
  const size = buffer.byteLength
  const initial = data.slice()
  for (let frame = 0; frame < 4096; frame++) {
    assert.equal(update(frame * 2.75, frame % 17), ptr)
    assert.equal(memory.buffer, buffer)
    assert.equal(buffer.byteLength, size)
  }
  assert.notDeepEqual(data, initial)
  update(0, 0)
  assert.deepEqual(data, initial)
})

test('the ribbon stays centred at the car and keeps its width and row spacing', () => {
  assert.equal(columns() % 2, 0)
  assert.ok(rows() >= 197) // from 32 m behind the driver to at least 360 m ahead
  for (const distance of [0, 315, 1720, 200000, 1e9]) {
    update(distance, 83)
    assert.ok(data.every(Number.isFinite))
    const here = 16 * stride + edge
    assert.equal(data[here], Math.fround(8.4))
    assert.equal(data[here + 1], 0)
    for (let row = 0; row < rows(); row++) {
      const i = row * stride + edge
      assert.ok(data[i + 2] === 32 - 2 * row)
      assert.ok(Math.abs(data[i] - data[i - 5] - 16.8) < 0.00005)
      assert.equal(data[i + 1], data[i - 4])
    }
  }
})

test('road geometry is continuous across spline knots and rolling-buffer steps', () => {
  // The moving origin removes a different tangent on each update. Second
  // differences cancel that linear term and reveal seams in overlapping rows.
  const curvature = (a, i) => a[i] - 2 * a[i + stride] + a[i + 2 * stride]
  for (const s of [75, 87, 119, 172, 237, 315, 23700, 172000]) {
    update(s - 0.0001, 21)
    const before = data.slice()
    update(s + 0.0001, 21)
    assert.ok(data.every((v, i) => Math.abs(v - before[i]) < 0.002))
    update(s, 21)
    const previous = data.slice()
    update(s + 2, 21)
    for (let i = edge; i + 3 * stride < data.length; i += stride) {
      for (const axis of [i, i + 1]) {
        const change = curvature(data, axis) - curvature(previous, axis + stride)
        assert.ok(Math.abs(change) < 0.0002)
      }
    }
  }
})
