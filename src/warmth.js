import { WARMTH } from './config.js';

// Body warmth for maps with `warmth` set. It drains outside the shack and comes back by the stove.
// At zero the run ends (main.js handles that).
export class Warmth {
  constructor() {
    this.reset();
  }

  reset() {
    this.value = WARMTH.max;
    this.armed = true;
  }

  get dead() {
    return this.value <= 0;
  }

  // Moves the warmth toward the stove, or away from it. Returns 'cold' on the frame it drops under the
  // warning line. It warns again only after the player has warmed back up.
  update(dt, inShack) {
    const rate = inShack ? WARMTH.gainPerSec : -WARMTH.lossPerSec;
    this.value = Math.max(0, Math.min(WARMTH.max, this.value + rate * dt));
    if (this.value >= WARMTH.warnAt + 20) this.armed = true;
    if (this.armed && this.value < WARMTH.warnAt) {
      this.armed = false;
      return 'cold';
    }
    return null;
  }
}

// Whether a point is inside a box of the form {x0, x1, z0, z1}.
export function within(box, x, z) {
  return x > box.x0 && x < box.x1 && z > box.z0 && z < box.z1;
}
