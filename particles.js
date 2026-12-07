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

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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
  if(!acv || !targetEl) return;
  if(!aW || !aH) resizeArenaFx();
  const boardRect = acv.getBoundingClientRect();
  const elRect = targetEl.getBoundingClientRect();
  const ox = elRect.left - boardRect.left + elRect.width / 2;
  const oy = elRect.top - boardRect.top + elRect.height / 2;

  for(let i = 0; i < count; i++){
    const ang = Math.random() * Math.PI * 2;
    const spd = 85 + Math.random() * 240;
    sparks.push({
      x: ox, y: oy,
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
  if(!acv || !targetEl) return;
  if(!aW || !aH) resizeArenaFx();
  const boardRect = acv.getBoundingClientRect();
  const elRect = targetEl.getBoundingClientRect();
  const ox = elRect.left - boardRect.left + elRect.width / 2;
  const oy = elRect.top - boardRect.top + elRect.height / 2;

  shockwaves.push({ x: ox, y: oy, maxR, life: 0, max: 0.44, color, lw: 4.5 });
  shockwaves.push({ x: ox, y: oy, maxR: maxR * 0.68, life: -0.05, max: 0.38, color: '#ffffff', lw: 2.5 });
}

/* Traînée lumineuse directionnelle de l'attaquant vers la cible */
export function spawnSlashTrail(fromEl, toEl, color = '#fbbf24', isCrit = false){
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

  /* particules, ondes de choc et traînées d'impact de l'arène */
  if(acx && (sparks.length || shockwaves.length || slashes.length)){
    acx.clearRect(0, 0, aW, aH);
    acx.globalCompositeOperation = 'lighter';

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
