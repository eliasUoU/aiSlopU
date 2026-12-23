// ARMIES[faction][foe letter](glow, biome) -> blueprint, the same shape DESIGNS in models.js returns. Missing entries fall back to DESIGNS.
import { ARMIES_A } from './armies-a.js';
import { ARMIES_B } from './armies-b.js';
export const ARMIES = { ...ARMIES_A, ...ARMIES_B };
