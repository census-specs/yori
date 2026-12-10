/* ============================================================
   duel.js — Moteur de Duel YORI (12 adversaires, emblèmes kanji,
   budget d'encre, Shifumi rythmé, arène pleine largeur, FX)
   Pierre Valdeze × Google AI Studio
   ============================================================ */
import { tap, whoosh, bell, cardSummon, cardShuffle, cardDestroy, hitImpact, fanfare, shifumiBeat, playMusicScene, ascensionBoom, statusApply } from './audio.js';
import {
  CARTES, AFFINITES, FAMILLES, RARETES, CATS, PV_JOUEUR, ANCRE_MAX,
  MULT_FORT, MULT_FAIBLE, getCardById, buildCarte
} from './cards.js';
import { svgIcon, SVG_PORTRAITS } from './icons.js';
import { STARTER_DECK_IDS, OPPONENTS, getOpponentById } from './opponents.js';
import {
  spawnArenaImpact, spawnShockwave, spawnSlashTrail,
  spawnSummonSeal, spawnAscensionConvergence, spawnAscensionPillar, spawnFinisherSlash,
  syncArenaFxSize
} from './particles.js';
import {
  DECK_MIN_CARDS, DECK_MAX_CARDS, DECK_INK_LIMIT, DECK_MAX_COPIES,
  getDeckSlotsState, setActiveDeckSlot, saveDeckSlot, renameDeckSlot,
  getSurvivalBestStreak, saveSurvivalBestStreak,
  isImbuUnlocked, onProgressChange
} from './progression.js';

function getDefaultDeckIds(){
  return isImbuUnlocked() ? ['s-imbu', ...STARTER_DECK_IDS.slice(1)] : [...STARTER_DECK_IDS];
}

function getMaxCopiesForCard(card){
  return card?.id === 's-imbu' ? 1 : DECK_MAX_COPIES;
}

function calcDeckInk(ids){
  return ids.reduce((sum, id) => {
    const c = getCardById(id);
    return sum + (c ? c.cout : 0);
  }, 0);
}

function validateDeckIds(ids){
  if(!Array.isArray(ids)) return null;
  if(ids.length < DECK_MIN_CARDS || ids.length > DECK_MAX_CARDS) return null;
  const counts = {};
  let ink = 0;
  const imbuOpen = isImbuUnlocked();
  for(const id of ids){
    const card = getCardById(id);
    if(!card) return null;
    if(card.lockedUntilCh2 && !imbuOpen) return null;
    counts[id] = (counts[id] || 0) + 1;
    if(counts[id] > getMaxCopiesForCard(card)) return null;
    ink += card.cout;
  }
  if(ink > DECK_INK_LIMIT) return null;
  return [...ids];
}

function getActiveDeckInfo(){
  const state = getDeckSlotsState();
  const slot = state.slots[state.activeSlot] || { name: `Deck ${state.activeSlot + 1}`, ids: null };
  const valid = validateDeckIds(slot.ids);
  return {
    activeSlot: state.activeSlot,
    slotName: slot.name,
    slots: state.slots,
    ids: valid || getDefaultDeckIds()
  };
}

function getPlayerDeckIds(){
  return getActiveDeckInfo().ids;
}

const DUEL_DECK_MODE_KEY = 'yori_duel_deck_mode_v1';
const DUEL_SPECIAL_ID_KEY = 'yori_duel_special_v1';

export const SPECIAL_DECKS = [
  {
    id: 'crimson',
    name: 'Brasier & Ascensions',
    kanji: '炎',
    tagline: 'Force brute, brûlures et Dragon Céleste',
    getIds: () => [
      'k-hi', 'k-hi', 'rI', 'lB', 'n5', 'rVII', 'rVII',
      'n7', 'rX', 'k-eniki', 'k-eniki', 'k-en',
      'lY', 'k-honoo', 'k-honoo', 'gDEL', 'rD',
      'n108', 'k-ryu', 'gOM'
    ]
  },
  {
    id: 'storm',
    name: 'Lame & Mirage',
    kanji: '風',
    tagline: 'Vitesse, doubles frappes, givre et sceaux',
    getIds: () => [
      'lA', 'lA', 'gAL', 'lK', 'k-tsuki', 'gTH', 'lJ', 'k-koori', 'gLAM', 'gLAM',
      'lV', 'lV', 'k-kaze', 'k-kaze', 'gRHO',
      'lZ', 'lW', 'lW', 'gGAM', 'nINF'
    ]
  },
  {
    id: 'arcane',
    name: 'Sceaux & Alchimie',
    kanji: 'Φ',
    tagline: 'Nombre d’Or (−1 Encre), magies et contrôle',
    getIds: () => [
      'gMU', 'rIV', 'gBET', 'gBET', 'n0', 'k-kage', 'lQ', 'k-kokoro',
      'nE', 'gSIG', 'k-en', 'gPI', 'rLXX', 'k-kageiki',
      'rXX', 'lX', 'gGAM', 'n42', 'gPHI', 'nINF'
    ]
  },
  {
    id: 'pantheon',
    name: 'Panthéon Encre & Or',
    kanji: '龍',
    tagline: 'Concentration de cartes Rares, Épiques et Légendaires',
    getIds: () => [
      'k-hi', 'lA', 'gBET', isImbuUnlocked() ? 's-imbu' : 'n3', 'n0', 'k-kage', 'gLAM', 'k-koori',
      'n7', 'k-kaze', 'lX', 'lY', 'rLXX',
      'n42', 'lW', 'k-honoo', 'gPHI', 'nINF', 'k-ryu', 'rM'
    ]
  }
];

function loadSavedDuelDeckMode(){
  try{
    const v = localStorage.getItem(DUEL_DECK_MODE_KEY);
    return (v === 'random' || v === 'special') ? v : 'main';
  } catch(_){
    return 'main';
  }
}

function loadSavedSpecialId(){
  try{
    const v = localStorage.getItem(DUEL_SPECIAL_ID_KEY);
    return SPECIAL_DECKS.some(d => d.id === v) ? v : 'pantheon';
  } catch(_){
    return 'pantheon';
  }
}

function saveDuelDeckPrefs(){
  try{
    localStorage.setItem(DUEL_DECK_MODE_KEY, duelDeckState.mode);
    localStorage.setItem(DUEL_SPECIAL_ID_KEY, duelDeckState.specialId);
  } catch(_){}
}

const RARITY_RANDOM_WEIGHT = {
  commune: 1,
  rare: 2.6,
  epique: 4.1,
  legendaire: 5.4
};

function pickWeightedCard(pool, counts, rng = Math.random){
  const eligible = pool.filter(c => (counts[c.id] || 0) < getMaxCopiesForCard(c));
  if(!eligible.length) return null;
  let totalWeight = 0;
  const weights = eligible.map(c => {
    const rarW = RARITY_RANDOM_WEIGHT[c.rarete] || 1;
    const fxW = c.effet ? 1.65 : 1;
    const copyPenalty = (counts[c.id] || 0) > 0 ? 0.52 : 1;
    const w = rarW * fxW * copyPenalty;
    totalWeight += w;
    return w;
  });
  let roll = rng() * totalWeight;
  for(let i = 0; i < eligible.length; i++){
    roll -= weights[i];
    if(roll <= 0) return eligible[i];
  }
  return eligible[eligible.length - 1];
}

export function generateRandomDuelDeck(rng = Math.random){
  const imbuOpen = isImbuUnlocked();
  const pool = CARTES.filter(c => !c.lockedUntilCh2 || imbuOpen);
  const earlyMonsters = pool.filter(c => c.categorie === 'monstre' && c.cout <= 2);
  const midHighMonsters = pool.filter(c => c.categorie === 'monstre' && c.cout >= 3);
  const supportPool = pool.filter(c => c.categorie !== 'monstre');

  const picked = [];
  const counts = {};
  let terrainCount = 0;

  const pushCard = card => {
    if(!card) return false;
    if((counts[card.id] || 0) >= getMaxCopiesForCard(card)) return false;
    if(card.categorie === 'terrain' && terrainCount >= 2) return false;
    picked.push(card);
    counts[card.id] = (counts[card.id] || 0) + 1;
    if(card.categorie === 'terrain') terrainCount++;
    return true;
  };

  for(let i = 0; i < 7; i++){
    pushCard(pickWeightedCard(earlyMonsters, counts, rng));
  }
  for(let i = 0; i < 7; i++){
    pushCard(pickWeightedCard(midHighMonsters, counts, rng));
  }
  for(let i = 0; i < 6; i++){
    const filteredSupport = terrainCount >= 2
      ? supportPool.filter(c => c.categorie !== 'terrain')
      : supportPool;
    pushCard(pickWeightedCard(filteredSupport, counts, rng));
  }
  while(picked.length < DECK_MAX_CARDS){
    const fallback = terrainCount >= 2 ? pool.filter(c => c.categorie !== 'terrain') : pool;
    if(!pushCard(pickWeightedCard(fallback, counts, rng))) break;
  }

  // Garantir au moins 7 cartes Rares / Épiques / Légendaires pour valoriser le tirage
  const isSpecialRarity = c => c.rarete !== 'commune';
  let raresPlus = picked.filter(isSpecialRarity).length;
  const rareHighPool = pool.filter(c => isSpecialRarity(c) && (c.categorie === 'monstre' ? c.cout >= 3 : true));
  for(let idx = 0; idx < picked.length && raresPlus < 7; idx++){
    const cur = picked[idx];
    if(isSpecialRarity(cur) || (cur.categorie === 'monstre' && cur.cout <= 2)) continue;
    const candidatePool = rareHighPool.filter(c =>
      c.categorie === cur.categorie &&
      (c.categorie !== 'terrain' || terrainCount < 2) &&
      (counts[c.id] || 0) < getMaxCopiesForCard(c)
    );
    const replacement = pickWeightedCard(candidatePool, counts, rng);
    if(replacement){
      counts[cur.id] = Math.max(0, (counts[cur.id] || 1) - 1);
      picked[idx] = replacement;
      counts[replacement.id] = (counts[replacement.id] || 0) + 1;
      if(replacement.categorie === 'terrain') terrainCount++;
      raresPlus++;
    }
  }

  return picked.map(c => c.id);
}

const duelDeckState = {
  mode: loadSavedDuelDeckMode(),
  specialId: loadSavedSpecialId(),
  randomIds: null
};

function getSpecialDeckById(id){
  return SPECIAL_DECKS.find(d => d.id === id) || SPECIAL_DECKS[SPECIAL_DECKS.length - 1];
}

function summarizeDeckStats(ids){
  let rare = 0;
  let epique = 0;
  let legendaire = 0;
  let ink = 0;
  for(const id of ids){
    const c = getCardById(id);
    if(!c) continue;
    ink += c.cout;
    if(c.rarete === 'rare') rare++;
    else if(c.rarete === 'epique') epique++;
    else if(c.rarete === 'legendaire') legendaire++;
  }
  return {
    total: ids.length,
    ink,
    rare,
    epique,
    legendaire,
    raresPlus: rare + epique + legendaire
  };
}

function ensureRandomDeckIds(){
  if(!Array.isArray(duelDeckState.randomIds) || duelDeckState.randomIds.length < DECK_MIN_CARDS){
    duelDeckState.randomIds = generateRandomDuelDeck();
  }
  return duelDeckState.randomIds;
}

function getSelectedDuelDeckInfo(){
  if(duelDeckState.mode === 'random'){
    const ids = ensureRandomDeckIds();
    const stats = summarizeDeckStats(ids);
    return {
      mode: 'random',
      kanji: '乱',
      title: 'Deck Aléatoire',
      shortLabel: `Aléatoire (${stats.raresPlus} Rares+)`,
      metaText: `${stats.total} cartes · ${stats.raresPlus} Rares+ · ${stats.legendaire} Lég.`,
      ids: [...ids],
      stats
    };
  }
  if(duelDeckState.mode === 'special'){
    const spec = getSpecialDeckById(duelDeckState.specialId);
    const ids = spec.getIds();
    const stats = summarizeDeckStats(ids);
    return {
      mode: 'special',
      special: spec,
      kanji: spec.kanji,
      title: spec.name,
      shortLabel: spec.name,
      metaText: `${stats.total} cartes · ${stats.raresPlus} Rares+ · ${spec.tagline}`,
      ids,
      stats
    };
  }
  const main = getActiveDeckInfo();
  const stats = summarizeDeckStats(main.ids);
  return {
    mode: 'main',
    kanji: '札',
    title: main.slotName,
    shortLabel: `Mon Deck (${main.slotName})`,
    metaText: `${main.slotName} · ${stats.total} cartes · ${stats.ink}/${DECK_INK_LIMIT} Encre`,
    ids: [...main.ids],
    stats
  };
}

function rerollRandomDeck(withSound = true){
  duelDeckState.randomIds = generateRandomDuelDeck();
  if(duelDeckState.mode !== 'random'){
    duelDeckState.mode = 'random';
    saveDuelDeckPrefs();
  }
  if(withSound) cardShuffle();
  updateDeckBadges();
  if($('#deckPreviewOverlay')?.classList.contains('open')){
    renderDeckPreviewModal();
  }
}

function setDuelDeckMode(mode){
  const clean = (mode === 'random' || mode === 'special') ? mode : 'main';
  duelDeckState.mode = clean;
  if(clean === 'random') ensureRandomDeckIds();
  saveDuelDeckPrefs();
  updateDeckBadges();
}

function setSpecialDeckId(id){
  const spec = getSpecialDeckById(id);
  duelDeckState.specialId = spec.id;
  duelDeckState.mode = 'special';
  saveDuelDeckPrefs();
  updateDeckBadges();
}

function resolveMatchPlayerDeckIds(){
  // Progression Histoire & Tutoriel utilisent TOUJOURS le deck principal sauvegardé
  if(G.tutorial.active || G.storyDuel.active){
    return getPlayerDeckIds();
  }
  if(G.challenge.active && Array.isArray(G.challenge.runDeckIds) && G.challenge.runDeckIds.length){
    return [...G.challenge.runDeckIds];
  }
  return getSelectedDuelDeckInfo().ids;
}

function syncDeckModeBar(barSel, selectSel, metaSel, rerollSel){
  const bar = $(barSel);
  if(!bar) return;
  const info = getSelectedDuelDeckInfo();
  bar.querySelectorAll('.deck-mode-tab').forEach(tab => {
    const active = tab.dataset.deckMode === info.mode;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  const sel = $(selectSel);
  if(sel){
    sel.classList.toggle('hidden', info.mode !== 'special');
    if(sel.value !== duelDeckState.specialId){
      sel.value = duelDeckState.specialId;
    }
  }
  const meta = $(metaSel);
  if(meta){
    if(info.mode === 'special' && info.special){
      meta.textContent = `${info.stats.total} cartes · ${info.stats.raresPlus} Rares+`;
      meta.title = info.special.tagline;
    } else {
      meta.textContent = info.metaText;
      meta.title = info.metaText;
    }
  }
  const reroll = $(rerollSel);
  if(reroll){
    reroll.classList.toggle('hidden', info.mode !== 'random');
  }
}

function updateDeckBadges(){
  const { slotName, ids } = getActiveDeckInfo();
  const ink = calcDeckInk(ids);
  const badge = $('#lobbyDeckBadge');
  if(badge){
    badge.textContent = `${slotName} · ${ink}/${DECK_INK_LIMIT}`;
  }
  const chBtn = $('#challengeDeckBtn');
  if(chBtn){
    chBtn.textContent = `Éditer (${slotName})`;
  }
  syncDeckModeBar('#lobbyDeckBar', '#lobbySpecialSelect', '#lobbyDeckMeta', '#lobbyDeckRerollBtn');
  syncDeckModeBar('#trialDeckBar', '#trialSpecialSelect', '#trialDeckMeta', '#trialDeckRerollBtn');
  const oppYourDeck = $('#oppDetailYourDeck');
  if(oppYourDeck){
    oppYourDeck.textContent = `Votre deck : ${getSelectedDuelDeckInfo().shortLabel}`;
  }
}

const $ = s => document.querySelector(s);

const INK_START = 3;
const INK_GAIN = 2;
const INK_SURGE_TURN = 5;
const INK_SURGE_GAIN = 3;
const RECYCLE_INK_GAIN = 2;
const HAND_START = 4;

export function getTurnInkGain(turn = G.turn){
  return (!G.tutorial?.active && turn >= INK_SURGE_TURN) ? INK_SURGE_GAIN : INK_GAIN;
}

const AFF_STYLE = {
  force:     { label:'Force (Rouge)',    icon:'force',     color:'#f87171' },
  strategie: { label:'Stratégie (Vert)', icon:'strategie', color:'#34d399' },
  vitesse:   { label:'Vitesse (Bleu)',   icon:'vitesse',   color:'#60a5fa' }
};

const SHIFUMI_META = {
  pierre:  { icon:'shifumi_pierre',  label:'Pierre',  beats:'ciseaux' },
  feuille: { icon:'shifumi_feuille', label:'Feuille', beats:'pierre' },
  ciseaux: { icon:'shifumi_ciseaux', label:'Ciseaux', beats:'feuille' }
};

const AI_STYLE_DESC = {
  balanced: 'Approche équilibrée entre invocation, défense et contres.',
  speed:    'Privilégie les frappes rapides Vitesse et les enchaînements offensifs.',
  defense:  'Erige un mur défensif solide avant de punir les attaquants imprudents.',
  force:    'Mise sur la puissance brute et l’impact direct sur vos points de vie.',
  strategy: 'Exploite synergies, pièges dissimulés et contrôle du terrain.',
  frost:    'Gèle l’élan adverse par Entraves, Sceaux et une garde renforcée.',
  alchemy:  'Enchaîne Magies et Événements destructeurs tout en drainant vos PV.',
  master:   'Maîtrise toutes les familles et déploie des cartes légendaires redoutables.'
};

/* ---------- état global du duel ---------- */
let uidSeq = 1;
let duelGen = 0; // incrémenté à chaque reset/sortie pour invalider les timers

const BLITZ_PV = 4000;
const BLITZ_INK_START = 6;
const SURVIVAL_HEAL = 1500;

const DEFAULT_MODE_CONFIG = () => ({
  maxHp: PV_JOUEUR,
  startInk: INK_START,
  aiDelayMs: 700
});

const DEFAULT_CHALLENGE_STATE = () => ({
  active: false,
  mode: 'challenge',
  round: 0,
  streak: 0,
  roster: [],
  blitzOpp: null,
  survivalOpp: null,
  playerHp: PV_JOUEUR,
  runDeckIds: null,
  runDeckLabel: ''
});

const DEFAULT_ARENA_EVENT_STATE = () => ({
  chance: 0.22,
  cooldown: 0,
  lastEventId: null
});

const ARENA_EVENTS = [
  { id:'rain',     kanji:'雨', title:'Pluie d’Encre Céleste', desc:'+2 Encres pour les deux combattants',       color:'#38bdf8' },
  { id:'eclipse',  kanji:'蝕', title:'Éclipse Dorée',         desc:'Tous les monstres gagnent +250 ATK / +250 DEF', color:'#fbbf24' },
  { id:'blessing', kanji:'癒', title:'Bénédiction de Naru',   desc:'Les deux combattants récupèrent +400 PV',   color:'#34d399' },
  { id:'ember',    kanji:'炎', title:'Souffle de Braise',     desc:'Les monstres en Attaque subissent -200 ATK', color:'#f87171' },
  { id:'mist',     kanji:'霧', title:'Brume d’Équilibre',     desc:'Chaque joueur pioche 1 carte supplémentaire', color:'#a78bfa' }
];

let arenaEventToastTimer = null;

function hideArenaEventToast(){
  if(arenaEventToastTimer){
    clearTimeout(arenaEventToastTimer);
    arenaEventToastTimer = null;
  }
  const toast = $('#arenaEventToast');
  if(!toast) return;
  toast.classList.remove('is-visible');
  toast.setAttribute('aria-hidden', 'true');
}

function showArenaEventToast(kanji, title, desc, gen){
  const toast = $('#arenaEventToast');
  if(!toast) return;
  if(arenaEventToastTimer){
    clearTimeout(arenaEventToastTimer);
    arenaEventToastTimer = null;
  }
  $('#arenaEventKanji').textContent = kanji;
  $('#arenaEventTitle').textContent = title;
  $('#arenaEventDesc').textContent = desc;
  toast.setAttribute('aria-hidden', 'false');
  toast.classList.add('is-visible');
  arenaEventToastTimer = setTimeout(() => {
    if(gen !== duelGen) return;
    toast.classList.remove('is-visible');
    toast.setAttribute('aria-hidden', 'true');
    arenaEventToastTimer = null;
  }, 2600);
}

const G = {
  inLobby: true,
  opponent: OPPONENTS[0],
  detailOppId: null,
  phase: 'LOBBY', // LOBBY | SHIFUMI | DRAW_CHOICE | MAIN | COMBAT | AI_TURN | GAME_OVER
  activeSide: 'player',
  turn: 1,
  firstTurnMatch: true, // Seul le tout premier tour du 1er joueur interdit l'attaque
  inkSurgeAnnounced: false,
  shifumiAnimating: false,
  busyCombat: false,
  paused: false,
  targetMode: null,
  selectedAttackerSlot: null,
  pendingConfirmAction: null,
  fieldSeal: null, // { card, ownerSide }
  arenaEvent: DEFAULT_ARENA_EVENT_STATE(),
  modeConfig: DEFAULT_MODE_CONFIG(),
  challenge: DEFAULT_CHALLENGE_STATE(),
  tutorial: { active: false, step: 0, onWin: null, onAbort: null },
  storyDuel: { active: false, oppId: null, pauseSub: '', winTitle: '', winDesc: '', winBtnLabel: '', onWin: null, onAbort: null },
  player: null,
  enemy: null
};

function getMaxHp(){
  return G.modeConfig?.maxHp || PV_JOUEUR;
}

const NARU_TUTORIAL_OPP = {
  id: 'naru',
  nom: 'Naru',
  kanji: '妖',
  titre: 'Fée du Pinceau',
  specialite: 'Entraînement · Maîtrise des Règles',
  difficulte: 'Tutoriel',
  aiStyle: 'tutorial',
  isBoss: false,
  portraitType: 'image',
  portrait: '/src/assets/images/naru_fairy_portrait_1796719905090.jpg',
  accent: '#fbbf24',
  quote: 'Chaque trait d’encre obéit à une loi précise.',
  deck: ['rIV', 'lV', 'n3', 'k-tsuki']
};

const TUT_PLAYER_HAND = ['k-hi', 'lB', 'rVII', 'gAL'];
const TUT_PLAYER_DECK = [
  'rV', 'k-honoo',   // Tour 5
  'n1', 'gLAM',      // Tour 4
  'rI', 'lW',        // Tour 3
  'n2', 'gRHO',      // Tour 2
  'lA', 'k-koori'    // Tour 1
];

const TUTORIAL_STEPS = [
  { kind: 'draw', pickId: 'k-koori', msg: "Bienvenue dans l’arène ! Choisis 氷 Le Givre Éternel en surbrillance pour l’ajouter à ta main." },
  { kind: 'hand_summon', cardId: 'k-hi', posture: 'atk', msg: "Tu disposes de 3 Encres. Touche 火 L’Étincelle (coût 1) puis invoque-le en ATTAQUE !" },
  { kind: 'hand_summon', cardId: 'lB', posture: 'def', msg: "Bien ! Protège tes 8000 PV en invoquant B Le Pilier (coût 1) en DÉFENSE." },
  { kind: 'end_turn', msg: "Au tout premier tour du match, l’attaque est interdite. Clique sur FIN TOUR pour gagner +2 Encres !" },
  { kind: 'draw', pickId: 'gRHO', msg: "Tour 2 ! Choisis le Sceau de Terrain Ρ Vortex Véloce pour préparer ton combo." },
  { kind: 'hand_spell', cardId: 'rVII', msg: "Triangle : la Force (Rouge) bat la Stratégie (Vert) ×1.5 ! Lance VII Le Sceau de Rome (+400 ATK Force)." },
  { kind: 'target_ally', cardId: 'k-hi', msg: "Touche maintenant 火 L’Étincelle sur ton terrain pour le monter à 1100 ATK !" },
  { kind: 'enter_combat', msg: "Passe maintenant en mode COMBAT pour lancer ton premier assaut !" },
  { kind: 'attack', attCardId: 'k-hi', targetSide: 'enemy', targetSlot: 0, msg: "Sélectionne 火 L’Étincelle puis frappe 3 La Triade (1100 × 1.5 = 1650 ATK) !" },
  { kind: 'end_turn', msg: "Magnifique critique ×1.5 (-750 PV) ! Garde tes 2 Encres et clique sur FIN TOUR." },
  { kind: 'draw', pickId: 'lW', msg: "Tour 3 ! Choisis W La Double Lame : ce monstre préparera ton Ascension !" },
  { kind: 'hand_terrain', cardId: 'gRHO', msg: "Active Ρ Vortex Véloce (3 Encres) : tes monstres Vitesse coûtent -1 Encre et gagnent +250 ATK !" },
  { kind: 'hand_summon', cardId: 'gAL', posture: 'def', msg: "Invoque α L’Alpha (1 Encre) en DÉFENSE pour préparer un sacrifice d’Ascension." },
  { kind: 'end_turn', msg: "Parfait ! Clique sur FIN TOUR : observe comment un monstre en Défense protège tes PV." },
  { kind: 'draw', pickId: 'gLAM', msg: "Tour 4 ! Choisis la magie λ La Longueur d’Onde pour le coup final." },
  { kind: 'hand_ascension', cardId: 'lW', msg: "Voici l’ASCENSION ! Touche W La Double Lame puis « Ascension par Sacrifice » (1 Encre grâce au Vortex !) pour sacrifier α L’Alpha." },
  { kind: 'enter_combat', msg: "2900 ATK et Double Frappe ! Passe en mode COMBAT pour attaquer deux fois !" },
  { kind: 'attack', attCardId: 'lW', targetSide: 'enemy', targetSlot: 0, msg: "1re frappe : sélectionne W La Double Lame et détruis V L’Aile Victorieuse !" },
  { kind: 'attack', attCardId: 'lW', targetSide: 'direct', msg: "2e frappe ! Sélectionne encore W La Double Lame puis attaque Naru directement (-2900 PV) !" },
  { kind: 'end_turn', msg: "Il ne reste plus que 2800 PV à Naru ! Clique sur FIN TOUR pour préparer l’assaut final." },
  { kind: 'draw', pickAny: true, pickId: 'k-honoo', msg: "Tour 5 ! Prends une dernière carte au choix : la victoire est à portée !" },
  { kind: 'hand_spell', cardId: 'gLAM', msg: "Lance λ La Longueur d’Onde (2 Encres) sur W La Double Lame pour la monter à 3300 ATK avec Double Frappe !" },
  { kind: 'enter_combat', msg: "Passe en mode COMBAT pour porter les deux dernières frappes !" },
  { kind: 'attack', attCardId: 'lW', targetSide: 'enemy', targetSlot: 0, msg: "1re frappe : sélectionne W La Double Lame et brise IV La Garde de Quatre (1600 DEF) !" },
  { kind: 'attack', attCardId: 'lW', targetSide: 'direct', msg: "Coup de grâce ! Sélectionne W La Double Lame puis frappe Naru directement pour gagner !" }
];

function getTutStep(){
  if(!G.tutorial.active) return null;
  return TUTORIAL_STEPS[G.tutorial.step] || null;
}

function setTutBubbleMsg(text, warn = false){
  const bub = $('#naruTutorialBubble');
  const txt = $('#naruTutText');
  const st = $('#naruTutStep');
  if(!bub || !txt) return;
  bub.classList.remove('hidden', 'warn');
  if(st){
    st.textContent = G.activeSide === 'enemy'
      ? 'Tour de Naru'
      : `Étape ${Math.min(G.tutorial.step + 1, TUTORIAL_STEPS.length)} / ${TUTORIAL_STEPS.length}`;
  }
  txt.textContent = text;
  if(warn){
    void bub.offsetWidth;
    bub.classList.add('warn');
  }
}

function syncTutorialUi(){
  const bub = $('#naruTutorialBubble');
  if(!bub) return;
  if(!G.tutorial.active || G.phase === 'GAME_OVER' || G.inLobby){
    bub.classList.add('hidden');
    return;
  }
  if(G.activeSide === 'player'){
    const s = getTutStep();
    if(s) setTutBubbleMsg(s.msg, false);
  }
}

function nudgeTutorial(customMsg){
  const s = getTutStep();
  const base = s ? s.msg : '';
  setTutBubbleMsg(customMsg || `Suis d’abord le conseil en surbrillance : ${base}`, true);
  tap();
}

function advanceTutorialStep(){
  if(!G.tutorial.active) return;
  G.tutorial.step += 1;
  syncTutorialUi();
  renderAll();
}

/* ---------- Compteur PV animé & traînée rouge ---------- */
const hpShown = { player: PV_JOUEUR, enemy: PV_JOUEUR };
const hpTarget = { player: PV_JOUEUR, enemy: PV_JOUEUR };
const hpRaf = { player: null, enemy: null };
const hpHurtTimers = { player: null, enemy: null };

function setHpText(sideKey, val){
  const el = $(sideKey === 'enemy' ? '#enemyHpTxt' : '#playerHpTxt');
  if(el) el.innerHTML = Math.max(0, Math.round(val)) + ' <em>/ ' + getMaxHp() + ' PV</em>';
}

function resetHpVisuals(playerStartHp = getMaxHp()){
  const maxHp = getMaxHp();
  ['player', 'enemy'].forEach(sk => {
    if(hpRaf[sk]){ cancelAnimationFrame(hpRaf[sk]); hpRaf[sk] = null; }
    if(hpHurtTimers[sk]){ clearTimeout(hpHurtTimers[sk]); hpHurtTimers[sk] = null; }
    const startVal = sk === 'player' ? Math.max(0, Math.min(maxHp, playerStartHp)) : maxHp;
    const pct = (startVal / maxHp * 100) + '%';
    hpShown[sk] = startVal;
    hpTarget[sk] = startVal;
    const txt = $(sk === 'enemy' ? '#enemyHpTxt' : '#playerHpTxt');
    const bar = $(sk === 'enemy' ? '#enemyHpBar' : '#playerHpBar');
    const trail = $(sk === 'enemy' ? '#enemyHpTrail' : '#playerHpTrail');
    const hud = getAvatarTargetEl(sk);
    txt?.classList.remove('hp-hurt');
    hud?.classList.remove('hit-pulse');
    if(bar) bar.style.width = pct;
    if(trail){
      trail.style.transition = 'none';
      trail.style.width = pct;
      void trail.offsetWidth;
      trail.style.transition = '';
    }
    setHpText(sk, startVal);
  });
}

function animateHpRoll(sideKey, targetVal){
  if(hpRaf[sideKey]){ cancelAnimationFrame(hpRaf[sideKey]); hpRaf[sideKey] = null; }
  const startVal = hpShown[sideKey];
  if(Math.abs(targetVal - startVal) < 1){
    hpShown[sideKey] = targetVal;
    setHpText(sideKey, targetVal);
    return;
  }
  const startTime = performance.now();
  const duration = 560;
  const tick = now => {
    const t = Math.min(1, (now - startTime) / duration);
    const ease = 1 - Math.pow(1 - t, 3);
    hpShown[sideKey] = startVal + (targetVal - startVal) * ease;
    setHpText(sideKey, hpShown[sideKey]);
    if(t < 1){
      hpRaf[sideKey] = requestAnimationFrame(tick);
    } else {
      hpShown[sideKey] = targetVal;
      setHpText(sideKey, targetVal);
      hpRaf[sideKey] = null;
    }
  };
  hpRaf[sideKey] = requestAnimationFrame(tick);
}

function syncSideHpVisual(sideKey, rawHp){
  const maxHp = getMaxHp();
  const clamped = Math.max(0, rawHp);
  const pct = Math.max(0, clamped / maxHp * 100) + '%';
  const bar = $(sideKey === 'enemy' ? '#enemyHpBar' : '#playerHpBar');
  const trail = $(sideKey === 'enemy' ? '#enemyHpTrail' : '#playerHpTrail');
  if(bar) bar.style.width = pct;
  if(trail){
    if(clamped > hpTarget[sideKey]){
      trail.style.transition = 'width .25s ease';
    } else {
      trail.style.transition = '';
    }
    trail.style.width = pct;
  }

  if(clamped !== hpTarget[sideKey]){
    const delta = clamped - hpTarget[sideKey];
    hpTarget[sideKey] = clamped;
    if(delta < 0){
      const txt = $(sideKey === 'enemy' ? '#enemyHpTxt' : '#playerHpTxt');
      const hud = getAvatarTargetEl(sideKey);
      txt?.classList.remove('hp-hurt');
      hud?.classList.remove('hit-pulse');
      void txt?.offsetWidth;
      txt?.classList.add('hp-hurt');
      hud?.classList.add('hit-pulse');
      if(hpHurtTimers[sideKey]) clearTimeout(hpHurtTimers[sideKey]);
      hpHurtTimers[sideKey] = setTimeout(() => {
        txt?.classList.remove('hp-hurt');
        hud?.classList.remove('hit-pulse');
      }, 460);
    }
    animateHpRoll(sideKey, clamped);
  } else if(!hpRaf[sideKey]){
    setHpText(sideKey, clamped);
  }
}

function makeSideState(nom, deckIds, skipShuffle = false){
  const cards = deckIds.map(createCardInstance);
  return {
    nom,
    hp: getMaxHp(),
    ink: G.modeConfig?.startInk ?? INK_START,
    nextTurnBonusInk: 0,
    recycledTurn: 0,
    deck: skipShuffle ? cards : shuffle(cards),
    hand: [],
    front: [null, null, null, null],
    back: [null, null, null, null],
    graveyard: []
  };
}

function createCardInstance(cardId){
  const base = getCardById(cardId);
  return {
    ...base,
    uid: uidSeq++,
    currentAtk: base.atk ?? 0,
    currentDef: base.def ?? 0,
    tempAtkBonus: 0,
    posture: 'atk',
    summonedTurn: 0,
    attackedCount: 0,
    toggledTurn: 0,
    shielded: false,
    doubleAttack: false,
    faceDown: false,
    ascended: false,
    isGolden: false,
    statuses: { brulure: 0, entrave: 0, sceau: 0, regen: 0 }
  };
}

function shuffle(arr){
  const a = [...arr];
  for(let i = a.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitPaused(ms, gen){
  let elapsed = 0;
  const step = 60;
  while(elapsed < ms){
    if(gen !== duelGen) return false;
    if(!G.paused) elapsed += step;
    await sleep(step);
  }
  return gen === duelGen;
}

/* ---------- rendu portrait adversaire (emblème kanji, image ou SVG) ---------- */
function renderOpponentPortrait(opp){
  if(opp.portraitType === 'image'){
    return `<img src="${opp.portrait}" alt="${opp.nom}" referrerpolicy="no-referrer" loading="lazy"><span class="opp-portrait-fallback hidden">${opp.kanji}</span>`;
  }
  if(opp.portraitType === 'kanji' || !opp.portrait){
    return `<div class="opp-kanji-emblem"><span class="opp-kanji-ring"></span><span class="opp-kanji-glyph">${opp.kanji}</span></div>`;
  }
  return SVG_PORTRAITS[opp.portrait] || `<div class="opp-kanji-emblem"><span class="opp-kanji-ring"></span><span class="opp-kanji-glyph">${opp.kanji}</span></div>`;
}

function bindPortraitFallback(container){
  const img = container?.querySelector('img');
  if(!img) return;
  img.addEventListener('error', () => {
    img.classList.add('hidden');
    img.nextElementSibling?.classList.remove('hidden');
  }, { once:true });
}

/* ---------- calculs de règles, synergies & états ---------- */
function getFamilySynergies(sideKey){
  const side = G[sideKey];
  const counts = { nombre:0, lettre:0, romain:0, kanji:0, grec:0 };
  if(!side) return { counts, list:[], atk:{}, def:{}, inkBonus:0, spellDiscount:0, surplusShield:0, burnOnWin:0 };

  side.front.forEach(m => {
    if(m && counts[m.famille] !== undefined) counts[m.famille]++;
  });

  const atk = { nombre:0, lettre:0, romain:0, kanji:0, grec:0 };
  const def = { nombre:0, lettre:0, romain:0, kanji:0, grec:0 };
  const list = [];
  let inkBonus = 0;
  let spellDiscount = 0;
  let surplusShield = 0;
  let burnOnWin = 0;

  if(counts.nombre >= 2){
    const t3 = counts.nombre >= 3;
    atk.nombre = t3 ? 400 : 200;
    if(t3) inkBonus += 1;
    list.push({ fam:'nombre', tier: t3 ? 3 : 2, label:`Chiffres ×${counts.nombre}`, fx: t3 ? '+400 ATK · +1 Encre' : '+200 ATK' });
  }
  if(counts.lettre >= 2){
    const t3 = counts.lettre >= 3;
    atk.lettre = t3 ? 350 : 150;
    def.lettre = t3 ? 350 : 150;
    list.push({ fam:'lettre', tier: t3 ? 3 : 2, label:`Lettres ×${counts.lettre}`, fx: t3 ? '+350 ATK/DEF' : '+150 ATK/DEF' });
  }
  if(counts.romain >= 2){
    const t3 = counts.romain >= 3;
    def.romain = t3 ? 500 : 250;
    if(t3) surplusShield = 150;
    list.push({ fam:'romain', tier: t3 ? 3 : 2, label:`Romains ×${counts.romain}`, fx: t3 ? '+500 DEF · -150 surplus' : '+250 DEF' });
  }
  if(counts.kanji >= 2){
    const t3 = counts.kanji >= 3;
    atk.kanji = t3 ? 350 : 200;
    if(t3) burnOnWin = 200;
    list.push({ fam:'kanji', tier: t3 ? 3 : 2, label:`Kanjis ×${counts.kanji}`, fx: t3 ? '+350 ATK · +200 PV brûlure' : '+200 ATK' });
  }
  if(counts.grec >= 2){
    const t3 = counts.grec >= 3;
    atk.grec = 150;
    def.grec = 200;
    if(t3) spellDiscount = 1;
    list.push({ fam:'grec', tier: t3 ? 3 : 2, label:`Grecs ×${counts.grec}`, fx: t3 ? '+150/+200 · -1 Magie' : '+150 ATK/+200 DEF' });
  }

  return { counts, list, atk, def, inkBonus, spellDiscount, surplusShield, burnOnWin };
}

function getEffectiveCost(sideKey, card){
  const side = G[sideKey];
  let cost = card.cout;
  const hasPhi = side.front.some(m => m && !m.statuses?.sceau && m.effet?.type === 'harmonie_dor');
  if(hasPhi) cost -= 1;
  if(G.fieldSeal?.card.effet?.type === 'terrain_vortex' && card.categorie === 'monstre' && card.affinite === 'vitesse'){
    cost -= 1;
  }
  const syn = getFamilySynergies(sideKey);
  if(syn.spellDiscount > 0 && (card.categorie === 'magie' || card.categorie === 'evenement')){
    cost -= syn.spellDiscount;
  }
  return Math.max(1, cost);
}

function getAscensionCost(sideKey, card){
  return Math.max(1, getEffectiveCost(sideKey, card) - 3);
}

function getEffectiveAtk(sideKey, slotIdx){
  const side = G[sideKey];
  const inst = side.front[slotIdx];
  if(!inst) return 0;
  let atk = inst.currentAtk + inst.tempAtkBonus;
  const sealed = (inst.statuses?.sceau || 0) > 0;

  if(!sealed){
    if(inst.effet?.type === 'charge_bonus' && inst.summonedTurn === G.turn) atk += 250;
    if(inst.effet?.type === 'solo_chiffre'){
      const otherDigits = side.front.some((m, i) => i !== slotIdx && m && m.famille === 'nombre');
      if(!otherDigits) atk += 300;
    }
    if(inst.effet?.type === 'somme_alliee'){
      const others = side.front.filter((m, i) => i !== slotIdx && m).length;
      atk += others * 200;
    }
    if(inst.effet?.type === 'colosse_romain'){
      const otherRomans = side.front.filter((m, i) => i !== slotIdx && m && m.famille === 'romain').length;
      atk += otherRomans * 200;
    }
  }

  const sealType = G.fieldSeal?.card.effet?.type;
  if(sealType === 'terrain_brasier' && inst.affinite === 'force') atk += 350;
  if(sealType === 'terrain_vortex' && inst.affinite === 'vitesse') atk += 250;
  if(sealType === 'terrain_agora') atk += 150;

  const syn = getFamilySynergies(sideKey);
  atk += syn.atk[inst.famille] || 0;

  if(G.challenge.active && sideKey === 'enemy' && G.challenge.round > 0){
    const bonusPerRound = G.challenge.mode === 'survival' ? 120 : 150;
    atk += G.challenge.round * bonusPerRound;
  }

  return Math.max(0, atk);
}

function getEffectiveDef(sideKey, slotIdx){
  const side = G[sideKey];
  const inst = side.front[slotIdx];
  if(!inst) return 0;
  let def = inst.currentDef;

  const sealType = G.fieldSeal?.card.effet?.type;
  if(sealType === 'terrain_ombre' && inst.affinite === 'strategie') def += 400;
  if(sealType === 'terrain_agora') def += 150;

  const syn = getFamilySynergies(sideKey);
  def += syn.def[inst.famille] || 0;

  if(sideKey === 'enemy' && G.opponent?.traitId === 'givre_initial' && !G.fieldSeal){
    def += 200;
  }

  if(G.challenge.active && sideKey === 'enemy' && G.challenge.round > 0){
    const bonusPerRound = G.challenge.mode === 'survival' ? 120 : 150;
    def += G.challenge.round * bonusPerRound;
  }

  return Math.max(0, def);
}

function isMonsterReadyToAttack(inst){
  if(!inst || inst.posture !== 'atk') return false;
  if(inst.statuses?.entrave > 0) return false;
  // Règle révisée : au tout début du duel (1er tour du 1er joueur),
  // aucun monstre ne peut attaquer tant que l'adversaire n'a pas encore joué.
  if(G.firstTurnMatch) return false;
  const maxAtk = inst.doubleAttack ? 2 : 1;
  return inst.attackedCount < maxAtk;
}

function hasAnyReadyAttacker(sideKey){
  return G[sideKey].front.some(isMonsterReadyToAttack);
}

function getAffinityResult(attAff, defAff, attInst = null){
  if(attInst?.statuses?.sceau > 0) return { mult: 1, tag: 'normal' };
  const strongMult = G.fieldSeal?.card.effet?.type === 'terrain_agora' ? 1.65 : MULT_FORT;
  if(AFFINITES[attAff]?.bat === defAff) return { mult: strongMult, tag: 'crit' };
  if(AFFINITES[defAff]?.bat === attAff) return { mult: MULT_FAIBLE, tag: 'weak' };
  return { mult: 1, tag: 'normal' };
}

function isImmuneToSpell(targetMonster, spellCard, targetSideKey = null){
  const sealed = (targetMonster.statuses?.sceau || 0) > 0;
  if(!sealed && targetMonster.effet?.type === 'colosse_romain' && spellCard.cout <= 2) return true;
  if(
    G.fieldSeal?.card.effet?.type === 'terrain_ombre' &&
    targetSideKey &&
    G[targetSideKey]?.back.some(c => c !== null) &&
    ['degats_monstre', 'souffle_celeste', 'applique_entrave', 'applique_sceau'].includes(spellCard.effet?.type)
  ){
    return true;
  }
  return false;
}

/* ---------- helpers d'interface & FX ---------- */
function setBanner(msg, showCancel = false){
  $('#duelBannerTxt').textContent = msg;
  $('#cancelTargetBtn').classList.toggle('hidden', !showCancel);
}

function triggerShake(heavy = false){
  const board = $('#arenaBoard');
  board.classList.remove('shake-light', 'shake-heavy');
  void board.offsetWidth;
  board.classList.add(heavy ? 'shake-heavy' : 'shake-light');
  setTimeout(() => board.classList.remove('shake-light', 'shake-heavy'), 460);
}

function spawnFloatingPopup(targetEl, text, cls = 'dmg-popup'){
  const layer = $('#fxPopups');
  const board = $('#arenaBoard');
  if(!layer || !targetEl || !board) return;
  const br = board.getBoundingClientRect();
  const er = targetEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = cls;
  el.textContent = text;
  el.style.left = (er.left - br.left + er.width / 2) + 'px';
  el.style.top  = (er.top - br.top + er.height * 0.42) + 'px';
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function getSlotEl(sideKey, rowType, idx){
  const sel = sideKey === 'player'
    ? (rowType === 'front' ? '#playerFrontRow' : '#playerBackRow')
    : (rowType === 'front' ? '#enemyFrontRow' : '#enemyBackRow');
  return $(sel)?.children[idx] || null;
}

function getAvatarTargetEl(sideKey){
  return sideKey === 'enemy' ? $('#enemyTargetZone') : $('#playerSidePanel .hud-bar');
}

/* ---------- rendu du lobby (cadres combattants + fiche bio plein écran) ---------- */
function renderLobby(){
  const grid = $('#opponentGrid');
  grid.innerHTML = '';
  OPPONENTS.forEach(opp => {
    const frame = document.createElement('button');
    frame.type = 'button';
    frame.className = 'opp-frame' + (opp.portraitType === 'kanji' ? ' is-kanji-portrait' : '');
    frame.style.setProperty('--opp-accent', opp.accent || '#e5b95c');
    frame.innerHTML = `
      <div class="opp-portrait-wrap">${renderOpponentPortrait(opp)}</div>
      <div class="opp-frame-scrim"></div>
      <div class="opp-frame-top">
        <span class="opp-frame-kanji">${opp.kanji}</span>
        <span class="opp-frame-diff">${opp.difficulte}</span>
      </div>
      <div class="opp-frame-plate">
        <div class="opp-frame-name">${opp.nom}</div>
      </div>
    `;
    bindPortraitFallback(frame.querySelector('.opp-portrait-wrap'));
    frame.addEventListener('click', () => openOpponentDetail(opp.id));
    grid.appendChild(frame);
  });
}

function openOpponentDetail(oppId){
  const opp = getOpponentById(oppId);
  G.detailOppId = opp.id;
  const ov = $('#oppDetailOverlay');
  ov.style.setProperty('--opp-accent', opp.accent || '#e5b95c');
  ov.querySelector('.opp-detail-visual')?.classList.toggle('is-kanji-mode', opp.portraitType === 'kanji');

  const portraitBox = $('#oppDetailPortrait');
  portraitBox.innerHTML = renderOpponentPortrait(opp);
  bindPortraitFallback(portraitBox);

  $('#oppDetailKanji').textContent = opp.kanji;
  $('#oppDetailDiff').textContent = opp.difficulte;
  const oppYourDeck = $('#oppDetailYourDeck');
  if(oppYourDeck){
    oppYourDeck.textContent = `Votre deck : ${getSelectedDuelDeckInfo().shortLabel}`;
  }
  $('#oppDetailName').textContent = opp.nom;
  $('#oppDetailTitle').textContent = opp.titre;
  $('#oppDetailSpec').textContent = 'Spécialité : ' + opp.specialite;

  const traitEl = $('#oppDetailTrait');
  if(traitEl){
    if(opp.traitLabel){
      traitEl.textContent = opp.traitLabel;
      traitEl.classList.remove('hidden');
    } else {
      traitEl.textContent = '';
      traitEl.classList.add('hidden');
    }
  }

  $('#oppDetailQuote').textContent = `« ${opp.quote} »`;
  $('#oppDetailStyle').textContent = AI_STYLE_DESC[opp.aiStyle] || '';

  const rarScore = { legendaire:4, epique:3, rare:2, commune:1 };
  const uniqueCards = [...new Set(opp.deck)]
    .map(getCardById)
    .filter(Boolean)
    .sort((a, b) => (rarScore[b.rarete] - rarScore[a.rarete]) || (b.cout - a.cout))
    .slice(0, 3);

  const cardsWrap = $('#oppDetailCards');
  cardsWrap.innerHTML = '';
  uniqueCards.forEach(c => {
    const chip = document.createElement('span');
    chip.className = 'opp-sig-chip';
    chip.innerHTML = `<span class="opp-sig-sym">${c.symbole}</span><span>${c.nom}</span>`;
    cardsWrap.appendChild(chip);
  });

  openOverlay('#oppDetailOverlay');
  tap();
}

function closeOpponentDetail(){
  G.detailOppId = null;
  closeOverlay('#oppDetailOverlay');
}

function showLobby(){
  duelGen++;
  G.inLobby = true;
  G.busyCombat = false;
  G.phase = 'LOBBY';
  G.targetMode = null;
  G.selectedAttackerSlot = null;
  G.fieldSeal = null;
  G.arenaEvent = DEFAULT_ARENA_EVENT_STATE();
  G.modeConfig = DEFAULT_MODE_CONFIG();
  G.challenge = DEFAULT_CHALLENGE_STATE();
  G.storyDuel = { active: false, oppId: null, pauseSub: '', winTitle: '', winDesc: '', winBtnLabel: '', onWin: null, onAbort: null };
  hideArenaEventToast();
  resetHpVisuals();
  closeAllDuelModals();
  updateDeckBadges();
  $('#arenaBoard').classList.add('hidden');
  $('#duelLobby').classList.remove('hidden');
  playMusicScene('lobby');
}

/* ---------- rendu complet du plateau ---------- */
function renderFieldCardNode(inst, sideKey, idx){
  const cardView = buildCarte(inst);
  const atk = getEffectiveAtk(sideKey, idx);
  const def = getEffectiveDef(sideKey, idx);
  const atkEl = cardView.querySelector('.c-atk b');
  const defEl = cardView.querySelector('.c-def b');
  if(atkEl) atkEl.textContent = atk;
  if(defEl) defEl.textContent = def;
  return cardView;
}

function buildCombatPreviewEl(attSideKey, attSlot, defSideKey, defSlot, defInst){
  const att = G[attSideKey].front[attSlot];
  if(!att || !defInst) return null;

  const baseAtk = getEffectiveAtk(attSideKey, attSlot);
  const { mult, tag } = getAffinityResult(att.affinite, defInst.affinite, att);
  const attPow = Math.round(baseAtk * mult);
  const defVal = defInst.posture === 'atk'
    ? getEffectiveAtk(defSideKey, defSlot)
    : getEffectiveDef(defSideKey, defSlot);

  let cls = 'win';
  let resTxt = defInst.posture === 'atk' ? 'VAINCU' : 'BRISÉ';
  if(defInst.shielded){
    cls = 'neutral';
    resTxt = 'DÉVIÉ';
  } else if(attPow === defVal){
    cls = 'tie';
    resTxt = defInst.posture === 'atk' ? 'ÉGALITÉ' : 'BLOQUÉ';
  } else if(attPow < defVal){
    if(!G.tutorial.active && defInst.posture === 'def'){
      cls = 'riposte';
      const attSyn = getFamilySynergies(attSideKey);
      const recoil = Math.max(0, (defVal - attPow) - attSyn.surplusShield);
      resTxt = recoil > 0 ? `RIPOSTE -${recoil}` : 'RIPOSTE';
    } else {
      cls = 'lose';
      resTxt = 'DÉFAITE';
    }
  }

  const multTag = tag === 'crit' ? ` (×${mult})` : (tag === 'weak' ? ' (×0.75)' : '');
  const el = document.createElement('div');
  el.className = `combat-preview ${cls}`;
  el.innerHTML = `
    <span class="combat-preview-pow">${svgIcon('atk')}<span>${attPow}${multTag}</span></span>
    <span class="combat-preview-res">${resTxt}</span>
  `;
  return el;
}

function renderRow(sel, arr, sideKey, isBack){
  const row = $(sel);
  row.innerHTML = '';
  arr.forEach((inst, idx) => {
    const slot = document.createElement('div');
    slot.className = 'card-slot' + (isBack ? ' back-slot' : '');

    if(inst){
      slot.classList.add('filled');
      if(isBack){
        const b = document.createElement('div');
        b.className = 'card-back' + (sideKey === 'player' ? ' owned' : '');
        b.innerHTML = '<div class="card-back-seal">YORI</div>';
        b.addEventListener('click', () => onBackSlotClick(sideKey, idx));
        slot.appendChild(b);
      } else {
        if(inst.posture === 'def') slot.classList.add('defense');
        const ready = isMonsterReadyToAttack(inst);
        if(sideKey === 'player' && G.phase === 'COMBAT' && ready) slot.classList.add('can-attack');
        if(sideKey === 'player' && G.selectedAttackerSlot === idx) slot.classList.add('selected-attacker');

        const node = renderFieldCardNode(inst, sideKey, idx);
        node.addEventListener('click', () => onFrontSlotClick(sideKey, idx));
        slot.appendChild(node);

        // Prévisualisation pré-attaque sur les monstres adverses ciblables
        if(sideKey === 'enemy' && G.phase === 'COMBAT' && G.selectedAttackerSlot !== null){
          const prevEl = buildCombatPreviewEl('player', G.selectedAttackerSlot, 'enemy', idx, inst);
          if(prevEl) slot.appendChild(prevEl);
        }

        if(inst.posture === 'def'){
          const badge = document.createElement('span');
          badge.className = 'slot-badge def';
          badge.innerHTML = `${svgIcon('def')}<span>${inst.shielded ? 'θ' : 'DÉF'}</span>`;
          slot.appendChild(badge);
        } else if(G.firstTurnMatch && sideKey === G.activeSide){
          const badge = document.createElement('span');
          badge.className = 'slot-badge tired';
          badge.textContent = '1er tour';
          slot.appendChild(badge);
        } else if(sideKey === 'player' && G.activeSide === 'player' && G.phase === 'COMBAT' && ready){
          const badge = document.createElement('span');
          badge.className = 'slot-badge ready';
          badge.innerHTML = `${svgIcon('atk')}<span>${inst.shielded ? 'θ' : 'Prêt'}</span>`;
          slot.appendChild(badge);
        } else if(inst.shielded){
          const badge = document.createElement('span');
          badge.className = 'slot-badge def';
          badge.textContent = 'θ';
          slot.appendChild(badge);
        }

        /* Badges d'états altérés (Brûlure, Entrave, Sceau, Régénération) */
        const activeStatuses = [
          { key:'brulure', label:'Brûlure', val: inst.statuses?.brulure || 0 },
          { key:'entrave', label:'Entrave', val: inst.statuses?.entrave || 0 },
          { key:'sceau',   label:'Sceau',   val: inst.statuses?.sceau || 0 },
          { key:'regen',   label:'Régén',   val: (inst.statuses?.regen > 0 || (!inst.statuses?.sceau && inst.effet?.type === 'regen_self')) ? 1 : 0 }
        ].filter(s => s.val > 0);
        if(activeStatuses.length){
          const wrap = document.createElement('div');
          wrap.className = 'slot-statuses';
          activeStatuses.forEach(s => {
            const sb = document.createElement('span');
            sb.className = `status-badge ${s.key}`;
            sb.innerHTML = `${svgIcon(s.key)}<span>${s.label}</span>`;
            wrap.appendChild(sb);
          });
          slot.appendChild(wrap);
        }
      }
    } else {
      slot.addEventListener('click', () => {
        if(isBack) onBackSlotClick(sideKey, idx);
        else onFrontSlotClick(sideKey, idx);
      });
    }

    if(isSlotValidTarget(sideKey, isBack, idx, inst)){
      slot.classList.add(isAttackOrHarmTarget() ? 'attack-target' : 'targetable');
    }

    const tut = getTutStep();
    if(tut && G.activeSide === 'player' && !isBack){
      if(tut.kind === 'target_ally' && sideKey === 'player' && inst?.id === tut.cardId && G.targetMode?.kind === 'spell_ally_monster'){
        slot.classList.add('tut-highlight');
      } else if(tut.kind === 'attack' && G.phase === 'COMBAT'){
        if(G.selectedAttackerSlot === null && sideKey === 'player' && inst?.id === tut.attCardId){
          slot.classList.add('tut-highlight');
        } else if(G.selectedAttackerSlot !== null && tut.targetSide === 'enemy' && sideKey === 'enemy' && idx === tut.targetSlot && inst){
          slot.classList.add('tut-highlight');
        }
      }
    }

    row.appendChild(slot);
  });
}

function canDirectAttackNow(){
  return !G.busyCombat
    && G.activeSide === 'player'
    && G.phase === 'COMBAT'
    && G.selectedAttackerSlot !== null
    && G.enemy.front.every(m => m === null);
}

function triggerDirectAttack(){
  if(!canDirectAttackNow()) return false;
  const tut = getTutStep();
  if(tut && (tut.kind !== 'attack' || tut.targetSide !== 'direct')){
    nudgeTutorial();
    return true;
  }
  const attSlot = G.selectedAttackerSlot;
  G.selectedAttackerSlot = null;
  executeAttack('player', attSlot, 'enemy', null);
  return true;
}

function isAttackOrHarmTarget(){
  if(G.phase === 'COMBAT' && G.selectedAttackerSlot !== null) return true;
  return G.targetMode?.kind === 'spell_enemy_monster';
}

function isSlotValidTarget(sideKey, isBack, idx, inst){
  if(G.phase === 'COMBAT' && G.selectedAttackerSlot !== null){
    return sideKey === 'enemy' && !isBack && inst !== null;
  }
  if(!G.targetMode) return false;
  if(G.targetMode.kind === 'summon_front'){
    return sideKey === 'player' && !isBack && inst === null;
  }
  if(G.targetMode.kind === 'ascension_sacrifice'){
    return sideKey === 'player' && !isBack && inst !== null;
  }
  if(G.targetMode.kind === 'set_back'){
    return sideKey === 'player' && isBack && inst === null;
  }
  if(G.targetMode.kind === 'spell_ally_monster'){
    if(sideKey !== 'player' || isBack || !inst) return false;
    if(G.targetMode.reqAff && inst.affinite !== G.targetMode.reqAff) return false;
    return true;
  }
  if(G.targetMode.kind === 'spell_enemy_monster'){
    if(sideKey !== 'enemy' || isBack || !inst) return false;
    if(G.targetMode.maxAtk !== undefined && getEffectiveAtk('enemy', idx) > G.targetMode.maxAtk) return false;
    return true;
  }
  return false;
}

function renderHand(){
  const eh = $('#enemyHand');
  eh.innerHTML = '';
  const eCount = G.enemy.hand.length;
  for(let i = 0; i < eCount; i++){
    const c = document.createElement('div');
    c.className = 'enemy-hand-card';
    c.textContent = 'YORI';
    eh.appendChild(c);
  }

  const ph = $('#playerHand');
  ph.innerHTML = '';
  G.player.hand.forEach((inst, idx) => {
    const shell = buildCarte(inst);
    const effCost = getEffectiveCost('player', inst);
    const costSpan = shell.querySelector('.c-cost b');
    if(costSpan) costSpan.textContent = effCost;

    const canAct = G.phase === 'MAIN' && G.activeSide === 'player' && !G.targetMode;
    const affordable = effCost <= G.player.ink;
    shell.classList.toggle('playable', canAct && affordable);
    shell.classList.toggle('unplayable', !affordable);
    const tut = getTutStep();
    if(tut && G.activeSide === 'player' && G.phase === 'MAIN' && !G.targetMode && tut.cardId === inst.id){
      shell.classList.add('tut-highlight');
    }
    shell.addEventListener('click', () => onHandCardClick(idx));
    ph.appendChild(shell);
  });
}

function renderInkRow(boxSel, countSel, cur){
  const box = $(boxSel);
  box.innerHTML = '';
  for(let i = 1; i <= ANCRE_MAX; i++){
    const d = document.createElement('div');
    d.className = 'ink-drop ' + (i <= cur ? 'active' : 'empty');
    box.appendChild(d);
  }
  $(countSel).textContent = cur + ' / ' + ANCRE_MAX;
}

function renderHud(){
  const av = $('#enemyAvatar');
  if(av.dataset.oppId !== G.opponent.id){
    av.dataset.oppId = G.opponent.id;
    av.classList.toggle('is-kanji-portrait', G.opponent.portraitType === 'kanji');
    av.style.setProperty('--opp-accent', G.opponent.accent || '#e5b95c');
    av.innerHTML = renderOpponentPortrait(G.opponent);
    bindPortraitFallback(av);
  }
  $('#enemyName').textContent = G.opponent.nom;
  const turnGain = getTurnInkGain();
  const inkRateTxt = turnGain > INK_GAIN ? `Encre (+${turnGain}/t)` : 'Encre';
  $('#enemySpecLabel').textContent = inkRateTxt;
  const playerInkLbl = $('.hud-ink-label-player');
  if(playerInkLbl) playerInkLbl.textContent = inkRateTxt;

  syncSideHpVisual('enemy', G.enemy.hp);
  syncSideHpVisual('player', G.player.hp);

  renderInkRow('#enemyInk', '#enemyInkCount', G.enemy.ink);
  renderInkRow('#playerInk', '#playerInkCount', G.player.ink);

  $('#enemyDeckCount').textContent = G.enemy.deck.length;
  $('#playerDeckCount').textContent = G.player.deck.length;
  $('#enemyGyCount').textContent = G.enemy.graveyard.length;
  $('#playerGyCount').textContent = G.player.graveyard.length;

  const canDirect = canDirectAttackNow();
  const ez = $('#enemyTargetZone');
  const ef = $('.field-zone.enemy-field');
  ez.classList.toggle('direct-target', canDirect);
  ef?.classList.toggle('direct-target', canDirect);

  $('#turnNum').textContent = 'TOUR ' + G.turn;
  $('#turnDot').classList.toggle('enemy', G.activeSide === 'enemy');

  const phaseLabels = {
    SHIFUMI: 'SHIFUMI',
    DRAW_CHOICE: 'PIOCHE',
    MAIN: 'PRINCIPAL',
    COMBAT: 'COMBAT',
    AI_TURN: 'TOUR ADV.',
    GAME_OVER: 'TERMINÉ'
  };
  $('#phaseTag').textContent = phaseLabels[G.phase] || '';

  const combatBtn = $('#combatModeBtn');
  const endBtn = $('#endTurn');
  if(G.activeSide === 'player' && G.phase === 'MAIN'){
    const ready = hasAnyReadyAttacker('player');
    combatBtn.classList.toggle('hidden', !ready);
    endBtn.disabled = false;
    endBtn.textContent = 'FIN TOUR';
  } else if(G.activeSide === 'player' && G.phase === 'COMBAT'){
    combatBtn.classList.add('hidden');
    endBtn.disabled = false;
    endBtn.textContent = 'FIN TOUR';
  } else {
    combatBtn.classList.add('hidden');
    endBtn.disabled = true;
    endBtn.textContent = G.activeSide === 'enemy' ? 'TOUR ADV...' : 'FIN TOUR';
  }

  const tut = getTutStep();
  combatBtn?.classList.toggle('tut-highlight', Boolean(tut && G.activeSide === 'player' && G.phase === 'MAIN' && tut.kind === 'enter_combat'));
  endBtn?.classList.toggle('tut-highlight', Boolean(tut && G.activeSide === 'player' && tut.kind === 'end_turn'));
  const tutDirect = Boolean(tut && canDirect && tut.kind === 'attack' && tut.targetSide === 'direct');
  ez?.classList.toggle('tut-highlight', tutDirect);
  ef?.classList.toggle('tut-highlight', tutDirect);
  syncTutorialUi();

  /* Synergies typographiques des deux camps */
  [['enemy', '#enemySynergies'], ['player', '#playerSynergies']].forEach(([sk, sel]) => {
    const box = $(sel);
    if(!box) return;
    const syn = getFamilySynergies(sk);
    box.innerHTML = '';
    syn.list.forEach(item => {
      const row = document.createElement('div');
      row.className = 'syn-line' + (item.tier === 3 ? ' tier3' : '');
      row.innerHTML = `<span class="syn-name">${item.label}</span><span class="syn-fx">${item.fx}</span>`;
      box.appendChild(row);
    });
  });

  /* Sceau de Terrain actif */
  const sealBtn = $('#fieldSealBtn');
  const sealName = $('#fieldSealName');
  if(sealBtn && sealName){
    sealBtn.classList.remove('empty', 'seal-force', 'seal-vitesse', 'seal-strategie');
    if(G.fieldSeal){
      sealBtn.classList.add(`seal-${G.fieldSeal.card.affinite}`);
      sealName.textContent = `${G.fieldSeal.card.symbole} · ${G.fieldSeal.card.nom}`;
    } else {
      sealBtn.classList.add('empty');
      sealName.textContent = 'Aucun Sceau';
    }
  }

  /* Badge Épreuves du Scribe */
  const chBadge = $('#challengeBadge');
  if(chBadge){
    chBadge.classList.toggle('hidden', !G.challenge.active);
    if(G.challenge.active){
      if(G.challenge.mode === 'blitz'){
        chBadge.textContent = 'BLITZ · 4000 PV';
      } else if(G.challenge.mode === 'survival'){
        const bonusTxt = G.challenge.round > 0 ? ` (+${G.challenge.round * 120})` : '';
        chBadge.textContent = `SURVIE #${G.challenge.streak + 1}${bonusTxt}`;
      } else {
        const bonusTxt = G.challenge.round > 0 ? ` (+${G.challenge.round * 150})` : '';
        chBadge.textContent = `DÉFI ${G.challenge.round + 1}/3${bonusTxt}`;
      }
    }
  }
}

function renderAll(){
  if(!G.player || !G.enemy) return;
  renderRow('#enemyBackRow', G.enemy.back, 'enemy', true);
  renderRow('#enemyFrontRow', G.enemy.front, 'enemy', false);
  renderRow('#playerFrontRow', G.player.front, 'player', false);
  renderRow('#playerBackRow', G.player.back, 'player', true);
  renderHand();
  renderHud();
}

/* ---------- Hub Épreuves du Scribe (Défi 3 Duels · Duel Blitz · Survie Infinie) ---------- */
function pickRandomFromIds(ids){
  const id = ids[Math.floor(Math.random() * ids.length)];
  return getOpponentById(id);
}

function rollScribeChallengeRoster(){
  const tier1 = pickRandomFromIds(['renji', 'sora', 'sextus', 'aoi', 'tetsuo']);
  const tier2Pool = ['sextus', 'aoi', 'tetsuo', 'euclide', 'kage', 'haku'].filter(id => id !== tier1.id);
  const tier2 = pickRandomFromIds(tier2Pool);
  const tier3 = pickRandomFromIds(['kenji', 'hypatie', 'akane', 'yori']);
  return [tier1, tier2, tier3];
}

function pickBlitzOpponent(){
  return OPPONENTS[Math.floor(Math.random() * OPPONENTS.length)] || OPPONENTS[0];
}

function pickSurvivalOpponent(round, excludeId = null){
  const pool = round <= 1
    ? ['renji', 'sora', 'sextus', 'aoi', 'tetsuo']
    : (round <= 3
      ? ['sextus', 'aoi', 'tetsuo', 'euclide', 'kage', 'haku']
      : ['euclide', 'kage', 'haku', 'kenji', 'akane', 'hypatie', 'yori']);
  const filtered = pool.filter(id => id !== excludeId);
  return pickRandomFromIds(filtered.length ? filtered : pool);
}

function makeChallengeOppCard(opp, tagText, modText){
  const step = document.createElement('div');
  step.className = 'challenge-step';
  step.style.setProperty('--opp-accent', opp.accent || '#e5b95c');
  const portCls = 'challenge-portrait' + (opp.portraitType === 'kanji' ? ' is-kanji-portrait' : '');
  step.innerHTML = `
    <span class="challenge-round-tag">${tagText}</span>
    <div class="${portCls}">${renderOpponentPortrait(opp)}</div>
    <div class="challenge-opp-name">${opp.nom}</div>
    <div class="challenge-opp-diff">${opp.difficulte}</div>
    <div class="challenge-opp-mod">${modText}</div>
  `;
  bindPortraitFallback(step.querySelector('.challenge-portrait'));
  return step;
}

function renderChallengeRoster(){
  const mode = G.challenge.mode || 'challenge';
  const wrap = $('#challengeRoster');
  const titleEl = $('#trialTitle');
  const descEl = $('#trialDesc');
  const recRow = $('#trialRecordRow');
  const bestEl = $('#trialBestStreak');
  const startBtn = $('#challengeStartBtn');

  document.querySelectorAll('#trialTabs .trial-tab').forEach(tab => {
    const active = tab.dataset.trial === mode;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });

  if(!wrap) return;
  wrap.innerHTML = '';

  if(mode === 'blitz'){
    wrap.classList.add('is-single');
    if(titleEl) titleEl.textContent = 'Duel Blitz';
    if(descEl) descEl.innerHTML = 'Affrontement éclair à <b>4000 PV</b> et <b>6 Encres</b> dès l’ouverture avec cadence IA accélérée.';
    recRow?.classList.add('hidden');
    if(startBtn) startBtn.textContent = 'Lancer le Blitz';

    const opp = G.challenge.blitzOpp || pickBlitzOpponent();
    G.challenge.blitzOpp = opp;
    wrap.appendChild(makeChallengeOppCard(opp, 'Adversaire Blitz', `${BLITZ_PV} PV · 6 Encres`));

    const rules = document.createElement('div');
    rules.className = 'challenge-rules-card';
    rules.innerHTML = `
      <div class="challenge-rules-title">Lois du Duel Blitz</div>
      <ul class="challenge-rules-list">
        <li><b>${BLITZ_PV} PV</b> pour chaque camp : les coups directs deviennent décisifs.</li>
        <li><b>${BLITZ_INK_START} Encres</b> dès le tour 1 pour déployer vos cartes fortes immédiatement.</li>
        <li><b>Cadence rapide</b> : tours adverses accélérés pour des parties nerveuses.</li>
      </ul>
    `;
    wrap.appendChild(rules);
    return;
  }

  if(mode === 'survival'){
    wrap.classList.add('is-single');
    if(titleEl) titleEl.textContent = 'Survie Infinie';
    if(descEl) descEl.innerHTML = 'Enchaînez un maximum de victoires avec <b>+1500 PV récupérés</b> après chaque duel (max 8000).';
    const best = getSurvivalBestStreak();
    recRow?.classList.remove('hidden');
    if(bestEl) bestEl.textContent = `${best} victoire${best > 1 ? 's' : ''}`;
    if(startBtn) startBtn.textContent = 'Commencer la Survie';

    const opp = G.challenge.survivalOpp || pickSurvivalOpponent(0);
    G.challenge.survivalOpp = opp;
    wrap.appendChild(makeChallengeOppCard(opp, 'Vague #1', '8000 PV · Série infinie'));

    const rules = document.createElement('div');
    rules.className = 'challenge-rules-card';
    rules.innerHTML = `
      <div class="challenge-rules-title">Lois de la Survie</div>
      <ul class="challenge-rules-list">
        <li><b>Capital persistant</b> : vos PV restent d’une vague à l’autre.</li>
        <li><b>Soin de victoire</b> : récupérez <b>+${SURVIVAL_HEAL} PV</b> après chaque adversaire vaincu.</li>
        <li><b>Escalade progressive</b> : l’ennemi gagne <b>+120 ATK/DEF</b> par manche.</li>
      </ul>
    `;
    wrap.appendChild(rules);
    return;
  }

  wrap.classList.remove('is-single');
  if(titleEl) titleEl.textContent = 'Défi du Scribe';
  if(descEl) descEl.innerHTML = 'Enchaînez <b>3 duels aléatoires</b> à difficulté croissante avec un seul capital de <b>8000 PV</b>.';
  recRow?.classList.add('hidden');
  if(startBtn) startBtn.textContent = 'Lancer le Défi';

  const mods = ['Échauffement', '+150 ATK/DEF · 4 Encres', '+300 ATK/DEF · 5 Encres'];
  G.challenge.roster.forEach((opp, idx) => {
    wrap.appendChild(makeChallengeOppCard(opp, `Duel ${idx + 1}/3`, mods[idx]));
  });
}

function setTrialHubMode(mode){
  const cleanMode = (mode === 'blitz' || mode === 'survival') ? mode : 'challenge';
  G.challenge.mode = cleanMode;
  G.challenge.round = 0;
  G.challenge.streak = 0;
  G.challenge.runDeckIds = null;
  G.challenge.runDeckLabel = '';
  if(cleanMode === 'blitz'){
    G.challenge.blitzOpp = pickBlitzOpponent();
    G.challenge.playerHp = BLITZ_PV;
  } else if(cleanMode === 'survival'){
    G.challenge.survivalOpp = pickSurvivalOpponent(0);
    G.challenge.playerHp = PV_JOUEUR;
  } else {
    if(!G.challenge.roster.length) G.challenge.roster = rollScribeChallengeRoster();
    G.challenge.playerHp = PV_JOUEUR;
  }
  renderChallengeRoster();
}

/* ---------- Shifumi d'ouverture rythmé (3 temps) ---------- */
function resolveModeConfigForMatch(){
  if(G.challenge.active && G.challenge.mode === 'blitz'){
    return { maxHp: BLITZ_PV, startInk: BLITZ_INK_START, aiDelayMs: 420 };
  }
  return DEFAULT_MODE_CONFIG();
}

function startMatchWithOpponent(oppId, opts = {}){
  closeOpponentDetail();
  closeOverlay('#scribeChallengeOverlay');
  closeOverlay('#deckBuilderOverlay');
  if(!opts.keepChallenge){
    G.challenge = DEFAULT_CHALLENGE_STATE();
  }
  if(!opts.keepStoryDuel){
    G.storyDuel = { active: false, oppId: null, pauseSub: '', winTitle: '', winDesc: '', winBtnLabel: '', onWin: null, onAbort: null };
  }
  G.tutorial = { active: false, step: 0, onWin: null, onAbort: null };
  G.modeConfig = resolveModeConfigForMatch();
  G.opponent = getOpponentById(oppId);
  G.inLobby = false;
  duelGen++;
  G.busyCombat = false;
  G.paused = false;
  G.targetMode = null;
  G.selectedAttackerSlot = null;
  G.fieldSeal = null;
  G.arenaEvent = DEFAULT_ARENA_EVENT_STATE();
  hideArenaEventToast();

  const maxHp = getMaxHp();
  const startHp = G.challenge.active
    ? Math.max(1, Math.min(maxHp, G.challenge.playerHp))
    : maxHp;
  const playerDeckIds = resolveMatchPlayerDeckIds();
  G.player = makeSideState('Vous (Scribe)', playerDeckIds);
  G.player.hp = startHp;
  G.enemy = makeSideState(G.opponent.nom, G.opponent.deck);
  if(G.challenge.active && G.challenge.mode === 'challenge' && G.challenge.round > 0){
    G.enemy.ink = Math.min(ANCRE_MAX, G.modeConfig.startInk + G.challenge.round);
  } else if(G.challenge.active && G.challenge.mode === 'survival' && G.challenge.round > 0){
    G.enemy.ink = Math.min(6, G.modeConfig.startInk + Math.floor(G.challenge.round / 2));
  }
  if(G.opponent.traitId === 'givre_initial'){
    G.enemy.ink = Math.min(ANCRE_MAX, G.enemy.ink + 1);
  }
  G.turn = 1;
  G.firstTurnMatch = true;
  G.inkSurgeAnnounced = false;
  G.shifumiAnimating = false;
  G.phase = 'SHIFUMI';

  $('#duelLobby').classList.add('hidden');
  $('#arenaBoard').classList.remove('hidden');
  syncArenaFxSize();
  resetHpVisuals(startHp);

  const deckTag = (!G.storyDuel.active && !G.tutorial.active)
    ? (G.challenge.active && G.challenge.runDeckLabel
      ? G.challenge.runDeckLabel
      : (duelDeckState.mode !== 'main' ? getSelectedDuelDeckInfo().shortLabel : ''))
    : '';
  let modeBanner = deckTag
    ? `Shifumi d’ouverture contre ${G.opponent.nom} · ${deckTag}…`
    : `Shifumi d’ouverture contre ${G.opponent.nom}…`;
  let pauseSub = deckTag
    ? `Duel en cours — ${G.opponent.nom} (${deckTag})`
    : `Duel en cours — ${G.opponent.nom}`;
  if(G.challenge.active){
    if(G.challenge.mode === 'blitz'){
      pauseSub = `Duel Blitz — ${G.opponent.nom}`;
      modeBanner = `Duel Blitz (${BLITZ_PV} PV · 6 Encres) — Shifumi contre ${G.opponent.nom}…`;
    } else if(G.challenge.mode === 'survival'){
      pauseSub = `Survie Infinie (#${G.challenge.streak + 1}) — ${G.opponent.nom}`;
      modeBanner = `Survie Infinie (#${G.challenge.streak + 1}) — Shifumi contre ${G.opponent.nom}…`;
    } else {
      pauseSub = `Défi du Scribe (${G.challenge.round + 1}/3) — ${G.opponent.nom}`;
      modeBanner = `Défi du Scribe (${G.challenge.round + 1}/3) — Shifumi contre ${G.opponent.nom}…`;
    }
  } else if(G.storyDuel.active){
    pauseSub = G.storyDuel.pauseSub || `Mode Histoire — ${G.opponent.nom}`;
    modeBanner = `Mode Histoire — Shifumi contre ${G.opponent.nom}…`;
  }

  $('#pauseOppSub').textContent = pauseSub;
  renderAll();
  setBanner(modeBanner);
  openShifumi();
  whoosh(.08);
  playMusicScene(G.opponent.isBoss ? 'boss' : 'duel');
}

function setShifumiButtonsEnabled(enabled){
  document.querySelectorAll('.shi-btn').forEach(b => { b.disabled = !enabled; });
}

function resetShifumiVisuals(){
  $('#shiPlayerSign').innerHTML = svgIcon('shifumi_pierre');
  $('#shiEnemySign').innerHTML = svgIcon('shifumi_pierre');
  $('#shiPlayerBox').classList.remove('shake', 'reveal', 'winner');
  $('#shiEnemyBox').classList.remove('shake', 'reveal', 'winner');
  $('#shifumiFlash').classList.remove('burst');
  $('#shifumiBeat').textContent = 'VS';
  $('#shifumiBeat').classList.remove('pulse');
}

function openShifumi(){
  $('#shifumiOppName').textContent = G.opponent.nom;
  $('#shiOppShort').textContent = G.opponent.nom;
  resetShifumiVisuals();
  $('#shifumiChoices').classList.remove('hidden');
  $('#shifumiStartBtn').classList.add('hidden');
  setShifumiButtonsEnabled(true);
  $('#shifumiStatus').textContent = 'Choisissez votre signe !';
  openOverlay('#shifumiOverlay');
}

function triggerShifumiBeatVisual(text, final = false){
  const pBox = $('#shiPlayerBox');
  const eBox = $('#shiEnemyBox');
  const beat = $('#shifumiBeat');
  pBox.classList.remove('shake');
  eBox.classList.remove('shake');
  beat.classList.remove('pulse');
  void beat.offsetWidth;
  if(!final){
    pBox.classList.add('shake');
    eBox.classList.add('shake');
  }
  beat.textContent = text;
  beat.classList.add('pulse');
  shifumiBeat(final);
}

async function playShifumi(playerSign){
  if(G.shifumiAnimating) return;
  const gen = duelGen;
  G.shifumiAnimating = true;
  setShifumiButtonsEnabled(false);

  const signs = ['pierre', 'feuille', 'ciseaux'];
  const enemySign = signs[Math.floor(Math.random() * signs.length)];

  resetShifumiVisuals();
  $('#shifumiStatus').textContent = 'Poings levés…';

  // Temps 1 : SHI
  triggerShifumiBeatVisual('SHI…', false);
  await sleep(460);
  if(gen !== duelGen) return;

  // Temps 2 : FU
  triggerShifumiBeatVisual('FU…', false);
  await sleep(460);
  if(gen !== duelGen) return;

  // Temps 3 : MI ! (Impact & révélation)
  $('#shiPlayerSign').innerHTML = svgIcon(SHIFUMI_META[playerSign].icon);
  $('#shiEnemySign').innerHTML = svgIcon(SHIFUMI_META[enemySign].icon);
  $('#shiPlayerBox').classList.add('reveal');
  $('#shiEnemyBox').classList.add('reveal');
  const flash = $('#shifumiFlash');
  flash.classList.remove('burst');
  void flash.offsetWidth;
  flash.classList.add('burst');
  triggerShifumiBeatVisual('MI !', true);

  if(playerSign === enemySign){
    hitImpact(false);
    $('#shifumiStatus').textContent = 'Égalité ! Choisissez à nouveau.';
    await sleep(620);
    if(gen !== duelGen) return;
    setShifumiButtonsEnabled(true);
    G.shifumiAnimating = false;
    return;
  }

  const playerWins = SHIFUMI_META[playerSign].beats === enemySign;
  hitImpact(playerWins);
  G.activeSide = playerWins ? 'player' : 'enemy';
  $(playerWins ? '#shiPlayerBox' : '#shiEnemyBox').classList.add('winner');
  $('#shifumiStatus').textContent = playerWins
    ? 'Victoire au Shifumi ! Vous commencez (1er tour sans attaque).'
    : `${G.opponent.nom} commence (1er tour sans attaque).`;
  $('#shifumiChoices').classList.add('hidden');
  $('#shifumiStartBtn').classList.remove('hidden');
  G.shifumiAnimating = false;
}

function beginAfterShifumi(){
  closeOverlay('#shifumiOverlay');
  for(let i = 0; i < HAND_START; i++){
    if(G.player.deck.length) G.player.hand.push(G.player.deck.pop());
    if(G.enemy.deck.length) G.enemy.hand.push(G.enemy.deck.pop());
  }
  renderAll();
  syncArenaFxSize();
  cardShuffle();

  if(G.activeSide === 'player'){
    startPlayerTurn();
  } else {
    startEnemyTurn();
  }
}

/* ---------- Déroulement des tours & effets périodiques ---------- */
function processStartOfTurnEffects(sideKey){
  const side = G[sideKey];
  if(!side) return;
  const syn = getFamilySynergies(sideKey);
  if(syn.inkBonus > 0){
    side.ink = Math.min(ANCRE_MAX, side.ink + syn.inkBonus);
  }

  let totalHeal = 0;
  side.front.forEach((m, idx) => {
    if(!m) return;
    const hasRegen = (m.statuses?.regen > 0) || (!m.statuses?.sceau && m.effet?.type === 'regen_self');
    if(hasRegen){
      const prev = side.hp;
      side.hp = Math.min(getMaxHp(), side.hp + 250);
      const gained = side.hp - prev;
      totalHeal += gained;
      const el = getSlotEl(sideKey, 'front', idx);
      if(el) spawnFloatingPopup(el, '+250 PV', 'dmg-popup heal');
    }
  });
  if(totalHeal > 0){
    statusApply('regen');
    spawnArenaImpact(getAvatarTargetEl(sideKey), '#34d399', 20);
  }
}

async function processEndOfTurnEffects(sideKey, gen){
  const side = G[sideKey];
  const oppKey = sideKey === 'player' ? 'enemy' : 'player';
  const opp = G[oppKey];
  if(!side || !opp) return;

  const burnedOut = [];
  let burnHp = 0;
  side.front.forEach((m, idx) => {
    if(!m) return;
    if(m.statuses?.brulure > 0){
      m.currentAtk = Math.max(0, m.currentAtk - 250);
      m.currentDef = Math.max(0, m.currentDef - 250);
      burnHp += 200;
      const el = getSlotEl(sideKey, 'front', idx);
      if(el){
        spawnArenaImpact(el, '#f87171', 16);
        spawnFloatingPopup(el, 'BRÛLURE -250', 'dmg-popup');
      }
      if(m.currentAtk <= 0 || (m.posture === 'def' && m.currentDef <= 0)){
        burnedOut.push(idx);
      }
    }
    if(m.statuses?.entrave > 0) m.statuses.entrave = Math.max(0, m.statuses.entrave - 1);
    if(m.statuses?.sceau > 0) m.statuses.sceau = Math.max(0, m.statuses.sceau - 1);
  });

  if(burnHp > 0){
    side.hp = Math.max(0, side.hp - burnHp);
    const av = getAvatarTargetEl(sideKey);
    spawnFloatingPopup(av, `-${burnHp} PV`, 'dmg-popup crit');
    statusApply('brulure');
  }

  /* Sceau de Terrain Brasier : 200 PV à l'adversaire si le joueur du tour contrôle un Force */
  if(G.fieldSeal?.card.effet?.type === 'terrain_brasier' && side.front.some(m => m && m.affinite === 'force')){
    opp.hp = Math.max(0, opp.hp - 200);
    const oppAv = getAvatarTargetEl(oppKey);
    spawnArenaImpact(oppAv, '#f87171', 18);
    spawnFloatingPopup(oppAv, '-200 PV (Brasier)', 'dmg-popup crit');
    statusApply('brulure');
  }

  renderHud();
  if(burnedOut.length){
    await Promise.all(burnedOut.map(idx => destroySlotWithFx(sideKey, idx, gen, '#f87171')));
    if(gen !== duelGen) return;
  } else if(burnHp > 0){
    await waitPaused(320, gen);
    if(gen !== duelGen) return;
  }
  renderAll();
  checkGameOver();
}

async function maybeTriggerArenaEvent(gen){
  if(G.tutorial.active || G.phase === 'GAME_OVER' || G.turn < 2 || gen !== duelGen) return false;
  const st = G.arenaEvent || (G.arenaEvent = DEFAULT_ARENA_EVENT_STATE());

  if(st.cooldown > 0){
    st.cooldown -= 1;
    st.chance = Math.min(0.70, +(st.chance + 0.12).toFixed(2));
    return false;
  }
  if(Math.random() >= st.chance){
    st.chance = Math.min(0.70, +(st.chance + 0.12).toFixed(2));
    return false;
  }

  const pool = ARENA_EVENTS.filter(ev => ev.id !== st.lastEventId);
  const ev = pool[Math.floor(Math.random() * pool.length)] || ARENA_EVENTS[0];
  st.lastEventId = ev.id;
  st.chance = 0.18;
  st.cooldown = 1;

  G.busyCombat = true;
  try {
    showArenaEventToast(ev.kanji, ev.title, ev.desc, gen);
    setBanner(`Caprice des Dieux — ${ev.title} : ${ev.desc}`);
    ascensionBoom();

    if(ev.id === 'rain'){
      ['player', 'enemy'].forEach(sk => {
        const s = G[sk];
        if(!s) return;
        const before = s.ink;
        s.ink = Math.min(ANCRE_MAX, s.ink + 2);
        const av = getAvatarTargetEl(sk);
        spawnArenaImpact(av, ev.color, 20);
        if(s.ink > before) spawnFloatingPopup(av, `+${s.ink - before} ENCRE`, 'dmg-popup heal');
      });
    } else if(ev.id === 'eclipse'){
      ['player', 'enemy'].forEach(sk => {
        G[sk]?.front.forEach((m, idx) => {
          if(!m) return;
          m.currentAtk += 250;
          m.currentDef += 250;
          const el = getSlotEl(sk, 'front', idx);
          if(el){
            spawnShockwave(el, ev.color, 58);
            spawnArenaImpact(el, ev.color, 18);
            spawnFloatingPopup(el, '+250/+250', 'dmg-popup heal');
          }
        });
      });
    } else if(ev.id === 'blessing'){
      const maxHp = getMaxHp();
      ['player', 'enemy'].forEach(sk => {
        const s = G[sk];
        if(!s) return;
        const prev = s.hp;
        s.hp = Math.min(maxHp, s.hp + 400);
        const gained = s.hp - prev;
        const av = getAvatarTargetEl(sk);
        spawnArenaImpact(av, ev.color, 22);
        if(gained > 0) spawnFloatingPopup(av, `+${gained} PV`, 'dmg-popup heal');
      });
    } else if(ev.id === 'ember'){
      const burnedOut = [];
      ['player', 'enemy'].forEach(sk => {
        G[sk]?.front.forEach((m, idx) => {
          if(!m || m.posture !== 'atk') return;
          m.currentAtk = Math.max(0, m.currentAtk - 200);
          const el = getSlotEl(sk, 'front', idx);
          if(el){
            spawnArenaImpact(el, ev.color, 18);
            spawnFloatingPopup(el, '-200 ATK', 'dmg-popup');
          }
          if(m.currentAtk <= 0) burnedOut.push([sk, idx]);
        });
      });
      if(burnedOut.length){
        renderAll();
        await Promise.all(burnedOut.map(([sk, idx]) => destroySlotWithFx(sk, idx, gen, '#f87171')));
        if(gen !== duelGen) return true;
      }
    } else if(ev.id === 'mist'){
      ['player', 'enemy'].forEach(sk => {
        const s = G[sk];
        if(!s || !s.deck.length) return;
        s.hand.push(s.deck.pop());
        const av = getAvatarTargetEl(sk);
        spawnArenaImpact(av, ev.color, 18);
        spawnFloatingPopup(av, '+1 CARTE', 'dmg-popup heal');
      });
    }

    renderAll();
    if(!(await waitPaused(520, gen))) return true;
    checkGameOver();
    return true;
  } finally {
    G.busyCombat = false;
  }
}

async function startPlayerTurn(){
  if(G.phase === 'GAME_OVER') return;
  const gen = duelGen;
  G.activeSide = 'player';
  G.targetMode = null;
  G.selectedAttackerSlot = null;

  G.player.front.forEach(m => {
    if(!m) return;
    m.tempAtkBonus = 0;
    m.attackedCount = 0;
    m.doubleAttack = false;
    m.shielded = false;
  });

  processStartOfTurnEffects('player');

  if(G.player.nextTurnBonusInk > 0){
    G.player.ink = Math.min(ANCRE_MAX, G.player.ink + G.player.nextTurnBonusInk);
    G.player.nextTurnBonusInk = 0;
  }

  renderAll();
  if(!G.tutorial.active && G.turn >= INK_SURGE_TURN && !G.inkSurgeAnnounced && G.phase !== 'GAME_OVER'){
    G.inkSurgeAnnounced = true;
    showArenaEventToast('墨', 'Flux d’Encre Accéléré', `À partir du tour ${INK_SURGE_TURN}, chaque camp recharge +${INK_SURGE_GAIN} Encres par tour !`, gen);
  }
  if(!G.tutorial.active && G.turn >= 2 && G.phase !== 'GAME_OVER'){
    await maybeTriggerArenaEvent(gen);
    if(gen !== duelGen || G.phase === 'GAME_OVER') return;
  }

  if(G.player.deck.length >= 2){
    G.phase = 'DRAW_CHOICE';
    renderAll();
    openDrawChoice();
  } else if(G.player.deck.length === 1){
    const lone = G.player.deck.pop();
    G.player.hand.push(lone);
    enterPlayerMainPhase(`Dernière carte piochée : ${lone.nom}.`);
  } else {
    enterPlayerMainPhase('Votre deck est vide — jouez avec votre main et le terrain !');
  }
}

function openDrawChoice(){
  const c1 = G.player.deck.pop();
  const c2 = G.player.deck.pop();
  const pair = $('#drawPair');
  pair.innerHTML = '';
  const tut = getTutStep();

  [ [c1, c2], [c2, c1] ].forEach(([picked, returned]) => {
    const wrap = document.createElement('button');
    wrap.type = 'button';
    wrap.className = 'draw-pick';
    if(tut?.kind === 'draw' && picked.id === tut.pickId){
      wrap.classList.add('tut-highlight');
    }
    wrap.appendChild(buildCarte(picked));
    const lbl = document.createElement('span');
    lbl.className = 'draw-pick-label';
    lbl.textContent = picked.nom;
    wrap.appendChild(lbl);

    wrap.addEventListener('click', () => {
      if(tut?.kind === 'draw' && !tut.pickAny && picked.id !== tut.pickId){
        nudgeTutorial(`Choisis la carte en surbrillance (${getCardById(tut.pickId)?.nom}) pour cette leçon !`);
        return;
      }
      G.player.hand.push(picked);
      if(G.tutorial.active){
        G.player.deck.unshift(returned);
      } else {
        G.player.deck.push(returned);
        G.player.deck = shuffle(G.player.deck);
      }
      closeOverlay('#drawChoiceOverlay');
      cardSummon();
      if(G.tutorial.active) advanceTutorialStep();
      enterPlayerMainPhase(
        G.firstTurnMatch
          ? `1er tour : invoquez ou posez un piège (pas d’attaque ce tour-ci).`
          : `Vous gardez ${picked.nom}. L’autre carte retourne dans le deck.`
      );
    });
    pair.appendChild(wrap);
  });

  openOverlay('#drawChoiceOverlay');
  setBanner('Choisissez 1 carte parmi 2…');
}

function enterPlayerMainPhase(msg){
  G.phase = 'MAIN';
  renderAll();
  setBanner(msg || 'Phase Principale — Invoquez, posez ou passez en Combat.');
}

function enterCombatPhase(){
  if(G.phase !== 'MAIN' || G.activeSide !== 'player') return;
  const tut = getTutStep();
  if(tut && tut.kind !== 'enter_combat'){
    nudgeTutorial();
    return;
  }
  if(!hasAnyReadyAttacker('player')){
    setBanner(G.firstTurnMatch
      ? 'Au tout premier tour, aucune attaque n’est autorisée.'
      : 'Aucun monstre prêt à attaquer ce tour.');
    return;
  }
  G.targetMode = null;
  G.selectedAttackerSlot = null;
  G.phase = 'COMBAT';
  if(tut?.kind === 'enter_combat') G.tutorial.step += 1;
  renderAll();
  setBanner('Mode Combat — Touchez un monstre prêt pour attaquer !');
  tap();
}

async function endPlayerTurn(){
  if(G.busyCombat || G.activeSide !== 'player' || (G.phase !== 'MAIN' && G.phase !== 'COMBAT')) return;
  const tut = getTutStep();
  if(tut && tut.kind !== 'end_turn'){
    nudgeTutorial();
    return;
  }
  const gen = duelGen;
  G.busyCombat = true;
  G.targetMode = null;
  G.selectedAttackerSlot = null;
  // Une fois le 1er tour du match écoulé, les invocations peuvent attaquer immédiatement !
  G.firstTurnMatch = false;
  tap();
  try {
    await processEndOfTurnEffects('player', gen);
  } finally {
    G.busyCombat = false;
  }
  if(gen !== duelGen || G.phase === 'GAME_OVER') return;
  if(tut?.kind === 'end_turn') G.tutorial.step += 1;
  const gain = getTurnInkGain();
  const prevInk = G.player.ink;
  G.player.ink = Math.min(ANCRE_MAX, prevInk + gain);
  if(G.player.ink > prevInk && gain > INK_GAIN){
    spawnFloatingPopup(getAvatarTargetEl('player'), `+${G.player.ink - prevInk} ENCRE`, 'dmg-popup heal');
  }
  startEnemyTurn();
}

function canRecycleCard(sideKey){
  const side = G[sideKey];
  if(!side || G.tutorial.active) return false;
  return side.recycledTurn !== G.turn && side.ink < ANCRE_MAX && side.hand.length > 0;
}

export function recycleHandCard(sideKey, handIdx){
  const side = G[sideKey];
  if(!side || !canRecycleCard(sideKey)) return false;
  const inst = side.hand[handIdx];
  if(!inst) return false;

  side.hand.splice(handIdx, 1);
  side.graveyard.push(inst);
  side.recycledTurn = G.turn;
  const prevInk = side.ink;
  side.ink = Math.min(ANCRE_MAX, prevInk + RECYCLE_INK_GAIN);
  const gained = side.ink - prevInk;

  cardShuffle();
  const targetEl = getAvatarTargetEl(sideKey);
  if(targetEl){
    spawnArenaImpact(targetEl, '#38bdf8', 20);
    spawnFloatingPopup(targetEl, `+${gained} ENCRE`, 'dmg-popup heal');
  }
  renderAll();
  setBanner(`${side.nom} recycle ${inst.nom} (+${gained} Encre${gained > 1 ? 's' : ''}).`);
  return true;
}

/* ---------- Actions du joueur sur les cartes ---------- */
function onHandCardClick(handIdx){
  if(G.busyCombat || G.activeSide !== 'player' || G.phase !== 'MAIN' || G.targetMode) return;
  const inst = G.player.hand[handIdx];
  if(!inst) return;
  const tut = getTutStep();
  if(tut){
    const expectsHand = ['hand_summon', 'hand_spell', 'hand_terrain', 'hand_ascension'].includes(tut.kind);
    if(!expectsHand || inst.id !== tut.cardId){
      nudgeTutorial();
      return;
    }
  }
  const effCost = getEffectiveCost('player', inst);
  const canAfford = effCost <= G.player.ink;

  const preview = $('#actionCardPreview');
  preview.innerHTML = '';
  preview.appendChild(buildCarte(inst));
  $('#actionCardName').textContent = `${inst.symbole} • ${inst.nom}`;
  $('#actionCardInfo').textContent = `${CATS[inst.categorie].nom} · ${FAMILLES[inst.famille]} · ${effCost} Encre${effCost > 1 ? 's' : ''}`;
  $('#actionCardFx').textContent = inst.effet ? inst.effet.txt : `Monstre classique — ${inst.atk} ATK / ${inst.def} DEF`;

  const btns = $('#actionButtons');
  btns.innerHTML = '';

  if(inst.categorie === 'monstre'){
    const hasFront = G.player.front.some(s => s === null);
    const atkBtn = mkActionBtn(`${svgIcon('atk')}<span>Invoquer en Attaque (${effCost} Encre${effCost > 1 ? 's' : ''})</span>`, 'primary', !canAfford || !hasFront, () => {
      if(tut && !(tut.kind === 'hand_summon' && tut.posture === 'atk')){ nudgeTutorial(); return; }
      closeOverlay('#cardActionOverlay');
      beginSummonTarget(handIdx, 'atk');
    });
    const defBtn = mkActionBtn(`${svgIcon('def')}<span>Invoquer en Défense (${effCost} Encre${effCost > 1 ? 's' : ''})</span>`, '', !canAfford || !hasFront, () => {
      if(tut && !(tut.kind === 'hand_summon' && tut.posture === 'def')){ nudgeTutorial(); return; }
      closeOverlay('#cardActionOverlay');
      beginSummonTarget(handIdx, 'def');
    });
    if(tut?.kind === 'hand_summon' && tut.posture === 'atk') atkBtn.classList.add('tut-highlight');
    if(tut?.kind === 'hand_summon' && tut.posture === 'def') defBtn.classList.add('tut-highlight');
    btns.appendChild(atkBtn);
    btns.appendChild(defBtn);

    if(inst.cout >= 5){
      const ascCost = getAscensionCost('player', inst);
      const hasSacrifice = G.player.front.some(m => m !== null);
      const canAscend = ascCost <= G.player.ink && hasSacrifice;
      const ascBtn = mkActionBtn(`${svgIcon('ascension')}<span>Ascension par Sacrifice (${ascCost} Encre${ascCost > 1 ? 's' : ''}, +300/+300)</span>`, '', !canAscend, () => {
        if(tut && tut.kind !== 'hand_ascension'){ nudgeTutorial(); return; }
        closeOverlay('#cardActionOverlay');
        beginAscensionTarget(handIdx);
      });
      if(tut?.kind === 'hand_ascension') ascBtn.classList.add('tut-highlight');
      btns.appendChild(ascBtn);
    }
  } else if(inst.categorie === 'terrain'){
    const hasBack = G.player.back.some(s => s === null);
    const terBtn = mkActionBtn(`${svgIcon('terrain')}<span>Activer le Sceau de Terrain (${effCost} Encre${effCost > 1 ? 's' : ''})</span>`, 'primary', !canAfford, () => {
      closeOverlay('#cardActionOverlay');
      castSpellFromHand(handIdx);
    });
    if(tut?.kind === 'hand_terrain') terBtn.classList.add('tut-highlight');
    btns.appendChild(terBtn);
    btns.appendChild(mkActionBtn(`${svgIcon('trap')}<span>Poser face cachée (${effCost} Encre${effCost > 1 ? 's' : ''})</span>`, '', !canAfford || !hasBack || Boolean(tut), () => {
      closeOverlay('#cardActionOverlay');
      beginSetBackTarget(handIdx);
    }));
  } else {
    const isTrapOnly = inst.effet?.type === 'piege_annule' || inst.effet?.type === 'contre_magie';
    const hasBack = G.player.back.some(s => s === null);
    if(!isTrapOnly){
      const canCastNow = canAfford && canCastSpell('player', inst);
      const castBtn = mkActionBtn(`${svgIcon('power')}<span>Lancer depuis la main (${effCost} Encre${effCost > 1 ? 's' : ''})</span>`, 'primary', !canCastNow, () => {
        closeOverlay('#cardActionOverlay');
        castSpellFromHand(handIdx);
      });
      if(tut?.kind === 'hand_spell') castBtn.classList.add('tut-highlight');
      btns.appendChild(castBtn);
    }
    const setBtn = mkActionBtn(`${svgIcon('trap')}<span>Poser face cachée (${effCost} Encre${effCost > 1 ? 's' : ''})</span>`, isTrapOnly ? 'primary' : '', !canAfford || !hasBack || Boolean(tut), () => {
      closeOverlay('#cardActionOverlay');
      beginSetBackTarget(handIdx);
    });
    btns.appendChild(setBtn);
  }

  const recycleUsed = G.player.recycledTurn === G.turn;
  const recycleFull = G.player.ink >= ANCRE_MAX;
  const recycleDisabled = Boolean(tut) || recycleUsed || recycleFull;
  const recycleLabel = tut
    ? 'Recycler indisponible (Tutoriel)'
    : (recycleUsed
      ? 'Recyclage déjà utilisé ce tour'
      : (recycleFull
        ? `Encre au maximum (${ANCRE_MAX}/${ANCRE_MAX})`
        : `Recycler la carte (+${RECYCLE_INK_GAIN} Encres)`));
  btns.appendChild(mkActionBtn(`${svgIcon('swap')}<span>${recycleLabel}</span>`, 'ink-recycle', recycleDisabled, () => {
    closeOverlay('#cardActionOverlay');
    recycleHandCard('player', handIdx);
  }));

  btns.appendChild(mkActionBtn(`${svgIcon('search')}<span>Voir l’anecdote complète</span>`, '', false, () => {
    closeOverlay('#cardActionOverlay');
    inspectCard(inst);
  }));
  btns.appendChild(mkActionBtn('Fermer', '', false, () => closeOverlay('#cardActionOverlay')));

  openOverlay('#cardActionOverlay');
  tap();
}

function mkActionBtn(htmlLabel, cls, disabled, handler){
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'pause-act' + (cls ? ' ' + cls : '');
  b.innerHTML = htmlLabel;
  b.disabled = disabled;
  b.addEventListener('click', handler);
  return b;
}

function beginSummonTarget(handIdx, posture){
  const emptyIndices = G.player.front.map((s, i) => s === null ? i : -1).filter(i => i >= 0);
  if(!emptyIndices.length) return;
  if(emptyIndices.length === 1){
    summonMonster('player', handIdx, emptyIndices[0], posture);
    return;
  }
  G.targetMode = { kind:'summon_front', handIdx, posture };
  renderAll();
  setBanner(`Choisissez un emplacement avant (${posture === 'atk' ? 'Attaque' : 'Défense'})`, true);
}

function beginSetBackTarget(handIdx){
  const emptyIndices = G.player.back.map((s, i) => s === null ? i : -1).filter(i => i >= 0);
  if(!emptyIndices.length) return;
  if(emptyIndices.length === 1){
    setBackCard('player', handIdx, emptyIndices[0]);
    return;
  }
  G.targetMode = { kind:'set_back', handIdx };
  renderAll();
  setBanner('Choisissez un emplacement arrière face cachée', true);
}

function beginAscensionTarget(handIdx){
  const allies = G.player.front.map((s, i) => s !== null ? i : -1).filter(i => i >= 0);
  if(!allies.length) return;
  if(allies.length === 1){
    summonWithAscension('player', handIdx, allies[0], 'atk');
    return;
  }
  G.targetMode = { kind:'ascension_sacrifice', handIdx, posture:'atk' };
  renderAll();
  setBanner('Ascension — Touchez le monstre allié à sacrifier', true);
}

async function checkAndTriggerGoldenFusion(sideKey, focusSlotIdx, gen){
  if(G.tutorial.active || G.phase === 'GAME_OVER' || gen !== duelGen) return false;
  const side = G[sideKey];
  if(!side) return false;

  let keepIdx = -1;
  let partnerIdx = -1;
  const focus = side.front[focusSlotIdx];
  if(focus && !focus.isGolden){
    partnerIdx = side.front.findIndex((m, i) => i !== focusSlotIdx && m && m.id === focus.id && !m.isGolden);
    if(partnerIdx !== -1) keepIdx = focusSlotIdx;
  }
  if(keepIdx === -1){
    for(let i = 0; i < side.front.length; i++){
      const a = side.front[i];
      if(!a || a.isGolden) continue;
      const j = side.front.findIndex((b, idx) => idx > i && b && b.id === a.id && !b.isGolden);
      if(j !== -1){ keepIdx = j; partnerIdx = i; break; }
    }
  }
  if(keepIdx === -1 || partnerIdx === -1) return false;

  const survivor = side.front[keepIdx];
  const partner = side.front[partnerIdx];
  if(!survivor || !partner) return false;

  const keepEl = getSlotEl(sideKey, 'front', keepIdx);
  const partnerEl = getSlotEl(sideKey, 'front', partnerIdx);
  if(partnerEl) partnerEl.classList.add('ascension-sacrifice');
  if(partnerEl && keepEl){
    spawnAscensionConvergence(partnerEl, keepEl, '#fde047');
  }
  whoosh(.12);
  if(!(await waitPaused(260, gen))){
    partnerEl?.classList.remove('ascension-sacrifice');
    return false;
  }
  partnerEl?.classList.remove('ascension-sacrifice');
  if(gen !== duelGen || side.front[keepIdx] !== survivor || side.front[partnerIdx] !== partner) return false;

  side.front[partnerIdx] = null;
  side.graveyard.push(partner);

  survivor.isGolden = true;
  survivor.currentAtk = Math.max(survivor.currentAtk, partner.currentAtk) + 500;
  survivor.currentDef = Math.max(survivor.currentDef, partner.currentDef) + 500;
  survivor.doubleAttack = Boolean(survivor.doubleAttack || partner.doubleAttack);
  survivor.shielded = Boolean(survivor.shielded || partner.shielded);
  survivor.statuses = survivor.statuses || { brulure:0, entrave:0, sceau:0, regen:0 };
  survivor.statuses.regen = Math.max(survivor.statuses.regen || 0, partner.statuses?.regen || 0);
  survivor.statuses.brulure = 0;
  survivor.statuses.entrave = 0;
  if(survivor.posture === 'def' && partner.posture === 'atk' && survivor.summonedTurn === G.turn){
    survivor.posture = 'atk';
  }

  ascensionBoom();
  renderAll();
  const finalEl = getSlotEl(sideKey, 'front', keepIdx);
  if(finalEl){
    finalEl.classList.add('ascension-arrival');
    const pillar = document.createElement('div');
    pillar.className = 'ascension-pillar';
    finalEl.appendChild(pillar);
    spawnAscensionPillar(finalEl, '#fde047');
    spawnFloatingPopup(finalEl, 'FUSION DORÉE !', 'crit-callout finisher');
    setTimeout(() => {
      if(gen === duelGen){
        spawnFloatingPopup(finalEl, '★ +500 ATK/DEF', 'dmg-popup heal');
      }
    }, 110);
    setTimeout(() => {
      finalEl.classList.remove('ascension-arrival');
      pillar.remove();
    }, 520);
  }
  setBanner(`${side.nom} fusionne deux ${survivor.nom} en Version Dorée (+500 ATK/DEF) !`);
  await waitPaused(360, gen);
  return true;
}

async function summonMonster(sideKey, handIdx, slotIdx, posture){
  const gen = duelGen;
  const side = G[sideKey];
  const inst = side.hand[handIdx];
  if(!inst || side.front[slotIdx]) return;
  const cost = getEffectiveCost(sideKey, inst);
  if(side.ink < cost) return;

  side.ink -= cost;
  side.hand.splice(handIdx, 1);
  inst.posture = posture;
  inst.summonedTurn = G.turn;
  inst.attackedCount = 0;
  inst.toggledTurn = G.turn;
  side.front[slotIdx] = inst;
  G.targetMode = null;

  cardSummon();
  renderAll();
  const slotEl = getSlotEl(sideKey, 'front', slotIdx);
  if(slotEl){
    const affCol = AFF_STYLE[inst.affinite].color;
    slotEl.classList.add('summon-pop');
    spawnSummonSeal(slotEl, affCol);
    spawnShockwave(slotEl, affCol, 64);
    spawnArenaImpact(slotEl, affCol, 20);
    setTimeout(() => slotEl.classList.remove('summon-pop'), 360);
  }
  setBanner(`${side.nom} invoque ${inst.nom} en ${posture === 'atk' ? 'Attaque' : 'Défense'} !`);

  await resolveOnSummonEffect(sideKey, slotIdx, inst);
  if(gen !== duelGen) return;
  await checkAndTriggerGoldenFusion(sideKey, slotIdx, gen);
  if(gen !== duelGen) return;
  checkGameOver();
  if(G.tutorial.active && sideKey === 'player' && getTutStep()?.kind === 'hand_summon' && G.phase !== 'GAME_OVER'){
    advanceTutorialStep();
  }
}

async function summonWithAscension(sideKey, handIdx, sacSlotIdx, posture = 'atk'){
  const gen = duelGen;
  const side = G[sideKey];
  const inst = side.hand[handIdx];
  const sac = side.front[sacSlotIdx];
  if(!inst || !sac) return;
  const ascCost = getAscensionCost(sideKey, inst);
  if(side.ink < ascCost) return;

  G.targetMode = null;
  const sacEl = getSlotEl(sideKey, 'front', sacSlotIdx);
  if(sacEl){
    sacEl.classList.add('ascension-sacrifice');
    spawnAscensionConvergence(sacEl, sacEl, '#fbbf24');
    whoosh(.12);
    if(!(await waitPaused(260, gen))) return;
    sacEl.classList.remove('ascension-sacrifice');
  }

  if(side.front[sacSlotIdx] === sac){
    side.front[sacSlotIdx] = null;
    side.graveyard.push(sac);
  }

  side.ink -= ascCost;
  side.hand.splice(handIdx, 1);
  inst.posture = posture;
  inst.summonedTurn = G.turn;
  inst.attackedCount = 0;
  inst.toggledTurn = G.turn;
  inst.ascended = true;
  inst.currentAtk += 300;
  inst.currentDef += 300;
  if(sac.famille === inst.famille){
    inst.currentAtk += 200;
  }
  if(inst.effet?.type === 'ascension_fury'){
    inst.currentAtk += 400;
    inst.doubleAttack = true;
  }
  side.front[sacSlotIdx] = inst;

  ascensionBoom();
  renderAll();
  const slotEl = getSlotEl(sideKey, 'front', sacSlotIdx);
  if(slotEl){
    slotEl.classList.add('ascension-arrival');
    const pillar = document.createElement('div');
    pillar.className = 'ascension-pillar';
    slotEl.appendChild(pillar);
    spawnAscensionPillar(slotEl, '#fbbf24');
    spawnFloatingPopup(slotEl, 'ASCENSION !', 'crit-callout crit');
    setTimeout(() => {
      if(gen === duelGen){
        const statTxt = inst.effet?.type === 'ascension_fury' ? '+700 ATK · 2× FRAPPE' : (sac.famille === inst.famille ? '+500 ATK · +300 DEF' : '+300 / +300');
        spawnFloatingPopup(slotEl, statTxt, 'dmg-popup heal');
      }
    }, 110);
    setTimeout(() => {
      slotEl.classList.remove('ascension-arrival');
      pillar.remove();
    }, 500);
  }
  setBanner(`${side.nom} accomplit une Ascension : ${sac.nom} s’élève en ${inst.nom} !`);

  await resolveOnSummonEffect(sideKey, sacSlotIdx, inst);
  if(gen !== duelGen) return;
  await checkAndTriggerGoldenFusion(sideKey, sacSlotIdx, gen);
  if(gen !== duelGen) return;
  checkGameOver();
  if(G.tutorial.active && sideKey === 'player' && getTutStep()?.kind === 'hand_ascension' && G.phase !== 'GAME_OVER'){
    advanceTutorialStep();
  }
}

function activateTerrainSeal(sideKey, inst){
  if(G.fieldSeal){
    G[G.fieldSeal.ownerSide].graveyard.push(G.fieldSeal.card);
  }
  G.fieldSeal = { card: inst, ownerSide: sideKey };
  ascensionBoom();
  const sealBtn = $('#fieldSealBtn');
  if(sealBtn){
    spawnShockwave(sealBtn, AFF_STYLE[inst.affinite].color, 72);
    spawnArenaImpact(sealBtn, AFF_STYLE[inst.affinite].color, 24);
  }
  setBanner(`Sceau d’Arène activé : ${inst.symbole} · ${inst.nom} !`);
  renderAll();
}

function setBackCard(sideKey, handIdx, slotIdx){
  const side = G[sideKey];
  const inst = side.hand[handIdx];
  if(!inst || side.back[slotIdx]) return;
  const cost = getEffectiveCost(sideKey, inst);
  if(side.ink < cost) return;

  side.ink -= cost;
  side.hand.splice(handIdx, 1);
  inst.faceDown = true;
  side.back[slotIdx] = inst;
  G.targetMode = null;

  cardSummon();
  renderAll();
  setBanner(`${side.nom} pose une carte face cachée.`);
}

/* ---------- Clics sur le plateau (avant & arrière) ---------- */
function onFrontSlotClick(sideKey, idx){
  if(G.busyCombat || G.phase === 'GAME_OVER') return;
  const inst = G[sideKey].front[idx];

  if(G.targetMode?.kind === 'summon_front' && sideKey === 'player' && !inst){
    summonMonster('player', G.targetMode.handIdx, idx, G.targetMode.posture);
    return;
  }

  if(G.targetMode?.kind === 'ascension_sacrifice' && sideKey === 'player' && inst){
    const mode = G.targetMode;
    G.targetMode = null;
    summonWithAscension('player', mode.handIdx, idx, mode.posture);
    return;
  }

  if(G.targetMode && isSlotValidTarget(sideKey, false, idx, inst)){
    const tut = getTutStep();
    if(tut?.kind === 'target_ally' && inst?.id !== tut.cardId){
      nudgeTutorial();
      return;
    }
    const mode = G.targetMode;
    G.targetMode = null;
    applyTargetedSpellEffect(mode, sideKey, idx);
    return;
  }

  if(G.activeSide === 'player' && G.phase === 'COMBAT'){
    const tut = getTutStep();
    if(sideKey === 'player' && inst){
      if(tut && (tut.kind !== 'attack' || inst.id !== tut.attCardId)){
        nudgeTutorial();
        return;
      }
      if(!isMonsterReadyToAttack(inst)){
        setBanner(inst.statuses?.entrave > 0
          ? `${inst.nom} est Entravé et ne peut pas attaquer ce tour.`
          : (G.firstTurnMatch
            ? 'Au 1er tour du match, ce monstre ne peut pas encore attaquer.'
            : 'Ce monstre ne peut pas attaquer maintenant.'));
        inspectCard(inst);
        return;
      }
      G.selectedAttackerSlot = (G.selectedAttackerSlot === idx) ? null : idx;
      renderAll();
      if(G.selectedAttackerSlot !== null){
        const hasEnemy = G.enemy.front.some(m => m !== null);
        setBanner(hasEnemy
          ? `Attaquant : ${inst.nom} (${getEffectiveAtk('player', idx)} ATK) — Touchez un monstre adverse !`
          : `Terrain adverse vide — Touchez le terrain adverse ou ${G.opponent.nom} pour attaquer directement !`);
      } else {
        setBanner('Mode Combat — Touchez un monstre prêt pour attaquer !');
      }
      tap();
      return;
    }

    if(sideKey === 'enemy' && inst && G.selectedAttackerSlot !== null){
      if(tut && (tut.kind !== 'attack' || tut.targetSide !== 'enemy' || idx !== tut.targetSlot)){
        nudgeTutorial();
        return;
      }
      const attSlot = G.selectedAttackerSlot;
      G.selectedAttackerSlot = null;
      executeAttack('player', attSlot, 'enemy', idx);
      return;
    }
  }

  if(G.activeSide === 'player' && G.phase === 'MAIN' && sideKey === 'player' && inst && !G.targetMode){
    const canToggle = inst.summonedTurn < G.turn && inst.toggledTurn < G.turn && !(inst.statuses?.entrave > 0);
    const preview = $('#actionCardPreview');
    preview.innerHTML = '';
    preview.appendChild(renderFieldCardNode(inst, 'player', idx));
    $('#actionCardName').textContent = `${inst.isGolden ? '★ ' : ''}${inst.symbole} • ${inst.nom}`;
    $('#actionCardInfo').textContent = `${inst.isGolden ? 'Version Dorée · ' : ''}Posture : ${inst.posture === 'atk' ? 'Attaque' : 'Défense'} · ${getEffectiveAtk('player', idx)} ATK / ${getEffectiveDef('player', idx)} DEF`;
    $('#actionCardFx').textContent = inst.effet ? inst.effet.txt : inst.description;

    const btns = $('#actionButtons');
    btns.innerHTML = '';
    const nextPosture = inst.posture === 'atk' ? 'Défense' : 'Attaque';
    btns.appendChild(mkActionBtn(`${svgIcon('swap')}<span>Passer en mode ${nextPosture}</span>`, 'primary', !canToggle, () => {
      inst.posture = inst.posture === 'atk' ? 'def' : 'atk';
      inst.toggledTurn = G.turn;
      closeOverlay('#cardActionOverlay');
      renderAll();
      setBanner(`${inst.nom} passe en mode ${nextPosture}.`);
      tap();
    }));
    btns.appendChild(mkActionBtn(`${svgIcon('search')}<span>Inspecter / Anecdote</span>`, '', false, () => {
      closeOverlay('#cardActionOverlay');
      inspectCard(inst);
    }));
    btns.appendChild(mkActionBtn('Fermer', '', false, () => closeOverlay('#cardActionOverlay')));
    openOverlay('#cardActionOverlay');
    tap();
    return;
  }

  if(inst) inspectCard(inst);
}

function onBackSlotClick(sideKey, idx){
  if(G.phase === 'GAME_OVER') return;
  const inst = G[sideKey].back[idx];
  if(G.targetMode?.kind === 'set_back' && sideKey === 'player' && !inst){
    setBackCard('player', G.targetMode.handIdx, idx);
    return;
  }
  if(!inst) return;

  if(sideKey === 'enemy'){
    if(canDirectAttackNow()) return;
    inspect(
      'Carte Posée (Adversaire)',
      'Face Cachée (Horizontale)',
      'Secret',
      '?',
      `Carte dissimulée horizontalement par ${G.opponent.nom}. Peut se déclencher en réaction.`,
      ''
    );
    return;
  }

  const isTrapOnly = inst.effet?.type === 'piege_annule' || inst.effet?.type === 'contre_magie';
  if(G.activeSide === 'player' && G.phase === 'MAIN' && !G.targetMode && !isTrapOnly){
    const preview = $('#actionCardPreview');
    preview.innerHTML = '';
    preview.appendChild(buildCarte(inst));
    $('#actionCardName').textContent = `${inst.symbole} • ${inst.nom}`;
    $('#actionCardInfo').textContent = `Carte posée · Coût déjà payé`;
    $('#actionCardFx').textContent = inst.effet ? inst.effet.txt : inst.description;

    const btns = $('#actionButtons');
    btns.innerHTML = '';
    btns.appendChild(mkActionBtn(`${svgIcon('power')}<span>Activer maintenant</span>`, 'primary', !canCastSpell('player', inst, true), () => {
      closeOverlay('#cardActionOverlay');
      activateSetBackCard('player', idx);
    }));
    btns.appendChild(mkActionBtn(`${svgIcon('search')}<span>Inspecter</span>`, '', false, () => {
      closeOverlay('#cardActionOverlay');
      inspectCard(inst, 'Votre Carte Posée');
    }));
    btns.appendChild(mkActionBtn('Fermer', '', false, () => closeOverlay('#cardActionOverlay')));
    openOverlay('#cardActionOverlay');
    tap();
  } else {
    inspectCard(inst, 'Votre Carte Posée');
  }
}

/* ---------- Résolution des sorts, événements et effets ---------- */
function canCastSpell(sideKey, card, alreadyPaid = false){
  const side = G[sideKey];
  const oppKey = sideKey === 'player' ? 'enemy' : 'player';
  const opp = G[oppKey];
  if(!alreadyPaid && side.ink < getEffectiveCost(sideKey, card)) return false;

  if(card.categorie === 'terrain') return true;
  const t = card.effet?.type;
  if(t === 'boost_force') return side.front.some(m => m && m.affinite === 'force');
  if(t === 'double_frappe') return side.front.some(m => m && m.affinite === 'vitesse');
  if(t === 'buff_pi' || t === 'bouclier_tour') return side.front.some(m => m !== null);
  if(t === 'degats_monstre' || t === 'applique_sceau' || t === 'applique_entrave') return opp.front.some(m => m !== null);
  if(t === 'destruction_apex') return side.front.some(m => m) || opp.front.some(m => m);
  return true;
}

async function checkEnemyCounterSpell(casterSideKey, spellInst){
  const defKey = casterSideKey === 'player' ? 'enemy' : 'player';
  const defSide = G[defKey];
  const trapIdx = defSide.back.findIndex(c => c && c.effet?.type === 'contre_magie');
  if(trapIdx === -1) return false;

  const trap = defSide.back[trapIdx];
  defSide.back[trapIdx] = null;
  defSide.graveyard.push(trap);

  const slotEl = getSlotEl(defKey, 'back', trapIdx);
  spawnArenaImpact(slotEl, '#34d399', 26);
  spawnFloatingPopup(slotEl, 'ANNULÉ !', 'crit-callout crit');
  triggerShake(false);
  hitImpact(true);
  setBanner(`${defSide.nom} active ${trap.nom} et annule ${spellInst.nom} !`);
  renderAll();
  await sleep(650);
  return true;
}

async function castSpellFromHand(handIdx){
  const inst = G.player.hand[handIdx];
  if(!inst) return;
  const cost = getEffectiveCost('player', inst);
  if(G.player.ink < cost) return;

  G.player.ink -= cost;
  G.player.hand.splice(handIdx, 1);

  if(await checkEnemyCounterSpell('player', inst)){
    G.player.graveyard.push(inst);
    renderAll();
    return;
  }
  await executeSpellEffect('player', inst);
}

async function activateSetBackCard(sideKey, slotIdx){
  const side = G[sideKey];
  const inst = side.back[slotIdx];
  if(!inst) return;
  side.back[slotIdx] = null;

  if(await checkEnemyCounterSpell(sideKey, inst)){
    side.graveyard.push(inst);
    renderAll();
    return;
  }
  await executeSpellEffect(sideKey, inst);
}

function triggerOpponentSpellTrait(casterSideKey, inst){
  if(casterSideKey !== 'enemy' || G.opponent?.traitId !== 'alchimie_pourpre') return;
  if(!inst || (inst.categorie !== 'magie' && inst.categorie !== 'evenement')) return;
  if(G.phase === 'GAME_OVER' || !G.player || G.player.hp <= 0) return;

  G.player.hp = Math.max(0, G.player.hp - 250);
  const targetEl = getAvatarTargetEl('player');
  spawnShockwave(targetEl, '#f43f5e', 68);
  spawnArenaImpact(targetEl, '#f43f5e', 20);
  spawnFloatingPopup(targetEl, '-250 PV · Alchimie', 'dmg-popup crit');
  hitImpact(false);
}

async function executeSpellEffect(sideKey, inst){
  const side = G[sideKey];
  const oppKey = sideKey === 'player' ? 'enemy' : 'player';
  const opp = G[oppKey];
  const t = inst.effet?.type;

  if(inst.categorie === 'terrain'){
    activateTerrainSeal(sideKey, inst);
    if(G.tutorial.active && sideKey === 'player' && getTutStep()?.kind === 'hand_terrain'){
      advanceTutorialStep();
    }
    return;
  }

  if(sideKey === 'player'){
    if(t === 'boost_force' || t === 'double_frappe' || t === 'buff_pi' || t === 'bouclier_tour'){
      side.graveyard.push(inst);
      const reqAff = t === 'boost_force' ? 'force' : (t === 'double_frappe' ? 'vitesse' : null);
      const valid = side.front.map((m, i) => (m && (!reqAff || m.affinite === reqAff)) ? i : -1).filter(i => i >= 0);
      if(valid.length === 1){
        await applyTargetedSpellEffect({ kind:'spell_ally_monster', card:inst, sideKey }, 'player', valid[0]);
        return;
      }
      G.targetMode = { kind:'spell_ally_monster', card:inst, sideKey, reqAff };
      if(G.tutorial.active && getTutStep()?.kind === 'hand_spell'){
        G.tutorial.step += 1;
      }
      renderAll();
      setBanner(`${inst.nom} — Touchez le monstre allié à renforcer.`, false);
      return;
    }
    if(t === 'degats_monstre' || t === 'applique_sceau' || t === 'applique_entrave'){
      side.graveyard.push(inst);
      const valid = opp.front.map((m, i) => m ? i : -1).filter(i => i >= 0);
      if(valid.length === 1){
        await applyTargetedSpellEffect({ kind:'spell_enemy_monster', card:inst, sideKey }, 'enemy', valid[0]);
        return;
      }
      G.targetMode = { kind:'spell_enemy_monster', card:inst, sideKey };
      renderAll();
      setBanner(`${inst.nom} — Touchez le monstre adverse à cibler.`, false);
      return;
    }
    if(t === 'resurrection_main'){
      side.graveyard.push(inst);
      const monsters = side.graveyard.filter(c => c.categorie === 'monstre');
      if(!monsters.length){
        if(side.deck.length){
          const d = side.deck.pop();
          side.hand.push(d);
          setBanner(`${inst.nom} : cimetière vide — vous piochez ${d.nom}.`);
        } else {
          setBanner(`${inst.nom} : aucun monstre à ramener.`);
        }
        renderAll();
        return;
      }
      openGraveyardResurrection();
      return;
    }
  }

  side.graveyard.push(inst);
  if(t === 'soin_pv'){
    const prev = side.hp;
    side.hp = Math.min(getMaxHp(), side.hp + 500);
    const gained = side.hp - prev;
    const targetEl = getAvatarTargetEl(sideKey);
    spawnArenaImpact(targetEl, '#34d399', 22);
    spawnFloatingPopup(targetEl, `+${gained} PV`, 'dmg-popup heal');
    cardSummon();
    setBanner(`${side.nom} lance ${inst.nom} et récupère +${gained} PV.`);
  } else if(t === 'espionnage'){
    side.nextTurnBonusInk += 1;
    const hiddenIdx = opp.back.findIndex(c => c !== null);
    if(hiddenIdx !== -1 && sideKey === 'player'){
      const rev = opp.back[hiddenIdx];
      setBanner(`${inst.nom} révèle « ${rev.nom} » et donne +1 Encre au prochain tour !`);
    } else {
      setBanner(`${inst.nom} : +1 Encre au prochain tour !`);
    }
    cardSummon();
  } else if(t === 'encre_infinie'){
    side.ink = ANCRE_MAX;
    let drawn = 0;
    for(let i = 0; i < 3; i++){
      if(side.deck.length){ side.hand.push(side.deck.pop()); drawn++; }
    }
    const targetEl = getAvatarTargetEl(sideKey);
    spawnArenaImpact(targetEl, '#38bdf8', 32);
    spawnFloatingPopup(targetEl, 'ENCRE MAX !', 'crit-callout crit');
    hitImpact(true);
    setBanner(`${inst.nom} ! Encre restaurée à 10 et ${drawn} carte(s) piochée(s) !`);
  } else if(t === 'destruction_apex'){
    const gen = duelGen;
    const targets = [];
    ['player', 'enemy'].forEach(sk => {
      let bestIdx = -1, bestAtk = -1;
      G[sk].front.forEach((m, i) => {
        if(!m) return;
        const a = getEffectiveAtk(sk, i);
        if(a > bestAtk){ bestAtk = a; bestIdx = i; }
      });
      if(bestIdx !== -1){
        const el = getSlotEl(sk, 'front', bestIdx);
        spawnFloatingPopup(el, 'DÉTRUIT', 'dmg-popup crit');
        targets.push([sk, bestIdx]);
      }
    });
    triggerShake(true);
    hitImpact(true);
    setBanner(`${inst.nom} anéantit le monstre le plus puissant de chaque camp !`);
    if(targets.length){
      await Promise.all(targets.map(([sk, bi]) => destroySlotWithFx(sk, bi, gen, '#f87171')));
      if(gen !== duelGen) return;
    }
  } else if(t === 'voix_des_dieux'){
    const prev = side.hp;
    side.hp = Math.min(getMaxHp(), side.hp + 800);
    const gained = side.hp - prev;
    let boosted = 0;
    side.front.forEach((m, i) => {
      if(!m) return;
      m.currentAtk += 400;
      m.currentDef += 400;
      boosted++;
      const el = getSlotEl(sideKey, 'front', i);
      spawnShockwave(el, '#fbbf24', 76);
      spawnArenaImpact(el, '#fbbf24', 24);
      spawnFloatingPopup(el, '+400/+400', 'dmg-popup heal');
    });
    const drawnCard = side.deck.length ? side.deck.pop() : null;
    if(drawnCard) side.hand.push(drawnCard);
    const targetEl = getAvatarTargetEl(sideKey);
    spawnShockwave(targetEl, '#fbbf24', 88);
    spawnArenaImpact(targetEl, '#fbbf24', 36);
    spawnFloatingPopup(targetEl, 'VOIX DES DIEUX !', 'crit-callout crit');
    ascensionBoom();
    setBanner(`${inst.nom} résonne ! +${gained} PV, ${boosted ? '+400 ATK/DEF aux alliés' : 'bénédiction divine'}${drawnCard ? ' et +1 carte piochée' : ''}.`);
  }

  triggerOpponentSpellTrait(sideKey, inst);
  renderAll();
  checkGameOver();
}

async function applyTargetedSpellEffect(mode, targetSideKey, idx){
  const gen = duelGen;
  const inst = mode.card;
  const target = G[targetSideKey].front[idx];
  if(!target){ renderAll(); return; }
  const slotEl = getSlotEl(targetSideKey, 'front', idx);
  const t = inst.effet?.type;

  if(t === 'boost_force'){
    target.tempAtkBonus += 400;
    spawnShockwave(slotEl, '#f87171', 64);
    spawnArenaImpact(slotEl, '#f87171', 20);
    spawnFloatingPopup(slotEl, '+400 ATK', 'dmg-popup heal');
    cardSummon();
    setBanner(`${inst.nom} donne +400 ATK à ${target.nom} pour ce tour.`);
  } else if(t === 'buff_pi'){
    target.currentAtk += 314;
    spawnShockwave(slotEl, '#34d399', 64);
    spawnArenaImpact(slotEl, '#34d399', 22);
    spawnFloatingPopup(slotEl, '+314 ATK', 'dmg-popup heal');
    cardSummon();
    setBanner(`${inst.nom} grave +314 ATK sur ${target.nom}.`);
  } else if(t === 'double_frappe'){
    target.tempAtkBonus += 400;
    target.doubleAttack = true;
    spawnShockwave(slotEl, '#60a5fa', 68);
    spawnArenaImpact(slotEl, '#60a5fa', 24);
    spawnFloatingPopup(slotEl, '2× FRAPPE !', 'crit-callout crit');
    cardSummon();
    setBanner(`${target.nom} gagne +400 ATK et peut attaquer deux fois !`);
  } else if(t === 'bouclier_tour'){
    target.shielded = true;
    spawnShockwave(slotEl, '#7dd3fc', 64);
    spawnArenaImpact(slotEl, '#7dd3fc', 20);
    spawnFloatingPopup(slotEl, 'BOUCLIER θ', 'dmg-popup heal');
    cardSummon();
    setBanner(`${target.nom} est protégé contre la prochaine attaque.`);
  } else if(t === 'degats_monstre'){
    if(isImmuneToSpell(target, inst, targetSideKey)){
      spawnFloatingPopup(slotEl, 'IMMUNISÉ', 'crit-callout weak');
      setBanner(`${target.nom} est immunisé à ce sort !`);
    } else {
      target.currentAtk = Math.max(0, target.currentAtk - 500);
      target.currentDef = Math.max(0, target.currentDef - 500);
      slotEl?.classList.add('hit-flash');
      spawnShockwave(slotEl, '#60a5fa', 72);
      spawnArenaImpact(slotEl, '#60a5fa', 24);
      spawnFloatingPopup(slotEl, '-500', 'dmg-popup');
      triggerShake(false);
      hitImpact(false);
      if(target.currentAtk <= 0 || (target.posture === 'def' && target.currentDef <= 0)){
        setBanner(`${inst.nom} détruit ${target.nom} !`);
        await destroySlotWithFx(targetSideKey, idx, gen, '#60a5fa');
        if(gen !== duelGen) return;
      } else {
        setBanner(`${inst.nom} inflige 500 dégâts à ${target.nom}.`);
      }
    }
  } else if(t === 'souffle_celeste'){
    if(isImmuneToSpell(target, inst, targetSideKey)){
      spawnFloatingPopup(slotEl, 'IMMUNISÉ', 'crit-callout weak');
      setBanner(`${target.nom} est protégé par le Sanctuaire d’Ombre !`);
    } else {
      spawnFloatingPopup(slotEl, 'ANÉANTI !', 'dmg-popup crit');
      triggerShake(true);
      hitImpact(true);
      setBanner(`Le Dragon Céleste pulvérise ${target.nom} !`);
      await destroySlotWithFx(targetSideKey, idx, gen, '#fbbf24');
      if(gen !== duelGen) return;
    }
  } else if(t === 'applique_sceau' || t === 'sceau_invocation'){
    if(isImmuneToSpell(target, inst, targetSideKey)){
      spawnFloatingPopup(slotEl, 'IMMUNISÉ', 'crit-callout weak');
      setBanner(`${target.nom} est immunisé aux sceaux !`);
    } else {
      target.statuses = target.statuses || { brulure:0, entrave:0, sceau:0, regen:0 };
      target.statuses.sceau = 2;
      spawnShockwave(slotEl, '#818cf8', 68);
      spawnArenaImpact(slotEl, '#818cf8', 22);
      spawnFloatingPopup(slotEl, 'SCEAU (2t)', 'crit-callout weak');
      statusApply('sceau');
      setBanner(`${target.nom} est frappé de Sceau : pouvoirs et affinités annulés pour 2 tours !`);
    }
  } else if(t === 'applique_entrave'){
    if(isImmuneToSpell(target, inst, targetSideKey)){
      spawnFloatingPopup(slotEl, 'IMMUNISÉ', 'crit-callout weak');
      setBanner(`${target.nom} est immunisé à l’entrave !`);
    } else {
      target.statuses = target.statuses || { brulure:0, entrave:0, sceau:0, regen:0 };
      target.statuses.entrave = 1;
      target.currentAtk = Math.max(0, target.currentAtk - 300);
      slotEl?.classList.add('hit-flash');
      spawnShockwave(slotEl, '#38bdf8', 70);
      spawnArenaImpact(slotEl, '#38bdf8', 22);
      spawnFloatingPopup(slotEl, 'ENTRAVE -300', 'dmg-popup');
      statusApply('entrave');
      if(target.currentAtk <= 0){
        setBanner(`${inst.nom} gèle et détruit ${target.nom} !`);
        await destroySlotWithFx(targetSideKey, idx, gen, '#38bdf8');
        if(gen !== duelGen) return;
      } else {
        setBanner(`${inst.nom} inflige -300 ATK et Entrave à ${target.nom} !`);
      }
    }
  } else if(t === 'brulure_invocation'){
    target.statuses = target.statuses || { brulure:0, entrave:0, sceau:0, regen:0 };
    target.statuses.brulure = 1;
    spawnShockwave(slotEl, '#f87171', 70);
    spawnArenaImpact(slotEl, '#f87171', 22);
    spawnFloatingPopup(slotEl, 'BRÛLURE !', 'dmg-popup crit');
    statusApply('brulure');
    setBanner(`${target.nom} subit Brûlure (-250 ATK/DEF et 200 PV/tour) !`);
  } else if(t === 'regen_allie'){
    target.statuses = target.statuses || { brulure:0, entrave:0, sceau:0, regen:0 };
    target.statuses.regen = 1;
    spawnShockwave(slotEl, '#34d399', 64);
    spawnArenaImpact(slotEl, '#34d399', 22);
    spawnFloatingPopup(slotEl, 'RÉGÉN +250', 'dmg-popup heal');
    statusApply('regen');
    setBanner(`${target.nom} reçoit Régénération (+250 PV par tour) !`);
  }

  triggerOpponentSpellTrait(mode.sideKey, inst);
  renderAll();
  checkGameOver();
  if(G.tutorial.active && mode.sideKey === 'player' && G.phase !== 'GAME_OVER'){
    const tk = getTutStep()?.kind;
    if(tk === 'target_ally' || tk === 'hand_spell'){
      advanceTutorialStep();
    }
  }
}

async function resolveOnSummonEffect(sideKey, slotIdx, inst){
  const side = G[sideKey];
  const oppKey = sideKey === 'player' ? 'enemy' : 'player';
  const opp = G[oppKey];
  const t = inst.effet?.type;
  if(!t || inst.statuses?.sceau > 0) return;

  if(t === 'pioche_revelation'){
    if(side.deck.length) side.hand.push(side.deck.pop());
    const hiddenIdx = opp.back.findIndex(c => c !== null);
    if(hiddenIdx !== -1 && sideKey === 'player'){
      setBanner(`42 révèle la carte posée adverse : ${opp.back[hiddenIdx].nom} ! (+1 pioche)`);
    } else {
      setBanner(`${inst.nom} vous fait piocher 1 carte !`);
    }
    renderAll();
  } else if(t === 'copie_atk'){
    let maxOppAtk = 0;
    opp.front.forEach((m, i) => {
      if(m) maxOppAtk = Math.max(maxOppAtk, getEffectiveAtk(oppKey, i));
    });
    if(maxOppAtk > inst.currentAtk){
      inst.currentAtk = maxOppAtk;
      const el = getSlotEl(sideKey, 'front', slotIdx);
      spawnArenaImpact(el, '#34d399', 22);
      spawnFloatingPopup(el, `ATK → ${maxOppAtk}`, 'dmg-popup heal');
      setBanner(`X copie la puissance adverse : ${maxOppAtk} ATK !`);
      renderAll();
    }
  } else if(t === 'croisee_y'){
    if(sideKey === 'player'){
      await new Promise(resolve => {
        $('#effChoiceTitle').textContent = 'Carrefour de Yori';
        $('#effChoiceDesc').textContent = 'Choisissez la voie permanente de Y :';
        const btns = $('#effChoiceBtns');
        btns.innerHTML = '';
        btns.appendChild(mkActionBtn(`${svgIcon('atk')}<span>Voie de la Force (+300 ATK)</span>`, 'primary', false, () => {
          inst.currentAtk += 300;
          closeOverlay('#effectChoiceOverlay');
          renderAll();
          setBanner('Y choisit +300 ATK permanent !');
          resolve();
        }));
        btns.appendChild(mkActionBtn(`${svgIcon('def')}<span>Voie de la Garde (+300 DEF)</span>`, '', false, () => {
          inst.currentDef += 300;
          closeOverlay('#effectChoiceOverlay');
          renderAll();
          setBanner('Y choisit +300 DEF permanent !');
          resolve();
        }));
        openOverlay('#effectChoiceOverlay');
      });
    } else {
      inst.currentAtk += 300;
      renderAll();
    }
  } else if(t === 'rebond_magie'){
    const backIdx = opp.back.findIndex(c => c !== null);
    if(backIdx !== -1){
      const bounced = opp.back[backIdx];
      opp.back[backIdx] = null;
      opp.hand.push(bounced);
      spawnArenaImpact(getSlotEl(oppKey, 'back', backIdx), '#60a5fa', 18);
      setBanner(`風 renvoie une carte posée dans la main de ${opp.nom} !`);
      renderAll();
    }
  } else if(t === 'brulure_directe'){
    const gen = duelGen;
    const hasEnemyForce = opp.front.some(m => m && m.affinite === 'force');
    const dmg = hasEnemyForce ? 300 : 500;
    opp.hp = Math.max(0, opp.hp - dmg);
    const av = getAvatarTargetEl(oppKey);
    spawnShockwave(av, '#f87171', 78);
    spawnArenaImpact(av, '#f87171', 26);
    spawnFloatingPopup(av, `-${dmg} PV`, 'dmg-popup crit');
    triggerShake(false);
    hitImpact(false);
    setBanner(`炎 brûle ${opp.nom} pour ${dmg} dégâts directs !`);
    renderAll();
    if(opp.hp <= 0) await waitPaused(360, gen);
  } else if(t === 'souffle_celeste'){
    const valid = opp.front.map((m, i) => (m && getEffectiveAtk(oppKey, i) <= 1800) ? i : -1).filter(i => i >= 0);
    if(!valid.length) return;
    if(sideKey === 'player'){
      if(valid.length === 1){
        await applyTargetedSpellEffect({ kind:'spell_enemy_monster', card:inst, sideKey:'player' }, 'enemy', valid[0]);
      } else {
        G.targetMode = { kind:'spell_enemy_monster', card:inst, sideKey:'player', maxAtk:1800 };
        renderAll();
        setBanner('龍 — Choisissez un monstre adverse (ATK ≤ 1800) à détruire !', false);
      }
    } else {
      let best = valid[0];
      valid.forEach(i => {
        if(getEffectiveAtk('player', i) > getEffectiveAtk('player', best)) best = i;
      });
      await applyTargetedSpellEffect({ kind:'spell_enemy_monster', card:inst, sideKey:'enemy' }, 'player', best);
    }
  } else if(t === 'onde_delta'){
    const gen = duelGen;
    let hitAny = false;
    const deadSlots = [];
    opp.front.forEach((m, i) => {
      if(!m || m.affinite !== 'strategie') return;
      hitAny = true;
      m.currentAtk = Math.max(0, m.currentAtk - 400);
      m.currentDef = Math.max(0, m.currentDef - 400);
      const el = getSlotEl(oppKey, 'front', i);
      spawnShockwave(el, '#f87171', 62);
      spawnArenaImpact(el, '#f87171', 20);
      spawnFloatingPopup(el, '-400', 'dmg-popup');
      if(m.currentAtk <= 0) deadSlots.push(i);
    });
    if(hitAny){
      triggerShake(false);
      hitImpact(true);
      setBanner('Δ frappe tous les monstres Stratégie adverses (-400) !');
      if(deadSlots.length){
        await Promise.all(deadSlots.map(i => destroySlotWithFx(oppKey, i, gen, '#f87171')));
        if(gen !== duelGen) return;
      }
      renderAll();
    }
  } else if(t === 'brulure_invocation' || t === 'sceau_invocation'){
    const valid = opp.front.map((m, i) => m ? i : -1).filter(i => i >= 0);
    if(!valid.length) return;
    if(sideKey === 'player'){
      if(valid.length === 1){
        await applyTargetedSpellEffect({ kind:'spell_enemy_monster', card:inst, sideKey:'player' }, 'enemy', valid[0]);
      } else {
        G.targetMode = { kind:'spell_enemy_monster', card:inst, sideKey:'player' };
        renderAll();
        setBanner(`${inst.nom} — Choisissez un monstre adverse à cibler !`, false);
      }
    } else {
      let best = valid[0];
      valid.forEach(i => {
        if(getEffectiveAtk('player', i) > getEffectiveAtk('player', best)) best = i;
      });
      await applyTargetedSpellEffect({ kind:'spell_enemy_monster', card:inst, sideKey:'enemy' }, 'player', best);
    }
  } else if(t === 'regen_allie'){
    const valid = side.front.map((m, i) => m ? i : -1).filter(i => i >= 0);
    if(!valid.length) return;
    if(sideKey === 'player'){
      if(valid.length === 1){
        await applyTargetedSpellEffect({ kind:'spell_ally_monster', card:inst, sideKey:'player' }, 'player', valid[0]);
      } else {
        G.targetMode = { kind:'spell_ally_monster', card:inst, sideKey:'player' };
        renderAll();
        setBanner(`${inst.nom} — Choisissez un monstre allié à régénérer !`, false);
      }
    } else {
      let best = valid[0];
      valid.forEach(i => {
        if(getEffectiveAtk('enemy', i) > getEffectiveAtk('enemy', best)) best = i;
      });
      await applyTargetedSpellEffect({ kind:'spell_ally_monster', card:inst, sideKey:'enemy' }, 'enemy', best);
    }
  }
}

/* ---------- Destruction par onde de choc & projection ---------- */
async function destroySlotWithFx(sideKey, slotIdx, gen, color = '#fbbf24'){
  const side = G[sideKey];
  const card = side?.front[slotIdx];
  if(!card || gen !== duelGen) return;

  const slotEl = getSlotEl(sideKey, 'front', slotIdx);
  cardDestroy();
  if(slotEl){
    spawnShockwave(slotEl, color, 96);
    spawnArenaImpact(slotEl, color, 34);
    const ring = document.createElement('div');
    ring.className = 'destroy-shock-ring';
    slotEl.appendChild(ring);
    slotEl.classList.add(sideKey === 'enemy' ? 'destroy-blast-up' : 'destroy-blast-down');
  }

  await waitPaused(360, gen);
  if(gen !== duelGen) return;

  if(slotEl){
    slotEl.classList.remove('destroy-blast-up', 'destroy-blast-down', 'hit-flash');
    slotEl.querySelector('.destroy-shock-ring')?.remove();
  }
  if(side.front[slotIdx] === card){
    side.front[slotIdx] = null;
    side.graveyard.push(card);
  }
}

/* ---------- Résolution des combats & impacts ---------- */
async function executeAttack(attSideKey, attSlot, defSideKey, defSlot /* null = direct */){
  if(G.busyCombat) return;
  const gen = duelGen;
  const attSide = G[attSideKey];
  const defSide = G[defSideKey];
  const att = attSide.front[attSlot];
  if(!att || !isMonsterReadyToAttack(att)) return;

  G.busyCombat = true;
  try {
    att.attackedCount += 1;

    const trapIdx = defSide.back.findIndex(c => c && c.effet?.type === 'piege_annule');
    if(trapIdx !== -1){
      const trap = defSide.back[trapIdx];
      defSide.back[trapIdx] = null;
      defSide.graveyard.push(trap);
      if(defSide.deck.length) defSide.hand.push(defSide.deck.pop());

      const trapEl = getSlotEl(defSideKey, 'back', trapIdx);
      spawnShockwave(trapEl, '#34d399', 84);
      spawnArenaImpact(trapEl, '#34d399', 26);
      spawnFloatingPopup(trapEl, 'ATTAQUE ANNULÉE !', 'crit-callout crit');
      triggerShake(false);
      hitImpact(true);
      setBanner(`${defSide.nom} révèle ${trap.nom} : attaque annulée et 1 carte piochée !`);
      renderAll();
      await waitPaused(580, gen);
      return;
    }

    const def = defSlot !== null ? defSide.front[defSlot] : null;
    if(def && def.shielded){
      def.shielded = false;
      const defEl = getSlotEl(defSideKey, 'front', defSlot);
      spawnShockwave(defEl, '#7dd3fc', 74);
      spawnArenaImpact(defEl, '#7dd3fc', 22);
      spawnFloatingPopup(defEl, 'DÉVIÉ (θ)', 'crit-callout weak');
      cardSummon();
      setBanner(`${def.nom} dévie l’attaque grâce à L’Angle Parfait !`);
      renderAll();
      await waitPaused(440, gen);
      return;
    }

    const baseAtk = getEffectiveAtk(attSideKey, attSlot);
    const attEl = getSlotEl(attSideKey, 'front', attSlot);
    const targetEl = defSlot === null ? getAvatarTargetEl(defSideKey) : getSlotEl(defSideKey, 'front', defSlot);
    const affInfo = def ? getAffinityResult(att.affinite, def.affinite, att) : { mult: 1, tag: 'normal' };
    const slashColor = affInfo.tag === 'crit' ? '#fbbf24' : AFF_STYLE[att.affinite].color;
    const isCritSlash = defSlot === null ? baseAtk >= 1800 : affInfo.tag === 'crit';

    /* Temps 1 : Élan & traînée lumineuse vers la cible */
    if(attEl){
      attEl.classList.add(attSideKey === 'player' ? 'lunge-up' : 'lunge-down');
    }
    spawnSlashTrail(attEl, targetEl, slashColor, isCritSlash);
    whoosh(.11);
    if(!(await waitPaused(170, gen))) return;
    attEl?.classList.remove('lunge-up', 'lunge-down');

    /* Temps 2 : Impact & retranchement PV en direct */
    if(defSlot === null){
      defSide.hp = Math.max(0, defSide.hp - baseAtk);
      const avEl = getAvatarTargetEl(defSideKey);
      triggerShake(true);
      hitImpact(true);
      spawnShockwave(avEl, '#fbbf24', 108);
      spawnArenaImpact(avEl, '#fbbf24', 36);
      spawnFloatingPopup(avEl, `-${baseAtk} PV`, 'dmg-popup crit');
      setBanner(`${att.nom} attaque ${defSide.nom} directement : -${baseAtk} PV !`);
      renderHud();
      if(!(await waitPaused(defSide.hp <= 0 ? 520 : 320, gen))) return;
      renderAll();
      checkGameOver();
      if(G.tutorial.active && attSideKey === 'player' && G.phase !== 'GAME_OVER' && getTutStep()?.kind === 'attack'){
        advanceTutorialStep();
      }
      return;
    }

    if(!def){ renderAll(); return; }

    const { mult, tag } = affInfo;
    const attPow = Math.round(baseAtk * mult);
    const isCrit = tag === 'crit';
    const defEl = getSlotEl(defSideKey, 'front', defSlot);
    const impactColor = isCrit ? '#fbbf24' : AFF_STYLE[att.affinite].color;
    const attSyn = getFamilySynergies(attSideKey);
    const defSyn = getFamilySynergies(defSideKey);

    defEl?.classList.add('hit-flash');
    triggerShake(isCrit);
    hitImpact(isCrit);
    spawnShockwave(defEl, impactColor, isCrit ? 94 : 70);
    spawnArenaImpact(defEl, impactColor, isCrit ? 36 : 24);

    if(tag === 'crit'){
      spawnFloatingPopup(defEl, `CRITIQUE ×${mult} !`, 'crit-callout crit');
    } else if(tag === 'weak'){
      spawnFloatingPopup(defEl, 'RÉSISTÉ ×0.75', 'crit-callout weak');
    }

    let destroyAtt = false;
    let destroyDef = false;

    if(def.posture === 'atk'){
      const defPow = getEffectiveAtk(defSideKey, defSlot);
      if(attPow > defPow){
        const rawSurplus = attPow - defPow;
        const surplus = Math.max(0, rawSurplus - defSyn.surplusShield);
        const totalDmg = surplus + attSyn.burnOnWin;
        destroyDef = true;
        if(totalDmg > 0){
          defSide.hp = Math.max(0, defSide.hp - totalDmg);
          spawnFloatingPopup(getAvatarTargetEl(defSideKey), `-${totalDmg} PV`, 'dmg-popup crit');
        }
        spawnFloatingPopup(defEl, `-${attPow}`, isCrit ? 'dmg-popup crit' : 'dmg-popup');
        setBanner(`${att.nom} (${attPow}) détruit ${def.nom} (${defPow}) · -${totalDmg} PV !`);
      } else if(attPow === defPow){
        destroyAtt = true;
        destroyDef = true;
        spawnFloatingPopup(defEl, 'ÉGALITÉ', 'dmg-popup');
        setBanner(`Choc égal (${attPow}) : les deux monstres sont détruits !`);
      } else {
        const recoil = Math.max(0, (defPow - attPow) - attSyn.surplusShield);
        destroyAtt = true;
        attSide.hp = Math.max(0, attSide.hp - recoil);
        spawnFloatingPopup(attEl, `-${recoil} PV`, 'dmg-popup crit');
        spawnFloatingPopup(getAvatarTargetEl(attSideKey), `-${recoil} PV`, 'dmg-popup crit');
        setBanner(`${def.nom} (${defPow}) repousse et détruit ${att.nom} (${attPow}) · -${recoil} PV !`);
      }
    } else {
      const defVal = getEffectiveDef(defSideKey, defSlot);
      if(attPow > defVal){
        destroyDef = true;
        const rawPiercing = att.effet?.type === 'percant' ? (attPow - defVal) : 0;
        const piercing = Math.max(0, rawPiercing - (rawPiercing > 0 ? defSyn.surplusShield : 0));
        const totalDmg = piercing + attSyn.burnOnWin;
        if(totalDmg > 0){
          defSide.hp = Math.max(0, defSide.hp - totalDmg);
          spawnFloatingPopup(getAvatarTargetEl(defSideKey), `-${totalDmg} PV`, 'dmg-popup crit');
        }
        spawnFloatingPopup(defEl, `-${attPow}`, isCrit ? 'dmg-popup crit' : 'dmg-popup');
        setBanner(totalDmg > 0
          ? `${att.nom} perce la défense de ${def.nom} : -${totalDmg} PV !`
          : `${att.nom} (${attPow}) brise la défense de ${def.nom} (${defVal} DEF) !`);
      } else if(attPow === defVal){
        spawnFloatingPopup(defEl, 'BLOQUÉ', 'crit-callout weak');
        setBanner(`${def.nom} (${defVal} DEF) résiste à l’assaut !`);
      } else {
        const gap = defVal - attPow;
        const recoil = Math.max(0, gap - attSyn.surplusShield);
        attSide.hp = Math.max(0, attSide.hp - recoil);
        if(recoil > 0){
          spawnFloatingPopup(attEl, `-${recoil} PV`, 'dmg-popup crit');
          spawnFloatingPopup(getAvatarTargetEl(attSideKey), `-${recoil} PV`, 'dmg-popup crit');
        }
        if(!G.tutorial.active){
          if(defEl){
            defEl.classList.add(defSideKey === 'player' ? 'lunge-up' : 'lunge-down');
          }
          spawnSlashTrail(defEl, attEl, '#60a5fa', gap >= attPow);
          whoosh(.1);
          attEl?.classList.add('hit-flash');
          if(!(await waitPaused(150, gen))) return;
          defEl?.classList.remove('lunge-up', 'lunge-down');
          attEl?.classList.remove('hit-flash');

          const atkLoss = Math.max(150, Math.round(gap * 0.5));
          att.currentAtk = Math.max(0, att.currentAtk - atkLoss);
          if(att.currentAtk <= 0 || gap >= attPow){
            destroyAtt = true;
            spawnFloatingPopup(attEl, 'BRISÉ EN RIPOSTE', 'crit-callout crit');
            setBanner(`${def.nom} (${defVal} DEF) riposte et brise ${att.nom} (-${recoil} PV) !`);
          } else {
            spawnFloatingPopup(attEl, `RIPOSTE -${atkLoss} ATK`, 'crit-callout weak');
            setBanner(`${def.nom} (${defVal} DEF) riposte : ${att.nom} perd ${atkLoss} ATK (-${recoil} PV) !`);
          }
        } else {
          setBanner(`${def.nom} (${defVal} DEF) repousse ${att.nom} · Contrecoup -${recoil} PV !`);
        }
      }

      /* Riposte Entrave si le défenseur en Défense porte le pouvoir entrave_riposte */
      if(!destroyAtt && !def.statuses?.sceau && def.effet?.type === 'entrave_riposte'){
        att.statuses = att.statuses || { brulure:0, entrave:0, sceau:0, regen:0 };
        att.statuses.entrave = 1;
        spawnFloatingPopup(attEl, 'ENTRAVÉ !', 'crit-callout weak');
        statusApply('entrave');
      }
    }

    /* Mise à jour immédiate de la jauge PV + compteur qui défile + traînée rouge */
    renderHud();
    if(!(await waitPaused(170, gen))) return;

    /* Temps 3 : Destruction par onde de choc et projection */
    if(destroyAtt && destroyDef){
      await Promise.all([
        destroySlotWithFx(attSideKey, attSlot, gen, '#fbbf24'),
        destroySlotWithFx(defSideKey, defSlot, gen, '#fbbf24')
      ]);
    } else if(destroyDef){
      await destroySlotWithFx(defSideKey, defSlot, gen, impactColor);
    } else if(destroyAtt){
      await destroySlotWithFx(attSideKey, attSlot, gen, '#f87171');
    }
    if(gen !== duelGen) return;

    renderAll();
    if(attSide.hp <= 0 || defSide.hp <= 0){
      if(!(await waitPaused(360, gen))) return;
    }
    checkGameOver();
    if(G.tutorial.active && attSideKey === 'player' && G.phase !== 'GAME_OVER' && getTutStep()?.kind === 'attack'){
      advanceTutorialStep();
    }
  } finally {
    G.busyCombat = false;
  }
}

async function runTutorialEnemyTurn(gen){
  setTutBubbleMsg('Naru prépare son coup…', false);
  if(!(await waitPaused(720, gen))) return;

  if(G.turn === 1){
    const hIdx = G.enemy.hand.findIndex(c => c.id === 'n3');
    if(hIdx !== -1){
      setTutBubbleMsg("À moi ! J’invoque 3 La Triade (Stratégie, 900 ATK) en Attaque. Observe son icône verte !", false);
      await summonMonster('enemy', hIdx, 0, 'atk');
      if(gen !== duelGen) return;
      if(!(await waitPaused(1100, gen))) return;
    }
  } else if(G.turn === 2){
    const hIdx = G.enemy.hand.findIndex(c => c.id === 'lV');
    if(hIdx !== -1){
      setTutBubbleMsg("À mon tour ! La Vitesse (Bleu) bat la Force (Rouge) ×1.5 : voici V L’Aile Victorieuse !", false);
      await summonMonster('enemy', hIdx, 0, 'atk');
      if(gen !== duelGen) return;
      if(!(await waitPaused(850, gen))) return;
      const khiSlot = G.player.front.findIndex(m => m && m.id === 'k-hi');
      if(khiSlot !== -1){
        await executeAttack('enemy', 0, 'player', khiSlot);
        if(gen !== duelGen) return;
      }
      setTutBubbleMsg("Tu as vu l’impact sur ta jauge 8000 PV ! Heureusement B Le Pilier en Défense protège tes points de vie.", false);
      if(!(await waitPaused(1100, gen))) return;
    }
  } else if(G.turn === 3){
    setTutBubbleMsg("Mon V L’Aile Victorieuse attaque B Le Pilier en Défense : ton bouclier absorbe le choc, 0 PV perdus !", false);
    if(!(await waitPaused(850, gen))) return;
    const lbSlot = G.player.front.findIndex(m => m && m.id === 'lB');
    if(lbSlot !== -1){
      await executeAttack('enemy', 0, 'player', lbSlot);
      if(gen !== duelGen) return;
    }
    if(!(await waitPaused(950, gen))) return;
  } else if(G.turn === 4){
    const hIdx = G.enemy.hand.findIndex(c => c.id === 'rIV');
    if(hIdx !== -1){
      setTutBubbleMsg("Il ne me reste plus que 2800 PV… J’érige IV La Garde de Quatre (1600 DEF) en Défense pour résister !", false);
      await summonMonster('enemy', hIdx, 0, 'def');
      if(gen !== duelGen) return;
      if(!(await waitPaused(1050, gen))) return;
    }
  }

  if(G.phase === 'GAME_OVER') return;
  await processEndOfTurnEffects('enemy', gen);
  if(gen !== duelGen || G.phase === 'GAME_OVER') return;
  G.firstTurnMatch = false;
  const enemyGain = getTurnInkGain();
  G.enemy.ink = Math.min(ANCRE_MAX, G.enemy.ink + enemyGain);
  G.turn += 1;
  startPlayerTurn();
}

/* ---------- Intelligence Artificielle ---------- */
async function startEnemyTurn(){
  if(G.phase === 'GAME_OVER') return;
  const gen = duelGen;
  G.activeSide = 'enemy';
  G.phase = 'AI_TURN';
  G.targetMode = null;
  G.selectedAttackerSlot = null;

  G.enemy.front.forEach(m => {
    if(!m) return;
    m.tempAtkBonus = 0;
    m.attackedCount = 0;
    m.doubleAttack = false;
    m.shielded = false;
  });

  processStartOfTurnEffects('enemy');

  if(G.enemy.nextTurnBonusInk > 0){
    G.enemy.ink = Math.min(ANCRE_MAX, G.enemy.ink + G.enemy.nextTurnBonusInk);
    G.enemy.nextTurnBonusInk = 0;
  }

  renderAll();
  if(!G.tutorial.active && G.turn >= INK_SURGE_TURN && !G.inkSurgeAnnounced && G.phase !== 'GAME_OVER'){
    G.inkSurgeAnnounced = true;
    showArenaEventToast('墨', 'Flux d’Encre Accéléré', `À partir du tour ${INK_SURGE_TURN}, chaque camp recharge +${INK_SURGE_GAIN} Encres par tour !`, gen);
  }
  if(G.tutorial.active){
    await runTutorialEnemyTurn(gen);
    return;
  }
  const aiDelay = G.modeConfig?.aiDelayMs ?? 700;
  setBanner(`${G.opponent.nom} réfléchit…`);
  if(!(await waitPaused(Math.round(aiDelay * 0.9), gen))) return;

  if(G.enemy.deck.length >= 2){
    const a = G.enemy.deck.pop();
    const b = G.enemy.deck.pop();
    const score = c => (getEffectiveCost('enemy', c) <= G.enemy.ink + 2 ? 20 : 0) + (c.atk || 1200) / 100;
    const picked = score(a) >= score(b) ? a : b;
    const back = picked === a ? b : a;
    G.enemy.hand.push(picked);
    G.enemy.deck.push(back);
    G.enemy.deck = shuffle(G.enemy.deck);
  } else if(G.enemy.deck.length === 1){
    G.enemy.hand.push(G.enemy.deck.pop());
  }
  renderAll();
  setBanner(`${G.opponent.nom} pioche une carte.`);
  if(!(await waitPaused(Math.round(aiDelay * 0.78), gen))) return;

  for(let step = 0; step < 6; step++){
    if(G.phase === 'GAME_OVER') return;
    const action = pickBestAiMainAction();
    if(!action) break;

    if(action.kind === 'recycle'){
      recycleHandCard('enemy', action.handIdx);
    } else if(action.kind === 'summon'){
      await summonMonster('enemy', action.handIdx, action.slotIdx, action.posture);
    } else if(action.kind === 'ascension'){
      await summonWithAscension('enemy', action.handIdx, action.sacSlotIdx, action.posture);
    } else if(action.kind === 'set'){
      setBackCard('enemy', action.handIdx, action.slotIdx);
    } else if(action.kind === 'spell'){
      const inst = G.enemy.hand[action.handIdx];
      const cost = getEffectiveCost('enemy', inst);
      G.enemy.ink -= cost;
      G.enemy.hand.splice(action.handIdx, 1);
      if(inst.categorie === 'terrain'){
        await executeSpellEffect('enemy', inst);
      } else if(await checkEnemyCounterSpell('enemy', inst)){
        G.enemy.graveyard.push(inst);
        renderAll();
      } else if(action.targetSide){
        G.enemy.graveyard.push(inst);
        await applyTargetedSpellEffect({ kind:'spell', card:inst, sideKey:'enemy' }, action.targetSide, action.targetSlot);
      } else {
        await executeSpellEffect('enemy', inst);
      }
    }
    if(G.phase === 'GAME_OVER') return;
    if(!(await waitPaused(aiDelay, gen))) return;
  }

  for(let slot = 0; slot < 4; slot++){
    if(G.phase === 'GAME_OVER') return;
    const att = G.enemy.front[slot];
    if(!att || !isMonsterReadyToAttack(att)) continue;

    while(isMonsterReadyToAttack(att) && G.phase !== 'GAME_OVER'){
      const target = pickBestAiAttackTarget(slot);
      if(target === undefined) break;
      await executeAttack('enemy', slot, 'player', target);
      if(G.phase === 'GAME_OVER') return;
      if(!(await waitPaused(aiDelay, gen))) return;
    }
  }

  if(G.phase === 'GAME_OVER') return;
  await processEndOfTurnEffects('enemy', gen);
  if(gen !== duelGen || G.phase === 'GAME_OVER') return;
  G.firstTurnMatch = false;
  const enemyTurnGain = getTurnInkGain();
  const prevEnemyInk = G.enemy.ink;
  G.enemy.ink = Math.min(ANCRE_MAX, prevEnemyInk + enemyTurnGain);
  if(G.enemy.ink > prevEnemyInk && enemyTurnGain > INK_GAIN){
    spawnFloatingPopup(getAvatarTargetEl('enemy'), `+${G.enemy.ink - prevEnemyInk} ENCRE`, 'dmg-popup heal');
  }
  G.turn += 1;
  await startPlayerTurn();
}

function pickBestAiMainAction(){
  const style = G.opponent.aiStyle;
  const emptyFront = G.enemy.front.findIndex(m => m === null);
  const emptyBack = G.enemy.back.findIndex(c => c === null);
  const playerMaxAtk = Math.max(0, ...G.player.front.map((m, i) => m ? getEffectiveAtk('player', i) : 0));

  const healThresh = style === 'alchemy' ? 0.94 : 0.72;
  if(G.enemy.hp <= Math.round(getMaxHp() * healThresh)){
    const hi = G.enemy.hand.findIndex(c => c.effet?.type === 'soin_pv' && getEffectiveCost('enemy', c) <= G.enemy.ink);
    if(hi !== -1) return { kind:'spell', handIdx:hi };
  }

  const infIdx = G.enemy.hand.findIndex(c => c.effet?.type === 'encre_infinie' && getEffectiveCost('enemy', c) <= G.enemy.ink);
  if(infIdx !== -1 && G.enemy.ink <= 8) return { kind:'spell', handIdx:infIdx };

  /* Activer un Sceau de Terrain si aucun sceau allié correspondant n'est actif */
  const terIdx = G.enemy.hand.findIndex(c =>
    c.categorie === 'terrain' &&
    getEffectiveCost('enemy', c) <= G.enemy.ink &&
    !(G.fieldSeal?.ownerSide === 'enemy' && G.fieldSeal.card.id === c.id)
  );
  if(terIdx !== -1) return { kind:'spell', handIdx:terIdx };

  const omIdx = G.enemy.hand.findIndex(c => c.effet?.type === 'destruction_apex' && getEffectiveCost('enemy', c) <= G.enemy.ink);
  if(omIdx !== -1 && playerMaxAtk >= 1600) return { kind:'spell', handIdx:omIdx };

  const psiIdx = G.enemy.hand.findIndex(c =>
    (c.effet?.type === 'degats_monstre' || c.effet?.type === 'applique_entrave' || c.effet?.type === 'applique_sceau') &&
    getEffectiveCost('enemy', c) <= G.enemy.ink
  );
  if(psiIdx !== -1){
    let bestPSlot = -1, bestPAtk = -1;
    G.player.front.forEach((m, i) => {
      if(m && !isImmuneToSpell(m, G.enemy.hand[psiIdx], 'player')){
        const a = getEffectiveAtk('player', i);
        if(a > bestPAtk){ bestPAtk = a; bestPSlot = i; }
      }
    });
    if(bestPSlot !== -1) return { kind:'spell', handIdx:psiIdx, targetSide:'player', targetSlot:bestPSlot };
  }

  if(style === 'alchemy'){
    const espIdx = G.enemy.hand.findIndex(c => c.effet?.type === 'espionnage' && getEffectiveCost('enemy', c) <= G.enemy.ink);
    if(espIdx !== -1) return { kind:'spell', handIdx:espIdx };
  }

  if(emptyBack !== -1){
    const trapIdx = G.enemy.hand.findIndex(c =>
      (c.effet?.type === 'piege_annule' || c.effet?.type === 'contre_magie') &&
      getEffectiveCost('enemy', c) <= G.enemy.ink
    );
    if(trapIdx !== -1) return { kind:'set', handIdx:trapIdx, slotIdx:emptyBack };
  }

  /* Ascension par Sacrifice si un monstre >= 5 Encre est jouable en sacrifiant un petit allié */
  let weakAllySlot = -1, weakAllyAtk = 9999;
  G.enemy.front.forEach((m, i) => {
    if(!m) return;
    const a = getEffectiveAtk('enemy', i);
    if(a <= 1250 && a < weakAllyAtk){ weakAllyAtk = a; weakAllySlot = i; }
  });
  if(weakAllySlot !== -1){
    let bestAscIdx = -1, bestAscScore = -1;
    G.enemy.hand.forEach((c, i) => {
      if(c.categorie !== 'monstre' || c.cout < 5) return;
      if(getAscensionCost('enemy', c) > G.enemy.ink) return;
      const sc = c.atk + (c.effet ? 350 : 0) + (c.effet?.type === 'ascension_fury' ? 450 : 0);
      if(sc > bestAscScore){ bestAscScore = sc; bestAscIdx = i; }
    });
    if(bestAscIdx !== -1){
      return { kind:'ascension', handIdx:bestAscIdx, sacSlotIdx:weakAllySlot, posture:'atk' };
    }
  }

  if(emptyFront !== -1){
    let bestIdx = -1, bestScore = -1;
    G.enemy.hand.forEach((c, i) => {
      if(c.categorie !== 'monstre') return;
      if(getEffectiveCost('enemy', c) > G.enemy.ink) return;
      const fusionBonus = (!G.tutorial.active && G.enemy.front.some(m => m && m.id === c.id && !m.isGolden)) ? 450 : 0;
      const sc = c.atk + (c.effet ? 250 : 0) + c.cout * 40 + fusionBonus;
      if(sc > bestScore){ bestScore = sc; bestIdx = i; }
    });
    if(bestIdx !== -1){
      const card = G.enemy.hand[bestIdx];
      const useDef = ((style === 'defense' || style === 'frost') && card.def > card.atk) ||
        (card.def >= card.atk + 300 && playerMaxAtk > card.atk);
      return { kind:'summon', handIdx:bestIdx, slotIdx:emptyFront, posture: useDef ? 'def' : 'atk' };
    }
  }

  const buffIdx = G.enemy.hand.findIndex(c =>
    (c.effet?.type === 'buff_pi' || c.effet?.type === 'boost_force' || c.effet?.type === 'double_frappe' || c.effet?.type === 'bouclier_tour') &&
    getEffectiveCost('enemy', c) <= G.enemy.ink
  );
  if(buffIdx !== -1){
    const card = G.enemy.hand[buffIdx];
    const req = card.effet.type === 'boost_force' ? 'force' : (card.effet.type === 'double_frappe' ? 'vitesse' : null);
    const allySlot = G.enemy.front.findIndex(m =>
      m && (!req || m.affinite === req) && (card.effet.type !== 'bouclier_tour' || !m.shielded)
    );
    if(allySlot !== -1) return { kind:'spell', handIdx:buffIdx, targetSide:'enemy', targetSlot:allySlot };
  }

  const extraEspIdx = G.enemy.hand.findIndex(c => c.effet?.type === 'espionnage' && getEffectiveCost('enemy', c) <= G.enemy.ink);
  if(extraEspIdx !== -1) return { kind:'spell', handIdx:extraEspIdx };

  const recycleAction = pickBestAiRecycleAction(emptyFront, emptyBack);
  if(recycleAction) return recycleAction;

  return null;
}

function pickBestAiRecycleAction(emptyFront, emptyBack){
  if(!canRecycleCard('enemy') || G.enemy.hand.length < 2) return null;
  const boostedInk = Math.min(ANCRE_MAX, G.enemy.ink + RECYCLE_INK_GAIN);
  const rarValue = { commune: 0, rare: 45, epique: 90, legendaire: 150 };
  const hasAllyFront = G.enemy.front.some(Boolean);

  // Vérifier si recycler débloque une carte forte ou nécessaire dans la main
  let targetIdx = -1;
  let targetScore = -1;
  G.enemy.hand.forEach((c, i) => {
    const cost = getEffectiveCost('enemy', c);
    const ascCost = (c.categorie === 'monstre' && c.cout >= 5 && hasAllyFront) ? getAscensionCost('enemy', c) : 99;
    const unlockedByRecycle = (cost > G.enemy.ink && cost <= boostedInk) || (ascCost > G.enemy.ink && ascCost <= boostedInk);
    if(!unlockedByRecycle) return;
    if(c.categorie === 'monstre' && emptyFront === -1 && ascCost > boostedInk) return;
    const sc = (c.atk || 1100) + (rarValue[c.rarete] || 0) + (c.effet ? 300 : 0);
    if(sc > targetScore){ targetScore = sc; targetIdx = i; }
  });

  // Sinon, si Encre très basse (<= 2) et au moins 3 cartes bloquées en main, stocker +2 Encres pour le tour suivant
  const shouldBankInk = targetIdx === -1 && G.enemy.hand.length >= 3 && G.enemy.ink <= 2;
  if(targetIdx === -1 && !shouldBankInk) return null;

  let bestSacIdx = -1;
  let lowestKeepVal = 999999;
  const handCounts = {};
  G.enemy.hand.forEach(c => { handCounts[c.id] = (handCounts[c.id] || 0) + 1; });

  G.enemy.hand.forEach((c, i) => {
    if(i === targetIdx) return;
    const cost = getEffectiveCost('enemy', c);
    let keepVal = (rarValue[c.rarete] || 0) + (c.effet ? 160 : 0) + (c.atk ? Math.round(c.atk / 12) : 120);
    if(handCounts[c.id] > 1) keepVal -= 140;
    if(c.categorie === 'terrain' && G.fieldSeal?.ownerSide === 'enemy' && G.fieldSeal.card.id === c.id) keepVal -= 220;
    if(c.effet?.type === 'soin_pv' && G.enemy.hp >= getMaxHp() - 250) keepVal -= 180;
    if((c.effet?.type === 'piege_annule' || c.effet?.type === 'contre_magie') && emptyBack === -1) keepVal -= 160;
    if(cost > boostedInk + 2 && G.turn < 4) keepVal -= 90;
    if(c.categorie === 'monstre' && c.cout <= 2 && G.turn >= 5) keepVal -= 80;
    if(keepVal < lowestKeepVal){
      lowestKeepVal = keepVal;
      bestSacIdx = i;
    }
  });

  if(bestSacIdx === -1) return null;
  return { kind: 'recycle', handIdx: bestSacIdx };
}

function pickBestAiAttackTarget(attSlot){
  if(G.player.front.every(m => m === null)) return null;

  const att = G.enemy.front[attSlot];
  const baseAtk = getEffectiveAtk('enemy', attSlot);
  let bestTarget = undefined;
  let bestScore = -9999;

  G.player.front.forEach((def, idx) => {
    if(!def) return;
    const { mult } = getAffinityResult(att.affinite, def.affinite, att);
    const attPow = Math.round(baseAtk * mult);
    const defVal = def.posture === 'atk' ? getEffectiveAtk('player', idx) : getEffectiveDef('player', idx);
    if(attPow > defVal){
      const sc = (attPow - defVal) + (def.posture === 'atk' ? 300 : 120);
      if(sc > bestScore){ bestScore = sc; bestTarget = idx; }
    } else if(G.opponent.aiStyle === 'force' && attPow === defVal && def.posture === 'atk'){
      if(50 > bestScore){ bestScore = 50; bestTarget = idx; }
    }
  });

  return bestTarget;
}

/* ---------- Cimetière ---------- */
function openGraveyardViewer(sideKey){
  const side = G[sideKey];
  $('#gyTitle').textContent = sideKey === 'player' ? 'Votre Cimetière' : `Cimetière — ${side.nom}`;
  $('#gyDesc').textContent = side.graveyard.length
    ? `${side.graveyard.length} carte(s) éliminée(s) ou consommée(s).`
    : 'Aucune carte au cimetière pour le moment.';
  const grid = $('#gyGrid');
  grid.innerHTML = '';
  if(!side.graveyard.length){
    const empty = document.createElement('div');
    empty.className = 'gy-empty';
    empty.textContent = 'Le cimetière est vide.';
    grid.appendChild(empty);
  } else {
    side.graveyard.forEach(c => {
      const cell = buildCarte(c);
      cell.addEventListener('click', () => inspectCard(c));
      grid.appendChild(cell);
    });
  }
  $('#gyCloseBtn').classList.remove('hidden');
  openOverlay('#graveyardOverlay');
  tap();
}

function openGraveyardResurrection(){
  const monsters = G.player.graveyard.filter(c => c.categorie === 'monstre');
  $('#gyTitle').textContent = '縁 • Le Lien du Destin';
  $('#gyDesc').textContent = 'Choisissez 1 monstre à ramener dans votre main :';
  const grid = $('#gyGrid');
  grid.innerHTML = '';
  monsters.forEach(c => {
    const cell = buildCarte(c);
    cell.addEventListener('click', () => {
      const idx = G.player.graveyard.indexOf(c);
      if(idx !== -1) G.player.graveyard.splice(idx, 1);
      G.player.hand.push(createCardInstance(c.id));
      closeOverlay('#graveyardOverlay');
      cardSummon();
      renderAll();
      setBanner(`${c.nom} revient du cimetière dans votre main !`);
    });
    grid.appendChild(cell);
  });
  $('#gyCloseBtn').classList.add('hidden');
  openOverlay('#graveyardOverlay');
}

/* ---------- Inspection ---------- */
function inspect(titre, cat, affHtml, cout, desc, lore = ''){
  $('#inspTitle').textContent = titre;
  $('#inspCategory').textContent = cat;
  $('#inspAffinity').innerHTML = affHtml;
  $('#inspCost').textContent = cout;
  $('#inspDesc').textContent = desc;
  $('#inspLore').textContent = lore;
  $('#duelInspector').classList.add('visible');
  tap();
}

function inspectCard(c, overrideCat){
  const catLabel = overrideCat || `${CATS[c.categorie].nom} • ${FAMILLES[c.famille]} • ${RARETES[c.rarete].nom}`;
  const affInfo = AFF_STYLE[c.affinite];
  const goldenLine = c.isGolden ? '[Version Dorée ★ +500 ATK/DEF]' : '';
  const statsLine = c.categorie === 'monstre' ? `${c.currentAtk ?? c.atk} ATK / ${c.currentDef ?? c.def} DEF` : '';
  const fxLine = c.effet ? `Effet : ${c.effet.txt}` : 'Carte classique — Aucun effet spécial.';
  const body = [goldenLine, statsLine, fxLine, c.description].filter(Boolean).join('\n');

  inspect(
    `${c.isGolden ? '★ ' : ''}${c.symbole} • ${c.nom}`,
    catLabel,
    `Affinité : ${svgIcon(affInfo.icon)} <span>${affInfo.label}</span>`,
    `${c.cout} Encre${c.cout > 1 ? 's' : ''}`,
    body,
    `« ${c.anecdote} »`
  );
}

function closeInspector(){ $('#duelInspector').classList.remove('visible'); }

function triangleHelp(){
  inspect(
    'Triangle des Affinités',
    'Mécanique de Combat',
    `${svgIcon('force')} Force · ${svgIcon('strategie')} Stratégie · ${svgIcon('vitesse')} Vitesse`,
    '×1.5 / ×0.75 ATK',
    '• Force (Rouge) domine Stratégie (Vert)\n• Stratégie (Vert) domine Vitesse (Bleu)\n• Vitesse (Bleu) domine Force (Rouge)\n\nUn avantage d’affinité multiplie l’ATK effective par 1.5 !',
    ''
  );
}

/* ---------- Fin de partie & Coup de Grâce ---------- */
async function triggerLethalFinisherAndEndDuel(win, title, desc){
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gen = duelGen;
  if(!reduced){
    const flash = $('#arenaFinisherFlash');
    const targetEl = getAvatarTargetEl(win ? 'enemy' : 'player');
    flash?.classList.remove('is-active', 'is-defeat');
    void flash?.offsetWidth;
    if(flash){
      if(!win) flash.classList.add('is-defeat');
      flash.classList.add('is-active');
    }
    spawnFinisherSlash(targetEl, win ? '#fbbf24' : '#ef4444');
    spawnFloatingPopup(targetEl, win ? 'COUP DE GRÂCE !' : 'CHUTE…', 'crit-callout finisher');
    triggerShake(true);
    hitImpact(true);
    ascensionBoom();
    await waitPaused(680, gen);
    flash?.classList.remove('is-active', 'is-defeat');
    if(gen !== duelGen) return;
  }
  endDuel(win, title, desc);
}

function checkGameOver(){
  if(G.phase === 'GAME_OVER') return;
  if(G.enemy.hp <= 0){
    G.phase = 'GAME_OVER';
    G.targetMode = null;
    G.selectedAttackerSlot = null;
    renderAll();
    triggerLethalFinisherAndEndDuel(true, 'Victoire !', `Vous avez vaincu ${G.opponent.nom} au tour ${G.turn} !`);
  } else if(G.player.hp <= 0){
    G.phase = 'GAME_OVER';
    G.targetMode = null;
    G.selectedAttackerSlot = null;
    renderAll();
    triggerLethalFinisherAndEndDuel(false, 'Défaite', `${G.opponent.nom} l’emporte au tour ${G.turn}.`);
  }
}

function endDuel(win, title, desc){
  duelGen++;
  G.phase = 'GAME_OVER';
  G.targetMode = null;
  G.selectedAttackerSlot = null;
  closeOverlay('#cardActionOverlay');
  closeOverlay('#drawChoiceOverlay');
  closeOverlay('#effectChoiceOverlay');
  closeOverlay('#graveyardOverlay');
  closePauseOverlay();

  const restartSpan = $('#resultRestart span');
  const lobbyBtn = $('#resultLobby');
  const menuTxt = $('#resultMenuTxt');

  if(G.tutorial.active){
    if(lobbyBtn) lobbyBtn.classList.add('hidden');
    $('#resultKanji').textContent = win ? '勝利' : '敗北';
    $('#resultTitle').textContent = win ? 'Entraînement Réussi !' : title;
    $('#resultDesc').textContent = win
      ? 'Tu as vaincu Naru et maîtrisé l’Encre, le Triangle, les Sceaux et l’Ascension.'
      : desc;
    if(restartSpan) restartSpan.textContent = win ? 'Poursuivre l’Histoire' : 'Recommencer l’entraînement';
    if(menuTxt) menuTxt.textContent = 'Menu principal';
  } else if(G.storyDuel.active){
    if(lobbyBtn) lobbyBtn.classList.add('hidden');
    $('#resultKanji').textContent = win ? '勝利' : '敗北';
    $('#resultTitle').textContent = win ? (G.storyDuel.winTitle || title) : title;
    $('#resultDesc').textContent = win ? (G.storyDuel.winDesc || desc) : desc;
    if(restartSpan) restartSpan.textContent = win ? (G.storyDuel.winBtnLabel || 'Poursuivre l’Histoire') : 'Réessayer le Duel';
    if(menuTxt) menuTxt.textContent = 'Carte des Chapitres';
  } else if(G.challenge.active){
    G.challenge.playerHp = Math.max(0, G.player?.hp ?? G.challenge.playerHp);
    if(lobbyBtn) lobbyBtn.classList.add('hidden');
    const mode = G.challenge.mode || 'challenge';

    if(mode === 'blitz'){
      $('#resultKanji').textContent = win ? '勝利' : '敗北';
      $('#resultTitle').textContent = win ? 'Duel Blitz Remporté !' : 'Duel Blitz Perdu';
      $('#resultDesc').textContent = win
        ? `Victoire éclair contre ${G.opponent.nom} au tour ${G.turn} (${G.challenge.playerHp} / ${BLITZ_PV} PV).`
        : `${desc} (Format Blitz ${BLITZ_PV} PV)`;
      if(restartSpan) restartSpan.textContent = 'Nouveau Blitz';
      if(menuTxt) menuTxt.textContent = 'Menu principal';
    } else if(mode === 'survival'){
      if(win){
        const newStreak = G.challenge.streak + 1;
        G.challenge.streak = newStreak;
        const best = saveSurvivalBestStreak(newStreak);
        const rawHp = Math.max(1, G.player?.hp ?? PV_JOUEUR);
        const healedHp = Math.min(PV_JOUEUR, rawHp + SURVIVAL_HEAL);
        const healedGain = healedHp - rawHp;
        G.challenge.playerHp = healedHp;
        const nextOpp = pickSurvivalOpponent(G.challenge.round + 1, G.opponent.id);
        G.challenge.survivalOpp = nextOpp;
        $('#resultKanji').textContent = '勝利';
        $('#resultTitle').textContent = `Survie — Victoire #${newStreak} !`;
        $('#resultDesc').textContent = `Soin +${healedGain} PV (${healedHp} / ${PV_JOUEUR} PV) · Record : ${best} · Prochain : ${nextOpp.nom} (${nextOpp.difficulte}).`;
        if(restartSpan) restartSpan.textContent = `Vague suivante (#${newStreak + 1})`;
        if(menuTxt) menuTxt.textContent = 'Terminer la survie';
      } else {
        const best = saveSurvivalBestStreak(G.challenge.streak);
        $('#resultKanji').textContent = '敗北';
        $('#resultTitle').textContent = 'Fin de Survie Infinie';
        $('#resultDesc').textContent = `${desc} · Série finale : ${G.challenge.streak} victoire${G.challenge.streak > 1 ? 's' : ''} (Record : ${best}).`;
        if(restartSpan) restartSpan.textContent = 'Nouvelle Survie';
        if(menuTxt) menuTxt.textContent = 'Menu principal';
      }
    } else if(win && G.challenge.round < 2){
      const nextIdx = G.challenge.round + 1;
      const nextOpp = G.challenge.roster[nextIdx];
      $('#resultKanji').textContent = '勝利';
      $('#resultTitle').textContent = `Manche ${G.challenge.round + 1}/3 remportée !`;
      $('#resultDesc').textContent = `PV conservés : ${G.challenge.playerHp} / ${PV_JOUEUR} · Prochain adversaire (${nextIdx + 1}/3) : ${nextOpp.nom} (${nextOpp.difficulte}).`;
      if(restartSpan) restartSpan.textContent = `Duel suivant (${nextIdx + 1}/3)`;
      if(menuTxt) menuTxt.textContent = 'Abandonner le défi';
    } else if(win && G.challenge.round === 2){
      $('#resultKanji').textContent = '勝利';
      $('#resultTitle').textContent = 'Défi du Scribe Accompli !';
      $('#resultDesc').textContent = `Vous avez enchaîné les 3 duels avec ${G.challenge.playerHp} PV restants sur ${PV_JOUEUR} !`;
      if(restartSpan) restartSpan.textContent = 'Nouveau Défi';
      if(menuTxt) menuTxt.textContent = 'Menu principal';
    } else {
      $('#resultKanji').textContent = '敗北';
      $('#resultTitle').textContent = 'Défi du Scribe Échoué';
      $('#resultDesc').textContent = `${desc} (Manche ${G.challenge.round + 1}/3)`;
      if(restartSpan) restartSpan.textContent = 'Nouveau Défi';
      if(menuTxt) menuTxt.textContent = 'Menu principal';
    }
  } else {
    $('#resultKanji').textContent = win ? '勝利' : '敗北';
    $('#resultTitle').textContent = title;
    $('#resultDesc').textContent = desc;
    if(restartSpan) restartSpan.textContent = 'Rejouer';
    if(lobbyBtn) lobbyBtn.classList.remove('hidden');
    if(menuTxt) menuTxt.textContent = 'Menu principal';
  }

  syncTutorialUi();
  openOverlay('#duelResultOverlay');
  fanfare(win);
}

/* ---------- Pause & Confirmation ---------- */
const CONFIRM_ACTIONS = {
  restart: {
    title: 'Recommencer ?',
    desc: 'La partie en cours sera réinitialisée.',
    okLabel: 'Recommencer',
    danger: false,
    run: () => {
      if(G.tutorial.active) openStoryTutorialDuel(G.tutorial.onWin, G.tutorial.onAbort);
      else if(G.storyDuel.active) openStoryFreeDuel(G.storyDuel.oppId, G.storyDuel, G.storyDuel.onWin, G.storyDuel.onAbort);
      else if(G.challenge.active) openScribeChallenge(G.challenge.mode || 'challenge');
      else startMatchWithOpponent(G.opponent.id);
    }
  },
  surrender: {
    title: 'Abandonner ?',
    desc: 'Confirmez-vous l’abandon ? La manche sera perdue.',
    okLabel: 'Abandonner',
    danger: true,
    run: () => {
      closePauseOverlay();
      endDuel(false, 'Duel abandonné', `Vous avez concédé la manche face à ${G.opponent.nom}.`);
      bell();
    }
  },
  menu: {
    title: 'Menu principal ?',
    desc: 'Quitter l’arène et revenir au menu principal ? La progression du duel sera perdue.',
    okLabel: 'Quitter',
    danger: true,
    run: () => {
      closePauseOverlay();
      closeDuel();
    }
  }
};

function openPauseMenu(){
  if(G.phase === 'GAME_OVER' || G.inLobby) return;
  closeInspector();
  G.paused = true;
  G.pendingConfirmAction = null;
  $('#pauseConfirmPanel').classList.add('hidden');
  $('#pauseMenuPanel').classList.remove('hidden');
  openOverlay('#duelPauseOverlay');
  tap();
}

function closePauseOverlay(){
  G.paused = false;
  G.pendingConfirmAction = null;
  closeOverlay('#duelPauseOverlay');
  $('#pauseConfirmPanel').classList.add('hidden');
  $('#pauseMenuPanel').classList.remove('hidden');
}

function askConfirmation(key){
  const cfg = CONFIRM_ACTIONS[key];
  if(!cfg) return;
  G.pendingConfirmAction = key;
  $('#confirmTitle').textContent = cfg.title;
  $('#confirmDesc').textContent = cfg.desc;
  const ok = $('#confirmOk');
  ok.textContent = cfg.okLabel;
  ok.classList.toggle('danger', cfg.danger);
  ok.classList.toggle('primary', !cfg.danger);
  $('#pauseMenuPanel').classList.add('hidden');
  $('#pauseConfirmPanel').classList.remove('hidden');
  tap();
}

function cancelConfirmation(){
  G.pendingConfirmAction = null;
  $('#pauseConfirmPanel').classList.add('hidden');
  $('#pauseMenuPanel').classList.remove('hidden');
  tap();
}

function confirmAction(){
  const cfg = G.pendingConfirmAction ? CONFIRM_ACTIONS[G.pendingConfirmAction] : null;
  if(!cfg) return;
  tap();
  cfg.run();
}

/* ---------- Utilitaires overlays ---------- */
function openOverlay(sel){
  const el = $(sel);
  if(!el) return;
  el.classList.add('open');
  el.setAttribute('aria-hidden', 'false');
}

function closeOverlay(sel){
  const el = $(sel);
  if(!el) return;
  el.classList.remove('open');
  el.setAttribute('aria-hidden', 'true');
}

function closeAllDuelModals(){
  ['#oppDetailOverlay', '#scribeChallengeOverlay', '#deckBuilderOverlay', '#deckPreviewOverlay',
   '#shifumiOverlay', '#drawChoiceOverlay', '#cardActionOverlay', '#effectChoiceOverlay',
   '#graveyardOverlay', '#duelPauseOverlay', '#duelResultOverlay']
    .forEach(closeOverlay);
  closeInspector();
}

/* ---------- Compositeur de Deck (3 Emplacements + Budget d'Encre limité) ---------- */
const dbState = {
  activeSlot: 0,
  slotName: 'Deck 1',
  slots: [],
  draftIds: [],
  filter: 'all',
  toastTimer: null,
  itemRefs: new Map()
};

function syncDeckSlotTabsUi(){
  const tabs = document.querySelectorAll('#dbSlotsBar .db-slot-tab');
  tabs.forEach((tab, idx) => {
    const slotIdx = Number(tab.dataset.slot ?? idx);
    const slot = dbState.slots[slotIdx];
    const active = slotIdx === dbState.activeSlot;
    tab.textContent = slot?.name || `Deck ${slotIdx + 1}`;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  const nameInput = $('#dbSlotNameInput');
  if(nameInput && document.activeElement !== nameInput){
    nameInput.value = dbState.slotName;
  }
}

function loadActiveDeckSlotIntoBuilder(){
  const info = getActiveDeckInfo();
  dbState.activeSlot = info.activeSlot;
  dbState.slotName = info.slotName;
  dbState.slots = info.slots;
  dbState.draftIds = [...info.ids];
  syncDeckSlotTabsUi();
}

function switchDeckBuilderSlot(nextSlotIdx){
  if(nextSlotIdx === dbState.activeSlot) return;
  const curValid = validateDeckIds(dbState.draftIds);
  if(curValid){
    saveDeckSlot(dbState.activeSlot, curValid, $('#dbSlotNameInput')?.value ?? dbState.slotName);
  }
  const updated = setActiveDeckSlot(nextSlotIdx);
  dbState.activeSlot = updated.activeSlot;
  loadActiveDeckSlotIntoBuilder();
  renderDeckBuilderCatalog();
  updateDeckBadges();
  const grid = $('#dbCatalogGrid');
  if(grid) grid.scrollTop = 0;
  showDbToast(
    curValid
      ? `${dbState.slotName} activé.`
      : `Brouillon incomplet ignoré — ${dbState.slotName} chargé.`,
    !curValid
  );
  tap();
}

function showDbToast(msg, isWarn = false){
  const el = $('#dbToast');
  if(!el) return;
  el.textContent = msg;
  el.classList.toggle('warn', isWarn);
  if(dbState.toastTimer) clearTimeout(dbState.toastTimer);
  if(msg){
    dbState.toastTimer = setTimeout(() => {
      el.textContent = '';
      el.classList.remove('warn');
    }, 2400);
  }
}

function getDraftCounts(){
  const counts = {};
  dbState.draftIds.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
  return counts;
}

function addCardToDraft(cardId){
  const card = getCardById(cardId);
  if(!card) return;
  if(card.lockedUntilCh2 && !isImbuUnlocked()){
    showDbToast('Terminez le Chapitre 2 pour débloquer cette carte.', true);
    return;
  }
  if(dbState.draftIds.length >= DECK_MAX_CARDS){
    showDbToast(`Deck complet (${DECK_MAX_CARDS} cartes max). Retirez une carte.`, true);
    return;
  }
  const counts = getDraftCounts();
  const maxC = getMaxCopiesForCard(card);
  if((counts[cardId] || 0) >= maxC){
    showDbToast(`Maximum ${maxC} exemplaire(s) de ${card.nom}.`, true);
    return;
  }
  const ink = calcDeckInk(dbState.draftIds);
  if(ink + card.cout > DECK_INK_LIMIT){
    showDbToast(`Encre insuffisante (${card.cout} requis, ${DECK_INK_LIMIT - ink} disponible).`, true);
    return;
  }
  dbState.draftIds.push(cardId);
  tap();
  syncDeckBuilderState();
}

function removeCardFromDraft(cardId){
  const idx = dbState.draftIds.lastIndexOf(cardId);
  if(idx === -1) return;
  dbState.draftIds.splice(idx, 1);
  tap();
  syncDeckBuilderState();
}

function renderDeckBuilderStrip(counts){
  const strip = $('#dbDeckStrip');
  if(!strip) return;
  strip.innerHTML = '';
  const entries = Object.entries(counts);
  if(!entries.length){
    const empty = document.createElement('span');
    empty.className = 'db-deck-empty';
    empty.textContent = 'Aucune carte sélectionnée — touchez + ci-dessous.';
    strip.appendChild(empty);
    return;
  }
  entries
    .sort((a, b) => {
      const ca = getCardById(a[0]);
      const cb = getCardById(b[0]);
      return ((ca?.cout || 0) - (cb?.cout || 0)) || a[0].localeCompare(b[0]);
    })
    .forEach(([id, qty]) => {
      const c = getCardById(id);
      if(!c) return;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'db-deck-chip';
      chip.title = `Retirer ${c.nom}`;
      chip.innerHTML = `
        <span class="db-chip-cost">${c.cout}</span>
        <span>${c.symbole} ${c.nom}</span>
        ${qty > 1 ? `<span class="db-chip-qty">×${qty}</span>` : ''}
        <span class="db-chip-rm">×</span>
      `;
      chip.addEventListener('click', () => removeCardFromDraft(id));
      strip.appendChild(chip);
    });
}

function syncDeckBuilderState(){
  const counts = getDraftCounts();
  const ink = calcDeckInk(dbState.draftIds);
  const total = dbState.draftIds.length;
  const pct = Math.min(100, Math.round((ink / DECK_INK_LIMIT) * 100));
  const remaining = DECK_INK_LIMIT - ink;
  const deckFull = total >= DECK_MAX_CARDS;
  const deckValid = total >= DECK_MIN_CARDS && total <= DECK_MAX_CARDS && ink <= DECK_INK_LIMIT;

  const inkVal = $('#dbInkCount');
  if(inkVal){
    inkVal.textContent = `${ink} / ${DECK_INK_LIMIT}`;
    inkVal.classList.toggle('full', ink >= DECK_INK_LIMIT - 3 && ink <= DECK_INK_LIMIT);
    inkVal.classList.toggle('over', ink > DECK_INK_LIMIT);
  }
  const fill = $('#dbInkFill');
  if(fill){
    fill.style.width = `${pct}%`;
    fill.classList.toggle('near', ink >= DECK_INK_LIMIT - 5);
  }
  const leftEl = $('#dbInkLeft');
  if(leftEl){
    leftEl.textContent = `${remaining} Encre${remaining > 1 ? 's' : ''} disponible${remaining > 1 ? 's' : ''}`;
  }
  const cardCountEl = $('#dbCardCount');
  if(cardCountEl){
    cardCountEl.textContent = `${total} / ${DECK_MAX_CARDS} cartes`;
    cardCountEl.parentElement?.classList.toggle('invalid', total < DECK_MIN_CARDS || total > DECK_MAX_CARDS);
  }
  const saveBtn = $('#dbSaveBtn');
  if(saveBtn){
    saveBtn.disabled = !deckValid;
  }

  renderDeckBuilderStrip(counts);

  dbState.itemRefs.forEach((refs, id) => {
    const qty = counts[id] || 0;
    const maxC = getMaxCopiesForCard(refs.card);
    const canAdd = !deckFull && qty < maxC && (ink + refs.card.cout <= DECK_INK_LIMIT);
    refs.item.classList.toggle('in-deck', qty > 0);
    refs.item.classList.toggle('no-ink', !canAdd && qty === 0);
    refs.qtyEl.textContent = `${qty}/${maxC}`;
    refs.minusBtn.disabled = qty <= 0;
    refs.plusBtn.disabled = !canAdd;
  });
}

function renderDeckBuilderCatalog(){
  const grid = $('#dbCatalogGrid');
  if(!grid) return;
  grid.innerHTML = '';
  dbState.itemRefs.clear();
  const imbuOpen = isImbuUnlocked();
  const list = CARTES
    .filter(c => (!c.lockedUntilCh2 || imbuOpen))
    .filter(c => dbState.filter === 'all' || c.famille === dbState.filter)
    .slice()
    .sort((a, b) => (a.cout - b.cout) || a.nom.localeCompare(b.nom));

  list.forEach(c => {
    const item = document.createElement('div');
    item.className = 'db-card-item';

    const shell = buildCarte(c);
    shell.addEventListener('click', () => {
      shell.querySelector('.carte')?.classList.toggle('flipped');
      tap();
    });

    const ctrl = document.createElement('div');
    ctrl.className = 'db-card-ctrl';

    const minusBtn = document.createElement('button');
    minusBtn.type = 'button';
    minusBtn.className = 'db-qty-btn';
    minusBtn.setAttribute('aria-label', `Retirer ${c.nom}`);
    minusBtn.textContent = '−';
    minusBtn.addEventListener('click', () => removeCardFromDraft(c.id));

    const qtyEl = document.createElement('span');
    qtyEl.className = 'db-qty-count';

    const plusBtn = document.createElement('button');
    plusBtn.type = 'button';
    plusBtn.className = 'db-qty-btn add';
    plusBtn.setAttribute('aria-label', `Ajouter ${c.nom}`);
    plusBtn.textContent = '+';
    plusBtn.addEventListener('click', () => addCardToDraft(c.id));

    ctrl.append(minusBtn, qtyEl, plusBtn);
    item.append(shell, ctrl);
    grid.appendChild(item);

    dbState.itemRefs.set(c.id, { card: c, item, minusBtn, plusBtn, qtyEl });
  });

  syncDeckBuilderState();
}

function openDeckBuilder(){
  loadActiveDeckSlotIntoBuilder();
  dbState.filter = 'all';
  document.querySelectorAll('#dbFilters .col-filter-btn').forEach(btn => {
    const active = btn.dataset.fam === 'all';
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  showDbToast('');
  renderDeckBuilderCatalog();
  const grid = $('#dbCatalogGrid');
  if(grid) grid.scrollTop = 0;
  openOverlay('#deckBuilderOverlay');
  tap();
}

function closeDeckBuilder(){
  closeOverlay('#deckBuilderOverlay');
  tap();
}

/* ---------- Aperçu du Deck sélectionné (Aléatoire / Spéciaux / Principal) ---------- */
function formatPreviewCardFocus(card){
  const aff = AFFINITES[card.affinite]?.nom || card.affinite;
  const stats = card.categorie === 'monstre'
    ? `ATK ${card.atk} · DEF ${card.def}`
    : (CATS[card.categorie]?.nom || card.categorie);
  const fx = card.effet?.txt || card.description || '';
  return `<b>${card.symbole} ${card.nom}</b> (${aff} · Coût ${card.cout} · ${stats}) — ${fx}`;
}

function renderDeckPreviewModal(){
  const info = getSelectedDuelDeckInfo();
  const titleEl = $('#deckPreviewTitle');
  const kanjiEl = $('#deckPreviewKanji');
  const metaEl = $('#deckPreviewMeta');
  const gridEl = $('#deckPreviewGrid');
  const focusEl = $('#deckPreviewFocus');
  const rerollBtn = $('#deckPreviewRerollBtn');

  if(titleEl) titleEl.textContent = info.title;
  if(kanjiEl) kanjiEl.textContent = info.kanji;
  if(metaEl){
    metaEl.textContent = `${info.stats.total} cartes · ${info.stats.rare} Rares · ${info.stats.epique} Épiques · ${info.stats.legendaire} Légendaires`;
  }
  if(rerollBtn){
    rerollBtn.classList.toggle('hidden', info.mode !== 'random');
  }
  if(!gridEl) return;

  const counts = {};
  info.ids.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
  const rarRank = { legendaire: 4, epique: 3, rare: 2, commune: 1 };
  const uniqueCards = Object.keys(counts)
    .map(getCardById)
    .filter(Boolean)
    .sort((a, b) => (rarRank[b.rarete] - rarRank[a.rarete]) || (b.cout - a.cout) || a.nom.localeCompare(b.nom));

  gridEl.innerHTML = '';
  gridEl.scrollTop = 0;

  uniqueCards.forEach((card, idx) => {
    const qty = counts[card.id] || 1;
    const cell = document.createElement('div');
    cell.setAttribute('role', 'button');
    cell.tabIndex = 0;
    cell.className = 'deck-preview-card' + (idx === 0 ? ' is-selected' : '');
    const cardDom = buildCarte(card);
    cell.appendChild(cardDom);
    if(qty > 1){
      const qtyBadge = document.createElement('span');
      qtyBadge.className = 'deck-preview-qty';
      qtyBadge.textContent = `×${qty}`;
      cell.appendChild(qtyBadge);
    }
    const selectPreviewCard = () => {
      gridEl.querySelectorAll('.deck-preview-card.is-selected').forEach(n => n.classList.remove('is-selected'));
      cell.classList.add('is-selected');
      if(focusEl) focusEl.innerHTML = formatPreviewCardFocus(card);
      tap();
    };
    cell.addEventListener('click', selectPreviewCard);
    cell.addEventListener('keydown', e => {
      if(e.key === 'Enter' || e.key === ' '){
        e.preventDefault();
        selectPreviewCard();
      }
    });
    gridEl.appendChild(cell);
  });

  if(focusEl){
    focusEl.innerHTML = uniqueCards[0]
      ? formatPreviewCardFocus(uniqueCards[0])
      : 'Aucune carte dans ce deck.';
  }
}

function openDeckPreviewModal(){
  renderDeckPreviewModal();
  openOverlay('#deckPreviewOverlay');
  tap();
}

function closeDeckPreviewModal(){
  closeOverlay('#deckPreviewOverlay');
  tap();
}

function populateSpecialDeckSelect(selectSel){
  const sel = $(selectSel);
  if(!sel) return;
  sel.innerHTML = '';
  SPECIAL_DECKS.forEach(spec => {
    const opt = document.createElement('option');
    opt.value = spec.id;
    opt.textContent = `${spec.kanji} ${spec.name}`;
    sel.appendChild(opt);
  });
  sel.value = duelDeckState.specialId;
}

/* ---------- Mise en route ---------- */
export function initDuel(){
  renderLobby();
  populateSpecialDeckSelect('#lobbySpecialSelect');
  populateSpecialDeckSelect('#trialSpecialSelect');
  updateDeckBadges();
  onProgressChange(updateDeckBadges);

  // Injection des icônes SVG sur les boutons Shifumi
  document.querySelectorAll('.shi-btn-ic').forEach(el => {
    const key = el.dataset.shi;
    if(SHIFUMI_META[key]) el.innerHTML = svgIcon(SHIFUMI_META[key].icon);
  });

  $('#lobbyBack').addEventListener('click', closeDuel);
  $('#openDeckBuilderBtn')?.addEventListener('click', openDeckBuilder);
  $('#challengeDeckBtn')?.addEventListener('click', openDeckBuilder);

  /* Sélecteur de deck Duel & Épreuves (Mon Deck · Aléatoire · Spéciaux) */
  document.querySelectorAll('#lobbyDeckBar .deck-mode-tab, #trialDeckBar .deck-mode-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      setDuelDeckMode(tab.dataset.deckMode);
      tap();
    });
  });
  $('#lobbySpecialSelect')?.addEventListener('change', e => {
    setSpecialDeckId(e.target.value);
    tap();
  });
  $('#trialSpecialSelect')?.addEventListener('change', e => {
    setSpecialDeckId(e.target.value);
    tap();
  });
  $('#lobbyDeckRerollBtn')?.addEventListener('click', () => rerollRandomDeck(true));
  $('#trialDeckRerollBtn')?.addEventListener('click', () => rerollRandomDeck(true));
  $('#lobbyDeckPreviewBtn')?.addEventListener('click', openDeckPreviewModal);
  $('#trialDeckPreviewBtn')?.addEventListener('click', openDeckPreviewModal);

  /* Modale Aperçu de Deck */
  $('#deckPreviewCloseBtn')?.addEventListener('click', closeDeckPreviewModal);
  $('#deckPreviewDoneBtn')?.addEventListener('click', closeDeckPreviewModal);
  $('#deckPreviewRerollBtn')?.addEventListener('click', () => rerollRandomDeck(true));
  $('#deckPreviewOverlay')?.addEventListener('click', e => {
    if(e.target === $('#deckPreviewOverlay')) closeDeckPreviewModal();
  });

  /* Compositeur de Deck (3 emplacements) */
  $('#dbCloseBtn')?.addEventListener('click', closeDeckBuilder);
  document.querySelectorAll('#dbSlotsBar .db-slot-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      switchDeckBuilderSlot(Number(tab.dataset.slot));
    });
  });
  const slotNameInput = $('#dbSlotNameInput');
  if(slotNameInput){
    slotNameInput.addEventListener('input', () => {
      const val = slotNameInput.value.trim();
      const label = val || `Deck ${dbState.activeSlot + 1}`;
      dbState.slotName = label;
      const tab = document.querySelector(`#dbSlotsBar .db-slot-tab[data-slot="${dbState.activeSlot}"]`);
      if(tab) tab.textContent = label;
    });
    slotNameInput.addEventListener('change', () => {
      const updated = renameDeckSlot(dbState.activeSlot, slotNameInput.value);
      dbState.slots = updated.slots;
      dbState.slotName = updated.slots[dbState.activeSlot]?.name || `Deck ${dbState.activeSlot + 1}`;
      syncDeckSlotTabsUi();
      updateDeckBadges();
    });
  }
  $('#dbResetBtn')?.addEventListener('click', () => {
    dbState.draftIds = getDefaultDeckIds();
    tap();
    syncDeckBuilderState();
    showDbToast('Deck Starter chargé (20 cartes).');
  });
  $('#dbSaveBtn')?.addEventListener('click', () => {
    const valid = validateDeckIds(dbState.draftIds);
    if(!valid){
      showDbToast(`Il faut ${DECK_MIN_CARDS} à ${DECK_MAX_CARDS} cartes (max ${DECK_INK_LIMIT} Encre).`, true);
      return;
    }
    saveDeckSlot(dbState.activeSlot, valid, $('#dbSlotNameInput')?.value);
    updateDeckBadges();
    cardSummon();
    closeOverlay('#deckBuilderOverlay');
  });
  document.querySelectorAll('#dbFilters .col-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      dbState.filter = btn.dataset.fam || 'all';
      document.querySelectorAll('#dbFilters .col-filter-btn').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderDeckBuilderCatalog();
      const grid = $('#dbCatalogGrid');
      if(grid) grid.scrollTop = 0;
      tap();
    });
  });
  $('#deckBuilderOverlay')?.addEventListener('click', e => {
    if(e.target === $('#deckBuilderOverlay')) closeDeckBuilder();
  });

  /* Fiche plein écran combattant */
  $('#oppDetailClose').addEventListener('click', () => { closeOpponentDetail(); tap(); });
  $('#oppDetailBack').addEventListener('click', () => { closeOpponentDetail(); tap(); });
  $('#oppDetailFight').addEventListener('click', () => {
    if(G.detailOppId) startMatchWithOpponent(G.detailOppId);
  });
  $('#oppDetailOverlay').addEventListener('click', e => {
    if(e.target === $('#oppDetailOverlay')){ closeOpponentDetail(); tap(); }
  });

  /* Shifumi */
  document.querySelectorAll('.shi-btn').forEach(b =>
    b.addEventListener('click', () => playShifumi(b.dataset.sign)));
  $('#shifumiStartBtn').addEventListener('click', beginAfterShifumi);

  /* Contrôles de plateau */
  $('#triangleHelp').addEventListener('click', triangleHelp);
  $('#fieldSealBtn').addEventListener('click', () => {
    if(G.fieldSeal){
      inspectCard(G.fieldSeal.card, `Sceau d’Arène (${G[G.fieldSeal.ownerSide].nom})`);
    } else {
      inspect(
        'Sceau de Terrain',
        'Mécanique d’Arène',
        `${svgIcon('terrain')} <span>Aucun Sceau actif</span>`,
        'Permanent',
        'Jouez une carte Terrain pour modifier durablement les lois de l’arène pour les deux camps.',
        ''
      );
    }
  });
  $('#combatModeBtn').addEventListener('click', enterCombatPhase);
  $('#endTurn').addEventListener('click', endPlayerTurn);
  $('#cancelTargetBtn').addEventListener('click', () => {
    if(G.tutorial.active && getTutStep()?.kind === 'target_ally'){
      nudgeTutorial();
      return;
    }
    G.targetMode = null;
    G.selectedAttackerSlot = null;
    renderAll();
    setBanner('Action annulée.');
    tap();
  });
  $('#duelInspector').addEventListener('click', closeInspector);

  /* Attaque directe sur avatar ou terrain adverse */
  $('#enemyTargetZone').addEventListener('click', () => {
    triggerDirectAttack();
  });
  $('.field-zone.enemy-field')?.addEventListener('click', () => {
    triggerDirectAttack();
  });

  /* Cimetières */
  $('#playerGyBtn').addEventListener('click', () => openGraveyardViewer('player'));
  $('#enemyGyBtn').addEventListener('click', () => openGraveyardViewer('enemy'));
  $('#gyCloseBtn').addEventListener('click', () => { closeOverlay('#graveyardOverlay'); tap(); });

  /* Pause & confirmation */
  $('#duelPauseBtn').addEventListener('click', openPauseMenu);
  $('#pauseResume').addEventListener('click', () => { closePauseOverlay(); tap(); });
  $('#pauseAudio').addEventListener('click', () => {
    closePauseOverlay();
    window.dispatchEvent(new CustomEvent('yori:open-settings'));
  });
  $('#pauseRestart').addEventListener('click', () => askConfirmation('restart'));
  $('#pauseSurrender').addEventListener('click', () => askConfirmation('surrender'));
  $('#pauseMenu').addEventListener('click', () => askConfirmation('menu'));
  $('#confirmCancel').addEventListener('click', cancelConfirmation);
  $('#confirmOk').addEventListener('click', confirmAction);
  $('#duelPauseOverlay').addEventListener('click', e => {
    if(e.target === $('#duelPauseOverlay')){
      if(G.pendingConfirmAction) cancelConfirmation();
      else { closePauseOverlay(); tap(); }
    }
  });

  /* Hub Épreuves du Scribe (Défi 3 Duels · Duel Blitz · Survie Infinie) */
  document.querySelectorAll('#trialTabs .trial-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      setTrialHubMode(tab.dataset.trial);
      tap();
    });
  });
  $('#challengeBackBtn')?.addEventListener('click', () => { closeOverlay('#scribeChallengeOverlay'); closeDuel(); });
  $('#challengeStartBtn')?.addEventListener('click', () => {
    if(!G.challenge.active) return;
    const deckInfo = getSelectedDuelDeckInfo();
    G.challenge.runDeckIds = [...deckInfo.ids];
    G.challenge.runDeckLabel = deckInfo.mode !== 'main' ? deckInfo.shortLabel : '';
    const mode = G.challenge.mode || 'challenge';
    if(mode === 'blitz'){
      const opp = G.challenge.blitzOpp || pickBlitzOpponent();
      startMatchWithOpponent(opp.id, { keepChallenge: true });
    } else if(mode === 'survival'){
      const opp = G.challenge.survivalOpp || pickSurvivalOpponent(0);
      startMatchWithOpponent(opp.id, { keepChallenge: true });
    } else if(G.challenge.roster.length){
      startMatchWithOpponent(G.challenge.roster[G.challenge.round].id, { keepChallenge: true });
    }
  });

  /* Résultat */
  $('#resultRestart').addEventListener('click', () => {
    closeOverlay('#duelResultOverlay');
    if(G.tutorial.active){
      const wonTut = G.enemy && G.enemy.hp <= 0;
      const cbWin = G.tutorial.onWin;
      const cbAbort = G.tutorial.onAbort;
      if(wonTut && cbWin){
        closeDuel(true);
        cbWin();
      } else {
        openStoryTutorialDuel(cbWin, cbAbort);
      }
    } else if(G.storyDuel.active){
      const wonStory = G.enemy && G.enemy.hp <= 0;
      const cbWin = G.storyDuel.onWin;
      const cbAbort = G.storyDuel.onAbort;
      const meta = { ...G.storyDuel };
      if(wonStory && cbWin){
        closeDuel(true);
        cbWin();
      } else {
        openStoryFreeDuel(meta.oppId, meta, cbWin, cbAbort);
      }
    } else if(G.challenge.active){
      const wonLast = G.enemy && G.enemy.hp <= 0;
      const mode = G.challenge.mode || 'challenge';
      if(mode === 'survival' && wonLast && G.challenge.survivalOpp){
        G.challenge.round += 1;
        startMatchWithOpponent(G.challenge.survivalOpp.id, { keepChallenge: true });
      } else if(mode === 'challenge' && wonLast && G.challenge.round < 2){
        G.challenge.round += 1;
        startMatchWithOpponent(G.challenge.roster[G.challenge.round].id, { keepChallenge: true });
      } else {
        openScribeChallenge(mode);
      }
    } else {
      startMatchWithOpponent(G.opponent.id);
    }
  });
  $('#resultLobby').addEventListener('click', () => {
    closeOverlay('#duelResultOverlay');
    showLobby();
    tap();
  });
  $('#resultMenu').addEventListener('click', () => {
    closeOverlay('#duelResultOverlay');
    closeDuel();
  });
}

export function openDuel(){
  G.tutorial = { active: false, step: 0, onWin: null, onAbort: null };
  G.storyDuel = { active: false, oppId: null, pauseSub: '', winTitle: '', winDesc: '', winBtnLabel: '', onWin: null, onAbort: null };
  G.arenaEvent = DEFAULT_ARENA_EVENT_STATE();
  G.modeConfig = DEFAULT_MODE_CONFIG();
  G.challenge = DEFAULT_CHALLENGE_STATE();
  hideArenaEventToast();
  showLobby();
  const s = $('#scr6');
  s.classList.remove('gone'); s.classList.add('live');
  whoosh(.08); tap();
}

export function openScribeChallenge(mode = 'challenge'){
  duelGen++;
  G.tutorial = { active: false, step: 0, onWin: null, onAbort: null };
  G.storyDuel = { active: false, oppId: null, pauseSub: '', winTitle: '', winDesc: '', winBtnLabel: '', onWin: null, onAbort: null };
  G.inLobby = false;
  G.busyCombat = false;
  G.paused = false;
  G.phase = 'LOBBY';
  G.targetMode = null;
  G.selectedAttackerSlot = null;
  G.fieldSeal = null;
  G.arenaEvent = DEFAULT_ARENA_EVENT_STATE();
  hideArenaEventToast();
  const cleanMode = (mode === 'blitz' || mode === 'survival') ? mode : 'challenge';
  G.modeConfig = cleanMode === 'blitz'
    ? { maxHp: BLITZ_PV, startInk: BLITZ_INK_START, aiDelayMs: 420 }
    : DEFAULT_MODE_CONFIG();
  G.challenge = {
    active: true,
    mode: cleanMode,
    round: 0,
    streak: 0,
    roster: rollScribeChallengeRoster(),
    blitzOpp: pickBlitzOpponent(),
    survivalOpp: pickSurvivalOpponent(0),
    playerHp: cleanMode === 'blitz' ? BLITZ_PV : PV_JOUEUR,
    runDeckIds: null,
    runDeckLabel: ''
  };
  resetHpVisuals(G.challenge.playerHp);
  closeAllDuelModals();
  updateDeckBadges();
  $('#duelLobby').classList.add('hidden');
  $('#arenaBoard').classList.add('hidden');
  renderChallengeRoster();
  const s = $('#scr6');
  s.classList.remove('gone'); s.classList.add('live');
  openOverlay('#scribeChallengeOverlay');
  whoosh(.08); tap();
  playMusicScene('lobby');
}

export function openStoryFreeDuel(oppId, meta = {}, onWin, onAbort){
  duelGen++;
  G.modeConfig = DEFAULT_MODE_CONFIG();
  G.challenge = DEFAULT_CHALLENGE_STATE();
  G.tutorial = { active: false, step: 0, onWin: null, onAbort: null };
  G.storyDuel = {
    active: true,
    oppId,
    pauseSub: meta.pauseSub || '',
    winTitle: meta.winTitle || '',
    winDesc: meta.winDesc || '',
    winBtnLabel: meta.winBtnLabel || '',
    onWin: typeof onWin === 'function' ? onWin : null,
    onAbort: typeof onAbort === 'function' ? onAbort : null
  };
  const s = $('#scr6');
  s.classList.remove('gone'); s.classList.add('live');
  startMatchWithOpponent(oppId, { keepStoryDuel: true });
}

export function openStoryTutorialDuel(onWin, onAbort){
  duelGen++;
  G.modeConfig = DEFAULT_MODE_CONFIG();
  G.challenge = DEFAULT_CHALLENGE_STATE();
  G.storyDuel = { active: false, oppId: null, pauseSub: '', winTitle: '', winDesc: '', winBtnLabel: '', onWin: null, onAbort: null };
  G.tutorial = {
    active: true,
    step: 0,
    onWin: typeof onWin === 'function' ? onWin : null,
    onAbort: typeof onAbort === 'function' ? onAbort : null
  };
  G.opponent = NARU_TUTORIAL_OPP;
  G.inLobby = false;
  G.busyCombat = false;
  G.paused = false;
  G.targetMode = null;
  G.selectedAttackerSlot = null;
  G.fieldSeal = null;
  G.arenaEvent = DEFAULT_ARENA_EVENT_STATE();
  hideArenaEventToast();

  G.player = makeSideState('Yori (Scribe)', TUT_PLAYER_DECK, true);
  G.player.hand = TUT_PLAYER_HAND.map(createCardInstance);
  G.enemy = makeSideState(NARU_TUTORIAL_OPP.nom, [], true);
  G.enemy.hand = NARU_TUTORIAL_OPP.deck.map(createCardInstance);

  G.turn = 1;
  G.activeSide = 'player';
  G.firstTurnMatch = true;
  G.shifumiAnimating = false;
  G.phase = 'DRAW_CHOICE';

  closeAllDuelModals();
  $('#duelLobby').classList.add('hidden');
  $('#arenaBoard').classList.remove('hidden');
  const s = $('#scr6');
  s.classList.remove('gone'); s.classList.add('live');
  syncArenaFxSize();
  resetHpVisuals(PV_JOUEUR);

  $('#pauseOppSub').textContent = 'Chapitre 1 — Entraînement contre Naru';
  renderAll();
  openDrawChoice();
  whoosh(.08);
  playMusicScene('duel');
}

export function closeDuel(suppressMenuMusic = false){
  duelGen++;
  const abortCb = G.tutorial.active
    ? G.tutorial.onAbort
    : (G.storyDuel.active ? G.storyDuel.onAbort : null);
  G.busyCombat = false;
  G.paused = false;
  G.arenaEvent = DEFAULT_ARENA_EVENT_STATE();
  G.modeConfig = DEFAULT_MODE_CONFIG();
  G.challenge = DEFAULT_CHALLENGE_STATE();
  G.tutorial = { active: false, step: 0, onWin: null, onAbort: null };
  G.storyDuel = { active: false, oppId: null, pauseSub: '', winTitle: '', winDesc: '', winBtnLabel: '', onWin: null, onAbort: null };
  hideArenaEventToast();
  $('#naruTutorialBubble')?.classList.add('hidden');
  resetHpVisuals();
  closeAllDuelModals();
  const s = $('#scr6');
  s.classList.add('gone'); s.classList.remove('live');
  tap();
  if(!suppressMenuMusic){
    if(abortCb) abortCb();
    else playMusicScene('menu');
  }
}

export function isDuelOpen(){ return !$('#scr6').classList.contains('gone'); }

export function handleDuelEscape(){
  if($('#deckPreviewOverlay')?.classList.contains('open')){
    closeDeckPreviewModal();
    return;
  }
  if($('#deckBuilderOverlay')?.classList.contains('open')){
    closeDeckBuilder();
    return;
  }
  if($('#scribeChallengeOverlay')?.classList.contains('open')){
    closeOverlay('#scribeChallengeOverlay');
    closeDuel();
    return;
  }
  if(G.inLobby){
    if($('#oppDetailOverlay').classList.contains('open')){ closeOpponentDetail(); tap(); return; }
    closeDuel();
    return;
  }
  if($('#duelResultOverlay').classList.contains('open')) return;
  if($('#duelPauseOverlay').classList.contains('open')){
    if(G.pendingConfirmAction) cancelConfirmation();
    else { closePauseOverlay(); tap(); }
    return;
  }
  if($('#duelInspector').classList.contains('visible')){ closeInspector(); tap(); return; }
  if($('#cardActionOverlay').classList.contains('open')){ closeOverlay('#cardActionOverlay'); tap(); return; }
  if($('#graveyardOverlay').classList.contains('open') && !$('#gyCloseBtn').classList.contains('hidden')){
    closeOverlay('#graveyardOverlay'); tap(); return;
  }
  if(G.targetMode && (G.targetMode.kind === 'summon_front' || G.targetMode.kind === 'set_back' || G.targetMode.kind === 'ascension_sacrifice')){
    G.targetMode = null; renderAll(); setBanner('Action annulée.'); tap(); return;
  }
  openPauseMenu();
}
