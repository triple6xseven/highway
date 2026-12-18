// Canonical units for the wrapped road, biome masks and spatial queries.
export const block=120, district=4*block, size=3*district+6*block, half=size/2
export const wrap=n=>n-size*Math.floor((n+half)/size)
