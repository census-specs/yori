/* ============================================================
   particles.js — ciel étoilé, braises du feu, impacts d'arène
   ============================================================ */
const cv = document.querySelector('#fx');
const cx = cv.getContext('2d');

let W = 0, H = 0, vm = 0, acc = 0, last = performance.now();
const stars = [];
let embers = [];
let shoot = null, nextShoot = 6;

/* Canvas d'impact dédié par-dessus l'arène */
let acv = null, acx = null, aW = 0, aH = 0;
const sparks = [];
const shockwaves = [];
const slashes = [];
const seals = [];
const convergers = [];
const pillars = [];
const finisherSlashes = [];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const prefersReducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function resize(){
  W = innerWidth; H = innerHeight;
  const DPR = clamp(devicePixelRatio||1, 1, 2);
  cv.width  = Math.round(W*DPR);
  cv.height = Math.round(H*DPR);
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  vm = Math.min(W, H)/100;

  const mx = W*.86 - 7.5*vm, my = H*.11 + 7.5*vm;
  stars.length = 0;
  const n = clamp(Math.round(W*H/9000), 50, 150);
  while(stars.length < n){
    const s = { x:Math.random()*W, y:Math.random()*H*.6, r:.3+Math.random()*1.1,
                p:Math.random()*6.28, sp:.4+Math.random()*1.2, warm:Math.random()<.25 };
    if(Math.hypot(s.x-mx, s.y-my) < 10*vm) continue;
    stars.push(s);
  }

  resizeArenaFx();
}

function resizeArenaFx(){
  if(!acv) return;
  const rect = acv.parentElement.getBoundingClientRect();
  if(!rect.width || !rect.height) return;
  const DPR = clamp(devicePixelRatio||1, 1, 2);
  aW = rect.width; aH = rect.height;
  acv.width = Math.round(aW * DPR);
  acv.height = Math.round(aH * DPR);
  acx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function getArenaCenter(targetEl){
  if(!acv || !targetEl) return null;
  if(!aW || !aH) resizeArenaFx();
  const boardRect = acv.getBoundingClientRect();
  const elRect = targetEl.getBoundingClientRect();
  return {
    x: elRect.left - boardRect.left + elRect.width / 2,
    y: elRect.top - boardRect.top + elRect.height / 2,
    w: elRect.width,
    h: elRect.height
  };
}

function mkEmber(pow){
  return {
    x: W/2 + (Math.random()-.5)*10*vm,
    y: H*.90 + (Math.random()-.5)*3*vm,
    vx: (Math.random()-.5)*8*vm*(pow||1),
    vy: -(14+Math.random()*30)*vm*((pow && pow>1) ? 1.7 : 1),
    r: (0.8+Math.random()*1.7)*(vm/3),
    life:0, max:2.1+Math.random()*2.1,
    sa:(2+Math.random()*8)*vm*.4, sf:1+Math.random()*2.5, ph:Math.random()*6.28,
    hue:16+Math.random()*32
  };
}

export function spawnBurst(){
  for(let i=0;i<26;i++) embers.push(mkEmber(2.4));
}

/* Gerbe de particules sur le plateau aux coordonnées d'un élément DOM */
export function spawnArenaImpact(targetEl, color = '#fbbf24', count = 24){
  if(prefersReducedMotion()) return;
  const c = getArenaCenter(targetEl);
  if(!c) return;

  for(let i = 0; i < count; i++){
    const ang = Math.random() * Math.PI * 2;
    const spd = 85 + Math.random() * 240;
    sparks.push({
      x: c.x, y: c.y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 35,
      r: 2.2 + Math.random() * 3.8,
      life: 0,
      max: 0.38 + Math.random() * 0.36,
      color
    });
  }
}

/* Onde de choc concentrique à l'emplacement d'une carte ou d'un avatar */
export function spawnShockwave(targetEl, color = '#fbbf24', maxR = 88){
  if(prefersReducedMotion()) return;
  const c = getArenaCenter(targetEl);
  if(!c) return;

  shockwaves.push({ x: c.x, y: c.y, maxR, life: 0, max: 0.44, color, lw: 4.5 });
  shockwaves.push({ x: c.x, y: c.y, maxR: maxR * 0.68, life: -0.05, max: 0.38, color: '#ffffff', lw: 2.5 });
}

/* Cercle d'invocation calligraphique à l'apparition d'un monstre */
export function spawnSummonSeal(targetEl, color = '#fbbf24'){
  if(prefersReducedMotion()) return;
  const c = getArenaCenter(targetEl);
  if(!c) return;
  const r = Math.max(36, Math.min(62, c.w * 0.62));
  seals.push({
    x: c.x, y: c.y, r,
    rot: -Math.PI * 0.65 + Math.random() * 0.4,
    life: 0, max: 0.34,
    color
  });
  for(let i = 0; i < 12; i++){
    const ang = (i / 12) * Math.PI * 2;
    sparks.push({
      x: c.x + Math.cos(ang) * (r * 0.85),
      y: c.y + Math.sin(ang) * (r * 0.85),
      vx: Math.cos(ang) * 70,
      vy: Math.sin(ang) * 70 - 25,
      r: 2.1 + Math.random() * 2.2,
      life: 0,
      max: 0.32,
      color: i % 3 === 0 ? '#ffffff' : color
    });
  }
}

/* Phase 1 d'Ascension : particules dorées du sacrifice convergeant vers la cible */
export function spawnAscensionConvergence(fromEl, toEl, color = '#fbbf24'){
  if(prefersReducedMotion()) return;
  const fc = getArenaCenter(fromEl);
  const tc = getArenaCenter(toEl || fromEl);
  if(!fc || !tc) return;

  const sameSpot = Math.hypot(fc.x - tc.x, fc.y - tc.y) < 12;
  for(let i = 0; i < 24; i++){
    const ang = (i / 24) * Math.PI * 2 + Math.random() * 0.25;
    const radius = sameSpot ? (44 + Math.random() * 34) : (12 + Math.random() * 28);
    const sx = fc.x + Math.cos(ang) * radius;
    const sy = fc.y + Math.sin(ang) * radius;
    convergers.push({
      sx, sy,
      tx: tc.x, ty: tc.y,
      cx: (sx + tc.x) / 2 + Math.cos(ang + 1.4) * 32,
      cy: (sy + tc.y) / 2 + Math.sin(ang + 1.4) * 32 - 22,
      r: 2.4 + Math.random() * 2.6,
      life: -(i % 6) * 0.015,
      max: 0.26 + Math.random() * 0.08,
      color: i % 3 === 0 ? '#fef08a' : color
    });
  }
}

/* Phase 2 d'Ascension : pilier vertical de lumière dorée et éclats ascendants */
export function spawnAscensionPillar(targetEl, color = '#fbbf24'){
  if(prefersReducedMotion()) return;
  const c = getArenaCenter(targetEl);
  if(!c) return;
  pillars.push({ x: c.x, y: c.y, w: Math.max(44, c.w * 0.78), life: 0, max: 0.48, color });
  shockwaves.push({ x: c.x, y: c.y, maxR: 112, life: 0, max: 0.5, color, lw: 5 });
  shockwaves.push({ x: c.x, y: c.y, maxR: 78, life: -0.06, max: 0.42, color: '#fef08a', lw: 3 });

  for(let i = 0; i < 28; i++){
    sparks.push({
      x: c.x + (Math.random() - 0.5) * c.w * 0.7,
      y: c.y + c.h * 0.35,
      vx: (Math.random() - 0.5) * 65,
      vy: -(160 + Math.random() * 240),
      r: 2.2 + Math.random() * 3.4,
      life: 0,
      max: 0.42 + Math.random() * 0.28,
      color: i % 2 === 0 ? '#fef08a' : color
    });
  }
}

/* Coup de Grâce : large entaille calligraphique or & encre sur la cible fatale */
export function spawnFinisherSlash(targetEl, color = '#fbbf24'){
  if(prefersReducedMotion()) return;
  const c = getArenaCenter(targetEl);
  const cxPos = c ? c.x : aW * 0.5;
  const cyPos = c ? c.y : aH * 0.25;
  const span = Math.max(240, Math.min(aW * 0.85, 520));

  finisherSlashes.push({
    x1: cxPos - span * 0.48,
    y1: cyPos + span * 0.26,
    x2: cxPos + span * 0.48,
    y2: cyPos - span * 0.26,
    life: 0,
    max: 0.58,
    color
  });
  shockwaves.push({ x: cxPos, y: cyPos, maxR: 145, life: -0.08, max: 0.55, color, lw: 6 });
  shockwaves.push({ x: cxPos, y: cyPos, maxR: 96, life: -0.14, max: 0.48, color: '#ffffff', lw: 3.5 });

  for(let i = 0; i < 42; i++){
    const ang = Math.random() * Math.PI * 2;
    const spd = 110 + Math.random() * 320;
    sparks.push({
      x: cxPos + (Math.random() - 0.5) * 28,
      y: cyPos + (Math.random() - 0.5) * 20,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 40,
      r: 2.5 + Math.random() * 4.2,
      life: -0.06,
      max: 0.48 + Math.random() * 0.34,
      color: i % 3 === 0 ? '#ffffff' : color
    });
  }
}

/* Traînée lumineuse directionnelle de l'attaquant vers la cible */
export function spawnSlashTrail(fromEl, toEl, color = '#fbbf24', isCrit = false){
  if(prefersReducedMotion()) return;
  if(!acv || !fromEl || !toEl) return;
  if(!aW || !aH) resizeArenaFx();
  const boardRect = acv.getBoundingClientRect();
  const fr = fromEl.getBoundingClientRect();
  const tr = toEl.getBoundingClientRect();
  const x1 = fr.left - boardRect.left + fr.width / 2;
  const y1 = fr.top - boardRect.top + fr.height / 2;
  const x2 = tr.left - boardRect.left + tr.width / 2;
  const y2 = tr.top - boardRect.top + tr.height / 2;

  slashes.push({ x1, y1, x2, y2, life: 0, max: 0.32, color, isCrit });
  const steps = isCrit ? 12 : 8;
  for(let i = 1; i <= steps; i++){
    const t = i / (steps + 1);
    const px = x1 + (x2 - x1) * t + (Math.random() - 0.5) * 14;
    const py = y1 + (y2 - y1) * t + (Math.random() - 0.5) * 14;
    sparks.push({
      x: px, y: py,
      vx: (Math.random() - 0.5) * 80,
      vy: (Math.random() - 0.5) * 80,
      r: isCrit ? 3.2 : 2.3,
      life: -t * 0.1,
      max: 0.28,
      color: i % 2 === 0 ? '#ffffff' : color
    });
  }
}

function step(dt, t){
  cx.clearRect(0, 0, W, H);

  for(const s of stars){
    cx.globalAlpha = .22 + .5*(.5+.5*Math.sin(t*s.sp+s.p));
    cx.fillStyle = s.warm ? '#ffe6c0' : '#cdd6f4';
    cx.beginPath(); cx.arc(s.x, s.y, s.r, 0, 7); cx.fill();
  }
  cx.globalAlpha = 1;

  acc += dt; const iv = 1/22;
  while(acc > iv){ acc -= iv; if(embers.length < 160) embers.push(mkEmber(1)); }

  cx.globalCompositeOperation = 'lighter';
  for(let i=embers.length-1; i>=0; i--){
    const e = embers[i]; e.life += dt;
    if(e.life > e.max){ embers.splice(i,1); continue; }
    e.x += (e.vx + Math.sin(e.life*e.sf + e.ph)*e.sa)*dt;
    e.y += e.vy*dt;
    e.vy -= 3*vm*dt;
    const k = e.life/e.max;
    const a = (1-k)*Math.min(1, k*8);
    const r = e.r*(1-k*.6);
    cx.fillStyle = `hsl(${e.hue} 100% ${55+25*k}%)`;
    cx.globalAlpha = a*.9;  cx.beginPath(); cx.arc(e.x, e.y, r, 0, 7); cx.fill();
    cx.globalAlpha = a*.25; cx.beginPath(); cx.arc(e.x, e.y, r*2.6, 0, 7); cx.fill();
  }
  cx.globalAlpha = 1;
  cx.globalCompositeOperation = 'source-over';

  nextShoot -= dt;
  if(nextShoot <= 0 && !shoot){
    shoot = { x:W*(.2+Math.random()*.6), y:H*(.05+Math.random()*.18),
              vx:(Math.random()<.5?-1:1)*W*.3, vy:H*.12, life:0 };
    nextShoot = 7 + Math.random()*8;
  }
  if(shoot){
    shoot.life += dt; shoot.x += shoot.vx*dt; shoot.y += shoot.vy*dt;
    const a = Math.min(1, shoot.life*6)*Math.min(1, (0.8-shoot.life)*3);
    const gx = cx.createLinearGradient(shoot.x, shoot.y, shoot.x-shoot.vx*.22, shoot.y-shoot.vy*.22);
    gx.addColorStop(0, `rgba(255,250,235,${.9*a})`);
    gx.addColorStop(1, 'rgba(255,250,235,0)');
    cx.strokeStyle = gx; cx.lineWidth = 1.6;
    cx.beginPath(); cx.moveTo(shoot.x, shoot.y);
    cx.lineTo(shoot.x-shoot.vx*.22, shoot.y-shoot.vy*.22); cx.stroke();
    if(shoot.life > .8) shoot = null;
  }

  /* particules, sceaux, piliers, ondes de choc et traînées d'impact de l'arène */
  const hasArenaFx = sparks.length || shockwaves.length || slashes.length || seals.length || convergers.length || pillars.length || finisherSlashes.length;
  if(acx && hasArenaFx){
    acx.clearRect(0, 0, aW, aH);
    acx.globalCompositeOperation = 'lighter';

    for(let i = pillars.length - 1; i >= 0; i--){
      const pl = pillars[i];
      pl.life += dt;
      if(pl.life >= pl.max){ pillars.splice(i, 1); continue; }
      const p = pl.life / pl.max;
      const alpha = Math.sin(Math.min(1, p) * Math.PI) * 0.85;
      const curW = pl.w * (1 - p * 0.45);
      const grad = acx.createLinearGradient(pl.x - curW / 2, pl.y, pl.x + curW / 2, pl.y);
      grad.addColorStop(0, 'rgba(251,191,36,0)');
      grad.addColorStop(0.5, pl.color);
      grad.addColorStop(1, 'rgba(251,191,36,0)');
      acx.globalAlpha = alpha;
      acx.fillStyle = grad;
      acx.fillRect(pl.x - curW / 2, 0, curW, Math.min(aH, pl.y + 42));
      acx.globalAlpha = alpha * 0.65;
      acx.fillStyle = '#ffffff';
      acx.fillRect(pl.x - Math.max(2, curW * 0.14), 0, Math.max(4, curW * 0.28), Math.min(aH, pl.y + 32));
    }

    for(let i = seals.length - 1; i >= 0; i--){
      const sl = seals[i];
      sl.life += dt;
      if(sl.life >= sl.max){ seals.splice(i, 1); continue; }
      const p = sl.life / sl.max;
      const drawSweep = Math.min(1, p * 1.55) * Math.PI * 2;
      const scale = 1.24 - 0.34 * Math.min(1, p * 1.3);
      const rad = sl.r * scale;
      const alpha = (1 - Math.pow(p, 1.8)) * 0.92;

      acx.globalAlpha = alpha;
      acx.strokeStyle = sl.color;
      acx.lineWidth = 4.2 * (1 - p * 0.4);
      acx.lineCap = 'round';
      acx.beginPath();
      acx.arc(sl.x, sl.y, rad, sl.rot, sl.rot + drawSweep);
      acx.stroke();

      acx.globalAlpha = alpha * 0.7;
      acx.strokeStyle = '#fef08a';
      acx.lineWidth = 1.8;
      acx.beginPath();
      acx.arc(sl.x, sl.y, rad * 0.72, sl.rot + Math.PI, sl.rot + Math.PI + drawSweep * 0.85);
      acx.stroke();
    }

    for(let i = convergers.length - 1; i >= 0; i--){
      const cvg = convergers[i];
      cvg.life += dt;
      if(cvg.life < 0) continue;
      if(cvg.life >= cvg.max){ convergers.splice(i, 1); continue; }
      const tNorm = cvg.life / cvg.max;
      const ease = tNorm * tNorm * (3 - 2 * tNorm);
      const omt = 1 - ease;
      const px = omt * omt * cvg.sx + 2 * omt * ease * cvg.cx + ease * ease * cvg.tx;
      const py = omt * omt * cvg.sy + 2 * omt * ease * cvg.cy + ease * ease * cvg.ty;
      acx.globalAlpha = Math.sin(tNorm * Math.PI) * 0.95;
      acx.fillStyle = cvg.color;
      acx.beginPath();
      acx.arc(px, py, cvg.r * (0.7 + (1 - tNorm) * 0.6), 0, Math.PI * 2);
      acx.fill();
    }

    for(let i = slashes.length - 1; i >= 0; i--){
      const sl = slashes[i];
      sl.life += dt;
      if(sl.life >= sl.max){ slashes.splice(i, 1); continue; }
      const p = sl.life / sl.max;
      const head = Math.min(1, p * 2.1);
      const tail = Math.max(0, (p - 0.25) * 1.45);
      const sx = sl.x1 + (sl.x2 - sl.x1) * tail;
      const sy = sl.y1 + (sl.y2 - sl.y1) * tail;
      const ex = sl.x1 + (sl.x2 - sl.x1) * head;
      const ey = sl.y1 + (sl.y2 - sl.y1) * head;
      const alpha = (1 - p) * 0.95;

      const grad = acx.createLinearGradient(sx, sy, ex, ey);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.65, sl.color);
      grad.addColorStop(1, '#ffffff');
      acx.globalAlpha = alpha;
      acx.strokeStyle = grad;
      acx.lineWidth = sl.isCrit ? 6.5 : 4.2;
      acx.lineCap = 'round';
      acx.beginPath();
      acx.moveTo(sx, sy);
      acx.lineTo(ex, ey);
      acx.stroke();
    }

    for(let i = finisherSlashes.length - 1; i >= 0; i--){
      const fs = finisherSlashes[i];
      fs.life += dt;
      if(fs.life >= fs.max){ finisherSlashes.splice(i, 1); continue; }
      const p = fs.life / fs.max;
      const head = Math.min(1, p * 3.4);
      const tail = Math.max(0, (p - 0.34) * 1.55);
      const sx = fs.x1 + (fs.x2 - fs.x1) * tail;
      const sy = fs.y1 + (fs.y2 - fs.y1) * tail;
      const ex = fs.x1 + (fs.x2 - fs.x1) * head;
      const ey = fs.y1 + (fs.y2 - fs.y1) * head;
      const alpha = (1 - Math.pow(p, 1.5)) * 0.98;

      acx.globalAlpha = alpha;
      acx.strokeStyle = fs.color;
      acx.lineWidth = 14 * (1 - p * 0.55);
      acx.lineCap = 'round';
      acx.beginPath();
      acx.moveTo(sx, sy);
      acx.lineTo(ex, ey);
      acx.stroke();

      acx.globalAlpha = alpha;
      acx.strokeStyle = '#ffffff';
      acx.lineWidth = 5 * (1 - p * 0.5);
      acx.beginPath();
      acx.moveTo(sx, sy);
      acx.lineTo(ex, ey);
      acx.stroke();
    }

    for(let i = shockwaves.length - 1; i >= 0; i--){
      const sw = shockwaves[i];
      sw.life += dt;
      if(sw.life < 0) continue;
      if(sw.life >= sw.max){ shockwaves.splice(i, 1); continue; }
      const p = sw.life / sw.max;
      const ease = 1 - Math.pow(1 - p, 3);
      const radius = 10 + (sw.maxR - 10) * ease;
      acx.globalAlpha = (1 - p) * 0.9;
      acx.strokeStyle = sw.color;
      acx.lineWidth = Math.max(1, sw.lw * (1 - p));
      acx.beginPath();
      acx.arc(sw.x, sw.y, radius, 0, Math.PI * 2);
      acx.stroke();
    }

    for(let i = sparks.length - 1; i >= 0; i--){
      const p = sparks[i];
      p.life += dt;
      if(p.life < 0) continue;
      if(p.life >= p.max){ sparks.splice(i, 1); continue; }
      p.vx *= 0.94;
      p.vy = p.vy * 0.94 + 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = 1 - p.life / p.max;
      acx.globalAlpha = k;
      acx.fillStyle = p.color;
      acx.beginPath();
      acx.arc(p.x, p.y, p.r * k, 0, 7);
      acx.fill();
    }
    acx.globalAlpha = 1;
    acx.globalCompositeOperation = 'source-over';
  } else if(acx && aW && aH){
    acx.clearRect(0, 0, aW, aH);
  }
}

function loop(now){
  const dt = Math.min(.05, (now-last)/1000); last = now;
  step(dt, now/1000);
  requestAnimationFrame(loop);
}

export function initParticles(){
  acv = document.querySelector('#arenaFx');
  acx = acv ? acv.getContext('2d') : null;
  resize();
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 120));
  requestAnimationFrame(loop);
}

export function syncArenaFxSize(){
  resizeArenaFx();
}
