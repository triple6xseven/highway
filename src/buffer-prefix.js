// The caller overwrote the entire visible prefix. Older pending ranges may
// include now-hidden rows; if those rows return they will be written again.
// First allocation/restoration still uploads the whole array in Three.
export function uploadPrefix(attribute,rows){
  const count=rows*attribute.itemSize
  attribute.clearUpdateRanges()
  if(count<attribute.array.length)attribute.addUpdateRange(0,count)
  attribute.needsUpdate=true
}
