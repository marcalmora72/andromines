// ===== Carretera infinita: línia central procedural, trossos reciclats i paisatge =====
function hash(a, b) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------- Plantilles de paisatge (geometria pre-fusionada amb colors) ----------
const Templates = {
  ready: false,
  build() {
    if (this.ready) return;
    const T = (fn) => { const g = new THREE.Group(); fn(g); const geo = mergeColored(g); return { p: geo.attributes.position.array, n: geo.attributes.normal.array, c: geo.attributes.color.array }; };
    this.pine = T((g) => {
      g.add(M.cyl(0.25, 0.35, 1.6, 5, 0x6b4a2a, 0, 0.8, 0));
      g.add(M.cone(2.0, 2.6, 7, 0x2e7d3a, 0, 2.6, 0));
      g.add(M.cone(1.6, 2.2, 7, 0x358f42, 0, 3.9, 0));
      g.add(M.cone(1.1, 1.8, 7, 0x3fa34d, 0, 5.0, 0));
    });
    this.umbrellaPine = T((g) => { // pi pinyoner mediterrani
      g.add(M.cyl(0.22, 0.32, 4.2, 5, 0x7a5230, 0, 2.1, 0));
      const c = M.sphere(2.4, 0x4f8f3a, 0, 4.6, 0, 0); c.scale.set(1.2, 0.45, 1.2); g.add(c);
      const c2 = M.sphere(1.6, 0x5fa04a, 0.6, 5.0, 0.3, 0); c2.scale.set(1.1, 0.4, 1.1); g.add(c2);
    });
    this.rock = T((g) => { const r = M.sphere(1.2, 0x9a8f80, 0, 0.4, 0, 0); r.scale.set(1.3, 0.7, 1); g.add(r); });
    this.bush = T((g) => { g.add(M.sphere(0.9, 0x4f8f3a, 0, 0.5, 0, 0)); g.add(M.sphere(0.7, 0x5fa04a, 0.7, 0.4, 0.2, 0)); });
    this.hay = T((g) => {
      g.add(M.box(1.5, 0.8, 1.0, 0xe2bf66, 0, 0.4, 0)); g.add(M.box(1.52, 0.1, 1.02, 0xc9a24a, 0, 0.62, 0));
      g.add(M.box(0.05, 0.82, 1.04, 0x7a5a2a, -0.4, 0.4, 0)); g.add(M.box(0.05, 0.82, 1.04, 0x7a5a2a, 0.4, 0.4, 0));
    });
    this.wall = T((g) => { g.add(M.box(0.6, 0.8, 4.2, 0xcfc2a8, 0, 0.4, 0)); g.add(M.box(0.7, 0.12, 4.2, 0xe8dcc2, 0, 0.84, 0)); });
    this.pot = T((g) => {
      g.add(M.cyl(0.28, 0.2, 0.4, 7, 0xb5532f, 0, 0.2, 0));
      for (let i = 0; i < 5; i++) { const l = M.cone(0.08, 0.7, 3, 0x3fa34d, Math.cos(i * 1.3) * 0.1, 0.65, Math.sin(i * 1.3) * 0.1); l.rotation.z = Math.cos(i * 1.3) * 0.5; l.rotation.x = Math.sin(i * 1.3) * 0.5; g.add(l); }
    });
    // Persones (públic) en 4 colors
    this.people = [0xe8423f, 0x3fb26b, 0xff8a2a, 0x2f7fd8, 0x9b59d0, 0xffcf3a].map((col, i) => T((g) => {
      g.add(M.box(0.45, 0.9, 0.3, col, 0, 0.75, 0));
      g.add(M.box(0.42, 0.35, 0.28, 0x3a3a50, 0, 0.18, 0));
      g.add(M.sphere(0.22, [0xf7c9a0, 0xe0a77a, 0xc68642, 0x8d5524][i % 4], 0, 1.42, 0, 1));
      g.add(M.sphere(0.23, [0x2b1a10, 0x5a3a1a, 0xd9a441, 0x111111][i % 4], 0, 1.52, 0.04, 0));
      const arm = M.box(0.1, 0.55, 0.1, col, 0.3, 1.35, 0); arm.rotation.z = -0.5; g.add(arm);
      const arm2 = M.box(0.1, 0.55, 0.1, col, -0.3, 1.35, 0); arm2.rotation.z = 0.5; g.add(arm2);
    }));
    // Cases mediterrànies: façana amb persianes de fusta i teulada de teula
    const walls = [0xe8a25a, 0xd9773f, 0xf0c060, 0xe6c49a, 0xc8603a, 0xf2d29a];
    this.houses = [];
    walls.forEach((wc, i) => {
      for (const floors of [2, 3]) {
        this.houses.push(T((g) => {
          const H = floors * 3.2 + 0.6, Wd = 8, D = 6;
          g.add(M.box(D, H, Wd, wc, 0, H / 2, 0));
          // Teulada a dues aigües
          const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, D * 0.62, Wd + 0.6, 3), M.mat(i % 2 ? 0xb5532f : 0xc4643b));
          roof.rotation.x = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.scale.set(1, 1, 0.45);
          roof.position.set(0, H + 0.6, 0); g.add(roof);
          g.add(M.box(0.25, 0.25, Wd + 0.5, 0xd8cbb0, -D / 2 - 0.05, H, 0));
          // Sòcol
          g.add(M.box(0.12, 0.8, Wd, 0x9a8a7a, -D / 2 - 0.02, 0.4, 0));
          for (let f = 0; f < floors; f++) {
            for (const z of [-2.2, 0, 2.2]) {
              const y = 1.9 + f * 3.2;
              if (f === 0 && z === 0) { // porta
                g.add(M.box(0.12, 2.2, 1.2, 0x7a5230, -D / 2 - 0.04, 1.1, z));
                g.add(M.box(0.14, 2.4, 1.5, 0xe8dcc2, -D / 2 - 0.03, 1.2, z));
                continue;
              }
              g.add(M.box(0.12, 1.4, 1.5, 0xe8dcc2, -D / 2 - 0.03, y, z));
              g.add(M.box(0.14, 1.2, 0.9, 0x3a5a7a, -D / 2 - 0.05, y, z));
              g.add(M.box(0.16, 1.2, 0.42, 0x8a5a2a, -D / 2 - 0.07, y, z - 0.68)); // persianes de fusta
              g.add(M.box(0.16, 1.2, 0.42, 0x8a5a2a, -D / 2 - 0.07, y, z + 0.68));
            }
          }
        }));
      }
    });
    // Banderoles que creuen el carrer (amplada fixa)
    const span = TUNING.roadHalf + 2.2;
    const flagCols = [0xe8423f, 0xffcf3a, 0x2f7fd8, 0x3fb26b, 0xff8a2a, 0xff6fae];
    this.bunting = T((g) => {
      g.add(M.cyl(0.08, 0.1, 6.5, 5, 0x6b5a4a, -span, 3.25, 0));
      g.add(M.cyl(0.08, 0.1, 6.5, 5, 0x6b5a4a, span, 3.25, 0));
      for (const row of [0, 1]) {
        const n = 16;
        for (let k = 0; k <= n; k++) {
          const u = k / n, x = -span + u * span * 2;
          const y = 6.3 - row * 0.7 - Math.sin(u * Math.PI) * 1.3;
          if (k < n) {
            const x2 = -span + (k + 1) / n * span * 2, y2 = 6.3 - row * 0.7 - Math.sin((k + 1) / n * Math.PI) * 1.3;
            const seg = M.box(Math.hypot(x2 - x, y2 - y), 0.03, 0.03, 0x333333, (x + x2) / 2, (y + y2) / 2, row * 0.3);
            seg.rotation.z = Math.atan2(y2 - y, x2 - x); g.add(seg);
          }
          if (k > 0 && k < n) {
            const f = M.cone(0.28, 0.55, 3, flagCols[(k + row * 3) % flagCols.length], x, y - 0.3, row * 0.3);
            f.rotation.x = Math.PI; f.scale.z = 0.25; g.add(f);
          }
        }
      }
    });
    // Fanalets (part que brilla, material bàsic)
    this.lanterns = T((g) => {
      const n = 9;
      for (let k = 1; k < n; k++) {
        const u = k / n, x = -span + u * span * 2, y = 5.4 - Math.sin(u * Math.PI) * 1.1;
        const l = M.sphere(0.26, [0xffd27a, 0xff9a5a, 0xfff0a0][k % 3], x, y, 0.6, 0); l.scale.y = 1.3; g.add(l);
      }
    });
    this.shaft = T((g) => { const b = M.box(2.2, 26, 0.2, 0xffe2a0, 0, 10, 0); b.rotation.z = 0.5; g.add(b); });
    this.ready = true;
  }
};

// Acumulador de geometria per a un tros
class GeoAcc {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(tpl, m, tint) {
    const e = m.elements;
    const p = tpl.p, n = tpl.n, c = tpl.c;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      const nx = n[i], ny = n[i + 1], nz = n[i + 2];
      this.n.push(e[0] * nx + e[4] * ny + e[8] * nz, e[1] * nx + e[5] * ny + e[9] * nz, e[2] * nx + e[6] * ny + e[10] * nz);
      if (tint) this.c.push(c[i] * tint, c[i + 1] * tint, c[i + 2] * tint); else this.c.push(c[i], c[i + 1], c[i + 2]);
    }
  }
  apply(mesh) {
    // Geometria nova a cada reciclatge: allibera els buffers antics de la GPU
    mesh.geometry.dispose();
    const g = mesh.geometry = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    mesh.visible = this.p.length > 0;
  }
}

// ---------- Textures procedurals de la calçada ----------
function makeRoadTexture(kind) {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 256;
  const x = cv.getContext('2d');
  const R = seeded(kind.length * 99);
  if (kind === 'asphalt') {
    x.fillStyle = '#6a6c72'; x.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 900; i++) { x.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.06)'; x.fillRect(R() * 128, R() * 256, 2, 2); }
    x.fillStyle = '#f4f1e8'; x.fillRect(5, 0, 4, 256); x.fillRect(119, 0, 4, 256);
    x.fillStyle = '#f2d24a'; x.fillRect(62, 0, 4, 110);
  } else if (kind === 'dirt') {
    x.fillStyle = '#b48a5a'; x.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 700; i++) { x.fillStyle = R() < 0.5 ? 'rgba(80,50,20,.18)' : 'rgba(255,230,180,.15)'; const s = 1 + R() * 3; x.fillRect(R() * 128, R() * 256, s, s); }
    x.fillStyle = 'rgba(90,60,30,.25)'; x.fillRect(28, 0, 14, 256); x.fillRect(86, 0, 14, 256);
    x.fillStyle = 'rgba(70,110,40,.5)'; x.fillRect(0, 0, 6, 256); x.fillRect(122, 0, 6, 256);
  } else {
    x.fillStyle = '#5a5048'; x.fillRect(0, 0, 128, 256);
    for (let row = 0; row < 16; row++) for (let col = 0; col < 9; col++) {
      const ox = (row % 2) * 7 + col * 14 - 4, oy = row * 16;
      const t = 120 + R() * 50;
      x.fillStyle = 'rgb(' + (t + 10) + ',' + (t - 5) + ',' + (t - 20) + ')';
      roundRect(x, ox + 1, oy + 1, 12, 14, 4); x.fill();
      x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(ox + 3, oy + 3, 6, 3);
    }
    x.fillStyle = '#d8cbb0'; x.fillRect(0, 0, 6, 256); x.fillRect(122, 0, 6, 256);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// ---------- Carretera ----------
const Road = {
  px: [], py: [], pz: [], ph: [],  // mostres de la línia central
  plan: [], k: 0, grade: -0.09,
  chunks: {}, pool: [],
  scene: null, mats: null, circuitAt: () => 'costa',
  seed: 1,

  init(scene, circuitAt, seed, tutorial) {
    Templates.build();
    this.scene = scene;
    this.circuitAt = circuitAt;
    this.seed = seed;
    this.rnd = seeded(seed);
    if (!this.mats) {
      this.mats = {
        asphalt: new THREE.MeshPhongMaterial({ map: makeRoadTexture('asphalt'), shininess: 6, specular: 0x111111 }),
        dirt: new THREE.MeshPhongMaterial({ map: makeRoadTexture('dirt'), shininess: 2, specular: 0x080808 }),
        cobbles: new THREE.MeshPhongMaterial({ map: makeRoadTexture('cobbles'), shininess: 10, specular: 0x151515 }),
        glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
        shaft: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
      };
    }
    for (const k in this.chunks) this.release(this.chunks[k]);
    this.chunks = {};
    this.px = [0]; this.py = [0]; this.pz = [0]; this.ph = [0];
    this.k = 0; this.grade = -0.08;
    // Primer tram: recte i suau (tutorial i sortida)
    this.plan = [{ len: 70, k: 0, g: -0.07 }];
    if (tutorial) this.plan.push({ len: 60, k: 0, g: -0.08 }, { len: 90, k: 1 / 34, g: -0.08 }, { len: 50, k: 0, g: -0.09 }, { len: 80, k: -1 / 36, g: -0.09 }, { len: 70, k: 0, g: -0.1 });
    this.planPos = 0;
  },

  nextSection() {
    const r = this.rnd;
    if (r() < 0.38) return { len: 40 + r() * 70, k: 0, g: -(0.06 + r() * 0.08) };
    const sign = r() < 0.5 ? -1 : 1;
    return { len: 50 + r() * 80, k: sign / (26 + r() * 44), g: -(0.05 + r() * 0.1) };
  },

  // Genera mostres fins a l'índex n
  ensure(n) {
    const ds = TUNING.ds;
    while (this.px.length <= n) {
      if (!this.plan.length) this.plan.push(this.nextSection());
      const sec = this.plan[0];
      this.k = lerp(this.k, sec.k, 0.12);
      this.grade = lerp(this.grade, sec.g, 0.05);
      this.planPos += ds;
      if (this.planPos >= sec.len) { this.plan.shift(); this.planPos = 0; }
      const i = this.px.length - 1;
      const h = this.ph[i] + this.k * ds;
      this.ph.push(h);
      this.px.push(this.px[i] + Math.sin(h) * ds);
      this.pz.push(this.pz[i] - Math.cos(h) * ds);
      this.py.push(this.py[i] + this.grade * ds);
    }
  },

  // Mostra interpolada a la distància s
  sample(s, out) {
    const ds = TUNING.ds;
    const f = Math.max(0, s / ds), i = Math.floor(f), t = f - i;
    this.ensure(i + 2);
    out = out || {};
    out.x = lerp(this.px[i], this.px[i + 1], t);
    out.y = lerp(this.py[i], this.py[i + 1], t);
    out.z = lerp(this.pz[i], this.pz[i + 1], t);
    out.h = lerp(this.ph[i], this.ph[i + 1], t);
    out.k = (this.ph[i + 1] - this.ph[i]) / ds;
    out.grade = (this.py[i + 1] - this.py[i]) / ds;
    return out;
  },

  // Posició de món a (s, lateral, alçada)
  world(s, lat, up, out) {
    const p = this.sample(s, out);
    const rx = Math.cos(p.h), rz = Math.sin(p.h);
    p.x += rx * lat; p.z += rz * lat; p.y += up || 0;
    return p;
  },

  // Actualitza els trossos visibles al voltant de s
  update(s) {
    const n = TUNING.chunkSamples, ds = TUNING.ds;
    const c0 = Math.max(0, Math.floor(s / (n * ds)) - TUNING.chunksBehind), c1 = Math.floor(s / (n * ds)) + TUNING.chunksAhead;
    for (const k in this.chunks) if (k < c0 || k > c1) { this.release(this.chunks[k]); delete this.chunks[k]; }
    let built = 0;
    for (let c = c0; c <= c1; c++) {
      if (!this.chunks[c]) {
        if (built >= 2 && c > c0 + 3) break; // reparteix la feina entre fotogrames
        this.chunks[c] = this.buildChunk(c);
        built++;
      }
    }
  },

  release(ch) {
    ch.group.visible = false;
    this.pool.push(ch);
  },

  getChunkObj() {
    let ch = this.pool.pop();
    if (!ch) {
      const group = new THREE.Group();
      const mk = (mat) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.frustumCulled = true; group.add(m); return m; };
      ch = { group, road: mk(this.mats.asphalt), sides: mk(VCOLOR_MAT()), props: mk(VCOLOR_MAT()), glow: mk(this.mats.glow), shaft: mk(this.mats.shaft) };
      ch.road.receiveShadow = ch.sides.receiveShadow = ch.props.receiveShadow = true; ch.props.castShadow = true;
      this.scene.add(group);
    }
    ch.group.visible = true;
    return ch;
  },

  buildChunk(c) {
    const n = TUNING.chunkSamples, ds = TUNING.ds, R = TUNING.roadHalf;
    const i0 = c * n, i1 = i0 + n;
    this.ensure(i1 + 1);
    const ch = this.getChunkObj();
    const circ = this.circuitAt(i0 * ds + n * ds / 2);
    const C = CIRCUITS[circ];
    ch.circuit = circ;
    // Calçada texturada
    const rp = [], ruv = [], rn = [], idx = [];
    for (let i = i0; i <= i1; i++) {
      const h = this.ph[i], rx = Math.cos(h), rz = Math.sin(h);
      rp.push(this.px[i] - rx * R, this.py[i], this.pz[i] - rz * R, this.px[i] + rx * R, this.py[i], this.pz[i] + rz * R);
      const v = i * ds / 7;
      ruv.push(0, v, 1, v);
      rn.push(0, 1, 0, 0, 1, 0);
      if (i < i1) { const a = (i - i0) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    ch.road.geometry.dispose();
    const rg = ch.road.geometry = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
    rg.setAttribute('uv', new THREE.Float32BufferAttribute(ruv, 2));
    rg.setAttribute('normal', new THREE.Float32BufferAttribute(rn, 3));
    rg.setIndex(idx);
    rg.computeBoundingSphere();
    ch.road.material = this.mats[C.road];

    // Laterals: vorera i terreny en perfil (llista de [lateral, alçada])
    const prof = (side, i) => {
      const hz = (j) => hash(i * 7 + j, side * 13 + this.seed) - 0.5;
      const curbH = circ === 'bosc' ? 0.02 : 0.16;
      const base = [[R, 0], [R, curbH], [R + 0.35, curbH]];
      if (circ === 'costa') {
        if (side < 0) return base.concat([[R + 3.5, curbH], [R + 4.5, -1.5], [R + 9, -9 + hz(1) * 2], [R + 18, -22 + hz(2) * 4], [R + 60, -40]]);
        return base.concat([[R + 3.5, curbH], [R + 6, 0.8 + hz(1)], [R + 16, 5 + hz(2) * 3], [R + 35, 14 + hz(3) * 6], [R + 70, 26]]);
      }
      if (circ === 'bosc') return base.concat([[R + 3, 0.1], [R + 8, 0.8 + hz(1)], [R + 20, 2.5 + hz(2) * 2], [R + 40, 6 + hz(3) * 4], [R + 70, 12]]);
      return base.concat([[R + 3.2, curbH], [R + 3.4, curbH], [R + 12, 1], [R + 70, 8]]);
    };
    const colAt = (j, side, i) => {
      if (j <= 2) return new THREE.Color(circ === 'costa' && side < 0 ? 0xe8dcc2 : circ === 'bosc' ? 0x9a7a4a : 0xd8cbb0);
      if (j === 3) return new THREE.Color(circ === 'festa' ? 0xc9b89a : circ === 'bosc' ? 0x7a8a3e : 0xd8c8a2);
      const col = new THREE.Color(j % 2 ? C.ground : C.ground2);
      if (circ === 'costa' && side < 0 && j >= 4) col.set(j > 5 ? 0x8a7a66 : 0xa8957a); // penya-segat
      col.multiplyScalar(0.92 + hash(i, j * 3 + side) * 0.16);
      return col;
    };
    const sp = [], sc = [], sidx = [];
    let base = 0;
    for (const side of [-1, 1]) {
      const cols = prof(side, i0).length;
      for (let i = i0; i <= i1; i++) {
        const h = this.ph[i], rx = Math.cos(h) * side, rz = Math.sin(h) * side;
        const P = prof(side, i);
        for (let j = 0; j < cols; j++) {
          sp.push(this.px[i] + rx * P[j][0], this.py[i] + P[j][1], this.pz[i] + rz * P[j][0]);
          const col = colAt(j, side, i);
          sc.push(col.r, col.g, col.b);
        }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < cols - 1; j++) {
        const a = base + i * cols + j, b = a + cols;
        if (side < 0) sidx.push(a, b, a + 1, a + 1, b, b + 1); else sidx.push(a, a + 1, b, a + 1, b + 1, b);
      }
      base += (n + 1) * cols;
    }
    // Geometria no indexada per a ombrejat pla
    let sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
    sg.setIndex(sidx);
    sg.computeVertexNormals(); // normals suaus: terreny modelat, no quadriculat
    ch.sides.geometry.dispose();
    ch.sides.geometry = sg;
    sg.computeBoundingSphere();

    // Elements del paisatge
    const acc = new GeoAcc(), glow = new GeoAcc(), shaft = new GeoAcc();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc3 = new THREE.Vector3(), pos = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const place = (tpl, i, lat, y, rotY, s, tint, target) => {
      const h = this.ph[i], rx = Math.cos(h), rz = Math.sin(h);
      pos.set(this.px[i] + rx * lat, this.py[i] + y, this.pz[i] + rz * lat);
      q.setFromAxisAngle(up, -h + (rotY || 0));
      sc3.set(s || 1, s || 1, s || 1);
      m.compose(pos, q, sc3);
      (target || acc).add(tpl, m, tint);
    };
    const r = (k) => hash(c * 131 + k, this.seed * 7);
    const T = Templates;
    for (let i = i0; i < i1; i++) {
      const s = i * ds, li = i - i0;
      if (s < 6) continue;
      if (circ === 'festa') {
        if (li % 5 === 0) {
          for (const side of [-1, 1]) {
            const hv = T.houses[Math.floor(hash(i, side + 5) * T.houses.length)];
            place(hv, i, side * (R + 3.6 + 3), 0, side > 0 ? 0 : Math.PI, 1, null);
          }
        }
        if (li % 12 === 6) { place(T.bunting, i, 0, 0, 0, 1); place(T.lanterns, i, 0, 0, 0, 1, null, glow); }
        if (li % 3 === 1 && hash(i, 3) < 0.55) {
          const side = hash(i, 4) < 0.5 ? -1 : 1;
          place(T.hay, i, side * (R + 0.9), 0.16, 0, 1);
          if (hash(i, 6) < 0.7) place(T.people[(hash(i, 9) * 6) | 0], i, side * (R + 2.3), 0.16, side > 0 ? -Math.PI / 2 : Math.PI / 2, 1);
        }
        if (li % 7 === 3) place(T.pot, i, (hash(i, 8) < 0.5 ? -1 : 1) * (R + 3.0), 0.16, 0, 1);
      } else if (circ === 'bosc') {
        for (const side of [-1, 1]) {
          if (hash(i, side + 20) < 0.5) {
            const lat = R + 4 + hash(i, side + 21) * 22;
            const yy = lat < R + 8 ? 0.5 : lat < R + 20 ? 1.8 : 4;
            place(T.pine, i, side * lat, yy - 0.3, hash(i, 2) * 6, 0.8 + hash(i, side + 22) * 0.9);
          }
          if (hash(i, side + 30) < 0.07) place(T.rock, i, side * (R + 3 + hash(i, 31) * 3), 0.1, hash(i, 32) * 6, 0.6 + hash(i, 33));
        }
        if (li % 9 === 4 && hash(i, 40) < 0.6) place(T.shaft, i, (hash(i, 41) - 0.5) * 16, 0, 0.3, 1, null, shaft);
        if (li % 10 === 2 && hash(i, 42) < 0.5) {
          const side = hash(i, 43) < 0.5 ? -1 : 1;
          place(T.people[(hash(i, 44) * 6) | 0], i, side * (R + 2.2), 0.1, side > 0 ? -Math.PI / 2 : Math.PI / 2, 1);
          place(T.people[(hash(i, 45) * 6) | 0], i, side * (R + 2.9), 0.1, side > 0 ? -Math.PI / 2 : Math.PI / 2, 1);
        }
      } else { // costa
        if (li % 2 === 0) place(T.wall, i, -(R + 0.8), 0.16, 0, 1);
        if (hash(i, 50) < 0.12) place(T.umbrellaPine, i, R + 6 + hash(i, 51) * 10, 1.0 + hash(i, 52), hash(i, 53) * 6, 0.8 + hash(i, 54) * 0.5);
        if (hash(i, 55) < 0.08) place(T.pine, i, R + 9 + hash(i, 56) * 14, 2 + hash(i, 57) * 3, 0, 0.8 + hash(i, 58) * 0.6);
        if (li % 25 === 8 && hash(i, 59) < 0.6) place(T.houses[(hash(i, 60) * T.houses.length) | 0], i, R + 8, 0.6, 0, 1);
        if (hash(i, 61) < 0.15) place(T.bush, i, R + 4.5 + hash(i, 62) * 4, 0.6, 0, 0.7 + hash(i, 63) * 0.6);
        if (li % 4 === 2 && hash(i, 64) < 0.5) {
          place(T.hay, i, R + 0.9, 0.16, 0, 1);
          if (hash(i, 65) < 0.6) place(T.people[(hash(i, 66) * 6) | 0], i, R + 2.4, 0.16, -Math.PI / 2, 1);
        }
        if (li === 12 && r(1) < 0.5) place(T.bunting, i, 0, 0, 0, 1);
      }
    }
    acc.apply(ch.props); glow.apply(ch.glow); shaft.apply(ch.shaft);
    return ch;
  }
};
