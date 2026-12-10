const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const hpEl = document.getElementById('hp'), starEl = document.getElementById('stars'), wastedEl = document.getElementById('wasted');
function resize() { cv.width = innerWidth; cv.height = innerHeight; }
resize(); addEventListener('resize', resize);

const W = 3200, B = 400, R = Math.random;
const keys = {}, mouse = { x: 0, y: 0, down: false };
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyF' && !e.repeat) toggleCar();
  if (/^Digit[1-3]$/.test(e.code)) player.w = +e.code[5] - 1;
});
addEventListener('keyup', e => keys[e.code] = false);
cv.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
cv.addEventListener('mousedown', () => mouse.down = true);
addEventListener('mouseup', () => mouse.down = false);

// ---------- World: 8x8 city blocks, roads every 400px ----------
const blocks = [];
for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++)
  blocks.push({ x: i * B + 75, y: j * B + 75, w: 250, h: 250, park: R() < .12, c: `hsl(${200 + R() * 40 | 0},12%,${28 + R() * 22 | 0}%)` });
const solids = blocks.filter(b => !b.park);

function collide(e) {
  let hit = false;
  for (const s of solids) {
    const cx = Math.max(s.x, Math.min(e.x, s.x + s.w)), cy = Math.max(s.y, Math.min(e.y, s.y + s.h));
    let dx = e.x - cx, dy = e.y - cy, d = Math.hypot(dx, dy);
    if (d < e.r) { hit = true; if (!d) { dx = 1; dy = 0; d = 1; } const p = e.r - d; e.x += dx / d * p; e.y += dy / d * p; }
  }
  e.x = Math.max(20, Math.min(W - 20, e.x)); e.y = Math.max(20, Math.min(W - 20, e.y));
  return hit;
}
const inSolid = (x, y) => solids.some(s => x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h);

// ---------- Entities ----------
const player = { x: 1600, y: 1600, r: 10, a: 0, hp: 100, car: null, inv: 0, cd: 0, w: 0 };
const cars = [], peds = [], cops = [], bullets = [], decals = [];
let heat = 0, lastCrime = 0, t = 0, dead = 0;
const stars = () => Math.min(5, Math.ceil(heat / 40));
function addHeat(n) { heat = Math.min(200, heat + n); lastCrime = t; }


let money = 0, mission = null; const fx = [];
const missionEl = document.getElementById('mission'), moneyEl = document.getElementById('money'), weaponEl = document.getElementById('weapon'), clockEl = document.getElementById('clock');
const WEAPONS = [{ n: 'Pistol', dmg: 25, rate: .25, sp: .04, pel: 1 }, { n: 'SMG', dmg: 14, rate: .07, sp: .1, pel: 1 }, { n: 'Shotgun', dmg: 12, rate: .8, sp: .25, pel: 8 }];
let ac; const initAudio = () => { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); };
addEventListener('pointerdown', initAudio); addEventListener('keydown', initAudio);
function sfx(f, d, type = 'square', v = .08) {
  if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(30, n + d);
  g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + d);
  o.connect(g); g.connect(ac.destination); o.start(); o.stop(n + d);
}
function newMission() {
  let x, y;
  do { const k = 1 + (R() * 7 | 0); if (R() < .5) { x = k * B; y = 100 + R() * (W - 200); } else { y = k * B; x = 100 + R() * (W - 200); } }
  while (Math.hypot(x - player.x, y - player.y) < 600);
  const d = Math.hypot(x - player.x, y - player.y);
  mission = { x, y, car: R() < .7, reward: Math.round((100 + d / 4) / 10) * 10, t: 30 + d / 50 };
}
function boom(x, y, byP) {
  fx.push({ x, y, t: 0 }); sfx(110, .9, 'sawtooth', .25);
  for (const p of peds) if (Math.hypot(p.x - x, p.y - y) < 100) p.hp = 0;
  for (const o of cops) if (Math.hypot(o.x - x, o.y - y) < 100) o.hp = 0;
  for (const c of cars) if (c.hp > 0 && Math.hypot(c.x - x, c.y - y) < 90) { c.hp -= 60; c.hitP = c.hitP || byP; }
  if (Math.hypot(player.x - x, player.y - y) < 100) hurtPlayer(50);
  if (byP) addHeat(30);
}

const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
function setLane(c) {
  const rx = Math.round(c.x / B) * B, ry = Math.round(c.y / B) * B;
  if (c.h === 0) c.y = ry + 20; else if (c.h === 2) c.y = ry - 20;
  else if (c.h === 1) c.x = rx - 20; else c.x = rx + 20;
  c.pa = c.h % 2 ? c.y : c.x;
}
function spawnCar() {
  const k = 1 + (R() * 7 | 0), along = 100 + R() * (W - 200), h = R() * 4 | 0;
  const c = { x: h % 2 ? k * B : along, y: h % 2 ? along : k * B, a: h * Math.PI / 2, v: 0, r: 16, hp: 100, h, ai: true, driven: false, color: `hsl(${R() * 360 | 0},65%,50%)` };
  setLane(c); cars.push(c);
}
function spawnPed() {
  let x, y; do { x = 40 + R() * (W - 80); y = 40 + R() * (W - 80); } while (inSolid(x, y) || Math.hypot(x - player.x, y - player.y) < 500);
  peds.push({ x, y, r: 8, a: R() * 6.28, hp: 30, flee: 0, turn: 0, color: `hsl(${R() * 360 | 0},50%,60%)` });
}
for (let i = 0; i < 35; i++) spawnCar();
for (let i = 0; i < 60; i++) spawnPed();

function toggleCar() {
  if (dead) return;
  if (player.car) {
    const c = player.car;
    player.x = c.x + Math.cos(c.a + Math.PI / 2) * 34; player.y = c.y + Math.sin(c.a + Math.PI / 2) * 34;
    collide(player); c.driven = false; player.car = null;
  } else {
    let best = null, bd = 60;
    for (const c of cars) { const d = Math.hypot(c.x - player.x, c.y - player.y); if (d < bd) { bd = d; best = c; } }
    if (best) { player.car = best; best.ai = false; best.driven = true; addHeat(12); }
  }
}

function shoot(x, y, a, from, w) {
  for (let i = 0; i < (w ? w.pel : 1); i++) {
    const s = a + (R() - .5) * (w ? w.sp : .2);
    bullets.push({ x, y, vx: Math.cos(s) * 800, vy: Math.sin(s) * 800, life: .8, from, dmg: w ? w.dmg : 8 });
  }
  sfx(from === 'p' ? 260 : 180, .08, 'square', .05);
}

// ---------- Updates ----------
function driveCar(c, dt) {
  const up = keys.KeyW || keys.ArrowUp, dn = keys.KeyS || keys.ArrowDown, l = keys.KeyA || keys.ArrowLeft, r = keys.KeyD || keys.ArrowRight;
  if (up) c.v += (c.v < 0 ? 500 : 320) * dt; else if (dn) c.v -= (c.v > 0 ? 500 : 200) * dt; else c.v *= 1 - 1.2 * dt;
  if (keys.Space) c.v *= 1 - 4 * dt;
  c.v = Math.max(-120, Math.min(380, c.v));
  c.a += ((r ? 1 : 0) - (l ? 1 : 0)) * 2.4 * Math.max(-1, Math.min(1, c.v / 140)) * dt;
}
function aiCar(c, dt) {
  const fx = c.x + DX[c.h] * 55, fy = c.y + DY[c.h] * 55;
  const chk = o => o !== c && Math.hypot(o.x - fx, o.y - fy) < 38;
  const blocked = chk(player) || peds.some(chk) || cars.some(chk);
  c.v += ((blocked ? 0 : 110) - c.v) * 3 * dt;
  let diff = c.h * Math.PI / 2 - c.a; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); c.a += diff * 8 * dt;
}
function updateCar(c, dt) {
  if (c.driven) driveCar(c, dt); else if (c.ai) aiCar(c, dt); else c.v *= 1 - 2 * dt;
  c.x += Math.cos(c.a) * c.v * dt; c.y += Math.sin(c.a) * c.v * dt;
  if (c.ai) {
    const al = c.h % 2 ? c.y : c.x, n = Math.round((al + c.pa) / 2 / B);
    if (n > 0 && n < 8 && (c.pa - n * B) * (al - n * B) < 0 && R() < .5) { c.h = (c.h + (R() < .5 ? 1 : 3)) % 4; setLane(c); }
    else if ((al < 40 && (c.h === 2 || c.h === 3)) || (al > W - 40 && (c.h === 0 || c.h === 1))) { c.h = (c.h + 2) % 4; setLane(c); }
    else c.pa = al;
  } else if (collide(c)) { if (Math.abs(c.v) > 150) c.hp -= Math.abs(c.v) / 8; c.v *= .5; }
}

function hurtPlayer(n) {
  if (player.inv > 0 || dead) return;
  player.hp -= n * (player.car ? .5 : 1); player.inv = .15;
  if (player.hp <= 0) { dead = 2.5; if (player.car) toggleCar(); wastedEl.style.display = 'flex'; }
}

function update(dt) {
  t += dt; player.inv -= dt; player.cd -= dt;
  if (dead > 0) {
    dead -= dt;
    if (dead <= 0) { dead = 0; player.hp = 100; player.x = 1600; player.y = 1600; heat = 0; money = Math.floor(money * .9); cops.length = 0; wastedEl.style.display = 'none'; }
  } else if (player.car) { player.x = player.car.x; player.y = player.car.y; }
  else {
    const mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const my = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    const l = Math.hypot(mx, my) || 1, sp = keys.ShiftLeft ? 190 : 120;
    player.x += mx / l * sp * dt; player.y += my / l * sp * dt; collide(player);
    player.a = Math.atan2(mouse.y - cv.height / 2, mouse.x - cv.width / 2);
    if (mouse.down && player.cd <= 0) { const w = WEAPONS[player.w]; player.cd = w.rate; shoot(player.x, player.y, player.a, 'p', w); }
  }
  cars.forEach(c => updateCar(c, dt));

  // Peds
  for (const p of peds) {
    p.turn -= dt; p.flee -= dt;
    if (p.turn <= 0) { p.a += (R() - .5) * 2; p.turn = 1 + R() * 2; }
    const sp = p.flee > 0 ? 150 : 40;
    p.x += Math.cos(p.a) * sp * dt; p.y += Math.sin(p.a) * sp * dt;
    if (collide(p)) p.a += Math.PI / 2;
  }

  // Cars hit people
  for (const c of cars) {
    if (Math.abs(c.v) < 60) continue;
    for (const p of peds) if (p.hp > 0 && Math.hypot(p.x - c.x, p.y - c.y) < 24) { p.hp = 0; if (c.driven) addHeat(20); }
    for (const o of cops) if (o.hp > 0 && Math.hypot(o.x - c.x, o.y - c.y) < 24) { o.hp = 0; if (c.driven) addHeat(40); }
    if (!c.driven && !player.car && Math.hypot(player.x - c.x, player.y - c.y) < 24) hurtPlayer(20);
  }

  // Wanted + cops
  if (t - lastCrime > 8) heat = Math.max(0, heat - 10 * dt);
  const want = stars() * 2;
  if (cops.length < want && R() < dt * 2) {
    const a = R() * 6.28; const o = { x: player.x + Math.cos(a) * 450, y: player.y + Math.sin(a) * 450, r: 10, hp: 60, cd: 1 };
    collide(o); cops.push(o);
  }
  for (const o of cops) {
    const dx = player.x - o.x, dy = player.y - o.y, d = Math.hypot(dx, dy) || 1; o.cd -= dt;
    if (stars() === 0) { o.x -= dx / d * 100 * dt; o.y -= dy / d * 100 * dt; }
    else {
      if (d > 160) { o.x += dx / d * 150 * dt; o.y += dy / d * 150 * dt; }
      if (d < 280 && o.cd <= 0 && !dead) { o.cd = .7; shoot(o.x, o.y, Math.atan2(dy, dx), 'c'); }
    }
    collide(o);
  }
  for (let i = cops.length - 1; i >= 0; i--) if (cops[i].hp <= 0 || (stars() === 0 && Math.hypot(cops[i].x - player.x, cops[i].y - player.y) > 700)) cops.splice(i, 1);

  // Bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    let kill = b.life <= 0 || inSolid(b.x, b.y);
    if (!kill && b.from === 'p') {
      for (const p of peds) if (p.hp > 0 && Math.hypot(p.x - b.x, p.y - b.y) < 12) { p.hp -= b.dmg; if (p.hp <= 0) money += 20 + (R() * 30 | 0); p.flee = 6; addHeat(p.hp <= 0 ? 25 : 12); kill = true; break; }
      if (!kill) for (const o of cops) if (o.hp > 0 && Math.hypot(o.x - b.x, o.y - b.y) < 12) { o.hp -= b.dmg; if (o.hp <= 0) money += 100; addHeat(o.hp <= 0 ? 60 : 20); kill = true; break; }
      if (!kill) for (const c of cars) if (Math.hypot(c.x - b.x, c.y - b.y) < 22) { c.hp -= b.dmg * .8; c.hitP = 1; kill = true; break; }
    } else if (!kill && b.from === 'c' && Math.hypot(player.x - b.x, player.y - b.y) < (player.car ? 20 : 12)) { hurtPlayer(8); kill = true; }
    if (kill) bullets.splice(i, 1);
  }

  // Exploding cars
  for (let i = cars.length - 1; i >= 0; i--) {
    const c = cars[i];
    if (c.hp <= 0) { const byP = c.hitP || c.driven; if (c.driven) toggleCar(); boom(c.x, c.y, byP); cars.splice(i, 1); spawnCar(); }
  }
  for (let i = fx.length - 1; i >= 0; i--) { fx[i].t += dt * 1.5; if (fx[i].t > 1) fx.splice(i, 1); }
  if (stars() > 0 && ((t * 1.6) | 0) !== (((t - dt) * 1.6) | 0)) sfx((t * 1.6 | 0) % 2 ? 700 : 900, .35, 'sine', .03);

  // Mission
  mission.t -= dt;
  if (!dead && Math.hypot(player.x - mission.x, player.y - mission.y) < 45 && (!mission.car || player.car)) { money += mission.reward; sfx(900, .3, 'sine', .15); newMission(); }
  else if (mission.t <= 0) newMission();

  // Dead peds -> blood, respawn
  for (let i = peds.length - 1; i >= 0; i--) if (peds[i].hp <= 0) {
    decals.push({ x: peds[i].x, y: peds[i].y }); if (decals.length > 80) decals.shift();
    peds.splice(i, 1); spawnPed();
  }
}

// ---------- Rendering ----------
function drawCar(c) {
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
  ctx.fillStyle = c.color; ctx.fillRect(-23, -12, 46, 24);
  ctx.fillStyle = '#9cf'; ctx.fillRect(4, -9, 9, 18);
  ctx.fillStyle = '#ff9'; ctx.fillRect(21, -10, 3, 5); ctx.fillRect(21, 5, 3, 5);
  ctx.restore();
}
const dot = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill(); };

function render() {
  const camX = player.x, camY = player.y;
  ctx.fillStyle = '#1b1b1b'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.save(); ctx.translate(cv.width / 2 - camX, cv.height / 2 - camY);
  ctx.fillStyle = '#3a7d3a'; ctx.fillRect(0, 0, W, W);
  ctx.fillStyle = '#333';
  for (let k = 0; k <= 8; k++) { ctx.fillRect(k * B - 60, 0, 120, W); ctx.fillRect(0, k * B - 60, W, 120); }
  ctx.strokeStyle = '#eee8'; ctx.lineWidth = 3; ctx.setLineDash([24, 20]);
  for (let k = 0; k <= 8; k++) { ctx.beginPath(); ctx.moveTo(k * B, 0); ctx.lineTo(k * B, W); ctx.moveTo(0, k * B); ctx.lineTo(W, k * B); ctx.stroke(); }
  ctx.setLineDash([]);
  for (const b of blocks) { ctx.fillStyle = b.park ? '#2f6a2f' : b.c; ctx.fillRect(b.x, b.y, b.w, b.h); if (!b.park) { ctx.fillStyle = '#0003'; ctx.fillRect(b.x + 10, b.y + 10, b.w - 20, b.h - 20); } }
  decals.forEach(d => dot(d.x, d.y, 6, '#611'));
  cars.forEach(drawCar);
  peds.forEach(p => dot(p.x, p.y, p.r, p.color));
  cops.forEach(o => { dot(o.x, o.y, o.r, '#14c'); dot(o.x, o.y, 4, '#fff'); });
  if (!player.car && !dead) {
    dot(player.x, player.y, player.r, '#e8c020');
    ctx.strokeStyle = '#222'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(player.x, player.y); ctx.lineTo(player.x + Math.cos(player.a) * 18, player.y + Math.sin(player.a) * 18); ctx.stroke();
  }
  ctx.fillStyle = '#ff6'; bullets.forEach(b => ctx.fillRect(b.x - 2, b.y - 2, 4, 4));
  fx.forEach(f => dot(f.x, f.y, 20 + f.t * 90, `rgba(255,${160 - f.t * 150 | 0},20,${1 - f.t})`));
  cars.forEach(c => { if (c.hp < 40) dot(c.x + (R() - .5) * 8, c.y + (R() - .5) * 8, 6 + R() * 5, '#555a'); });
  if (mission) { const p = 1 + Math.sin(t * 5) * .15; ctx.strokeStyle = '#fd0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(mission.x, mission.y, 40 * p, 0, 6.29); ctx.stroke(); dot(mission.x, mission.y, 12, '#fd0a'); }
  ctx.restore();

  // Day / night
  const hour = (9 + t / 10) % 24, dk = Math.max(0, Math.min(.65, (.1 - Math.cos((hour - 13) / 24 * 6.283)) * .7));
  if (dk > 0) {
    ctx.fillStyle = `rgba(5,10,40,${dk})`; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.globalCompositeOperation = 'lighter';
    cars.forEach(c => {
      const x = cv.width / 2 + c.x - camX + Math.cos(c.a) * 50, y = cv.height / 2 + c.y - camY + Math.sin(c.a) * 50;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 55); g.addColorStop(0, `rgba(255,240,150,${dk * .7})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 55, y - 55, 110, 110);
    });
    ctx.globalCompositeOperation = 'source-over';
  }

  // Minimap
  const S = 170, k = S / W, ox = 16, oy = cv.height - S - 16;
  ctx.fillStyle = '#000b'; ctx.fillRect(ox - 3, oy - 3, S + 6, S + 6);
  ctx.fillStyle = '#444'; ctx.fillRect(ox, oy, S, S);
  ctx.fillStyle = '#777'; solids.forEach(s => ctx.fillRect(ox + s.x * k, oy + s.y * k, s.w * k, s.h * k));
  cops.forEach(o => dot(ox + o.x * k, oy + o.y * k, 2.5, '#38f'));
  dot(ox + player.x * k, oy + player.y * k, 3.5, '#f33');

  if (mission) {
    dot(ox + mission.x * k, oy + mission.y * k, 4, '#fd0');
    const dx = mission.x - camX, dy = mission.y - camY, a = Math.atan2(dy, dx);
    const s = Math.min((cv.width / 2 - 30) / Math.abs(Math.cos(a) || 1e-3), (cv.height / 2 - 30) / Math.abs(Math.sin(a) || 1e-3));
    if (Math.hypot(dx, dy) > s) dot(cv.width / 2 + Math.cos(a) * s, cv.height / 2 + Math.sin(a) * s, 9, '#fd0');
    missionEl.textContent = (mission.car && !player.car ? 'Steal a car (F) and drive' : 'Go') + ' to the yellow marker · $' + mission.reward + ' · ' + Math.max(0, mission.t | 0) + 's';
  }
  moneyEl.textContent = '$' + money; weaponEl.textContent = WEAPONS[player.w].n + ' [' + (player.w + 1) + ']';
  clockEl.textContent = String(hour | 0).padStart(2, '0') + ':' + String((hour % 1) * 60 | 0).padStart(2, '0');
  hpEl.style.width = Math.max(0, player.hp) + '%';
  starEl.textContent = '★'.repeat(stars()) + '☆'.repeat(5 - stars());
}

newMission();
let last = performance.now();
(function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  update(dt); render(); requestAnimationFrame(loop);
})(last);
