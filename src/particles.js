import * as THREE from 'three';

const G = 9.81;
const rand = (a, b) => a + Math.random() * (b - a);

const sphereGeo = new THREE.SphereGeometry(1, 6, 4);
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const casingGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8);
const casingMat = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.9, roughness: 0.3 });

// Lightweight particle system. Each particle is one mesh with a velocity and a
// lifetime; anything that falls can bounce on the ground instead of passing
// through it. Fading particles get their own material so they can change
// opacity without affecting the others.
export class Particles {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
  }

  add(mesh, opts) {
    const p = {
      m: mesh,
      v: opts.v ? opts.v.clone() : new THREE.Vector3(),
      life: opts.life,
      t: 0,
      gravity: opts.gravity ?? 1,
      drag: opts.drag ?? 0,
      bounce: opts.bounce ?? false,
      radius: opts.radius ?? 0,
      spin: opts.spin ?? null,
      grow: opts.grow ?? 0,
      shrink: opts.shrink ?? false,
      fade: opts.fade ?? null,
      ownMat: opts.ownMat ?? null,
      onGround: false,
    };
    if (opts.scale) mesh.scale.setScalar(opts.scale);
    this.scene.add(mesh);
    this.list.push(p);
    return p;
  }

  // A cloud of soft spheres (dust, smoke) that expands and fades out.
  puff(pos, color, { count = 3, size = 0.12, life = 0.6, spread = 0.4 } = {}) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false });
      const m = new THREE.Mesh(sphereGeo, mat);
      m.position.copy(pos).add(new THREE.Vector3(rand(-0.05, 0.05), rand(-0.05, 0.05), rand(-0.05, 0.05)));
      this.add(m, {
        v: new THREE.Vector3(rand(-spread, spread), rand(0.1, spread * 1.5), rand(-spread, spread)),
        life: life * rand(0.8, 1.2),
        gravity: -0.05,
        drag: 2.5,
        grow: 1.5,
        scale: size * rand(0.6, 1.2),
        fade: true,
        ownMat: mat,
      });
    }
  }

  // Small chips and fragments thrown out by a hit, which fall and settle.
  debris(pos, normal, color, { count = 4, speed = 2, life = 1.4 } = {}) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshLambertMaterial({ color });
      const m = new THREE.Mesh(boxGeo, mat);
      const s = rand(0.012, 0.03);
      m.position.copy(pos);
      const v = normal.clone().multiplyScalar(rand(0.3, 1) * speed);
      v.x += rand(-1, 1) * speed * 0.6;
      v.y += rand(0.2, 1) * speed * 0.7;
      v.z += rand(-1, 1) * speed * 0.6;
      this.add(m, {
        v,
        life: life * rand(0.7, 1.3),
        gravity: 1,
        bounce: true,
        radius: s / 2,
        scale: s,
        spin: new THREE.Vector3(rand(-12, 12), rand(-12, 12), rand(-12, 12)),
        shrink: false,
        ownMat: mat,
      });
    }
  }

  // Blood flicks that arc out from a wound and drop away.
  spray(pos, dir, { count = 10, speed = 2.2 } = {}) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x6e0c0c });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(sphereGeo, mat);
      m.position.copy(pos);
      const v = dir.clone().multiplyScalar(rand(0.3, 1) * speed);
      v.x += rand(-1, 1) * speed * 0.5;
      v.y += rand(-0.2, 1) * speed * 0.6;
      v.z += rand(-1, 1) * speed * 0.5;
      this.add(m, {
        v,
        life: rand(0.5, 0.9),
        gravity: 1,
        drag: 0.4,
        scale: rand(0.012, 0.028),
        shrink: true,
        ownMat: null,
      });
    }
  }

  // A brass case thrown out of the ejection port. It bounces once or twice.
  casing(pos, v) {
    const m = new THREE.Mesh(casingGeo, casingMat);
    m.position.copy(pos);
    this.add(m, {
      v,
      life: 2.6,
      gravity: 1,
      bounce: true,
      radius: 0.008,
      spin: new THREE.Vector3(rand(-30, 30), rand(-30, 30), rand(-30, 30)),
    });
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.t += dt;
      if (p.t >= p.life) {
        this.scene.remove(p.m);
        if (p.ownMat) p.ownMat.dispose();
        this.list.splice(i, 1);
        continue;
      }
      const k = p.t / p.life;
      p.v.y -= G * p.gravity * dt;
      if (p.drag) p.v.multiplyScalar(Math.exp(-p.drag * dt));
      p.m.position.addScaledVector(p.v, dt);

      if (p.bounce && p.m.position.y < p.radius) {
        p.m.position.y = p.radius;
        if (p.v.y < -0.5) {
          p.v.y *= -0.35;
          p.v.x *= 0.55;
          p.v.z *= 0.55;
        } else {
          p.v.set(0, 0, 0);
          p.bounce = false;
          p.spin = null;
        }
      }
      if (p.spin) {
        p.m.rotation.x += p.spin.x * dt;
        p.m.rotation.y += p.spin.y * dt;
        p.m.rotation.z += p.spin.z * dt;
      }
      if (p.grow) p.m.scale.multiplyScalar(1 + p.grow * dt);
      if (p.shrink) p.m.scale.setScalar(Math.max(0.001, p.m.scale.x * (1 - dt * 2)));
      if (p.fade && p.ownMat) p.ownMat.opacity = 0.55 * (1 - k);
    }
  }
}
