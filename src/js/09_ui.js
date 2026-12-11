// ===== Interfície (DOM): menú, taller, HUD, resultats i avisos =====
const $ = (id) => document.getElementById(id);

const PART_ICONS = {
  crate: '📦', barrel: '🛢️', tub: '🛁', cart: '🛒', boiler: '🚂', bed: '🛏️',
  barrow: '🛞', scooter: '🛴', bike: '🚲', oldcart: '🐴', mono: '🎪',
  flag: '🚩', extinguisher: '🧯', horn: '📯', fan: '🌀', bell: '🔔'
};
const STAT_SHORT = ['Vel.', 'Derr.', 'Resist.'];

const UI = {
  tab: 'chassis',
  hudT: 0,
  undoEquip: null,     // muntatge anterior, per desfer amb un toc (sense tocar l'economia)
  justApplied: null,   // peça acabada de muntar, per ressaltar-la

  init() {
    $('btnTaller').onclick = () => { Sfx.init(); Sfx.click(); App.go('workshop'); };
    $('btnCursa').onclick = () => { Sfx.init(); App.startRace(!Save.data.tutorialDone); };
    $('btnEntrenament').onclick = () => { Sfx.init(); App.startRace(true); };
    $('btnBack').onclick = () => { Sfx.click(); App.go('menu'); };
    $('btnGo').onclick = () => { Sfx.init(); App.startRace(!Save.data.tutorialDone); };
    $('btnTut').onclick = () => { Sfx.init(); App.startRace(true); };
    $('ghostToggle').onchange = (e) => { Save.data.ghostOn = e.target.checked; Save.store(); };
    document.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => { Sfx.click(); this.tab = b.dataset.tab; this.renderWorkshop(); });
    $('btnPause').onclick = () => App.pause(true);
    $('btnResume').onclick = () => App.pause(false);
    $('btnQuit').onclick = () => { App.pause(false); App.abort(); };
    $('btnRetry').onclick = () => { Sfx.click(); App.startRace(false); };
    $('btnToWorkshop').onclick = () => { Sfx.click(); App.go('workshop'); };
    $('btnUnlockOk').onclick = () => { $('unlock').hidden = true; this.nextUnlock(); };
    for (const b of document.querySelectorAll('.btnMute')) b.onclick = () => { Save.data.muted = !Save.data.muted; Save.store(); Sfx.setMuted(Save.data.muted); this.refreshMute(); };
    this.refreshMute();
  },

  refreshMute() {
    for (const b of document.querySelectorAll('.btnMute')) { b.textContent = Save.data.muted ? 'So: no' : 'So: sí'; b.setAttribute('aria-pressed', Save.data.muted); }
  },

  show(screen) {
    for (const id of ['menu', 'workshop', 'hud', 'results', 'pause']) $(id).hidden = id !== screen && !(screen === 'race' && id === 'hud');
    document.body.dataset.screen = screen;
    if (screen === 'menu') this.renderMenu();
    if (screen === 'workshop') this.renderWorkshop();
  },

  renderMenu() {
    $('menuBolts').textContent = Save.data.bolts;
    $('menuMode').textContent = MODES[Save.data.mode].name;
  },

  boltIcon() { return '<span class="bolt" aria-hidden="true"></span>'; },

  // ---------- Taller ----------
  renderWorkshop() {
    const D = Save.data;
    $('wsBolts').innerHTML = this.boltIcon() + D.bolts + ' cargols';
    this.renderWsTip(D);
    const undoBtn = $('btnUndo');
    if (this.undoEquip && JSON.stringify(this.undoEquip) !== JSON.stringify(D.equip)) {
      undoBtn.hidden = false;
      undoBtn.textContent = '↩ Desfer muntatge (torna a ' + PARTS[this.undoEquip[this.undoCat || 'chassis']].name + ')';
      undoBtn.onclick = () => {
        D.equip = Object.assign({}, this.undoEquip); this.undoEquip = null;
        Save.store(); Sfx.click(); World.setWorkshopCar(D.equip);
        this.toast('Muntatge desfet', '#bfe4f7'); this.renderWorkshop();
      };
    } else undoBtn.hidden = true;
    document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === this.tab));
    $('ghostToggle').checked = D.ghostOn;
    const list = $('partList');
    if (this.tab === 'circuit') {
      list.innerHTML = Object.keys(MODES).map((k) => {
        const M2 = MODES[k], med = D.medals[k] || 0, rec = (D.records[k] || [])[0];
        const C = CIRCUITS[k];
        return '<button class="card mode' + (D.mode === k ? ' sel' : '') + '" data-mode="' + k + '">' +
          '<span class="swatch ' + k + '"></span><span class="cbody"><b>' + esc(M2.name) + '</b>' +
          '<small>' + (C ? esc(C.time) : 'Canvi de circuit cada 500 m') + '</small>' +
          '<span class="medals">' + [0, 1, 2].map((i) => '<i class="medal m' + i + (med > i ? ' got' : '') + '" title="' + MEDAL_NAMES[i] + ' ' + M2.medals[i] + ' m"></i><em>' + M2.medals[i] + ' m</em>').join('') + '</span>' +
          '<small>' + (rec ? 'Rècord: ' + (rec.time != null ? fmtTime(rec.time) + ' (a meta)' : rec.m + ' m') : 'Encara sense rècord') + '</small></span>' +
          (D.mode === k ? '<span class="tag on">✓ Triat</span>' : '<span class="tag act">Tria →</span>') + '</button>';
      }).join('') + this.recordsHtml(D.mode);
      list.querySelectorAll('[data-mode]').forEach((b) => b.onclick = () => { Sfx.click(); D.mode = b.dataset.mode; Save.store(); this.renderWorkshop(); });
    } else {
      // Ordre amable: muntada, teves, assequibles (barates primer), cares i secretes al final
      const rank = (id) => {
        const P = PARTS[id];
        if (D.equip[P.cat] === id) return 0;
        if (Save.isOwned(id)) return 1;
        if (P.price) return D.bolts >= P.price ? 2 : 3;
        return 4;
      };
      const ids = Object.keys(PARTS).filter((id) => PARTS[id].cat === this.tab)
        .sort((a, b) => rank(a) - rank(b) || (PARTS[a].price || 0) - (PARTS[b].price || 0));
      const nowSt = Race.statsOf(D.equip);
      list.innerHTML = ids.map((id) => {
        const P = PARTS[id], owned = Save.isOwned(id), eq = D.equip[P.cat] === id;
        const secretLocked = P.secret && !owned;
        let status = '', extra = '';
        if (eq) status = '<span class="tag on">✓ Muntada</span>';
        else if (owned) status = '<span class="tag act">Muntar →</span>';
        else if (P.price && D.bolts >= P.price) status = '<span class="tag buy">Comprar i muntar ' + this.boltIcon() + P.price + '</span>';
        else if (P.price) status = '<span class="tag poor">🔩 ' + P.price + ' · falten ' + (P.price - D.bolts) + '</span>';
        if (secretLocked) {
          const pr = clamp(SECRETS[P.secret].progress(D), 0, 1);
          extra = '<span class="secret">🔒 Secreta: ' + esc(SECRETS[P.secret].text) + '</span><span class="prog"><i style="width:' + (pr * 100).toFixed(0) + '%"></i></span>';
          status = '<span class="tag lock">🔒 ' + Math.floor(pr * 100) + '%</span>';
        }
        // Comparativa abans → després de la combinació sencera (només si canvia alguna cosa)
        let cmp = '';
        if (!eq && !secretLocked) {
          const cand = Object.assign({}, D.equip); cand[P.cat] = id;
          const after = Race.statsOf(cand);
          cmp = '<span class="cmp">' + after.map((v, i) => {
            const d = v - nowSt[i];
            return '<i class="' + (d > 0 ? 'up' : d < 0 ? 'down' : 'same') + '">' + STAT_SHORT[i] + ' ' + nowSt[i] + '→' + v + (d > 0 ? ' ▲' : d < 0 ? ' ▼' : '') + '</i>';
          }).join('') + '</span>';
        }
        return '<button class="card part' + (eq ? ' sel' : '') + (owned ? '' : ' locked') + (this.justApplied === id ? ' just' : '') + '" data-id="' + id + '" aria-label="' + esc(secretLocked ? 'Peça secreta' : P.name) + '">' +
          '<span class="picon" aria-hidden="true">' + (secretLocked ? '🔒' : (PART_ICONS[id] || '🔧')) + '</span>' +
          '<span class="cbody"><b>' + esc(secretLocked ? '???' : P.name) + '</b><small>' + esc(secretLocked ? 'Peça especial: fes el repte per guanyar-la' : P.desc) + '</small>' +
          cmp + extra + '</span>' + status + '</button>';
      }).join('');
      this.justApplied = null;
      list.querySelectorAll('[data-id]').forEach((b) => b.onclick = () => this.choosePart(b.dataset.id));
    }
    // Estadístiques de la combinació
    const st = Race.statsOf(D.equip);
    $('stats').innerHTML = ['Velocitat', 'Derrapada', 'Resistència'].map((n, i) =>
      '<div class="stat"><span>' + n + '</span><span class="bar"><i style="width:' + st[i] * 10 + '%"></i></span><b>' + st[i] + '</b></div>').join('');
    $('equipName').innerHTML = ['chassis', 'wheels', 'gadget'].map((c) =>
      '<span class="eqchip">' + (PART_ICONS[D.equip[c]] || '🔧') + ' ' + esc(PARTS[D.equip[c]].name) + '</span>').join('');
    $('wsMode').textContent = MODES[D.mode].name;
    $('btnTut').textContent = D.tutorialDone ? 'Repetir el tutorial' : 'Tutorial';
  },

  // Recomanació: la millora assequible més barata; si no, el proper objectiu
  renderWsTip(D) {
    const tip = $('wsTip');
    const buyable = Object.keys(PARTS).filter((id) => PARTS[id].price && !Save.isOwned(id))
      .sort((a, b) => PARTS[a].price - PARTS[b].price);
    if (!buyable.length) {
      tip.hidden = false;
      tip.innerHTML = '🎉 Ja tens totes les peces de botiga!<small>Només queden les secretes: mira el seu progrés a cada pestanya.</small>';
      tip.onclick = () => { Sfx.click(); };
      return;
    }
    const id = buyable[0], P = PARTS[id];
    tip.hidden = false;
    if (D.bolts >= P.price) {
      tip.innerHTML = '⭐ Millora següent: ' + (PART_ICONS[id] || '') + ' ' + esc(P.name) + ' · 🔩 ' + P.price +
        '<small>La pots comprar ara. Toca per anar-hi.</small>';
    } else {
      tip.innerHTML = '🔩 Proper objectiu: ' + (PART_ICONS[id] || '') + ' ' + esc(P.name) + ' · 🔩 ' + P.price +
        '<small>Et falten ' + (P.price - D.bolts) + ' cargols. Toca per veure-la.</small>';
    }
    tip.onclick = () => {
      Sfx.click(); this.tab = P.cat; this.renderWorkshop();
      const card = document.querySelector('[data-id="' + id + '"]');
      if (card) { card.scrollIntoView({ block: 'center', behavior: 'smooth' }); card.classList.add('just'); }
    };
  },

  recordsHtml(mode) {
    const list = Save.data.records[mode] || [];
    if (!list.length) return '<p class="note">Fes una baixada a ' + esc(MODES[mode].name) + ' per estrenar el teu top 3.</p>';
    return '<div class="records"><h3>Top 3 · ' + esc(MODES[mode].name) + '</h3><ol>' + list.map((r) =>
      '<li><b>' + (r.time != null ? fmtTime(r.time) : r.m + ' m') + '</b><span>' + r.score + ' punts</span><small>' + esc(PARTS[r.parts.chassis].name + ', ' + PARTS[r.parts.wheels].name + ', ' + PARTS[r.parts.gadget].name) + '</small></li>').join('') + '</ol></div>';
  },

  choosePart(id) {
    const D = Save.data, P = PARTS[id];
    if (D.equip[P.cat] === id) { Sfx.click(); this.toast('✓ Ja la portes muntada', '#5dff9a'); return; }
    if (Save.isOwned(id)) {
      this.undoEquip = Object.assign({}, D.equip); this.undoCat = P.cat;
      D.equip[P.cat] = id; Save.store(); Sfx.click();
      World.setWorkshopCar(D.equip);
      this.justApplied = id;
      this.toast('✓ Muntada: ' + P.name, '#5dff9a');
    } else if (P.price) {
      if (D.bolts >= P.price) {
        this.undoEquip = Object.assign({}, D.equip); this.undoCat = P.cat;
        D.bolts -= P.price; D.owned[id] = true; D.equip[P.cat] = id; Save.store();
        Sfx.buy(); World.setWorkshopCar(D.equip);
        this.justApplied = id;
        this.toast('🎉 Comprada i muntada: ' + P.name, '#ffcf3a', true);
      } else { Sfx.error(); this.toast('Et falten ' + (P.price - D.bolts) + ' cargols per ' + P.name, '#e8423f'); }
    } else { Sfx.error(); this.toast('🔒 Peça secreta: ' + SECRETS[P.secret].text, '#bfe4f7'); }
    this.renderWorkshop();
  },

  // ---------- HUD ----------
  hud(r) {
    this.hudT++;
    if (this.hudT % 3) return;
    $('hDist').textContent = Math.floor(r.s) + ' m';
    $('hSpeed').textContent = fmtTime(r.raceT) + ' · ' + Math.round(r.v * 3.6) + ' km/h';
    $('hScore').textContent = r.score;
    $('hBolts').innerHTML = this.boltIcon() + r.bolts;
    const ip = r.integrity / TUNING.integrityMax;
    const bar = $('hInt');
    bar.style.width = (ip * 100).toFixed(1) + '%';
    bar.className = ip < 0.25 ? 'crit' : ip < 0.5 ? 'warn' : '';
    $('hIntNum').textContent = Math.ceil(r.integrity);
    $('hIntWrap').classList.toggle('crit', ip < 0.25);
    // Pista de gir només als primers metres (i només amb pantalla tàctil)
    $('steerHint').classList.toggle('on', r.s < 30 && matchMedia('(pointer:coarse)').matches);
    const m = r.mult();
    $('hMult').textContent = m > 1 ? '×' + m : '';
    // Propera medalla
    // Barra de progrés: medalles i rècord, perquè es vegi quant queda
    const med = MODES[r.mode].medals;
    const rec = ((Save.data.records[r.mode] || [])[0] || {}).m || 0;
    const nx = med.findIndex((x) => r.s < x);
    const goal = nx >= 0 ? med[2] : Math.max(rec, r.s, med[2]) * 1.15;
    $('hProgFill').style.width = clamp(r.s / goal * 100, 0, 100).toFixed(1) + '%';
    document.querySelectorAll('#hProg .mk').forEach((el, i) => {
      if (i < 3) { el.style.left = (med[i] / goal * 100) + '%'; el.classList.toggle('got', r.s >= med[i]); }
      else { el.hidden = !rec; el.style.left = clamp(rec / goal * 100, 0, 100) + '%'; }
    });
    if (r.finished) $('hMedal').textContent = 'A meta!';
    else if (nx >= 0) $('hMedal').textContent = 'Falten ' + Math.ceil(med[nx] - r.s) + ' m per ' + (nx === 0 ? 'al Bronze' : nx === 1 ? 'a la Plata' : 'a la meta (Or)');
    else $('hMedal').textContent = rec > r.s ? 'Or! Falten ' + Math.ceil(rec - r.s) + ' m per al rècord' : 'Or i rècord! Continua!';
    $('hMedal').className = 'm' + (nx >= 0 ? nx : 2);
    // Fantasma
    const gd = $('hGhost');
    if (r.ghostDelta == null) gd.hidden = true; else { gd.hidden = false; const d = Math.round(r.ghostDelta); gd.textContent = 'Fantasma ' + (d >= 0 ? '+' : '') + d + ' m'; gd.className = d >= 0 ? 'ahead' : 'behind'; }
    // Gadget
    const g = r.gadget, gb = $('btnGadget');
    gb.dataset.state = g.state;
    const P = PARTS[g.id];
    gb.querySelector('b').textContent = g.state === 'none' ? 'Sense gadget' : P.name.replace(' de Fira', '').replace(' Turbo', '').replace(' de Ventilador Industrial', '').replace(' d\'Ermita', '');
    gb.querySelector('small').textContent = g.state === 'ready' ? 'A punt' : g.state === 'active' ? 'Actiu!' : g.state === 'cool' ? 'Recàrrega ' + Math.ceil(g.t) + ' s' : '';
    const frac = g.state === 'cool' ? 1 - g.t / P.cool : g.state === 'active' ? g.t / P.dur : 1;
    gb.style.setProperty('--p', (frac * 100).toFixed(0) + '%');
  },

  // Avís anticipat (vent, obstacles mòbils): un sol rètol que es reemplaça
  warn(text, color, dur) {
    const el = $('warnChip');
    el.textContent = text;
    el.style.setProperty('--c', color || '#ffcf3a');
    el.classList.add('on');
    clearTimeout(this.warnTO);
    this.warnTO = setTimeout(() => el.classList.remove('on'), (dur || 2) * 1000);
  },
  warnOff() { clearTimeout(this.warnTO); $('warnChip').classList.remove('on'); },
  toast(text, color, big) {
    const el = document.createElement('div');
    el.className = 'toast' + (big ? ' big' : '');
    el.textContent = text;
    el.style.setProperty('--c', color || '#fff');
    $('toasts').appendChild(el);
    while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
    setTimeout(() => el.remove(), big ? 2600 : 1700);
  },

  flashDamage() {
    const f = $('dmgFlash');
    f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
  },

  countdown(v) {
    const el = $('countdown');
    el.textContent = v;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  },

  tutorialHint(text, step, total) {
    const el = $('tutHint');
    if (!text) { el.classList.remove('on'); return; }
    el.innerHTML = '<small>Tutorial ' + Math.min(step + 1, total) + '/' + total + '</small>' + esc(text);
    el.classList.add('on');
  },

  // ---------- Resultats ----------
  showResults(res) {
    const D = Save.data;
    $('results').hidden = false;
    $('hud').hidden = true;
    const med = MODES[res.mode].medals;
    const got = med.filter((x) => res.m >= x).length;
    $('rTitle').textContent = res.finished ? (res.rank === 1 ? 'Arribada i rècord!' : 'Arribada!') : res.rank === 1 ? 'Nou rècord!' : 'Andròmina desmuntada!';
    $('rDist').textContent = res.finished ? fmtTime(res.time) : res.m + ' m';
    $('rMode').textContent = (res.finished ? 'A meta · ' : 'Fins a ' + res.m + ' m de ' + MODES[res.mode].medals[2] + ' · ') + MODES[res.mode].name;
    $('rMedals').innerHTML = [0, 1, 2].map((i) => '<i class="medal big m' + i + (got > i ? ' got' : '') + (res.newMedals.includes(i) ? ' new' : '') + '"></i>').join('');
    const rows = [
      ['Puntuació', res.score],
      ['Cargols Daurats', '+' + res.bolts + (res.newMedals.length ? ' (+' + res.newMedals.reduce((s, i) => s + MEDAL_BOLTS[i], 0) + ' per medalles)' : '')],
      ['Near Miss', res.nearMiss],
      ['Derrapada més llarga', res.maxDrift.toFixed(1) + ' s'],
      ['Temps a l\'aire', res.air.toFixed(1) + ' s'],
      ['Posició al top 3', res.rank ? res.rank + 'a' : 'fora']
    ];
    $('rRows').innerHTML = rows.map(([a, b]) => '<div><span>' + esc(a) + '</span><b>' + esc(b) + '</b></div>').join('') +
      res.newSkills.map((id) => '<div class="skill"><span>Medalla d\'habilitat</span><b>' + esc(SKILLS[id].name) + '</b></div>').join('');
    $('rTotal').innerHTML = this.boltIcon() + D.bolts + ' cargols al pot';
    if (res.newMedals.length || res.rank === 1) { Sfx.fanfare(); App.confetti(); }
    this.unlockQueue = res.unlocks.slice();
    this.nextUnlock();
  },

  nextUnlock() {
    const id = this.unlockQueue && this.unlockQueue.shift();
    if (!id) return;
    const P = PARTS[id];
    $('uName').textContent = P.name;
    $('uDesc').textContent = P.desc + ' (' + CAT_NAMES[P.cat] + ')';
    $('unlock').hidden = false;
    Sfx.medal(); App.confetti();
  }
};
