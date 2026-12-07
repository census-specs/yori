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
    const spd = 70 + Math.random() * 210;
    sparks.push({
      x: ox, y: oy,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 30,
      r: 2 + Math.random() * 3.5,
      life: 0,
      max: 0.36 + Math.random() * 0.34,
      color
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

  /* particules d'impact de l'arène */
  if(acx && sparks.length){
    acx.clearRect(0, 0, aW, aH);
    acx.globalCompositeOperation = 'lighter';
    for(let i = sparks.length - 1; i >= 0; i--){
      const p = sparks[i];
      p.life += dt;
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
