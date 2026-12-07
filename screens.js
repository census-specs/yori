/* ============================================================
   screens.js — flux des écrans, musique par scène, Paramètres
   ============================================================ */
import {
  initAudio, tick, tap, whoosh, bell,
  playMusicScene, getAudioPrefs, setAudioPrefs, getTrackStatusList, onAudioStateChange
} from './audio.js';
import { spawnBurst } from './particles.js';
import { openCollection, closeCollection, isCollectionOpen, closeViewer, isViewerOpen } from './cards.js';
import { openDuel, isDuelOpen, handleDuelEscape } from './duel.js';

const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const scr1 = $('#scr1'), scr2 = $('#scr2'), scr3 = $('#scr3'), scr4 = $('#scr4');
const soonEl = $('#soon'), soonCard = $('#soonCard');
const soonMode = $('#soonMode'), soonSub = $('#soonSub');
const settingsEl = $('#settingsOverlay');
const fireEl = $('#fire');
const bootEl = $('#boot'), l1 = $('#l1'), l2 = $('#l2');

const flow = { step: 1 };            // 1 console, 2 aistudio, 3 titre, 4 menu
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
  playMusicScene('intro');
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
    playMusicScene('intro');
    t2 = setTimeout(() => go(3), 4200);
  } else if(n === 3){
    clearTimeout(t2);
    scr2.classList.add('gone');
    scr3.classList.remove('gone'); scr3.classList.add('live');
    playMusicScene('title');
  } else if(n === 4){
    document.body.classList.add('menu-mode');
    scr3.classList.add('gone');
    scr4.classList.remove('gone'); scr4.classList.add('live');
    whoosh(.1);
    playMusicScene('menu');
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
  if(settingsEl.classList.contains('open')) return;
  if(soonEl.classList.contains('open')){ closeSoon(); return; }
  if(flow.step === 1){
    if(S.typedDone) go(2);
    else S.fast = true;
  }
  else if(flow.step === 2) go(3);
  else if(flow.step === 3){ tap(); burst(); go(4); }
}

/* ---------- « BIENTÔT DISPONIBLE » ---------- */
const MODES = {
  histoire: { name:'◆ Mode Histoire ◆',
              sub:"Le récit de la flamme s'écrit encore… Revenez bientôt, duelliste." }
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

/* ---------- Panneau Paramètres Audio ---------- */
function syncAudioUi(p, tracks){
  const mPct = Math.round(p.musicVol * 100);
  const sPct = Math.round(p.sfxVol * 100);
  const mSlider = $('#musicVolSlider');
  const sSlider = $('#sfxVolSlider');
  if(mSlider) mSlider.value = mPct;
  if(sSlider) sSlider.value = sPct;
  $('#musicVolVal').textContent = mPct + '%';
  $('#sfxVolVal').textContent = sPct + '%';

  const muteBtn = $('#settingsMuteBtn');
  muteBtn.textContent = p.muted ? 'Son coupé (Réactiver)' : 'Couper le son';
  muteBtn.classList.toggle('active', p.muted);

  const synthBtn = $('#settingsSynthBtn');
  synthBtn.textContent = p.synthFallback ? 'Synthèse de secours : Active' : 'Synthèse de secours : Off';
  synthBtn.classList.toggle('active', p.synthFallback);

  const menuBtn = $('#menuMuteBtn');
  if(menuBtn){
    menuBtn.classList.toggle('is-muted', p.muted);
    menuBtn.querySelector('.ic-sound-on')?.classList.toggle('hidden', p.muted);
    menuBtn.querySelector('.ic-sound-off')?.classList.toggle('hidden', !p.muted);
  }

  const list = $('#settingsTracksList');
  if(list){
    list.innerHTML = '';
    tracks.forEach(tr => {
      const row = document.createElement('div');
      row.className = 'track-row' + (tr.active ? ' is-current' : '');
      row.innerHTML = `
        <div class="track-meta">
          <span class="track-name">${tr.label}</span>
          <span class="track-file">${tr.expectedFile}</span>
        </div>
        <span class="track-state ${tr.detectedUrl ? 'loaded' : ''}">${tr.detectedUrl ? 'Fichier prêt' : 'Synthèse'}</span>
      `;
      list.appendChild(row);
    });
  }
}

export function openSettings(){
  initAudio();
  syncAudioUi(getAudioPrefs(), getTrackStatusList());
  settingsEl.classList.add('open');
  settingsEl.setAttribute('aria-hidden', 'false');
  tap();
}

export function closeSettings(){
  settingsEl.classList.remove('open');
  settingsEl.setAttribute('aria-hidden', 'true');
  tap();
}

/* ---------- mise en route ---------- */
export function initScreens(){
  scr1.addEventListener('pointerdown', primary);
  scr2.addEventListener('pointerdown', primary);
  scr3.addEventListener('pointerdown', primary);

  document.querySelectorAll('.mi').forEach(b =>
    b.addEventListener('click', () => {
      initAudio();
      if(b.dataset.action === 'collection'){ openCollection(); return; }
      if(b.dataset.mode === 'duel'){ openDuel(); return; }
      if(b.dataset.mode === 'parametres'){ openSettings(); return; }
      openSoon(b.dataset.mode);
    }));
  $('#soonBack').addEventListener('click', closeSoon);

  $('#menuMuteBtn')?.addEventListener('click', () => {
    initAudio();
    const curPrefs = getAudioPrefs();
    setAudioPrefs({ muted: !curPrefs.muted });
    tap();
  });

  $('#settingsClose')?.addEventListener('click', closeSettings);
  settingsEl?.addEventListener('click', e => { if(e.target === settingsEl) closeSettings(); });
  $('#musicVolSlider')?.addEventListener('input', e => setAudioPrefs({ musicVol: Number(e.target.value) / 100 }));
  $('#sfxVolSlider')?.addEventListener('input', e => setAudioPrefs({ sfxVol: Number(e.target.value) / 100 }));
  $('#settingsMuteBtn')?.addEventListener('click', () => setAudioPrefs({ muted: !getAudioPrefs().muted }));
  $('#settingsSynthBtn')?.addEventListener('click', () => setAudioPrefs({ synthFallback: !getAudioPrefs().synthFallback }));
  $('#settingsTestSfxBtn')?.addEventListener('click', () => { initAudio(); whoosh(.12); bell(); });

  onAudioStateChange(syncAudioUi);
  syncAudioUi(getAudioPrefs(), getTrackStatusList());
  addEventListener('yori:open-settings', openSettings);

  addEventListener('keydown', e => {
    initAudio();
    if(e.key === 'Escape'){
      if(settingsEl.classList.contains('open')) closeSettings();
      else if(isViewerOpen()) closeViewer();
      else if(isCollectionOpen()) closeCollection();
      else if(isDuelOpen()) handleDuelEscape();
      else if(soonEl.classList.contains('open')) closeSoon();
      return;
    }
    if(e.key === 'Enter' || e.key === ' '){
      if(flow.step <= 3 && !settingsEl.classList.contains('open')){
        e.preventDefault();
        primary();
      }
    }
  });

  seq1();
}
