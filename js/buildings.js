'use strict';
/* Parking Mania — terrain and buildings: ramps, a garage inside a house, town houses, a gate in a fence,
   a two-tier stacker and wheel stops. Like props.js, every builder returns an Object3D centred on the
   entity origin with local +X along its long axis.
   userData.own lists what to dispose, userData.occ the boxes that hide when they block the camera.

   A house is not a painted box: its front is built piece by piece (recessed windows, frames, shutters,
   balconies, awnings, pipes) into a handful of merged meshes, one per material.                          */
(function () {
  const U = TS.U, P = TS.Props, T = TS.Tex;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };
  const shadow = (m, cast, recv) => { m.castShadow = cast !== false; m.receiveShadow = recv !== false; return m; };
  const lin = (hex) => { const c = TS.C(hex); return [c.r, c.g, c.b]; };
  const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

  /* ---------- textures ---------- */
  const TX = {}, once = (k, f) => () => TX['_' + k] || (TX['_' + k] = f());
  const lum = (cv) => { const n = cv.width, d = cv.getContext('2d').getImageData(0, 0, n, n).data, h = new Float32Array(n * n); for (let i = 0; i < n * n; i++) h[i] = d[i * 4] / 255; return h; };
  function blur(h, n, r) {                                   // wrapped box blur, across then down
    const t = new Float32Array(n * n), k = 1 / (2 * r + 1);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let q = -r; q <= r; q++) s += h[y * n + ((x + q + n) % n)]; t[y * n + x] = s * k; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let q = -r; q <= r; q++) s += t[((y + q + n) % n) * n + x]; h[y * n + x] = s * k; }
    return h;
  }
  const normalMap = (h, n, s) => T.tex(T.normalFromHeight(h, n, s), { srgb: false, repeat: [1, 1] });
  const NS = (k) => new THREE.Vector2(k, -k);                // normalFromHeight writes green pointing down the canvas

  // ramp concrete with anti-slip grooves across it: 256 px = 1.6 m
  TX.grooves = once('gr', () => {
    const n = 256, rand = U.rng(5), f = T.noiseField(n, [4, 16, 64], rand), c = mk(n), x = c.getContext('2d'), im = x.createImageData(n, n), d = im.data, h = new Float32Array(n * n);
    for (let y = 0; y < n; y++) {
      const q = y % 32, gr = q < 7 ? Math.sin(q / 7 * Math.PI) : 0;          // one groove every 20 cm
      for (let xx = 0; xx < n; xx++) {
        const i = y * n + xx, g = rand();
        let v = 131 + (f[i] - 0.5) * 38 + (g - 0.5) * 20 - gr * 54; if (g > 0.994) v += 38; if (g < 0.006) v -= 34;
        d[i * 4] = v * 1.01; d[i * 4 + 1] = v; d[i * 4 + 2] = v * 0.96; d[i * 4 + 3] = 255;
        h[i] = (f[i] - 0.5) * 0.25 + (g - 0.5) * 0.12 - gr * 0.9;
      }
    }
    x.putImageData(im, 0, 0);
    return { map: T.tex(c, { repeat: [1, 1] }), normalMap: normalMap(h, n, 3) };
  });
  // stone retaining wall: 512 px = 2 m
  TX.stone = once('st', () => {
    const n = 512, c = mk(n), x = c.getContext('2d'), hc = mk(n), hx = hc.getContext('2d'), rand = U.rng(9);
    x.fillStyle = '#48453f'; x.fillRect(0, 0, n, n); hx.fillStyle = '#000'; hx.fillRect(0, 0, n, n);
    const rr = (ctx, X, Y, w, h, r) => { ctx.beginPath(); ctx.moveTo(X + r, Y); ctx.arcTo(X + w, Y, X + w, Y + h, r); ctx.arcTo(X + w, Y + h, X, Y + h, r); ctx.arcTo(X, Y + h, X, Y, r); ctx.arcTo(X, Y, X + w, Y, r); ctx.closePath(); ctx.fill(); };
    for (let y = 0; y < n;) {
      let hh = 50 + Math.floor(rand() * 30); if (n - y - hh < 44) hh = n - y;
      const off = Math.floor(rand() * 90);
      for (let xx = 0; xx < n;) {
        let ww = 70 + Math.floor(rand() * 90); if (n - xx - ww < 60) ww = n - xx;
        const g = 98 + rand() * 60, warm = rand(), col = `rgb(${g + warm * 14 | 0},${g | 0},${g - 8 - warm * 10 | 0})`, lift = 150 + rand() * 105 | 0, X = (xx + off) % n;
        for (const ox of [0, -n]) { x.fillStyle = col; rr(x, X + ox + 3, y + 3, ww - 6, hh - 6, 7); hx.fillStyle = `rgb(${lift},${lift},${lift})`; rr(hx, X + ox + 3, y + 3, ww - 6, hh - 6, 7); }
        xx += ww;
      }
      y += hh;
    }
    const f = T.noiseField(n, [8, 40, 160], rand), im = x.getImageData(0, 0, n, n), d = im.data, h = blur(lum(hc), n, 2);
    for (let i = 0; i < n * n; i++) { const k = 0.8 + f[i] * 0.4 + (rand() - 0.5) * 0.1; d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k; h[i] += (f[i] - 0.5) * 0.25; }
    x.putImageData(im, 0, 0);
    return { map: T.tex(c, { repeat: [1, 1] }), normalMap: normalMap(h, n, 4) };
  });
  // glazed floor tiles, 60 cm: 256 px = 1.2 m
  TX.tiles = once('ti', () => {
    const n = 256, c = mk(n), x = c.getContext('2d'), rand = U.rng(13), h = new Float32Array(n * n);
    x.fillStyle = '#8e887b'; x.fillRect(0, 0, n, n);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const g = 212 + Math.floor(rand() * 14); x.fillStyle = `rgb(${g},${g - 6},${g - 18})`; x.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); }
    for (let i = 0; i < 900; i++) { const v = rand() > 0.5 ? 255 : 0; x.fillStyle = `rgba(${v},${v},${v},${0.08 * rand()})`; x.fillRect(rand() * n, rand() * n, 1 + rand() * 2, 1 + rand() * 2); }
    for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) h[y * n + xx] = (xx % 128 < 2 || xx % 128 > 125 || y % 128 < 2 || y % 128 > 125) ? 0 : 1;
    return { map: T.tex(c, { repeat: [1, 1] }), normalMap: normalMap(blur(h, n, 1), n, 1.4) };
  });
  // railing: vertical bars between two rails, transparent between. 64 px across = 4 bars = 0.48 m
  TX.bars = once('ba', () => {
    const c = mk(64, 128), x = c.getContext('2d');
    x.fillStyle = '#23262a';
    for (let i = 0; i < 4; i++) x.fillRect(i * 16 + 6, 0, 4, 128);
    x.fillRect(0, 0, 64, 7); x.fillRect(0, 121, 64, 7); x.fillRect(0, 60, 64, 3);
    const t = T.tex(c, { repeat: [1, 1] }); t.wrapT = THREE.ClampToEdgeWrapping; return t;
  });
  /* painted render, near white so the wall colour comes from the vertices: 512 px = 3.2 m, one storey.
     Rain streaks run down from the top of the tile, which the walls line up with each floor ledge. */
  TX.plaster = once('pl', () => {
    const n = 512, rand = U.rng(71), f = T.noiseField(n, [3, 9, 40], rand), fine = T.noiseField(n, [128, 256], rand), c = mk(n), x = c.getContext('2d'), im = x.createImageData(n, n), d = im.data, h = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) {
      const g = rand() - 0.5, v = 228 + (f[i] - 0.5) * 36 + g * 7;
      d[i * 4] = v; d[i * 4 + 1] = v * 0.995; d[i * 4 + 2] = v * 0.975; d[i * 4 + 3] = 255; h[i] = fine[i] + g * 0.35;
    }
    x.putImageData(im, 0, 0);
    for (let i = 0; i < 46; i++) {
      const sx = rand() * n, w = 2 + rand() * rand() * 22, len = n * (0.15 + rand() * 0.6), g = x.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, `rgba(58,52,44,${0.05 + rand() * 0.11})`); g.addColorStop(1, 'rgba(58,52,44,0)'); x.fillStyle = g;
      x.fillRect(sx, 0, w, len); if (sx + w > n) x.fillRect(sx - n, 0, w, len);
    }
    const g = x.createLinearGradient(0, 0, 0, n * 0.12); g.addColorStop(0, 'rgba(50,48,40,0.1)'); g.addColorStop(1, 'rgba(50,48,40,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n * 0.12);
    x.strokeStyle = 'rgba(40,36,30,0.16)'; x.lineWidth = 1;
    for (let i = 0; i < 5; i++) { let X = rand() * n, Y = rand() * n; x.beginPath(); x.moveTo(X, Y); for (let k = 0; k < 9; k++) { X += (rand() - 0.5) * 26; Y += 8 + rand() * 18; x.lineTo(X, Y); } x.stroke(); }
    return { map: T.tex(c, { repeat: [1, 1] }), normalMap: normalMap(h, n, 1.3) };
  });
  // four slats of a roller shutter, a louvred leaf or a corrugated sheet, near white
  TX.slats = once('sl', () => {
    const n = 64, c = mk(n), x = c.getContext('2d'), im = x.createImageData(n, n), d = im.data, h = new Float32Array(n * n), rand = U.rng(3);
    for (let y = 0; y < n; y++) {
      const t = (y % 16) / 16, face = t < 0.84;
      for (let xx = 0; xx < n; xx++) { const i = y * n + xx, v = (face ? 240 - t * 46 : 112) + (rand() - 0.5) * 7; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; h[i] = face ? t / 0.84 : (1 - t) / 0.16; }
    }
    x.putImageData(im, 0, 0);
    return { map: T.tex(c, { repeat: [1, 1] }), normalMap: normalMap(h, n, 2.6) };
  });
  /* what shows in a lit window after dark, four rooms in a square; by day the same rooms are almost lost behind the glass */
  TX.rooms = once('rm', () => {
    const n = 512, s = 256, e = mk(n), xe = e.getContext('2d');
    const cell = (i, j, f) => { xe.save(); xe.translate(i * s, j * s); xe.beginPath(); xe.rect(0, 0, s, s); xe.clip(); f(); xe.restore(); };
    const grad = (a, b) => { const g = xe.createLinearGradient(0, 0, 0, s); g.addColorStop(0, a); g.addColorStop(1, b); xe.fillStyle = g; xe.fillRect(0, 0, s, s); };
    const halo = (X, Y, r, col) => { const g = xe.createRadialGradient(X, Y, 3, X, Y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); xe.fillStyle = g; xe.fillRect(0, 0, s, s); };
    const curtains = (cols, cover) => { for (const sd of [0, 1]) for (let k = 0, q = 0; k < s * cover; k += 7, q++) { xe.fillStyle = cols[q % cols.length]; xe.fillRect(sd ? s - k - 7 : k, 0, 7, s); } };
    cell(0, 0, () => { grad('#ffdca0', '#c58a48'); halo(s * 0.5, s * 0.16, 95, '#fff7dc'); xe.fillStyle = '#6d4a2a'; xe.fillRect(s * 0.56, s * 0.55, s * 0.3, s * 0.45); curtains(['#e9c28a', '#c99a5e'], 0.2); });
    cell(1, 0, () => { grad('#eef5f7', '#b4c6cc'); xe.fillStyle = '#7d8b8e'; xe.fillRect(s * 0.12, s * 0.42, s * 0.34, s * 0.58); halo(s * 0.5, s * 0.1, 70, '#ffffff'); xe.fillStyle = '#fff'; xe.fillRect(s * 0.22, s * 0.08, s * 0.56, 7); xe.fillStyle = 'rgba(120,140,150,0.45)'; for (let y = 0; y < s * 0.3; y += 9) xe.fillRect(0, y, s, 2); });
    cell(0, 1, () => { curtains(['#e2aa62', '#c98f4c', '#d89e58', '#bd8443'], 0.5); halo(s * 0.5, s * 0.45, 120, 'rgba(255,226,170,0.55)'); });
    cell(1, 1, () => { xe.fillStyle = '#16223a'; xe.fillRect(0, 0, s, s); halo(s * 0.32, s * 0.7, 120, '#7ea6ea'); curtains(['#22304c', '#1b2740'], 0.16); });
    const c = mk(n), x = c.getContext('2d'); x.drawImage(e, 0, 0); x.fillStyle = 'rgba(10,14,18,0.87)'; x.fillRect(0, 0, n, n);
    return { map: T.tex(c), emissiveMap: T.tex(e) };
  });
  /* through a shop window: shelves of goods, and a café */
  TX.shop = once('sh', () => {
    const w = 1024, s = 512, e = mk(w, s), xe = e.getContext('2d'), rand = U.rng(88);
    xe.fillStyle = '#efe9da'; xe.fillRect(0, 0, s, s);
    xe.fillStyle = '#fff'; for (const X of [50, 290]) xe.fillRect(X, 26, 170, 9);
    for (let r = 0; r < 7; r++) {
      const y = 110 + r * 54;
      for (let X = 14; X < s - 16;) {
        const gw = 7 + rand() * 12, gh = 16 + rand() * 24, n = 1 + Math.floor(rand() * 4), hue = rand() * 360 | 0, sat = 25 + rand() * 45, lt = 38 + rand() * 34;
        for (let k = 0; k < n && X < s - 16; k++) {                      // a run of the same packet
          xe.fillStyle = `hsl(${hue},${sat}%,${lt}%)`; xe.fillRect(X, y - gh, gw, gh);
          xe.fillStyle = 'rgba(255,255,255,0.5)'; xe.fillRect(X + 1.5, y - gh * 0.62, gw - 3, gh * 0.22);
          X += gw + 1;
        }
        X += rand() * 5;
      }
      xe.fillStyle = '#6f604e'; xe.fillRect(8, y, s - 16, 5); xe.fillStyle = 'rgba(0,0,0,0.18)'; xe.fillRect(8, y + 5, s - 16, 7);
    }
    xe.fillStyle = '#7d6145'; xe.fillRect(0, s - 26, s, 26);
    const g = xe.createLinearGradient(0, 0, 0, s); g.addColorStop(0, '#f0cfa2'); g.addColorStop(1, '#b07c50'); xe.fillStyle = g; xe.fillRect(s, 0, s, s);
    xe.fillStyle = '#2b2a27'; xe.fillRect(s + 48, 52, 192, 108); xe.fillStyle = '#e8e2d2'; for (let k = 0; k < 7; k++) xe.fillRect(s + 64, 68 + k * 12, 60 + rand() * 100, 4);
    for (const X of [120, 300, 430]) { const h2 = xe.createRadialGradient(s + X, 120, 3, s + X, 120, 92); h2.addColorStop(0, '#fff3cf'); h2.addColorStop(1, 'rgba(255,240,200,0)'); xe.fillStyle = h2; xe.fillRect(s, 0, s, s); xe.fillStyle = '#2a2622'; xe.fillRect(s + X - 1, 0, 2, 104); xe.fillRect(s + X - 12, 104, 24, 12); }
    xe.fillStyle = '#4d3828'; for (const X of [68, 256, 400]) { xe.fillRect(s + X, 352, 88, 12); xe.fillRect(s + X + 39, 364, 10, 96); xe.fillRect(s + X - 34, 384, 26, 8); xe.fillRect(s + X - 30, 392, 8, 68); xe.fillRect(s + X + 96, 384, 26, 8); xe.fillRect(s + X + 110, 392, 8, 68); }
    xe.fillStyle = '#6b5644'; xe.fillRect(s, s - 52, s, 52);
    const c = mk(w, s), x = c.getContext('2d'); x.drawImage(e, 0, 0); x.fillStyle = 'rgba(10,14,18,0.62)'; x.fillRect(0, 0, w, s);
    return { map: T.tex(c), emissiveMap: T.tex(e) };
  });
  /* small things seen face on, four to a sheet: an air-conditioner, a ventilation block, a door, a meter box */
  TX.detail = once('de', () => {
    const s = 128, c = mk(256), x = c.getContext('2d'), rand = U.rng(21);
    x.fillStyle = '#dfdfd9'; x.fillRect(0, 0, s, s); x.strokeStyle = '#a9aaa5'; x.lineWidth = 3; x.strokeRect(2, 2, s - 4, s - 4);
    x.fillStyle = '#24272a'; x.beginPath(); x.arc(50, 64, 42, 0, 6.3); x.fill();
    x.strokeStyle = '#8f9498'; x.lineWidth = 1.5; for (let r = 6; r < 42; r += 5) { x.beginPath(); x.arc(50, 64, r, 0, 6.3); x.stroke(); }
    for (let a = 0; a < 6.28; a += 0.785) { x.beginPath(); x.moveTo(50, 64); x.lineTo(50 + Math.cos(a) * 42, 64 + Math.sin(a) * 42); x.stroke(); }
    x.fillStyle = '#b9bab5'; for (let y = 18; y < 112; y += 7) x.fillRect(100, y, 20, 3);
    x.fillStyle = '#c9c3b4'; x.fillRect(s, 0, s, s);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const X = s + i * 64 + 32, Y = j * 64 + 32; x.strokeStyle = '#8f897c'; x.lineWidth = 2; x.strokeRect(X - 31, Y - 31, 62, 62);
      x.fillStyle = '#17181a'; x.beginPath(); x.moveTo(X, Y - 24); x.quadraticCurveTo(X + 6, Y - 6, X + 24, Y); x.quadraticCurveTo(X + 6, Y + 6, X, Y + 24); x.quadraticCurveTo(X - 6, Y + 6, X - 24, Y); x.quadraticCurveTo(X - 6, Y - 6, X, Y - 24); x.fill();
    }
    x.fillStyle = '#6b4526'; x.fillRect(0, s, s, s);
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${rand() > 0.5 ? 255 : 0},${rand() > 0.5 ? 200 : 0},0,${0.03 + rand() * 0.05})`; x.fillRect(rand() * s, s, 1 + rand() * 2, s); }
    x.strokeStyle = '#3f2814'; x.lineWidth = 3; x.strokeRect(3, s + 3, s - 6, s - 6); x.strokeRect(16, s + 12, s - 32, 46); x.strokeRect(16, s + 68, s - 32, 48);
    x.fillStyle = '#c9b072'; x.beginPath(); x.arc(s - 12, s + 66, 4, 0, 6.3); x.fill();
    x.fillStyle = '#b4b8bc'; x.fillRect(s, s, s, s); x.strokeStyle = '#74787c'; x.lineWidth = 4; x.strokeRect(s + 4, s + 4, s - 8, s - 8);
    x.fillStyle = '#1c2228'; x.fillRect(s + 22, s + 18, 84, 56); x.fillStyle = '#e8e8e0'; x.fillRect(s + 34, s + 30, 60, 16); x.fillStyle = '#c8202a'; x.fillRect(s + 40, s + 54, 48, 5);
    x.fillStyle = '#3a3d40'; x.fillRect(s + 56, s + 84, 16, 40);
    return T.tex(c);
  });
  // sampled well inside the cell: from far off the smaller copies of the sheet would otherwise pick up the neighbour
  const cell = (i, j) => [i / 2 + 0.035, 1 - (j + 1) / 2 + 0.035, (i + 1) / 2 - 0.035, 1 - j / 2 - 0.035];
  P.btex = TX; P.btexUtil = { lum, blur, normalMap, NS };

  // windows light up with the lamps: same rule world.js applies to the shop signs
  function glow(m, k) {
    m.userData.glow = k;
    const W = TS.World; if (!W.glowMats) return m;
    W.glowMats.push(m);
    const t = W.timeDef; if (t) m.emissiveIntensity = k * (t.lamps > 0.9 ? 1 : t.lamps * 1.6);
    return m;
  }

  /* ---------- shared materials ---------- */
  let M = null;
  const plasterCache = {};
  const plaster = (hex) => plasterCache[hex] || (plasterCache[hex] = new THREE.MeshStandardMaterial({ map: TX.plaster().map, normalMap: TX.plaster().normalMap, normalScale: NS(0.5), color: TS.C(hex), roughness: 0.92 }));
  const SIGNS = [['TẠP HOÁ', '#c8202a', '#ffe14a'], ['CÀ PHÊ', '#2c4a2e', '#f4e7c8'], ['PHỞ BÒ', '#1f4fa0', '#ffffff'], ['SỬA XE', '#f2c200', '#1d1d1d'],
    ['CẮT TÓC', '#8a1d5e', '#ffffff'], ['NHÀ THUỐC', '#0f7a3d', '#ffffff'], ['BÁNH MÌ', '#d4561b', '#fff5d6'], ['ĐIỆN THOẠI', '#1d2b6b', '#ffd400']];
  const signMats = {};
  const signMat = (i) => signMats[i] || (signMats[i] = (() => { const s = SIGNS[i], t = T.shopSign(s[0], s[1], s[2]); return glow(new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.emissiveMap, emissive: TS.C(0xffffff), emissiveIntensity: 0, roughness: 0.55 }), 0.4); })());
  function mats() {
    if (M) return M;
    const pm = P.mats(), a = T.asphalt([1, 1]), gr = TX.grooves(), st = TX.stone(), ti = TX.tiles(), pl = TX.plaster(), sl = TX.slats(), rm = TX.rooms(), sh = TX.shop(), lt = T.leaves();
    const white = TS.C(0xffffff);
    M = {
      asphalt: new THREE.MeshStandardMaterial({ map: a.map, normalMap: a.normalMap, roughnessMap: a.roughnessMap, roughness: 1, normalScale: new THREE.Vector2(0.9, 0.9), envMapIntensity: 0.55 }),
      grooves: new THREE.MeshStandardMaterial({ map: gr.map, normalMap: gr.normalMap, normalScale: NS(1), roughness: 0.9 }),
      stone: new THREE.MeshStandardMaterial({ map: st.map, normalMap: st.normalMap, normalScale: NS(1.1), roughness: 0.95 }),
      tiles: new THREE.MeshStandardMaterial({ map: ti.map, normalMap: ti.normalMap, normalScale: NS(0.6), roughness: 0.3, envMapIntensity: 0.75 }),
      bars: new THREE.MeshStandardMaterial({ map: TX.bars(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5 }),
      barsDepth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: TX.bars(), alphaTest: 0.5 }),
      steel: new THREE.MeshStandardMaterial({ color: TS.C(0x3f6d96), roughness: 0.45, metalness: 0.5 }),
      galv: new THREE.MeshStandardMaterial({ color: TS.C(0x9aa1a8), roughness: 0.42, metalness: 0.7 }),
      gate: new THREE.MeshStandardMaterial({ color: TS.C(0x26302b), roughness: 0.45, metalness: 0.6 }),
      cap: new THREE.MeshStandardMaterial({ color: TS.C(0xd9d3c5), roughness: 0.8 }),
      dark: new THREE.MeshStandardMaterial({ color: TS.C(0x2a2c2f), roughness: 0.7 }),
      inox: new THREE.MeshStandardMaterial({ color: TS.C(0xc9ced3), roughness: 0.25, metalness: 0.9 }),
      lamp: new THREE.MeshStandardMaterial({ color: TS.C(0xf4f1e6), emissive: TS.C(0xfff1d0), emissiveIntensity: 0 }),
      // the house buckets: colour comes from the vertices
      matte: new THREE.MeshStandardMaterial({ map: pl.map, normalMap: pl.normalMap, normalScale: NS(0.5), vertexColors: true, roughness: 0.9, envMapIntensity: 0.5 }),
      slat: new THREE.MeshStandardMaterial({ map: sl.map, normalMap: sl.normalMap, normalScale: NS(1), vertexColors: true, roughness: 0.5, metalness: 0.35 }),
      metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.9 }),
      glass: new THREE.MeshStandardMaterial({ color: TS.C(0x1a232b), roughness: 0.05, metalness: 0.6, envMapIntensity: 1.3 }),
      lit: glow(new THREE.MeshStandardMaterial({ map: rm.map, emissiveMap: rm.emissiveMap, emissive: white, emissiveIntensity: 0, roughness: 0.07, metalness: 0.45, envMapIntensity: 1.15 }), 0.62),
      shop: glow(new THREE.MeshStandardMaterial({ map: sh.map, emissiveMap: sh.emissiveMap, emissive: white, emissiveIntensity: 0, roughness: 0.08, metalness: 0.3, envMapIntensity: 1.1 }), 0.42),
      detail: new THREE.MeshStandardMaterial({ map: TX.detail(), roughness: 0.7 }),
      leaf: new THREE.MeshStandardMaterial({ map: lt, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.25 }),
      leafDepth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: lt, alphaTest: 0.45 }),
      tyre: pm.rubber, yellow: pm.steelY, hazard: pm.hazard, concrete: pm.concrete, kerb: pm.kerb
    };
    glow(M.lamp, 2.2);
    const W = TS.World;
    W.wettable.push({ m: M.asphalt, rough: [1, 0.45], dim: 0.62 }, { m: M.grooves, rough: [0.9, 0.5], dim: 0.7 }, { m: M.stone, rough: [0.95, 0.6], dim: 0.72 });
    return M;
  }
  P.bmats = mats;

  /* ---------- geometry helpers ---------- */
  const geoCache = {};
  const cachedGeo = (k, f) => geoCache[k] || (geoCache[k] = f());
  /* quads with explicit corners, wound anticlockwise seen from outside; UVs are metres / tile */
  function quads(list, tile) {
    const pos = [], uv = [], nor = [], idx = [], a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
    for (const q of list) {
      a.set(q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]); b.set(q[3][0] - q[1][0], q[3][1] - q[1][1], q[3][2] - q[1][2]);
      n.crossVectors(a, b).normalize();
      const i0 = pos.length / 3;
      for (const p of q) {
        pos.push(p[0], p[1], p[2]); nor.push(n.x, n.y, n.z);
        if (Math.abs(n.y) > 0.5) uv.push(p[0] / tile, p[2] / tile); else if (Math.abs(n.x) > Math.abs(n.z)) uv.push(p[2] / tile, p[1] / tile); else uv.push(p[0] / tile, p[1] / tile);
      }
      idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    return g;
  }
  /* a wedge from x0 (height ya) to x1 (height yb), w wide: top, and the sides and ends down to the yard */
  function wedge(x0, x1, w, ya, yb, tile) {
    const z = w / 2, top = quads([[[x0, ya, -z], [x0, ya, z], [x1, yb, z], [x1, yb, -z]]], tile);
    const sides = [[[x0, 0, z], [x1, 0, z], [x1, yb, z], [x0, ya, z]], [[x1, 0, -z], [x0, 0, -z], [x0, ya, -z], [x1, yb, -z]]];
    if (yb > 0.001) sides.push([[x1, 0, z], [x1, 0, -z], [x1, yb, -z], [x1, yb, z]]);
    if (ya > 0.001) sides.push([[x0, 0, -z], [x0, 0, z], [x0, ya, z], [x0, ya, -z]]);
    return { top, sides: quads(sides, 2) };
  }
  // a box with UVs in metres on every face
  function mbox(l, h, d, tile) {
    const g = new THREE.BoxGeometry(l, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [l, d], [l, d], [l, h], [l, h]];
    for (let f = 0; f < 6; f++) for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
    return g;
  }
  // a railing panel: the bar texture repeats every 0.48 m along it
  function barsPlane(len, h) { const g = new THREE.PlaneGeometry(len, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 0.48); return g; }
  function add(g, geo, mat, x, y, z, own) { const m = shadow(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); g.add(m); if (own) own.push(geo); return m; }

  /* Gathers faces into one geometry per material ("bucket"). Corners are given anticlockwise seen from outside,
     in the frame set by at(); colours are per vertex, so one mesh can carry a whole painted house front. */
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _nm = new THREE.Matrix3();
  const R = (u0, v0, u1, v1) => [u0, v0, u1, v0, u1, v1, u0, v1], Z8 = R(0.5, 0.5, 0.5, 0.5), W1 = [1, 1, 1];
  function Builder() { this.bk = {}; this.M = null; this.N = new THREE.Matrix3(); this.uvs(3.2, 3.2, 0, 0); }
  Builder.prototype = {
    at(m) { this.M = m || null; if (m) this.N.getNormalMatrix(m); return this; },
    // metres a tile for the faces of box(), and where the tile starts
    uvs(tu, tv, ou, ov) { this.tu = tu; this.tv = tv; this.ou = ou || 0; this.ov = ov || 0; return this; },
    b(name) { return this.bk[name] || (this.bk[name] = { p: [], n: [], u: [], c: [], i: [] }); },
    // ca colours the first two corners (the lower edge), cb the other two
    quad(name, q0, q1, q2, q3, uv, ca, cb) {
      const k = this.b(name), i0 = k.p.length / 3, qs = [q0, q1, q2, q3]; cb = cb || ca;
      _a.set(q2[0] - q0[0], q2[1] - q0[1], q2[2] - q0[2]); _b.set(q3[0] - q1[0], q3[1] - q1[1], q3[2] - q1[2]); _n.crossVectors(_a, _b).normalize();
      if (this.M) _n.applyMatrix3(this.N).normalize();
      for (let j = 0; j < 4; j++) {
        _v.set(qs[j][0], qs[j][1], qs[j][2]); if (this.M) _v.applyMatrix4(this.M);
        const col = j < 2 ? ca : cb;
        k.p.push(_v.x, _v.y, _v.z); k.n.push(_n.x, _n.y, _n.z); k.c.push(col[0], col[1], col[2]); k.u.push(uv[j * 2], uv[j * 2 + 1]);
      }
      k.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    },
    /* a box; o.skip names the faces to leave out (l r: −x +x, d u: −y +y, b f: −z +z), o.top colours the upper edge,
       o.uv gives every face the same picture instead of metres */
    box(name, x0, x1, y0, y1, z0, z1, col, o) {
      o = o || {}; const sk = o.skip || '', top = o.top || col, tu = this.tu, tv = this.tv, ou = this.ou, ov = this.ov;
      const uv = (a0, a1, b0, b1) => o.uv || R(a0 / tu + ou, (b0 - ov) / tv, a1 / tu + ou, (b1 - ov) / tv);
      if (sk.indexOf('f') < 0) this.quad(name, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], uv(x0, x1, y0, y1), col, top);
      if (sk.indexOf('b') < 0) this.quad(name, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], uv(-x1, -x0, y0, y1), col, top);
      if (sk.indexOf('r') < 0) this.quad(name, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], uv(-z1, -z0, y0, y1), col, top);
      if (sk.indexOf('l') < 0) this.quad(name, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], uv(z0, z1, y0, y1), col, top);
      if (sk.indexOf('u') < 0) this.quad(name, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], uv(x0, x1, ov - z1, ov - z0), top, top);
      if (sk.indexOf('d') < 0) this.quad(name, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], uv(x0, x1, ov + z0, ov + z1), col, col);
    },
    // a ready-made geometry, placed by m; col overrides its own vertex colours
    geo(name, g, m, col) {
      const k = this.b(name), i0 = k.p.length / 3, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, ca = g.attributes.color;
      const mm = this.M ? _m.multiplyMatrices(this.M, m) : m; _nm.getNormalMatrix(mm);
      for (let i = 0; i < pa.count; i++) {
        _v.fromBufferAttribute(pa, i).applyMatrix4(mm); k.p.push(_v.x, _v.y, _v.z);
        _v.fromBufferAttribute(na, i).applyMatrix3(_nm).normalize(); k.n.push(_v.x, _v.y, _v.z);
        if (col) k.c.push(col[0], col[1], col[2]); else if (ca) k.c.push(ca.getX(i), ca.getY(i), ca.getZ(i)); else k.c.push(1, 1, 1);
        if (ua) k.u.push(ua.getX(i), ua.getY(i)); else k.u.push(0.5, 0.5);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) k.i.push(i0 + g.index.getX(i)); else for (let i = 0; i < pa.count; i++) k.i.push(i0 + i);
    },
    // one mesh per bucket, added to g; pick(name) gives [material, casts a shadow, depth material]
    meshes(g, own, pick) {
      const out = [];
      for (const name in this.bk) {
        const k = this.bk[name]; if (!k.i.length) continue;
        const geo = new THREE.BufferGeometry(), pk = pick(name);
        geo.setAttribute('position', new THREE.Float32BufferAttribute(k.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(k.n, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(k.c, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(k.u, 2)); geo.setIndex(k.i);
        const mesh = new THREE.Mesh(geo, pk[0]); mesh.castShadow = !!pk[1]; mesh.receiveShadow = true; if (pk[2]) mesh.customDepthMaterial = pk[2];
        g.add(mesh); own.push(geo); out.push(mesh);
      }
      return out;
    }
  };
  function houseMat(name) {
    const m = mats();
    switch (name) {
      case 'matte': return [m.matte, true]; case 'slat': return [m.slat, true]; case 'metal': return [m.metal, true];
      case 'glass': return [m.glass, false]; case 'lit': return [m.lit, false]; case 'shop': return [m.shop, false]; case 'detail': return [m.detail, false];
      case 'bars': return [m.bars, true, m.barsDepth]; case 'leaf': return [m.leaf, true, m.leafDepth];
      default: return [signMat(+name.slice(4)), false];
    }
  }
  P.bshared = { Builder, R, Z8, lin, mul, cachedGeo, shadow };

  /* a pot plant: leaf cards facing outward, as the yard planters have */
  const shrub = () => cachedGeo('potShrub', () => {
    const rand = U.rng(191), parts = [], up = new THREE.Vector3(0, 0, 1), d = new THREE.Object3D(), v = new THREE.Vector3();
    for (let i = 0; i < 26; i++) {
      const u = rand() * 1.5 - 0.5, a = rand() * 6.283, q = Math.sqrt(Math.max(0, 1 - u * u));
      v.set(q * Math.cos(a), u, q * Math.sin(a)).normalize();
      d.position.set(v.x * 0.17, v.y * 0.2, v.z * 0.17); d.quaternion.setFromUnitVectors(up, v); d.rotateZ(rand() * 6.283); d.rotateX((rand() - 0.5) * 0.7);
      const s = 0.26 + rand() * 0.16; d.scale.set(s, s, s); d.updateMatrix();
      parts.push({ geo: new THREE.PlaneGeometry(1, 1), matrix: d.matrix.clone(), color: new THREE.Color().setHSL(0.25 + rand() * 0.08, 0.45, 0.26 + rand() * 0.22).convertSRGBToLinear() });
    }
    const out = TS.Cars.merge(parts); for (const p of parts) p.geo.dispose(); return out;
  });

  /* ---------- the street front of a house ----------
     Built in its own frame: u along the wall from its left end, y up, n out towards the street. `o.ground` adds
     the ground floor (a shop under a sign, a roller shutter or a folding gate); `o.fl` storeys follow, each with
     recessed windows or balcony doors. The wall itself is laid in pieces round the openings, up to o.top. */
  const WALLS = ['#e7d39a', '#d5e3d8', '#efcfbf', '#c7d7e8', '#ece6d8', '#e4b483', '#bccfa9', '#d6c3df'];
  const SHUT = ['#3f7a5a', '#6b4a32', '#2f5f7a', '#7a3434', '#3f7a5a', '#55606b', '#6b4a32', '#2f5f7a'];
  const FRAMES = [0xe9e6df, 0x3b3531, 0x6b4a32, 0x35584a, 0xdedad0], ROLL = [0x9aa0a6, 0xcfc8b6, 0x6f8494, 0x7a6a58, 0xb8bcc0];
  const TIN = [0x8f4034, 0x486f8f, 0x50735a, 0x9aa0a4, 0x7a4a3a], CLOTH = [0xf2f0ea, 0x4d7fb8, 0xd9728a, 0xe8c45a, 0x6aa37a, 0x2f3a4a, 0xc9483c];
  function frontage(B, o) {
    const rand = U.rng(o.seed), len = o.len, y0 = o.y0, c = o.c % 8, wall = lin(WALLS[c]);
    const trim = rand() < 0.6 ? lin(0xefece4) : mul(wall, 0.72), frame = lin(FRAMES[Math.floor(rand() * FRAMES.length)]), shut = lin(SHUT[c]);
    const louvres = rand() < 0.45, hoods = rand() < 0.5, rl = rand(), railing = rl < 0.5 ? 0 : rl < 0.8 ? 1 : 2, pipe = rand() < 0.6;
    const ou = rand() * 3, ov = y0 + (o.ground ? 0.2 : 0), std = () => B.uvs(3.2, 3.2, ou, ov);
    std();
    const grime = (y) => o.ground && y - y0 < 0.9 ? 0.74 + 0.26 * (y - y0) / 0.9 : 1;
    const wq = (u0, u1, ya, yb) => {
      if (u1 - u0 < 0.004 || yb - ya < 0.004) return;
      if (o.ground && ya - y0 < 0.899 && yb - y0 > 0.901) { wq(u0, u1, ya, y0 + 0.9); wq(u0, u1, y0 + 0.9, yb); return; }
      B.box('matte', u0, u1, ya, yb, 0, 0, mul(wall, grime(ya)), { skip: 'blrud', top: mul(wall, grime(yb)) });
    };
    const band = (ya, yb, holes) => {
      holes.sort((p, q) => p.u0 - q.u0); let u = 0;
      for (const h of holes) { wq(u, h.u0, ya, yb); wq(h.u0, h.u1, ya, h.y0); wq(h.u0, h.u1, h.y1, yb); u = h.u1; }
      wq(u, len, ya, yb);
    };
    const ru = (w, hh) => R(0.3, 0.3, 0.3 + w / 3.2, 0.3 + hh / 3.2);
    // the four faces of the hole through the wall, in shade
    const reveal = (h, d) => {
      const c2 = mul(wall, 0.72), u0 = h.u0, u1 = h.u1, a = h.y0, b = h.y1;
      B.quad('matte', [u0, a, 0], [u0, a, -d], [u0, b, -d], [u0, b, 0], ru(d, b - a), c2);
      B.quad('matte', [u1, a, -d], [u1, a, 0], [u1, b, 0], [u1, b, -d], ru(d, b - a), c2);
      B.quad('matte', [u0, a, 0], [u1, a, 0], [u1, a, -d], [u0, a, -d], ru(u1 - u0, d), c2);
      B.quad('matte', [u0, b, -d], [u1, b, -d], [u1, b, 0], [u0, b, 0], ru(u1 - u0, d), mul(c2, 0.8));
    };
    // a frame t wide in front of the pane, with posts and rails across it
    const framed = (h, d, t, col, posts, rails) => {
      const z0 = -d, z1 = -d + 0.06, u0 = h.u0, u1 = h.u1, a = h.y0, b = h.y1, K = { skip: 'b', uv: Z8 };
      B.box('matte', u0, u0 + t, a, b, z0, z1, col, K); B.box('matte', u1 - t, u1, a, b, z0, z1, col, K);
      B.box('matte', u0 + t, u1 - t, b - t, b, z0, z1, col, K); B.box('matte', u0 + t, u1 - t, a, a + t, z0, z1, col, K);
      for (const pu of posts) B.box('matte', pu - t / 2, pu + t / 2, a + t, b - t, z0, z1, col, K);
      for (const ry of rails) B.box('matte', u0 + t, u1 - t, ry - t / 2, ry + t / 2, z0, z1, col, K);
    };
    const flat = (name, h, n, uv) => B.quad(name, [h.u0, h.y0, n], [h.u1, h.y0, n], [h.u1, h.y1, n], [h.u0, h.y1, n], uv, W1);
    const pane = (h, d, lit) => { if (lit) flat('lit', h, -d, R.apply(null, cell(Math.floor(rand() * 2), Math.floor(rand() * 2)))); else flat('glass', h, -d, Z8); };
    const bw = Math.min(len - 0.3, Math.max(1.8, len * 0.74)), b0 = (len - bw) / 2, b1 = b0 + bw;
    let leafMin = len;                                        // how far left a shutter leaf reaches
    const balcony = (yb) => {
      const out = 0.9, dk = lin(0x26282b), K = { uv: Z8 };
      B.box('matte', b0, b1, yb - 0.12, yb, 0, out, mul(trim, 0.96), { skip: 'b' });
      if (railing === 0) {                                    // steel bars under a handrail
        const ya = yb + 0.05, yt = yb + 1.05, zf = out - 0.04;
        B.quad('bars', [b0, ya, zf], [b1, ya, zf], [b1, yt, zf], [b0, yt, zf], R(0, 0, bw / 0.48, 1), W1);
        for (const u of [b0 + 0.02, b1 - 0.02]) B.quad('bars', [u, ya, 0], [u, ya, zf], [u, yt, zf], [u, yt, 0], R(0, 0, zf / 0.48, 1), W1);
        B.box('matte', b0 - 0.01, b1 + 0.01, yt - 0.01, yt + 0.035, zf - 0.03, zf + 0.03, dk, K);
        for (const u of [b0 + 0.02, b1 - 0.02]) B.box('matte', u - 0.03, u + 0.03, yt - 0.01, yt + 0.035, 0, zf - 0.03, dk, K);
      } else if (railing === 1) {                             // a low rendered wall
        const wc = mul(wall, 0.97);
        B.box('matte', b0, b1, yb, yb + 0.92, out - 0.1, out, wc);
        for (const u of [b0, b1 - 0.1]) B.box('matte', u, u + 0.1, yb, yb + 0.92, 0, out - 0.1, wc, { skip: 'fb' });
        B.box('matte', b0 - 0.02, b1 + 0.02, yb + 0.92, yb + 0.97, out - 0.13, out + 0.02, trim);
        for (const u of [b0 - 0.02, b1 - 0.12]) B.box('matte', u, u + 0.14, yb + 0.92, yb + 0.97, 0, out - 0.13, trim, { skip: 'fb' });
      } else {                                                // tinted glass between steel posts
        const ix = lin(0xc9ced3), ya = yb + 0.08, yt = yb + 1.0;
        B.box('glass', b0 + 0.04, b1 - 0.04, ya, yt, out - 0.05, out - 0.035, W1, K);
        for (const u of [b0 + 0.012, b1 - 0.028]) B.box('glass', u, u + 0.016, ya, yt, 0.03, out - 0.05, W1, K);
        B.box('metal', b0, b1, yt, yt + 0.04, out - 0.065, out - 0.02, ix);
        for (const u of [b0, b1 - 0.04]) { B.box('metal', u, u + 0.04, yt, yt + 0.04, 0, out - 0.065, ix); B.box('metal', u, u + 0.04, yb, yt, out - 0.065, out - 0.025, ix); }
      }
      if (rand() < 0.5) for (let i = 0, n = 1 + Math.floor(rand() * 3); i < n; i++) {     // pot plants along the rail
        const u = b0 + 0.3 + rand() * (bw - 0.6), s = 0.8 + rand() * 0.55, z = out - 0.32;
        B.box('matte', u - 0.13, u + 0.13, yb, yb + 0.24, z - 0.13, z + 0.13, lin(0x9c5a3c), { skip: 'd', uv: Z8 });
        B.geo('leaf', shrub(), new THREE.Matrix4().makeScale(s, s, s).setPosition(u, yb + 0.24 + 0.2 * s, z));
      }
    };

    let base = y0;
    if (o.ground) {
      const holes = [];
      if (o.sign) {
        // a glazed shop front, the sign board over it and, for most, an awning across the pavement
        const h = { u0: 0.3, u1: len - 0.3, y0: y0 + 0.12, y1: y0 + 2.72 }, w = h.u1 - h.u0, al = rand() < 0.5 ? lin(0x8d9296) : lin(0x2f3236), k = (o.sign - 1) % 2;
        const si = (o.sign - 1) % SIGNS.length, bg = lin(SIGNS[si][1]), posts = [], nP = Math.max(1, Math.round(w / 1.25));
        holes.push(h); reveal(h, 0.22);
        flat('shop', h, -0.22, R(k * 0.5 + 0.02, 0.004, k * 0.5 + 0.48, 0.996));
        for (let i = 1; i < nP; i++) posts.push(h.u0 + w * i / nP);
        framed(h, 0.22, 0.05, al, posts, [y0 + 2.2]);
        B.box('matte', 0.1, len - 0.1, y0 + 2.8, y0 + 3.32, 0, 0.1, bg, { skip: 'b', uv: Z8 });
        const sw = Math.min(len - 0.3, 4.4), su = (len - sw) / 2;
        flat('sign' + si, { u0: su, u1: su + sw, y0: y0 + 2.82, y1: y0 + 3.3 }, 0.104, R(0, 0, 1, 1));
        if (rand() < 0.6) {
          const a0 = 0.15, a1 = len - 0.15, yh = y0 + 2.78, yl = y0 + 2.36, out = 1.2, cream = lin(0xe9e2cf), n = Math.max(2, Math.round((a1 - a0) / 0.34)), sw2 = (a1 - a0) / n;
          for (let i = 0; i < n; i++) {
            const ua = a0 + i * sw2, ub = ua + sw2, col = i % 2 ? cream : bg;
            B.quad('matte', [ua, yl, out], [ub, yl, out], [ub, yh, 0.1], [ua, yh, 0.1], Z8, col);
            B.quad('matte', [ub, yl, out], [ua, yl, out], [ua, yh, 0.1], [ub, yh, 0.1], Z8, mul(col, 0.55));
            B.quad('matte', [ua, yl - 0.16, out], [ub, yl - 0.16, out], [ub, yl, out], [ua, yl, out], Z8, col);
            B.quad('matte', [ub, yl - 0.16, out], [ua, yl - 0.16, out], [ua, yl, out], [ub, yl, out], Z8, mul(col, 0.6));
          }
          for (const u of [a0, a1 - 0.03]) B.box('metal', u, u + 0.03, yl - 0.03, yl, 0.05, out, lin(0x8d9296));
        }
      } else {
        const rv = rand(), roll = lin(ROLL[Math.floor(rand() * ROLL.length)]), wide = len >= 6.4;
        const d0 = { u0: 0.35, u1: wide ? 0.35 + Math.min(3.4, len * 0.5) : len - 0.35, y0: y0, y1: y0 + 2.7 };
        holes.push(d0);
        if (rv < 0.68) {                                      // a roller shutter in its guides
          reveal(d0, 0.1);
          B.uvs(1, 0.36, 0, y0); B.box('slat', d0.u0, d0.u1, d0.y0, d0.y1, -0.1, -0.1, roll, { skip: 'blrud' }); std();
          for (const u of [d0.u0, d0.u1 - 0.05]) B.box('metal', u, u + 0.05, d0.y0, d0.y1, -0.1, -0.04, lin(0x6f7478), { skip: 'b' });
        } else {                                              // a folding iron gate across a dark hall
          reveal(d0, 0.5); B.quad('matte', [d0.u0, d0.y0, -0.5], [d0.u1, d0.y0, -0.5], [d0.u1, d0.y1, -0.5], [d0.u0, d0.y1, -0.5], Z8, lin(0x101214));
          flat('bars', d0, -0.05, R(0, 0, (d0.u1 - d0.u0) / 0.48, 1));
        }
        B.box('matte', d0.u0 - 0.1, d0.u1 + 0.1, y0 + 2.86, y0 + 2.94, 0, 0.45, trim, { skip: 'b' });      // the hood over the door
        if (rand() < 0.6) for (let u = d0.u0 + 0.05; u + 0.3 <= d0.u1 - 0.05; u += 0.3) flat('detail', { u0: u, u1: u + 0.3, y0: y0 + 2.97, y1: y0 + 3.27 }, 0.004, R.apply(null, cell(1, 0)));
        B.box('matte', d0.u0 - 0.05, d0.u1 + 0.05, y0, y0 + 0.07, 0, 0.32, lin(0x9a968c), { skip: 'bd' });
        if (wide) {
          const dd = { u0: d0.u1 + 0.7, u1: d0.u1 + 1.65, y0: y0 + 0.07, y1: y0 + 2.25 };
          holes.push(dd); reveal(dd, 0.12); flat('detail', dd, -0.12, R.apply(null, cell(0, 1)));
          const wn = { u0: dd.u1 + 0.6, u1: Math.min(len - 0.5, dd.u1 + 1.9), y0: y0 + 1.0, y1: y0 + 2.25 };
          if (wn.u1 - wn.u0 > 0.7) {
            holes.push(wn); reveal(wn, 0.16); pane(wn, 0.13, rand() < 0.4); framed(wn, 0.13, 0.05, frame, [(wn.u0 + wn.u1) / 2], []);
            flat('bars', wn, -0.02, R(0, 0, (wn.u1 - wn.u0) / 0.48, 1));
            B.box('matte', wn.u0 - 0.07, wn.u1 + 0.07, wn.y0 - 0.07, wn.y0, 0, 0.07, trim, { skip: 'b' });
          }
        }
        B.box('matte', len - 0.3, len - 0.06, y0 + 1.45, y0 + 1.77, 0, 0.07, lin(0xb4b8bc), { skip: 'bf', uv: Z8 });
        flat('detail', { u0: len - 0.3, u1: len - 0.06, y0: y0 + 1.45, y1: y0 + 1.77 }, 0.071, R.apply(null, cell(1, 1)));
      }
      band(y0, y0 + 3.4, holes); base = y0 + 3.4;
    }
    for (let k = 0; k < o.fl; k++) {
      const yb = base + k * 3.2, bal = o.ground ? (k === 0 || rand() < 0.75) : true, holes = [];
      B.box('matte', 0, len, yb - 0.09, yb - 0.004, 0, 0.06, trim, { skip: 'b' });                                 // the ledge at each floor
      const nc = U.clamp(Math.round(len / 2.4), 1, 5), cw = len / nc;
      for (let j = 0; j < nc; j++) {
        const uc = (j + 0.5) * cw, w = bal ? U.clamp(cw - 0.9, 0.8, 1.5) : U.clamp(cw - 1.0, 0.7, 1.4), side = (cw - w) / 2;
        const h = { u0: uc - w / 2, u1: uc + w / 2, y0: yb + (bal ? 0.06 : 0.95), y1: yb + (bal ? 2.36 : 2.3) };
        holes.push(h); reveal(h, 0.16); pane(h, 0.13, rand() < 0.42);
        framed(h, 0.13, 0.05, frame, w > 0.9 ? [uc] : [], bal ? [h.y1 - 0.45] : []);
        if (!bal) B.box('matte', h.u0 - 0.07, h.u1 + 0.07, h.y0 - 0.07, h.y0, 0, 0.07, trim, { skip: 'b' });
        if (hoods && (!bal || k === o.fl - 1)) B.box('matte', h.u0 - 0.15, h.u1 + 0.15, h.y1 + 0.12, h.y1 + 0.19, 0, 0.32, trim, { skip: 'b' });
        if (louvres && side >= w / 2 + 0.1) {                 // louvred leaves folded back against the wall
          B.uvs(1, 0.24, 0, h.y0);
          for (const sd of [-1, 1]) { const a = sd < 0 ? h.u0 - 0.02 - w / 2 : h.u1 + 0.02; leafMin = Math.min(leafMin, a); B.box('slat', a, a + w / 2, h.y0, h.y1, 0.012, 0.05, shut, { skip: 'b' }); }
          std();
        } else if (side >= 0.98 && rand() < 0.45) {           // an air-conditioner: on brackets, or standing on the balcony
          const a = h.u1 + 0.14, ya = yb + (bal ? 0.02 : 0.34);
          if (!bal || a + 0.78 <= b1 - 0.08) {                // on a balcony it must stand on the slab, inside the rail
            B.box('matte', a, a + 0.78, ya, ya + 0.54, 0.03, 0.31, lin(0xdcdcd6), { skip: 'bf', uv: Z8 });
            flat('detail', { u0: a, u1: a + 0.78, y0: ya, y1: ya + 0.54 }, 0.31, R.apply(null, cell(0, 0)));
            if (!bal) for (const u of [a + 0.1, a + 0.64]) B.box('metal', u, u + 0.04, ya - 0.04, ya, 0, 0.33, lin(0x7d8286));
          }
        }
      }
      band(yb, yb + 3.2, holes);
      if (bal) balcony(yb);
    }
    band(base + o.fl * 3.2, o.top, []);
    if (pipe && leafMin > 0.18) B.box('matte', 0.05, 0.14, y0, o.top - 0.5, 0, 0.09, lin(0xb9b6ae), { skip: 'b', uv: Z8 });
  }

  /* ---------- ramp or platform ---------- */
  P.ramp = (e) => {
    const m = mats(), g = new THREE.Group(), own = [];
    const wd = wedge(-e.l / 2, e.l / 2, e.w, e.h0, e.h1, e.m ? 1.6 : 3.5);
    const top = shadow(new THREE.Mesh(wd.top, e.m ? m.grooves : m.asphalt)), sides = shadow(new THREE.Mesh(wd.sides, m.stone));
    g.add(top, sides); own.push(wd.top, wd.sides);
    g.userData.own = own;
    return g;
  };

  /* ---------- the garage on the ground floor of a house, up a short ramp ----------
     Local +X runs into the garage; the ramp starts at −X. Walls and the floors above hide when they block the view. */
  P.garageGeom = (e) => {
    const Lt = e.rl + e.l + 0.2, x0 = -Lt / 2, xr = x0 + e.rl, xb = Lt / 2 - 0.2, top = e.fh + e.hd;
    return { Lt, x0, xr, xb, top, hw: e.w / 2 + 0.2 };
  };
  P.garage = (e) => {
    const m = mats(), g = new THREE.Group(), own = [], occ = [], G = P.garageGeom(e), wall = plaster(WALLS[(e.c || 0) % 8]), inner = plaster('#ebe7dd');
    const hw = G.hw, roomL = G.Lt / 2 - G.xr, cx = (G.xr + G.Lt / 2) / 2;
    if (e.rl > 0.05 && e.fh > 0.005) { const wd = wedge(G.x0, G.xr, e.w, 0, e.fh, 1.6); g.add(shadow(new THREE.Mesh(wd.top, m.grooves)), shadow(new THREE.Mesh(wd.sides, m.concrete))); own.push(wd.top, wd.sides); }
    // floor slab, tiled on top
    const fg = mbox(roomL, Math.max(0.02, e.fh), hw * 2, 1.2);
    const floor = add(g, fg, [m.concrete, m.concrete, m.tiles, m.concrete, m.concrete, m.concrete], cx, Math.max(0.02, e.fh) / 2, 0, own);
    void floor;
    const H = G.top + 0.3 - e.fh;                     // walls stand on the slab and run up past the ceiling
    const sideL = add(g, mbox(roomL, H, 0.2, 3.2), [wall, wall, wall, wall, inner, wall], cx, e.fh + H / 2, -hw + 0.1, own);
    const sideR = add(g, mbox(roomL, H, 0.2, 3.2), [wall, wall, wall, wall, wall, inner], cx, e.fh + H / 2, hw - 0.1, own);
    const back = add(g, mbox(0.2, H, hw * 2, 3.2), [wall, inner, wall, wall, wall, wall], G.Lt / 2 - 0.1, e.fh + H / 2, 0, own);
    const lintel = add(g, mbox(0.24, 0.3, hw * 2, 3.2), wall, G.xr + 0.12, G.top + 0.15, 0, own);
    // roller shutter drum behind the lintel, and a door in the back wall
    const drum = add(g, new THREE.CylinderGeometry(0.14, 0.14, e.w - 0.05, 14), m.galv, G.xr + 0.36, G.top - 0.16, 0, own); drum.rotation.x = Math.PI / 2;
    const door = add(g, new THREE.BoxGeometry(0.04, 2.05, 0.86), m.dark, G.xb - 0.02, e.fh + 1.03, e.w / 2 - 0.65, own); door.castShadow = false;
    // the ceiling only faces down, so it vanishes when you look in from above
    const cg = new THREE.PlaneGeometry(roomL - 0.24, e.w); cg.rotateX(Math.PI / 2); own.push(cg);
    const ceil = new THREE.Mesh(cg, inner); ceil.position.set(cx + 0.12, G.top, 0); ceil.receiveShadow = true; ceil.castShadow = true; g.add(ceil);
    const tube = add(g, new THREE.BoxGeometry(1.2, 0.04, 0.08), m.lamp, cx + 0.3, G.top - 0.03, 0, own); tube.castShadow = false;
    const upper = [lintel, drum, tube];
    if (e.fl > 0) {
      // the floors above: the street front faces −X, the rest is plain render under a flat roof
      const uh = e.fl * 3.2 + 0.6, yb = G.top + 0.3, B = new Builder(), c = (e.c || 0) % 8;
      frontage(B.at(new THREE.Matrix4().set(0, 0, -1, G.xr, 0, 1, 0, 0, 1, 0, 0, -hw, 0, 0, 0, 1)), { len: hw * 2, y0: yb, ground: false, fl: e.fl, c, sign: 0, seed: c * 97 + e.fl * 13 + Math.round(hw * 20) * 7 + 3, top: yb + uh });
      B.at(null).uvs(3.2, 3.2, 0.37, yb);
      B.box('matte', G.xr, G.Lt / 2, yb, yb + uh, -hw, hw, lin(WALLS[c]), { skip: 'ldu' });
      B.box('matte', G.xr, G.Lt / 2, yb + uh, yb + uh, -hw, hw, lin(0x8a857c), { skip: 'fblrd' });
      for (const mesh of B.meshes(g, own, houseMat)) upper.push(mesh);
    }
    const ceilBox = [G.xr - 1, G.Lt / 2 + 0.1, G.top - 0.02, 40, -hw - 0.1, hw + 0.1];
    occ.push({ box: ceilBox, meshes: upper.concat([ceil]) });
    occ.push({ box: [G.xr, G.Lt / 2, 0, G.top + 0.3, -hw, -hw + 0.2], meshes: [sideL] });
    occ.push({ box: [G.xr, G.Lt / 2, 0, G.top + 0.3, hw - 0.2, hw], meshes: [sideR] });
    occ.push({ box: [G.Lt / 2 - 0.2, G.Lt / 2, 0, G.top + 0.3, -hw, hw], meshes: [back, door] });
    g.userData.own = own; g.userData.occ = occ;
    return g;
  };

  /* ---------- a town house: front on local +Z ---------- */
  P.houseTop = (e) => 3.4 + (e.fl - 1) * 3.2 + 0.6;
  P.house = (e) => {
    const m = mats(), g = new THREE.Group(), own = [], len = e.len, dep = e.dep, top = P.houseTop(e), c = (e.c || 0) % 8, hx = len / 2, hz = dep / 2;
    const seed = c * 97 + e.fl * 13 + Math.round(len * 10) * 7 + (e.sh || 0) * 131 + Math.round(dep * 10), rand = U.rng(seed + 5);
    const B = new Builder(), wall = lin(WALLS[c]), side = lin(['#d9d4c8', '#cfd4cc', '#d8cbc2', '#ccd2d8'][c % 4]), tp = top + 0.45, t = 0.14, roofC = lin(0x8a857c);
    frontage(B.at(new THREE.Matrix4().makeTranslation(-hx, 0, hz)), { len, y0: 0, ground: true, fl: e.fl - 1, c, sign: e.sh || 0, seed, top: tp });
    B.at(null).uvs(3.2, 3.2, rand() * 3, 0.2);
    // party walls and the back, grubby towards the ground
    B.box('matte', -hx, hx, 0, 0.9, -hz, hz, mul(side, 0.74), { skip: 'fud', top: side });
    B.box('matte', -hx, hx, 0.9, tp, -hz, hz, side, { skip: 'fud' });
    // the roof slab inside a parapet
    B.box('matte', -hx + t, hx - t, top, top, -hz + t, hz - t, roofC, { skip: 'fblrd' });
    B.box('matte', -hx, hx, top, tp, hz - t, hz, wall, { skip: 'flrd' });
    B.box('matte', -hx, hx, top, tp, -hz, -hz + t, side, { skip: 'blrd' });
    B.box('matte', -hx, -hx + t, top, tp, -hz + t, hz - t, side, { skip: 'lfbd' });
    B.box('matte', hx - t, hx, top, tp, -hz + t, hz - t, side, { skip: 'rfbd' });
    B.box('matte', -hx, hx, tp, tp + 0.05, hz - t - 0.02, hz + 0.05, lin(0xefece4));
    if (e.fl <= 3 && rand() < 0.3) {
      // a corrugated sheet roof over the top floor, ridge along the street; the corrugations run down the slope
      const yr = tp + 0.3 + dep * 0.1, ye = tp + 0.06, ze = hz + 0.15, sl = Math.hypot(ze, yr - ye), col = mul(lin(TIN[Math.floor(rand() * TIN.length)]), 0.8 + rand() * 0.2);
      for (const sd of [1, -1]) {
        const xa = -hx * sd, xb = hx * sd;
        B.quad('slat', [xa, ye, sd * ze], [xb, ye, sd * ze], [xb, yr, 0], [xa, yr, 0], [0, xa / 0.3, 0, xb / 0.3, sl, xb / 0.3, sl, xa / 0.3], col);
      }
      B.quad('matte', [hx, tp, hz], [hx, tp, -hz], [hx, yr, 0], [hx, yr, 0], R(0, 0, dep / 3.2, 0.3), side);
      B.quad('matte', [-hx, tp, -hz], [-hx, tp, hz], [-hx, yr, 0], [-hx, yr, 0], R(0, 0, dep / 3.2, 0.3), side);
    } else {
      if (e.fl > 1) {                                         // a steel water tank on its stand
        const tx = hx - 0.95, tz = -hz + 0.95, leg = lin(0x7d8286);
        for (const [dx, dz] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) B.box('metal', tx + dx - 0.025, tx + dx + 0.025, top, top + 0.7, tz + dz - 0.025, tz + dz + 0.025, leg, { skip: 'd' });
        B.box('metal', tx - 0.6, tx + 0.6, top + 0.7, top + 0.74, tz - 0.36, tz + 0.36, leg);
        B.geo('metal', cachedGeo('tank', () => new THREE.CylinderGeometry(0.43, 0.43, 1.3, 18)), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(tx, top + 1.17, tz), lin(0xcfd4d8));
      }
      if (e.fl > 1 && len >= 4.2 && dep >= 6 && rand() < 0.55) {     // the head of the stairs
        const xa = -hx + t, xb = xa + 2.1, za = -hz + t, zb = za + Math.min(3, dep * 0.4);
        B.box('matte', xa, xb, top, top + 2.3, za, zb, mul(wall, 0.97), { skip: 'd' });
        B.box('matte', xa - 0.12, xb + 0.12, top + 2.3, top + 2.4, za - 0.05, zb + 0.15, roofC);
        B.quad('detail', [xa + 0.6, top + 0.02, zb + 0.004], [xa + 1.45, top + 0.02, zb + 0.004], [xa + 1.45, top + 2.02, zb + 0.004], [xa + 0.6, top + 2.02, zb + 0.004], R.apply(null, cell(0, 1)), W1);
      }
      if (dep >= 6 && rand() < 0.4) {                         // washing on a line
        const z = hz - 1.3, xa = -hx + 0.5, xb = hx - 0.5, grey = lin(0x8d9296);
        for (const x of [xa, xb]) B.box('metal', x - 0.02, x + 0.02, top, top + 1.75, z - 0.02, z + 0.02, grey, { skip: 'd' });
        B.box('metal', xa, xb, top + 1.7, top + 1.712, z - 0.006, z + 0.006, grey);
        for (let x = xa + 0.25; x + 0.7 < xb;) {
          const w = 0.4 + rand() * 0.3, h = 0.5 + rand() * 0.35, col = lin(CLOTH[Math.floor(rand() * CLOTH.length)]);
          B.quad('matte', [x, top + 1.7 - h, z], [x + w, top + 1.7 - h, z], [x + w, top + 1.7, z], [x, top + 1.7, z], Z8, col);
          B.quad('matte', [x + w, top + 1.7 - h, z], [x, top + 1.7 - h, z], [x, top + 1.7, z], [x + w, top + 1.7, z], Z8, mul(col, 0.8));
          x += w + 0.12 + rand() * 0.4;
        }
      }
    }
    B.meshes(g, own, houseMat);
    add(g, mbox(len, 3, dep, 2), m.stone, 0, -1.5, 0, own);                         // footing, seen where the street slopes
    g.userData.own = own;
    g.userData.occ = [{ box: [-hx - 0.1, hx + 0.1, -4, top + 4.6, -hz - 0.1, hz + 1.4], meshes: g.children.slice() }];
    return g;
  };

  /* ---------- a fence with a gate in it: the street is on +Z, the leaves swing in towards −Z ---------- */
  P.gateGeom = (e) => {
    const hw = e.w / 2, px = hw + 0.2, seg = Math.max(0, e.len / 2 - hw - 0.4);
    return { hw, px, seg, segC: hw + 0.4 + seg / 2 };
  };
  P.gate = (e) => {
    const m = mats(), g = new THREE.Group(), own = [], G = P.gateGeom(e), wall = plaster('#e6e0d2');
    for (const sd of [-1, 1]) {
      add(g, mbox(0.4, 2.3, 0.4, 3.2), wall, sd * G.px, 1.15, 0, own);
      add(g, new THREE.BoxGeometry(0.52, 0.1, 0.52), m.cap, sd * G.px, 2.35, 0, own);
      const lamp = add(g, new THREE.SphereGeometry(0.13, 14, 10), m.lamp, sd * G.px, 2.53, 0, own); lamp.castShadow = false;
      if (G.seg > 0.05) {
        add(g, mbox(G.seg, 0.55, 0.22, 3.2), wall, sd * G.segC, 0.275, 0, own);
        add(g, new THREE.BoxGeometry(G.seg, 0.06, 0.26), m.cap, sd * G.segC, 0.58, 0, own);
        const bg = barsPlane(G.seg, 1.2); own.push(bg);
        const bars = new THREE.Mesh(bg, m.bars); bars.position.set(sd * G.segC, 1.2, 0); bars.customDepthMaterial = m.barsDepth; bars.castShadow = true; g.add(bars);
      }
    }
    // the leaves: steel frames filled with bars
    const leaf = (len, x, z, ry) => {
      const lg = new THREE.Group(), fr = new THREE.BoxGeometry(len, 0.06, 0.05), st = new THREE.BoxGeometry(0.06, 1.75, 0.05);
      own.push(fr, st);
      for (const y of [0.12, 1.85]) { const b = shadow(new THREE.Mesh(fr, m.gate)); b.position.set(0, y, 0); lg.add(b); }
      for (const xx of [-len / 2 + 0.03, len / 2 - 0.03]) { const b = shadow(new THREE.Mesh(st, m.gate)); b.position.set(xx, 0.98, 0); lg.add(b); }
      const bg = barsPlane(len - 0.06, 1.7); own.push(bg);
      const bars = new THREE.Mesh(bg, m.bars); bars.position.y = 0.98; bars.customDepthMaterial = m.barsDepth; bars.castShadow = true; lg.add(bars);
      lg.position.set(x, 0, z); lg.rotation.y = ry; g.add(lg);
    };
    if (e.sl) leaf(e.w, G.hw + e.w / 2 + 0.1, -0.3, 0);
    else for (const sd of [-1, 1]) leaf(G.hw - 0.04, sd * (G.hw - 0.05), -G.hw / 2, Math.PI / 2);
    g.userData.own = own;
    return g;
  };

  /* ---------- two-tier stacker: slots along local X open towards +Z; an upper pallet over each ---------- */
  P.liftSlots = (e) => {
    const out = [], up = String(e.up || '');
    for (let i = 0; i < e.n; i++) {
      const rand = U.rng((e.s || 1) * 7919 + i * 131), styles = ['hatch', 'sedan', 'suv', 'city', 'hatch', 'sedan'];
      out.push({
        cx: (i + 0.5 - e.n / 2) * e.sw, up: up[i] === '1', style: styles[Math.floor(rand() * styles.length)],
        color: TS.TRAFFIC_PAINTS[Math.floor(rand() * TS.TRAFFIC_PAINTS.length)], plate: TS.Cars.plateText(rand), face: rand() < 0.5 ? 1 : -1
      });
    }
    return out;
  };
  P.LIFT = { deck: 1.98, pallet: 0.04, stop: 0.85, post: 0.16 };
  P.liftFrontPost = (e, b) => b === 0 || b === e.n || b % 2 === 0;
  P.lift = (e) => {
    const m = mats(), g = new THREE.Group(), own = [], occ = [], cars = [], L = P.LIFT, n = e.n, sw = e.sw, l = e.l, half = n * sw / 2;
    const plate = new THREE.BoxGeometry(sw - 0.2, L.pallet, l - 0.3), lip = new THREE.BoxGeometry(sw - 0.2, L.pallet + 0.005, 0.12), stop = new THREE.BoxGeometry(sw - 0.7, 0.1, 0.14);
    const post = new THREE.BoxGeometry(L.post, 2.5, L.post), uPlate = new THREE.BoxGeometry(sw - 0.14, 0.06, l - 0.25), rail = new THREE.BoxGeometry(0.05, 0.12, l - 0.25);
    own.push(plate, lip, stop, post, uPlate, rail);
    const slots = P.liftSlots(e);
    for (const s of slots) {
      add(g, plate, m.galv, s.cx, L.pallet / 2, 0);
      add(g, lip, m.hazard, s.cx, L.pallet / 2, l / 2 - 0.21);
      add(g, stop, m.yellow, s.cx, L.pallet + 0.05, -l / 2 + L.stop);
      const up = [add(g, uPlate, m.galv, s.cx, L.deck, 0), add(g, rail, m.steel, s.cx - sw / 2 + 0.1, L.deck + 0.08, 0), add(g, rail, m.steel, s.cx + sw / 2 - 0.1, L.deck + 0.08, 0)];
      if (s.up) {
        const car = TS.Cars.build({ style: s.style, color: s.color }, { plate: s.plate });
        car.group.position.set(s.cx, L.deck + 0.03, 0); car.group.rotation.y = -s.face * Math.PI / 2;
        g.add(car.group); cars.push(car); up.push(car.group);
      }
      occ.push({ box: [s.cx - sw / 2, s.cx + sw / 2, L.deck - 0.08, L.deck + 2.2, -l / 2, l / 2], meshes: up });
    }
    for (let b = 0; b <= n; b++) {
      const x = b * sw - half;
      add(g, post, m.steel, x, 1.25, -l / 2 + 0.1);
      if (P.liftFrontPost(e, b)) add(g, post, m.steel, x, 1.25, l / 2 - 0.1);
      const sb = new THREE.BoxGeometry(0.12, 0.16, l - 0.2); own.push(sb); add(g, sb, m.steel, x, 2.42, 0);
    }
    const beam = new THREE.BoxGeometry(n * sw + 0.16, 0.18, 0.16); own.push(beam);
    for (const z of [-l / 2 + 0.1, l / 2 - 0.1]) add(g, beam, m.steel, 0, 2.55, z);
    // the control post by the first slot
    const box = add(g, new THREE.BoxGeometry(0.3, 0.45, 0.18), m.galv, -half - 0.35, 1.25, l / 2 - 0.3, own);
    const panel = add(g, new THREE.BoxGeometry(0.02, 0.2, 0.12), m.lamp, -half - 0.19, 1.3, l / 2 - 0.3, own); panel.castShadow = false;
    add(g, new THREE.BoxGeometry(0.08, 1.05, 0.08), m.galv, -half - 0.35, 0.52, l / 2 - 0.3, own);
    void box;
    g.userData.own = own; g.userData.occ = occ; g.userData.cars = cars;
    return g;
  };

  /* ---------- wheel stop ---------- */
  P.stop = () => {
    const m = mats(), g = new THREE.Group();
    const body = shadow(new THREE.Mesh(cachedGeo('stopBody', () => new THREE.BoxGeometry(1.5, 0.1, 0.15)), m.yellow)); body.position.y = 0.05;
    const endG = cachedGeo('stopEnd', () => new THREE.BoxGeometry(0.1, 0.1, 0.15));
    for (const x of [-0.8, 0.8]) { const e = shadow(new THREE.Mesh(endG, m.tyre)); e.position.set(x, 0.05, 0); g.add(e); }
    for (const x of [-0.35, 0.35]) { const b = new THREE.Mesh(cachedGeo('stopBand', () => new THREE.BoxGeometry(0.2, 0.102, 0.152)), m.tyre); b.position.set(x, 0.05, 0); g.add(b); }
    g.add(body);
    return g;
  };

  /* builders that made cars must hand them back */
  const baseDispose = P.dispose;
  P.dispose = (obj) => { baseDispose(obj); const cars = obj.userData && obj.userData.cars; if (cars) for (const c of cars) c.dispose(); };
})();
