// ===== Partícules (pool instanciat reutilitzable) i ratlles de vent =====
class Particles {
  constructor(scene, max) {
    this.max = max;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, new THREE.Color());
    scene.add(this.mesh);
    this.p = [];
    for (let i = 0; i < max; i++) this.p.push({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0.2, g: 0, drag: 0, rot: 0, vr: 0, grow: 0 });
    this.next = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.sc = new THREE.Vector3();
    this.col = new THREE.Color();
    this.hide = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, this.hide);
  }
  // o: {x,y,z, vx,vy,vz, life, size, color, g, drag, grow}
  emit(o) {
    const i = this.next; this.next = (this.next + 1) % this.max;
    const p = this.p[i];
    p.x = o.x; p.y = o.y; p.z = o.z;
    p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
    p.life = p.max = o.life || 1;
    p.s = o.size || 0.2; p.g = o.g == null ? 9 : o.g; p.drag = o.drag || 0; p.grow = o.grow || 0;
    p.rot = Math.random() * 6; p.vr = (Math.random() - 0.5) * 10;
    this.col.set(o.color || 0xffffff);
    this.mesh.setColorAt(i, this.col);
    this.mesh.instanceColor.needsUpdate = true;
  }
  burst(n, base, spread, opts) {
    for (let k = 0; k < n; k++) {
      this.emit(Object.assign({}, opts, {
        x: base.x + (Math.random() - 0.5) * spread, y: base.y + Math.random() * spread * 0.5, z: base.z + (Math.random() - 0.5) * spread,
        vx: (opts.vx || 0) + (Math.random() - 0.5) * (opts.spd || 4), vy: (opts.vy || 0) + Math.random() * (opts.up || 4), vz: (opts.vz || 0) + (Math.random() - 0.5) * (opts.spd || 4),
        color: Array.isArray(opts.color) ? pick(opts.color) : opts.color,
        size: (opts.size || 0.2) * (0.6 + Math.random() * 0.8)
      }));
    }
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.max; i++) {
      const p = this.p[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { this.mesh.setMatrixAt(i, this.hide); any = true; continue; }
      p.vy -= p.g * dt;
      const d = 1 - p.drag * dt;
      p.vx *= d; p.vy *= d; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rot += p.vr * dt;
      const k = p.life / p.max;
      const s = p.s * (p.grow ? (1 + (1 - k) * p.grow) * Math.min(1, k * 3) : Math.min(1, k * 2.5));
      this.e.set(p.rot, p.rot * 0.7, 0);
      this.q.setFromEuler(this.e);
      this.v.set(p.x, p.y, p.z); this.sc.set(s, s, s);
      this.m.compose(this.v, this.q, this.sc);
      this.mesh.setMatrixAt(i, this.m);
      any = true;
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { for (let i = 0; i < this.max; i++) { this.p[i].life = 0; this.mesh.setMatrixAt(i, this.hide); } this.mesh.instanceMatrix.needsUpdate = true; }
}

// Ratlles de vent al voltant de la càmera quan es va ràpid
class SpeedLines {
  constructor(scene, n) {
    this.n = n;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.03, 3), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }), n);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.items = [];
    for (let i = 0; i < n; i++) this.items.push({ a: Math.random() * Math.PI * 2, r: 2 + Math.random() * 4, z: -Math.random() * 40 });
    this.m = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.sc = new THREE.Vector3();
  }
  update(dt, cam, speed, intensity) {
    const vis = clamp(intensity, 0, 1);
    this.mesh.visible = vis > 0.02;
    if (!this.mesh.visible) return;
    this.mesh.material.opacity = 0.35 * vis;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const upv = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    for (let i = 0; i < this.n; i++) {
      const it = this.items[i];
      it.z += speed * dt * 1.5;
      if (it.z > 2) { it.z = -40 - Math.random() * 10; it.a = Math.random() * Math.PI * 2; it.r = 2.5 + Math.random() * 4; }
      this.v.copy(cam.position).addScaledVector(fwd, -it.z).addScaledVector(right, Math.cos(it.a) * it.r).addScaledVector(upv, Math.sin(it.a) * it.r * 0.6);
      this.q.copy(cam.quaternion);
      this.sc.set(1, 1, 0.5 + speed / 20);
      this.m.compose(this.v, this.q, this.sc);
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// Públic animat a les voreres: 4 malles instanciades (cossos, cames, caps, braços)
// per a tothom, sense crear objectes per fotograma. Salta i mou els braços,
// més fort quan l'andròmina passa a prop. Mai dins la carretera.
class Crowd {
  constructor(scene, n) {
    this.n = n;
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const mk = (geo, count) => {
      const m = new THREE.InstancedMesh(geo, mat, count);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.setColorAt(0, new THREE.Color());
      scene.add(m);
      return m;
    };
    this.bodies = mk(new THREE.BoxGeometry(0.45, 0.9, 0.3), n);
    this.legs = mk(new THREE.BoxGeometry(0.42, 0.38, 0.28), n);
    this.heads = mk(new THREE.IcosahedronGeometry(0.22, 1), n);
    this.arms = mk(new THREE.BoxGeometry(0.1, 0.55, 0.1), n * 2);
    const shirts = [0xe8423f, 0x3fb26b, 0xff8a2a, 0x2f7fd8, 0x9b59d0, 0xffcf3a, 0xff6fae, 0x2fb8a6];
    const skins = [0xf7c9a0, 0xe0a77a, 0xc68642, 0x8d5524];
    const pants = [0x3a3a50, 0x5a3a2a, 0x2a4a6a, 0x6a2a3a];
    const col = new THREE.Color();
    this.people = [];
    for (let i = 0; i < n; i++) {
      this.people.push({
        s: 6 + i * 3.4 + hash(i, 77) * 1.6,
        side: i % 2 ? 1 : -1,
        lat: 2.0 + hash(i, 78) * 1.3,
        phase: hash(i, 79) * 6.28,
        freq: 5 + hash(i, 80) * 3,
        scale: 0.88 + hash(i, 81) * 0.28,
        dens: hash(i, 82)
      });
      this.bodies.setColorAt(i, col.set(shirts[i % shirts.length]));
      this.legs.setColorAt(i, col.set(pants[i % pants.length]));
      this.heads.setColorAt(i, col.set(skins[i % skins.length]));
      this.arms.setColorAt(i * 2, col.set(shirts[i % shirts.length]));
      this.arms.setColorAt(i * 2 + 1, col.set(shirts[i % shirts.length]));
    }
    for (const m of [this.bodies, this.legs, this.heads, this.arms]) if (m.instanceColor) m.instanceColor.needsUpdate = true;
    this.span = n * 3.4;
    this.m = new THREE.Matrix4(); this.m2 = new THREE.Matrix4(); this.m3 = new THREE.Matrix4();
    this.q = new THREE.Quaternion(); this.e = new THREE.Euler();
    this.v = new THREE.Vector3(); this.sc = new THREE.Vector3();
    this.p = {};
    this.hide = new THREE.Matrix4().makeScale(0, 0, 0);
  }
  reset() { for (let i = 0; i < this.n; i++) this.people[i].s = 6 + i * 3.4 + hash(i, 77) * 1.6; }
  // circuitAt(s) -> 'costa'|'bosc'|'festa'; goal: distància de meta (més públic)
  update(t, playerS, circuitAt, goal) {
    const R = TUNING.roadHalf;
    for (let i = 0; i < this.n; i++) {
      const p = this.people[i];
      while (p.s < playerS - 14) p.s += this.span;
      while (p.s > playerS - 14 + this.span) p.s -= this.span;
      const circ = circuitAt(p.s);
      // Densitat per circuit; sortida i meta sempre plenes de gent
      let dens = circ === 'festa' ? 1 : circ === 'costa' ? 0.62 : 0.4;
      if (p.s < 45 || Math.abs(p.s - goal) < 45) dens = 1;
      if (p.dens > dens) {
        this.bodies.setMatrixAt(i, this.hide); this.legs.setMatrixAt(i, this.hide);
        this.heads.setMatrixAt(i, this.hide);
        this.arms.setMatrixAt(i * 2, this.hide); this.arms.setMatrixAt(i * 2 + 1, this.hide);
        continue;
      }
      // A la costa el costat esquerre és penya-segat: tothom al dret
      const side = circ === 'costa' && p.s >= 45 ? 1 : p.side;
      const lat = side * (R + p.lat + (circ === 'bosc' ? 0.8 : 0));
      const w = Road.world(p.s, lat, circ === 'bosc' ? 0.05 : 0.16, this.p);
      const near = clamp(1 - Math.abs(p.s - playerS) / 28, 0, 1);
      const amp = 0.05 + near * (circ === 'festa' ? 0.3 : 0.2);
      const jump = Math.abs(Math.sin(t * p.freq + p.phase)) * amp;
      const rotY = -w.h + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      const s = p.scale;
      const part = (mesh, idx, y) => {
        this.e.set(0, rotY, Math.sin(t * p.freq + p.phase) * 0.06 * (0.4 + near));
        this.q.setFromEuler(this.e);
        this.v.set(w.x, w.y + y * s + jump, w.z);
        this.sc.set(s, s, s);
        this.m.compose(this.v, this.q, this.sc);
        mesh.setMatrixAt(idx, this.m);
      };
      part(this.legs, i, 0.19);
      part(this.bodies, i, 0.82);
      part(this.heads, i, 1.5);
      // Braços enlaire saludant: espatlla -> gir -> mig braç
      for (let a = 0; a < 2; a++) {
        const dir = a ? 1 : -1;
        const wave = 0.75 + Math.sin(t * (p.freq + 1.5) + p.phase + a * 2.4) * (0.18 + near * 0.4);
        this.e.set(0, rotY, 0); this.q.setFromEuler(this.e);
        this.v.set(w.x, w.y + jump, w.z); this.sc.set(s, s, s);
        this.m.compose(this.v, this.q, this.sc);
        this.m2.makeTranslation(dir * 0.3, 1.18, 0);
        this.m3.makeRotationZ(-dir * wave);
        this.m.multiply(this.m2).multiply(this.m3);
        this.m2.makeTranslation(0, 0.27, 0);
        this.m.multiply(this.m2);
        this.arms.setMatrixAt(i * 2 + a, this.m);
      }
    }
    this.bodies.instanceMatrix.needsUpdate = true;
    this.legs.instanceMatrix.needsUpdate = true;
    this.heads.instanceMatrix.needsUpdate = true;
    this.arms.instanceMatrix.needsUpdate = true;
  }
}
