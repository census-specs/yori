/* ============================================================
   screens.js — flux des écrans, machine à écrire, menus, overlay
   ============================================================ */
import { initAudio, tick, tap, whoosh, bell } from './audio.js';
import { spawnBurst } from './particles.js';
import { openCollection, closeCollection, isCollectionOpen, closeViewer, isViewerOpen } from './cards.js';
import { openDuel, isDuelOpen, handleDuelEscape } from './duel.js';

const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const scr1 = $('#scr1'), scr2 = $('#scr2'), scr3 = $('#scr3'), scr4 = $('#scr4');
const soonEl = $('#soon'), soonCard = $('#soonCard');
const soonMode = $('#soonMode'), soonSub = $('#soonSub');
const fireEl = $('#fire');
const bootEl = $('#boot'), l1 = $('#l1'), l2 = $('#l2');

const flow = { step: 1 };            // 1 console, 2 qwen, 3 titre, 4 menu
const S = { fast:false, typedDone:false };
let t2 = null;

/* ---------- machine à écrire (écran 1) ---------- */
const cur = document.createElement('span');
cur.className = 'cur'; cur.textContent = '█';
const moveCur = tl => tl.appendChild(cur);
const w = ms => sleep(S.fast ? Math.min(ms, 120) : ms);

async function type(el, text, spd, snd){
  for(let i=0; i<text.length; i++){
    if(flow.step > 1 || S.fast){ el.textContent = text; return; }
    el.textContent += text[i];
    if(snd) tick();
    await sleep(spd + Math.random()*spd*.7);
  }
}

async function seq1(){
  await sleep(600);
  moveCur($('#tlBoot'));
  await type(bootEl, '> yori.sys — chargement.......... ok', 14, false);
  await w(300);
  moveCur($('#tl1'));
  await type(l1, 'PIERRE VALDEZE', 75, true);
  await w(380);
  moveCur($('#tl2'));
  await type(l2, 'VOUS PRÉSENTE', 75, true);
  S.typedDone = true;
  await w(1100);
  go(2);
}

/* ---------- transitions entre écrans ---------- */
function go(n){
  if(flow.step >= n) return;
  flow.step = n;
  if(n === 2){
    scr1.classList.add('gone');
    scr2.classList.remove('gone'); scr2.classList.add('live');
    t2 = setTimeout(() => go(3), 3800);
  } else if(n === 3){
    clearTimeout(t2);
    scr2.classList.add('gone');
    scr3.classList.remove('gone'); scr3.classList.add('live');
  } else if(n === 4){
    document.body.classList.add('menu-mode');
    scr3.classList.add('gone');
    scr4.classList.remove('gone'); scr4.classList.add('live');
    whoosh(.1);
  }
}

function burst(){
  fireEl.classList.add('burst');
  spawnBurst();
  setTimeout(() => fireEl.classList.remove('burst'), 550);
}

/* action principale : tap / Entrée / Espace */
function primary(){
  initAudio();
  if(soonEl.classList.contains('open')){ closeSoon(); return; }
  if(flow.step === 1){
    if(S.typedDone) go(2);
    else S.fast = true;               // termine l'écriture, puis avance tout seul
  }
  else if(flow.step === 2) go(3);
  else if(flow.step === 3){ tap(); burst(); go(4); }
}

/* ---------- « BIENTÔT DISPONIBLE » ---------- */
const MODES = {
  histoire:   { name:'◆ Mode Histoire ◆',
                sub:"Le récit de la flamme s'écrit encore… Revenez bientôt, duelliste." },
  duel:       { name:'◆ Duel — Arène ◆',
                sub:"Les duellistes de l'Empire affûtent leurs cartes… Le combat approche." },
  parametres: { name:'◆ Paramètres ◆',
                sub:"L'atelier des réglages est encore en forge… Patience, forgeron." }
};

function openSoon(m){
  const d = MODES[m]; if(!d) return;
  soonMode.textContent = d.name;
  soonSub.textContent = d.sub;
  soonCard.classList.remove('play'); void soonCard.offsetWidth; soonCard.classList.add('play');
  soonEl.classList.add('open');
  tap(); bell();
}
function closeSoon(){ soonEl.classList.remove('open'); tap(); }

/* ---------- mise en route ---------- */
export function initScreens(){
  scr1.addEventListener('pointerdown', primary);
  scr2.addEventListener('pointerdown', primary);
  scr3.addEventListener('pointerdown', primary);

  document.querySelectorAll('.mi').forEach(b =>
    b.addEventListener('click', () => {
      if(b.dataset.action === 'collection'){ openCollection(); return; }
      if(b.dataset.mode === 'duel'){ openDuel(); return; }
      openSoon(b.dataset.mode);
    }));
  $('#soonBack').addEventListener('click', closeSoon);

  addEventListener('keydown', e => {
    if(e.key === 'Escape'){
      if(isViewerOpen()) closeViewer();
      else if(isCollectionOpen()) closeCollection();
      else if(isDuelOpen()) handleDuelEscape();
      else if(soonEl.classList.contains('open')) closeSoon();
      return;
    }
    if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); primary(); }
  });

  seq1();
}
