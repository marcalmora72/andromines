// ===== Món: renderer, cel, llums, ambient per circuit i escena del taller =====
const World = {
  renderer: null, scene: null, camera: null, wScene: null, wCamera: null,
  env: null, mobile: false,

  init(canvas) {
    this.mobile = matchMedia('(pointer: coarse)').matches;
    const r = new THREE.WebGLRenderer({ canvas, antialias: !this.mobile || devicePixelRatio < 2, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, this.mobile ? 1.5 : 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = r;

    // --- Escena de la baixada
    const s = new THREE.Scene();
    s.fog = new THREE.FogExp2(0xbfe4f7, 0.009);
    this.scene = s;
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 600);
    // Cúpula del cel amb degradat
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { top: { value: new THREE.Color(0x3d9be0) }, bottom: { value: new THREE.Color(0xbfe4f7) }, sun: { value: new THREE.Color(0xfff3d6) }, sunDir: { value: new THREE.Vector3(0.3, 0.25, -1).normalize() } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; uniform vec3 sun; uniform vec3 sunDir; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.15,0.0,1.0); vec3 c = mix(bottom, top, h); float d = max(dot(normalize(vP), sunDir),0.0); c += sun*pow(d,180.0)*1.2 + sun*pow(d,8.0)*0.25; gl_FragColor = vec4(c,1.0); }',
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(450, 24, 12), this.skyMat);
    this.sky.renderOrder = -1;
    s.add(this.sky);
    this.hemi = new THREE.HemisphereLight(0xbfdfff, 0x8a6a4a, 0.55);
    s.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff3d6, 1.0);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera; sc.left = -18; sc.right = 18; sc.top = 18; sc.bottom = -18; sc.near = 1; sc.far = 90;
    this.sun.shadow.mapSize.set(this.mobile ? 1024 : 2048, this.mobile ? 1024 : 2048);
    this.sun.shadow.bias = -0.0008;
    s.add(this.sun); s.add(this.sun.target);
    // Mar (Costa)
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200, 1, 1), new THREE.MeshLambertMaterial({ color: 0x1f7fc0 }));
    this.sea.rotation.x = -Math.PI / 2;
    s.add(this.sea);

    // Núvols baixos instanciats (1 draw call), a la deriva lenta
    this.clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, fog: false }), 42);
    this.clouds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.clouds.frustumCulled = false;
    this.cloudData = [];
    for (let i = 0; i < 14; i++) {
      const cx = (hash(i, 91) - 0.5) * 520, cz = (hash(i, 92) - 0.5) * 520, cy = 42 + hash(i, 93) * 34, cs = 9 + hash(i, 94) * 14;
      for (let k = 0; k < 3; k++) this.cloudData.push({ x: cx + (k - 1) * cs * 0.75, y: cy + (k === 1 ? cs * 0.16 : 0), z: cz + (hash(i, 95 + k) - 0.5) * cs * 0.5, s: cs * (k === 1 ? 1 : 0.68) });
    }
    this._cm = new THREE.Matrix4(); this._cq = new THREE.Quaternion();
    this._cv = new THREE.Vector3(); this._cs = new THREE.Vector3();
    s.add(this.clouds);

    this.env = { sky: new THREE.Color(), fog: new THREE.Color(), sun: new THREE.Color(), amb: new THREE.Color(), dens: 0.009, sunI: 1, ambI: 0.6, w: { costa: 1, bosc: 0, festa: 0 } };
    this.setEnvInstant('costa');
    this.buildWorkshop();
    this.resize();
  },

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.wCamera) { this.wCamera.aspect = w / h; this.wCamera.updateProjectionMatrix(); }
  },

  setEnvInstant(c) {
    for (const k in this.env.w) this.env.w[k] = k === c ? 1 : 0;
    this.applyEnv();
  },

  // Barreja suau cap al circuit objectiu (Travessia)
  blendEnv(target, dt) {
    const w = this.env.w;
    for (const k in w) w[k] = lerp(w[k], k === target ? 1 : 0, clamp(dt * 0.7, 0, 1));
    this.applyEnv();
  },

  applyEnv() {
    const w = this.env.w, e = this.env;
    const mix = (prop) => { const c = new THREE.Color(0, 0, 0); for (const k in w) c.add(new THREE.Color(CIRCUITS[k][prop]).multiplyScalar(w[k])); return c; };
    const num = (prop) => { let v = 0; for (const k in w) v += CIRCUITS[k][prop] * w[k]; return v; };
    e.fog.copy(mix('fog')); e.sky.copy(mix('sky')); e.sun.copy(mix('sun')); e.amb.copy(mix('amb'));
    this.scene.fog.color.copy(e.fog);
    this.scene.fog.density = num('fogDensity');
    this.skyMat.uniforms.top.value.copy(e.sky);
    this.skyMat.uniforms.bottom.value.copy(e.fog);
    this.skyMat.uniforms.sun.value.copy(e.sun);
    this.sun.color.copy(e.sun); this.sun.intensity = num('sunI');
    this.hemi.color.copy(e.amb); this.hemi.intensity = num('ambI');
    this.sea.visible = w.costa > 0.05;
    this.renderer.setClearColor(e.fog);
  },

  // Segueix el jugador amb el cel, el sol (ombres) i el mar
  follow(pos, roadY) {
    this.sky.position.copy(this.camera.position);
    const sd = new THREE.Vector3(-0.5, 0.75, -0.45).normalize(); // sol baix: ombres llargues
    this.sun.position.set(pos.x + sd.x * 45, pos.y + sd.y * 45, pos.z + sd.z * 45);
    this.sun.target.position.copy(pos);
    this.skyMat.uniforms.sunDir.value.set(-sd.x, 0.12, -sd.z).normalize();
    this.sea.position.set(pos.x, roadY - 24, pos.z);
    // Núvols: embolcall al voltant del jugador i deriva lenta amb el vent
    if (this.clouds) {
      const t = performance.now() * 0.001, W = 520;
      for (let i = 0; i < this.cloudData.length; i++) {
        const c = this.cloudData[i];
        let dx = (c.x + t * 1.1 - pos.x) % W; if (dx > W / 2) dx -= W; if (dx < -W / 2) dx += W;
        let dz = (c.z - pos.z) % W; if (dz > W / 2) dz -= W; if (dz < -W / 2) dz += W;
        this._cv.set(pos.x + dx, roadY + c.y, pos.z + dz);
        this._cs.set(c.s, c.s * 0.34, c.s * 0.62);
        this._cm.compose(this._cv, this._cq, this._cs);
        this.clouds.setMatrixAt(i, this._cm);
      }
      this.clouds.instanceMatrix.needsUpdate = true;
    }
  },

  // --- Escena del taller: plataforma de fusta en una plaça de festa major
  buildWorkshop() {
    const s = new THREE.Scene();
    s.background = new THREE.Color(0x3a2a4a);
    s.fog = new THREE.Fog(0x3a2a4a, 18, 45);
    this.wScene = s;
    this.wCamera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    s.add(new THREE.HemisphereLight(0xffd9a8, 0x5a3a2a, 0.75));
    const key = new THREE.DirectionalLight(0xffc887, 0.9); key.position.set(4, 7, 5); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
    s.add(key);
    const rim = new THREE.DirectionalLight(0x9fb8ff, 0.4); rim.position.set(-5, 3, -4); s.add(rim);
    // Plataforma giratòria de fusta
    const plat = new THREE.Group();
    const top = M.cyl(3.2, 3.2, 0.3, 16, 0xb07a45, 0, -0.15, 0); top.receiveShadow = true; plat.add(top);
    for (let i = 0; i < 8; i++) { const z = -2.8 + i * 0.8; const b = M.box(2 * Math.sqrt(3.1 * 3.1 - z * z), 0.02, 0.05, 0x8d5a2b, 0, 0.01, z); plat.add(b); }
    plat.add(M.cyl(3.3, 3.4, 0.4, 16, 0x7a4d22, 0, -0.5, 0));
    s.add(plat);
    this.wPlat = plat;
    // Terra de llambordes i façanes al fons
    const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 24), M.mat(0x7a6a5a)); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.7; floor.receiveShadow = true; s.add(floor);
    Templates.build();
    const acc = new GeoAcc(), glow = new GeoAcc();
    const m = new THREE.Matrix4();
    for (let i = 0; i < 7; i++) {
      const a = -1.2 + i * 0.4, R = 16;
      m.compose(new THREE.Vector3(Math.sin(a) * R, -0.7, -Math.cos(a) * R), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + Math.PI / 2), new THREE.Vector3(1, 1, 1));
      acc.add(Templates.houses[(i * 5) % Templates.houses.length], m);
    }
    for (let i = 0; i < 3; i++) {
      const z = -7 - i * 3.5;
      m.compose(new THREE.Vector3(0, -0.7, z), new THREE.Quaternion(), new THREE.Vector3(1.05, 1, 1)); acc.add(Templates.bunting, m);
      glow.add(Templates.lanterns, m);
    }
    for (let i = 0; i < 9; i++) {
      const a = -1.1 + i * 0.28, R = 9;
      m.compose(new THREE.Vector3(Math.sin(a) * R, -0.7, -Math.cos(a) * R), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a), new THREE.Vector3(1, 1, 1));
      acc.add(i % 3 === 0 ? Templates.hay : Templates.people[i % 6], m);
    }
    const pm = new THREE.Mesh(new THREE.BufferGeometry(), VCOLOR_MAT()); acc.apply(pm); s.add(pm);
    const gm = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true })); glow.apply(gm); s.add(gm);
    this.wCar = null;
  },

  setWorkshopCar(equip) {
    if (this.wCar) this.wPlat.remove(this.wCar.root);
    this.wCar = buildAndromina(equip, false);
    this.wCar.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.wPlat.add(this.wCar.root);
  },

  renderWorkshop(t, portrait) {
    this.wPlat.rotation.y = t * 0.35;
    const c = this.wCamera;
    // menu: andròmina centrada a baix; taller: a l'esquerra del panell
    const menu = App.state === 'menu';
    const d = portrait ? 11 : menu ? 10.5 : 9.2;
    c.position.set(Math.sin(0.55) * d, portrait ? 4.2 : 3.4, Math.cos(0.55) * d);
    if (menu) c.lookAt(0, portrait ? 2.2 : 2.6, 0);
    else c.lookAt(portrait ? 0 : 2.4, portrait ? -1.6 : 0.6, portrait ? 0 : -1.2);
    if (this.wCar) {
      const sc = this.wCar.pilot.scarf;
      for (let i = 0; i < sc.length; i++) sc[i].rotation.x = Math.sin(t * 3 + i) * 0.25;
      if (this.wCar.gfx.blades) this.wCar.gfx.blades.rotation.z = t * 4;
      if (this.wCar.gfx.flag) this.wCar.gfx.flag.rotation.y = Math.sin(t * 2) * 0.3;
    }
    this.renderer.render(this.wScene, c);
  }
};
