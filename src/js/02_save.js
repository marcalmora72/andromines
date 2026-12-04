// ===== Persistència a localStorage (tolerant a errors) =====
const SAVE_KEY = 'andromines3d.save.v1';

function defaultSave() {
  return {
    bolts: 0,
    owned: {},                         // peces comprades o desbloquejades
    equip: { chassis: 'crate', wheels: 'barrow', gadget: 'flag' },
    mode: 'costa',
    ghostOn: true,
    muted: false,
    tutorialDone: false,
    records: {},                       // mode -> [{m, score, parts, date}]
    medals: {},                        // mode -> 0..3 (millor medalla)
    skills: {},                        // id -> true
    ghosts: {},                        // mode -> [[t, s, x, yaw, y], ...]
    stats: { boltsTotal: 0, driftTotal: 0, hitsTotal: 0, bestBarrow: 0, bestNearMiss: 0, bestBasic: 0, bestTravessia: 0, runs: 0 }
  };
}

const Save = {
  data: defaultSave(),
  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        const base = defaultSave();
        this.data = Object.assign(base, d);
        this.data.stats = Object.assign(defaultSave().stats, d.stats || {});
        this.data.equip = Object.assign(defaultSave().equip, d.equip || {});
      }
    } catch (e) { /* sense emmagatzematge: el progrés viu en memòria */ }
    // Peces equipades que ja no es poden fer servir
    for (const k in this.data.equip) if (!PARTS[this.data.equip[k]] || !this.isOwned(this.data.equip[k])) this.data.equip[k] = defaultSave().equip[k];
  },
  store() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) {
      // Si no hi cap (fantasmes massa grans), els esborrem i ho tornem a provar
      try { this.data.ghosts = {}; localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e2) {}
    }
  },
  isOwned(id) { return !!(PARTS[id].free || this.data.owned[id]); },
  secretUnlocked(id) { return !!this.data.owned[SECRETS[id].part]; }
};
