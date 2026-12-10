/* ============================================================
   audio.js — Moteur Audio & Bande-Son Multi-Écrans YORI
   Pistes musicales & effets sonores libres de droits (CC0)
   (/src/assets/audio/) + synthèse de secours instantanée
   ============================================================ */
const PREFS_KEY = 'yori_audio_prefs_v1';

export const TRACK_CATALOG = [
  { key: 'intro',      label: 'Ouverture & Logo',        file: 'intro.mp3',      loop: true,  tempo: 88,  scale: [220, 261.63, 293.66, 392, 440],            mood: 'ambient' },
  { key: 'title',      label: 'Écran Titre YORI',        file: 'title.mp3',      loop: true,  tempo: 104, scale: [196, 233.08, 293.66, 349.23, 392],         mood: 'cinematic' },
  { key: 'menu',       label: 'Menu Principal (Feu)',    file: 'menu.mp3',       loop: true,  tempo: 112, scale: [220, 246.94, 293.66, 329.63, 440, 493.88], mood: 'campfire' },
  { key: 'collection', label: 'Collection des Cartes',   file: 'collection.mp3', loop: true,  tempo: 84,  scale: [261.63, 293.66, 349.23, 392, 523.25],      mood: 'calm' },
  { key: 'story',      label: 'Mode Histoire (Récit)',   file: 'story.mp3',      loop: true,  tempo: 78,  scale: [220, 246.94, 293.66, 329.63, 440],         mood: 'story' },
  { key: 'lobby',      label: 'Choix de l’Adversaire',   file: 'lobby.mp3',      loop: true,  tempo: 122, scale: [196, 220, 261.63, 293.66, 392],            mood: 'tense' },
  { key: 'duel',       label: 'Arène — Duel Standard',   file: 'duel.mp3',       loop: true,  tempo: 138, scale: [220, 261.63, 329.63, 392, 440, 523.25],    mood: 'battle' },
  { key: 'boss',       label: 'Arène — Duel de Boss',    file: 'boss.mp3',       loop: true,  tempo: 148, scale: [146.83, 174.61, 220, 261.63, 293.66, 440], mood: 'boss' },
  { key: 'victory',    label: 'Stinger — Victoire',      file: 'victory.mp3',    loop: false, tempo: 128, scale: [261.63, 329.63, 392, 523.25],            mood: 'victory' },
  { key: 'defeat',     label: 'Stinger — Défaite',       file: 'defeat.mp3',     loop: false, tempo: 72,  scale: [220, 196, 174.61, 146.83],                 mood: 'defeat' }
];

const DEFAULT_SFX_URLS = {
  tick:          '/src/assets/audio/sfx/tick.mp3',
  tap:           '/src/assets/audio/sfx/tap.mp3',
  whoosh:        '/src/assets/audio/sfx/whoosh.mp3',
  bell:          '/src/assets/audio/sfx/bell.mp3',
  summon:        '/src/assets/audio/sfx/summon.mp3',
  ascension:     '/src/assets/audio/sfx/ascension.mp3',
  burn:          '/src/assets/audio/sfx/burn.mp3',
  ice:           '/src/assets/audio/sfx/ice.mp3',
  seal:          '/src/assets/audio/sfx/seal.mp3',
  regen:         '/src/assets/audio/sfx/regen.mp3',
  hit:           '/src/assets/audio/sfx/hit.mp3',
  crit:          '/src/assets/audio/sfx/crit.mp3',
  shifumi_beat:  '/src/assets/audio/sfx/shifumi_beat.mp3',
  shifumi_final: '/src/assets/audio/sfx/shifumi_final.mp3',
  destroy:       '/src/assets/audio/sfx/destroy.mp3',
  shuffle:       '/src/assets/audio/sfx/shuffle.mp3'
};

let AC = null;
let sfxGain = null;
let musicGain = null;
let noiseBuf = null;

let prefs = loadPrefs();
let localTracks = {};
let sfxUrls = { ...DEFAULT_SFX_URLS };
const sfxBuffers = {};
const sfxLoading = new Set();
let manifestLoaded = false;
let currentScene = null;
let activeHtmlAudio = null;
let activeHtmlKey = null;
let fadeOutTimer = null;
let synthTimer = null;
let synthStep = 0;
let audioUnlocked = false;
const listeners = new Set();

function loadPrefs(){
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if(raw){
      const parsed = JSON.parse(raw);
      return {
        musicVol: clamp01(parsed.musicVol ?? 0.68),
        sfxVol: clamp01(parsed.sfxVol ?? 0.85),
        muted: Boolean(parsed.muted),
        synthFallback: parsed.synthFallback !== false
      };
    }
  } catch(_e){}
  return { musicVol: 0.68, sfxVol: 0.85, muted: false, synthFallback: true };
}

function savePrefs(){
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch(_e){}
}

function clamp01(v){ return Math.max(0, Math.min(1, Number(v) || 0)); }

function notifyListeners(){
  listeners.forEach(cb => { try { cb(getAudioPrefs(), getTrackStatusList()); } catch(_e){} });
}

export function onAudioStateChange(cb){
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function getAudioPrefs(){ return { ...prefs }; }

export function getTrackStatusList(){
  return TRACK_CATALOG.map(t => ({
    key: t.key,
    label: t.label,
    expectedFile: t.file,
    detectedUrl: localTracks[t.key] || null,
    active: currentScene === t.key
  }));
}

function applyMasterGains(){
  const effSfx = prefs.muted ? 0 : prefs.sfxVol;
  const effMus = prefs.muted ? 0 : prefs.musicVol;
  if(AC && sfxGain && musicGain){
    const now = AC.currentTime;
    sfxGain.gain.setTargetAtTime(effSfx, now, 0.03);
    musicGain.gain.setTargetAtTime(effMus * 0.45, now, 0.06);
  }
  if(activeHtmlAudio){
    activeHtmlAudio.volume = effMus;
  }
}

export function setAudioPrefs(patch){
  prefs = {
    ...prefs,
    ...(patch.musicVol !== undefined ? { musicVol: clamp01(patch.musicVol) } : {}),
    ...(patch.sfxVol !== undefined ? { sfxVol: clamp01(patch.sfxVol) } : {}),
    ...(patch.muted !== undefined ? { muted: Boolean(patch.muted) } : {}),
    ...(patch.synthFallback !== undefined ? { synthFallback: Boolean(patch.synthFallback) } : {})
  };
  savePrefs();
  applyMasterGains();

  if(prefs.muted){
    stopSynthLoop();
    if(activeHtmlAudio) activeHtmlAudio.pause();
  } else if(currentScene && audioUnlocked){
    startMusicForScene(currentScene);
  }
  notifyListeners();
}

function preloadSfxBuffers(){
  if(!AC) return;
  Object.entries(sfxUrls).forEach(([key, url]) => {
    if(!url || sfxBuffers[key] || sfxLoading.has(key)) return;
    sfxLoading.add(key);
    fetch(url)
      .then(res => res.ok ? res.arrayBuffer() : null)
      .then(arr => (arr && AC) ? AC.decodeAudioData(arr) : null)
      .then(buf => {
        if(buf) sfxBuffers[key] = buf;
      })
      .catch(() => {})
      .finally(() => sfxLoading.delete(key));
  });
}

function playSfxBuffer(key, gainMul = 1, playbackRate = 1){
  if(!AC || !sfxGain || prefs.muted) return false;
  const buf = sfxBuffers[key];
  if(!buf) return false;
  try {
    if(AC.state === 'suspended') AC.resume().catch(() => {});
    const src = AC.createBufferSource();
    src.buffer = buf;
    if(playbackRate !== 1) src.playbackRate.value = playbackRate;
    const g = AC.createGain();
    g.gain.value = Math.max(0, Math.min(1.5, gainMul));
    src.connect(g);
    g.connect(sfxGain);
    src.start(0);
    return true;
  } catch(_e){
    return false;
  }
}

export async function loadAudioManifest(){
  if(manifestLoaded) return localTracks;
  manifestLoaded = true;
  try {
    const res = await fetch('/src/assets/audio/tracks.json', { cache: 'no-cache' });
    if(res.ok){
      const data = await res.json();
      if(data && typeof data.tracks === 'object') localTracks = data.tracks;
      if(data && typeof data.sfx === 'object') sfxUrls = { ...DEFAULT_SFX_URLS, ...data.sfx };
    }
  } catch(_e){}
  preloadSfxBuffers();
  notifyListeners();
  if(currentScene && audioUnlocked && !prefs.muted && localTracks[currentScene]){
    startMusicForScene(currentScene);
  }
  return localTracks;
}

if(typeof window !== 'undefined'){
  loadAudioManifest();
}

function ensureNoiseBuf(){
  if(!AC || noiseBuf) return;
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

export function initAudio(){
  if(!AC){
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      sfxGain = AC.createGain();
      musicGain = AC.createGain();
      sfxGain.connect(AC.destination);
      musicGain.connect(AC.destination);
      applyMasterGains();
    } catch(_e){}
  }
  if(AC && AC.state === 'suspended') AC.resume().catch(() => {});
  preloadSfxBuffers();
  if(!audioUnlocked){
    audioUnlocked = true;
    loadAudioManifest();
    if(currentScene && !prefs.muted) startMusicForScene(currentScene);
  }
}

function env(g, t0, a, d, v){
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(v, t0 + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
}

/* ---------- Musique HTMLAudio (Google Flow Music) + Synthèse Japonaise de repli ---------- */
function stopHtmlAudio(immediate = false){
  if(fadeOutTimer){ clearInterval(fadeOutTimer); fadeOutTimer = null; }
  const aud = activeHtmlAudio;
  activeHtmlAudio = null;
  activeHtmlKey = null;
  if(!aud) return;
  if(immediate){
    try { aud.pause(); aud.src = ''; } catch(_e){}
    return;
  }
  const startVol = aud.volume;
  let step = 0;
  fadeOutTimer = setInterval(() => {
    step++;
    const k = Math.max(0, 1 - step / 10);
    try { aud.volume = startVol * k; } catch(_e){}
    if(step >= 10){
      clearInterval(fadeOutTimer);
      fadeOutTimer = null;
      try { aud.pause(); aud.src = ''; } catch(_e){}
    }
  }, 45);
}

function stopSynthLoop(){
  if(synthTimer){
    clearInterval(synthTimer);
    synthTimer = null;
  }
}

function playSynthNote(freq, dur, vol, type = 'triangle', attack = 0.02){
  if(!AC || !musicGain || prefs.muted) return;
  const t = AC.currentTime;
  const o = AC.createOscillator();
  const g = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  env(g, t, attack, dur, vol);
  o.connect(g);
  g.connect(musicGain);
  o.start(t);
  o.stop(t + attack + dur + 0.04);
}

function playSynthTaiko(accent = false){
  if(!AC || !musicGain || prefs.muted) return;
  const t = AC.currentTime;
  const o = AC.createOscillator();
  const g = AC.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(accent ? 128 : 96, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.19);
  env(g, t, 0.005, 0.24, accent ? 0.22 : 0.14);
  o.connect(g);
  g.connect(musicGain);
  o.start(t);
  o.stop(t + 0.26);
}

function startSynthForScene(meta){
  stopSynthLoop();
  if(!AC || !prefs.synthFallback || prefs.muted || !meta.loop) return;
  synthStep = 0;
  const stepMs = Math.round((60 / meta.tempo) * 500); // croche rythmique
  const patterns = {
    ambient:   [0, -1, 2, -1, 4, -1, 3, -1],
    cinematic: [0, 2, 4, -1, 3, 2, 1, -1],
    campfire:  [0, 2, 3, 4, 2, -1, 4, 5, 3, 2, 1, -1],
    calm:      [0, -1, 2, 4, -1, 3, 1, -1],
    story:     [0, -1, 2, 3, -1, 4, 2, -1],
    tense:     [0, 0, 2, 1, 3, 2, 4, -1],
    battle:    [0, 2, 4, 3, 5, 4, 2, 1],
    boss:      [0, 3, 4, 5, 4, 3, 2, 5]
  };
  const pat = patterns[meta.mood] || patterns.campfire;

  synthTimer = setInterval(() => {
    if(!AC || AC.state !== 'running' || prefs.muted || !prefs.synthFallback) return;
    const idx = synthStep % pat.length;
    const noteIdx = pat[idx];
    if(noteIdx >= 0){
      const freq = meta.scale[noteIdx % meta.scale.length];
      // Pince koto / shamisen
      const isAction = meta.mood === 'battle' || meta.mood === 'boss' || meta.mood === 'tense';
      playSynthNote(freq, isAction ? 0.28 : 0.65, isAction ? 0.12 : 0.09, isAction ? 'triangle' : 'sine', 0.01);
    }
    if(synthStep % 4 === 0){
      // Bourdon grave chaleureux
      playSynthNote(meta.scale[0] * 0.5, 1.35, 0.09, 'sine', 0.14);
    }
    if((meta.mood === 'battle' || meta.mood === 'boss' || meta.mood === 'tense') && synthStep % 2 === 0){
      playSynthTaiko(synthStep % 4 === 0);
    } else if(meta.mood === 'campfire' && synthStep % 8 === 0){
      playSynthTaiko(false);
    }
    synthStep++;
  }, stepMs);
}

function startMusicForScene(sceneKey){
  const meta = TRACK_CATALOG.find(t => t.key === sceneKey);
  if(!meta) return;

  const url = localTracks[sceneKey];
  if(url){
    if(activeHtmlKey === sceneKey && activeHtmlAudio && !activeHtmlAudio.paused){
      applyMasterGains();
      return;
    }
    stopSynthLoop();
    stopHtmlAudio(false);

    const aud = new Audio(url);
    aud.loop = meta.loop;
    aud.volume = 0;
    activeHtmlAudio = aud;
    activeHtmlKey = sceneKey;

    aud.play().then(() => {
      const targetVol = prefs.muted ? 0 : prefs.musicVol;
      let k = 0;
      const fin = setInterval(() => {
        if(activeHtmlAudio !== aud){ clearInterval(fin); return; }
        k += 0.12;
        aud.volume = Math.min(targetVol, targetVol * k);
        if(k >= 1) clearInterval(fin);
      }, 45);
    }).catch(() => {
      // Lecture auto bloquée avant geste utilisateur ou piste indisponible : repli propre
      if(activeHtmlAudio === aud){
        activeHtmlAudio = null;
        activeHtmlKey = null;
        startSynthForScene(meta);
      }
    });
  } else {
    stopHtmlAudio(false);
    startSynthForScene(meta);
  }
}

export function playMusicScene(sceneKey){
  if(currentScene === sceneKey && (activeHtmlAudio || synthTimer)) return;
  currentScene = sceneKey;
  notifyListeners();
  if(!audioUnlocked || prefs.muted) return;
  startMusicForScene(sceneKey);
}

export function playStinger(key){
  if(localTracks[key] && !prefs.muted && audioUnlocked){
    stopSynthLoop();
    stopHtmlAudio(false);
    const aud = new Audio(localTracks[key]);
    aud.loop = false;
    aud.volume = prefs.musicVol;
    activeHtmlAudio = aud;
    activeHtmlKey = key;
    aud.play().catch(() => {});
  }
}

/* ---------- Effets Sonores (SFX réels CC0 + secours synthétique) ---------- */
export function tick(){
  if(playSfxBuffer('tick', 0.28, 0.94 + Math.random() * 0.14)) return;
  if(!AC || !sfxGain) return;
  const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = 'square'; o.frequency.value = 1050 + Math.random() * 350;
  env(g, t, 0.004, 0.03, 0.014);
  o.connect(g); g.connect(sfxGain);
  o.start(t); o.stop(t + 0.05);
}

export function tap(){
  if(playSfxBuffer('tap', 0.72, 0.97 + Math.random() * 0.06)) return;
  if(!AC || !sfxGain) return;
  const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(340, t);
  o.frequency.exponentialRampToValueAtTime(150, t + 0.09);
  env(g, t, 0.005, 0.12, 0.16);
  o.connect(g); g.connect(sfxGain);
  o.start(t); o.stop(t + 0.16);
}

export function whoosh(v = 0.12){
  if(playSfxBuffer('whoosh', Math.max(0.45, Math.min(1, v * 5.2)))) return;
  if(!AC || !sfxGain) return;
  ensureNoiseBuf();
  const t = AC.currentTime;
  const src = AC.createBufferSource(); src.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1;
  f.frequency.setValueAtTime(300, t);
  f.frequency.exponentialRampToValueAtTime(1400, t + 0.4);
  const g = AC.createGain(); env(g, t, 0.15, 0.45, v);
  src.connect(f); f.connect(g); g.connect(sfxGain);
  src.start(t); src.stop(t + 0.7);
}

export function bell(){
  if(playSfxBuffer('bell', 0.72)) return;
  if(!AC || !sfxGain) return;
  const t = AC.currentTime;
  [660, 990, 1320].forEach((f, i) => {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.055 / (i + 1), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4 - i * 0.25);
    o.connect(g); g.connect(sfxGain);
    o.start(t); o.stop(t + 1.5);
  });
}

export function cardSummon(){
  if(playSfxBuffer('summon', 0.85)) return;
  if(!AC || !sfxGain) return;
  const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(190, t);
  o.frequency.exponentialRampToValueAtTime(420, t + 0.11);
  env(g, t, 0.008, 0.15, 0.14);
  o.connect(g); g.connect(sfxGain);
  o.start(t); o.stop(t + 0.18);
}

export function cardShuffle(){
  if(playSfxBuffer('shuffle', 0.78)) return;
  cardSummon();
}

export function ascensionBoom(){
  if(playSfxBuffer('ascension', 0.95)) return;
  if(!AC || !sfxGain) return;
  const t = AC.currentTime;
  [220, 329.63, 440, 659.25].forEach((f, i) => {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = i === 0 ? 'sawtooth' : 'triangle';
    o.frequency.setValueAtTime(f * 0.85, t + i * 0.04);
    o.frequency.exponentialRampToValueAtTime(f, t + i * 0.04 + 0.22);
    env(g, t + i * 0.04, 0.01, 0.38, i === 0 ? 0.16 : 0.11);
    o.connect(g); g.connect(sfxGain);
    o.start(t + i * 0.04); o.stop(t + i * 0.04 + 0.44);
  });
}

export function statusApply(kind = 'brulure'){
  const sfxKey = kind === 'regen' ? 'regen' : (kind === 'entrave' ? 'ice' : (kind === 'sceau' ? 'seal' : 'burn'));
  if(playSfxBuffer(sfxKey, 0.85)) return;
  if(!AC || !sfxGain) return;
  const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  if(kind === 'regen'){
    o.type = 'sine';
    o.frequency.setValueAtTime(440, t);
    o.frequency.exponentialRampToValueAtTime(660, t + 0.2);
  } else if(kind === 'entrave' || kind === 'sceau'){
    o.type = 'triangle';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(190, t + 0.22);
  } else {
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(310, t);
    o.frequency.exponentialRampToValueAtTime(110, t + 0.2);
  }
  env(g, t, 0.01, 0.24, 0.13);
  o.connect(g); g.connect(sfxGain);
  o.start(t); o.stop(t + 0.28);
}

export function hitImpact(crit = false){
  if(playSfxBuffer(crit ? 'crit' : 'hit', crit ? 0.95 : 0.85)) return;
  if(!AC || !sfxGain) return;
  const t = AC.currentTime;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = crit ? 'sawtooth' : 'triangle';
  o.frequency.setValueAtTime(crit ? 240 : 160, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
  env(g, t, 0.004, 0.22, crit ? 0.26 : 0.19);
  o.connect(g); g.connect(sfxGain);
  o.start(t); o.stop(t + 0.25);

  if(crit){
    const s = AC.createOscillator(), gs = AC.createGain();
    s.type = 'sine';
    s.frequency.setValueAtTime(880, t);
    s.frequency.exponentialRampToValueAtTime(1320, t + 0.12);
    env(gs, t, 0.005, 0.22, 0.12);
    s.connect(gs); gs.connect(sfxGain);
    s.start(t); s.stop(t + 0.24);
  }
}

export function fanfare(win){
  const key = win ? 'victory' : 'defeat';
  if(localTracks[key] && !prefs.muted && audioUnlocked){
    playStinger(key);
    return;
  }
  if(!AC || !sfxGain) return;
  const t = AC.currentTime;
  const notes = win ? [440, 554.37, 659.25, 880] : [330, 293.66, 220];
  notes.forEach((f, i) => {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = win ? 'triangle' : 'sine';
    o.frequency.value = f;
    const t0 = t + i * 0.11;
    env(g, t0, 0.01, 0.35, 0.1);
    o.connect(g); g.connect(sfxGain);
    o.start(t0); o.stop(t0 + 0.4);
  });
}

export function shifumiBeat(final = false){
  if(playSfxBuffer(final ? 'shifumi_final' : 'shifumi_beat', final ? 0.95 : 0.78)) return;
  if(!AC || !sfxGain) return;
  const t = AC.currentTime;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = final ? 'triangle' : 'sine';
  o.frequency.setValueAtTime(final ? 260 : 145, t);
  o.frequency.exponentialRampToValueAtTime(final ? 75 : 62, t + (final ? 0.22 : 0.12));
  env(g, t, 0.004, final ? 0.24 : 0.14, final ? 0.24 : 0.16);
  o.connect(g); g.connect(sfxGain);
  o.start(t); o.stop(t + 0.28);
}

export function cardDestroy(){
  if(playSfxBuffer('destroy', 0.9)) return;
  if(!AC || !sfxGain) return;
  ensureNoiseBuf();
  const t = AC.currentTime;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(210, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.32);
  env(g, t, 0.006, 0.34, 0.22);
  o.connect(g); g.connect(sfxGain);
  o.start(t); o.stop(t + 0.36);

  if(noiseBuf){
    const src = AC.createBufferSource(); src.buffer = noiseBuf;
    const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.setValueAtTime(1100, t);
    const gn = AC.createGain(); env(gn, t, 0.004, 0.24, 0.11);
    src.connect(f); f.connect(gn); gn.connect(sfxGain);
    src.start(t); src.stop(t + 0.28);
  }
}
