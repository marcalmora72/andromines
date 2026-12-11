// ===== Arrencada, estats de l'aplicació, entrada i bucle =====
const Input = {
  keys: {}, touches: new Map(), gadgetEdge: false,
  init() {
    addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys[e.code] = true;
      if (e.code === 'Space') this.gadgetEdge = true;
      if (e.code === 'Escape' && App.state === 'race') App.pause(!App.paused);
    });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; this.touches.clear(); if (App.state === 'race' && Race.active && !Race.over) App.pause(true); });
    // Meitat esquerra / dreta de la pantalla
    const zone = $('touchZone');
    const set = (e) => {
      const side = e.clientX < innerWidth / 2 ? 'L' : 'R';
      this.touches.set(e.pointerId, side);
    };
    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      // La franja superior és del HUD (pausa/so): tocar-hi no ha de girar
      if (e.clientY < 84) return;
      set(e); Sfx.init(); try { zone.setPointerCapture(e.pointerId); } catch (err) {}
    });
    zone.addEventListener('pointermove', (e) => { if (this.touches.has(e.pointerId)) set(e); });
    const up = (e) => this.touches.delete(e.pointerId);
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up); zone.addEventListener('lostpointercapture', up);
    const gb = $('btnGadget');
    gb.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.gadgetEdge = true; gb.classList.add('pressed'); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) gb.addEventListener(ev, () => gb.classList.remove('pressed'));
    addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => e.preventDefault());
  },
  read() {
    let L = this.keys.KeyA || this.keys.ArrowLeft, R = this.keys.KeyD || this.keys.ArrowRight;
    // Amb dos dits, mana l'últim que ha tocat (abans es cancel·laven i no girava)
    let lastSide = null;
    for (const s of this.touches.values()) lastSide = s;
    if (lastSide === 'L') { L = true; R = false; } else if (lastSide === 'R') { R = true; L = false; }
    // El gadget premut durant el compte enrere no es perd: surt al «JA!»
    const inCountdown = typeof Race !== 'undefined' && Race.active && Race.countdown > 0;
    const g = inCountdown ? false : this.gadgetEdge;
    if (!inCountdown) this.gadgetEdge = false;
    const out = { left: !!L, right: !!R, gadget: g };
    $('padL').classList.toggle('on', out.left); $('padR').classList.toggle('on', out.right);
    return out;
  }
};

const App = {
  state: 'menu', paused: false, last: 0, t: 0,

  boot() {
    Save.load();
    Sfx.muted = Save.data.muted;
    World.init($('game'));
    Race.setup();
    // Carretera de fons per al menú
    Road.init(World.scene, () => Save.data.mode === 'travessia' ? 'costa' : Save.data.mode, 7, false);
    World.setWorkshopCar(Save.data.equip);
    UI.init();
    Input.init();
    addEventListener('resize', () => World.resize());
    this.go('menu');
    $('loading').remove();
    requestAnimationFrame((t) => this.loop(t));
  },

  go(state) {
    this.state = state;
    if (state === 'workshop') World.setWorkshopCar(Save.data.equip);
    if (state !== 'race') { Race.active = false; Sfx.silenceRun(); Sfx.setAmbience({ festa: state === 'workshop' ? 0.5 : 0.35 }); $('tutHint').classList.remove('on'); }
    UI.show(state);
  },

  startRace(tutorial) {
    Sfx.init();
    $('results').hidden = true; $('unlock').hidden = true;
    this.state = 'race';
    UI.show('race');
    Race.start({ mode: Save.data.mode, equip: Save.data.equip, tutorial });
    UI.countdown(3);
    Sfx.countdown(false);
  },

  pause(on) {
    if (this.state !== 'race' || !Race.active || Race.over) on = false;
    this.paused = on;
    if (on) { Input.touches.clear(); Input.keys = {}; }
    $('pause').hidden = !on;
    if (on) Sfx.silenceRun();
  },

  abort() {
    Race.active = false;
    this.go('workshop');
  },

  confetti() {
    const box = $('confetti');
    const cols = ['#e8423f', '#ffcf3a', '#2f7fd8', '#3fb26b', '#ff6fae', '#ff8a2a'];
    for (let i = 0; i < 70; i++) {
      const p = document.createElement('i');
      p.style.left = Math.random() * 100 + '%';
      p.style.background = cols[i % cols.length];
      p.style.animationDelay = Math.random() * 0.6 + 's';
      p.style.animationDuration = 1.8 + Math.random() * 1.4 + 's';
      p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      p.style.setProperty('--dx', (Math.random() * 30 - 15) + 'vw');
      box.appendChild(p);
      setTimeout(() => p.remove(), 3600);
    }
  },

  loop(now) {
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    this.t += dt;
    try {
      if (this.state === 'race') {
        if (!this.paused) Race.update(dt, Input.read());
        World.renderer.render(World.scene, World.camera);
      } else if (this.state === 'results') {
        World.renderer.render(World.scene, World.camera);
      } else {
        World.renderWorkshop(this.t, innerHeight > innerWidth * 1.05);
        Sfx.tickAmbience(this.t);
      }
    } catch (e) {
      console.error(e);
    }
    requestAnimationFrame((t) => this.loop(t));
  }
};

addEventListener('load', () => {
  if (typeof THREE === 'undefined') {
    $('loading').textContent = 'No s\'ha pogut carregar Three.js. Comprova la connexió i torna-ho a provar.';
    return;
  }
  App.boot();
});

// Accés per a proves automàtiques i depuració des de la consola
window.Andromines = { App, Race, Save, Road, World, UI, Input };
