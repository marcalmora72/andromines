// ===== Configuració: valors ajustables, peces, circuits i medalles =====
const TUNING = {
  roadHalf: 5.2,            // mig ample de la carretera (m)
  carHalfW: 0.85, carHalfL: 1.3,
  ds: 2,                    // separació de mostres de la carretera (m)
  chunkSamples: 25,         // mostres per tros (50 m)
  chunksAhead: 9, chunksBehind: 1,
  speedBase: 15, speedPerStat: 1.7,     // velocitat punta = base + stat * k (m/s)
  accelGravity: 9.8, slopeFactor: 2.2, baseAccel: 0.8, // arcade: el pendent empeny fort
  drag: 0.0016,             // fregament aerodinàmic
  startSpeed: 12,
  steerRate: 1.9,           // rad/s de canvi de rumb
  steerPerStat: 0.12,
  alignRate: 1.6,           // tendència a alinear-se amb la carretera
  maxYaw: 0.55,
  driftHold: 0.32,          // s mantenint el gir abans de derrapar
  driftMinSpeed: 11,
  driftBoostPerSec: 3.2,    // m/s d'impuls per segon derrapat (màx 2 s)
  driftSpeedLoss: 0.9,      // m/s² perduts derrapant
  edgeDamage: 5, hitDamage: 15, potholeDamage: 5,
  wrenchRepair: 28,
  nearMissGap: 0.75,        // m de marge per a un Near Miss
  jumpFactor: 0.32, gravity: 22,
  integrityMax: 100,
  difficultyPer100m: 0.06,
  travessiaEvery: 500,
  ghostRate: 10,            // mostres per segon del fantasma
  windWarn: 1.2,            // s d'avís abans que bufi una ràfega
  hazardWarnDist: 75        // m: distància a què s'avisa d'un obstacle mòbil
};

// stats: [velocitat, derrapada, resistència] d'1 a 10
// price: cargols; secret: id del repte; free: inicial
const PARTS = {
  // --- Xassís
  crate:  { cat: 'chassis', name: 'Caixa de Fruita', stats: [6, 7, 3], free: true, desc: 'Àgil i fràgil.' },
  barrel: { cat: 'chassis', name: 'Barril de Vi', stats: [6, 6, 6], price: 15, desc: 'Equilibrat. Fa olor de vi negre.' },
  tub:    { cat: 'chassis', name: 'Banyera Antiga', stats: [4, 3, 9], price: 40, desc: 'Pesada i resistent.' },
  cart:   { cat: 'chassis', name: 'Carro de Supermercat', stats: [8, 8, 4], price: 80, desc: 'Ràpid i esbojarrat.' },
  boiler: { cat: 'chassis', name: 'Caldera de Vapor de Llautó', stats: [8, 5, 9], secret: 'boiler', desc: 'Treu vapor en derrapar i manté l\'inèrcia.' },
  bed:    { cat: 'chassis', name: 'Llit de Matoll de Ferro', stats: [5, 6, 10], secret: 'bed', desc: 'Absorbeix xocs laterals i rebota amb molles.' },
  // --- Rodes
  barrow: { cat: 'wheels', name: 'Rodes de Carretó', stats: [5, 5, 6], free: true, desc: 'Equilibrades.' },
  scooter:{ cat: 'wheels', name: 'Rodes de Patinet', stats: [5, 8, 4], price: 20, desc: 'Gir ràpid i derrapada nerviosa.' },
  bike:   { cat: 'wheels', name: 'Rodes de Bicicleta', stats: [8, 5, 4], price: 50, desc: 'Bona velocitat punta.' },
  oldcart:{ cat: 'wheels', name: 'Rodes de Carro d\'Època', stats: [6, 4, 10], secret: 'oldcart', desc: 'Passen per sobre dels clots sense perdre ritme.' },
  mono:   { cat: 'wheels', name: 'Rodes de Monocicle Acrobàtic', stats: [9, 10, 4], secret: 'mono', desc: 'Gir instantani. Els cops seguits fan mal.' },
  // --- Gadget
  flag:   { cat: 'gadget', name: 'Sense Gadget / Banderola', stats: [5, 5, 5], free: true, desc: 'Només fa bonic. I ja és molt.' },
  extinguisher: { cat: 'gadget', name: 'Extintor Turbo', stats: [7, 5, 5], price: 30, desc: 'Turbo de 2 s. Es recarrega.', dur: 2, cool: 10 },
  horn:   { cat: 'gadget', name: 'Botzina de Fira', stats: [5, 5, 6], price: 60, desc: 'Aparta obstacles i dona estil.', dur: 0.6, cool: 12 },
  fan:    { cat: 'gadget', name: 'Turbina de Ventilador Industrial', stats: [9, 7, 6], secret: 'fan', desc: 'Empenta contínua; activada, aparta objectes lleugers.', dur: 4, cool: 11 },
  bell:   { cat: 'gadget', name: 'Campana d\'Ermita', stats: [7, 8, 8], secret: 'bell', desc: 'Estil doble i estabilitat als revolts.', dur: 6, cool: 14 }
};
const CAT_NAMES = { chassis: 'Xassís', wheels: 'Rodes', gadget: 'Gadget' };
const BASIC_CHASSIS = ['crate', 'barrel', 'tub', 'cart'];

// Reptes de les peces secretes. progress(save) -> 0..1
const SECRETS = {
  boiler:  { part: 'boiler',  text: 'Recull 150 Cargols Daurats en total o acumula 20 s de derrapada',
             progress: (s) => Math.max(s.stats.boltsTotal / 150, s.stats.driftTotal / 20) },
  bed:     { part: 'bed',     text: 'Xoca contra 25 obstacles (en diverses baixades)',
             progress: (s) => s.stats.hitsTotal / 25 },
  oldcart: { part: 'oldcart', text: 'Fes 1.000 m en una baixada amb les Rodes de Carretó',
             progress: (s) => s.stats.bestBarrow / 1000 },
  mono:    { part: 'mono',    text: 'Fes 5 Near Miss en una mateixa partida',
             progress: (s) => s.stats.bestNearMiss / 5 },
  fan:     { part: 'fan',     text: 'Arriba a 750 m amb un xassís bàsic',
             progress: (s) => s.stats.bestBasic / 750 },
  bell:    { part: 'bell',    text: 'A la Travessia, passa per dos circuits en una partida',
             progress: (s) => (s.stats.bestTravessia >= TUNING.travessiaEvery ? 1 : s.stats.bestTravessia / TUNING.travessiaEvery) }
};

// Circuits: colors, boira, llum, superfície i obstacles
const CIRCUITS = {
  costa: {
    name: 'Carretera de Costa', short: 'Costa', time: 'Migdia radiant',
    sky: 0x5fb8f2, fog: 0xbfe4f7, fogDensity: 0.0085, sun: 0xfff3d6, sunI: 1.05, amb: 0xbfdfff, ambI: 0.62,
    ground: 0xd9c08a, ground2: 0xc7a86b, road: 'asphalt', edge: 0xffffff,
    obstacles: ['parasol', 'lounger', 'icetruck'], wind: true,
    medals: [250, 600, 1100]
  },
  bosc: {
    name: 'Bosc del Montnegre', short: 'Bosc', time: 'Tarda daurada',
    sky: 0xf2b866, fog: 0xe8b874, fogDensity: 0.012, sun: 0xffc87a, sunI: 1.0, amb: 0xffd9a0, ambI: 0.55,
    ground: 0x6e8a3e, ground2: 0x5a7232, road: 'dirt', edge: 0xb08a5a,
    obstacles: ['log', 'pinecone', 'mud', 'boar'], grip: 0.82,
    medals: [200, 500, 950]
  },
  festa: {
    name: 'Carrers de Festa Major', short: 'Festa', time: 'Capvespre festiu',
    sky: 0x5a4a8a, fog: 0x8a6a9a, fogDensity: 0.011, sun: 0xffb27a, sunI: 0.75, amb: 0xc8a8ff, ambI: 0.6,
    ground: 0xb89a7a, ground2: 0xa8886a, road: 'cobbles', edge: 0xffcf3a,
    obstacles: ['drinks', 'hay', 'giant', 'crowd'], cobbles: true,
    medals: [220, 550, 1000]
  }
};
const CIRCUIT_ORDER = ['costa', 'bosc', 'festa'];
const MODES = {
  costa: { name: 'Carretera de Costa', medals: [250, 600, 1100] },
  bosc: { name: 'Bosc del Montnegre', medals: [200, 500, 950] },
  festa: { name: 'Carrers de Festa Major', medals: [220, 550, 1000] },
  travessia: { name: 'Travessia', medals: [400, 1000, 1800] }
};
const MEDAL_NAMES = ['Bronze', 'Plata', 'Or'];
const MEDAL_BOLTS = [10, 25, 50];

// Medalles d'habilitat (bonificació la primera vegada)
const SKILLS = {
  longDrift:  { name: 'Derrapada llarga', text: 'Derrapa 3 s seguits', bolts: 20 },
  nearMiss:   { name: 'Pèl de gamba', text: '8 Near Miss en una partida', bolts: 25 },
  lastRepair: { name: 'Reparació d\'urgència', text: 'Agafa una clau amb menys del 20% d\'integritat', bolts: 20 },
  noGadget:   { name: 'A pèl', text: 'Supera 500 m sense fer servir el gadget', bolts: 25 }
};

// Tipus d'obstacles: mida (m), si és lleuger, si es mou
const OBSTACLES = {
  parasol:  { name: 'Para-sol', w: 1.8, l: 1.6, light: true },
  lounger:  { name: 'Gandula', w: 1.0, l: 2.0, light: true },
  icetruck: { name: 'Camió de gelats', w: 2.2, l: 4.2, moving: 'forward' },
  log:      { name: 'Tronc', w: 5.0, l: 0.8 },
  pinecone: { name: 'Pinya gegant', w: 1.3, l: 1.3, light: true },
  mud:      { name: 'Bassal de fang', w: 3.2, l: 4.5, soft: 'mud' },
  boar:     { name: 'Senglar', w: 1.4, l: 0.9, moving: 'cross' },
  drinks:   { name: 'Caixes de begudes', w: 1.4, l: 1.0, light: true },
  hay:      { name: 'Bala de palla', w: 1.6, l: 1.2 },
  giant:    { name: 'Capgròs', w: 1.5, l: 1.2 },
  crowd:    { name: 'Colla', w: 2.6, l: 1.2, moving: 'cross' },
  pothole:  { name: 'Clot', w: 1.4, l: 1.4, soft: 'pothole' },
  ramp:     { name: 'Rampa', w: 3.4, l: 3.2, soft: 'ramp' }
};
