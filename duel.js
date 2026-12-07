/* ============================================================
   duel.js — Arène de Duel (d'après la maquette mobile "Encre & Or")
   Pierre Valdeze × Qwen Studio
   Mise en place de démonstration : le moteur de duel branchera
   ses données sur ces mêmes fonctions de rendu.
   ============================================================ */
import { tap, whoosh } from './audio.js';

const $ = s => document.querySelector(s);

const PV_MAX = 3000;

const AFF = {
  force:     { nom:'Force (Rouge)',    bg:'#b91c1c', icone:'⚔️', sym:'#fecaca' },
  strategie: { nom:'Stratégie (Bleu)', bg:'#1d4ed8', icone:'👁️', sym:'#bfdbfe' },
  vitesse:   { nom:'Vitesse (Vert)',   bg:'#047857', icone:'⚡', sym:'#a7f3d0' }
};

const ENEMY  = { nom:'Maître Kage',   hp:2450, ink:4, inkMax:6, main:5 };
const JOUEUR = { nom:'Vous (Scribe)', hp:2800, ink:5, inkMax:7 };
let tour = 4;

const ENEMY_FRONT = [
  { titre:'XII • L’Horloge Astrale', cat:'Chiffre Romain', aff:'strategie', cout:4, atk:1400, def:1600, symbole:'XII', tag:'Romain', font:'mystic',
    desc:'ATK 1400 / DEF 1600 • Avantage contre la Vitesse. Réduit de 1 l’encre adverse au prochain tour.' },
  { titre:'火 • Brasier Primordial', cat:'Kanji Élémentaire', aff:'force', cout:3, atk:1750, def:900, symbole:'火', tag:'Kanji', font:'kanji',
    desc:'ATK 1750 / DEF 900 • Avantage contre la Stratégie. Inflige +300 dégâts directs si l’adversaire n’a pas de carte Force.' },
  { titre:'3 • Éclair Triple', cat:'Chiffre Arabe', aff:'vitesse', cout:2, atk:1250, def:800, symbole:'3', tag:'Chiffre', font:null,
    desc:'ATK 1250 / DEF 800 • Avantage contre la Force. Peut frapper deux fois si l’adversaire contrôle moins de 3 cartes.' },
  null
];

const ENEMY_BACK = [
  { cat:'Face Cachée (Horizontale)', affLabel:'Secret', cout:'?',
    desc:'Carte dissimulée à l’horizontale dans l’ombre. Peut s’activer en réaction à une attaque ou une invocation.' },
  null,
  { cat:'Face Cachée (Horizontale)', affLabel:'Secret', cout:'?',
    desc:'Deuxième carte posée horizontalement par l’adversaire.' },
  null
];

const PLAYER_FRONT = [
  null,
  { titre:'Σ • Somme Fulgurante', cat:'Lettre Grecque', aff:'vitesse', cout:3, atk:1500, def:1200, symbole:'Σ', tag:'Grec', font:'mystic',
    desc:'ATK 1500 / DEF 1200 • Avantage contre la Force. Peut attaquer dès le tour où elle est invoquée.' },
  { titre:'9 • Neuf Souverain', cat:'Chiffre Arabe', aff:'force', cout:4, atk:1900, def:1100, symbole:'9', tag:'Chiffre', font:null,
    desc:'ATK 1900 / DEF 1100 • Avantage contre la Stratégie. Gagne +200 ATK pour chaque autre chiffre sur le terrain.' },
  { titre:'水 • Miroir Abyssal', cat:'Kanji Élémentaire', aff:'strategie', cout:3, atk:1350, def:1700, symbole:'水', tag:'Kanji', font:'kanji',
    desc:'ATK 1350 / DEF 1700 • Avantage contre la Vitesse. Protège une carte alliée adjacente contre le premier sort ennemi.' }
];

const PLAYER_BACK = [
  null,
  { titre:'Votre Carte Posée : 影 (Ombre)', cat:'Carte Piège Posée (Horizontale)', affLabel:'Stratégie (Bleu)', cout:'2 Encres',
    desc:'Posée à l’horizontale, face cachée pour l’adversaire. S’active quand un ennemi attaque : annule l’attaque et pioche 1 carte.' },
  { titre:'Votre Carte Posée : VII (Sceau)', cat:'Carte Magie Posée (Horizontale)', affLabel:'Force (Rouge)', cout:'1 Encre',
    desc:'Posée à l’horizontale. Augmente de +400 l’ATK d’une carte Force durant la phase de combat.' },
  null
];

const MAIN = [
  { titre:'1 • Étincelle Initiale', cat:'Chiffre Arabe', aff:'vitesse', cout:1, atk:800, def:600, symbole:'1', tag:'Chiffre', font:null,
    desc:'ATK 800 / DEF 600 • Très faible coût en encre pour initier un combo.' },
  { titre:'K • Lame Cinétique', cat:'Lettre Latine', aff:'vitesse', cout:2, atk:1100, def:800, symbole:'K', tag:'Lettre', font:null,
    desc:'ATK 1100 / DEF 800 • Coût faible idéal pour une invocation rapide en début de tour.' },
  { titre:'風 • Souffle d’Émeraude', cat:'Kanji Élémentaire', aff:'vitesse', cout:3, atk:1450, def:1000, symbole:'風', tag:'Kanji', font:'kanji',
    desc:'ATK 1450 / DEF 1000 • Renvoie une carte posée adverse dans la main de son propriétaire.' },
  { titre:'IV • Quatre Piliers', cat:'Chiffre Romain', aff:'strategie', cout:4, atk:1300, def:1850, symbole:'IV', tag:'Romain', font:'mystic',
    desc:'ATK 1300 / DEF 1850 • Rempart tactique. Tant que IV est sur le terrain, vos cartes posées ne peuvent pas être ciblées.' },
  { titre:'山 • Bastion de Pierre', cat:'Kanji Élémentaire', aff:'strategie', cout:5, atk:1600, def:2100, symbole:'山', tag:'Kanji', font:'kanji',
    desc:'ATK 1600 / DEF 2100 • Utilise exactement vos 5 encres disponibles. Bloque les attaques directes.' },
  { titre:'Δ • Cataclysme Delta', cat:'Lettre Grecque', aff:'force', cout:6, atk:2400, def:1800, symbole:'Δ', tag:'Grec', font:'mystic',
    desc:'ATK 2400 / DEF 1800 • Requiert 6 Encres ! Détruit toutes les cartes de Stratégie adverses lors de son invocation.' },
  { titre:'Ω • Jugement Oméga', cat:'Lettre Grecque', aff:'force', cout:7, atk:2800, def:2500, symbole:'Ω', tag:'Grec', font:'mystic',
    desc:'ATK 2800 / DEF 2500 • Carte Ultime (7 Encres). Inflige des dégâts perçants à travers la défense ennemie.' }
];

/* ---------- fabrication des éléments ---------- */
function coutTxt(n){ return n + ' Encre' + (n > 1 ? 's' : ''); }

function fieldCard(c){
  const el = document.createElement('div');
  el.className = 'yori-card';
  el.dataset.affinity = c.aff;
  const f = c.font ? ' f-' + c.font : '';
  el.innerHTML =
    '<span class="card-cost">' + c.cout + '</span>' +
    '<span class="card-aff-badge" style="background:' + AFF[c.aff].bg + '">' + AFF[c.aff].icone + '</span>' +
    '<div class="card-art-frame">' +
      '<span class="card-symbol' + f + '" style="color:' + AFF[c.aff].sym + '">' + c.symbole + '</span>' +
      '<span class="card-type-tag">' + c.tag + '</span>' +
    '</div>' +
    '<div class="card-stats"><span class="st-atk">⚔' + c.atk + '</span><span class="st-def">🛡' + c.def + '</span></div>';
  el.addEventListener('click', () =>
    inspect(c.titre, c.cat, AFF[c.aff].nom, coutTxt(c.cout), c.desc));
  return el;
}

function backCard(c, owned){
  const slot = document.createElement('div');
  slot.className = 'card-slot back-slot';
  const b = document.createElement('div');
  b.className = 'card-back' + (owned ? ' owned' : '');
  b.innerHTML = '<div class="card-back-seal">YORI</div>';
  b.addEventListener('click', () =>
    inspect(c.titre || 'Carte Posée (Adversaire)', c.cat, c.affLabel, c.cout, c.desc));
  slot.appendChild(b);
  return slot;
}

function emptySlot(back){
  const s = document.createElement('div');
  s.className = 'card-slot' + (back ? ' back-slot' : '');
  return s;
}

function handCard(c){
  const el = fieldCard(c);
  el.classList.add('hand-card');
  el.dataset.cost = c.cout;
  return el;
}

/* ---------- rendu ---------- */
function renderHp(){
  $('#enemyHpBar').style.width  = (ENEMY.hp  / PV_MAX * 100) + '%';
  $('#playerHpBar').style.width = (JOUEUR.hp / PV_MAX * 100) + '%';
  $('#enemyHpTxt').innerHTML  = ENEMY.hp  + ' <em>/ ' + PV_MAX + ' PV</em>';
  $('#playerHpTxt').innerHTML = JOUEUR.hp + ' <em>/ ' + PV_MAX + ' PV</em>';
}

function renderInk(boxSel, countSel, cur, max){
  const box = $(boxSel);
  box.innerHTML = '';
  for(let i = 1; i <= max; i++){
    const d = document.createElement('div');
    d.className = 'ink-drop ' + (i <= cur ? 'active' : 'empty');
    box.appendChild(d);
  }
  $(countSel).textContent = cur + ' / ' + max;
}

function renderHandState(){
  document.querySelectorAll('#playerHand .hand-card').forEach(card => {
    const ok = parseInt(card.dataset.cost, 10) <= JOUEUR.ink;
    card.classList.toggle('playable', ok);
    card.classList.toggle('unplayable', !ok);
  });
}

function renderAll(){
  $('#turnNum').textContent = 'TOUR ' + tour;
  renderHp();
  renderInk('#enemyInk', '#enemyInkCount', ENEMY.ink, ENEMY.inkMax);
  renderInk('#playerInk', '#playerInkCount', JOUEUR.ink, JOUEUR.inkMax);
  renderHandState();
}

/* ---------- inspection & actions ---------- */
function inspect(titre, cat, aff, cout, desc){
  $('#inspTitle').textContent = titre;
  $('#inspCategory').textContent = cat;
  $('#inspAffinity').textContent = 'Affinité : ' + aff;
  $('#inspCost').textContent = cout;
  $('#inspDesc').textContent = desc;
  $('#duelInspector').classList.add('visible');
  tap();
}
function closeInspector(){ $('#duelInspector').classList.remove('visible'); }

function triangleHelp(){
  inspect('Triangle des Affinités', 'Mécanique de Combat', 'Force • Stratégie • Vitesse', 'Bonus +500 ATK',
    '• ⚔️ Force (Rouge) domine 👁️ Stratégie (Bleu)\n• 👁️ Stratégie (Bleu) domine ⚡ Vitesse (Vert)\n• ⚡ Vitesse (Vert) domine ⚔️ Force (Rouge)');
}

function endTurn(){
  const btn = $('#endTurn');
  const original = btn.textContent;
  btn.textContent = 'TOUR ADV...';
  btn.style.filter = 'grayscale(.5)';
  setTimeout(() => { btn.textContent = original; btn.style.filter = 'none'; }, 900);
  tap();
}

/* ---------- mise en route ---------- */
export function initDuel(){
  const eh = $('#enemyHand');
  for(let i = 0; i < ENEMY.main; i++){
    const c = document.createElement('div');
    c.className = 'enemy-hand-card';
    c.textContent = 'YORI';
    eh.appendChild(c);
  }
  const rows = [
    ['#enemyBackRow',   ENEMY_BACK,   true,  false],
    ['#enemyFrontRow',  ENEMY_FRONT,  false, false],
    ['#playerFrontRow', PLAYER_FRONT, false, false],
    ['#playerBackRow',  PLAYER_BACK,  true,  true]
  ];
  rows.forEach(row => {
    const sel = row[0], data = row[1], back = row[2], owned = row[3];
    const el = $(sel);
    data.forEach(c => {
      if(!c){ el.appendChild(emptySlot(back)); return; }
      if(back) el.appendChild(backCard(c, owned));
      else el.appendChild(fieldCard(c));
    });
  });
  const ph = $('#playerHand');
  MAIN.forEach(c => ph.appendChild(handCard(c)));

  $('#inkMinus').addEventListener('click', () => {
    JOUEUR.ink = Math.max(0, JOUEUR.ink - 1);
    renderInk('#playerInk', '#playerInkCount', JOUEUR.ink, JOUEUR.inkMax);
    renderHandState(); tap();
  });
  $('#inkPlus').addEventListener('click', () => {
    JOUEUR.ink = Math.min(JOUEUR.inkMax, JOUEUR.ink + 1);
    renderInk('#playerInk', '#playerInkCount', JOUEUR.ink, JOUEUR.inkMax);
    renderHandState(); tap();
  });
  $('#triangleHelp').addEventListener('click', triangleHelp);
  $('#endTurn').addEventListener('click', endTurn);
  $('#duelInspector').addEventListener('click', closeInspector);

  renderAll();
}

export function openDuel(){
  const s = $('#scr6');
  s.classList.remove('gone'); s.classList.add('live');
  whoosh(.08); tap();
}
export function closeDuel(){
  const s = $('#scr6');
  s.classList.add('gone'); s.classList.remove('live');
  closeInspector(); tap();
}
export function isDuelOpen(){ return !$('#scr6').classList.contains('gone'); }
