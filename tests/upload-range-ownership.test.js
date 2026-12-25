import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Float32BufferAttribute} from 'three'
import {uploadPrefix,ChangedRows} from '../src/buffer-prefix.js'

// Ranges describe component counts, not bytes or rows. Three can leave a
// range pending through a culled draw and clears it after actual delivery.
test('each streaming attribute keeps one independent upload range across draws',()=>{
  const a=new Float32BufferAttribute(48,3),b=new Float32BufferAttribute(32,2)
  const rows=new ChangedRows(a),other=new ChangedRows(b)
  rows.mark(3);rows.flush()
  const owned=a.updateRanges[0]
  other.mark(4);other.flush()
  assert.notEqual(b.updateRanges[0],owned)
  for(let n=0;n<600;n++){
    const i=n%13
    a.clearUpdateRanges()
    rows.mark(i);rows.flush()
    assert.equal(a.updateRanges[0],owned)
    rows.mark(i+2);rows.flush()
    assert.deepEqual(a.updateRanges,[{start:i*3,count:9}])
    uploadPrefix(a,i+1)
    assert.deepEqual(a.updateRanges,[{start:0,count:(i+1)*3}])
    assert.equal(a.updateRanges[0],owned)
    uploadPrefix(a,a.count);assert.equal(a.updateRanges.length,0)
    assert.deepEqual(b.updateRanges,[{start:8,count:2}])
  }
})
