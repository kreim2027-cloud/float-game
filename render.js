/* render.js — world art, sprites, HUD for لعبة العوامة في الشارع */
(function () {
  'use strict';
  const W = 400;
  const ASSETS = {
    hero_tube: 'assets/hero_tube.png', fallen: 'assets/fallen.png',
    car_silver: 'assets/car_silver.png', car_red: 'assets/car_red.png',
    car_taxi: 'assets/car_taxi.png', car_van: 'assets/car_van.png',
    ped_blue: 'assets/ped_blue.png', ped_abaya: 'assets/ped_abaya.png', ped_galabeya: 'assets/ped_galabeya.png',
    worker: 'assets/worker.png', cone: 'assets/cone.png', pipe: 'assets/pipe.png', splash: 'assets/splash.png',
    palm: 'assets/palm.png', kiosk: 'assets/kiosk.png', pots: 'assets/pots.png',
    lamp: 'assets/lamp.png', cart: 'assets/cart.png'
  };
  const IMG = {};
  let noise = null, vig = null, vigH = 0, vigW = 0;

  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function shadow(ctx, x, y, rx, ry, a) {
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  function spr(ctx, img, cx, cy, w, h, rot) {
    if (!img) return;
    ctx.save(); ctx.translate(cx, cy); if (rot) ctx.rotate(rot);
    ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore();
  }
  function makeNoise() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); const d = g.createImageData(128, 128);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = 120 + Math.random() * 135;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    return c;
  }

  function loadAssets(onProgress) {
    const keys = Object.keys(ASSETS); let done = 0;
    return Promise.all(keys.map((k) => new Promise((res) => {
      const im = new Image();
      im.onload = () => { IMG[k] = im; if (++done % 4 === 0 && onProgress) onProgress(done / keys.length); res(); };
      im.onerror = () => { console.error('asset failed: ' + ASSETS[k]); if (++done % 4 === 0 && onProgress) onProgress(done / keys.length); res(); };
      im.src = ASSETS[k];
    }))).then(() => { if (onProgress) onProgress(1); noise = makeNoise(); });
  }

  /* ---------------- ground ---------------- */
  function drawSidewalk(ctx, G) {
    const H = G.H, SW = 40, step = 46, off = G.pos % step;
    ctx.fillStyle = '#b5a086'; ctx.fillRect(0, 0, SW, H); ctx.fillRect(W - SW, 0, SW, H);
    ctx.strokeStyle = 'rgba(84,64,44,.22)'; ctx.lineWidth = 1;
    for (let y = -step + off; y < H + step; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(SW - 7, y + .5);
      ctx.moveTo(W - SW + 7, y + .5); ctx.lineTo(W, y + .5); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(84,64,44,.16)';
    ctx.beginPath(); ctx.moveTo(18.5, 0); ctx.lineTo(18.5, H); ctx.moveTo(W - 18.5, 0); ctx.lineTo(W - 18.5, H); ctx.stroke();
    // kerb stone
    ctx.fillStyle = '#e0d3b8'; ctx.fillRect(SW - 7, 0, 7, H); ctx.fillRect(W - SW, 0, 7, H);
    ctx.fillStyle = 'rgba(255,255,255,.30)'; ctx.fillRect(SW - 7, 0, 2, H); ctx.fillRect(W - SW, 0, 2, H);
    ctx.fillStyle = 'rgba(120,100,75,.35)'; ctx.fillRect(SW - 1, 0, 1, H); ctx.fillRect(W - SW, 0, 1, H);
    // kerb shadow spilling on the asphalt
    let g = ctx.createLinearGradient(SW, 0, SW + 12, 0);
    g.addColorStop(0, 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(SW, 0, 12, H);
    g = ctx.createLinearGradient(W - SW, 0, W - SW - 12, 0);
    g.addColorStop(0, 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(W - SW - 12, 0, 12, H);
    // scattered sidewalk life
    const STEP = 148;
    const k0 = Math.floor((G.pos - 260) / STEP), k1 = Math.floor((G.pos + H + 260) / STEP);
    for (let k = k0; k <= k1; k++) {
      for (let s = 0; s < 2; s++) {
        const r = hash(k * 3.7 + s * 11.3);
        if (r > .82) continue;
        const wy = k * STEP + hash(k + s * 5.1) * 70;
        const y = G.sy(wy); if (y < -120 || y > H + 120) continue;
        const cx = s === 0 ? 19 : W - 19;
        const t = hash(k * 2.3 + s * 7.7);
        if (t < .30) { shadow(ctx, cx + 4, y + 10, 26, 12, .26); spr(ctx, IMG.palm, cx, y, 58, 58, 0); }
        else if (t < .52) { shadow(ctx, cx + 3, y + 12, 27, 11, .30); spr(ctx, IMG.kiosk, cx, y, 46, 42, 0); }
        else if (t < .72) { shadow(ctx, cx + 3, y + 11, 24, 10, .30); spr(ctx, IMG.cart, cx, y, 44, 40, 0); }
        else if (t < .88) {
          const lg = ctx.createRadialGradient(cx, y, 2, cx, y, 26);
          lg.addColorStop(0, 'rgba(255,226,160,.35)'); lg.addColorStop(1, 'rgba(255,226,160,0)');
          ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(cx, y, 26, 0, 7); ctx.fill();
          spr(ctx, IMG.lamp, cx, y, 34, 34, 0);
        }
        else { shadow(ctx, cx + 3, y + 8, 20, 9, .28); spr(ctx, IMG.pots, cx, y, 36, 33, 0); }
      }
    }
  }

  function drawAsphalt(ctx, G) {
    const H = G.H, SW = 40;
    ctx.fillStyle = '#4a4744'; ctx.fillRect(SW, 0, W - SW * 2, H);
    // asphalt grain
    if (noise) {
      ctx.save(); ctx.beginPath(); ctx.rect(SW, 0, W - SW * 2, H); ctx.clip();
      const p = ctx.createPattern(noise, 'repeat');
      ctx.globalAlpha = .075; ctx.fillStyle = p;
      ctx.translate(0, G.pos % 256); ctx.fillRect(SW, -256, W - SW * 2, H + 512);
      ctx.restore();
    }
    // warm light pooling down the middle of the street
    let g = ctx.createLinearGradient(SW, 0, W - SW, 0);
    g.addColorStop(0, 'rgba(0,0,0,.26)'); g.addColorStop(.5, 'rgba(255,232,190,.11)'); g.addColorStop(1, 'rgba(0,0,0,.26)');
    ctx.fillStyle = g; ctx.fillRect(SW, 0, W - SW * 2, H);
    // patches and manholes scrolling with the road
    const STEP = 430;
    const k0 = Math.floor((G.pos - 200) / STEP), k1 = Math.floor((G.pos + H + 200) / STEP);
    for (let k = k0; k <= k1; k++) {
      const y = G.sy(k * STEP + hash(k) * 220);
      if (y < -60 || y > H + 60) continue;
      const x = 80 + hash(k + 4.4) * 240;
      ctx.save(); ctx.globalAlpha = .5; ctx.strokeStyle = '#2c2f34'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(30,33,37,.55)'; ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(200,200,200,.10)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.stroke(); ctx.restore();
    }
    // tyre wear: two soft darker bands per lane
    ctx.save(); ctx.globalAlpha = .16; ctx.fillStyle = '#22262b';
    for (const lx of [80, 160, 240, 320]) { ctx.fillRect(lx - 26, 0, 11, H); ctx.fillRect(lx + 15, 0, 11, H); }
    ctx.restore();
    // tar repair lines
    const TSTEP = 520;
    const t0 = Math.floor((G.pos - 200) / TSTEP), t1 = Math.floor((G.pos + H + 200) / TSTEP);
    ctx.save(); ctx.strokeStyle = 'rgba(24,26,29,.55)'; ctx.lineCap = 'round';
    for (let k = t0; k <= t1; k++) {
      const y = G.sy(k * TSTEP + hash(k * 9.1) * 300);
      if (y < -80 || y > H + 80) continue;
      const x0 = 60 + hash(k * 4.4) * 200;
      ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x0, y);
      ctx.bezierCurveTo(x0 + 30, y + 24, x0 - 10, y + 50, x0 + 26, y + 78); ctx.stroke();
    }
    ctx.restore();
    // lane dashes (his numbers: lines at 120/200/280, 4px wide, 40 on 40 off)
    const off = G.pos % 80;
    ctx.fillStyle = 'rgba(238,236,228,.55)';
    for (const x of [120, 200, 280]) for (let y = -80 + off; y < H; y += 80) ctx.fillRect(x - 2, y, 4, 40);
    // solid edge lines
    ctx.fillStyle = 'rgba(238,236,228,.30)'; ctx.fillRect(SW + 5, 0, 3, H); ctx.fillRect(W - SW - 8, 0, 3, H);
  }

  function drawZones(ctx, G) {
    const H = G.H, ZE = G.ZONE_EVERY, ZL = G.ZONE_LEN;
    const k0 = Math.max(1, Math.floor((G.pos - ZL) / ZE));
    for (let k = k0; k <= k0 + 2; k++) {
      const y0 = k * ZE, top = G.sy(y0 + ZL), h = ZL;
      if (top > H + 80 || top + h < -80) continue;
      const midY = G.sy(y0 + 120), t = G.time;
      // wet sheen, fading at both ends of the zone
      let g = ctx.createLinearGradient(0, top, 0, top + h);
      g.addColorStop(0, 'rgba(88,150,185,0)');
      g.addColorStop(.16, 'rgba(88,150,185,.26)');
      g.addColorStop(.5, 'rgba(88,150,185,.30)');
      g.addColorStop(.84, 'rgba(88,150,185,.26)');
      g.addColorStop(1, 'rgba(88,150,185,0)');
      ctx.fillStyle = g; ctx.fillRect(40, top, W - 80, h);
      // irregular puddles
      for (let i = 0; i < 4; i++) {
        const px = 80 + hash(k * 5.1 + i * 2.7) * 240;
        const py = top + 34 + hash(k * 3.3 + i * 6.1) * (h - 68);
        const rx = 30 + hash(k + i) * 26, ry = 13 + hash(k * 2 + i) * 9;
        const pg = ctx.createRadialGradient(px, py, 1, px, py, rx);
        pg.addColorStop(0, 'rgba(178,222,242,.34)'); pg.addColorStop(1, 'rgba(178,222,242,0)');
        ctx.fillStyle = pg; ctx.beginPath(); ctx.ellipse(px, py, rx, ry, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(235,250,255,.20)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(px - rx * .18, py - ry * .22, rx * .5, ry * .4, -.3, 0, 7); ctx.stroke();
      }
      // the main pool: a few overlapping blobs so it never reads as an egg
      ctx.save();
      // deep-water rim first so the pool separates from the wet road
      ctx.fillStyle = 'rgba(28,84,120,.45)';
      ctx.beginPath(); ctx.ellipse(290, midY + 1, 51, 30, 0, 0, 7); ctx.fill();
      const blobs = [[0, 0, 46, 26], [-30, 7, 27, 15], [26, -5, 25, 14], [9, 13, 29, 15]];
      for (const bl of blobs) {
        const pg = ctx.createRadialGradient(290 + bl[0], midY + bl[1], 2, 290 + bl[0], midY + bl[1], bl[2]);
        pg.addColorStop(0, 'rgba(198,240,255,.95)'); pg.addColorStop(.5, 'rgba(96,186,226,.92)');
        pg.addColorStop(1, 'rgba(46,120,165,.12)');
        ctx.fillStyle = pg; ctx.beginPath(); ctx.ellipse(290 + bl[0], midY + bl[1], bl[2], bl[3], 0, 0, 7); ctx.fill();
      }
      // sky reflection on the water
      ctx.strokeStyle = 'rgba(226,246,255,.80)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(292, midY - 3, 36, 17, .07, .5, 2.1); ctx.stroke();
      ctx.strokeStyle = 'rgba(70,120,150,.30)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(290, midY + 15, 42, 11, 0, .2, 2.9); ctx.stroke();
      // ripples
      for (let i = 0; i < 2; i++) {
        const ph = (t * .55 + i * .5) % 1;
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.30 * (1 - ph)).toFixed(3) + ')';
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.ellipse(290, midY, 14 + ph * 33, 8 + ph * 18, 0, 0, 7); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,.65)';
      ctx.beginPath(); ctx.ellipse(271, midY - 11, 11, 2.6, -.45, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(301, midY + 9, 6, 1.8, .35, 0, 7); ctx.fill();
      ctx.restore();
      // burst pipe against the right kerb, water spraying into the road
      spr(ctx, IMG.pipe, 378, midY - 6, 96, 96, -Math.PI / 2);
      const pulse = .80 + Math.sin(t * 6.5) * .13;
      spr(ctx, IMG.splash, 352, midY, 66 * pulse, 66 * pulse, 0);
      // the worker fixing it
      shadow(ctx, 374, midY + 40, 20, 9, .32);
      spr(ctx, IMG.worker, 373, midY + 28, 50, 47, 0);
      // cones on the kerb line, clear of the lanes
      spr(ctx, IMG.cone, 47, top + 14, 24, 24, 0);
      spr(ctx, IMG.cone, 353, top + 14, 24, 24, 0);
      spr(ctx, IMG.cone, 47, top + h - 14, 22, 22, 0);
      spr(ctx, IMG.cone, 353, top + h - 14, 22, 22, 0);
    }
  }

  function drawObstacles(ctx, G) {
    for (const o of G.obs) {
      const y = G.sy(o.y);
      if (y < -120 || y > G.H + 120) continue;
      if (o.type === 'car') {
        shadow(ctx, o.x + 2, y + 4, o.w * .58, o.h * .46, .34);
        if (o.oncoming) {  // coming at us: light cone in front, headlamps lit
          const fy = y + o.h * .58, reach = o.h * 1.5;
          const gl = ctx.createLinearGradient(0, fy, 0, fy + reach);
          gl.addColorStop(0, 'rgba(255,244,206,.34)'); gl.addColorStop(1, 'rgba(255,244,206,0)');
          ctx.fillStyle = gl;
          ctx.beginPath(); ctx.moveTo(o.x - o.w * .40, fy); ctx.lineTo(o.x + o.w * .40, fy);
          ctx.lineTo(o.x + o.w * 1.05, fy + reach); ctx.lineTo(o.x - o.w * 1.05, fy + reach);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,252,235,.95)';
          ctx.beginPath(); ctx.arc(o.x - o.w * .30, y + o.h * .40, 2.6, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.arc(o.x + o.w * .30, y + o.h * .40, 2.6, 0, 7); ctx.fill();
        } else {           // driving away: red tail lights at the back
          ctx.fillStyle = 'rgba(255,72,60,.95)';
          ctx.beginPath(); ctx.arc(o.x - o.w * .30, y - o.h * .42, 2.4, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.arc(o.x + o.w * .30, y - o.h * .42, 2.4, 0, 7); ctx.fill();
        }
        spr(ctx, IMG[o.sprite], o.x, y, o.w, o.h, o.oncoming ? Math.PI : 0);
      } else if (o.type === 'ped') {
        shadow(ctx, o.x + 2, y + 6, 13, 6, .30);
        spr(ctx, IMG[o.sprite], o.x, y, 34, 34, o.vx > 0 ? 0 : Math.PI);
      } else {
        shadow(ctx, o.x + 1, y + 3, 13, 6, .30);
        spr(ctx, IMG.cone, o.x, y, 25, 25, 0);
      }
    }
  }

  function drawParticles(ctx, G) {
    for (const p of G.parts) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = a * p.a;
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.4 - a * .4), 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayer(ctx, G) {
    if (G.state === 'menu') return;
    const P = G.P, H = G.H;
    const h = G.jumpH(), y = G.playerY - h * 40;
    const size = 70 * (1 + h * .18);
    if (G.state === 'over') {
      shadow(ctx, P.x + 44, G.playerY + 6, 30, 14, .30);
      spr(ctx, IMG.hero_tube, P.x + 46, G.playerY - 2, 58, 58, .7);
      shadow(ctx, P.x, G.playerY + 10, 26, 12, .32);
      spr(ctx, IMG.fallen, P.x - 4, G.playerY - 6, 62, 70, 0);
      return;
    }
    // wet wake under the tube
    ctx.save(); ctx.globalAlpha = .30;
    const wg = ctx.createRadialGradient(P.x, G.playerY + 16, 2, P.x, G.playerY + 16, 44);
    wg.addColorStop(0, 'rgba(220,245,255,.85)'); wg.addColorStop(1, 'rgba(200,235,255,0)');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.ellipse(P.x, G.playerY + 18, 34, 20, 0, 0, 7); ctx.fill();
    ctx.restore();
    shadow(ctx, P.x, G.playerY + 14 + h * 16, 31 - h * 13, 15 - h * 6, .36 - h * .22);
    spr(ctx, IMG.hero_tube, P.x, y, size, size, clamp(P.vx / 1400, -.22, .22));
  }

  function drawWorld(ctx, G) {
    drawSidewalk(ctx, G);
    drawAsphalt(ctx, G);
    drawZones(ctx, G);
    drawObstacles(ctx, G);
    drawParticles(ctx, G);
    drawPlayer(ctx, G);
    // vignette
    if (!vig || vigH !== G.H) {
      vigH = G.H; vig = ctx.createRadialGradient(W / 2, G.H * .52, G.H * .28, W / 2, G.H * .52, G.H * .78);
      vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,.42)');
    }
    ctx.fillStyle = vig; ctx.fillRect(0, 0, W, G.H);
    const sun = ctx.createLinearGradient(0, 0, W * .7, G.H);
    sun.addColorStop(0, 'rgba(255,214,150,.10)'); sun.addColorStop(.55, 'rgba(255,214,150,.03)');
    sun.addColorStop(1, 'rgba(30,40,60,.10)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, W, G.H);
  }

  /* ---------------- HUD ---------------- */
  function txt(ctx, s, x, y, size, weight, color, align, dir) {
    ctx.font = weight + ' ' + size + "px 'Cairo',system-ui,sans-serif";
    ctx.fillStyle = color; ctx.textAlign = align || 'right';
    ctx.direction = dir || 'rtl';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(s, x, y);
  }

  function drawHUD(ctx, G) {
    const H = G.H, m = G.meters(), z = G.inZone;
    // top scrim so the HUD always reads over the world
    let sc = ctx.createLinearGradient(0, 0, 0, 150);
    sc.addColorStop(0, 'rgba(5,11,17,.80)'); sc.addColorStop(.62, 'rgba(5,11,17,.42)'); sc.addColorStop(1, 'rgba(5,11,17,0)');
    ctx.fillStyle = sc; ctx.fillRect(0, 0, W, 150);

    // distance card (top-right, RTL)
    ctx.save();
    ctx.fillStyle = 'rgba(6,14,20,.62)'; rr(ctx, W - 128, 12, 116, 58, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
    txt(ctx, 'المسافة', W - 26, 32, 12, '600', 'rgba(206,230,245,.82)', 'right');
    txt(ctx, m + ' م', W - 26, 62, 25, '900', '#ffffff', 'right');

    // best card (top-left)
    ctx.save();
    ctx.fillStyle = 'rgba(6,14,20,.52)'; rr(ctx, 12, 12, 104, 34, 11); ctx.fill();
    ctx.restore();
    txt(ctx, 'أفضل', 28, 34, 11, '600', 'rgba(206,230,245,.75)', 'left');
    txt(ctx, G.best + ' م', 112, 34, 14, '800', '#ffe082', 'right');

    // next-zone progress
    const prog = z ? 1 : G.zoneProgress;
    ctx.save();
    ctx.fillStyle = 'rgba(6,14,20,.55)'; rr(ctx, W / 2 - 106, 78, 212, 22, 11); ctx.fill();
    ctx.save(); rr(ctx, W / 2 - 104, 80, 208, 18, 9); ctx.clip();
    const bw = 208 * clamp(prog, 0, 1);
    const bg = ctx.createLinearGradient(W / 2 + 104 - bw, 0, W / 2 + 104, 0);
    bg.addColorStop(0, 'rgba(79,195,247,.35)'); bg.addColorStop(1, 'rgba(120,220,255,.95)');
    ctx.fillStyle = bg; ctx.fillRect(W / 2 + 104 - bw, 80, bw, 18);
    ctx.restore();
    ctx.restore();
    if (z) txt(ctx, 'منطقة دعم', W / 2, 94, 12, '800', '#04222e', 'center');
    else txt(ctx, 'الدعم بعد ' + G.toZone + ' م', W / 2, 94, 12, '700', '#dbeeff', 'center');

    if (z) {
      const pulse = .55 + Math.sin(G.time * 5) * .22;
      ctx.save(); ctx.globalAlpha = pulse;
      ctx.fillStyle = 'rgba(255,226,60,.92)'; rr(ctx, W / 2 - 112, 106, 224, 24, 12); ctx.fill();
      ctx.restore();
      txt(ctx, 'تحكم أحسن + تقدر تنط', W / 2, 123, 12.5, '800', '#1a1200', 'center');
    }

    // jump button
    const jb = G.jumpBtn, on = z && G.state === 'play';
    ctx.save();
    ctx.globalAlpha = on ? .97 : .42;
    const jg = ctx.createRadialGradient(jb.x, jb.y - 8, 4, jb.x, jb.y, jb.r);
    jg.addColorStop(0, on ? '#9fe0ff' : '#5d7a8c'); jg.addColorStop(1, on ? '#1a86c9' : '#2f4048');
    ctx.fillStyle = jg; ctx.beginPath(); ctx.arc(jb.x, jb.y, jb.r, 0, 7); ctx.fill();
    ctx.strokeStyle = on ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.22)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
    txt(ctx, 'نط', jb.x, jb.y + 9, 20, '900', on ? '#03212f' : 'rgba(215,232,242,.6)', 'center');
    if (!on) txt(ctx, 'في الدعم بس', jb.x, jb.y + jb.r + 15, 10.5, '600', 'rgba(200,225,240,.55)', 'center');

    txt(ctx, 'المس نص الشمال أو اليمين تلف', W / 2, H - 12, 11, '600', 'rgba(210,232,245,.40)', 'center');
  }

  function drawMenu(ctx, G) {
    const H = G.H;
    ctx.save();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(4,10,16,.80)'); g.addColorStop(.42, 'rgba(4,10,16,.62)');
    g.addColorStop(.72, 'rgba(4,10,16,.42)'); g.addColorStop(1, 'rgba(4,10,16,.72)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // hero: the tube itself
    const hy = H * .615;
    const glow = ctx.createRadialGradient(W / 2, hy, 8, W / 2, hy, 130);
    glow.addColorStop(0, 'rgba(255,190,90,.30)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(W / 2, hy, 130, 0, 7); ctx.fill();
    shadow(ctx, W / 2, hy + 46, 52, 22, .40);
    spr(ctx, IMG.hero_tube, W / 2, hy, 126, 126, Math.sin(G.time * .8) * .05);
    txt(ctx, 'العوامة', W / 2, H * .215, 54, '900', '#ffffff', 'center');
    txt(ctx, 'في الشارع', W / 2, H * .215 + 32, 19, '700', '#8fd8ff', 'center');
    const lines = [
      'عوامة بتنزلق في الشارع، من فوق',
      'المس نص الشمال أو اليمين تلف — بزحلقة',
      'عربيات وناس، وخبطة واحدة وتقع'
    ];
    lines.forEach((l, i) => txt(ctx, l, W / 2, H * .215 + 74 + i * 24, 13.5, '600', 'rgba(226,240,250,.88)', 'center'));
    txt(ctx, 'جوه منطقة الدعم بس تقدر تنط', W / 2, H * .215 + 74 + lines.length * 24 + 10, 13.5, '800', '#ffe082', 'center');
    const a = .58 + Math.sin(G.time * 3) * .42;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(79,195,247,.95)'; rr(ctx, W / 2 - 82, H * .815, 164, 50, 25); ctx.fill(); ctx.restore();
    txt(ctx, 'المس عشان تبدأ', W / 2, H * .815 + 33, 18, '900', '#04202c', 'center');
  }

  function drawOver(ctx, G) {
    const H = G.H;
    ctx.save();
    const og = ctx.createLinearGradient(0, 0, 0, H);
    og.addColorStop(0, 'rgba(6,10,14,.86)'); og.addColorStop(.52, 'rgba(6,10,14,.74)');
    og.addColorStop(.78, 'rgba(6,10,14,.34)'); og.addColorStop(1, 'rgba(6,10,14,.16)');
    ctx.fillStyle = og; ctx.fillRect(0, 0, W, H); ctx.restore();
    txt(ctx, 'وقعت من العوامة!', W / 2, H * .24, 34, '900', '#ffffff', 'center');
    txt(ctx, 'المسافة', W / 2, H * .24 + 46, 15, '600', 'rgba(210,232,245,.75)', 'center');
    txt(ctx, G.meters() + ' م', W / 2, H * .24 + 94, 44, '900', '#8fd8ff', 'center');
    txt(ctx, 'أفضل مسافة: ' + G.best + ' م', W / 2, H * .24 + 130, 16, '700', '#ffe082', 'center');
    const a = .55 + Math.sin(G.time * 3) * .45;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(79,195,247,.95)'; rr(ctx, W / 2 - 86, H * .56, 172, 50, 25); ctx.fill(); ctx.restore();
    txt(ctx, 'المس الشاشة عشان تعيد', W / 2, H * .56 + 33, 16, '900', '#04202c', 'center');
  }

  window.R = { loadAssets, drawWorld, drawHUD, drawMenu, drawOver, IMG, hash };
})();
