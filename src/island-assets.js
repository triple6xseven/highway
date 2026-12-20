// A decoded glTF can still be the wrong asset. Both the highway and the
// deferred City scene use these two vertex-colored meshes; resolve that
// contract before either renderer begins construction.
export function islandGeometry({scene}={}){
  const mesh=name=>{
    const node=scene?.getObjectByName?.(name)
    const g=node?.geometry
    const pos=g?.getAttribute?.('position'),color=g?.getAttribute?.('color')
    if(!node?.isMesh||!g?.isBufferGeometry||pos?.itemSize!==3||pos.count<3||
      color?.count!==pos.count||(color.itemSize!==3&&color.itemSize!==4)){
      throw new Error('Invalid islands.glb: '+name+' must be a vertex-colored mesh')
    }
    return g
  }
  return {palm:mesh('Palm'),manta:mesh('Manta')}
}
