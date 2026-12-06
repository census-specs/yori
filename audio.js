/* ============================================================
   audio.js — sons synthétisés (WebAudio), aucun fichier externe
   ============================================================ */
let AC = null, noiseBuf = null;

export function initAudio(){
  if(!AC){ try{ AC = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} }
  if(AC && AC.state === 'suspended') AC.resume();
}

function env(g, t0, a, d, v){
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(v, t0 + a);
  g.gain.exponentialRampToValueAtTime(.0001, t0 + a + d);
}

/* petit tick de machine à écrire */
export function tick(){
  if(!AC) return;
  const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = 'square'; o.frequency.value = 1050 + Math.random()*350;
  env(g, t, .004, .03, .014);
  o.connect(g); g.connect(AC.destination);
  o.start(t); o.stop(t+.05);
}

/* tap UI (boutons, écrans) */
export function tap(){
  if(!AC) return;
  const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(340, t);
  o.frequency.exponentialRampToValueAtTime(150, t+.09);
  env(g, t, .005, .12, .16);
  o.connect(g); g.connect(AC.destination);
  o.start(t); o.stop(t+.16);
}

/* souffle pour les transitions */
export function whoosh(v = .12){
  if(!AC) return;
  const t = AC.currentTime;
  if(!noiseBuf){
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for(let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
  }
  const src = AC.createBufferSource(); src.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type='bandpass'; f.Q.value=1;
  f.frequency.setValueAtTime(300, t);
  f.frequency.exponentialRampToValueAtTime(1400, t+.4);
  const g = AC.createGain(); env(g, t, .15, .45, v);
  src.connect(f); f.connect(g); g.connect(AC.destination);
  src.start(t); src.stop(t+.7);
}

/* cloche de temple (overlay "bientôt disponible") */
export function bell(){
  if(!AC) return;
  const t = AC.currentTime;
  [660, 990, 1320].forEach((f, i) => {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.055/(i+1), t+.012);
    g.gain.exponentialRampToValueAtTime(.0001, t+1.4-i*.25);
    o.connect(g); g.connect(AC.destination);
    o.start(t); o.stop(t+1.5);
  });
}
