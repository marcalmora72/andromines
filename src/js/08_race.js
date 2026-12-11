// ===== La baixada: física arcade, obstacles, derrapada, gadgets, fantasma i tutorial =====
const Race = {
  active: false,
  objs: [], pools: {},
  fx: null, lines: null,

  setup() {
    this.fx = new Particles(World.scene, 420);
    this.lines = new SpeedLines(World.scene, 40);
    this.crowd = new Crowd(World.scene, World.mobile ? 56 : 72);
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  },

  statsOf(equip) {
    const a = PARTS[equip.chassis].stats, b = PARTS[equip.wheels].stats, c = PARTS[equip.gadget].stats;
    return [0, 1, 2].map((i) => clamp(Math.round(a[i] * 0.45 + b[i] * 0.4 + c[i] * 0.15), 1, 10));
  },

  circuitAtFn(mode) {
    if (mode !== 'travessia') return () => mode;
    return (s) => CIRCUIT_ORDER[Math.floor(Math.max(0, s) / TUNING.travessiaEvery) % 3];
  },

  start(opts) {
    UI.warnOff();
    const D = Save.data;
    this.mode = opts.mode;
    this.equip = Object.assign({}, opts.equip);
    this.tutorial = !!opts.tutorial;
    this.circuitAt = this.circuitAtFn(this.mode);
    const seed = (Math.random() * 1e9) | 0;
    Road.init(World.scene, this.circuitAt, seed, this.tutorial);
    World.setEnvInstant(this.circuitAt(0));
    Sfx.setAmbience({ [this.circuitAt(0)]: 1 });
    // Neteja d'objectes anteriors
    for (const o of this.objs) this.releaseObj(o);
    this.objs = [];
    this.fx.clear();
    if (this.crowd) this.crowd.reset();
    if (this.car) World.scene.remove(this.car.root);
    this.car = buildAndromina(this.equip, false);
    this.car.root.traverse((o) => { if (o.isMesh && o !== this.car.shadow) o.castShadow = true; });
    World.scene.add(this.car.root);
    this.car.root.rotation.order = 'YXZ';
    // Fantasma
    if (this.ghostCar) { World.scene.remove(this.ghostCar.root); this.ghostCar = null; }
    const gd = D.ghosts[this.mode];
    this.ghost = D.ghostOn && gd && gd.d && gd.d.length > 5 ? gd : null;
    if (this.ghost) { this.ghostCar = buildAndromina(this.ghost.equip, true); this.ghostCar.root.rotation.order = 'YXZ'; World.scene.add(this.ghostCar.root); this.ghostIdx = 0; }
    this.ghostRec = []; this.ghostT = 0;

    const st = this.statsOf(this.equip);
    this.stat = { V: st[0], D: st[1], R: st[2] };
    this.vmax = TUNING.speedBase + this.stat.V * TUNING.speedPerStat;
    if (this.equip.gadget === 'fan') this.vmax *= 1.04;
    this.s = 0; this.x = 0; this.yaw = 0; this.v = TUNING.startSpeed; this.air = 0; this.vy = 0;
    this.steer = 0; this.steerVis = 0; this.hold = 0; this.holdDir = 0;
    this.drifting = false; this.driftT = 0; this.driftVis = 0;
    this.integrity = TUNING.integrityMax;
    this.score = 0; this.style = 0; this.bolts = 0; this.nearMiss = 0; this.hits = 0; this.lastHit = -10;
    this.maxDrift = 0; this.driftSum = 0; this.airSum = 0; this.airT = 0; this.usedGadget = false;
    this.lastWrenchLow = false; this.edgeCd = 0; this.shake = 0; this.t = 0; this.over = false; this.wreck = null;
    this.circuits = new Set([this.circuitAt(0)]);
    this.mudT = 0; this.windT = 3; this.wind = 0; this.windWarnT = 0; this.windNext = 0; this.onRamp = false; this.medalIdx = 0; this.raceT = 0; this.finished = false; this.arrival = null;
    this.goal = MODES[this.mode].medals[2];
    this.gadget = { id: this.equip.gadget, state: this.equip.gadget === 'flag' ? 'none' : 'ready', t: 0 };
    this.nextS = 45; this.nextWrench = 110 + Math.random() * 40; this.nextRamp = 120 + Math.random() * 60; this.nextBolts = 30;
    this.newSkills = [];
    this.cam = { pos: null, fov: 62 };
    this.countdown = 2.4;
    this.tut = this.tutorial ? { step: 0, t: 0, spawned: {} } : null;
    if (this.tut) this.nextS = 330; // obstacles normals després del tutorial
    this.active = true;
    UI.tutorialHint(null);
    // Arcs a la carretera a cada medalla (per veure quan s'acosta)
    MODES[this.mode].medals.forEach((m, i) => this.addObj('deco', 'arch_' + this.mode + i, m, 0, { build: () => i === 2 ? buildArch('ARRIBADA', '#ffffff', true) : buildArch(MEDAL_NAMES[i].toUpperCase() + ' · ' + m + ' m', MEDAL_COLORS[i]) }));
    this.spawnAhead();
  },

  // ---------- Objectes ----------
  getMesh(key, build) {
    const pool = this.pools[key] || (this.pools[key] = []);
    let m = pool.pop();
    if (!m) {
      m = new THREE.Group();
      m.add(build());
      m.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      World.scene.add(m);
    }
    m.visible = true;
    m.scale.set(1, 1, 1);
    m.children[0].rotation.y = m.children[0].userData.baseRotY != null ? m.children[0].userData.baseRotY : (m.children[0].userData.baseRotY = m.children[0].rotation.y);
    return m;
  },
  releaseObj(o) {
    if (!o.mesh) return;
    o.mesh.visible = false;
    (this.pools[o.key] || (this.pools[o.key] = [])).push(o.mesh);
    o.mesh = null;
  },
  addObj(kind, type, s, x, extra) {
    const key = kind === 'obs' || kind === 'deco' ? type : kind;
    const build = extra && extra.build ? extra.build : kind === 'bolt' ? buildBolt : kind === 'wrench' ? buildWrench : () => buildObstacle(type);
    const def = kind === 'obs' ? OBSTACLES[type] : { w: 1, l: 1 };
    const o = Object.assign({ kind, type, key, s, x, h: 0, w: def.w, l: def.l, def, state: 'idle', passed: false, hit: false, vs: 0, vx: 0 }, extra || {});
    o.mesh = this.getMesh(key, build);
    this.objs.push(o);
    this.placeObj(o);
    return o;
  },
  placeObj(o) {
    const p = Road.world(o.s, o.x, o.h || 0);
    o.mesh.position.set(p.x, p.y, p.z);
    o.mesh.rotation.set(0, -p.h + (o.rotY || 0), 0);
  },

  // Generació procedural per davant del jugador
  spawnAhead() {
    const R = TUNING.roadHalf, lim = Math.min(this.s + 260, this.goal - 12);
    const diff = clamp(this.s / 2600, 0, 1);
    while (this.nextBolts < lim) {
      const s0 = this.nextBolts, n = 5 + ((Math.random() * 4) | 0);
      const x0 = (Math.random() - 0.5) * (R * 1.4), amp = Math.random() < 0.5 ? 0 : 1.8;
      for (let i = 0; i < n; i++) this.addObj('bolt', 'bolt', s0 + i * 3, clamp(x0 + Math.sin(i * 0.6) * amp, -R + 0.8, R - 0.8), { h: 0.8 });
      this.nextBolts += 45 + Math.random() * 40;
    }
    while (this.nextRamp < lim) {
      const s0 = this.nextRamp, x0 = (Math.random() - 0.5) * (R * 1.2);
      if (!this.tut || s0 > 330) {
        this.addObj('obs', 'ramp', s0, x0);
        // Cargols a l'aire: premi per a qui s'atreveix a saltar
        for (let i = 0; i < 6; i++) this.addObj('bolt', 'bolt', s0 + 6 + i * 3.2, x0, { h: 1.4 + Math.sin((i + 1) / 7 * Math.PI) * 3.2 });
      }
      this.nextRamp += 170 + Math.random() * 120;
    }
    while (this.nextWrench < lim) {
      if (!this.tut || this.nextWrench > 330) this.addObj('wrench', 'wrench', this.nextWrench, (Math.random() - 0.5) * R * 1.4, { h: 0.9 });
      this.nextWrench += 190 + Math.random() * 90 + this.nextWrench * 0.06;
    }
    while (this.nextS < lim) {
      const s0 = this.nextS;
      const circ = this.circuitAt(s0), C = CIRCUITS[circ];
      const r = Math.random();
      if (Math.abs(s0 - this.nextRamp) < 14 || Math.abs(s0 - (this.nextRamp - 230)) < 14) { this.nextS += 8; continue; }
      if (r < 0.1) {
        this.addObj('obs', 'pothole', s0, (Math.random() - 0.5) * R * 1.5);
      } else if (r < 0.3 + diff * 0.15) {
        // Parella amb un forat per passar
        const types = C.obstacles.filter((t) => !OBSTACLES[t].moving && t !== 'log' && t !== 'mud');
        const gap = 3.4 - diff * 0.6, gx = (Math.random() - 0.5) * (R * 1.2);
        const t1 = pick(types), t2 = pick(types);
        const xl = gx - gap / 2 - OBSTACLES[t1].w / 2, xr = gx + gap / 2 + OBSTACLES[t2].w / 2;
        if (xl > -R + 0.2) this.addObj('obs', t1, s0, xl);
        if (xr < R - 0.2) this.addObj('obs', t2, s0, xr);
      } else {
        const type = pick(C.obstacles);
        const d = OBSTACLES[type];
        if (d.moving === 'cross') {
          const dir = Math.random() < 0.5 ? -1 : 1;
          const o = this.addObj('obs', type, s0, -dir * (R + 1.5), { state: 'wait', dir });
          if (type === 'boar') o.mesh.children[0].rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
        } else if (d.moving === 'forward') {
          this.addObj('obs', type, s0 + 30, (Math.random() < 0.5 ? -1 : 1) * 2.4, { vs: 7, state: 'drive' });
        } else if (type === 'log') {
          this.addObj('obs', type, s0, (Math.random() < 0.5 ? -1 : 1) * (R - 2.5));
        } else {
          this.addObj('obs', type, s0, (Math.random() - 0.5) * (R * 2 - d.w - 0.4));
        }
      }
      this.nextS += lerp(30, 13, diff) * (0.75 + Math.random() * 0.6);
    }
  },

  // ---------- Tutorial ----------
  tutorialUpdate(dt) {
    const T = this.tut;
    if (!T) return;
    T.t += dt;
    const steps = [
      { text: 'Gira a esquerra o dreta per esquivar la bala de palla', setup: () => this.addObj('obs', 'hay', 75, 0) },
      { text: 'Al revolt, mantén premut el gir per derrapar' },
      { text: 'Recull els Cargols Daurats i la Clau Anglesa per reparar l\'andròmina', setup: () => {
        this.integrity = Math.min(this.integrity, 62);
        for (let i = 0; i < 6; i++) this.addObj('bolt', 'bolt', this.s + 35 + i * 3, 0, { h: 0.8 });
        this.addObj('wrench', 'wrench', this.s + 58, 0, { h: 0.9, tut: true });
      } },
      { text: 'Prem el botó central (o Espai) per fer servir el gadget', skip: () => this.gadget.state === 'none' },
      { text: 'Ja ho tens! Bona baixada!', final: true }
    ];
    const st = steps[T.step];
    if (!st) return;
    if (st.skip && st.skip()) { T.step++; return; }
    if (!T.spawned[T.step]) { T.spawned[T.step] = true; if (st.setup) st.setup(); UI.tutorialHint(st.text, T.step, steps.length - 1); T.t = 0; }
    let done = false;
    if (T.step === 0) done = this.s > 82;
    else if (T.step === 1) done = this.driftSum > 0.6 || this.s > 420;
    else if (T.step === 2) done = T.wrenchTaken || this.s > 700;
    else if (T.step === 3) done = this.usedGadget || T.t > 9;
    else if (st.final) done = T.t > 2.5;
    if (done) {
      T.step++;
      if (st.final) {
        UI.tutorialHint(null);
        this.tut = null;
        if (!Save.data.tutorialDone) { Save.data.tutorialDone = true; Save.store(); }
        this.nextS = Math.max(this.nextS, this.s + 40);
      } else UI.tutorialHint(null);
    }
  },

  // ---------- Bucle principal ----------
  update(dt, input) {
    if (!this.active) return;
    this.t += dt;
    if (this.countdown > 0) {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      const after = Math.ceil(this.countdown);
      if (after !== before) {
        UI.countdown(after > 0 ? after : 'JA!'); Sfx.countdown(after <= 0);
        if (after <= 0 && !this.reducedMotion) for (const side of [-1, 1]) {
          const p = Road.world(6, side * (TUNING.roadHalf + 1), 3.2);
          this.fx.burst(26, p, 1.5, { color: PALETTE_CONFETTI, life: 2.4, size: 0.13, spd: 3, up: 5, g: 3, drag: 1.2 });
        }
      }
      this.render(dt, 0);
      return;
    }
    if (this.wreck) { this.updateWreck(dt); this.render(dt, 0); return; }
    if (this.arrival) { this.updateArrival(dt); return; }
    this.raceT += dt;

    const R = TUNING.roadHalf, ds = 0;
    void ds;
    const road = Road.sample(this.s);
    const circ = this.circuitAt(this.s), C = CIRCUITS[circ];
    if (!this.circuits.has(circ)) { this.circuits.add(circ); UI.toast(CIRCUITS[circ].name, '#ffcf3a', true); }
    World.blendEnv(this.circuitAt(this.s + 30), dt);
    const w = World.env.w;
    Sfx.setAmbience({ costa: w.costa, bosc: w.bosc, festa: w.festa });

    // --- Entrada i derrapada
    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (steer !== 0 && steer === this.holdDir) this.hold += dt; else { this.hold = 0; this.holdDir = steer; }
    const bellOn = this.gadget.id === 'bell' && this.gadget.state === 'active';
    if (!this.drifting && steer !== 0 && this.hold > TUNING.driftHold && this.v > TUNING.driftMinSpeed && this.air <= 0) {
      this.drifting = true; this.driftDir = steer; this.driftT = 0; this.driftConfetti = false;
    }
    if (this.drifting && (steer !== this.driftDir || this.air > 0.3)) this.endDrift();
    const mono = this.equip.wheels === 'mono';
    let turn = TUNING.steerRate * (1 + (this.stat.D - 5) * TUNING.steerPerStat) * (mono ? 1.5 : 1);
    if (this.equip.wheels === 'scooter') turn *= 1.15;
    if (this.drifting) turn *= 1.25;
    if (this.air > 0) turn *= 0.35;
    if (steer) this.yaw += steer * turn * dt;
    else this.yaw -= this.yaw * Math.min(1, TUNING.alignRate * dt * (mono ? 2 : 1));
    // La carretera gira sota les rodes
    const curvePush = road.k * this.v * dt * (bellOn ? 0.5 : 1) * (this.air > 0 ? 0.5 : 1);
    this.yaw -= curvePush;
    // Derrapada nerviosa amb rodes de patinet; carro de súper esbojarrat
    if (this.drifting && this.equip.wheels === 'scooter') this.yaw += (Math.random() - 0.5) * dt * 1.2;
    if (this.equip.chassis === 'cart' && this.air <= 0) this.yaw += Math.sin(this.t * 7.3) * dt * 0.08;
    const maxYaw = this.drifting ? TUNING.maxYaw * 1.25 : TUNING.maxYaw;
    this.yaw = clamp(this.yaw, -maxYaw, maxYaw);
    if (this.drifting) {
      this.driftT += dt; this.driftSum += dt;
      this.maxDrift = Math.max(this.maxDrift, this.driftT);
      const mult = this.mult();
      this.style += dt * 120 * mult;
      const loss = this.equip.chassis === 'boiler' ? 0.3 : 1;
      this.v -= TUNING.driftSpeedLoss * loss * dt;
      if (this.driftT > 3 && !Save.data.skills.longDrift) this.skill('longDrift');
      if (this.driftT > 2 && !this.driftConfetti) {
        this.driftConfetti = true;
        if (!this.reducedMotion) {
          const p = Road.world(this.s + 4, this.x, 2.6);
          this.fx.burst(22, p, 2, Object.assign(this.carVel(0.7), { color: PALETTE_CONFETTI, life: 1.8, size: 0.12, spd: 3, up: 4, g: 3, drag: 1 }));
        }
      }
    }
    this.driftVis = lerp(this.driftVis, this.drifting ? this.driftDir * 0.55 : 0, clamp(dt * 6, 0, 1));
    this.steerVis = lerp(this.steerVis, steer, clamp(dt * 8, 0, 1));

    // --- Velocitat: gravetat del pendent, fregament i topall
    let a = TUNING.baseAccel - road.grade * TUNING.accelGravity * TUNING.slopeFactor - TUNING.drag * this.v * this.v;
    if (C.grip && this.drifting) a -= 0.5;
    if (this.v > this.vmax) a -= (this.v - this.vmax) * 1.2;
    const gd = this.gadget, gp = PARTS[gd.id];
    if (gd.state === 'active') {
      if (gd.id === 'extinguisher') { a += 11; if (this.v > this.vmax + 9) a -= 11; }
      if (gd.id === 'fan') a += 4;
    }
    this.v = Math.max(4, this.v + a * dt);
    // Fang
    if (this.mudT > 0) { this.mudT -= dt; this.v *= 1 - dt * (this.equip.wheels === 'oldcart' ? 0.3 : 1.4); }

    // --- Moviment
    // Vent lateral a la costa
    if (C.wind && !bellOn) {
      this.windT -= dt;
      if (this.windT < 0) {
        // Primer s'avisa (amb la direcció) i al cap d'un moment bufa
        const dir = Math.random() < 0.5 ? -1 : 1;
        this.windNext = dir * (0.8 + Math.random() * 1.2);
        this.windWarnT = TUNING.windWarn;
        this.windT = TUNING.windWarn + 5 + Math.random() * 6;
        UI.warn(dir < 0 ? '« Ràfega de vent' : 'Ràfega de vent »', '#bfe4f7', TUNING.windWarn + 1.6);
      }
      if (this.windWarnT > 0) {
        this.windWarnT -= dt;
        if (this.windWarnT <= 0) { this.wind = this.windNext; this.windDur = 1.6; }
      }
      if (this.windDur > 0) { this.windDur -= dt; this.x += this.wind * dt; }
    }
    this.x += Math.sin(this.yaw) * this.v * dt;
    this.s += Math.cos(this.yaw) * this.v * dt;
    // Salt
    if (this.onRamp) {
      // Si surt de la rampa pel costat, cau
      if (!this.objs.some((o) => o.type === 'ramp' && !o.used && Math.abs(o.s - this.s) < o.l / 2 + 0.3 && Math.abs(o.x - this.x) < o.w / 2 + 0.2)) this.onRamp = false;
    }
    if (!this.onRamp && (this.air > 0 || this.vy > 0)) {
      this.vy -= TUNING.gravity * dt;
      this.air += this.vy * dt;
      this.airT += dt;
      if (this.air <= 0) this.land();
    }
    // Vorals: bales de palla, murs i públic
    this.edgeCd -= dt;
    const lim = R - TUNING.carHalfW;
    if (Math.abs(this.x) > lim) {
      const side = Math.sign(this.x);
      this.x = side * lim;
      const lat = Math.abs(Math.sin(this.yaw) * this.v);
      const bed = this.equip.chassis === 'bed';
      if (this.edgeCd <= 0 && lat > 2.2) {
        const dmg = TUNING.edgeDamage * clamp(lat / 6, 0.3, 1.6) * (bed ? 0.35 : 1) * (bellOn ? 0.5 : 1);
        this.damage(dmg, false);
        this.edgeCd = 0.45;
        Sfx.scrape(); Sfx.hit(false, lat / 8);
        this.shake = Math.max(this.shake, 0.25);
        const p = Road.world(this.s, this.x + side * 0.9, 0.5);
        this.fx.burst(10, p, 0.6, Object.assign(this.carVel(0.8), { color: [0xe2bf66, 0xffd27a, 0xc9a24a], life: 0.5, size: 0.14, spd: 4, up: 3 }));
      }
      // Rebot cap a dins: mai no es queda enganxat al voral
      if (side * this.yaw > -0.1) this.yaw = -side * (bed ? 0.22 : 0.14);
      if (this.edgeCd > 0.4) this.v *= bed ? 0.97 : 0.92;
    }

    // --- Gadget
    this.updateGadget(dt, input);

    // --- Objectes
    this.updateObjects(dt);
    this.spawnAhead();
    this.tutorialUpdate(dt);
    Road.update(this.s);

    // --- Medalles en ruta
    const meds = MODES[this.mode].medals;
    if (this.medalIdx < 3 && this.s >= meds[this.medalIdx]) {
      UI.toast('Medalla de ' + MEDAL_NAMES[this.medalIdx] + '!', ['#e0a36a', '#e6ebf2', '#ffcf3a'][this.medalIdx], true);
      Sfx.medal();
      // confeti davant del cotxe i viatjant amb ell (sense fre) perquè no passi per la càmera
      const p = Road.world(this.s + 10, this.x, 3.5);
      this.fx.burst(40, p, 4, Object.assign(this.carVel(1), { color: PALETTE_CONFETTI, life: 2.2, size: 0.14, spd: 4, up: 4, g: 4, drag: 0 }));
      this.medalIdx++;
    }
    // --- Línia d'arribada (medalla d'Or)
    if (this.s >= this.goal && !this.over) { this.arrive(); return; }
    // --- Puntuació, fantasma i estadístiques
    this.score = Math.floor(this.s) + Math.floor(this.style);
    this.ghostT += dt;
    if (this.ghostT >= 1 / TUNING.ghostRate) {
      this.ghostT = 0;
      this.ghostRec.push([+this.t.toFixed(2), +this.s.toFixed(1), +this.x.toFixed(2), +this.yaw.toFixed(2), +this.air.toFixed(2)]);
    }
    if (this.s > 500 && !this.usedGadget && !Save.data.skills.noGadget) this.skill('noGadget');
    // Fum quan l'andròmina està tocada
    if (this.integrity < 35 && Math.random() < dt * 12) {
      const p = Road.world(this.s, this.x, 1.3 + this.air);
      this.fx.emit({ x: p.x, y: p.y, z: p.z, vy: 1.5, vx: (Math.random() - 0.5), vz: (Math.random() - 0.5), life: 1.2, size: 0.35, color: 0x555555, g: -1, drag: 1, grow: 2 });
    }
    // Partícules de derrapada i pols
    if (this.air <= 0 && (this.drifting || (circ === 'bosc' && this.v > 12)) && Math.random() < dt * (this.drifting ? 30 : 6)) {
      for (const side of [-0.8, 0.8]) {
        const p = Road.world(this.s - 1, this.x + side, 0.1);
        const col = circ === 'bosc' ? [0xc9a77a, 0xb48a5a] : circ === 'festa' ? [0xbdb3a6, 0x9a9088] : [0xdddddd, 0xbbbbbb];
        const cv = this.carVel(0.5);
        this.fx.emit({ x: p.x, y: p.y, z: p.z, vy: 1 + Math.random(), vx: cv.vx + (Math.random() - 0.5) * 2, vz: cv.vz + (Math.random() - 0.5) * 2, life: 0.7, size: 0.16, color: pick(col), g: -0.5, drag: 2, grow: 1.3 });
      }
      if (this.drifting && this.equip.chassis === 'boiler') {
        const p = Road.world(this.s, this.x, 2.2);
        this.fx.emit({ x: p.x, y: p.y, z: p.z, vy: 3, life: 1, size: 0.4, color: 0xffffff, g: -2, drag: 1.5, grow: 3 });
      }
    }
    if (C.cobbles && this.air <= 0) this.shake = Math.max(this.shake, 0.015 * clamp(this.v / 20, 0, 1));
    // Confeti a la festa
    if (circ === 'festa' && Math.random() < dt * 8) {
      const p = Road.world(this.s + 20 + Math.random() * 20, (Math.random() - 0.5) * 12, 7);
      this.fx.emit({ x: p.x, y: p.y, z: p.z, vy: -0.5, vx: Math.random() - 0.5, vz: Math.random() - 0.5, life: 4, size: 0.12, color: pick(PALETTE_CONFETTI), g: 0.8, drag: 1.5 });
    }

    // Paperets que cauen a Festa Major (ambient, sense tapar obstacles)
    if (circ === 'festa' && !this.reducedMotion && Math.random() < dt * 5) {
      const p = Road.world(this.s + 14 + Math.random() * 26, (Math.random() < 0.5 ? -1 : 1) * (R + 0.6), 4.5 + Math.random() * 2);
      this.fx.emit({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 1.4, vy: -0.4, vz: (Math.random() - 0.5) * 1.4, life: 3.2, size: 0.12, color: pick(PALETTE_CONFETTI), g: 0.9, drag: 1.6 });
    }
    Sfx.update({ speed: this.v, surface: C.road, drifting: this.drifting, air: this.air > 0.05, hiss: gd.state === 'active' && gd.id === 'extinguisher', fan: gd.state === 'active' && gd.id === 'fan', fanIdle: gd.id === 'fan' });
    Sfx.tickAmbience(this.t);
    this.render(dt, steer);
    UI.hud(this);
  },

  // Velocitat de món del vehicle (perquè les partícules no se'n vagin contra la càmera)
  carVel(k) {
    const h = Road.sample(this.s).h + this.yaw;
    return { vx: Math.sin(h) * this.v * k, vz: -Math.cos(h) * this.v * k };
  },

  mult() {
    let m = 1 + Math.min(3, Math.floor(this.driftT));
    if (this.gadget.id === 'bell' && this.gadget.state === 'active') m *= 2;
    return m;
  },

  endDrift() {
    if (!this.drifting) return;
    this.drifting = false;
    const tt = this.driftT;
    if (tt > 0.5) {
      const boost = Math.min(tt, 2) * TUNING.driftBoostPerSec * (0.6 + this.stat.D / 12);
      this.v += boost;
      UI.toast('Derrapada ' + tt.toFixed(1) + ' s  ×' + this.mult(), '#ff8a2a');
      Sfx.whoosh();
    }
    this.driftT = 0;
  },

  land() {
    this.air = 0; this.vy = 0;
    if (this.airT > 0.35) {
      const pts = Math.round(this.airT * 150 * this.mult());
      this.style += pts;
      this.airSum += this.airT;
      UI.toast('Salt ' + this.airT.toFixed(1) + ' s  +' + pts, '#5fb8f2');
      Sfx.thud();
      this.shake = Math.max(this.shake, 0.3);
      const p = Road.world(this.s, this.x, 0.1);
      this.fx.burst(12, p, 1.5, { color: [0xd8c8a2, 0xbbbbbb], life: 0.7, size: 0.18, spd: 5, up: 2, g: 2, drag: 2, grow: 1.2 });
    }
    this.airT = 0;
  },

  damage(amount, obstacleHit) {
    if (this.over) return;
    const resMul = 1.6 - this.stat.R * 0.1;
    let d = amount * resMul;
    if (obstacleHit && this.equip.wheels === 'mono' && this.t - this.lastHit < 2.5) d *= 1.6;
    if (obstacleHit) this.lastHit = this.t;
    if (this.tutorial && this.tut) d *= 0.5;
    this.integrity -= d;
    UI.flashDamage();
    if (this.integrity <= 0) { this.integrity = 0; this.crash(); }
  },

  updateGadget(dt, input) {
    const g = this.gadget, P = PARTS[g.id];
    if (g.state === 'none') return;
    if (g.state === 'active') {
      g.t -= dt;
      if (g.id === 'extinguisher' && Math.random() < dt * 40) {
        const p = Road.world(this.s - 1.6, this.x, 1.0 + this.air), cv = this.carVel(0.6);
        this.fx.emit({ x: p.x, y: p.y, z: p.z, vx: cv.vx + (Math.random() - 0.5) * 2, vy: Math.random(), vz: cv.vz + (Math.random() - 0.5) * 2, life: 0.8, size: 0.25, color: 0xffffff, g: -1, drag: 3, grow: 1.8 });
      }
      if (g.id === 'fan') {
        for (const o of this.objs) if (o.kind === 'obs' && o.def.light && o.state !== 'knocked' && o.s - this.s > 0 && o.s - this.s < 30 && Math.abs(o.x - this.x) < 3.5) this.knock(o, 1.2, true);
      }
      if (g.t <= 0) { g.state = 'cool'; g.t = P.cool; }
    } else if (g.state === 'cool') {
      g.t -= dt;
      if (g.t <= 0) { g.state = 'ready'; Sfx.click(); }
    }
    if (input.gadget && g.state === 'ready' && !this.over) {
      g.state = 'active'; g.t = P.dur;
      this.usedGadget = true;
      if (g.id === 'extinguisher') Sfx.turbo();
      if (g.id === 'horn') {
        Sfx.honk();
        let n = 0;
        for (const o of this.objs) if (o.kind === 'obs' && !o.def.soft && o.state !== 'knocked' && o.s - this.s > -2 && o.s - this.s < 70 && Math.abs(o.x - this.x) < 7) { this.knock(o, 1.5, true); n++; }
        const pts = (150 + n * 100) * this.mult();
        this.style += pts;
        UI.toast('Botzina! +' + pts, '#ffcf3a');
      }
      if (g.id === 'bell') { Sfx.bellRing(); UI.toast('Campana: estil ×2', '#ffcf3a'); }
      if (g.id === 'fan') UI.toast('Turbina!', '#bfe4f7');
    }
  },

  // Fa volar un obstacle (xoc, botzina o turbina)
  knock(o, power, side) {
    o.state = 'knocked';
    const p = o.mesh.position;
    const dir = side ? Math.sign(o.x - this.x || 1) : (Math.random() - 0.5);
    const road = Road.sample(o.s);
    const rx = Math.cos(road.h), rz = Math.sin(road.h), fx = Math.sin(road.h), fz = -Math.cos(road.h);
    const sp = (side ? 8 : 6) * power;
    o.fly = { vx: rx * dir * sp + fx * this.v * 0.6, vy: 5 + Math.random() * 4 * power, vz: rz * dir * sp + fz * this.v * 0.6, spin: (Math.random() - 0.5) * 12, life: 1.6 };
    void p;
  },

  updateObjects(dt) {
    const R = TUNING.roadHalf, hw = TUNING.carHalfW, hl = TUNING.carHalfL;
    for (let i = this.objs.length - 1; i >= 0; i--) {
      const o = this.objs[i];
      // Recicla el que queda enrere
      if (o.s < this.s - 25 || (o.state === 'knocked' && o.fly.life <= 0) || o.state === 'gone') {
        this.releaseObj(o); this.objs.splice(i, 1); continue;
      }
      if (o.state === 'knocked') {
        o.fly.life -= dt; o.fly.vy -= 18 * dt;
        o.mesh.position.x += o.fly.vx * dt; o.mesh.position.y += o.fly.vy * dt; o.mesh.position.z += o.fly.vz * dt;
        o.mesh.rotation.x += o.fly.spin * dt; o.mesh.rotation.z += o.fly.spin * 0.7 * dt;
        continue;
      }
      // Moviments
      if (o.state === 'drive') { o.s += o.vs * dt; }
      if (o.state === 'wait' && o.s - this.s < 42) o.state = 'cross';
      // Avís anticipat d'obstacles mòbils
      if (o.kind === 'obs' && o.def.moving && !o.warned && o.s > this.s && o.s - this.s < TUNING.hazardWarnDist) {
        o.warned = true;
        const nm = o.def.name;
        if (o.def.moving === 'cross') UI.warn(o.dir > 0 ? '⚠ ' + nm + ' a la vista! »' : '« ' + nm + ' a la vista! ⚠', '#ffcf3a', 2.2);
        else UI.warn('⚠ ' + nm + ' al davant!', '#ffcf3a', 2.2);
      }
      if (o.state === 'cross') { o.x += o.dir * 2.6 * dt; if (Math.abs(o.x) > R + 3 && Math.sign(o.x) === o.dir) o.state = 'gone'; }
      // Animacions
      if (o.kind === 'bolt') { o.mesh.children[0].rotation.y += dt * 4; }
      if (o.kind === 'wrench') { o.mesh.children[0].rotation.y += dt * 2.5; o.mesh.children[0].position.y = Math.sin(this.t * 3) * 0.15; }
      if (o.type === 'boar' || o.type === 'crowd') o.mesh.children[0].position.y = Math.abs(Math.sin(this.t * 10)) * 0.12;
      this.placeObj(o);

      const dsv = o.s - this.s, dx = o.x - this.x;
      if (o.kind === 'deco' || Math.abs(dsv) > 8) continue;
      // Recollibles
      if (o.kind === 'bolt' || o.kind === 'wrench') {
        if (Math.abs(dsv) < 1.4 && Math.abs(dx) < 1.3 && Math.abs(this.air + 0.8 - o.h) < 1.6) this.collect(o);
        continue;
      }
      const overl = Math.abs(dsv) < o.l / 2 + hl && Math.abs(dx) < o.w / 2 + hw;
      const soft = o.def.soft;
      if (soft === 'ramp') {
        // L'andròmina puja per la rampa i surt disparada pel cantell alt
        const onTop = Math.abs(dx) < o.w / 2 + 0.2;
        const u = (o.l / 2 - dsv) / o.l; // 0 = començament baix, 1 = cantell alt
        if (onTop && !o.used && u > 0 && u < 1 && this.vy <= 0 && this.air <= 0.9 * u + 0.15) {
          this.onRamp = true;
          this.air = 0.9 * u; this.vy = 0;
          if (this.drifting) this.endDrift();
        } else if (onTop && !o.used && u >= 1 && this.onRamp) {
          o.used = true; this.onRamp = false;
          this.air = 0.9; this.vy = Math.min(10, this.v * TUNING.jumpFactor); this.airT = 0;
          Sfx.jump(); UI.toast('Rampa!', '#d39a5a');
        }
        continue;
      }
      if (soft === 'mud') {
        if (overl && this.air <= 0) {
          if (!o.hit) { o.hit = true; Sfx.splash(); UI.toast('Fang!', '#8a6a4a'); }
          this.mudT = 0.15;
          if (Math.random() < dt * 30) { const p = Road.world(this.s - 1, this.x + (Math.random() - 0.5) * 1.6, 0.1); this.fx.emit({ x: p.x, y: p.y, z: p.z, vy: 3 + Math.random() * 2, vx: (Math.random() - 0.5) * 3, vz: (Math.random() - 0.5) * 3, life: 0.8, size: 0.2, color: 0x5a3a1a, g: 12 }); }
        }
        continue;
      }
      if (soft === 'pothole') {
        if (overl && this.air <= 0 && !o.hit) {
          o.hit = true;
          if (this.equip.wheels === 'oldcart') { UI.toast('Clot? Quin clot?', '#d39a5a'); continue; }
          this.damage(TUNING.potholeDamage, true);
          this.vy = 2.6; this.air = 0.02; this.v *= 0.93;
          this.shake = Math.max(this.shake, 0.35);
          Sfx.thud();
        }
        continue;
      }
      // Obstacles sòlids
      if (overl && !o.hit && this.air < 0.9) {
        o.hit = true;
        this.hits++;
        const heavy = !o.def.light;
        const sideHit = Math.abs(dx) > o.w / 2 + hw - 0.5;
        let dmg = TUNING.hitDamage * (0.55 + clamp(this.v / this.vmax, 0, 1.3) * 0.6) * (heavy ? 1.15 : 0.7);
        if (sideHit && this.equip.chassis === 'bed') dmg *= 0.45;
        this.damage(dmg, true);
        this.v *= heavy ? 0.62 : 0.85;
        this.yaw += (dx > 0 ? -1 : 1) * 0.25;
        if (this.drifting) this.endDrift();
        this.shake = Math.max(this.shake, heavy ? 0.7 : 0.4);
        const metal = ['icetruck', 'drinks', 'lounger'].includes(o.type) || ['tub', 'cart', 'boiler', 'bed'].includes(this.equip.chassis);
        Sfx.hit(metal, 0.9);
        const p = Road.world(this.s + 1.2, this.x, 0.8);
        this.fx.burst(18, p, 1, Object.assign(this.carVel(0.6), { color: metal ? [0xffe27a, 0xffffff, 0xffb000] : [0xd39a5a, 0x8d5a2b, 0xe2bf66], life: 0.8, size: metal ? 0.1 : 0.16, spd: 7, up: 6, g: 14 }));
        if (o.type !== 'icetruck' && o.type !== 'log' && o.type !== 'giant') this.knock(o, heavy ? 0.6 : 1.1, false);
        else if (o.type === 'icetruck') { o.vs += 3; }
        UI.toast(pick(['Patapam!', 'Nyec!', 'Ai, ai, ai!', 'Cataplof!']) + ' ' + OBSTACLES[o.type].name, '#e8423f');
        continue;
      }
      // Near Miss
      if (!o.passed && dsv < -(o.l / 2 + hl)) {
        o.passed = true;
        if (!o.hit && this.air < 0.9 && o.state !== 'wait') {
          const gap = Math.abs(dx) - (o.w / 2 + hw);
          if (gap >= 0 && gap < TUNING.nearMissGap) {
            this.nearMiss++;
            const pts = 50 * this.mult();
            this.style += pts;
            UI.toast('A tocar! +' + pts, '#5dff9a');
            Sfx.whoosh();
            if (this.nearMiss >= 8 && !Save.data.skills.nearMiss) this.skill('nearMiss');
          }
        }
      }
    }
  },

  collect(o) {
    o.state = 'gone';
    const p = o.mesh.position;
    if (o.kind === 'bolt') {
      this.bolts++;
      Sfx.bolt();
      this.fx.burst(5, p, 0.3, { color: [0xffd84a, 0xfff2a8], life: 0.5, size: 0.12, spd: 3, up: 3, g: 4 });
    } else {
      const low = this.integrity < TUNING.integrityMax * 0.2;
      this.integrity = Math.min(TUNING.integrityMax, this.integrity + TUNING.wrenchRepair);
      Sfx.repair();
      UI.toast('Reparada! +' + TUNING.wrenchRepair + '%', '#5dff9a');
      this.fx.burst(14, p, 0.6, { color: [0x5dff9a, 0xffffff], life: 0.8, size: 0.14, spd: 4, up: 4, g: 3 });
      if (low && !Save.data.skills.lastRepair) this.skill('lastRepair');
      if (this.tut) this.tut.wrenchTaken = true;
    }
  },

  skill(id) {
    Save.data.skills[id] = true;
    Save.data.bolts += SKILLS[id].bolts;
    this.newSkills.push(id);
    Save.store();
    UI.toast('Medalla: ' + SKILLS[id].name + ' (+' + SKILLS[id].bolts + ' cargols)', '#ffcf3a', true);
    Sfx.medal();
  },

  // ---------- Final de partida ----------
  crash() {
    this.over = true;
    this.endDrift();
    Sfx.crash();
    Sfx.silenceRun();
    this.shake = 1;
    // Les rodes i el pilot surten volant
    const parts = [];
    const f = new THREE.Vector3();
    this.car.root.getWorldDirection(f);
    for (const w of this.car.wheels) parts.push({ obj: w.piv, v: new THREE.Vector3((Math.random() - 0.5) * 6, 4 + Math.random() * 5, (Math.random() - 0.5) * 6).addScaledVector(f, -this.v * 0.5), spin: (Math.random() - 0.5) * 14 });
    parts.push({ obj: this.car.gadget, v: new THREE.Vector3((Math.random() - 0.5) * 4, 6, (Math.random() - 0.5) * 4), spin: 5 });
    const p = Road.world(this.s, this.x, 0.8);
    this.fx.burst(40, p, 1.2, { color: [0xd39a5a, 0x8d5a2b, 0xffffff, 0x555555, 0xffcf3a], life: 1.6, size: 0.22, spd: 9, up: 8, g: 14 });
    this.wreck = { t: 0, parts };
  },

  // Arribada: celebració i frenada suau abans del resum
  arrive() {
    this.over = true; this.finished = true;
    this.endDrift();
    this.arrival = { t: 0 };
    Sfx.silenceRun(); Sfx.fanfare();
    UI.toast('ARRIBADA! ' + fmtTime(this.raceT), '#ffcf3a', true);
    App.confetti();
    for (let k = 0; k < 3; k++) {
      const p = Road.world(this.s + 16 + k * 4, (k - 1) * 3.5, 6);
      this.fx.burst(40, p, 4, Object.assign(this.carVel(0.6), { color: PALETTE_CONFETTI, life: 3, size: 0.12, spd: 4, up: 3, g: 2.5, drag: 1.2 }));
    }
  },

  updateArrival(dt) {
    const A = this.arrival;
    A.t += dt;
    this.v = Math.max(0, this.v - dt * 9);
    this.s += this.v * dt;
    this.yaw *= 1 - dt * 3;
    this.steerVis = lerp(this.steerVis, 0, dt * 4);
    if (Math.random() < dt * 20) {
      const p = Road.world(this.s + 8 + Math.random() * 6, (Math.random() - 0.5) * 10, 6);
      this.fx.emit({ x: p.x, y: p.y, z: p.z, vx: Math.random() - 0.5, vy: -0.5, vz: Math.random() - 0.5, life: 3, size: 0.14, color: pick(PALETTE_CONFETTI), g: 1, drag: 1.5 });
    }
    this.render(dt, 0);
    this.car.pilot.armL.rotation.x = this.car.pilot.armR.rotation.x = 2.2 + Math.sin(A.t * 10) * 0.35;
    if (A.t > 2.6 && !A.done) { A.done = true; this.finish(); }
  },

  updateWreck(dt) {
    const W = this.wreck;
    W.t += dt;
    this.v *= 1 - dt * 2.2;
    this.s += this.v * dt;
    for (const q of W.parts) {
      q.v.y -= 18 * dt;
      q.obj.position.addScaledVector(q.v, dt);
      if (q.obj.position.y < 0.3) { q.obj.position.y = 0.3; q.v.y *= -0.3; q.v.x *= 0.7; q.v.z *= 0.7; }
      q.obj.rotation.x += q.spin * dt;
    }
    this.car.body.rotation.z = lerp(this.car.body.rotation.z, 1.2, dt * 3);
    this.car.pilot.group.rotation.x = lerp(this.car.pilot.group.rotation.x, -1.2, dt * 4);
    this.fx.update(dt);
    if (W.t > 1.8 && !W.done) { W.done = true; this.finish(); }
  },

  finish() {
    UI.warnOff();
    this.active = false;
    Sfx.silenceRun();
    const D = Save.data, S = D.stats, mode = this.mode;
    const m = Math.floor(this.s);
    const res = { mode, m, finished: this.finished, time: this.finished ? this.raceT : null, score: this.score, bolts: this.bolts, nearMiss: this.nearMiss, maxDrift: this.maxDrift, air: this.airSum, newMedals: [], newSkills: this.newSkills.slice(), unlocks: [], rank: 0, ghostDelta: null };
    // Cargols i estadístiques
    D.bolts += this.bolts;
    S.boltsTotal += this.bolts; S.driftTotal += this.driftSum; S.hitsTotal += this.hits; S.runs++;
    if (this.equip.wheels === 'barrow') S.bestBarrow = Math.max(S.bestBarrow, m);
    S.bestNearMiss = Math.max(S.bestNearMiss, this.nearMiss);
    if (BASIC_CHASSIS.includes(this.equip.chassis)) S.bestBasic = Math.max(S.bestBasic, m);
    if (mode === 'travessia') S.bestTravessia = Math.max(S.bestTravessia, this.circuits.size >= 2 ? Math.max(m, TUNING.travessiaEvery) : m);
    // Medalles per distància
    const med = MODES[mode].medals;
    const got = med.filter((x) => m >= x).length;
    const prev = D.medals[mode] || 0;
    for (let i = prev; i < got; i++) { res.newMedals.push(i); D.bolts += MEDAL_BOLTS[i]; }
    D.medals[mode] = Math.max(prev, got);
    // Rècords (top 3)
    const list = D.records[mode] || [];
    const entry = { m, time: res.time, score: this.score, parts: Object.assign({}, this.equip), date: Date.now() };
    list.push(entry);
    // Primer qui arriba a meta (menys temps), després qui va més lluny
    list.sort((a, b) => ((a.time != null) === (b.time != null) ? (a.time != null ? a.time - b.time : b.m - a.m) : (a.time != null ? -1 : 1)) || b.score - a.score);
    res.rank = list.indexOf(entry) + 1;
    D.records[mode] = list.slice(0, 3);
    if (res.rank > 3) res.rank = 0;
    // Fantasma: es desa la millor baixada
    if (res.rank === 1) D.ghosts[mode] = { equip: Object.assign({}, this.equip), d: this.ghostRec };
    // Peces secretes
    for (const id in SECRETS) {
      const sc = SECRETS[id];
      if (!D.owned[sc.part] && sc.progress(D) >= 1) { D.owned[sc.part] = true; res.unlocks.push(sc.part); }
    }
    Save.store();
    this.lastResult = res;
    if (this.ghostCar) this.ghostCar.root.visible = false;
    UI.showResults(res);
  },

  // ---------- Dibuix ----------
  render(dt, steer) {
    const car = this.car, cam = World.camera;
    const p = Road.world(this.s, this.x, this.air);
    const roadH = Road.sample(this.s).h;
    const grade = Road.sample(this.s).grade;
    const H = roadH + this.yaw + this.driftVis * 0.6;
    car.root.position.set(p.x, p.y, p.z);
    car.root.rotation.set(Math.atan(grade) + (this.air > 0 ? -this.vy * 0.015 : 0), -H, 0);
    car.body.rotation.z = this.wreck ? car.body.rotation.z : -this.steerVis * 0.12 - this.driftVis * 0.15;
    if (this.integrity < 35 && !this.wreck) car.body.position.x = (Math.random() - 0.5) * 0.04;
    car.shadow.position.y = -this.air + 0.03;
    car.shadow.material.opacity = 0.28 / (1 + this.air * 0.5);
    if (!this.wreck) for (const w of car.wheels) w.spin.rotation.x -= this.v * dt / w.r;
    // Pilot expressiu
    const pt = car.pilot;
    pt.torso.rotation.z = -this.steerVis * 0.25 - this.driftVis * 0.2;
    pt.torso.rotation.x = -clamp(this.v / 40, 0, 0.35) + (this.air > 0 ? 0.25 : 0);
    pt.head.rotation.y = this.steerVis * 0.35;
    const bump = this.shake > 0.1 ? (Math.random() - 0.5) * this.shake * 0.2 : 0;
    pt.head.position.y = 0.82 + bump;
    pt.armL.rotation.x = this.air > 0.5 ? 1.9 : 0; pt.armR.rotation.x = this.air > 0.5 ? 1.9 : 0;
    for (let i = 0; i < pt.scarf.length; i++) {
      const sg = pt.scarf[i];
      sg.rotation.x = (i === 0 ? 0.9 : 0.15) + Math.sin(this.t * (8 + this.v * 0.4) + i * 1.3) * (0.15 + this.v / 120);
      sg.rotation.y = Math.sin(this.t * 6 + i) * 0.2 + this.steerVis * 0.15;
    }
    if (car.gfx.blades) car.gfx.blades.rotation.z += dt * (this.gadget.state === 'active' ? 40 : 10);
    if (car.gfx.flag) car.gfx.flag.rotation.y = Math.sin(this.t * 9) * 0.25 + this.steerVis * 0.3;
    if (car.gfx.bell) car.gfx.bell.rotation.x = this.gadget.state === 'active' ? Math.sin(this.t * 12) * 0.6 : Math.sin(this.t * 3) * 0.1;

    // Fantasma
    if (this.ghost && this.ghostCar && this.active) {
      const d = this.ghost.d;
      while (this.ghostIdx < d.length - 2 && d[this.ghostIdx + 1][0] < this.t) this.ghostIdx++;
      const a = d[this.ghostIdx], b = d[Math.min(this.ghostIdx + 1, d.length - 1)];
      const u = b[0] > a[0] ? clamp((this.t - a[0]) / (b[0] - a[0]), 0, 1) : 0;
      const gs = lerp(a[1], b[1], u), gx = lerp(a[2], b[2], u), gy = lerp(a[3], b[3], u), ga = lerp(a[4], b[4], u);
      const finished = this.t > d[d.length - 1][0];
      this.ghostCar.root.visible = !finished && Math.abs(gs - this.s) < 120;
      const gp = Road.world(gs, gx, ga);
      this.ghostCar.root.position.set(gp.x, gp.y, gp.z);
      this.ghostCar.root.rotation.set(0, -(gp.h + gy), 0);
      for (const w of this.ghostCar.wheels) w.spin.rotation.x -= 20 * dt / w.r;
      this.ghostDelta = finished ? null : this.s - gs;
    } else this.ghostDelta = null;

    // Càmera de persecució
    const portrait = innerHeight > innerWidth;
    const fH = roadH + this.yaw * 0.5 + this.driftVis * 0.25;
    const fx = Math.sin(fH), fz = -Math.cos(fH);
    const dist = (portrait ? 8.2 : 6.4) + this.v * 0.07;
    const hgt = (portrait ? 3.7 : 2.9) + this.v * 0.025;
    const target = new THREE.Vector3(p.x - fx * dist, p.y - this.air * 0.5 + hgt, p.z - fz * dist);
    if (!this.cam.pos) this.cam.pos = target.clone();
    this.cam.pos.lerp(target, 1 - Math.exp(-dt * 7));
    cam.position.copy(this.cam.pos);
    this.shake *= Math.exp(-dt * 5);
    if (this.shake > 0.01) cam.position.add(new THREE.Vector3((Math.random() - 0.5) * this.shake * 0.5, (Math.random() - 0.5) * this.shake * 0.5, 0));
    if (!this.reducedMotion && this.air <= 0 && this.v > 20) cam.position.y += Math.sin(this.t * (9 + this.v * 0.4)) * 0.018 * clamp((this.v - 20) / 10, 0, 1);
    cam.lookAt(p.x + fx * 5 + Math.cos(fH) * this.driftVis * 0.6, p.y - this.air * 0.3 + 1.1, p.z + fz * 5 + Math.sin(fH) * this.driftVis * 0.6);
    const fovK = this.reducedMotion ? 0.08 : 0.38;
    const fovT = (portrait ? 72 : 60) + clamp(this.v - 10, 0, 30) * fovK + (this.gadget.state === 'active' && this.gadget.id === 'extinguisher' ? 4 : 0);
    this.cam.fov = lerp(this.cam.fov, fovT, 1 - Math.exp(-dt * 3));
    if (Math.abs(cam.fov - this.cam.fov) > 0.05) { cam.fov = this.cam.fov; cam.updateProjectionMatrix(); }
    World.follow(car.root.position, Road.sample(this.s).y);
    if (this.crowd) this.crowd.update(this.t, this.s, this.circuitAt, this.goal);
    // Fanalets amb tremolor suau i feixos de llum que respiren (bosc)
    if (Road.mats) {
      Road.mats.glow.color.setScalar(this.reducedMotion ? 1 : 0.93 + Math.sin(this.t * 7.3) * 0.05 + Math.sin(this.t * 13.7) * 0.02);
      Road.mats.shaft.opacity = this.reducedMotion ? 0.18 : 0.16 + Math.sin(this.t * 0.9) * 0.04;
    }
    this.fx.update(dt);
    this.lines.update(dt, cam, this.v, this.reducedMotion ? 0 : (this.v - 16) / 12);
  }
};
const MEDAL_COLORS = ['#d08a4a', '#c9d1dc', '#ffcf3a'];
const PALETTE_CONFETTI = [0xe8423f, 0xffcf3a, 0x2f7fd8, 0x3fb26b, 0xff6fae, 0xff8a2a];
