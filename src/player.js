import { blockedAt, groundAt } from './city.js';

export const EYE = 1.65;
const RADIUS = 0.3;
const WALK = 2.8;
const SPRINT = 5.4;
const START_FEET = 7;

export class Player {
  constructor(camera, scene) {
    this.camera = camera;
    this.x = 3;
    this.z = 0;
    this.feet = START_FEET;
    this.viewFeet = START_FEET;
    this.yaw = Math.PI;
    this.pitch = 0;
    this.eye = EYE;
    camera.rotation.order = 'YXZ';
    scene.add(camera);
  }

  // Puts the player back at the sniper nest, facing the street.
  teleportToNest() {
    this.x = 3;
    this.z = 0;
    this.feet = START_FEET;
    this.viewFeet = START_FEET;
    this.yaw = Math.PI;
    this.pitch = 0;
  }

  look(dx, dy, sens) {
    this.yaw -= dx * sens;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * sens));
  }

  move(dt, keys, sprintHeld) {
    let f = 0;
    let r = 0;
    if (keys.KeyW) f += 1;
    if (keys.KeyS) f -= 1;
    if (keys.KeyD) r += 1;
    if (keys.KeyA) r -= 1;
    const moving = f !== 0 || r !== 0;
    const sprinting = moving && sprintHeld && f >= 0;
    if (moving) {
      const len = Math.hypot(f, r);
      f /= len;
      r /= len;
      const speed = (sprinting ? SPRINT : WALK) * dt;
      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw);
      const rz = -Math.sin(this.yaw);
      const dx = (fx * f + rx * r) * speed;
      const dz = (fz * f + rz * r) * speed;
      const nx = this.x + dx;
      if (!blockedAt(nx, this.z, RADIUS, this.feet, this.feet + 1.8)) this.x = nx;
      const nz = this.z + dz;
      if (!blockedAt(this.x, nz, RADIUS, this.feet, this.feet + 1.8)) this.z = nz;
    }
    this.feet = groundAt(this.x, this.z, this.feet);
    // Ease the camera over stair treads so each step doesn't snap the view.
    this.viewFeet += (this.feet - this.viewFeet) * Math.min(1, dt * 12);
    return { moving, sprinting };
  }

  applyCamera(pitchAdd = 0, yawAdd = 0) {
    const c = this.camera;
    c.position.set(this.x, this.viewFeet + this.eye, this.z);
    c.rotation.x = this.pitch + pitchAdd;
    c.rotation.y = this.yaw + yawAdd;
  }
}
