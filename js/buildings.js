'use strict';
/* Parking Mania — terrain and street furniture: ramps, a garage inside a house, town houses, a gate in a fence,
   a two-tier stacker, wheel stops, motorbikes and trees. Like props.js, every builder returns an Object3D
   centred on the entity origin with local +X along its long axis.
   userData.own lists what to dispose, userData.occ the boxes that hide when they block the camera.    */
(function () {
  const U = TS.U, P = TS.Props, T = TS.Tex;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };
  const shadow = (m, cast, recv) => { m.castShadow = cast !== false; m.receiveShadow = recv !== false; return m; };

  /* ---------- textures ---------- */
  const TX = {};
  function speckle(x, w, h, n, a, rand) { for (let i = 0; i < n; i++) { const v = rand() > 0.5 ? 255 : 0; x.fillStyle = `rgba(${v},${v},${v},${a * rand()})`; x.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2); } }
  // ramp concrete with anti-slip grooves across it: 256 px = 1.6 m
  TX.grooves = () => TX._gr || (TX._gr = (() => {
    const c = mk(256), x = c.getContext('2d'), rand = U.rng(5);
    x.fillStyle = '#7f7d78'; x.fillRect(0, 0, 256, 256); speckle(x, 256, 256, 2600, 0.16, rand);
    for (let y = 0; y < 256; y += 32) { x.fillStyle = 'rgba(30,28,25,0.5)'; x.fillRect(0, y, 256, 7); x.fillStyle = 'rgba(255,255,255,0.1)'; x.fillRect(0, y + 7, 256, 2); }
    return T.tex(c, { repeat: [1, 1] });
  })());
  // stone retaining wall: 256 px = 2 m
  TX.stone = () => TX._st || (TX._st = (() => {
    const c = mk(256), x = c.getContext('2d'), rand = U.rng(9);
    x.fillStyle = '#5d5a54'; x.fillRect(0, 0, 256, 256);
    for (let row = 0, y = 0; y < 256; row++) {
      const hh = 26 + Math.floor(rand() * 14), hb = Math.min(hh, 256 - y);
      for (let xx = -Math.floor(rand() * 40); xx < 256;) {
        const ww = 34 + Math.floor(rand() * 40), g = 108 + Math.floor(rand() * 50);
        x.fillStyle = `rgb(${g},${g - 4},${g - 10})`;
        x.fillRect(xx + 2, y + 2, ww - 4, hb - 4);
        if (xx + ww > 256) { x.fillRect(xx + 2 - 256, y + 2, ww - 4, hb - 4); }
        xx += ww;
      }
      y += hh;
    }
    speckle(x, 256, 256, 3000, 0.2, rand);
    return T.tex(c, { repeat: [1, 1] });
  })());
  // glazed floor tiles, 60 cm: 256 px = 1.2 m
  TX.tiles = () => TX._ti || (TX._ti = (() => {
    const c = mk(256), x = c.getContext('2d'), rand = U.rng(13);
    x.fillStyle = '#a49d8f'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const g = 212 + Math.floor(rand() * 14); x.fillStyle = `rgb(${g},${g - 6},${g - 18})`; x.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); }
    speckle(x, 256, 256, 900, 0.08, rand);
    return T.tex(c, { repeat: [1, 1] });
  })());
  // railing: vertical bars between two rails, transparent between. 64 px across = 4 bars = 0.48 m
  TX.bars = () => TX._ba || (TX._ba = (() => {
    const c = mk(64, 128), x = c.getContext('2d');
    x.fillStyle = '#23262a';
    for (let i = 0; i < 4; i++) x.fillRect(i * 16 + 6, 0, 4, 128);
    x.fillRect(0, 0, 64, 7); x.fillRect(0, 121, 64, 7); x.fillRect(0, 60, 64, 3);
    const t = T.tex(c, { repeat: [1, 1] }); t.wrapT = THREE.ClampToEdgeWrapping; return t;
  })());

  /* A town-house front, drawn floor by floor: a shutter or a shop on the ground floor, then windows with
     louvred shutters. The emissive twin lights some of the windows after dark. 40 px a metre.          */
  const WALLS = ['#e7d39a', '#d5e3d8', '#efcfbf', '#c7d7e8', '#ece6d8', '#e4b483', '#bccfa9', '#d6c3df'];
  const SHUT = ['#3f7a5a', '#6b4a32', '#2f5f7a', '#7a3434', '#3f7a5a', '#55606b', '#6b4a32', '#2f5f7a'];
  const SIGNS = [['TẠP HOÁ', '#c8202a', '#ffe14a'], ['CÀ PHÊ', '#2c4a2e', '#f4e7c8'], ['PHỞ BÒ', '#1f4fa0', '#ffffff'], ['SỬA XE', '#f2c200', '#1d1d1d'],
    ['CẮT TÓC', '#8a1d5e', '#ffffff'], ['NHÀ THUỐC', '#0f7a3d', '#ffffff'], ['BÁNH MÌ', '#d4561b', '#fff5d6'], ['ĐIỆN THOẠI', '#1d2b6b', '#ffd400']];
  /* Fronts are shared between houses that look alike and counted: once nothing shows one it waits in `idle`,
     and only the last few idle ones are kept, so dragging a slider in the editor cannot pile up textures. */
  const facadeCache = {}, idle = [], IDLE_MAX = 12;
  function facade(c, fl, len, ground, sign) {
    const key = [c, fl, Math.round(len * 2), ground ? 1 : 0, sign].join('|');
    let mat = facadeCache[key];
    if (mat) { const i = idle.indexOf(mat); if (i >= 0) idle.splice(i, 1); }
    else { mat = facadeCache[key] = paintFacade(c, fl, len, ground, sign); mat.userData.key = key; mat.userData.refs = 0; }
    mat.userData.refs++;
    return mat;
  }
  function releaseFacade(mat) {
    if (--mat.userData.refs > 0) return;
    idle.push(mat);
    while (idle.length > IDLE_MAX) {
      const old = idle.shift(), gm = TS.World.glowMats, i = gm ? gm.indexOf(old) : -1;
      delete facadeCache[old.userData.key];
      if (i >= 0) gm.splice(i, 1);
      old.map.dispose(); old.emissiveMap.dispose(); old.dispose();
    }
  }
  function paintFacade(c, fl, len, ground, sign) {
    const PX = 40, top = (ground ? 3.4 : 0) + (ground ? fl - 1 : fl) * 3.2 + 0.6;
    const w = Math.min(512, Math.round(len * PX)), h = Math.min(1024, Math.round(top * PX)), sx = w / len, sy = h / top;
    const cv = mk(w, h), x = cv.getContext('2d'), ce = mk(w, h), xe = ce.getContext('2d'), rand = U.rng(c * 97 + fl * 13 + Math.round(len * 10) + sign * 7);
    const X = (m) => m * sx, Y = (m) => h - m * sy;
    x.fillStyle = WALLS[c % 8]; x.fillRect(0, 0, w, h);
    xe.fillStyle = '#000'; xe.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(60,50,40,${0.03 + rand() * 0.05})`; const sw2 = 2 + rand() * 10; x.fillRect(rand() * w, rand() * h * 0.6, sw2, h); }
    let base = 0;
    if (ground) {
      // ground floor: a roller shutter, or a shop front under a sign
      const m0 = 0.35, m1 = len - 0.35;
      if (sign) {
        const [txt, bg, fg] = SIGNS[(sign - 1) % SIGNS.length];
        x.fillStyle = '#20262c'; x.fillRect(X(m0), Y(2.7), X(m1) - X(m0), Y(0) - Y(2.7));
        xe.fillStyle = '#7a6040'; xe.fillRect(X(m0), Y(2.7), X(m1) - X(m0), Y(0) - Y(2.7));
        x.fillStyle = 'rgba(255,240,210,0.16)'; for (let k = 0; k < 3; k++) x.fillRect(X(m0 + (m1 - m0) * (k + 0.15) / 3), Y(2.6), X(0.9), Y(0.1) - Y(2.6));
        x.fillStyle = bg; x.fillRect(X(0.1), Y(3.35), X(len - 0.1) - X(0.1), Y(2.8) - Y(3.35));
        xe.fillStyle = '#3a3a3a'; xe.fillRect(X(0.1), Y(3.35), X(len - 0.1) - X(0.1), Y(2.8) - Y(3.35));
        x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
        let fs = Math.round(0.42 * sy); x.font = `800 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`;
        while (x.measureText(txt).width > X(len - 0.5) && fs > 6) { fs--; x.font = `800 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`; }
        x.fillText(txt, w / 2, Y(3.08));
      } else {
        x.fillStyle = '#8f959b'; x.fillRect(X(m0), Y(2.75), X(m1) - X(m0), Y(0) - Y(2.75));
        for (let yy = 0.04; yy < 2.75; yy += 0.09) { x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(X(m0), Y(yy), X(m1) - X(m0), Math.max(1, 0.02 * sy)); }
        x.fillStyle = '#6d7379'; x.fillRect(X(m0 - 0.05), Y(3.0), X(m1 + 0.05) - X(m0 - 0.05), Y(2.75) - Y(3.0));
      }
      base = 3.4;
    }
    // upper floors
    const nUp = ground ? fl - 1 : fl;
    for (let k = 0; k < nUp; k++) {
      const b = base + k * 3.2, ww = Math.min(2.4, len * 0.5), x0 = (len - ww) / 2, wh = 2.15;
      x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0, Y(b + 0.02), w, Math.max(1, 0.06 * sy));
      x.fillStyle = '#efece4'; x.fillRect(X(x0 - 0.08), Y(b + 0.35 + wh + 0.08), X(ww + 0.16), Y(b + 0.27) - Y(b + 0.35 + wh + 0.08));
      x.fillStyle = '#26303a'; x.fillRect(X(x0), Y(b + 0.35 + wh), X(ww), Y(b + 0.35) - Y(b + 0.35 + wh));
      x.fillStyle = 'rgba(160,190,215,0.22)'; x.fillRect(X(x0 + 0.1), Y(b + 0.35 + wh - 0.1), X(ww * 0.35), Y(b + 0.6) - Y(b + 0.35 + wh - 0.1));
      x.fillStyle = '#efece4'; x.fillRect(X(len / 2 - 0.03), Y(b + 0.35 + wh), X(0.06), Y(b + 0.35) - Y(b + 0.35 + wh));
      if (rand() < 0.55) {
        const warm = rand() < 0.7 ? '#ffc477' : '#d8e4ff';
        xe.fillStyle = warm; xe.fillRect(X(x0), Y(b + 0.35 + wh), X(ww), Y(b + 0.35) - Y(b + 0.35 + wh));
      }
      // louvred shutters either side
      for (const sd of [-1, 1]) {
        const sx0 = sd < 0 ? x0 - 0.08 - 0.5 : x0 + ww + 0.08;
        if (sx0 < 0.05 || sx0 + 0.5 > len - 0.05) continue;
        x.fillStyle = SHUT[c % 8]; x.fillRect(X(sx0), Y(b + 0.35 + wh), X(0.5), Y(b + 0.35) - Y(b + 0.35 + wh));
        for (let yy = b + 0.4; yy < b + 0.35 + wh; yy += 0.07) { x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(X(sx0 + 0.04), Y(yy), X(0.42), Math.max(1, 0.015 * sy)); }
      }
    }
    // parapet band
    x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(0, Y(top - 0.6), w, Math.max(1, 0.05 * sy));
    x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(0, 0, w, Math.max(1, 0.06 * sy));
    const mat = new THREE.MeshStandardMaterial({ map: T.tex(cv), emissiveMap: T.tex(ce), emissive: TS.C(0xffffff), emissiveIntensity: 0, roughness: 0.86 });
    glow(mat, 1.5);
    return mat;
  }
  // windows light up with the lamps: same rule world.js applies to the shop signs
  function glow(m, k) {
    m.userData.glow = k;
    const W = TS.World; if (!W.glowMats) return;
    W.glowMats.push(m);
    const t = W.timeDef; if (t) m.emissiveIntensity = k * (t.lamps > 0.9 ? 1 : t.lamps * 1.6);
  }

  /* ---------- shared materials ---------- */
  let M = null;
  const plasterCache = {};
  const plaster = (hex) => plasterCache[hex] || (plasterCache[hex] = new THREE.MeshStandardMaterial({ map: P.mats().concrete.map, color: TS.C(hex), roughness: 0.92 }));
  function mats() {
    if (M) return M;
    const pm = P.mats(), a = T.asphalt([1, 1]);
    M = {
      asphalt: new THREE.MeshStandardMaterial({ map: a.map, normalMap: a.normalMap, roughnessMap: a.roughnessMap, roughness: 1, normalScale: new THREE.Vector2(0.9, 0.9), envMapIntensity: 0.55 }),
      grooves: new THREE.MeshStandardMaterial({ map: TX.grooves(), roughness: 0.9 }),
      stone: new THREE.MeshStandardMaterial({ map: TX.stone(), roughness: 0.95 }),
      tiles: new THREE.MeshStandardMaterial({ map: TX.tiles(), roughness: 0.35, envMapIntensity: 0.7 }),
      bars: new THREE.MeshStandardMaterial({ map: TX.bars(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5 }),
      barsDepth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: TX.bars(), alphaTest: 0.5 }),
      steel: new THREE.MeshStandardMaterial({ color: TS.C(0x3f6d96), roughness: 0.45, metalness: 0.5 }),
      galv: new THREE.MeshStandardMaterial({ color: TS.C(0x9aa1a8), roughness: 0.42, metalness: 0.7 }),
      gate: new THREE.MeshStandardMaterial({ color: TS.C(0x26302b), roughness: 0.45, metalness: 0.6 }),
      cap: new THREE.MeshStandardMaterial({ color: TS.C(0xd9d3c5), roughness: 0.8 }),
      dark: new THREE.MeshStandardMaterial({ color: TS.C(0x2a2c2f), roughness: 0.7 }),
      inox: new THREE.MeshStandardMaterial({ color: TS.C(0xc9ced3), roughness: 0.25, metalness: 0.9 }),
      lamp: new THREE.MeshStandardMaterial({ color: TS.C(0xf4f1e6), emissive: TS.C(0xfff1d0), emissiveIntensity: 0 }),
      roof: new THREE.MeshStandardMaterial({ map: pm.concrete.map, color: TS.C(0x7d776e), roughness: 0.96, envMapIntensity: 0.3 }),
      bark: new THREE.MeshStandardMaterial({ color: TS.C(0x4a3626), roughness: 1 }),
      pine: new THREE.MeshStandardMaterial({ color: TS.C(0x1f4a2c), roughness: 0.95, flatShading: true }),
      leafy: new THREE.MeshStandardMaterial({ color: TS.C(0x3d6b2a), roughness: 0.95, flatShading: true }),
      tyre: pm.rubber, yellow: pm.steelY, hazard: pm.hazard, concrete: pm.concrete, kerb: pm.kerb
    };
    glow(M.lamp, 2.2);
    const W = TS.World;
    W.wettable.push({ m: M.asphalt, rough: [1, 0.45], dim: 0.62 }, { m: M.grooves, rough: [0.9, 0.5], dim: 0.7 }, { m: M.stone, rough: [0.95, 0.6], dim: 0.72 });
    return M;
  }
  P.bmats = mats;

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
  // a box with UVs in metres on every face, except one face that shows a whole picture (the house front)
  function mbox(l, h, d, tile, whole) {
    const g = new THREE.BoxGeometry(l, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [l, d], [l, d], [l, h], [l, h]];
    for (let f = 0; f < 6; f++) { if (f === whole) continue; for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
    return g;
  }
  // a railing panel: the bar texture repeats every 0.48 m along it
  function barsPlane(len, h) { const g = new THREE.PlaneGeometry(len, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 0.48); return g; }
  function add(g, geo, mat, x, y, z, own) { const m = shadow(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); g.add(m); if (own) own.push(geo); return m; }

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
    const sideL = add(g, mbox(roomL, H, 0.2, 1.6), [wall, wall, wall, wall, inner, wall], cx, e.fh + H / 2, -hw + 0.1, own);
    const sideR = add(g, mbox(roomL, H, 0.2, 1.6), [wall, wall, wall, wall, wall, inner], cx, e.fh + H / 2, hw - 0.1, own);
    const back = add(g, mbox(0.2, H, hw * 2, 1.6), [wall, inner, wall, wall, wall, wall], G.Lt / 2 - 0.1, e.fh + H / 2, 0, own);
    const lintel = add(g, mbox(0.24, 0.3, hw * 2, 1.6), wall, G.xr + 0.12, G.top + 0.15, 0, own);
    // roller shutter drum behind the lintel, and a door in the back wall
    const drum = add(g, new THREE.CylinderGeometry(0.14, 0.14, e.w - 0.05, 14), m.galv, G.xr + 0.36, G.top - 0.16, 0, own); drum.rotation.x = Math.PI / 2;
    const door = add(g, new THREE.BoxGeometry(0.04, 2.05, 0.86), m.dark, G.xb - 0.02, e.fh + 1.03, e.w / 2 - 0.65, own); door.castShadow = false;
    // the ceiling only faces down, so it vanishes when you look in from above
    const cg = new THREE.PlaneGeometry(roomL - 0.24, e.w); cg.rotateX(Math.PI / 2); own.push(cg);
    const ceil = new THREE.Mesh(cg, inner); ceil.position.set(cx + 0.12, G.top, 0); ceil.receiveShadow = true; ceil.castShadow = true; g.add(ceil);
    const tube = add(g, new THREE.BoxGeometry(1.2, 0.04, 0.08), m.lamp, cx + 0.3, G.top - 0.03, 0, own); tube.castShadow = false;
    const upper = [lintel, drum, tube];
    if (e.fl > 0) {
      const uh = e.fl * 3.2 + 0.6, ub = mbox(roomL, uh, hw * 2, 1.6, 1);
      const face = facade(e.c || 0, e.fl, hw * 2, false, 0); g.userData.faces = [face];
      upper.push(add(g, ub, [wall, face, m.roof, wall, wall, wall], cx, G.top + 0.3 + uh / 2, 0, own));
      for (let k = 0; k < e.fl; k++) {
        const y = G.top + 0.3 + k * 3.2;
        upper.push(add(g, new THREE.BoxGeometry(0.8, 0.12, hw * 1.4), m.cap, G.xr - 0.4, y, 0, own));
        const rg = barsPlane(hw * 1.4, 1.0); rg.rotateY(Math.PI / 2); own.push(rg);
        const rail = new THREE.Mesh(rg, m.bars); rail.customDepthMaterial = m.barsDepth; rail.castShadow = true; rail.position.set(G.xr - 0.78, y + 0.56, 0); g.add(rail); upper.push(rail);
      }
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
    const m = mats(), g = new THREE.Group(), own = [], len = e.len, dep = e.dep, top = P.houseTop(e), c = e.c || 0;
    const wall = plaster(WALLS[c % 8]), side = plaster(['#d9d4c8', '#cfd4cc', '#d8cbc2', '#ccd2d8'][c % 4]);
    const face = facade(c, e.fl, len, true, e.sh || 0); g.userData.faces = [face];
    add(g, mbox(len, top, dep, 1.6, 4), [side, side, m.roof, side, face, side], 0, top / 2, 0, own);
    add(g, mbox(len, 3, dep, 1.6), m.stone, 0, -1.5, 0, own);                       // footing, seen where the street slopes
    // balconies on every upper floor
    for (let k = 1; k < e.fl; k++) {
      const y = 3.4 + (k - 1) * 3.2, bw = Math.min(len - 0.4, Math.max(1.8, len * 0.7));
      add(g, new THREE.BoxGeometry(bw, 0.12, 0.8), m.cap, 0, y, dep / 2 + 0.4, own);
      const rg = barsPlane(bw, 1.0); own.push(rg);
      const rail = new THREE.Mesh(rg, m.bars); rail.customDepthMaterial = m.barsDepth; rail.castShadow = true; rail.position.set(0, y + 0.56, dep / 2 + 0.78); g.add(rail);
    }
    // parapet and a steel water tank on the roof
    for (const [l2, d2, x, z] of [[len, 0.14, 0, dep / 2 - 0.07], [len, 0.14, 0, -dep / 2 + 0.07], [0.14, dep, -len / 2 + 0.07, 0], [0.14, dep, len / 2 - 0.07, 0]]) add(g, new THREE.BoxGeometry(l2, 0.5, d2), wall, x, top + 0.2, z, own);
    if (e.fl > 1) {
      const tank = add(g, new THREE.CylinderGeometry(0.42, 0.42, 1.25, 16), m.inox, len / 2 - 0.9, top + 0.55, -dep / 2 + 0.9, own); tank.rotation.z = Math.PI / 2;
      add(g, new THREE.BoxGeometry(1.1, 0.12, 0.7), m.galv, len / 2 - 0.9, top + 0.1, -dep / 2 + 0.9, own);
    }
    g.userData.own = own;
    g.userData.occ = [{ box: [-len / 2 - 0.1, len / 2 + 0.1, -4, top + 2, -dep / 2 - 0.1, dep / 2 + 0.9], meshes: g.children.slice() }];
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
      add(g, mbox(0.4, 2.3, 0.4, 1.6), wall, sd * G.px, 1.15, 0, own);
      add(g, new THREE.BoxGeometry(0.52, 0.1, 0.52), m.cap, sd * G.px, 2.35, 0, own);
      const lamp = add(g, new THREE.SphereGeometry(0.13, 14, 10), m.lamp, sd * G.px, 2.53, 0, own); lamp.castShadow = false;
      if (G.seg > 0.05) {
        add(g, mbox(G.seg, 0.55, 0.22, 1.6), wall, sd * G.segC, 0.275, 0, own);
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
  const geoCache = {};
  const cachedGeo = (k, f) => geoCache[k] || (geoCache[k] = f());

  /* ---------- a parked motorbike (scooter), leaning on its stand ---------- */
  const MOTO = ['#b3161d', '#e9e9e4', '#16181b', '#1f4fa0', '#8d939a', '#6b1520'];
  const motoMats = {};
  P.moto = (e) => {
    const m = mats(), g = new THREE.Group(), lean = new THREE.Group(), col = MOTO[(e.c || 0) % MOTO.length];
    const paint = motoMats[col] || (motoMats[col] = new THREE.MeshStandardMaterial({ color: TS.C(col), roughness: 0.32, metalness: 0.15 }));
    const wheel = cachedGeo('motoWheel', () => { const t = new THREE.CylinderGeometry(0.26, 0.26, 0.1, 18); t.rotateX(Math.PI / 2); return t; });
    for (const x of [-0.64, 0.62]) { const w = shadow(new THREE.Mesh(wheel, m.tyre)); w.position.set(x, 0.26, 0); lean.add(w); }
    const part = (key, geo, mat, x, y, z, rz) => { const p = shadow(new THREE.Mesh(cachedGeo(key, geo), mat)); p.position.set(x, y, z); if (rz) p.rotation.z = rz; lean.add(p); return p; };
    part('motoRear', () => new THREE.BoxGeometry(0.85, 0.36, 0.34), paint, -0.42, 0.62, 0);
    part('motoSeat', () => new THREE.BoxGeometry(0.72, 0.09, 0.3), m.dark, -0.34, 0.84, 0);
    part('motoFloor', () => new THREE.BoxGeometry(0.5, 0.06, 0.32), m.dark, 0.08, 0.33, 0);
    part('motoApron', () => new THREE.BoxGeometry(0.16, 0.66, 0.4), paint, 0.42, 0.66, 0, -0.32);
    part('motoFork', () => new THREE.BoxGeometry(0.06, 0.55, 0.12), m.galv, 0.58, 0.55, 0, -0.3);
    part('motoBar', () => new THREE.BoxGeometry(0.06, 0.05, 0.68), m.dark, 0.5, 1.04, 0);
    part('motoHead', () => new THREE.BoxGeometry(0.16, 0.14, 0.2), paint, 0.56, 0.98, 0);
    part('motoFender', () => new THREE.BoxGeometry(0.34, 0.06, 0.16), paint, 0.66, 0.54, 0);
    for (const z of [-0.2, 0.2]) part('motoMirror', () => new THREE.BoxGeometry(0.03, 0.2, 0.03), m.galv, 0.47, 1.16, z);
    lean.rotation.x = 0.1; lean.position.z = 0.04;
    g.add(lean);
    return g;
  };

  /* ---------- trees: a hill pine, or a round street tree ---------- */
  P.tree = (e) => {
    const m = mats(), g = new THREE.Group();
    if (e.k) {
      const tr = shadow(new THREE.Mesh(cachedGeo('trunkR', () => new THREE.CylinderGeometry(0.13, 0.2, 2.6, 8)), m.bark)); tr.position.y = 1.3; g.add(tr);
      const blobs = cachedGeo('crown', () => new THREE.IcosahedronGeometry(1, 1));
      for (const [x, y, z, s] of [[0, 3.6, 0, 1.6], [0.8, 3.2, 0.3, 1.1], [-0.7, 3.3, -0.4, 1.15], [0.2, 4.4, -0.3, 1.1], [-0.3, 3.0, 0.8, 1.0]]) {
        const b = shadow(new THREE.Mesh(blobs, m.leafy)); b.position.set(x, y, z); b.scale.setScalar(s); g.add(b);
      }
      return g;
    }
    const tr = shadow(new THREE.Mesh(cachedGeo('trunkP', () => new THREE.CylinderGeometry(0.1, 0.2, 7.6, 8)), m.bark)); tr.position.y = 3.8; g.add(tr);
    const tiers = cachedGeo('pineTiers', () => {
      const parts = [], rand = U.rng(31);
      for (let i = 0; i < 6; i++) {
        const r = 1.55 - i * 0.22, h = 1.7 - i * 0.12, cg = new THREE.ConeGeometry(r, h, 9, 1, true), p = cg.attributes.position;
        for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) { p.setX(k, p.getX(k) * (0.85 + rand() * 0.3)); p.setZ(k, p.getZ(k) * (0.85 + rand() * 0.3)); p.setY(k, p.getY(k) - rand() * 0.2); }
        parts.push({ geo: cg, matrix: new THREE.Matrix4().makeTranslation(0, 2.2 + i * 0.95 + h / 2, 0), color: new THREE.Color().setHSL(0.36 + rand() * 0.04, 0.42, 0.13 + i * 0.012 + rand() * 0.03).convertSRGBToLinear() });
      }
      const out = TS.Cars.merge(parts); for (const q of parts) q.geo.dispose(); return out;
    });
    const pm = m.pineVC || (m.pineVC = new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true, side: THREE.DoubleSide, vertexColors: true }));
    g.add(shadow(new THREE.Mesh(tiers, pm)));
    return g;
  };

  /* builders that made cars or hold a house front must hand them back */
  const baseDispose = P.dispose;
  P.dispose = (obj) => {
    baseDispose(obj);
    const ud = obj.userData || {};
    if (ud.cars) for (const c of ud.cars) c.dispose();
    if (ud.faces) { for (const f of ud.faces) releaseFacade(f); ud.faces = null; }
  };
})();
