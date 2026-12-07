/* ============================================================
   duel.js — Moteur de Duel YORI (10 adversaires, portraits combat,
   Shifumi rythmé, arène pleine largeur, règle 1er tour, prévisu combat)
   Pierre Valdeze × Qwen Studio
   ============================================================ */
import { tap, whoosh, bell, cardSummon, hitImpact, fanfare, shifumiBeat } from './audio.js';
import {
  AFFINITES, FAMILLES, RARETES, CATS, PV_JOUEUR, ANCRE_MAX,
  MULT_FORT, MULT_FAIBLE, getCardById, buildCarte
} from './cards.js';
import { svgIcon, SVG_PORTRAITS } from './icons.js';
import { STARTER_DECK_IDS, OPPONENTS, getOpponentById } from './opponents.js';
import { spawnArenaImpact, syncArenaFxSize } from './particles.js';

const $ = s => document.querySelector(s);

const INK_START = 3;
const INK_GAIN = 2;
const HAND_START = 4;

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
  master:   'Maîtrise toutes les familles et déploie des cartes légendaires redoutables.'
};

/* ---------- état global du duel ---------- */
let uidSeq = 1;
let duelGen = 0; // incrémenté à chaque reset/sortie pour invalider les timers

const G = {
  inLobby: true,
  opponent: OPPONENTS[0],
  detailOppId: null,
  phase: 'LOBBY', // LOBBY | SHIFUMI | DRAW_CHOICE | MAIN | COMBAT | AI_TURN | GAME_OVER
  activeSide: 'player',
  turn: 1,
  firstTurnMatch: true, // Seul le tout premier tour du 1er joueur interdit l'attaque
  shifumiAnimating: false,
  paused: false,
  targetMode: null,
  selectedAttackerSlot: null,
  pendingConfirmAction: null,
  player: null,
  enemy: null
};

function makeSideState(nom, deckIds){
  return {
    nom,
    hp: PV_JOUEUR,
    ink: INK_START,
    nextTurnBonusInk: 0,
    deck: shuffle(deckIds.map(createCardInstance)),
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
    faceDown: false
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

/* ---------- rendu portrait adversaire (image ou SVG) ---------- */
function renderOpponentPortrait(opp){
  if(opp.portraitType === 'image'){
    return `<img src="${opp.portrait}" alt="${opp.nom}" referrerpolicy="no-referrer" loading="lazy"><span class="opp-portrait-fallback hidden">${opp.kanji}</span>`;
  }
  return SVG_PORTRAITS[opp.portrait] || `<span class="opp-portrait-fallback">${opp.kanji}</span>`;
}

function bindPortraitFallback(container){
  const img = container?.querySelector('img');
  if(!img) return;
  img.addEventListener('error', () => {
    img.classList.add('hidden');
    img.nextElementSibling?.classList.remove('hidden');
  }, { once:true });
}

/* ---------- calculs de règles ---------- */
function getEffectiveCost(sideKey, card){
  const side = G[sideKey];
  const hasPhi = side.front.some(m => m && m.effet?.type === 'harmonie_dor');
  return hasPhi ? Math.max(1, card.cout - 1) : card.cout;
}

function getEffectiveAtk(sideKey, slotIdx){
  const side = G[sideKey];
  const inst = side.front[slotIdx];
  if(!inst) return 0;
  let atk = inst.currentAtk + inst.tempAtkBonus;

  if(inst.effet?.type === 'charge_bonus' && inst.summonedTurn === G.turn){
    atk += 250;
  }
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
  return Math.max(0, atk);
}

function isMonsterReadyToAttack(inst){
  if(!inst || inst.posture !== 'atk') return false;
  // Règle révisée : au tout début du duel (1er tour du 1er joueur),
  // aucun monstre ne peut attaquer tant que l'adversaire n'a pas encore joué.
  if(G.firstTurnMatch) return false;
  const maxAtk = inst.doubleAttack ? 2 : 1;
  return inst.attackedCount < maxAtk;
}

function hasAnyReadyAttacker(sideKey){
  return G[sideKey].front.some(isMonsterReadyToAttack);
}

function getAffinityResult(attAff, defAff){
  if(AFFINITES[attAff]?.bat === defAff) return { mult: MULT_FORT, tag: 'crit' };
  if(AFFINITES[defAff]?.bat === attAff) return { mult: MULT_FAIBLE, tag: 'weak' };
  return { mult: 1, tag: 'normal' };
}

function isImmuneToSpell(targetMonster, spellCard){
  return targetMonster.effet?.type === 'colosse_romain' && spellCard.cout <= 2;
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
    frame.className = 'opp-frame';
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

  const portraitBox = $('#oppDetailPortrait');
  portraitBox.innerHTML = renderOpponentPortrait(opp);
  bindPortraitFallback(portraitBox);

  $('#oppDetailKanji').textContent = opp.kanji;
  $('#oppDetailDiff').textContent = opp.difficulte;
  $('#oppDetailName').textContent = opp.nom;
  $('#oppDetailTitle').textContent = opp.titre;
  $('#oppDetailSpec').textContent = 'Spécialité : ' + opp.specialite;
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
  G.phase = 'LOBBY';
  G.targetMode = null;
  G.selectedAttackerSlot = null;
  closeAllDuelModals();
  $('#arenaBoard').classList.add('hidden');
  $('#duelLobby').classList.remove('hidden');
}

/* ---------- rendu complet du plateau ---------- */
function renderFieldCardNode(inst, sideKey, idx){
  const cardView = buildCarte(inst);
  const atk = getEffectiveAtk(sideKey, idx);
  const atkEl = cardView.querySelector('.c-atk b');
  const defEl = cardView.querySelector('.c-def b');
  if(atkEl) atkEl.textContent = atk;
  if(defEl) defEl.textContent = inst.currentDef;
  return cardView;
}

function buildCombatPreviewEl(attSideKey, attSlot, defSideKey, defSlot, defInst){
  const att = G[attSideKey].front[attSlot];
  if(!att || !defInst) return null;

  const baseAtk = getEffectiveAtk(attSideKey, attSlot);
  const { mult } = getAffinityResult(att.affinite, defInst.affinite);
  const attPow = Math.round(baseAtk * mult);
  const defVal = defInst.posture === 'atk'
    ? getEffectiveAtk(defSideKey, defSlot)
    : defInst.currentDef;

  let cls = 'win';
  let resTxt = defInst.posture === 'atk' ? 'VAINCU' : 'BRISÉ';
  if(defInst.shielded){
    cls = 'neutral';
    resTxt = 'DÉVIÉ';
  } else if(attPow === defVal){
    cls = 'tie';
    resTxt = defInst.posture === 'atk' ? 'ÉGALITÉ' : 'BLOQUÉ';
  } else if(attPow < defVal){
    cls = 'lose';
    resTxt = 'DÉFAITE';
  }

  const multTag = mult === MULT_FORT ? ' (×1.5)' : (mult === MULT_FAIBLE ? ' (×0.75)' : '');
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

    row.appendChild(slot);
  });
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
    av.innerHTML = renderOpponentPortrait(G.opponent);
    bindPortraitFallback(av);
  }
  $('#enemyName').textContent = G.opponent.nom;
  $('#enemySpecLabel').textContent = 'Encre';

  $('#enemyHpBar').style.width  = Math.max(0, G.enemy.hp / PV_JOUEUR * 100) + '%';
  $('#playerHpBar').style.width = Math.max(0, G.player.hp / PV_JOUEUR * 100) + '%';
  $('#enemyHpTxt').innerHTML  = Math.max(0, G.enemy.hp)  + ' <em>/ ' + PV_JOUEUR + ' PV</em>';
  $('#playerHpTxt').innerHTML = Math.max(0, G.player.hp) + ' <em>/ ' + PV_JOUEUR + ' PV</em>';

  renderInkRow('#enemyInk', '#enemyInkCount', G.enemy.ink);
  renderInkRow('#playerInk', '#playerInkCount', G.player.ink);

  $('#enemyDeckCount').textContent = G.enemy.deck.length;
  $('#playerDeckCount').textContent = G.player.deck.length;
  $('#enemyGyCount').textContent = G.enemy.graveyard.length;
  $('#playerGyCount').textContent = G.player.graveyard.length;

  const canDirect = G.phase === 'COMBAT' && G.selectedAttackerSlot !== null && G.enemy.front.every(m => m === null);
  $('#enemyTargetZone').classList.toggle('direct-target', canDirect);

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

/* ---------- Shifumi d'ouverture rythmé (3 temps) ---------- */
function startMatchWithOpponent(oppId){
  closeOpponentDetail();
  G.opponent = getOpponentById(oppId);
  G.inLobby = false;
  duelGen++;
  G.paused = false;
  G.targetMode = null;
  G.selectedAttackerSlot = null;

  G.player = makeSideState('Vous (Scribe)', STARTER_DECK_IDS);
  G.enemy = makeSideState(G.opponent.nom, G.opponent.deck);
  G.turn = 1;
  G.firstTurnMatch = true;
  G.shifumiAnimating = false;
  G.phase = 'SHIFUMI';

  $('#duelLobby').classList.add('hidden');
  $('#arenaBoard').classList.remove('hidden');
  syncArenaFxSize();

  $('#pauseOppSub').textContent = `Duel en cours — ${G.opponent.nom}`;
  renderAll();
  setBanner(`Shifumi d’ouverture contre ${G.opponent.nom}…`);
  openShifumi();
  whoosh(.08);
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
  cardSummon();

  if(G.activeSide === 'player'){
    startPlayerTurn();
  } else {
    startEnemyTurn();
  }
}

/* ---------- Déroulement des tours ---------- */
function startPlayerTurn(){
  if(G.phase === 'GAME_OVER') return;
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

  if(G.player.nextTurnBonusInk > 0){
    G.player.ink = Math.min(ANCRE_MAX, G.player.ink + G.player.nextTurnBonusInk);
    G.player.nextTurnBonusInk = 0;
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

  [ [c1, c2], [c2, c1] ].forEach(([picked, returned]) => {
    const wrap = document.createElement('button');
    wrap.type = 'button';
    wrap.className = 'draw-pick';
    wrap.appendChild(buildCarte(picked));
    const lbl = document.createElement('span');
    lbl.className = 'draw-pick-label';
    lbl.textContent = picked.nom;
    wrap.appendChild(lbl);

    wrap.addEventListener('click', () => {
      G.player.hand.push(picked);
      G.player.deck.push(returned);
      G.player.deck = shuffle(G.player.deck);
      closeOverlay('#drawChoiceOverlay');
      cardSummon();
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
  if(!hasAnyReadyAttacker('player')){
    setBanner(G.firstTurnMatch
      ? 'Au tout premier tour, aucune attaque n’est autorisée.'
      : 'Aucun monstre prêt à attaquer ce tour.');
    return;
  }
  G.targetMode = null;
  G.selectedAttackerSlot = null;
  G.phase = 'COMBAT';
  renderAll();
  setBanner('Mode Combat — Touchez un monstre prêt pour attaquer !');
  tap();
}

function endPlayerTurn(){
  if(G.activeSide !== 'player' || (G.phase !== 'MAIN' && G.phase !== 'COMBAT')) return;
  G.targetMode = null;
  G.selectedAttackerSlot = null;
  // Une fois le 1er tour du match écoulé, les invocations peuvent attaquer immédiatement !
  G.firstTurnMatch = false;
  G.player.ink = Math.min(ANCRE_MAX, G.player.ink + INK_GAIN);
  tap();
  startEnemyTurn();
}

/* ---------- Actions du joueur sur les cartes ---------- */
function onHandCardClick(handIdx){
  if(G.activeSide !== 'player' || G.phase !== 'MAIN' || G.targetMode) return;
  const inst = G.player.hand[handIdx];
  if(!inst) return;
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
      closeOverlay('#cardActionOverlay');
      beginSummonTarget(handIdx, 'atk');
    });
    const defBtn = mkActionBtn(`${svgIcon('def')}<span>Invoquer en Défense (${effCost} Encre${effCost > 1 ? 's' : ''})</span>`, '', !canAfford || !hasFront, () => {
      closeOverlay('#cardActionOverlay');
      beginSummonTarget(handIdx, 'def');
    });
    btns.appendChild(atkBtn);
    btns.appendChild(defBtn);
  } else {
    const isTrapOnly = inst.effet?.type === 'piege_annule' || inst.effet?.type === 'contre_magie';
    const hasBack = G.player.back.some(s => s === null);
    if(!isTrapOnly){
      const canCastNow = canAfford && canCastSpell('player', inst);
      const castBtn = mkActionBtn(`${svgIcon('power')}<span>Lancer depuis la main (${effCost} Encre${effCost > 1 ? 's' : ''})</span>`, 'primary', !canCastNow, () => {
        closeOverlay('#cardActionOverlay');
        castSpellFromHand(handIdx);
      });
      btns.appendChild(castBtn);
    }
    const setBtn = mkActionBtn(`${svgIcon('trap')}<span>Poser face cachée (${effCost} Encre${effCost > 1 ? 's' : ''})</span>`, isTrapOnly ? 'primary' : '', !canAfford || !hasBack, () => {
      closeOverlay('#cardActionOverlay');
      beginSetBackTarget(handIdx);
    });
    btns.appendChild(setBtn);
  }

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

async function summonMonster(sideKey, handIdx, slotIdx, posture){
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
  spawnArenaImpact(slotEl, AFF_STYLE[inst.affinite].color, 14);
  setBanner(`${side.nom} invoque ${inst.nom} en ${posture === 'atk' ? 'Attaque' : 'Défense'} !`);

  await resolveOnSummonEffect(sideKey, slotIdx, inst);
  checkGameOver();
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
  const inst = G[sideKey].front[idx];

  if(G.targetMode?.kind === 'summon_front' && sideKey === 'player' && !inst){
    summonMonster('player', G.targetMode.handIdx, idx, G.targetMode.posture);
    return;
  }

  if(G.targetMode && isSlotValidTarget(sideKey, false, idx, inst)){
    const mode = G.targetMode;
    G.targetMode = null;
    applyTargetedSpellEffect(mode, sideKey, idx);
    return;
  }

  if(G.activeSide === 'player' && G.phase === 'COMBAT'){
    if(sideKey === 'player' && inst){
      if(!isMonsterReadyToAttack(inst)){
        setBanner(G.firstTurnMatch
          ? 'Au 1er tour du match, ce monstre ne peut pas encore attaquer.'
          : 'Ce monstre ne peut pas attaquer maintenant.');
        inspectCard(inst);
        return;
      }
      G.selectedAttackerSlot = (G.selectedAttackerSlot === idx) ? null : idx;
      renderAll();
      if(G.selectedAttackerSlot !== null){
        const hasEnemy = G.enemy.front.some(m => m !== null);
        setBanner(hasEnemy
          ? `Attaquant : ${inst.nom} (${getEffectiveAtk('player', idx)} ATK) — Touchez un monstre adverse !`
          : `Terrain adverse vide — Touchez ${G.opponent.nom} pour attaquer directement !`);
      } else {
        setBanner('Mode Combat — Touchez un monstre prêt pour attaquer !');
      }
      tap();
      return;
    }

    if(sideKey === 'enemy' && inst && G.selectedAttackerSlot !== null){
      const attSlot = G.selectedAttackerSlot;
      G.selectedAttackerSlot = null;
      executeAttack('player', attSlot, 'enemy', idx);
      return;
    }
  }

  if(G.activeSide === 'player' && G.phase === 'MAIN' && sideKey === 'player' && inst && !G.targetMode){
    const canToggle = inst.summonedTurn < G.turn && inst.toggledTurn < G.turn;
    const preview = $('#actionCardPreview');
    preview.innerHTML = '';
    preview.appendChild(renderFieldCardNode(inst, 'player', idx));
    $('#actionCardName').textContent = `${inst.symbole} • ${inst.nom}`;
    $('#actionCardInfo').textContent = `Posture : ${inst.posture === 'atk' ? 'Attaque' : 'Défense'} · ${getEffectiveAtk('player', idx)} ATK / ${inst.currentDef} DEF`;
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
  const inst = G[sideKey].back[idx];
  if(G.targetMode?.kind === 'set_back' && sideKey === 'player' && !inst){
    setBackCard('player', G.targetMode.handIdx, idx);
    return;
  }
  if(!inst) return;

  if(sideKey === 'enemy'){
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

  const t = card.effet?.type;
  if(t === 'boost_force') return side.front.some(m => m && m.affinite === 'force');
  if(t === 'double_frappe') return side.front.some(m => m && m.affinite === 'vitesse');
  if(t === 'buff_pi' || t === 'bouclier_tour') return side.front.some(m => m !== null);
  if(t === 'degats_monstre') return opp.front.some(m => m !== null);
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

async function executeSpellEffect(sideKey, inst){
  const side = G[sideKey];
  const oppKey = sideKey === 'player' ? 'enemy' : 'player';
  const opp = G[oppKey];
  const t = inst.effet?.type;

  if(sideKey === 'player'){
    if(t === 'boost_force' || t === 'double_frappe' || t === 'buff_pi' || t === 'bouclier_tour'){
      side.graveyard.push(inst);
      const reqAff = t === 'boost_force' ? 'force' : (t === 'double_frappe' ? 'vitesse' : null);
      const valid = side.front.map((m, i) => (m && (!reqAff || m.affinite === reqAff)) ? i : -1).filter(i => i >= 0);
      if(valid.length === 1){
        applyTargetedSpellEffect({ kind:'spell_ally_monster', card:inst, sideKey }, 'player', valid[0]);
        return;
      }
      G.targetMode = { kind:'spell_ally_monster', card:inst, sideKey, reqAff };
      renderAll();
      setBanner(`${inst.nom} — Touchez le monstre allié à renforcer.`, false);
      return;
    }
    if(t === 'degats_monstre'){
      side.graveyard.push(inst);
      const valid = opp.front.map((m, i) => m ? i : -1).filter(i => i >= 0);
      if(valid.length === 1){
        applyTargetedSpellEffect({ kind:'spell_enemy_monster', card:inst, sideKey }, 'enemy', valid[0]);
        return;
      }
      G.targetMode = { kind:'spell_enemy_monster', card:inst, sideKey };
      renderAll();
      setBanner(`${inst.nom} — Touchez le monstre adverse à frapper.`, false);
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
    side.hp = Math.min(PV_JOUEUR, side.hp + 500);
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
    ['player', 'enemy'].forEach(sk => {
      let bestIdx = -1, bestAtk = -1;
      G[sk].front.forEach((m, i) => {
        if(!m) return;
        const a = getEffectiveAtk(sk, i);
        if(a > bestAtk){ bestAtk = a; bestIdx = i; }
      });
      if(bestIdx !== -1){
        const el = getSlotEl(sk, 'front', bestIdx);
        spawnArenaImpact(el, '#f87171', 30);
        spawnFloatingPopup(el, 'DÉTRUIT', 'dmg-popup crit');
        const dead = G[sk].front[bestIdx];
        G[sk].front[bestIdx] = null;
        G[sk].graveyard.push(dead);
      }
    });
    triggerShake(true);
    hitImpact(true);
    setBanner(`${inst.nom} anéantit le monstre le plus puissant de chaque camp !`);
  }

  renderAll();
  checkGameOver();
}

function applyTargetedSpellEffect(mode, targetSideKey, idx){
  const inst = mode.card;
  const target = G[targetSideKey].front[idx];
  if(!target){ renderAll(); return; }
  const slotEl = getSlotEl(targetSideKey, 'front', idx);
  const t = inst.effet?.type;

  if(t === 'boost_force'){
    target.tempAtkBonus += 400;
    spawnArenaImpact(slotEl, '#f87171', 20);
    spawnFloatingPopup(slotEl, '+400 ATK', 'dmg-popup heal');
    cardSummon();
    setBanner(`${inst.nom} donne +400 ATK à ${target.nom} pour ce tour.`);
  } else if(t === 'buff_pi'){
    target.currentAtk += 314;
    spawnArenaImpact(slotEl, '#34d399', 22);
    spawnFloatingPopup(slotEl, '+314 ATK', 'dmg-popup heal');
    cardSummon();
    setBanner(`${inst.nom} grave +314 ATK sur ${target.nom}.`);
  } else if(t === 'double_frappe'){
    target.tempAtkBonus += 400;
    target.doubleAttack = true;
    spawnArenaImpact(slotEl, '#60a5fa', 24);
    spawnFloatingPopup(slotEl, '2× FRAPPE !', 'crit-callout crit');
    cardSummon();
    setBanner(`${target.nom} gagne +400 ATK et peut attaquer deux fois !`);
  } else if(t === 'bouclier_tour'){
    target.shielded = true;
    spawnArenaImpact(slotEl, '#7dd3fc', 20);
    spawnFloatingPopup(slotEl, 'BOUCLIER θ', 'dmg-popup heal');
    cardSummon();
    setBanner(`${target.nom} est protégé contre la prochaine attaque.`);
  } else if(t === 'degats_monstre'){
    if(isImmuneToSpell(target, inst)){
      spawnFloatingPopup(slotEl, 'IMMUNISÉ', 'crit-callout weak');
      setBanner(`${target.nom} est immunisé aux magies de coût ≤ 2 !`);
    } else {
      target.currentAtk = Math.max(0, target.currentAtk - 500);
      target.currentDef = Math.max(0, target.currentDef - 500);
      slotEl?.classList.add('hit-flash');
      spawnArenaImpact(slotEl, '#60a5fa', 24);
      spawnFloatingPopup(slotEl, '-500', 'dmg-popup');
      triggerShake(false);
      hitImpact(false);
      if(target.currentAtk <= 0 || (target.posture === 'def' && target.currentDef <= 0)){
        G[targetSideKey].front[idx] = null;
        G[targetSideKey].graveyard.push(target);
        setBanner(`${inst.nom} détruit ${target.nom} !`);
      } else {
        setBanner(`${inst.nom} inflige 500 dégâts à ${target.nom}.`);
      }
    }
  } else if(t === 'souffle_celeste'){
    G[targetSideKey].front[idx] = null;
    G[targetSideKey].graveyard.push(target);
    spawnArenaImpact(slotEl, '#fbbf24', 34);
    spawnFloatingPopup(slotEl, 'ANÉANTI !', 'dmg-popup crit');
    triggerShake(true);
    hitImpact(true);
    setBanner(`Le Dragon Céleste pulvérise ${target.nom} !`);
  }

  renderAll();
  checkGameOver();
}

async function resolveOnSummonEffect(sideKey, slotIdx, inst){
  const side = G[sideKey];
  const oppKey = sideKey === 'player' ? 'enemy' : 'player';
  const opp = G[oppKey];
  const t = inst.effet?.type;
  if(!t) return;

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
    const hasEnemyForce = opp.front.some(m => m && m.affinite === 'force');
    const dmg = hasEnemyForce ? 300 : 500;
    opp.hp = Math.max(0, opp.hp - dmg);
    const av = getAvatarTargetEl(oppKey);
    spawnArenaImpact(av, '#f87171', 26);
    spawnFloatingPopup(av, `-${dmg}`, 'dmg-popup crit');
    triggerShake(false);
    hitImpact(false);
    setBanner(`炎 brûle ${opp.nom} pour ${dmg} dégâts directs !`);
    renderAll();
  } else if(t === 'souffle_celeste'){
    const valid = opp.front.map((m, i) => (m && getEffectiveAtk(oppKey, i) <= 1800) ? i : -1).filter(i => i >= 0);
    if(!valid.length) return;
    if(sideKey === 'player'){
      if(valid.length === 1){
        applyTargetedSpellEffect({ kind:'spell_enemy_monster', card:inst, sideKey:'player' }, 'enemy', valid[0]);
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
      applyTargetedSpellEffect({ kind:'spell_enemy_monster', card:inst, sideKey:'enemy' }, 'player', best);
    }
  } else if(t === 'onde_delta'){
    let hitAny = false;
    opp.front.forEach((m, i) => {
      if(!m || m.affinite !== 'strategie') return;
      hitAny = true;
      m.currentAtk = Math.max(0, m.currentAtk - 400);
      m.currentDef = Math.max(0, m.currentDef - 400);
      const el = getSlotEl(oppKey, 'front', i);
      spawnArenaImpact(el, '#f87171', 20);
      spawnFloatingPopup(el, '-400', 'dmg-popup');
      if(m.currentAtk <= 0){
        opp.front[i] = null;
        opp.graveyard.push(m);
      }
    });
    if(hitAny){
      triggerShake(false);
      hitImpact(true);
      setBanner('Δ frappe tous les monstres Stratégie adverses (-400) !');
      renderAll();
    }
  }
}

/* ---------- Résolution des combats & impacts ---------- */
async function executeAttack(attSideKey, attSlot, defSideKey, defSlot /* null = direct */){
  const attSide = G[attSideKey];
  const defSide = G[defSideKey];
  const att = attSide.front[attSlot];
  if(!att || !isMonsterReadyToAttack(att)) return;

  att.attackedCount += 1;

  const trapIdx = defSide.back.findIndex(c => c && c.effet?.type === 'piege_annule');
  if(trapIdx !== -1){
    const trap = defSide.back[trapIdx];
    defSide.back[trapIdx] = null;
    defSide.graveyard.push(trap);
    if(defSide.deck.length) defSide.hand.push(defSide.deck.pop());

    const trapEl = getSlotEl(defSideKey, 'back', trapIdx);
    spawnArenaImpact(trapEl, '#34d399', 26);
    spawnFloatingPopup(trapEl, 'ATTAQUE ANNULÉE !', 'crit-callout crit');
    triggerShake(false);
    hitImpact(true);
    setBanner(`${defSide.nom} révèle ${trap.nom} : attaque annulée et 1 carte piochée !`);
    renderAll();
    await sleep(600);
    return;
  }

  const def = defSlot !== null ? defSide.front[defSlot] : null;
  if(def && def.shielded){
    def.shielded = false;
    const defEl = getSlotEl(defSideKey, 'front', defSlot);
    spawnArenaImpact(defEl, '#7dd3fc', 22);
    spawnFloatingPopup(defEl, 'DÉVIÉ (θ)', 'crit-callout weak');
    cardSummon();
    setBanner(`${def.nom} dévie l’attaque grâce à L’Angle Parfait !`);
    renderAll();
    await sleep(450);
    return;
  }

  const attEl = getSlotEl(attSideKey, 'front', attSlot);
  if(attEl){
    attEl.classList.add(attSideKey === 'player' ? 'lunge-up' : 'lunge-down');
  }
  await sleep(160);

  const baseAtk = getEffectiveAtk(attSideKey, attSlot);

  if(defSlot === null){
    defSide.hp = Math.max(0, defSide.hp - baseAtk);
    const avEl = getAvatarTargetEl(defSideKey);
    triggerShake(true);
    hitImpact(true);
    spawnArenaImpact(avEl, '#fbbf24', 34);
    spawnFloatingPopup(avEl, `-${baseAtk}`, 'dmg-popup crit');
    setBanner(`${att.nom} attaque ${defSide.nom} directement : -${baseAtk} PV !`);
    renderAll();
    checkGameOver();
    return;
  }

  if(!def){ renderAll(); return; }

  const { mult, tag } = getAffinityResult(att.affinite, def.affinite);
  const attPow = Math.round(baseAtk * mult);
  const isCrit = tag === 'crit';
  const defEl = getSlotEl(defSideKey, 'front', defSlot);

  defEl?.classList.add('hit-flash');
  triggerShake(isCrit);
  hitImpact(isCrit);
  spawnArenaImpact(defEl, isCrit ? '#fbbf24' : AFF_STYLE[att.affinite].color, isCrit ? 36 : 22);

  if(tag === 'crit'){
    spawnFloatingPopup(defEl, 'CRITIQUE ×1.5 !', 'crit-callout crit');
  } else if(tag === 'weak'){
    spawnFloatingPopup(defEl, 'RÉSISTÉ ×0.75', 'crit-callout weak');
  }

  if(def.posture === 'atk'){
    const defPow = getEffectiveAtk(defSideKey, defSlot);
    if(attPow > defPow){
      const surplus = attPow - defPow;
      defSide.front[defSlot] = null;
      defSide.graveyard.push(def);
      defSide.hp = Math.max(0, defSide.hp - surplus);

      spawnFloatingPopup(defEl, `-${attPow}`, isCrit ? 'dmg-popup crit' : 'dmg-popup');
      if(surplus > 0){
        setTimeout(() => spawnFloatingPopup(getAvatarTargetEl(defSideKey), `-${surplus} PV`, 'dmg-popup crit'), 140);
      }
      setBanner(`${att.nom} (${attPow}) détruit ${def.nom} (${defPow}) · Surplus : -${surplus} PV !`);
    } else if(attPow === defPow){
      attSide.front[attSlot] = null;
      defSide.front[defSlot] = null;
      attSide.graveyard.push(att);
      defSide.graveyard.push(def);
      spawnFloatingPopup(defEl, 'ÉGALITÉ', 'dmg-popup');
      setBanner(`Choc égal (${attPow}) : les deux monstres sont détruits !`);
    } else {
      const recoil = defPow - attPow;
      attSide.front[attSlot] = null;
      attSide.graveyard.push(att);
      attSide.hp = Math.max(0, attSide.hp - recoil);
      spawnFloatingPopup(attEl, `-${recoil} PV`, 'dmg-popup');
      setBanner(`${def.nom} (${defPow}) repousse et détruit ${att.nom} (${attPow}) · -${recoil} PV !`);
    }
  } else {
    const defVal = def.currentDef;
    if(attPow > defVal){
      defSide.front[defSlot] = null;
      defSide.graveyard.push(def);
      const piercing = att.effet?.type === 'percant' ? (attPow - defVal) : 0;
      if(piercing > 0){
        defSide.hp = Math.max(0, defSide.hp - piercing);
        setTimeout(() => spawnFloatingPopup(getAvatarTargetEl(defSideKey), `-${piercing} PV`, 'dmg-popup crit'), 140);
      }
      spawnFloatingPopup(defEl, `-${attPow}`, isCrit ? 'dmg-popup crit' : 'dmg-popup');
      setBanner(piercing > 0
        ? `${att.nom} perce la défense de ${def.nom} : -${piercing} PV !`
        : `${att.nom} (${attPow}) brise la défense de ${def.nom} (${defVal} DEF) !`);
    } else if(attPow === defVal){
      spawnFloatingPopup(defEl, 'BLOQUÉ', 'crit-callout weak');
      setBanner(`${def.nom} (${defVal} DEF) résiste à l’assaut !`);
    } else {
      const recoil = defVal - attPow;
      attSide.hp = Math.max(0, attSide.hp - recoil);
      spawnFloatingPopup(attEl, `-${recoil} PV`, 'dmg-popup');
      setBanner(`${def.nom} (${defVal} DEF) repousse ${att.nom} · Contrecoup -${recoil} PV !`);
    }
  }

  renderAll();
  checkGameOver();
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

  if(G.enemy.nextTurnBonusInk > 0){
    G.enemy.ink = Math.min(ANCRE_MAX, G.enemy.ink + G.enemy.nextTurnBonusInk);
    G.enemy.nextTurnBonusInk = 0;
  }

  renderAll();
  setBanner(`${G.opponent.nom} réfléchit…`);
  if(!(await waitPaused(650, gen))) return;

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
  if(!(await waitPaused(550, gen))) return;

  for(let step = 0; step < 5; step++){
    if(G.phase === 'GAME_OVER') return;
    const action = pickBestAiMainAction();
    if(!action) break;

    if(action.kind === 'summon'){
      await summonMonster('enemy', action.handIdx, action.slotIdx, action.posture);
    } else if(action.kind === 'set'){
      setBackCard('enemy', action.handIdx, action.slotIdx);
    } else if(action.kind === 'spell'){
      const inst = G.enemy.hand[action.handIdx];
      const cost = getEffectiveCost('enemy', inst);
      G.enemy.ink -= cost;
      G.enemy.hand.splice(action.handIdx, 1);
      if(await checkEnemyCounterSpell('enemy', inst)){
        G.enemy.graveyard.push(inst);
        renderAll();
      } else if(action.targetSide){
        G.enemy.graveyard.push(inst);
        applyTargetedSpellEffect({ kind:'spell', card:inst, sideKey:'enemy' }, action.targetSide, action.targetSlot);
      } else {
        await executeSpellEffect('enemy', inst);
      }
    }
    if(G.phase === 'GAME_OVER') return;
    if(!(await waitPaused(700, gen))) return;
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
      if(!(await waitPaused(700, gen))) return;
    }
  }

  if(G.phase === 'GAME_OVER') return;
  G.firstTurnMatch = false;
  G.enemy.ink = Math.min(ANCRE_MAX, G.enemy.ink + INK_GAIN);
  G.turn += 1;
  startPlayerTurn();
}

function pickBestAiMainAction(){
  const style = G.opponent.aiStyle;
  const emptyFront = G.enemy.front.findIndex(m => m === null);
  const emptyBack = G.enemy.back.findIndex(c => c === null);
  const playerMaxAtk = Math.max(0, ...G.player.front.map((m, i) => m ? getEffectiveAtk('player', i) : 0));

  if(G.enemy.hp <= 2200){
    const hi = G.enemy.hand.findIndex(c => c.effet?.type === 'soin_pv' && getEffectiveCost('enemy', c) <= G.enemy.ink);
    if(hi !== -1) return { kind:'spell', handIdx:hi };
  }

  const infIdx = G.enemy.hand.findIndex(c => c.effet?.type === 'encre_infinie' && getEffectiveCost('enemy', c) <= G.enemy.ink);
  if(infIdx !== -1 && G.enemy.ink <= 8) return { kind:'spell', handIdx:infIdx };

  const omIdx = G.enemy.hand.findIndex(c => c.effet?.type === 'destruction_apex' && getEffectiveCost('enemy', c) <= G.enemy.ink);
  if(omIdx !== -1 && playerMaxAtk >= 1600) return { kind:'spell', handIdx:omIdx };

  const psiIdx = G.enemy.hand.findIndex(c => c.effet?.type === 'degats_monstre' && getEffectiveCost('enemy', c) <= G.enemy.ink);
  if(psiIdx !== -1){
    const tSlot = G.player.front.findIndex(m => m && !isImmuneToSpell(m, G.enemy.hand[psiIdx]));
    if(tSlot !== -1) return { kind:'spell', handIdx:psiIdx, targetSide:'player', targetSlot:tSlot };
  }

  if(emptyBack !== -1){
    const trapIdx = G.enemy.hand.findIndex(c =>
      (c.effet?.type === 'piege_annule' || c.effet?.type === 'contre_magie') &&
      getEffectiveCost('enemy', c) <= G.enemy.ink
    );
    if(trapIdx !== -1) return { kind:'set', handIdx:trapIdx, slotIdx:emptyBack };
  }

  if(emptyFront !== -1){
    let bestIdx = -1, bestScore = -1;
    G.enemy.hand.forEach((c, i) => {
      if(c.categorie !== 'monstre') return;
      if(getEffectiveCost('enemy', c) > G.enemy.ink) return;
      const sc = c.atk + (c.effet ? 250 : 0) + c.cout * 40;
      if(sc > bestScore){ bestScore = sc; bestIdx = i; }
    });
    if(bestIdx !== -1){
      const card = G.enemy.hand[bestIdx];
      const useDef = (style === 'defense' && card.def > card.atk) ||
        (card.def >= card.atk + 300 && playerMaxAtk > card.atk);
      return { kind:'summon', handIdx:bestIdx, slotIdx:emptyFront, posture: useDef ? 'def' : 'atk' };
    }
  }

  const buffIdx = G.enemy.hand.findIndex(c =>
    (c.effet?.type === 'buff_pi' || c.effet?.type === 'boost_force' || c.effet?.type === 'double_frappe') &&
    getEffectiveCost('enemy', c) <= G.enemy.ink
  );
  if(buffIdx !== -1){
    const card = G.enemy.hand[buffIdx];
    const req = card.effet.type === 'boost_force' ? 'force' : (card.effet.type === 'double_frappe' ? 'vitesse' : null);
    const allySlot = G.enemy.front.findIndex(m => m && (!req || m.affinite === req));
    if(allySlot !== -1) return { kind:'spell', handIdx:buffIdx, targetSide:'enemy', targetSlot:allySlot };
  }

  return null;
}

function pickBestAiAttackTarget(attSlot){
  if(G.player.front.every(m => m === null)) return null;

  const att = G.enemy.front[attSlot];
  const baseAtk = getEffectiveAtk('enemy', attSlot);
  let bestTarget = undefined;
  let bestScore = -9999;

  G.player.front.forEach((def, idx) => {
    if(!def) return;
    const { mult } = getAffinityResult(att.affinite, def.affinite);
    const attPow = Math.round(baseAtk * mult);
    const defVal = def.posture === 'atk' ? getEffectiveAtk('player', idx) : def.currentDef;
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
  const statsLine = c.categorie === 'monstre' ? `${c.currentAtk ?? c.atk} ATK / ${c.currentDef ?? c.def} DEF` : '';
  const fxLine = c.effet ? `Effet : ${c.effet.txt}` : 'Carte classique — Aucun effet spécial.';
  const body = [statsLine, fxLine, c.description].filter(Boolean).join('\n');

  inspect(
    `${c.symbole} • ${c.nom}`,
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

/* ---------- Fin de partie ---------- */
function checkGameOver(){
  if(G.phase === 'GAME_OVER') return;
  if(G.enemy.hp <= 0){
    endDuel(true, 'Victoire !', `Vous avez vaincu ${G.opponent.nom} au tour ${G.turn} !`);
  } else if(G.player.hp <= 0){
    endDuel(false, 'Défaite', `${G.opponent.nom} l’emporte au tour ${G.turn}.`);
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

  $('#resultKanji').textContent = win ? '勝利' : '敗北';
  $('#resultTitle').textContent = title;
  $('#resultDesc').textContent = desc;
  openOverlay('#duelResultOverlay');
  fanfare(win);
}

/* ---------- Pause & Confirmation ---------- */
const CONFIRM_ACTIONS = {
  restart: {
    title: 'Recommencer ?',
    desc: 'La partie en cours sera réinitialisée contre le même adversaire.',
    okLabel: 'Recommencer',
    danger: false,
    run: () => startMatchWithOpponent(G.opponent.id)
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
  ['#oppDetailOverlay', '#shifumiOverlay', '#drawChoiceOverlay', '#cardActionOverlay',
   '#effectChoiceOverlay', '#graveyardOverlay', '#duelPauseOverlay', '#duelResultOverlay']
    .forEach(closeOverlay);
  closeInspector();
}

/* ---------- Mise en route ---------- */
export function initDuel(){
  renderLobby();

  // Injection des icônes SVG sur les boutons Shifumi
  document.querySelectorAll('.shi-btn-ic').forEach(el => {
    const key = el.dataset.shi;
    if(SHIFUMI_META[key]) el.innerHTML = svgIcon(SHIFUMI_META[key].icon);
  });

  $('#lobbyBack').addEventListener('click', closeDuel);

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
  $('#combatModeBtn').addEventListener('click', enterCombatPhase);
  $('#endTurn').addEventListener('click', endPlayerTurn);
  $('#cancelTargetBtn').addEventListener('click', () => {
    G.targetMode = null;
    G.selectedAttackerSlot = null;
    renderAll();
    setBanner('Action annulée.');
    tap();
  });
  $('#duelInspector').addEventListener('click', closeInspector);

  /* Attaque directe sur avatar adverse */
  $('#enemyTargetZone').addEventListener('click', () => {
    if(G.phase === 'COMBAT' && G.selectedAttackerSlot !== null && G.enemy.front.every(m => m === null)){
      const attSlot = G.selectedAttackerSlot;
      G.selectedAttackerSlot = null;
      executeAttack('player', attSlot, 'enemy', null);
    }
  });

  /* Cimetières */
  $('#playerGyBtn').addEventListener('click', () => openGraveyardViewer('player'));
  $('#enemyGyBtn').addEventListener('click', () => openGraveyardViewer('enemy'));
  $('#gyCloseBtn').addEventListener('click', () => { closeOverlay('#graveyardOverlay'); tap(); });

  /* Pause & confirmation */
  $('#duelPauseBtn').addEventListener('click', openPauseMenu);
  $('#pauseResume').addEventListener('click', () => { closePauseOverlay(); tap(); });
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

  /* Résultat */
  $('#resultRestart').addEventListener('click', () => {
    closeOverlay('#duelResultOverlay');
    startMatchWithOpponent(G.opponent.id);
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
  showLobby();
  const s = $('#scr6');
  s.classList.remove('gone'); s.classList.add('live');
  whoosh(.08); tap();
}

export function closeDuel(){
  duelGen++;
  G.paused = false;
  closeAllDuelModals();
  const s = $('#scr6');
  s.classList.add('gone'); s.classList.remove('live');
  tap();
}

export function isDuelOpen(){ return !$('#scr6').classList.contains('gone'); }

export function handleDuelEscape(){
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
  if(G.targetMode && (G.targetMode.kind === 'summon_front' || G.targetMode.kind === 'set_back')){
    G.targetMode = null; renderAll(); setBanner('Action annulée.'); tap(); return;
  }
  openPauseMenu();
}
