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
