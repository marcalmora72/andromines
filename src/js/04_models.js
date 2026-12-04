// ===== Models low-poly procedurals (Three.js) =====
const M = {
  cache: {}, geo: {},
  // Material amb il·luminació per píxel (aspecte modelat i suau)
  mat(color, opts) {
    const key = color + (opts ? JSON.stringify(opts) : '');
    if (!this.cache[key]) this.cache[key] = new THREE.MeshPhongMaterial(Object.assign({ color, shininess: 12, specular: 0x1a1a1a }, opts || {}));
    return this.cache[key];
  },
  // Caixa amb cantells arrodonits (reutilitza la geometria)
  rgeo(w, h, d, r) {
    const key = [w, h, d, r].map((v) => v.toFixed(3)).join('_');
    if (this.geo[key]) return this.geo[key];
    const s = new THREE.Shape(), e = 0.0001, ww = w - r * 2, hh = h - r * 2;
    s.absarc(e, e, e, -Math.PI / 2, -Math.PI, true);
    s.absarc(e, hh - e * 2, e, Math.PI, Math.PI / 2, true);
    s.absarc(ww - e * 2, hh - e * 2, e, Math.PI / 2, 0, true);
    s.absarc(ww - e * 2, e, e, 0, -Math.PI / 2, true);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - r * 2), bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: r - e, bevelThickness: r, curveSegments: 3 });
    g.center();
    return (this.geo[key] = g);
  },
  box(w, h, d, color, x, y, z) {
    const mn = Math.min(w, h, d);
    const geo = mn >= 0.3 ? this.rgeo(w, h, d, Math.min(0.28, mn * 0.18)) : new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, this.mat(color));
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  },
  cyl(rt, rb, h, seg, color, x, y, z) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg >= 8 ? Math.max(seg, 18) : seg), this.mat(color));
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  },
  sphere(r, color, x, y, z, detail) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, Math.max(2, detail || 0)), this.mat(color));
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  },
  cone(r, h, seg, color, x, y, z) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg >= 7 ? Math.max(seg, 12) : seg), this.mat(color));
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }
};

// Fusiona malles en una sola geometria amb colors de vèrtex (1 draw call)
function mergeColored(root) {
  root.updateMatrixWorld(true);
  const pos = [], col = [], nor = [];
  const c = new THREE.Color();
  root.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();
    c.copy(o.material.color);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) {
      pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]);
      col.push(c.r, c.g, c.b);
    }
    g.dispose();
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}
const VCOLOR_MAT = () => M.cache.__vc || (M.cache.__vc = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 10, specular: 0x151515 }));

// ---------- Andròmina ----------
// Retorna {root, body, wheels[], pilot{}, gadget{}, fx{}}
function buildAndromina(equip, ghost) {
  const root = new THREE.Group();
  const body = new THREE.Group();     // s'inclina amb els girs i la derrapada
  root.add(body);
  const C = equip.chassis, W = equip.wheels, G = equip.gadget;
  const ch = new THREE.Group();
  body.add(ch);
  let seatY = 0.75, topY = 0.9;
  const wood = 0xd39a5a, woodD = 0x8d5a2b;
  if (C === 'crate') {
    ch.add(M.box(1.5, 0.08, 2.4, woodD, 0, 0.42, 0));
    for (let i = 0; i < 3; i++) {
      ch.add(M.box(0.08, 0.14, 2.4, wood, -0.72, 0.52 + i * 0.18, 0));
      ch.add(M.box(0.08, 0.14, 2.4, wood, 0.72, 0.52 + i * 0.18, 0));
      ch.add(M.box(1.5, 0.14, 0.08, wood, 0, 0.52 + i * 0.18, -1.16));
      ch.add(M.box(1.5, 0.14, 0.08, wood, 0, 0.52 + i * 0.18, 1.16));
    }
    ch.add(M.box(0.4, 0.3, 0.3, 0xff8a2a, 0.45, 0.6, 0.9)); // taronges que van de passatgeres
    seatY = 0.5; topY = 0.95;
  } else if (C === 'barrel') {
    const b = M.cyl(0.72, 0.72, 2.5, 10, 0x9a4e1e, 0, 0.78, 0); b.rotation.x = Math.PI / 2; ch.add(b);
    for (const z of [-0.9, 0, 0.9]) { const h = M.cyl(0.75, 0.75, 0.12, 10, 0x3d3d44, 0, 0.78, z); h.rotation.x = Math.PI / 2; ch.add(h); }
    ch.add(M.box(0.9, 0.1, 1.0, 0x6e3412, 0, 1.45, 0.2));
    seatY = 1.45; topY = 1.5;
  } else if (C === 'tub') {
    ch.add(M.box(1.6, 0.6, 2.6, 0xeef1f4, 0, 0.75, 0));
    ch.add(M.box(1.35, 0.1, 2.3, 0x9fd7f0, 0, 1.0, 0));
    ch.add(M.box(1.7, 0.12, 2.7, 0xffffff, 0, 1.08, 0));
    for (const [x, z] of [[-0.6, -1], [0.6, -1], [-0.6, 1], [0.6, 1]]) ch.add(M.sphere(0.16, 0xd4a017, x, 0.4, z));
    ch.add(M.cyl(0.05, 0.05, 0.4, 6, 0xc0c0c0, 0, 1.25, 1.2));
    seatY = 0.75; topY = 1.1;
  } else if (C === 'cart') {
    const red = 0xe8423f, steel = 0xc9ced6;
    for (let i = 0; i < 6; i++) ch.add(M.box(0.05, 0.75, 0.05, steel, -0.7, 0.85, -1.1 + i * 0.44));
    for (let i = 0; i < 6; i++) ch.add(M.box(0.05, 0.75, 0.05, steel, 0.7, 0.85, -1.1 + i * 0.44));
    for (const y of [0.5, 0.85, 1.2]) { ch.add(M.box(0.05, 0.05, 2.3, steel, -0.7, y, 0)); ch.add(M.box(0.05, 0.05, 2.3, steel, 0.7, y, 0)); ch.add(M.box(1.45, 0.05, 0.05, steel, 0, y, -1.15)); }
    ch.add(M.box(1.4, 0.06, 2.3, 0x9aa3ad, 0, 0.48, 0));
    ch.add(M.box(1.5, 0.12, 0.12, red, 0, 1.35, 1.35));
    ch.add(M.box(0.06, 0.4, 0.06, steel, -0.7, 1.2, 1.25)); ch.add(M.box(0.06, 0.4, 0.06, steel, 0.7, 1.2, 1.25));
    seatY = 0.55; topY = 1.25;
  } else if (C === 'boiler') {
    const brass = 0xd9a441;
    const b = M.cyl(0.6, 0.6, 2.4, 12, brass, 0, 0.75, 0); b.rotation.x = Math.PI / 2; ch.add(b);
    const cap = M.sphere(0.59, 0xc28b2c, 0, 0.75, -1.2, 1); cap.scale.set(1, 1, 0.45); ch.add(cap);
    ch.add(M.cyl(0.16, 0.2, 0.8, 8, 0x3d3d44, 0, 1.4, -0.8));
    for (let i = 0; i < 8; i++) ch.add(M.sphere(0.05, 0x8a5a1a, Math.cos(i) * 0.61, 0.75 + Math.sin(i) * 0.3, -0.6 + (i % 4) * 0.4));
    ch.add(M.cyl(0.2, 0.2, 0.08, 10, 0xffffff, 0.45, 1.1, 0.6));
    seatY = 1.3; topY = 1.35;
  } else if (C === 'bed') {
    const iron = 0x2f3440;
    ch.add(M.box(1.6, 0.1, 2.6, iron, 0, 0.45, 0));
    ch.add(M.box(1.45, 0.22, 2.4, 0xf5f0e6, 0, 0.78, 0));
    ch.add(M.box(1.45, 0.05, 2.4, 0x7fb3e0, 0, 0.9, 0.1));
    for (let i = 0; i < 6; i++) ch.add(M.box(0.05, 0.9, 0.05, iron, -0.6 + i * 0.24, 1.1, 1.3));
    ch.add(M.box(1.6, 0.08, 0.08, iron, 0, 1.55, 1.3));
    // Molles visibles
    for (const [x, z] of [[-0.6, -1], [0.6, -1], [-0.6, 1], [0.6, 1], [0, 0]]) {
      for (let k = 0; k < 3; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 4, 8), M.mat(0x9aa3ad)); t.rotation.x = Math.PI / 2; t.position.set(x, 0.53 + k * 0.07, z); ch.add(t); }
    }
    seatY = 0.92; topY = 1.0;
  }

  // Rodes
  const wheels = [];
  const wheelDef = {
    barrow: { r: 0.34, w: 0.22, tyre: 0x2b2b30, hub: 0xffcf3a },
    scooter: { r: 0.2, w: 0.16, tyre: 0xff6fae, hub: 0xffd1e6 },
    bike: { r: 0.55, w: 0.08, tyre: 0x1e1e22, hub: 0xc9ced6 },
    oldcart: { r: 0.62, w: 0.16, tyre: 0x5a3a1a, hub: 0xd39a5a },
    mono: { r: 0.85, w: 0.2, tyre: 0x1e1e22, hub: 0xe8423f }
  }[W];
  const makeWheel = (x, z, d) => {
    const piv = new THREE.Group();
    piv.position.set(x, d.r, z);
    const spin = new THREE.Group(); piv.add(spin);
    const t = M.cyl(d.r, d.r, d.w, W === 'bike' || W === 'mono' ? 14 : 10, d.tyre); t.rotation.z = Math.PI / 2; spin.add(t);
    const h = M.cyl(d.r * 0.5, d.r * 0.5, d.w + 0.02, 8, d.hub); h.rotation.z = Math.PI / 2; spin.add(h);
    if (W === 'bike' || W === 'oldcart' || W === 'mono') {
      for (let i = 0; i < (W === 'oldcart' ? 6 : 8); i++) {
        const s = M.box(0.03, d.r * 1.9, W === 'oldcart' ? 0.08 : 0.02, W === 'oldcart' ? 0xd39a5a : 0xc9ced6);
        s.rotation.x = i / 8 * Math.PI; spin.add(s);
      }
    }
    body.parent.add(piv);
    wheels.push({ piv, spin, r: d.r });
  };
  if (W === 'mono') {
    makeWheel(0, 0, wheelDef);
    // Rodetes estabilitzadores petitones
    const sd = { r: 0.14, w: 0.08, tyre: 0x333333, hub: 0xffcf3a };
    makeWheel(-0.8, 1.1, sd); makeWheel(0.8, 1.1, sd);
  } else {
    const off = wheelDef.r > 0.5 ? 0.92 : 0.82;
    for (const [x, z] of [[-off, -0.85], [off, -0.85], [-off, 0.85], [off, 0.85]]) makeWheel(x, z, wheelDef);
  }
  const lift = Math.max(0, wheelDef.r - 0.34) * 0.9;
  body.position.y = lift;

  // Pilot: tronc, cap amb casc i bufanda
  const pilot = new THREE.Group();
  pilot.position.set(0, seatY, 0.25);
  body.add(pilot);
  const torso = new THREE.Group(); pilot.add(torso);
  torso.add(M.box(0.5, 0.6, 0.35, 0xefe6d2, 0, 0.3, 0));
  for (let i = 0; i < 4; i++) torso.add(M.box(0.04, 0.6, 0.36, 0xb7a58a, -0.18 + i * 0.12, 0.3, 0));
  const armL = M.box(0.12, 0.12, 0.55, 0xf2b98d, -0.3, 0.42, -0.25), armR = M.box(0.12, 0.12, 0.55, 0xf2b98d, 0.3, 0.42, -0.25);
  torso.add(armL, armR);
  const head = new THREE.Group(); head.position.set(0, 0.82, 0); torso.add(head);
  head.add(M.sphere(0.24, 0xf7c9a0, 0, 0, 0, 1));
  // Casc d'aviador de cuir amb ulleres i orelleres
  const helmet = M.sphere(0.27, 0x7a5230, 0, 0.06, 0.02, 1); helmet.scale.set(1, 0.85, 1.05); head.add(helmet);
  head.add(M.box(0.08, 0.26, 0.14, 0x6a4626, -0.25, -0.1, 0.02), M.box(0.08, 0.26, 0.14, 0x6a4626, 0.25, -0.1, 0.02));
  head.add(M.box(0.5, 0.05, 0.05, 0x3a2a1e, 0, 0.14, -0.22));
  const gl = M.cyl(0.08, 0.08, 0.06, 8, 0x9fd7f0, -0.1, 0.15, -0.26), gr = M.cyl(0.08, 0.08, 0.06, 8, 0x9fd7f0, 0.1, 0.15, -0.26);
  gl.rotation.x = gr.rotation.x = Math.PI / 2; head.add(gl, gr);
  head.add(M.box(0.06, 0.06, 0.02, 0x222222, -0.09, -0.02, -0.235), M.box(0.06, 0.06, 0.02, 0x222222, 0.09, -0.02, -0.235));
  const scarf = [];
  let prev = torso;
  for (let i = 0; i < 5; i++) {
    const seg = M.box(0.14, 0.05, 0.22, [0xe8423f, 0xff8a2a, 0xffcf3a, 0x3fb26b, 0x2f7fd8][i], 0, i === 0 ? 0.62 : 0, i === 0 ? 0.2 : 0.2);
    prev.add(seg); scarf.push(seg); prev = seg;
  }

  // Gadget al darrere
  const gadget = new THREE.Group();
  gadget.position.set(0, topY, 1.15);
  body.add(gadget);
  const gfx = {};
  if (G === 'flag') {
    gadget.add(M.cyl(0.03, 0.03, 1.4, 5, 0x8d5a2b, 0, 0.7, 0));
    const fl = new THREE.Group(); fl.position.set(0, 1.25, 0); gadget.add(fl);
    const cols = [0xe8423f, 0xffcf3a, 0x2f7fd8, 0x3fb26b];
    for (let i = 0; i < 4; i++) { const p = M.cone(0.12, 0.3, 3, cols[i], 0, -i * 0.02, 0.15 + i * 0.25); p.rotation.x = Math.PI; fl.add(p); }
    gfx.flag = fl;
  } else if (G === 'extinguisher') {
    const e = M.cyl(0.16, 0.16, 0.7, 8, 0xd62828, 0, 0.1, 0.1); e.rotation.x = Math.PI / 2; gadget.add(e);
    gadget.add(M.cyl(0.06, 0.1, 0.2, 6, 0x222222, 0, 0.1, 0.55));
  } else if (G === 'horn') {
    gadget.add(M.sphere(0.18, 0xe8423f, 0, 0.25, -0.1));
    const c = M.cone(0.25, 0.6, 8, 0xffcf3a, 0, 0.25, 0.25); c.rotation.x = -Math.PI / 2; gadget.add(c);
  } else if (G === 'fan') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 4, 12), M.mat(0x6c737c)); ring.position.set(0, 0.45, 0); gadget.add(ring);
    const blades = new THREE.Group(); blades.position.set(0, 0.45, 0); gadget.add(blades);
    for (let i = 0; i < 4; i++) { const b = M.box(0.12, 0.4, 0.03, 0xc9ced6, 0, 0.18, 0); const g2 = new THREE.Group(); g2.rotation.z = i * Math.PI / 2; g2.add(b); blades.add(g2); }
    gadget.add(M.box(0.1, 0.5, 0.1, 0x6c737c, 0, 0.0, 0));
    gfx.blades = blades;
  } else if (G === 'bell') {
    gadget.add(M.box(0.06, 0.8, 0.06, 0x5a3a1a, -0.35, 0.4, 0), M.box(0.06, 0.8, 0.06, 0x5a3a1a, 0.35, 0.4, 0), M.box(0.8, 0.08, 0.08, 0x5a3a1a, 0, 0.8, 0));
    const bell = new THREE.Group(); bell.position.set(0, 0.78, 0); gadget.add(bell);
    const b = M.cyl(0.12, 0.3, 0.4, 10, 0xb87333, 0, -0.22, 0); bell.add(b);
    gfx.bell = bell;
  }

  // Ombra (disc)
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.5, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.scale.set(0.75, 1.1, 1);
  root.add(shadow);

  if (ghost) {
    root.traverse((o) => {
      if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.32, depthWrite: false }); }
    });
    shadow.visible = false;
  }
  return { root, body, wheels, pilot: { group: pilot, torso, head, scarf, armL, armR }, gadget, gfx, shadow, topY };
}

// ---------- Obstacles ----------
function buildObstacle(type) {
  const g = new THREE.Group();
  const add = (m) => (g.add(m), m);
  switch (type) {
    case 'parasol': {
      // Para-sol tombat a terra
      const top = new THREE.Group(); top.position.set(-0.3, 0.75, 0); top.rotation.z = 1.25; g.add(top);
      top.add(M.cone(1.0, 0.45, 8, 0xe8423f, 0, 0, 0));
      const w = M.cone(0.62, 0.29, 8, 0xffffff, 0, 0.09, 0); top.add(w);
      top.add(M.cone(0.3, 0.16, 8, 0xe8423f, 0, 0.17, 0));
      const pole = add(M.cyl(0.04, 0.04, 1.8, 5, 0xdddddd, 0.55, 0.45, 0)); pole.rotation.z = 1.25;
      break;
    }
    case 'lounger': {
      add(M.box(0.9, 0.08, 1.4, 0x3fb26b, 0, 0.35, 0.2));
      const back = add(M.box(0.9, 0.08, 0.8, 0xffffff, 0, 0.6, -0.65)); back.rotation.x = -0.7;
      for (let i = 0; i < 3; i++) add(M.box(0.92, 0.09, 0.12, 0x2f7fd8, 0, 0.36, -0.2 + i * 0.4));
      add(M.box(0.05, 0.35, 0.05, 0xdddddd, -0.4, 0.17, 0.8)); add(M.box(0.05, 0.35, 0.05, 0xdddddd, 0.4, 0.17, 0.8));
      break;
    }
    case 'icetruck': {
      add(M.box(2.1, 1.7, 3.0, 0xffd1e6, 0, 1.25, 0.5));
      add(M.box(2.1, 1.2, 1.2, 0xff6fae, 0, 1.0, -1.5));
      add(M.box(1.9, 0.6, 0.05, 0x9fd7f0, 0, 1.3, -2.12));
      add(M.box(2.12, 0.25, 3.0, 0x7fd8c8, 0, 1.6, 0.5));
      const cone = add(M.cone(0.35, 0.9, 6, 0xf0c27b, 0, 2.5, 0.5)); cone.rotation.x = Math.PI;
      add(M.sphere(0.42, 0xff9ec8, 0, 3.05, 0.5, 1));
      for (const [x, z] of [[-1, -1.4], [1, -1.4], [-1, 1.4], [1, 1.4]]) { const w = add(M.cyl(0.4, 0.4, 0.3, 8, 0x222222, x, 0.4, z)); w.rotation.z = Math.PI / 2; }
      break;
    }
    case 'log': {
      const l = add(M.cyl(0.42, 0.45, 5.0, 8, 0x6b4a2a, 0, 0.42, 0)); l.rotation.z = Math.PI / 2;
      const e1 = add(M.cyl(0.36, 0.36, 0.05, 8, 0xd8b07a, -2.5, 0.42, 0)); e1.rotation.z = Math.PI / 2;
      const e2 = add(M.cyl(0.36, 0.36, 0.05, 8, 0xd8b07a, 2.5, 0.42, 0)); e2.rotation.z = Math.PI / 2;
      add(M.box(0.6, 0.15, 0.15, 0x3fb26b, 0.8, 0.85, 0));
      break;
    }
    case 'pinecone': {
      for (let i = 0; i < 5; i++) add(M.cone(0.6 - i * 0.1, 0.4, 7, i % 2 ? 0x8d5a2b : 0x6b4a2a, 0, 0.25 + i * 0.28, 0)).rotation.x = Math.PI;
      add(M.cone(0.25, 0.4, 6, 0x5a3a1a, 0, 1.7, 0));
      break;
    }
    case 'mud': {
      const m = new THREE.Mesh(new THREE.CircleGeometry(1, 10), M.mat(0x5a3a1a));
      m.rotation.x = -Math.PI / 2; m.scale.set(1.6, 2.2, 1); m.position.y = 0.03; g.add(m);
      const m2 = new THREE.Mesh(new THREE.CircleGeometry(0.4, 8), M.mat(0x8a6a4a)); m2.rotation.x = -Math.PI / 2; m2.position.set(0.4, 0.04, 0.3); g.add(m2);
      break;
    }
    case 'boar': {
      add(M.box(0.7, 0.6, 1.2, 0x4a3426, 0, 0.6, 0));
      add(M.box(0.5, 0.45, 0.45, 0x3a2a1e, 0, 0.65, -0.75));
      add(M.box(0.25, 0.18, 0.15, 0xd8a090, 0, 0.55, -1.02));
      add(M.box(0.05, 0.15, 0.05, 0xffffff, -0.15, 0.5, -0.98)); add(M.box(0.05, 0.15, 0.05, 0xffffff, 0.15, 0.5, -0.98));
      add(M.box(0.1, 0.3, 0.6, 0x2a1e15, 0, 0.95, 0));
      for (const [x, z] of [[-0.25, -0.4], [0.25, -0.4], [-0.25, 0.4], [0.25, 0.4]]) add(M.box(0.14, 0.4, 0.14, 0x2a1e15, x, 0.2, z));
      g.rotation.y = Math.PI / 2;
      break;
    }
    case 'drinks': {
      const cols = [0xe8423f, 0x2f7fd8, 0xffcf3a];
      for (let i = 0; i < 3; i++) {
        add(M.box(0.7, 0.4, 0.5, cols[i], (i % 2) * 0.6 - 0.3, 0.2 + Math.floor(i / 2) * 0.42, 0));
        for (let k = 0; k < 3; k++) add(M.cyl(0.06, 0.06, 0.25, 5, 0x3fb26b, (i % 2) * 0.6 - 0.5 + k * 0.2, 0.5 + Math.floor(i / 2) * 0.42, 0));
      }
      break;
    }
    case 'hay': {
      add(M.box(1.5, 0.8, 1.0, 0xe2bf66, 0, 0.4, 0));
      add(M.box(1.52, 0.1, 1.02, 0xc9a24a, 0, 0.62, 0));
      add(M.box(0.05, 0.82, 1.04, 0x7a5a2a, -0.4, 0.4, 0)); add(M.box(0.05, 0.82, 1.04, 0x7a5a2a, 0.4, 0.4, 0));
      break;
    }
    case 'giant': {
      // Capgròs: cap enorme sobre un cos petit
      add(M.cone(0.6, 1.4, 8, 0x2f7fd8, 0, 0.7, 0));
      add(M.sphere(0.85, 0xf7c9a0, 0, 2.1, 0, 1));
      add(M.sphere(0.88, 0x3a2a1e, 0, 2.4, 0.15, 1)).scale.set(1, 0.6, 1);
      add(M.sphere(0.12, 0x222222, -0.28, 2.2, -0.78)); add(M.sphere(0.12, 0x222222, 0.28, 2.2, -0.78));
      add(M.box(0.5, 0.08, 0.06, 0xc8202a, 0, 1.85, -0.8));
      add(M.sphere(0.13, 0xff8080, 0, 2.05, -0.86));
      break;
    }
    case 'crowd': {
      const cols = [0xe8423f, 0x3fb26b, 0xff8a2a, 0x9b59d0];
      for (let i = 0; i < 4; i++) {
        const x = -0.9 + i * 0.6;
        add(M.box(0.38, 0.8, 0.3, cols[i], x, 0.6, (i % 2) * 0.2));
        add(M.sphere(0.2, 0xf2c19a, x, 1.2, (i % 2) * 0.2));
      }
      break;
    }
    case 'pothole': {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.8, 7), M.mat(0x26262b));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.025; g.add(m);
      const r = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.95, 7), M.mat(0x6b6b70)); r.rotation.x = -Math.PI / 2; r.position.y = 0.02; g.add(r);
      break;
    }
    case 'ramp': {
      const shape = new THREE.Shape();
      shape.moveTo(-1.6, 0); shape.lineTo(1.6, 0); shape.lineTo(-1.6, 0.9); shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 3.4, bevelEnabled: false });
      const m = new THREE.Mesh(geo, M.mat(0xd39a5a));
      m.rotation.y = -Math.PI / 2; m.position.set(1.7, 0, 0); // la part baixa mira cap al jugador
      g.add(m);
      for (let i = 0; i < 4; i++) { const s = M.box(3.42, 0.03, 0.08, 0x8d5a2b, 0, 0.12 + i * 0.22, 1.2 - i * 0.78); s.rotation.x = 0.27; g.add(s); }
      add(M.box(3.4, 0.1, 0.12, 0xffcf3a, 0, 0.9, -1.6));
      break;
    }
  }
  return g;
}

// ---------- Recollibles ----------
function buildBolt() {
  const g = new THREE.Group();
  const head = M.cyl(0.32, 0.32, 0.16, 6, 0xffc83a); head.rotation.x = Math.PI / 2; g.add(head);
  const sh = M.cyl(0.13, 0.13, 0.4, 6, 0xe0a820, 0, 0, 0.25); sh.rotation.x = Math.PI / 2; g.add(sh);
  return g;
}
function buildWrench() {
  const g = new THREE.Group();
  const col = 0xd7dde5;
  g.add(M.box(0.16, 1.0, 0.1, col, 0, 0, 0));
  const j1 = M.box(0.14, 0.3, 0.1, col, -0.17, 0.55, 0); j1.rotation.z = 0.4; g.add(j1);
  const j2 = M.box(0.14, 0.3, 0.1, col, 0.17, 0.55, 0); j2.rotation.z = -0.4; g.add(j2);
  g.add(M.box(0.1, 0.4, 0.12, 0xe8423f, 0, -0.35, 0));
  // Halo verd per distingir-la
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 4, 16), new THREE.MeshBasicMaterial({ color: 0x5dff9a }));
  g.add(ring);
  return g;
}

// Arc de medalla que travessa la carretera, amb pancarta pintada
function buildArch(label, color, finish) {
  const g = new THREE.Group();
  const span = TUNING.roadHalf + 1.4;
  for (const x of [-span, span]) {
    g.add(M.cyl(0.18, 0.22, 6.2, 12, 0x8d5a2b, x, 3.1, 0));
    g.add(M.sphere(0.32, color, x, 6.4, 0));
  }
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128;
  const x = cv.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, 1024, 128);
  if (finish) for (let i = 0; i < 64; i++) for (let j = 0; j < 8; j++) { if ((i + j) % 2) { x.fillStyle = '#2a1a12'; x.fillRect(i * 16, j * 16, 16, 16); } }
  if (finish) { x.fillStyle = '#fff4dd'; x.fillRect(240, 18, 544, 92); x.strokeStyle = '#c8202a'; x.lineWidth = 6; x.strokeRect(240, 18, 544, 92); }
  x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 108, 1024, 20);
  for (let i = 0; i < 32; i++) { x.fillStyle = i % 2 ? '#2a1a12' : '#fff4dd'; x.fillRect(i * 32, 0, 32, 10); }
  x.fillStyle = finish ? '#c8202a' : '#2a1a12'; x.font = 'bold 72px "Lilita One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(label, 512, 66);
  const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(span * 2, 1.4), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  ban.position.set(0, 5.4, 0); g.add(ban);
  // Banderoles sota la pancarta
  const cols = [0xe8423f, 0xffcf3a, 0x2f7fd8, 0x3fb26b, 0xff8a2a];
  for (let i = 0; i < 14; i++) { const f = M.cone(0.25, 0.5, 3, cols[i % 5], -span + 0.6 + i * (span * 2 - 1.2) / 13, 4.45, 0); f.rotation.x = Math.PI; f.scale.z = 0.3; g.add(f); }
  return g;
}
