import {ramanchikId} from './collection.js'

// Closed mountain sessions exchange inputs, not positions. Their peer
// integrators must identify the same car. Rolling rooms still use snapshots.
// Old clients omit fleet, so only newly appended IDs need this feature check.
export function incompatibleMountainFleet(length,rolling,variant,fleet){
  return !rolling&&(length===-3||length===-4)&&variant>=ramanchikId&&
    (!Number.isInteger(fleet)||fleet<=variant||fleet>256)
}
