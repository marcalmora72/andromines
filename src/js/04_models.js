// ===== Models low-poly procedurals (Three.js) =====
// Cada model es construeix amb peces simples (caixes arrodonides, tornejats, tors…)
// i les parts estàtiques es fusionen en una sola malla amb colors de vèrtex
// (més detall sense multiplicar les crides de dibuix).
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
    // Les peces petites fan servir menys segments (no es nota i estalvia triangles)
    const big = Math.max(w, h, d) >= 0.6, seg = big ? 3 : 1;
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - r * 2), bevelEnabled: true, bevelSegments: seg, steps: 1, bevelSize: r - e, bevelThickness: r, curveSegments: seg });
    g.center();
    return (this.geo[key] = g);
  },
  mesh(geo, color, x, y, z) {
    const m = new THREE.Mesh(geo, this.mat(color));
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  },
  box(w, h, d, color, x, y, z) {
    const mn = Math.min(w, h, d);
    const geo = mn >= 0.3 ? this.rgeo(w, h, d, Math.min(0.28, mn * 0.18)) : new THREE.BoxGeometry(w, h, d);
    return this.mesh(geo, color, x, y, z);
  },
  // Caixa arrodonida amb radi explícit (per a peces petites que també volem toves)
  rbox(w, h, d, r, color, x, y, z) {
    return this.mesh(this.rgeo(w, h, d, Math.min(r, Math.min(w, h, d) * 0.49)), color, x, y, z);
  },
  cyl(rt, rb, h, seg, color, x, y, z) {
    return this.mesh(new THREE.CylinderGeometry(rt, rb, h, seg >= 8 ? Math.max(seg, 18) : seg), color, x, y, z);
  },
  sphere(r, color, x, y, z, detail) {
    return this.mesh(new THREE.IcosahedronGeometry(r, Math.max(2, detail || 0)), color, x, y, z);
  },
  cone(r, h, seg, color, x, y, z) {
    return this.mesh(new THREE.ConeGeometry(r, h, seg >= 7 ? Math.max(seg, 12) : seg), color, x, y, z);
  },
  // Tornejat: perfil [[radi, alçada], ...] que gira al voltant de l'eix Y
  lathe(pts, seg, color, x, y, z, phiStart, phiLen, flat) {
    let g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(Math.max(0.0001, p[0]), p[1])), seg || 16, phiStart || 0, phiLen || Math.PI * 2);
    if (flat) { g = g.toNonIndexed(); g.computeVertexNormals(); } // cares planes (peces facetades)
    return this.mesh(g, color, x, y, z);
  },
  torus(R, r, color, x, y, z, rs, ts, arc) {
    return this.mesh(new THREE.TorusGeometry(R, r, rs || 8, ts || 20, arc || Math.PI * 2), color, x, y, z);
  },
  // Taca plana irregular a terra (fang, clots)
  blob(rx, rz, color, y, seed, rough, x, z) {
    const rnd = seeded(seed), s = new THREE.Shape(), n = 22;
    for (let i = 0; i <= n; i++) {
      const a = (i % n) / n * Math.PI * 2, k = 1 - (rough || 0.25) * rnd();
      const px = Math.cos(a) * rx * k, pz = Math.sin(a) * rz * k;
      i ? s.lineTo(px, pz) : s.moveTo(px, pz);
    }
    const m = this.mesh(new THREE.ShapeGeometry(s), color, x || 0, y, z || 0);
    m.rotation.x = -Math.PI / 2; // la cara mira amunt
    return m;
  }
};

// Fusiona malles en una sola geometria amb colors de vèrtex (1 draw call)
function mergeColored(root) {
  root.updateMatrixWorld(true);
  const pos = [], col = [], nor = [];
  const c = new THREE.Color();
  const nm = new THREE.Matrix3();
  root.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(o.matrixWorld);
    // Si l'escala és negativa (mirall), cal girar l'ordre dels triangles
    const flip = o.matrixWorld.determinant() < 0;
    c.copy(o.material.color);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 9) {
      const order = flip ? [0, 6, 3] : [0, 3, 6];
      for (const k of order) {
        pos.push(p[i + k], p[i + k + 1], p[i + k + 2]); nor.push(n[i + k], n[i + k + 1], n[i + k + 2]);
        col.push(c.r, c.g, c.b);
      }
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
const VCOLOR_SHINY = () => M.cache.__vcs || (M.cache.__vcs = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x8a7a55 }));
// Fusiona un grup de peces estàtiques en una sola malla
function bake(group, mat) {
  return new THREE.Mesh(mergeColored(group), mat || VCOLOR_MAT());
}
// Crea un grup, hi deixa afegir peces i el retorna fusionat
function baked(fill, mat) {
  const g = new THREE.Group();
  fill((m) => (g.add(m), m), g);
  return bake(g, mat);
}

// ---------- Rodes ----------
const WHEEL_DEF = {
  barrow: { r: 0.34, w: 0.22, tyre: 0x2b2b30, hub: 0xffcf3a },
  scooter: { r: 0.2, w: 0.16, tyre: 0xff6fae, hub: 0xffd1e6 },
  bike: { r: 0.55, w: 0.08, tyre: 0x1e1e22, hub: 0xc9ced6 },
  oldcart: { r: 0.62, w: 0.16, tyre: 0x5a3a1a, hub: 0xd39a5a },
  mono: { r: 0.85, w: 0.2, tyre: 0x1e1e22, hub: 0xe8423f }
};
// Contingut d'una roda (eix X), centrat a l'origen
function buildWheelMesh(type, d) {
  return baked((add) => {
    const ax = (m) => { m.rotation.y = Math.PI / 2; return add(m); };       // tors/discos: eix Z → X
    const axc = (m) => { m.rotation.z = Math.PI / 2; return add(m); };      // cilindres: eix Y → X
    if (type === 'bike' || type === 'mono') {
      const tube = type === 'bike' ? 0.045 : 0.07;
      ax(M.torus(d.r - tube, tube, d.tyre, 0, 0, 0, 8, 32));
      ax(M.torus(d.r - tube * 2.2, tube * 0.45, 0xc9ced6, 0, 0, 0, 6, 32));          // llanta
      axc(M.cyl(0.07, 0.07, d.w + 0.1, 12, d.hub));                                   // boixa
      const n = type === 'bike' ? 16 : 12;
      for (let i = 0; i < n; i++) {                                                  // radis creuats
        const s = M.cyl(0.008, 0.008, (d.r - tube * 2.2) * 2, 4, 0xdfe3e8);
        s.rotation.x = i / n * Math.PI; s.position.x = (i % 2 ? 1 : -1) * 0.025; add(s);
      }
      if (type === 'mono') { axc(M.cyl(0.03, 0.03, 0.5, 6, 0x6c737c)); for (const sx of [-0.25, 0.25]) add(M.rbox(0.06, 0.04, 0.22, 0.02, 0x222222, sx, 0, 0)); }
    } else if (type === 'oldcart') {
      ax(M.torus(d.r - 0.05, 0.05, 0x3d3d44, 0, 0, 0, 6, 28));                       // cèrcol de ferro
      ax(M.torus(d.r - 0.11, 0.06, d.tyre, 0, 0, 0, 6, 28));                         // camí de fusta
      axc(M.cyl(0.13, 0.15, d.w + 0.14, 12, d.hub));
      axc(M.cyl(0.07, 0.07, d.w + 0.22, 8, 0x3d3d44));
      for (let i = 0; i < 10; i++) {
        const s = M.cyl(0.03, 0.045, d.r - 0.12, 6, d.hub);
        const piv = new THREE.Group(); piv.rotation.x = i / 10 * Math.PI * 2;
        s.position.y = (d.r - 0.12) / 2 + 0.06; piv.add(s); add(piv);
      }
    } else {
      // Pneumàtic gruixut amb dibuix i llanta de color
      const tube = Math.min(d.w * 0.5, d.r * 0.32);
      ax(M.torus(d.r - tube, tube, d.tyre, 0, 0, 0, 10, 24));
      const n = type === 'scooter' ? 10 : 14;
      for (let i = 0; i < n; i++) {
        const b = M.box(d.w * 0.8, 0.035, 0.05, d.tyre);
        const piv = new THREE.Group(); piv.rotation.x = i / n * Math.PI * 2; b.position.y = d.r - 0.01; piv.add(b); add(piv);
      }
      axc(M.cyl(d.r - tube * 1.6, d.r - tube * 1.6, d.w * 0.7, 16, d.hub));
      axc(M.cyl(d.r * 0.22, d.r * 0.22, d.w * 0.95, 10, 0xc9ced6));
      for (let i = 0; i < 5; i++) {                                                    // femelles
        const a = i / 5 * Math.PI * 2, rr = d.r * 0.36;
        for (const sx of [-1, 1]) add(M.sphere(d.r * 0.05, 0x9aa3ad, sx * d.w * 0.36, Math.cos(a) * rr, Math.sin(a) * rr, 0));
      }
    }
  });
}

// ---------- Xassissos (sempre fusionats en una malla) ----------
const CHASSIS = {
  crate(add) {
    const wood = 0xd9a565, woodL = 0xe6b97c, woodD = 0x8d5a2b;
    add(M.rbox(1.5, 0.08, 2.4, 0.03, woodD, 0, 0.42, 0));
    for (let i = 0; i < 3; i++) {
      const y = 0.53 + i * 0.19, c = i % 2 ? woodL : wood;
      add(M.rbox(0.07, 0.14, 2.3, 0.025, c, -0.72, y, 0)); add(M.rbox(0.07, 0.14, 2.3, 0.025, c, 0.72, y, 0));
      add(M.rbox(1.38, 0.14, 0.07, 0.025, c, 0, y, -1.16)); add(M.rbox(1.38, 0.14, 0.07, 0.025, c, 0, y, 1.16));
    }
    for (const [x, z] of [[-0.72, -1.16], [0.72, -1.16], [-0.72, 1.16], [0.72, 1.16]]) add(M.rbox(0.13, 0.66, 0.13, 0.03, woodD, x, 0.72, z));
    // Nanses retallades als extrems
    for (const z of [-1.2, 1.2]) add(M.rbox(0.4, 0.07, 0.02, 0.02, 0x3a2414, 0, 0.91, z));
    // Etiqueta de taronges pintada al costat
    for (const sx of [-1, 1]) {
      add(M.box(0.015, 0.3, 0.7, 0x2f7fd8, sx * 0.765, 0.72, 0.2));
      const o = add(M.cyl(0.1, 0.1, 0.02, 12, 0xff8a2a, sx * 0.775, 0.72, 0.2)); o.rotation.z = Math.PI / 2;
      add(M.box(0.02, 0.05, 0.08, 0x3fb26b, sx * 0.775, 0.84, 0.24));
    }
    // Taronges que van de passatgeres
    for (const [x, y, z] of [[0.42, 0.6, 0.85], [0.58, 0.6, 0.62], [0.3, 0.6, 0.6], [0.47, 0.8, 0.7]]) {
      add(M.sphere(0.13, 0xff8a2a, x, y, z, 1));
      add(M.rbox(0.06, 0.015, 0.1, 0.007, 0x3fb26b, x + 0.03, y + 0.13, z)).rotation.z = 0.4;
    }
  },
  barrel(add) {
    // Dogues alternades amb panxa, cèrcols de ferro i aixeta
    const L = 1.25, prof = [];
    for (let i = 0; i <= 8; i++) { const t = -1 + i / 4; prof.push([0.6 + 0.13 * Math.cos(t * Math.PI / 2), t * L]); }
    const grp = new THREE.Group(); grp.rotation.x = Math.PI / 2; grp.position.y = 0.78; add(grp);
    const n = 14;
    for (let i = 0; i < n; i++) grp.add(M.lathe(prof, 2, i % 2 ? 0x9a4e1e : 0x8a4418, 0, 0, 0, i / n * Math.PI * 2, Math.PI * 2 / n * 0.97));
    for (const sy of [-1, 1]) {
      grp.add(M.cyl(0.6, 0.6, 0.04, 18, 0x6e3412, 0, sy * (L - 0.05), 0));
      grp.add(M.torus(0.6, 0.035, 0x5a3010, 0, sy * (L - 0.02), 0, 6, 24)).rotation.x = Math.PI / 2;
    }
    for (const t of [-0.82, -0.55, 0.55, 0.82]) {
      const r = 0.6 + 0.13 * Math.cos(t * Math.PI / 2) + 0.012;
      grp.add(M.torus(r, 0.03, 0x3d3d44, 0, t * L, 0, 6, 28)).rotation.x = Math.PI / 2;
    }
    // Aixeta de llautó a la tapa davantera
    const tap = add(M.cyl(0.05, 0.05, 0.18, 8, 0xd4a017, 0, 0.55, -1.32)); tap.rotation.x = Math.PI / 2;
    add(M.cyl(0.03, 0.05, 0.12, 8, 0xd4a017, 0, 0.49, -1.4));
    add(M.rbox(0.14, 0.03, 0.04, 0.015, 0xd4a017, 0, 0.62, -1.38));
    // Seient: coixí vermell lligat
    add(M.rbox(0.8, 0.14, 0.9, 0.06, 0xb8322f, 0, 1.47, 0.2));
    for (const z of [-0.05, 0.45]) add(M.rbox(0.82, 0.03, 0.05, 0.012, 0xefe6d2, 0, 1.53, z));
  },
  tub(add) {
    // Banyera amb potes de lleó, aixetes i un ànec de goma
    add(M.rbox(1.6, 0.62, 2.6, 0.26, 0xeef1f4, 0, 0.75, 0));
    add(M.rbox(1.72, 0.12, 2.72, 0.06, 0xffffff, 0, 1.08, 0));
    add(M.rbox(1.36, 0.04, 2.34, 0.02, 0x9fd7f0, 0, 1.12, 0));
    add(M.rbox(1.2, 0.02, 1.4, 0.01, 0xbde6f7, 0.05, 1.14, -0.2)); // reflex de l'aigua
    for (const [x, z] of [[-0.6, -1], [0.6, -1], [-0.6, 1], [0.6, 1]]) {
      add(M.cone(0.1, 0.22, 8, 0xd4a017, x, 0.48, z));
      add(M.sphere(0.11, 0xd4a017, x, 0.38, z, 1)).scale.set(1, 0.7, 1.2);
    }
    // Aixetes al darrere
    add(M.cyl(0.05, 0.05, 0.3, 8, 0xc0c0c0, 0, 1.25, 1.22));
    const sp = add(M.cyl(0.035, 0.035, 0.25, 8, 0xc0c0c0, 0, 1.38, 1.12)); sp.rotation.x = Math.PI / 2;
    for (const sx of [-0.22, 0.22]) {
      add(M.cyl(0.03, 0.03, 0.15, 6, 0xc0c0c0, sx, 1.2, 1.22));
      add(M.rbox(0.16, 0.03, 0.04, 0.012, sx < 0 ? 0xe8423f : 0x2f7fd8, sx, 1.29, 1.22));
      add(M.rbox(0.04, 0.03, 0.16, 0.012, sx < 0 ? 0xe8423f : 0x2f7fd8, sx, 1.29, 1.22));
    }
    // Ànec de goma
    add(M.sphere(0.13, 0xffd21f, 0.45, 1.2, -0.8, 1)).scale.set(1, 0.8, 1.25);
    add(M.sphere(0.08, 0xffd21f, 0.45, 1.34, -0.92, 1));
    add(M.cone(0.04, 0.08, 6, 0xff8a2a, 0.45, 1.33, -1.02)).rotation.x = -Math.PI / 2;
    add(M.sphere(0.015, 0x111111, 0.41, 1.37, -0.98, 0)); add(M.sphere(0.015, 0x111111, 0.49, 1.37, -0.98, 0));
  },
  cart(add) {
    // Carro de supermercat: cistella de reixeta més ampla a dalt
    const steel = 0xc9ced6, red = 0xe8423f;
    const side = (sx) => {
      for (let i = 0; i < 9; i++) { const z = -1.1 + i * 0.275; add(M.cyl(0.018, 0.018, 0.75, 4, steel, sx * 0.69, 0.85, z)).rotation.z = sx * 0.06; }
      for (const y of [0.5, 0.68, 0.86, 1.04, 1.22]) { const b = add(M.cyl(0.02, 0.02, 2.3, 4, steel, sx * (0.67 + (y - 0.5) * 0.06), y, 0)); b.rotation.x = Math.PI / 2; }
    };
    side(-1); side(1);
    for (const z of [-1.15, 1.15]) {
      for (const y of [0.5, 0.68, 0.86, 1.04, 1.22]) { const b = add(M.cyl(0.02, 0.02, 1.4 + (y - 0.5) * 0.12, 4, steel, 0, y, z)); b.rotation.z = Math.PI / 2; }
      for (let i = 0; i < 6; i++) add(M.cyl(0.018, 0.018, 0.75, 4, steel, -0.6 + i * 0.24, 0.85, z));
    }
    for (let i = 0; i < 6; i++) { const b = add(M.cyl(0.02, 0.02, 2.3, 4, steel, -0.6 + i * 0.24, 0.48, 0)); b.rotation.x = Math.PI / 2; }
    add(M.rbox(1.4, 0.04, 2.3, 0.02, 0x9aa3ad, 0, 0.46, 0));
    // Cantoneres de plàstic vermell i nansa
    for (const [x, z] of [[-0.7, -1.15], [0.7, -1.15]]) add(M.rbox(0.12, 0.3, 0.12, 0.05, red, x, 1.1, z));
    for (const sx of [-0.7, 0.7]) { const p = add(M.cyl(0.03, 0.03, 0.45, 8, steel, sx, 1.35, 1.25)); p.rotation.x = -0.35; }
    const h = add(M.cyl(0.07, 0.07, 1.55, 14, red, 0, 1.55, 1.33)); h.rotation.z = Math.PI / 2;
    // Cadireta plegable per a criatures
    add(M.rbox(1.2, 0.5, 0.04, 0.02, 0x9aa3ad, 0, 0.95, 1.05)).rotation.x = 0.15;
  },
  boiler(add) {
    // Caldera de llautó: cos tornejat, reblons, xemeneia, manòmetre i vàlvula
    const brass = 0xd9a441, brassD = 0xb8862a, iron = 0x3d3d44;
    const grp = new THREE.Group(); grp.rotation.x = Math.PI / 2; grp.position.y = 0.75; add(grp);
    const prof = [[0, -1.38], [0.3, -1.33], [0.5, -1.22], [0.6, -1.05], [0.6, 1.1], [0.62, 1.12], [0.62, 1.2], [0, 1.2]];
    grp.add(M.lathe(prof, 20, brass));
    for (const y of [-0.9, -0.2, 0.5, 1.1]) {
      grp.add(M.torus(0.605, 0.025, brassD, 0, y, 0, 6, 28)).rotation.x = Math.PI / 2;
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; grp.add(M.sphere(0.028, 0x8a5a1a, Math.cos(a) * 0.62, y + 0.05, Math.sin(a) * 0.62, 0)); }
    }
    // Xemeneia amb boca acampanada
    add(M.lathe([[0.15, 0], [0.15, 0.7], [0.24, 0.85], [0.26, 0.9], [0.2, 0.9], [0.12, 0.75], [0, 0.75]], 16, iron, 0, 1.25, -0.8));
    add(M.torus(0.16, 0.03, brassD, 0, 1.4, -0.8, 6, 18)).rotation.x = Math.PI / 2;
    // Manòmetre
    const g = add(M.cyl(0.2, 0.2, 0.06, 18, 0xffffff, 0.48, 1.12, 0.55)); g.rotation.z = -0.7;
    add(M.torus(0.2, 0.03, brassD, 0.48, 1.12, 0.55, 6, 20)).rotation.set(0, Math.PI / 2, -0.7 + Math.PI / 2);
    const nd = add(M.box(0.015, 0.14, 0.02, 0xc8202a, 0.51, 1.15, 0.53)); nd.rotation.set(0, 0, -0.7 + 0.8);
    // Vàlvula amb volant vermell
    add(M.cyl(0.04, 0.04, 0.3, 8, iron, -0.35, 1.25, 0.3));
    add(M.torus(0.13, 0.025, 0xe8423f, -0.35, 1.42, 0.3, 6, 16)).rotation.x = Math.PI / 2;
    // Bressol de ferro
    for (const z of [-0.8, 0.8]) add(M.rbox(1.0, 0.18, 0.14, 0.05, iron, 0, 0.18, z));
    // Seient de cuir a sobre
    add(M.rbox(0.75, 0.12, 0.8, 0.05, 0x6e3412, 0, 1.36, 0.25));
  },
  bed(add) {
    // Llit de ferro amb barrots i poms de llautó, matalàs ratllat, coixí i manta
    const iron = 0x2f3440, brass = 0xd4a017;
    add(M.rbox(1.6, 0.1, 2.6, 0.04, iron, 0, 0.45, 0));
    add(M.rbox(1.46, 0.22, 2.42, 0.09, 0xf5f0e6, 0, 0.62, 0));
    for (let i = 0; i < 7; i++) add(M.box(0.04, 0.225, 2.425, 0xb9c9dd, -0.6 + i * 0.2, 0.62, 0));
    add(M.rbox(1.5, 0.08, 1.7, 0.04, 0x7fb3e0, 0, 0.76, 0.35));
    add(M.rbox(1.5, 0.12, 0.3, 0.05, 0xf5f0e6, 0, 0.78, -0.45)); // gira de la manta
    add(M.rbox(1.0, 0.18, 0.45, 0.08, 0xffffff, 0, 0.82, -0.95)); // coixí
    const board = (z, h) => {
      for (const sx of [-0.78, 0.78]) { add(M.cyl(0.05, 0.05, h, 10, iron, sx, 0.45 + h / 2, z)); add(M.sphere(0.08, brass, sx, 0.45 + h + 0.04, z, 1)); }
      const top = add(M.cyl(0.035, 0.035, 1.56, 10, iron, 0, 0.45 + h - 0.08, z)); top.rotation.z = Math.PI / 2;
      for (let i = 0; i < 6; i++) add(M.cyl(0.02, 0.02, h - 0.2, 6, iron, -0.55 + i * 0.22, 0.45 + (h - 0.08) / 2 + 0.05, z));
    };
    board(1.3, 1.1); board(-1.3, 0.65);
    // Molles visibles
    for (const [x, z] of [[-0.6, -1], [0.6, -1], [-0.6, 1], [0.6, 1], [0, 0]]) {
      for (let k = 0; k < 3; k++) add(M.torus(0.11, 0.02, 0x9aa3ad, x, 0.39 - k * 0.06, z, 4, 10)).rotation.x = Math.PI / 2;
    }
  }
};
const CHASSIS_SEAT = { crate: [0.5, 0.95], barrel: [1.52, 1.5], tub: [0.75, 1.1], cart: [0.55, 1.25], boiler: [1.4, 1.35], bed: [0.88, 1.0] };

// ---------- Andròmina ----------
// Retorna {root, body, wheels[], pilot{}, gadget{}, fx{}}
function buildAndromina(equip, ghost) {
  const root = new THREE.Group();
  const body = new THREE.Group();     // s'inclina amb els girs i la derrapada
  root.add(body);
  const C = equip.chassis, W = equip.wheels, G = equip.gadget;
  body.add(baked((add) => CHASSIS[C](add)));
  const [seatY, topY] = CHASSIS_SEAT[C];

  // Rodes (la malla de cada roda es comparteix entre les quatre)
  const wheels = [];
  const wheelDef = WHEEL_DEF[W];
  const makeWheel = (x, z, d, type) => {
    const piv = new THREE.Group();
    piv.position.set(x, d.r, z);
    const spin = new THREE.Group(); piv.add(spin);
    spin.add(buildWheelMesh(type, d));
    root.add(piv);
    wheels.push({ piv, spin, r: d.r });
  };
  if (W === 'mono') {
    makeWheel(0, 0, wheelDef, 'mono');
    // Rodetes estabilitzadores petitones
    const sd = { r: 0.14, w: 0.08, tyre: 0x333333, hub: 0xffcf3a };
    makeWheel(-0.8, 1.1, sd, 'barrow'); makeWheel(0.8, 1.1, sd, 'barrow');
    body.add(baked((add) => {
      // Forquilla que uneix la roda gran amb el xassís
      for (const sx of [-0.16, 0.16]) add(M.cyl(0.035, 0.035, 0.6, 8, 0x6c737c, sx, 0.2, 0));
      for (const sx of [-0.8, 0.8]) add(M.cyl(0.025, 0.025, 0.4, 6, 0x6c737c, sx, 0.1, 1.1));
    }));
  } else {
    const off = wheelDef.r > 0.5 ? 0.92 : 0.82;
    for (const [x, z] of [[-off, -0.85], [off, -0.85], [-off, 0.85], [off, 0.85]]) makeWheel(x, z, wheelDef, W);
    // Eixos que uneixen les rodes amb el xassís
    body.add(baked((add) => {
      for (const z of [-0.85, 0.85]) { const a = add(M.cyl(0.035, 0.035, off * 2, 8, 0x4a4a52, 0, wheelDef.r - Math.max(0, wheelDef.r - 0.34) * 0.9, z)); a.rotation.z = Math.PI / 2; }
    }));
  }
  const lift = Math.max(0, wheelDef.r - 0.34) * 0.9;
  body.position.y = lift;

  // Pilot: tronc, cap amb casc d'aviador i bufanda
  const pilot = new THREE.Group();
  pilot.position.set(0, seatY, 0.25);
  body.add(pilot);
  const torso = new THREE.Group(); pilot.add(torso);
  const skin = 0xf7c9a0;
  torso.add(baked((add) => {
    // Samarreta de ratlles (mariner) i pantalons
    add(M.rbox(0.5, 0.56, 0.36, 0.14, 0xefe6d2, 0, 0.32, 0));
    for (let i = 0; i < 4; i++) add(M.rbox(0.51, 0.05, 0.37, 0.02, 0x2f5f9e, 0, 0.14 + i * 0.12, 0));
    add(M.rbox(0.5, 0.18, 0.4, 0.08, 0x6b5a46, 0, 0.04, 0));
    for (const sx of [-0.13, 0.13]) { add(M.rbox(0.16, 0.16, 0.5, 0.07, 0x6b5a46, sx, 0.02, -0.3)); add(M.rbox(0.17, 0.14, 0.22, 0.06, 0x3a2a1e, sx, -0.02, -0.6)); }
    add(M.cyl(0.09, 0.1, 0.1, 10, skin, 0, 0.64, 0)); // coll
  }));
  const makeArm = (sx) => {
    // Pivot a l'espatlla: el braç apunta endavant (cap al manillar)
    const arm = new THREE.Group(); arm.position.set(sx * 0.3, 0.5, 0);
    const armMesh = baked((add) => {
      add(M.sphere(0.09, 0xefe6d2, 0, 0, 0, 1));
      const a = add(M.cyl(0.065, 0.06, 0.5, 8, skin, 0, 0, -0.25)); a.rotation.x = Math.PI / 2;
      add(M.rbox(0.13, 0.1, 0.13, 0.045, 0x6a4626, 0, 0, -0.52)); // guant de cuir
    });
    armMesh.rotation.x = -0.45; // en repòs, les mans baixen fins a la vora del xassís
    arm.add(armMesh);
    torso.add(arm);
    return arm;
  };
  const armL = makeArm(-1), armR = makeArm(1);
  const head = new THREE.Group(); head.position.set(0, 0.82, 0); torso.add(head);
  head.add(baked((add) => {
    add(M.sphere(0.24, skin, 0, 0, 0, 2));
    add(M.sphere(0.05, 0xf0b08a, 0, -0.03, -0.24, 1));                 // nas
    add(M.torus(0.07, 0.015, 0x8a3a2a, 0, -0.08, -0.2, 4, 10, Math.PI)).rotation.set(0.3, 0, Math.PI); // somriure
    for (const sx of [-1, 1]) add(M.sphere(0.04, 0xf2a08a, sx * 0.15, -0.06, -0.18, 1)).scale.set(1, 0.6, 0.5); // galtes
    // Casc d'aviador de cuir
    const helmet = add(M.sphere(0.27, 0x7a5230, 0, 0.06, 0.03, 2)); helmet.scale.set(1, 0.85, 1.05);
    add(M.rbox(0.42, 0.04, 0.05, 0.02, 0x6a4626, 0, 0.18, -0.2)).rotation.x = 0.3; // vora del casc
    add(M.torus(0.25, 0.012, 0x5a3a1e, 0, 0.07, 0.03, 4, 24)).rotation.x = Math.PI / 2 - 0.4; // costura
    for (const sx of [-1, 1]) {
      add(M.rbox(0.07, 0.28, 0.17, 0.03, 0x6a4626, sx * 0.25, -0.1, 0.02)); // orelleres
      add(M.cyl(0.02, 0.02, 0.18, 6, 0x5a3a1e, sx * 0.12, -0.25, 0.02)).rotation.z = sx * 0.9; // corretja
    }
    // Ulleres: corretja, muntura de llautó i vidres
    add(M.torus(0.275, 0.02, 0x3a2a1e, 0, 0.14, 0.02, 4, 24)).rotation.x = Math.PI / 2;
    for (const sx of [-0.1, 0.1]) {
      add(M.torus(0.075, 0.022, 0xb8862a, sx, 0.15, -0.26, 6, 14));
      add(M.cyl(0.07, 0.07, 0.02, 12, 0x9fd7f0, sx, 0.15, -0.26)).rotation.x = Math.PI / 2;
      add(M.sphere(0.022, 0xffffff, sx - 0.025, 0.17, -0.275, 0));
    }
    add(M.rbox(0.06, 0.025, 0.03, 0.01, 0xb8862a, 0, 0.15, -0.27));
  }));
  const scarf = [];
  let prev = torso;
  for (let i = 0; i < 5; i++) {
    const seg = M.rbox(0.15, 0.05, 0.22, 0.02, [0xe8423f, 0xff8a2a, 0xffcf3a, 0x3fb26b, 0x2f7fd8][i], 0, i === 0 ? 0.62 : 0, 0.2);
    prev.add(seg); scarf.push(seg); prev = seg;
  }
  torso.add(baked((add) => add(M.torus(0.13, 0.05, 0xe8423f, 0, 0.64, 0, 6, 14)).rotation.x = Math.PI / 2)); // nus de la bufanda

  // Gadget al darrere
  const gadget = new THREE.Group();
  gadget.position.set(0, topY, 1.15);
  body.add(gadget);
  const gfx = {};
  if (G === 'flag') {
    gadget.add(baked((add) => {
      add(M.cyl(0.03, 0.035, 1.45, 8, 0x8d5a2b, 0, 0.72, 0));
      add(M.sphere(0.06, 0xffcf3a, 0, 1.47, 0, 1));
    }));
    const fl = new THREE.Group(); fl.position.set(0, 1.25, 0); gadget.add(fl);
    const cols = [0xe8423f, 0xffcf3a, 0x2f7fd8, 0x3fb26b, 0xff8a2a];
    fl.add(baked((add) => {
      const cord = add(M.cyl(0.008, 0.008, 1.3, 4, 0xefe6d2, 0, -0.05, 0.62)); cord.rotation.x = Math.PI / 2 - 0.08;
      for (let i = 0; i < 5; i++) {
        const p = add(M.cone(0.11, 0.26, 3, cols[i], 0, -0.13 - i * 0.012, 0.12 + i * 0.25));
        p.rotation.x = Math.PI; p.scale.z = 0.25;
      }
    }));
    gfx.flag = fl;
  } else if (G === 'extinguisher') {
    gadget.add(baked((add) => {
      const e = add(M.lathe([[0, -0.36], [0.15, -0.36], [0.17, -0.3], [0.17, 0.22], [0.12, 0.33], [0.05, 0.38], [0, 0.38]], 18, 0xd62828, 0, 0.12, 0.1));
      e.rotation.x = Math.PI / 2;
      const band = add(M.cyl(0.175, 0.175, 0.2, 18, 0xffffff, 0, 0.12, 0.05)); band.rotation.x = Math.PI / 2;
      const v = add(M.cyl(0.05, 0.05, 0.12, 8, 0x222222, 0, 0.12, 0.53)); v.rotation.x = Math.PI / 2;
      add(M.rbox(0.05, 0.04, 0.22, 0.015, 0x222222, 0, 0.2, 0.55)).rotation.x = -0.3; // palanca
      add(M.torus(0.15, 0.025, 0x222222, 0.12, 0.12, 0.45, 6, 12, Math.PI)).rotation.y = Math.PI / 2; // mànega
      add(M.cone(0.06, 0.16, 8, 0x222222, 0.12, 0.12, 0.25)).rotation.x = -Math.PI / 2;
      for (const z of [-0.15, 0.3]) add(M.torus(0.18, 0.015, 0x6c737c, 0, 0.12, z, 4, 18)); // abraçadores
    }));
  } else if (G === 'horn') {
    gadget.add(baked((add) => {
      add(M.sphere(0.17, 0xe8423f, 0, 0.25, -0.15, 1)).scale.set(1, 1, 1.25);   // pera de goma
      add(M.cyl(0.06, 0.08, 0.1, 10, 0x222222, 0, 0.25, 0.02)).rotation.x = Math.PI / 2;
      add(M.torus(0.14, 0.03, 0xd4a017, 0, 0.39, 0.05, 6, 14, Math.PI)).rotation.y = Math.PI / 2; // tub corbat
      const bell = add(M.lathe([[0.03, 0], [0.04, 0.2], [0.07, 0.35], [0.14, 0.45], [0.28, 0.52], [0.26, 0.52], [0.12, 0.44], [0.02, 0.3]], 18, 0xffcf3a, 0, 0.53, 0.05));
      bell.rotation.x = Math.PI / 2;
      add(M.torus(0.28, 0.02, 0xd4a017, 0, 0.53, 0.58, 6, 20));
    }));
  } else if (G === 'fan') {
    gadget.add(baked((add) => {
      add(M.torus(0.47, 0.035, 0x6c737c, 0, 0.45, 0, 6, 28));
      for (let i = 0; i < 8; i++) { const s = add(M.cyl(0.01, 0.01, 0.94, 4, 0x9aa3ad, 0, 0.45, 0.05)); s.rotation.z = i / 8 * Math.PI; }
      add(M.torus(0.3, 0.012, 0x9aa3ad, 0, 0.45, 0.05, 4, 20));
      const mot = add(M.lathe([[0, -0.15], [0.13, -0.12], [0.15, 0.05], [0.1, 0.15], [0, 0.17]], 14, 0x3d3d44, 0, 0.45, -0.12)); mot.rotation.x = Math.PI / 2;
      add(M.rbox(0.1, 0.5, 0.1, 0.03, 0x6c737c, 0, 0.0, -0.1));
    }));
    const blades = new THREE.Group(); blades.position.set(0, 0.45, 0); gadget.add(blades);
    blades.add(baked((add) => {
      add(M.sphere(0.07, 0xe8423f, 0, 0, 0, 1));
      for (let i = 0; i < 4; i++) {
        const piv = new THREE.Group(); piv.rotation.z = i * Math.PI / 2; add(piv);
        const b = M.sphere(0.2, 0xc9ced6, 0, 0.21, 0, 1); b.scale.set(0.55, 1, 0.12); b.rotation.y = 0.35; piv.add(b);
      }
    }));
    gfx.blades = blades;
  } else if (G === 'bell') {
    gadget.add(baked((add) => {
      for (const sx of [-0.35, 0.35]) add(M.rbox(0.07, 0.85, 0.07, 0.025, 0x5a3a1a, sx, 0.42, 0));
      add(M.rbox(0.86, 0.09, 0.1, 0.03, 0x5a3a1a, 0, 0.84, 0));
      add(M.rbox(0.96, 0.05, 0.14, 0.02, 0x8d5a2b, 0, 0.9, 0));
    }));
    const bell = new THREE.Group(); bell.position.set(0, 0.78, 0); gadget.add(bell);
    bell.add(baked((add) => {
      add(M.lathe([[0, 0.02], [0.08, 0.0], [0.12, -0.08], [0.15, -0.25], [0.22, -0.4], [0.27, -0.44], [0.25, -0.44], [0.2, -0.4], [0.12, -0.3], [0, -0.3]], 20, 0xc98a3a));
      add(M.torus(0.255, 0.02, 0xa8692a, 0, -0.43, 0, 6, 22)).rotation.x = Math.PI / 2;
      add(M.cyl(0.012, 0.012, 0.3, 4, 0x3d3d44, 0, -0.2, 0));
      add(M.sphere(0.05, 0x3d3d44, 0, -0.38, 0, 1));
      add(M.torus(0.05, 0.015, 0x3d3d44, 0, 0.05, 0, 4, 10));
    }));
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

// ---------- Personatges petits (colla) ----------
function addPerson(add, x, z, shirt, h, hair, rnd) {
  const s = h, skin = pick([0xf2c19a, 0xe0a57a, 0xc68a5c, 0xf7d3b0]);
  for (const sx of [-0.08, 0.08]) {
    add(M.cyl(0.06, 0.055, 0.5 * s, 8, 0x3a3f58, x + sx, 0.25 * s, z));
    add(M.rbox(0.11, 0.07, 0.18, 0.03, 0x222222, x + sx, 0.035, z - 0.03));
  }
  add(M.lathe([[0.15, 0], [0.19, 0.08], [0.18, 0.4], [0.12, 0.48], [0, 0.5]], 12, shirt, x, 0.48 * s, z)).scale.set(1, s, 0.8);
  const hy = 0.48 * s + 0.5 * s + 0.15;
  add(M.cyl(0.05, 0.05, 0.08, 8, skin, x, hy - 0.13, z));
  add(M.sphere(0.15, skin, x, hy, z, 1));
  const hd = add(M.sphere(0.16, hair, x, hy + 0.05, z + 0.03, 1)); hd.scale.set(1, 0.75, 1);
  for (const sx of [-1, 1]) {
    // Braços aixecats, animant la cursa
    const up = 0.6 + rnd() * 0.6;
    const a = add(M.cyl(0.04, 0.045, 0.42, 6, shirt, x + sx * (0.2 + Math.sin(up) * 0.12), 0.88 * s + 0.15, z)); a.rotation.z = -sx * up;
    add(M.sphere(0.05, skin, x + sx * (0.2 + Math.sin(up) * 0.3), 0.88 * s + 0.17 + Math.cos(up) * 0.21, z, 0));
  }
  add(M.sphere(0.022, 0x111111, x - 0.055, hy + 0.01, z - 0.14, 0)); add(M.sphere(0.022, 0x111111, x + 0.055, hy + 0.01, z - 0.14, 0));
  add(M.torus(0.04, 0.012, 0x8a3a2a, x, hy - 0.06, z - 0.135, 4, 8, Math.PI)).rotation.z = Math.PI;
}

// ---------- Obstacles ----------
// Cada obstacle es retorna com un grup amb una sola malla fusionada a dins
function buildObstacle(type) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  const add = (m) => (inner.add(m), m);
  const rnd = seeded(type.length * 977 + type.charCodeAt(0));
  switch (type) {
    case 'parasol': {
      // Para-sol de ratlles tombat a terra, amb serrell i peu
      const top = new THREE.Group(); top.position.set(-0.3, 0.75, 0); top.rotation.z = 1.25; add(top);
      const prof = [[0, 0.46], [0.08, 0.45], [0.45, 0.33], [0.8, 0.14], [1.02, 0.0], [1.0, -0.03], [0.78, 0.1], [0.42, 0.28], [0.06, 0.4], [0, 0.4]];
      for (let i = 0; i < 8; i++) top.add(M.lathe(prof, 3, i % 2 ? 0xffffff : 0xe8423f, 0, -0.2, 0, i / 8 * Math.PI * 2, Math.PI / 4));
      for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * Math.PI * 2; const f = M.cone(0.07, 0.12, 4, (i >> 1) % 2 ? 0xe8423f : 0xffffff, Math.cos(a) * 0.99, -0.27, Math.sin(a) * 0.99); f.rotation.x = Math.PI; top.add(f); }
      top.add(M.sphere(0.06, 0xd4a017, 0, 0.29, 0, 1));
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const r = M.cyl(0.012, 0.012, 0.85, 4, 0xbbbbbb, Math.cos(a) * 0.42, -0.06, Math.sin(a) * 0.42); r.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15); top.add(r); }
      const pole = add(M.cyl(0.035, 0.035, 1.8, 8, 0xdddddd, 0.55, 0.45, 0)); pole.rotation.z = 1.25;
      const joint = add(M.cyl(0.055, 0.055, 0.1, 8, 0x888888, 0.2, 0.57, 0)); joint.rotation.z = 1.25;
      // Peu de ciment (pes) que ha quedat dret
      add(M.lathe([[0, 0], [0.32, 0], [0.3, 0.12], [0.12, 0.2], [0.07, 0.3], [0, 0.3]], 16, 0x9aa3ad, 1.45, 0, 0.1));
      // Tovallola caiguda al costat
      add(M.rbox(0.7, 0.03, 0.4, 0.015, 0x2f7fd8, 0.4, 0.02, 0.75)).rotation.y = 0.4;
      for (let i = 0; i < 3; i++) add(M.box(0.71, 0.035, 0.05, 0xffffff, 0.4 - i * 0.04, 0.02, 0.62 + i * 0.12)).rotation.y = 0.4;
      break;
    }
    case 'lounger': {
      // Gandula de fusta amb tela de ratlles
      const wood = 0xc8915a, woodD = 0x8d5a2b;
      for (const sx of [-0.45, 0.45]) {
        add(M.rbox(0.06, 0.07, 1.5, 0.025, wood, sx, 0.36, 0.2));
        for (const z of [-0.45, 0.85]) add(M.rbox(0.06, 0.36, 0.06, 0.025, woodD, sx, 0.18, z));
        const b = add(M.rbox(0.06, 0.07, 0.95, 0.025, wood, sx, 0.66, -0.74)); b.rotation.x = -0.75;
        add(M.rbox(0.05, 0.4, 0.05, 0.02, woodD, sx, 0.4, -0.85)).rotation.x = 0.5;
      }
      const cols = [0x2f7fd8, 0xffffff];
      for (let i = 0; i < 7; i++) add(M.box(0.12, 0.03, 1.45, cols[i % 2], -0.36 + i * 0.12, 0.38, 0.2));
      const back = new THREE.Group(); back.position.set(0, 0.68, -0.73); back.rotation.x = -0.75; add(back);
      for (let i = 0; i < 7; i++) back.add(M.box(0.12, 0.03, 0.9, cols[i % 2], -0.36 + i * 0.12, 0.02, 0));
      add(M.rbox(0.5, 0.12, 0.25, 0.06, 0xffcf3a, 0, 0.98, -1.0)).rotation.x = -0.75; // coixí
      // Barret de palla oblidat
      add(M.cyl(0.26, 0.26, 0.02, 16, 0xe2bf66, 0.1, 0.41, 0.5));
      add(M.lathe([[0.14, 0], [0.14, 0.08], [0.1, 0.12], [0, 0.12]], 14, 0xe2bf66, 0.1, 0.41, 0.5));
      add(M.cyl(0.142, 0.142, 0.03, 14, 0xe8423f, 0.1, 0.44, 0.5));
      break;
    }
    case 'icetruck': {
      // Furgoneta de gelats: cabina, caixa amb finestreta i tendal, i un cucurutx gegant
      const pink = 0xff6fae, cream = 0xffd1e6, mint = 0x7fd8c8, glass = 0x9fd7f0;
      add(M.rbox(2.1, 0.45, 4.1, 0.18, 0x5a5a64, 0, 0.55, 0));                     // xassís
      add(M.rbox(2.1, 1.75, 2.9, 0.22, cream, 0, 1.6, 0.55));                        // caixa
      add(M.rbox(2.0, 1.15, 1.3, 0.3, pink, 0, 1.25, -1.45));                        // cabina
      add(M.rbox(1.85, 0.55, 0.05, 0.02, glass, 0, 1.45, -2.1)).rotation.x = -0.25;  // parabrisa
      for (const sx of [-1, 1]) add(M.rbox(0.05, 0.45, 0.75, 0.02, glass, sx * 1.0, 1.45, -1.4));
      add(M.rbox(2.12, 0.18, 2.92, 0.06, mint, 0, 0.95, 0.55));                       // franja
      add(M.rbox(2.15, 0.3, 0.25, 0.1, 0xc9ced6, 0, 0.6, -2.12));                    // para-xocs
      add(M.rbox(1.0, 0.3, 0.06, 0.03, 0xc9ced6, 0, 0.92, -2.08));                   // reixa
      for (const sx of [-0.7, 0.7]) { add(M.sphere(0.13, 0xfff2b0, sx, 1.0, -2.08, 1)).scale.z = 0.5; add(M.torus(0.13, 0.025, 0xc9ced6, sx, 1.0, -2.09, 4, 14)); }
      // Finestreta de venda al costat (tots dos costats)
      for (const sx of [-1, 1]) {
        add(M.box(0.04, 0.7, 1.7, 0x3a2a2e, sx * 1.04, 1.75, 0.55));
        add(M.rbox(0.2, 0.06, 1.8, 0.02, 0xffffff, sx * 1.12, 1.38, 0.55));           // taulell
        for (let i = 0; i < 6; i++) {                                                 // tendal de ratlles
          const t = add(M.box(0.45, 0.04, 0.3, i % 2 ? 0xffffff : pink, sx * 1.22, 2.22, -0.2 + i * 0.3)); t.rotation.z = -sx * 0.45;
          add(M.cone(0.15, 0.12, 3, i % 2 ? 0xffffff : pink, sx * 1.42, 2.08, -0.2 + i * 0.3)).rotation.x = Math.PI;
        }
        for (const [z, c] of [[0.2, 0xff9ec8], [0.55, 0x8b5a3c], [0.9, mint]]) add(M.sphere(0.1, c, sx * 1.12, 1.48, z, 1)); // boles d'exposició
      }
      // Cucurutx gegant al sostre
      add(M.cyl(0.45, 0.55, 0.15, 16, pink, 0, 2.55, 0.55));
      const cone = add(M.lathe([[0, 0], [0.44, 1.05], [0.46, 1.1], [0, 1.1]], 16, 0xf0c27b, 0, 2.6, 0.55));
      cone.rotation.x = 0; cone.position.y = 2.6;
      for (let i = 0; i < 4; i++) { const r = 0.12 + i * 0.09; add(M.torus(r + 0.015, 0.012, 0xc8904a, 0, 2.6 + r / 0.44 * 1.05 * 0.92, 0.55, 4, 16)).rotation.x = Math.PI / 2; }
      add(M.sphere(0.46, 0xff9ec8, 0, 3.85, 0.55, 2));
      add(M.sphere(0.38, 0x8b5a3c, 0, 4.35, 0.55, 2));
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(M.sphere(0.12, 0xff9ec8, Math.cos(a) * 0.38, 3.62 - (i % 2) * 0.1, 0.55 + Math.sin(a) * 0.38, 1)).scale.y = 1.6; }
      add(M.sphere(0.12, 0xd62828, 0, 4.78, 0.55, 1));
      add(M.cyl(0.012, 0.012, 0.2, 4, 0x3fb26b, 0.04, 4.92, 0.55)).rotation.z = -0.4;
      for (let i = 0; i < 8; i++) add(M.rbox(0.07, 0.025, 0.025, 0.01, [0xe8423f, 0xffcf3a, 0x3fb26b, 0x2f7fd8][i % 4], Math.cos(i * 2.1) * 0.25, 4.6 + (i % 3) * 0.05, 0.55 + Math.sin(i * 2.1) * 0.25)).rotation.y = i;
      // Rodes
      for (const [x, z] of [[-1, -1.4], [1, -1.4], [-1, 1.4], [1, 1.4]]) {
        add(M.torus(0.3, 0.13, 0x222222, x, 0.42, z, 8, 18)).rotation.y = Math.PI / 2;
        add(M.cyl(0.2, 0.2, 0.28, 14, 0xc9ced6, x, 0.42, z)).rotation.z = Math.PI / 2;
      }
      break;
    }
    case 'log': {
      // Tronc amb escorça irregular, anelles, branques tallades, molsa i bolets
      const geo = new THREE.CylinderGeometry(0.43, 0.46, 5.0, 14, 8);
      const p = geo.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const a = Math.atan2(v.z, v.x), r = Math.hypot(v.x, v.z);
        if (r < 0.01) continue;
        const k = 1 + Math.sin(a * 7) * 0.05 + Math.sin(a * 3 + v.y * 0.8) * 0.04;
        p.setXYZ(i, v.x * k, v.y, v.z * k);
      }
      geo.computeVertexNormals();
      const l = add(M.mesh(geo, 0x6b4a2a, 0, 0.45, 0)); l.rotation.z = Math.PI / 2;
      for (let i = 0; i < 8; i++) { const r = add(M.rbox(4.6, 0.06, 0.05, 0.02, 0x4e3420, 0, 0.45 + Math.sin(i * 0.8) * 0.43, Math.cos(i * 0.8) * 0.43)); r.rotation.x = -i * 0.8; }
      for (const sx of [-1, 1]) {
        const e = add(M.cyl(0.4, 0.4, 0.04, 16, 0xd8b07a, sx * 2.5, 0.45, 0)); e.rotation.z = Math.PI / 2;
        for (const rr of [0.12, 0.22, 0.31]) add(M.torus(rr, 0.012, 0xa87a4a, sx * 2.52, 0.45, 0, 4, 18)).rotation.y = Math.PI / 2;
      }
      for (const [x, a] of [[0.9, 0.6], [-1.3, -0.5]]) {
        const b = add(M.cyl(0.12, 0.15, 0.45, 10, 0x6b4a2a, x, 0.75, 0)); b.rotation.z = a;
        add(M.cyl(0.11, 0.11, 0.03, 10, 0xd8b07a, x + Math.sin(-a) * 0.23, 0.75 + Math.cos(a) * 0.23, 0)).rotation.z = a;
      }
      for (let i = 0; i < 6; i++) add(M.sphere(0.14, 0x5d8a3a, -1.8 + i * 0.7 + rnd() * 0.2, 0.83, (rnd() - 0.5) * 0.3, 1)).scale.set(1.3, 0.35, 1);
      for (const [x, z] of [[1.6, -0.35], [1.85, -0.38], [-0.4, 0.4]]) {
        add(M.cyl(0.03, 0.04, 0.16, 6, 0xf5f0e6, x, 0.5 + (z < 0 ? 0 : 0.2), z));
        add(M.lathe([[0.12, 0], [0.1, 0.06], [0, 0.09]], 12, 0xd62828, x, 0.58 + (z < 0 ? 0 : 0.2), z));
        for (let k = 0; k < 3; k++) add(M.sphere(0.018, 0xffffff, x + Math.cos(k * 2) * 0.06, 0.64 + (z < 0 ? 0 : 0.2), z + Math.sin(k * 2) * 0.06, 0));
      }
      break;
    }
    case 'pinecone': {
      // Pinya gegant amb escates en espiral (angle d'or)
      add(M.lathe([[0, 0], [0.3, 0.1], [0.42, 0.5], [0.38, 1.0], [0.22, 1.5], [0, 1.75]], 12, 0x4a3018));
      const N = 70;
      for (let i = 0; i < N; i++) {
        const t = i / N, y = 0.1 + t * 1.55, r = Math.sin(Math.PI * Math.pow(t, 0.7)) * 0.5 + 0.08;
        const a = i * 2.39996, sc = 0.55 + Math.sin(Math.PI * Math.pow(t, 0.7)) * 0.6;
        const piv = new THREE.Group(); piv.position.set(0, y, 0); piv.rotation.y = -a; add(piv);
        const s = M.rbox(0.26 * sc, 0.07 * sc, 0.3 * sc, 0.03 * sc, i % 3 ? 0x8d5a2b : 0x7a4a22, r, 0, 0);
        s.rotation.z = 0.55; piv.add(s);
        const tip = M.rbox(0.1 * sc, 0.075 * sc, 0.2 * sc, 0.02 * sc, 0xc89a62, r + 0.12 * sc, 0.08 * sc, 0); tip.rotation.z = 0.55; piv.add(tip);
      }
      add(M.cyl(0.06, 0.09, 0.25, 8, 0x5a3a1a, 0, 0.02, 0));
      break;
    }
    case 'mud': {
      // Bassal de fang irregular amb aigua bruta, bombolles i esquitxos
      add(M.blob(1.6, 2.25, 0x5a3a1a, 0.025, 11, 0.22));
      add(M.blob(1.2, 1.7, 0x4a2e14, 0.03, 23, 0.3));
      add(M.blob(0.7, 0.9, 0x7a6248, 0.035, 37, 0.3, 0.2, 0.3));      // aigua tèrbola
      add(M.blob(0.25, 0.35, 0xa08a6a, 0.04, 41, 0.3, 0.35, 0.15));    // reflex
      for (let i = 0; i < 9; i++) {
        const a = rnd() * Math.PI * 2, r = 0.3 + rnd() * 0.9;
        add(M.sphere(0.04 + rnd() * 0.07, 0x5a3a1a, Math.cos(a) * r, 0.03, Math.sin(a) * r * 1.4, 1)).scale.y = 0.6;
      }
      for (let i = 0; i < 10; i++) {
        const a = rnd() * Math.PI * 2;
        add(M.sphere(0.06 + rnd() * 0.1, 0x6b4a2a, Math.cos(a) * 1.75, 0.02, Math.sin(a) * 2.4, 1)).scale.y = 0.3;
      }
      // Traces de rodes que hi han passat
      for (const sx of [-0.5, 0.5]) add(M.box(0.14, 0.01, 3.2, 0x3a2410, sx + 0.1, 0.04, 0)).rotation.y = 0.08;
      break;
    }
    case 'boar': {
      // Senglar: cos arrodonit, crinera, ullals, orelles i peülles
      const fur = 0x5e4330, furD = 0x3a2a1e;
      add(M.sphere(0.5, fur, 0, 0.65, 0.05, 2)).scale.set(0.75, 0.68, 1.25);
      add(M.sphere(0.42, fur, 0, 0.75, -0.35, 2)).scale.set(0.85, 0.85, 0.9);       // espatlles
      add(M.sphere(0.27, furD, 0, 0.68, -0.78, 2)).scale.set(0.95, 1, 1.25);        // cap
      add(M.cyl(0.12, 0.16, 0.25, 12, furD, 0, 0.58, -1.0)).rotation.x = Math.PI / 2 - 0.15;
      add(M.cyl(0.12, 0.12, 0.03, 12, 0xd8a090, 0, 0.56, -1.13)).rotation.x = Math.PI / 2 - 0.15;
      for (const sx of [-1, 1]) {
        add(M.sphere(0.025, 0x3a2a2a, sx * 0.045, 0.56, -1.15, 0));                 // narius
        add(M.cone(0.025, 0.16, 6, 0xfff4dd, sx * 0.12, 0.6, -1.02)).rotation.set(-0.4, 0, sx * -0.6); // ullals
        add(M.sphere(0.035, 0x111111, sx * 0.14, 0.8, -0.95, 0));                   // ulls
        add(M.sphere(0.012, 0xffffff, sx * 0.145, 0.815, -0.98, 0));
        const ear = add(M.cone(0.09, 0.2, 4, furD, sx * 0.15, 0.98, -0.72)); ear.rotation.set(-0.3, 0, sx * -0.5); ear.scale.z = 0.4;
      }
      for (let i = 0; i < 9; i++) { const c = add(M.cone(0.06, 0.2 - Math.abs(i - 3) * 0.015, 4, 0x1e150f, 0, 1.05 - i * 0.025 - (i > 4 ? (i - 4) * 0.03 : 0), -0.55 + i * 0.12)); c.rotation.x = 0.4; }
      for (const [x, z] of [[-0.22, -0.4], [0.22, -0.4], [-0.22, 0.45], [0.22, 0.45]]) {
        add(M.cyl(0.08, 0.06, 0.4, 8, furD, x, 0.22, z));
        add(M.cyl(0.065, 0.075, 0.08, 8, 0x111111, x, 0.04, z));
      }
      const tail = add(M.cyl(0.018, 0.018, 0.3, 4, furD, 0, 0.72, 0.68)); tail.rotation.x = 0.9;
      add(M.cone(0.04, 0.12, 5, 0x111111, 0, 0.6, 0.8)).rotation.x = Math.PI;
      g.rotation.y = Math.PI / 2;
      break;
    }
    case 'drinks': {
      // Caixes de plàstic plenes d'ampolles, apilades
      const cols = [0xe8423f, 0x2f7fd8, 0xffcf3a];
      const crate = (cx, cy, c, k) => {
        add(M.rbox(0.7, 0.4, 0.5, 0.05, c, cx, cy + 0.2, 0));
        for (const sx of [-1, 1]) add(M.rbox(0.03, 0.08, 0.22, 0.02, 0x222222, cx + sx * 0.35, cy + 0.3, 0)); // nanses
        add(M.box(0.6, 0.02, 0.42, 0x333333, cx, cy + 0.401, 0));
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
          const bc = (i + j + k) % 3 === 0 ? 0x5a3a1a : 0x2e8a4a;
          add(M.lathe([[0.06, 0], [0.065, 0.18], [0.03, 0.25], [0.022, 0.32], [0.026, 0.34], [0, 0.34]], 10, bc, cx - 0.2 + i * 0.2, cy + 0.22, -0.11 + j * 0.22));
          add(M.cyl(0.027, 0.027, 0.03, 8, [0xffcf3a, 0xe8423f, 0xc9ced6][(i + k) % 3], cx - 0.2 + i * 0.2, cy + 0.575, -0.11 + j * 0.22));
        }
      };
      crate(-0.3, 0, cols[0], 0); crate(0.4, 0, cols[1], 1); crate(0.05, 0.42, cols[2], 2);
      const tumb = add(M.lathe([[0.06, 0], [0.065, 0.18], [0.03, 0.25], [0.022, 0.32], [0, 0.34]], 10, 0x2e8a4a, -0.7, 0.065, 0.45)); tumb.rotation.z = Math.PI / 2;
      add(M.blob(0.3, 0.2, 0x9fd7f0, 0.012, 7, 0.3, -1.0, 0.45));
      break;
    }
    case 'hay': {
      // Bala de palla quadrada amb cordills i brins solts
      add(M.rbox(1.5, 0.8, 1.0, 0.16, 0xe2bf66, 0, 0.4, 0));
      for (let i = 0; i < 26; i++) {
        const y = 0.08 + rnd() * 0.64, side = rnd() < 0.5 ? -1 : 1;
        const b = add(M.box(0.6 + rnd() * 0.6, 0.02, 0.02, rnd() < 0.5 ? 0xc9a24a : 0xf0d27f, (rnd() - 0.5) * 0.6, y, side * 0.505));
        b.rotation.z = (rnd() - 0.5) * 0.2;
        const c = add(M.box(0.02, 0.02, 0.5 + rnd() * 0.4, rnd() < 0.5 ? 0xc9a24a : 0xf0d27f, side * 0.755, y, (rnd() - 0.5) * 0.4));
        c.rotation.x = (rnd() - 0.5) * 0.2;
      }
      for (const x of [-0.4, 0.4]) {
        add(M.box(0.04, 0.82, 1.03, 0x9a3a1e, x, 0.4, 0));
        add(M.box(0.04, 0.03, 1.03, 0x9a3a1e, x, 0.815, 0)); add(M.box(0.04, 0.03, 1.03, 0x9a3a1e, x, -0.0, 0));
      }
      for (let i = 0; i < 14; i++) {
        const t = add(M.box(0.015, 0.25 + rnd() * 0.15, 0.015, 0xf0d27f, (rnd() - 0.5) * 1.4, 0.85, (rnd() - 0.5) * 0.9));
        t.rotation.set((rnd() - 0.5) * 1.4, 0, (rnd() - 0.5) * 1.4);
      }
      for (let i = 0; i < 10; i++) { const s = add(M.box(0.4, 0.01, 0.015, 0xe2bf66, (rnd() - 0.5) * 2.2, 0.01, (rnd() - 0.5) * 1.6)); s.rotation.y = rnd() * Math.PI; }
      break;
    }
    case 'giant': {
      // Capgròs de festa major: cap enorme, vestit acampanat, gorgera i bracets
      add(M.lathe([[0, 0.05], [0.62, 0.05], [0.6, 0.25], [0.45, 0.8], [0.3, 1.3], [0.2, 1.45], [0, 1.48]], 18, 0x2f7fd8));
      for (let i = 0; i < 2; i++) add(M.torus(0.6 - i * 0.12, 0.025, 0xffcf3a, 0, 0.18 + i * 0.4, 0, 4, 24)).rotation.x = Math.PI / 2;
      add(M.cyl(0.62, 0.62, 0.06, 18, 0x1f5fa8, 0, 0.03, 0));
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(M.sphere(0.12, 0xffffff, Math.cos(a) * 0.3, 1.45, Math.sin(a) * 0.3, 1)).scale.y = 0.6; } // gorgera
      for (const sx of [-1, 1]) {
        const a = add(M.cyl(0.08, 0.1, 0.6, 8, 0x2f7fd8, sx * 0.42, 1.05, -0.05)); a.rotation.z = sx * 0.5;
        add(M.sphere(0.09, 0xf7c9a0, sx * 0.58, 0.78, -0.08, 1));
      }
      add(M.sphere(0.85, 0xf7c9a0, 0, 2.15, 0, 3));
      const hair = add(M.sphere(0.89, 0x3a2a1e, 0, 2.4, 0.12, 3)); hair.scale.set(1.0, 0.7, 1.0);
      for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.32; add(M.sphere(0.2, 0x3a2a1e, Math.sin(a) * 0.62, 2.68 - Math.abs(i - 2) * 0.05, -Math.cos(a) * 0.56, 1)).scale.set(1, 0.7, 0.8); } // serrell
      for (const sx of [-1, 1]) {
        add(M.sphere(0.25, 0x3a2a1e, sx * 0.72, 2.25, 0.25, 1));                    // rínxols
        add(M.sphere(0.16, 0xf2b98d, sx * 0.85, 2.1, 0.0, 1)).scale.set(0.5, 1, 0.8); // orelles
        add(M.sphere(0.15, 0xffffff, sx * 0.28, 2.25, -0.72, 1)).scale.set(1, 1.15, 0.6);
        add(M.sphere(0.075, 0x2a1a12, sx * 0.28, 2.23, -0.8, 1));
        add(M.sphere(0.025, 0xffffff, sx * 0.26, 2.26, -0.85, 0));
        add(M.rbox(0.25, 0.05, 0.06, 0.02, 0x3a2a1e, sx * 0.28, 2.48, -0.72)).rotation.z = sx * -0.25; // celles
        add(M.sphere(0.13, 0xff9a9a, sx * 0.45, 1.95, -0.62, 1)).scale.set(1, 0.6, 0.4); // galtes
      }
      add(M.sphere(0.16, 0xf0a580, 0, 2.03, -0.86, 1)).scale.set(1, 0.9, 1.1);        // nas
      add(M.torus(0.22, 0.04, 0xc8202a, 0, 1.85, -0.72, 6, 16, Math.PI)).rotation.set(0.3, 0, Math.PI); // somriure
      add(M.rbox(0.3, 0.05, 0.06, 0.02, 0xffffff, 0, 1.8, -0.78)).rotation.x = 0.3;
      break;
    }
    case 'crowd': {
      // Colla de festa: gent de mides diferents amb els braços enlaire
      const cols = [0xe8423f, 0x3fb26b, 0xff8a2a, 0x9b59d0];
      const hairs = [0x3a2a1e, 0xe2bf66, 0x1e150f, 0x8a4a1e];
      for (let i = 0; i < 4; i++) addPerson(add, -0.9 + i * 0.6, (i % 2) * 0.2, cols[i], 0.85 + rnd() * 0.3, hairs[i], rnd);
      // Pancarta de la colla
      for (const x of [-1.25, 1.25]) add(M.cyl(0.025, 0.025, 2.0, 6, 0x8d5a2b, x, 1.0, 0.25));
      add(M.box(2.5, 0.35, 0.02, 0xffcf3a, 0, 1.8, 0.25));
      for (let i = 0; i < 9; i++) add(M.box(0.12, 0.2, 0.025, 0xe8423f, -1.0 + i * 0.25, 1.8, 0.25));
      break;
    }
    case 'pothole': {
      // Clot a l'asfalt: forat fosc, vora trencada, esquerdes i trossos solts
      add(M.blob(0.95, 0.95, 0x6b6b70, 0.018, 5, 0.25));
      add(M.blob(0.78, 0.78, 0x3a3a40, 0.022, 9, 0.3));
      add(M.blob(0.6, 0.6, 0x1e1e22, 0.026, 13, 0.3));
      add(M.blob(0.25, 0.2, 0x4a5a6a, 0.03, 17, 0.3, 0.1, 0.1));   // aigua estancada
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2 + rnd() * 0.3, r = 0.82 + rnd() * 0.12;
        const c = add(M.rbox(0.16 + rnd() * 0.1, 0.06, 0.12 + rnd() * 0.08, 0.02, rnd() < 0.5 ? 0x55555b : 0x6b6b70, Math.cos(a) * r, 0.04, Math.sin(a) * r));
        c.rotation.set((rnd() - 0.5) * 0.4, rnd() * 3, (rnd() - 0.5) * 0.4);
      }
      for (let i = 0; i < 6; i++) {
        const a = rnd() * Math.PI * 2, L = 0.3 + rnd() * 0.4;
        const k = add(M.box(L, 0.008, 0.025, 0x26262b, Math.cos(a) * (0.95 + L / 2), 0.02, Math.sin(a) * (0.95 + L / 2))); k.rotation.y = -a;
      }
      break;
    }
    case 'ramp': {
      // Rampa de taulons sobre una falca de fusta, amb potes i franja d'avís
      const shape = new THREE.Shape();
      shape.moveTo(-1.6, 0); shape.lineTo(1.6, 0); shape.lineTo(-1.6, 0.86); shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 3.2, bevelEnabled: false });
      const m = add(M.mesh(geo, 0x8d5a2b)); m.rotation.y = -Math.PI / 2; m.position.set(1.6, 0, 0);
      const a = Math.atan2(0.9, 3.2), L = Math.hypot(0.9, 3.2), n = 11;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, z = 1.6 - t * 3.2, y = 0.9 * t;
        const p = add(M.rbox(3.4, 0.06, L / n - 0.025, 0.02, i % 2 ? 0xd39a5a : 0xc68a4c, 0, y + 0.01, z));
        p.rotation.x = a;
        for (const x of [-1.5, 0, 1.5]) add(M.sphere(0.018, 0x555555, x, y + 0.045, z, 0));
      }
      for (const sx of [-1.68, 1.68]) {
        const r = add(M.rbox(0.08, 0.12, L, 0.03, 0x6b4426, sx, 0.5, 0)); r.rotation.x = a;
        add(M.rbox(0.1, 0.9, 0.1, 0.03, 0x6b4426, sx, 0.45, -1.55));
      }
      for (let i = 0; i < 8; i++) {
        const s = add(M.box(0.42, 0.105, 0.14, i % 2 ? 0x222222 : 0xffcf3a, -1.47 + i * 0.42, 0.92, -1.62));
        s.rotation.x = a;
      }
      break;
    }
  }
  g.add(bake(inner));
  return g;
}

// ---------- Recollibles ----------
function buildBolt() {
  // Cargol daurat: cap hexagonal amb xamfrà i tija amb rosca
  const g = new THREE.Group();
  g.add(baked((add) => {
    const head = add(M.lathe([[0, -0.08], [0.27, -0.08], [0.32, -0.04], [0.32, 0.05], [0.27, 0.09], [0, 0.09]], 6, 0xffc83a, 0, 0, 0, Math.PI / 6, 0, true));
    head.rotation.x = Math.PI / 2;
    add(M.box(0.3, 0.04, 0.02, 0x9a7410, 0, 0, -0.09)); // ranura
    const thr = [];
    for (let i = 0; i <= 8; i++) thr.push([i % 2 ? 0.1 : 0.135, 0.08 + i * 0.05]);
    thr.push([0.06, 0.5], [0, 0.52]);
    const sh = add(M.lathe([[0, 0.08]].concat(thr), 10, 0xe0a820)); sh.rotation.x = Math.PI / 2;
  }, VCOLOR_SHINY()));
  return g;
}
function buildWrench() {
  // Clau anglesa: boca oberta a dalt, anella a baix i mànec de goma
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-0.07, -0.42); s.lineTo(0.07, -0.42); s.lineTo(0.07, 0.34);
  s.absarc(0, 0.5, 0.22, -Math.PI / 2 + 0.55, Math.PI * 0.32, false);
  s.lineTo(0.06, 0.6); s.lineTo(0.06, 0.48); s.lineTo(-0.06, 0.48); s.lineTo(-0.06, 0.6);
  s.absarc(0, 0.5, 0.22, Math.PI * 0.68, Math.PI * 1.5 - 0.55, false);
  s.lineTo(-0.07, -0.42);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 10 });
  geo.translate(0, 0, -0.03);
  g.add(baked((add) => {
    add(M.mesh(geo, 0xd7dde5));
    const ring = add(M.torus(0.13, 0.05, 0xd7dde5, 0, -0.5, 0, 8, 18));
    ring.position.y = -0.52;
    add(M.rbox(0.2, 0.42, 0.16, 0.06, 0xe8423f, 0, -0.12, 0));
    for (let i = 0; i < 4; i++) add(M.box(0.205, 0.02, 0.165, 0xb8322f, 0, -0.27 + i * 0.1, 0));
  }, VCOLOR_SHINY()));
  // Halo verd per distingir-la
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.05, 6, 28), new THREE.MeshBasicMaterial({ color: 0x5dff9a }));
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
