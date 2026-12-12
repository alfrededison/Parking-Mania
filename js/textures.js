'use strict';
/* Parking Mania — procedural textures (everything is drawn at load; no image files) */
(function () {
  const U = TS.U, T = TS.Tex = {};
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };
  let maxAniso = 4;
  T.setAniso = a => { maxAniso = a; };
  function tex(canvas, opts) {
    // low detail: big pictures go up at half size and without the costly sharpening at shallow angles
    if (TS.lowDetail && canvas.width >= 1024 && !(opts && opts.keep)) { const s = mk(canvas.width >> 1, Math.max(1, canvas.height >> 1)); s.getContext('2d').drawImage(canvas, 0, 0, s.width, s.height); canvas = s; }
    const t = new THREE.CanvasTexture(canvas);
    opts = opts || {};
    if (opts.srgb !== false) t.encoding = THREE.sRGBEncoding;
    if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opts.repeat[0], opts.repeat[1]); }
    t.anisotropy = TS.lowDetail ? 1 : maxAniso;
    return t;
  }
  T.tex = tex;

  /* tileable value noise field (Float32Array n*n) built from wrapped random grids */
  function noiseField(n, octaves, rand) {
    const out = new Float32Array(n * n);
    let amp = 1, tot = 0;
    for (let o = 0; o < octaves.length; o++) {
      const g = octaves[o], grid = new Float32Array(g * g);
      for (let i = 0; i < g * g; i++) grid[i] = rand();
      const sc = g / n;
      for (let y = 0; y < n; y++) {
        const fy = y * sc, y0 = Math.floor(fy), ty = U.smooth(fy - y0), y1 = (y0 + 1) % g;
        for (let x = 0; x < n; x++) {
          const fx = x * sc, x0 = Math.floor(fx), tx = U.smooth(fx - x0), x1 = (x0 + 1) % g;
          const a = grid[y0 * g + x0], b = grid[y0 * g + x1], c = grid[y1 * g + x0], d = grid[y1 * g + x1];
          out[y * n + x] += amp * (a + (b - a) * tx + (c - a + (a - b - c + d) * tx) * ty);
        }
      }
      tot += amp; amp *= 0.55;
    }
    for (let i = 0; i < out.length; i++) out[i] /= tot;
    return out;
  }
  function normalFromHeight(h, n, strength) {
    const c = mk(n), x = c.getContext('2d'), im = x.createImageData(n, n), d = im.data;
    for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) {
      const l = h[y * n + (xx + n - 1) % n], r = h[y * n + (xx + 1) % n];
      const u = h[((y + n - 1) % n) * n + xx], dn = h[((y + 1) % n) * n + xx];
      let nx = (l - r) * strength, ny = (u - dn) * strength, nz = 1;
      const il = 1 / Math.hypot(nx, ny, nz); nx *= il; ny *= il; nz *= il;
      const i = (y * n + xx) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return c;
  }

  T.noiseField = noiseField; T.normalFromHeight = normalFromHeight;

  /* asphalt: colour + normal + roughness, tiles every few metres */
  T.asphalt = (repeat) => {
    const n = 512, rand = U.rng(7);
    const base = noiseField(n, [8, 32, 128], rand);
    const h = new Float32Array(n * n);
    const c = mk(n), x = c.getContext('2d'), im = x.createImageData(n, n), d = im.data;
    const rc = mk(n), rx = rc.getContext('2d'), rim = rx.createImageData(n, n), rd = rim.data;
    for (let i = 0; i < n * n; i++) {
      const grain = rand(), stone = rand();
      let v = 50 + base[i] * 20 + (grain - 0.5) * 20, hh = base[i] * 0.4 + grain * 0.5;
      if (stone > 0.965) { v += 30 + rand() * 34; hh += 0.7; }       // pale aggregate
      else if (stone < 0.05) { v -= 15; hh -= 0.5; }                 // voids
      d[i * 4] = v * 0.97; d[i * 4 + 1] = v * 0.985; d[i * 4 + 2] = v * 1.03; d[i * 4 + 3] = 255;
      h[i] = hh;
      const ro = 200 + (grain - 0.5) * 60 - (stone > 0.965 ? 60 : 0);
      rd[i * 4] = rd[i * 4 + 1] = rd[i * 4 + 2] = ro; rd[i * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0); rx.putImageData(rim, 0, 0);
    return {
      map: tex(c, { repeat }), normalMap: tex(normalFromHeight(h, n, 2.2), { repeat, srgb: false }),
      roughnessMap: tex(rc, { repeat, srgb: false })
    };
  };

  /* one big transparent decal for the whole lot: patches, sealed cracks, oil, scuffs */
  T.lotDecal = (wM, dM) => {
    const W = 2048, H = Math.round(W * dM / wM), c = mk(W, H), x = c.getContext('2d'), rand = U.rng(21);
    const px = W / wM;
    // broad tonal drift
    for (let i = 0; i < 46; i++) {
      const cx = rand() * W, cy = rand() * H, r = (4 + rand() * 9) * px, dark = rand() > 0.45;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, dark ? 'rgba(8,9,11,0.16)' : 'rgba(150,152,150,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    // resurfaced patches
    for (let i = 0; i < 7; i++) {
      const w = (2 + rand() * 5) * px, h = (1.5 + rand() * 3) * px, cx = rand() * (W - w), cy = rand() * (H - h);
      x.fillStyle = 'rgba(10,11,13,' + (0.16 + rand() * 0.14).toFixed(2) + ')'; x.fillRect(cx, cy, w, h);
      x.strokeStyle = 'rgba(4,4,5,0.5)'; x.lineWidth = 0.05 * px; x.strokeRect(cx, cy, w, h);
    }
    // crack-seal squiggles
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (let i = 0; i < 30; i++) {
      let cx = rand() * W, cy = rand() * H, a = rand() * 6.28;
      x.strokeStyle = 'rgba(5,5,6,' + (0.35 + rand() * 0.4).toFixed(2) + ')'; x.lineWidth = (0.03 + rand() * 0.05) * px;
      x.beginPath(); x.moveTo(cx, cy);
      const segs = 6 + Math.floor(rand() * 16);
      for (let s = 0; s < segs; s++) { a += (rand() - 0.5) * 1.1; cx += Math.cos(a) * px * (0.3 + rand() * 0.6); cy += Math.sin(a) * px * (0.3 + rand() * 0.6); x.lineTo(cx, cy); }
      x.stroke();
    }
    // oil drips and stains
    for (let i = 0; i < 90; i++) {
      const cx = rand() * W, cy = rand() * H, r = (0.08 + rand() * rand() * 0.6) * px;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, 'rgba(3,3,4,' + (0.25 + rand() * 0.4).toFixed(2) + ')'); g.addColorStop(0.6, 'rgba(3,3,4,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, r, r * (0.6 + rand() * 0.6), rand() * 3, 0, 6.3); x.fill();
    }
    // gully grates along the edges and a couple of inspection covers
    for (let i = 0; i < 12; i++) {
      const side = i % 2, gx = (0.08 + 0.168 * Math.floor(i / 2)) * W, gy = side ? H - 1.0 * px : 1.0 * px, s = 0.46 * px;
      x.fillStyle = '#0b0b0c'; x.fillRect(gx - s / 2, gy - s / 2, s, s);
      x.strokeStyle = '#3a3b3d'; x.lineWidth = 1; for (let k = 1; k < 5; k++) { x.beginPath(); x.moveTo(gx - s / 2 + k * s / 5, gy - s / 2 + 1); x.lineTo(gx - s / 2 + k * s / 5, gy + s / 2 - 1); x.stroke(); }
      const g = x.createRadialGradient(gx, gy, s * 0.4, gx, gy, s * 2.4); g.addColorStop(0, 'rgba(5,5,6,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(gx - s * 2.4, gy - s * 2.4, s * 4.8, s * 4.8);
    }
    for (const [mx, my] of [[0.22, 0.42], [0.63, 0.55], [0.84, 0.3]]) {
      const cx = mx * W, cy = my * H, r = 0.33 * px;
      x.fillStyle = '#2a2b2d'; x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill(); x.strokeStyle = '#0b0b0c'; x.lineWidth = 2; x.stroke();
      x.strokeStyle = '#3d3e41'; x.lineWidth = 1; for (let k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(cx - r * 0.7, cy + k * r * 0.28); x.lineTo(cx + r * 0.7, cy + k * r * 0.28); x.stroke(); }
    }
    // tyre scuff arcs
    for (let i = 0; i < 26; i++) {
      const cx = rand() * W, cy = rand() * H, r = (3 + rand() * 6) * px, a0 = rand() * 6.28, a1 = a0 + 0.2 + rand() * 0.9;
      x.strokeStyle = 'rgba(6,6,7,' + (0.08 + rand() * 0.14).toFixed(2) + ')'; x.lineWidth = 0.2 * px;
      x.beginPath(); x.arc(cx, cy, r, a0, a1); x.stroke();
      x.beginPath(); x.arc(cx, cy, r + 1.5 * px, a0, a1); x.stroke();
    }
    const t = tex(c); return t;
  };

  T.concrete = (repeat, tone) => {
    const n = 256, rand = U.rng(33), f = noiseField(n, [4, 16, 64], rand);
    const c = mk(n), x = c.getContext('2d'), im = x.createImageData(n, n), d = im.data, b = tone || 150;
    for (let i = 0; i < n * n; i++) {
      let v = b + (f[i] - 0.5) * 46 + (rand() - 0.5) * 16; if (rand() > 0.992) v -= 40;
      d[i * 4] = v * 1.01; d[i * 4 + 1] = v; d[i * 4 + 2] = v * 0.97; d[i * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return tex(c, { repeat });
  };
  T.pavers = (repeat) => {
    const n = 256, c = mk(n), x = c.getContext('2d'), rand = U.rng(5);
    x.fillStyle = '#6f6d68'; x.fillRect(0, 0, n, n);
    const s = n / 4;
    for (let j = 0; j < 4; j++) for (let i = -1; i < 4; i++) {
      const v = 138 + rand() * 38; x.fillStyle = `rgb(${v},${v - 3},${v - 9})`;
      x.fillRect(i * s + (j % 2 ? s / 2 : 0) + 2, j * s + 2, s - 4, s - 4);
    }
    const im = x.getImageData(0, 0, n, n), d = im.data;
    for (let i = 0; i < n * n; i++) { const g = (rand() - 0.5) * 22; d[i * 4] += g; d[i * 4 + 1] += g; d[i * 4 + 2] += g; }
    x.putImageData(im, 0, 0);
    return tex(c, { repeat });
  };
  T.grass = (repeat) => {
    const n = 256, rand = U.rng(11), f = noiseField(n, [2, 5, 16, 64], rand);
    const c = mk(n), x = c.getContext('2d'), im = x.createImageData(n, n), d = im.data;
    for (let i = 0; i < n * n; i++) {
      const v = f[i] + (rand() - 0.5) * 0.5;
      d[i * 4] = 44 + v * 40; d[i * 4 + 1] = 78 + v * 58; d[i * 4 + 2] = 30 + v * 22; d[i * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return tex(c, { repeat });
  };
  T.foliage = () => {
    const n = 256, rand = U.rng(19), c = mk(n), x = c.getContext('2d');
    x.fillStyle = '#16260f'; x.fillRect(0, 0, n, n);
    for (let i = 0; i < 900; i++) {                     // overlapping leaves, drawn wrapped so the tile repeats
      const cx = rand() * n, cy = rand() * n, len = 5 + rand() * 7, a = rand() * 6.283, l = 16 + rand() * 30;
      x.fillStyle = `hsl(${95 + rand() * 28},${36 + rand() * 22}%,${l}%)`;
      for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
        if (cx + ox < -16 || cx + ox > n + 16 || cy + oy < -16 || cy + oy > n + 16) continue;
        x.save(); x.translate(cx + ox, cy + oy); x.rotate(a);
        x.beginPath(); x.moveTo(-len, 0); x.quadraticCurveTo(0, -len * 0.6, len, 0); x.quadraticCurveTo(0, len * 0.6, -len, 0); x.fill(); x.restore();
      }
    }
    return tex(c, { repeat: [3, 3] });
  };
  /* ---------- buildings and street ---------- */
  const pair = (w, h, draw) => {
    const a = mk(w, h), e = mk(w, h), xa = a.getContext('2d'), xe = e.getContext('2d');
    xe.fillStyle = '#000'; xe.fillRect(0, 0, w, h); draw(xa, xe, w, h);
    const o = { repeat: [1, 1] }; return { map: tex(a, o), emissiveMap: tex(e, o) };
  };
  const speckle = (x, w, h, amt, seed) => { const rand = U.rng(seed), im = x.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < w * h; i++) { const g = (rand() - 0.5) * amt; d[i * 4] += g; d[i * 4 + 1] += g; d[i * 4 + 2] += g; } x.putImageData(im, 0, 0); };
  /* one 8 × 8 m bay of a retail shed: glazed shopfront, fascia band, ribbed cladding above */
  T.facadeRetail = () => pair(512, 512, (x, e, w, h) => {
    const Y = m => h - m * 64;
    x.fillStyle = '#b3b9be'; x.fillRect(0, 0, w, h);
    for (let y = 0; y < Y(4.7); y += 8) { x.fillStyle = 'rgba(0,0,0,0.07)'; x.fillRect(0, y, w, 2); x.fillStyle = 'rgba(255,255,255,0.1)'; x.fillRect(0, y + 2, w, 1); }
    for (let i = 0; i <= 4; i++) { x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(i * 128 - 1, 0, 2, Y(4.7)); }
    x.fillStyle = '#8f969c'; x.fillRect(0, 0, w, 14);                                   // coping
    x.fillStyle = '#243240'; x.fillRect(0, Y(4.7), w, Y(3.45) - Y(4.7));                // fascia
    const g = x.createLinearGradient(0, Y(3.4), 0, Y(0.3)); g.addColorStop(0, '#4d6a80'); g.addColorStop(0.45, '#24333f'); g.addColorStop(1, '#141b21');
    x.fillStyle = g; x.fillRect(0, Y(3.4), w, Y(0.3) - Y(3.4));
    x.save(); x.beginPath(); x.rect(0, Y(3.4), w, Y(0.3) - Y(3.4)); x.clip();
    for (let i = -2; i < 8; i++) { x.fillStyle = 'rgba(220,235,250,0.07)'; x.beginPath(); x.moveTo(i * 90, Y(0.3)); x.lineTo(i * 90 + 40, Y(0.3)); x.lineTo(i * 90 + 170, Y(3.4)); x.lineTo(i * 90 + 130, Y(3.4)); x.fill(); }
    x.restore();
    x.fillStyle = '#23262a';
    for (let i = 0; i <= 4; i++) x.fillRect(i * 128 - 4, Y(3.45), 8, Y(0.3) - Y(3.45));
    x.fillRect(0, Y(2.55), w, 6); x.fillRect(0, Y(3.45), w, 6);
    x.fillRect(250, Y(2.5), 6, Y(0.3) - Y(2.5));                                         // double doors in the middle bay
    x.fillStyle = '#b9bec3'; x.fillRect(236, Y(1.45), 6, 50); x.fillRect(264, Y(1.45), 6, 50);
    x.fillStyle = '#39332f'; x.fillRect(0, Y(0.3), w, h - Y(0.3));                       // plinth
    speckle(x, w, h, 9, 61);
    const ge = e.createLinearGradient(0, Y(3.4), 0, Y(0.3)); ge.addColorStop(0, '#e9c58d'); ge.addColorStop(1, '#6e4a22');
    e.fillStyle = ge; e.fillRect(0, Y(3.4), w, Y(0.3) - Y(3.4));
    const rs = U.rng(64);                                                                // shelving and stock, seen as silhouettes against the shop lights
    for (let i = 0; i < 26; i++) { const sw = 18 + rs() * 46, sh = 30 + rs() * 90; e.fillStyle = `rgba(20,14,8,${(0.45 + rs() * 0.4).toFixed(2)})`; e.fillRect(rs() * w, Y(0.3) - sh, sw, sh); }
    for (let i = 0; i < 6; i++) { e.fillStyle = 'rgba(255,244,220,0.9)'; e.fillRect(20 + i * 84, Y(3.25), 50, 5); }
    e.fillStyle = '#000'; for (let i = 0; i <= 4; i++) e.fillRect(i * 128 - 4, Y(3.45), 8, Y(0.3) - Y(3.45)); e.fillRect(0, Y(2.55), w, 6);
  });
  /* 6 m × two storeys of a brick office: four windows, some lit after dark */
  T.facadeOffice = () => pair(384, 460, (x, e, w, h) => {
    const rand = U.rng(88);
    x.fillStyle = '#8d5b45'; x.fillRect(0, 0, w, h);
    for (let r = 0; r * 5 < h; r++) for (let c = -1; c * 14 < w; c++) {
      const v = (rand() - 0.5) * 26; x.fillStyle = `rgb(${141 + v},${91 + v * 0.7},${69 + v * 0.6})`;
      x.fillRect(c * 14 + (r % 2 ? 7 : 0) + 1, r * 5 + 1, 13, 4);
    }
    x.fillStyle = 'rgba(60,40,32,0.25)'; for (let r = 0; r * 5 < h; r++) x.fillRect(0, r * 5, w, 1);
    x.fillStyle = '#b9b1a2'; x.fillRect(0, h / 2 - 6, w, 8); x.fillRect(0, h - 8, w, 8);   // string courses
    let k = 0;
    for (const fy of [0, 1]) for (const fx of [0, 1]) {
      const X0 = 34 + fx * 192, Y0 = 44 + fy * 230, ww = 122, wh = 122;
      x.fillStyle = '#e6e4dc'; x.fillRect(X0 - 5, Y0 - 5, ww + 10, wh + 10);
      const g = x.createLinearGradient(0, Y0, 0, Y0 + wh); g.addColorStop(0, '#6e8fa8'); g.addColorStop(0.5, '#34495a'); g.addColorStop(1, '#1b2630');
      x.fillStyle = g; x.fillRect(X0, Y0, ww, wh);
      x.fillStyle = 'rgba(230,240,250,0.14)'; x.beginPath(); x.moveTo(X0, Y0 + wh); x.lineTo(X0 + 40, Y0 + wh); x.lineTo(X0 + ww, Y0 + 20); x.lineTo(X0 + ww, Y0); x.lineTo(X0 + 70, Y0); x.fill();
      x.fillStyle = '#e6e4dc'; x.fillRect(X0 + ww / 2 - 2, Y0, 4, wh); x.fillRect(X0, Y0 + wh * 0.38, ww, 4);
      x.fillStyle = '#c9c2b3'; x.fillRect(X0 - 10, Y0 + wh + 5, ww + 20, 9);
      x.fillStyle = '#74483a'; x.fillRect(X0 - 5, Y0 - 16, ww + 10, 11);
      if (k === 1 || k === 2) { e.fillStyle = k === 1 ? '#ffd9a0' : '#cfe0ff'; e.fillRect(X0, Y0, ww, wh); e.fillStyle = '#000'; e.fillRect(X0 + ww / 2 - 2, Y0, 4, wh); e.fillRect(X0, Y0 + wh * 0.38, ww, 4); e.fillStyle = 'rgba(0,0,0,0.45)'; e.fillRect(X0, Y0 + wh * 0.62, ww, wh * 0.38); }
      k++;
    }
    speckle(x, w, h, 8, 62);
  });
  T.shopSign = (text, bg, fg) => pair(512, 72, (x, e, w, h) => {
    for (const c of [x, e]) {
      c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '700 46px "Barlow Condensed", "Arial Narrow", sans-serif'; c.fillText(text, w / 2, h / 2 + 3, w - 40);
    }
  });
  T.roundSign = (text) => {
    const c = mk(128, 128), x = c.getContext('2d');
    x.fillStyle = '#8a9098'; x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#f4f3ee'; x.beginPath(); x.arc(64, 64, 62, 0, 6.3); x.fill(); x.strokeStyle = '#c2161c'; x.lineWidth = 13; x.beginPath(); x.arc(64, 64, 53, 0, 6.3); x.stroke();
    x.fillStyle = '#111'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 70px "Barlow Condensed", Arial, sans-serif'; x.fillText(text, 64, 69);
    return tex(c);
  };
  T.roadDash = () => { const c = mk(128, 8), x = c.getContext('2d'); x.fillStyle = '#e8e6dc'; x.fillRect(0, 0, 44, 8); const t = tex(c, { repeat: [1, 1] }); return t; };
  T.payMachine = () => {
    const c = mk(128, 384), x = c.getContext('2d');
    x.fillStyle = '#1b4f9c'; x.fillRect(0, 0, 128, 384); x.fillStyle = '#f1efe6'; x.fillRect(0, 0, 128, 70);
    x.fillStyle = '#1b4f9c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 60px "Barlow Condensed", Arial, sans-serif'; x.fillText('P', 64, 38);
    x.fillStyle = '#0c1118'; x.fillRect(22, 96, 84, 56); x.fillStyle = '#7fd0a0'; x.font = '600 15px "Barlow Condensed", Arial, sans-serif'; x.fillText('PAY HERE', 64, 124);
    x.fillStyle = '#c9ced4'; for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) x.fillRect(30 + k * 26, 172 + r * 22, 18, 14);
    x.fillStyle = '#0c1118'; x.fillRect(30, 256, 68, 10); x.fillRect(30, 290, 68, 34);
    return tex(c);
  };
  /* shallow standing water after rain: opaque where it pools, clear elsewhere */
  T.puddles = (wM, dM) => {
    const W = 1024, H = Math.round(W * dM / wM), c = mk(W, H), x = c.getContext('2d'), rand = U.rng(97), px = W / wM;
    // broad shallow sheets where the surface dips, from a smooth noise field, then deeper pools on top
    const n = 256, f = noiseField(n, [3, 7, 19], rand), sm = mk(n, n), sx = sm.getContext('2d'), im = sx.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const v = U.smooth((f[i] - 0.47) / 0.16) * 205; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = v; }
    sx.putImageData(im, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(sm, 0, 0, W, H);
    for (let i = 0; i < 13; i++) {
      const cx = (0.06 + rand() * 0.88) * W, cy = (0.06 + rand() * 0.88) * H, n = 4 + Math.floor(rand() * 5);
      for (let k = 0; k < n; k++) {
        const ox = cx + (rand() - 0.5) * 2.6 * px, oy = cy + (rand() - 0.5) * 1.8 * px, r = (0.5 + rand() * 1.1) * px;
        const g = x.createRadialGradient(ox, oy, r * 0.45, ox, oy, r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.beginPath(); x.ellipse(ox, oy, r, r * (0.5 + rand() * 0.4), rand() * 3, 0, 6.3); x.fill();
      }
    }
    // the mask is read from the red channel, so flatten it onto black
    const out = mk(W, H), ox = out.getContext('2d'); ox.fillStyle = '#000'; ox.fillRect(0, 0, W, H); ox.drawImage(c, 0, 0);
    return tex(out, { srgb: false });
  };

  /* distant woodland: a ragged band of crowns, clear above */
  T.treeline = () => {
    const w = 1024, h = 128, c = mk(w, h), x = c.getContext('2d'), rand = U.rng(73);
    for (let layer = 0; layer < 2; layer++) {
      const v = layer ? 255 : 200;
      x.fillStyle = `rgb(${v},${v},${v})`;
      for (let i = 0; i < 150; i++) {
        const cx = rand() * w, r = 10 + rand() * 20, top = h - (26 + rand() * (layer ? 26 : 46)) - r;
        for (const ox of [-w, 0, w]) { x.beginPath(); x.ellipse(cx + ox, top + r, r, r * (0.9 + rand() * 0.5), 0, 0, 6.3); x.fill(); x.fillRect(cx + ox - r, top + r, r * 2, h); }
      }
    }
    x.fillStyle = '#fff'; x.fillRect(0, h - 30, w, 30);
    const t = tex(c, { repeat: [1, 1] }); t.wrapT = THREE.ClampToEdgeWrapping; return t;
  };
  /* a spray of leaves on a clear background: one card of a canopy or shrub */
  T.leaves = () => {
    const n = 256, c = mk(n), x = c.getContext('2d'), rand = U.rng(57);
    for (let i = 0; i < 130; i++) {
      const a = rand() * 6.283, r = Math.pow(rand(), 0.6) * n * 0.44, cx = n / 2 + Math.cos(a) * r, cy = n / 2 + Math.sin(a) * r;
      const len = 13 + rand() * 15, l = 26 + rand() * 30;
      x.save(); x.translate(cx, cy); x.rotate(rand() * 6.283);
      x.fillStyle = `hsl(${92 + rand() * 30},${38 + rand() * 22}%,${l}%)`;
      x.beginPath(); x.moveTo(-len, 0); x.quadraticCurveTo(0, -len * 0.55, len, 0); x.quadraticCurveTo(0, len * 0.55, -len, 0); x.fill();
      x.strokeStyle = `hsla(100,40%,${l + 14}%,0.55)`; x.lineWidth = 1; x.beginPath(); x.moveTo(-len, 0); x.lineTo(len, 0); x.stroke();
      x.restore();
    }
    const t = tex(c); return t;
  };
  T.hazard = () => {
    const n = 128, c = mk(n), x = c.getContext('2d');
    x.fillStyle = '#f0b90a'; x.fillRect(0, 0, n, n); x.fillStyle = '#131313';
    for (let i = -2; i < 4; i++) { x.beginPath(); x.moveTo(i * 64, n); x.lineTo(i * 64 + 32, n); x.lineTo(i * 64 + 32 + n, 0); x.lineTo(i * 64 + n, 0); x.fill(); }
    const rand = U.rng(3), im = x.getImageData(0, 0, n, n), d = im.data;
    for (let i = 0; i < n * n; i++) { const g = (rand() - 0.5) * 26; d[i * 4] += g; d[i * 4 + 1] += g; d[i * 4 + 2] += g; }
    x.putImageData(im, 0, 0);
    return tex(c, { repeat: [1, 1] });
  };
  /* worn road paint: opaque white with chips knocked out of the alpha */
  T.paint = (tint) => {
    const n = 256, rand = U.rng(41), f = noiseField(n, [8, 32, 96], rand);
    const c = mk(n), x = c.getContext('2d'), im = x.createImageData(n, n), d = im.data;
    const col = new THREE.Color(tint || '#ecebe3');
    for (let i = 0; i < n * n; i++) {
      const g = 0.9 + rand() * 0.1, wear = f[i] + (rand() - 0.5) * 0.35;
      d[i * 4] = col.r * 255 * g; d[i * 4 + 1] = col.g * 255 * g; d[i * 4 + 2] = col.b * 255 * g;
      d[i * 4 + 3] = wear < 0.33 ? 60 + wear * 300 : 235;
    }
    x.putImageData(im, 0, 0);
    return tex(c, { repeat: [1, 1] });
  };
  T.blob = () => {
    const n = 128, c = mk(n), x = c.getContext('2d');
    const g = x.createRadialGradient(n / 2, n / 2, n * 0.12, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.78)'); g.addColorStop(0.55, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, n, n);
    return tex(c);
  };
  /* stencilled ground text (bay numbers, arrows) */
  T.stencil = (text, color) => {
    const c = mk(256, 256), x = c.getContext('2d');
    x.clearRect(0, 0, 256, 256);
    x.fillStyle = color || '#ecebe3'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '800 190px "Big Shoulders Stencil", "Barlow Condensed", Impact, sans-serif';
    x.fillText(text, 128, 138, 240);
    const im = x.getImageData(0, 0, 256, 256), d = im.data, rand = U.rng(text.length * 13 + text.charCodeAt(0));
    for (let i = 0; i < 256 * 256; i++) if (d[i * 4 + 3] > 0 && rand() < 0.16) d[i * 4 + 3] *= rand();
    x.putImageData(im, 0, 0);
    return tex(c);
  };
  T.plate = (text, rear) => {
    const c = mk(256, 64), x = c.getContext('2d');
    x.fillStyle = rear ? '#f2c41a' : '#f1f1ee'; x.fillRect(0, 0, 256, 64);
    x.strokeStyle = '#161616'; x.lineWidth = 3; x.strokeRect(3, 3, 250, 58);
    x.fillStyle = '#111'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '700 46px "Barlow Condensed", "Arial Narrow", sans-serif';
    x.fillText(text, 128, 35, 236);
    return tex(c);
  };
  T.arrow = (color) => {
    const c = mk(128, 256), x = c.getContext('2d');
    x.fillStyle = color || '#f5c518';
    for (let i = 0; i < 3; i++) {
      const y = 30 + i * 78;
      x.beginPath(); x.moveTo(64, y); x.lineTo(112, y + 46); x.lineTo(112, y + 70); x.lineTo(64, y + 24); x.lineTo(16, y + 70); x.lineTo(16, y + 46); x.closePath(); x.fill();
    }
    return tex(c);
  };
  T.signFace = () => {
    const c = mk(512, 256), x = c.getContext('2d');
    x.fillStyle = '#17479e'; x.fillRect(0, 0, 512, 256);
    x.strokeStyle = '#f1efe6'; x.lineWidth = 10; x.strokeRect(14, 14, 484, 228);
    x.fillStyle = '#f1efe6'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '800 150px "Big Shoulders Stencil", "Barlow Condensed", Impact, sans-serif'; x.fillText('P', 100, 136);
    x.font = '800 62px "Big Shoulders Stencil", "Barlow Condensed", Impact, sans-serif'; x.fillText('PARKING MANIA', 322, 106, 296);
    x.font = '600 34px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillText('PRACTICE YARD · 5 MPH', 328, 176, 300);
    return tex(c);
  };
})();
