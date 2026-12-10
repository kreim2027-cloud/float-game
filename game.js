/* game.js — mechanics exactly to his spec, one-thumb controls, state machine */
(function () {
  'use strict';
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d', { alpha: false });
  const W = 400;

  /* his numbers, unchanged */
  const PX_PER_M = 40;      // كل متر = 40 بكسل
  const ZONE_EVERY = 800;   // منطقة دعم كل 20 متر (20 × 40)
  const ZONE_LEN = 240;     // طول منطقة الدعم = 6 متر

  let H = 700, playerY = 520, dpr = 1;

  const G = {
    W: W, H: H, playerY: playerY, pos: 0, speed: 120, spawnGap: 300, state: 'menu',
    best: 0, time: 0, P: { x: 200, vx: 0, sm: 1, jumpT: 0 }, obs: [], parts: [],
    inZone: false, toZone: 20, zoneProgress: 0, jumpBtn: { x: W - 72, y: H - 94, r: 42 },
    ZONE_EVERY: ZONE_EVERY, ZONE_LEN: ZONE_LEN, sy: sy, jumpH: jumpH, meters: meters
  };
  const keys = {};
  let touchDir = 0, paused = false, overAt = 0, last = 0, partsCap = 90;

  function sy(y) { return playerY - (y - G.pos); }
  function inZone(y) { return y >= ZONE_EVERY && (y % ZONE_EVERY) < ZONE_LEN; }
  function meters() { return Math.floor(G.pos / PX_PER_M); }
  function jumpH() { return G.P.jumpT > 0 ? Math.sin(Math.PI * G.P.jumpT / 0.7) : 0; }
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- layout ---------- */
  function resize() {
    const vw = Math.max(280, window.innerWidth), vh = Math.max(400, window.innerHeight);
    let scale = vw / W, hLog = vh / scale;
    if (hLog < 700) { scale = vh / 700; hLog = 700; }
    hLog = Math.min(hLog, 1000);
    H = Math.round(hLog); playerY = H - 180;
    G.H = H; G.playerY = playerY;
    G.jumpBtn = { x: W - 70, y: H - 104, r: 41 };
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    cv.width = Math.round(W * scale * dpr);
    cv.height = Math.round(H * scale * dpr);
    cv.style.width = Math.round(W * scale) + 'px';
    cv.style.height = Math.round(H * scale) + 'px';
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  }

  /* ---------- obstacles (his spawn / update / hit rules) ---------- */
  const CAR_SKINS = ['car_silver', 'car_red', 'car_taxi', 'car_van'];
  const PED_SKINS = ['ped_blue', 'ped_abaya', 'ped_galabeya'];

  function spawnObstacle() {
    const y = G.pos + H + 80;
    if (inZone(y)) {
      G.obs.push({ type: 'cone', x: 70 + Math.random() * 260, y: y, w: 22, h: 22, vx: 0, vy: 0 });
      return;
    }
    if (Math.random() < 0.7) {
      const lane = Math.floor(Math.random() * 4);
      const oncoming = lane < 2;
      G.obs.push({
        type: 'car', x: 80 + lane * 80, y: y, w: 38, h: 70, vx: 0, vy: oncoming ? -140 : 70,
        oncoming: oncoming, sprite: CAR_SKINS[Math.floor(Math.random() * CAR_SKINS.length)]
      });
    } else {
      const fromLeft = Math.random() < 0.5;
      const v = 40 + Math.random() * 30;
      G.obs.push({
        type: 'ped', x: fromLeft ? 20 : 380, y: y, w: 18, h: 18, vx: fromLeft ? v : -v, vy: 0,
        sprite: PED_SKINS[Math.floor(Math.random() * PED_SKINS.length)]
      });
    }
  }

  function updateObstacles(dt) {
    G.spawnGap -= G.speed * G.P.sm * dt;
    if (G.spawnGap <= 0) {
      spawnObstacle();
      G.spawnGap = Math.max(160, 450 - meters() * 2);
    }
    for (const o of G.obs) { o.y += o.vy * dt; o.x += o.vx * dt; }
    for (let i = G.obs.length - 1; i >= 0; i--) {
      const o = G.obs[i];
      if (o.y < G.pos - 250 || o.x < -40 || o.x > 440) G.obs.splice(i, 1);
    }
  }

  function checkHits() {
    const h = jumpH();
    for (const o of G.obs) {
      if (o.type === 'cone' && h > 0.4) continue;
      const hitX = Math.abs(o.x - G.P.x) < o.w / 2 + 16;
      const hitY = Math.abs(o.y - G.pos) < o.h / 2 + 16;
      if (hitX && hitY) { gameOver(); return; }
    }
  }

  /* ---------- player (his accel / drag / clamps) ---------- */
  function updatePlayer(dt) {
    const P = G.P;
    const left = keys.ArrowLeft || keys.KeyA || keys.a || touchDir < 0;
    const right = keys.ArrowRight || keys.KeyD || keys.d || touchDir > 0;
    const steer = (right ? 1 : 0) - (left ? 1 : 0);

    const z = inZone(G.pos);
    const accel = z ? 600 : 260;
    const drag = z ? 4 : 0.8;

    P.vx += steer * accel * dt;
    P.vx -= P.vx * drag * dt;
    P.x += P.vx * dt;

    if (P.x < 60) { P.x = 60; P.vx = Math.abs(P.vx) * 0.5; }
    if (P.x > 340) { P.x = 340; P.vx = -Math.abs(P.vx) * 0.5; }

    const target = (keys.ArrowDown || keys.KeyS || keys.s) ? 0.6 : (keys.ArrowUp || keys.KeyW || keys.w) ? 1.4 : 1;
    P.sm += (target - P.sm) * 3 * dt;

    if (P.jumpT > 0) {
      P.jumpT += dt;
      if (P.jumpT >= 0.7) { P.jumpT = 0; splash(8, .9); }
    }
  }

  function updateWorld(dt) {
    G.speed = Math.min(120 + meters() * 1.2, 260);
    G.pos += G.speed * G.P.sm * dt;
  }

  /* ---------- particles ---------- */
  function part(x, y, vx, vy, r, life, c, a) {
    if (G.parts.length > partsCap) return;
    G.parts.push({ x: x, y: y, vx: vx, vy: vy, r: r, life: life, max: life, c: c, a: a === undefined ? .85 : a });
  }
  function splash(n, power) {
    for (let i = 0; i < n; i++) {
      const ang = rnd(-Math.PI, 0);
      part(G.P.x + rnd(-18, 18), playerY + rnd(-4, 8), Math.cos(ang) * rnd(30, 110) * power,
        Math.sin(ang) * rnd(20, 90) * power, rnd(1.4, 3.4), rnd(.28, .6), 'rgba(232,250,255,.95)', .9);
    }
  }
  function wake(dt) {
    const n = G.speed > 190 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      part(G.P.x + rnd(-22, 22), playerY + rnd(6, 22), rnd(-26, 26) - G.P.vx * .12, rnd(30, 90),
        rnd(1, 2.6), rnd(.3, .65), 'rgba(215,245,255,.85)', .55);
    }
  }
  function updateParts(dt) {
    for (let i = G.parts.length - 1; i >= 0; i--) {
      const p = G.parts[i];
      p.life -= dt;
      if (p.life <= 0) { G.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 30 * dt;
    }
  }

  /* ---------- state ---------- */
  function startGame() {
    G.pos = 0; G.speed = 120; G.spawnGap = 300;
    G.P.x = 200; G.P.vx = 0; G.P.sm = 1; G.P.jumpT = 0;
    G.obs.length = 0; G.parts.length = 0;
    G.state = 'play';
  }
  function gameOver() {
    if (G.state !== 'play') return;
    G.state = 'over';
    overAt = performance.now();
    G.best = Math.max(G.best, meters());
    try { localStorage.setItem('float_best_v1', String(G.best)); } catch (e) {}
    splash(16, 1.25);
  }
  function restart() { startGame(); }
  function tryJump() { if (inZone(G.pos) && G.P.jumpT === 0) { G.P.jumpT = 0.0001; splash(6, .7); } }

  /* ---------- update ---------- */
  function update(dt) {
    G.time += dt;
    if (G.state !== 'play') { updateParts(dt); return; }
    updateWorld(dt);
    updatePlayer(dt);
    updateObstacles(dt);
    checkHits();
    wake(dt);
    updateParts(dt);

    const z = inZone(G.pos);
    G.inZone = z;
    if (z) { G.toZone = 0; G.zoneProgress = 1; }
    else {
      const nextZone = (Math.floor(G.pos / ZONE_EVERY) + 1) * ZONE_EVERY;
      G.toZone = Math.ceil((nextZone - G.pos) / PX_PER_M);
      G.zoneProgress = 1 - (nextZone - G.pos) / ZONE_EVERY;
    }
  }

  /* ---------- draw ---------- */
  function draw() {
    ctx.clearRect(0, 0, W, H);
    window.R.drawWorld(ctx, G);
    if (G.state === 'play') window.R.drawHUD(ctx, G);
    else if (G.state === 'menu') { window.R.drawMenu(ctx, G); }
    else { window.R.drawOver(ctx, G); }
  }

  function loop(t) {
    const dt = Math.min((t - last) / 1000, 0.05);
    last = t;
    if (!paused) update(dt); else G.time += dt;
    draw();
    requestAnimationFrame(loop);
  }

  /* ---------- input ---------- */
  const R = () => cv.getBoundingClientRect();
  function toLogical(e) {
    const r = R();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  let ptrId = null, ptrMode = null;
  function dirFrom(p) { return p.x < W / 2 ? -1 : 1; }
  function inJumpBtn(p) {
    const b = G.jumpBtn;
    return (p.x - b.x) * (p.x - b.x) + (p.y - b.y) * (p.y - b.y) < (b.r + 14) * (b.r + 14);
  }

  cv.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    const p = toLogical(e);
    if (G.state === 'menu') { startGame(); return; }
    if (G.state === 'over') { if (performance.now() - overAt > 450) restart(); return; }
    if (inJumpBtn(p)) { ptrId = e.pointerId; ptrMode = 'btn'; tryJump(); return; }
    ptrId = e.pointerId; ptrMode = 'dir'; touchDir = dirFrom(p);
    if (cv.setPointerCapture) { try { cv.setPointerCapture(e.pointerId); } catch (err) {} }
  }, { passive: false });

  cv.addEventListener('pointermove', function (e) {
    if (e.pointerId !== ptrId || ptrMode !== 'dir') return;
    e.preventDefault();
    touchDir = dirFrom(toLogical(e));
  }, { passive: false });

  function endPtr(e) {
    if (e.pointerId !== ptrId) return;
    ptrId = null; ptrMode = null; touchDir = 0;
  }
  cv.addEventListener('pointerup', endPtr);
  cv.addEventListener('pointercancel', endPtr);
  cv.addEventListener('pointerleave', endPtr);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  addEventListener('keydown', function (e) {
    keys[e.code] = true; keys[e.key] = true;
    if (e.code === 'Space' || e.code === 'Enter' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (G.state === 'menu') startGame();
      else if (G.state === 'over') restart();
      else tryJump();
    }
    if (e.key === 'r' || e.key === 'R') restart();
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
  });
  addEventListener('keyup', function (e) { keys[e.code] = false; keys[e.key] = false; });
  addEventListener('blur', function () { for (const k in keys) keys[k] = false; touchDir = 0; });
  addEventListener('resize', resize);
  addEventListener('orientationchange', function () { setTimeout(resize, 120); });

  /* ---------- boot ---------- */
  resize();
  try { G.best = parseInt(localStorage.getItem('float_best_v1') || '0', 10) || 0; } catch (e) { G.best = 0; }
  const loader = document.getElementById('load'), lbar = document.getElementById('lb');
  window.R.loadAssets(function (f) { if (lbar) lbar.style.width = Math.round(f * 100) + '%'; }).then(function () {
    const fonts = document.fonts ? Promise.all([
      document.fonts.load("900 40px 'Cairo'"), document.fonts.load("700 16px 'Cairo'"), document.fonts.load("600 14px 'Cairo'")
    ]).catch(() => {}) : Promise.resolve();
    return fonts.then(() => document.fonts ? document.fonts.ready : null);
  }).then(function () {
    if (loader) { loader.classList.add('gone'); setTimeout(() => loader.remove(), 400); }
    G.ready = true;
    requestAnimationFrame(function (t) { last = t; requestAnimationFrame(loop); });
  });

  /* ---------- test / debug hook ---------- */
  window.__float = {
    get ready() { return !!G.ready; },
    get state() { return G.state; },
    get pos() { return G.pos; }, set pos(v) { G.pos = v; },
    get meters() { return meters(); },
    get H() { return H; },
    get playerY() { return playerY; },
    get inZone() { return inZone(G.pos); },
    get best() { return G.best; },
    get toZone() { return G.toZone; },
    get obs() { return G.obs.map(o => ({ type: o.type, x: o.x, y: o.y, vx: o.vx, vy: o.vy, oncoming: !!o.oncoming })); },
    get player() { return { x: G.P.x, vx: G.P.vx, sm: G.P.sm, jumpT: G.P.jumpT, jumpH: jumpH() }; },
    zoneStart: (k) => k * ZONE_EVERY,
    ZONE_EVERY, ZONE_LEN, PX_PER_M,
    start: startGame, restart: restart, jump: tryJump, over: gameOver, spawn: spawnObstacle,
    clearObs: () => { G.obs.length = 0; },
    addObs: (o) => { G.obs.push(Object.assign({ vx: 0, vy: 0 }, o)); },
    addPed: (o) => { G.obs.push(Object.assign({ type: 'ped', w: 18, h: 18, vx: 50, vy: 0, sprite: 'ped_blue' }, o)); },
    addCar: (o) => { G.obs.push(Object.assign({ type: 'car', w: 38, h: 70, vx: 0, vy: 0, oncoming: false, sprite: 'car_red' }, o)); },
    yFor: (screenY) => G.pos + (playerY - screenY),
    setState: (s) => { G.state = s; },
    resetJump: () => { G.P.jumpT = 0; },
    setP: (x, vx) => { G.P.x = x; if (vx !== undefined) G.P.vx = vx; },
    setSpeed: (v) => { G.speed = v; },
    pause: (v) => { paused = !!v; },
    step: (dt, n) => { for (let i = 0; i < (n || 1); i++) update(dt || 0.016); },
    draw: draw,
    jumpBtn: () => ({ x: G.jumpBtn.x, y: G.jumpBtn.y, r: G.jumpBtn.r }),
    steer: (d) => { touchDir = d; }
  };
})();
