'use strict';
/* Parking Mania — procedural vehicles.
   A body is a loft: cross-section rings swept from nose to tail, with wheel arches
   cut by lifting the sill. Panel gaps, cladding and trim are painted into a body
   texture; lamps and the grille are thin patches laid on the surface; glass is
   see-through over a simple cabin. The same shape data produces the collision
   footprint, so what you see is what you can hit.
   Local frame: +X forward, +Y up, +Z right-hand side.                          */
(function () {
  const U = TS.U, Cars = TS.Cars = {};
  const PAINT = 0, GLASS = 1, UNDER = 2;
  const lerp = U.lerp;

  function ease(t, k) {
    if (k === 'out') return 1 - Math.pow(1 - t, 1.9);
    if (k === 'in') return Math.pow(t, 1.9);
    if (k === 's') return 0.45 * t + 0.55 * U.smooth(t);
    return t;
  }
  function prof(keys, f) {
    if (f <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (f <= keys[i][0]) {
      const a = keys[i - 1], b = keys[i], t = (f - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * ease(t, b[2]);
    }
    return keys[keys.length - 1][1];
  }

  function shape(spec) {
    const st = spec.st, L = spec.L, H = spec.H, W2 = spec.W / 2;
    const top = [[0, st.nose], [st.cowl, st.cowlY, 'out'], [st.roofF, H, 's'], [(st.roofF + st.roofR) / 2, H + 0.014, 'out'],
      [st.roofR, H - 0.012, 'in'], [st.deck, st.deckY, 's'], [1, st.tailY, 'in']];
    const belt = [[0, st.nose - 0.03], [st.cowl, st.cowlY - 0.03, 'out'], [st.roofR, st.beltR, 'lin'],
      [st.deck, Math.min(st.beltR + 0.01, st.deckY - 0.035), 'lin'], [1, st.tailY - 0.04, 'in']];
    const Df = (st.capF || 0.42) * spec.W / st.W, Dr = (st.capR || 0.3) * spec.W / st.W, nf = 2.7, nr = 3.3;
    const Ra = spec.r + 0.065, fA = (L / 2 - spec.xF) / L, fR = (L / 2 - spec.xR) / L;
    const clr = st.clr;
    const beltF = prof(belt, 0.03), beltB = prof(belt, 0.97);
    const S = {
      top: f => prof(top, f), belt: f => prof(belt, f), Df, Dr, nf, nr, Ra, fA, fR, clr, W2, L,
      ybF: clr + 0.45 * (beltF - clr), hhF: 0.55 * (beltF - clr), ybR: clr + 0.5 * (beltB - clr), hhR: 0.55 * (beltB - clr),
      /* cap info at f: which end, u (0 at cap start → 1 at tip), s width scale */
      cap: f => {
        const d = f * L, e = (1 - f) * L;
        if (d < Df) { const u = 1 - d / Df; return { end: 'F', u, s: Math.max(0.0006, Math.pow(Math.max(0, 1 - Math.pow(u, nf)), 1 / nf)) }; }
        if (e < Dr) { const u = 1 - e / Dr; return { end: 'R', u, s: Math.max(0.0006, Math.pow(Math.max(0, 1 - Math.pow(u, nr)), 1 / nr)) }; }
        return { end: null, u: 0, s: 1 };
      },
      /* station where the body is s × full width, inside the front or rear cap */
      fOfS: (s, end) => {
        s = U.clamp(s, 0, 1);
        return end === 'F' ? (1 - Math.pow(1 - Math.pow(s, nf), 1 / nf)) * Df / L : 1 - (1 - Math.pow(1 - Math.pow(s, nr), 1 / nr)) * Dr / L;
      },
      bottom: f => {
        let y = clr;
        for (const fa of [fA, fR]) { const dx = (f - fa) * L; if (Math.abs(dx) < Ra - 0.006) y = Math.max(y, spec.r + Math.sqrt(Ra * Ra - dx * dx)); }
        return y;
      }
    };
    return S;
  }
  Cars.shapeOf = shape;

  /* ---------- cross-section ----------
     Ten control points per half ring (bottom centre → roof centre); the nine spans
     between them are: 0 floor, 1 sill, 2-4 door skin, 5 shoulder, 6 side glass,
     7 roof rail, 8 roof / bonnet / screens. Hard edges at sill, belt and glass top. */
  const SEGS = [{ t: [0.55] }, { t: [0.5], b: 0.012 }, { t: [0.5], b: 0.006 }, { t: [0.5], b: 0.001 }, { t: [0.5], b: 0.003 }, { t: [0.5], b: 0.005 }, { t: [0.5] }, { t: [0.5], b: 0.012 }, { t: [0.2, 0.45, 0.72] }];
  const CREASE = { 1: 1, 5: 1, 6: 1, 7: 1 };
  const META = (() => {
    const quadSeg = [], vIdx = [], lo = [], hi = []; let j = 0, v = 0;
    for (let i = 0; i < 9; i++) {
      hi[i] = j; if (lo[i] == null) lo[i] = j;
      vIdx[j] = v;
      for (let k = 0; k < SEGS[i].t.length; k++) { quadSeg[j] = i; j++; v++; vIdx[j] = v; }
      quadSeg[j] = i; j++; v++;
      if (CREASE[i + 1]) { vIdx[j] = v; lo[i + 1] = j; quadSeg[j] = -1; j++; }
    }
    vIdx[j] = v; hi[9] = lo[9] = j;
    return { quadSeg, vIdx, lo, hi, m: j, vMax: v, vK: k => vIdx[lo[k]] / v };
  })();
  Cars.META = META;

  /* half ring at station f: {pts:[[z,y]…], cap, c (cabin height), x(y)} */
  function ringAt(spec, S, f) {
    const st = spec.st, cap = S.cap(f), w = S.W2 * cap.s, kk = cap.s;
    let yTop = S.top(f), yBelt = S.belt(f), yBot = S.bottom(f);
    if (cap.end === 'F') yBot += 0.07 * cap.u * cap.u;
    if (cap.end === 'R') yBot += 0.09 * cap.u * cap.u;
    const c = yTop - yBelt;
    const rw = w * lerp(0.82, st.tumble, U.smooth((c - 0.04) / 0.28));
    const y1 = Math.min(yBot + 0.085, yBelt - 0.09), y2 = yBelt - 0.05;
    const ctrl = [[0, yBot], [0.86 * w, yBot], [0.97 * w, y1], [0.996 * w, lerp(y1, y2, 0.36)], [w, lerp(y1, y2, 0.68)],
      [0.986 * w, y2], [0.955 * w, yBelt], [rw + 0.03 * kk, yBelt + 0.9 * c], [rw - 0.055 * kk, yTop], [0, yTop + 0.024 * kk]];
    const pts = [];
    for (let i = 0; i < 9; i++) {
      const a = ctrl[i], b = ctrl[i + 1], sg = SEGS[i];
      pts.push([a[0], a[1]]);
      for (const t of sg.t) {
        let z = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t);
        if (i === 8) y = a[1] + (b[1] - a[1]) * (1 - (1 - t) * (1 - t));          // crowned roof
        else if (sg.b) { const dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1, k = sg.b * Math.sin(Math.PI * t) * kk; z += dy / l * k; y -= dz / l * k; }
        pts.push([z, y]);
      }
      if (CREASE[i + 1]) pts.push([b[0], b[1]]);
    }
    pts.push([ctrl[9][0], ctrl[9][1]]);
    const x0 = S.L / 2 - f * S.L;
    const x = (y) => {
      if (cap.end === 'F') return x0 - 0.1 * cap.u * cap.u * Math.min(1.25, Math.pow((y - S.ybF) / S.hhF, 2));
      if (cap.end === 'R') return x0 + 0.06 * cap.u * cap.u * Math.min(1.25, Math.pow((y - S.ybR) / S.hhR, 2));
      return x0;
    };
    return { pts, cap, c, x };
  }

  /* stations along the body; `dup[k]` marks a doubled station (hard transverse edge) */
  function layout(spec, S, N) {
    const st = spec.st, L = spec.L;
    let fs = [];
    for (let i = 0; i <= N; i++) fs.push(i / N);
    for (let i = 0; i <= 10; i++) { fs.push(S.fOfS(i / 10, 'F'), S.fOfS(i / 10, 'R'), i / 10 * S.Df / L, 1 - i / 10 * S.Dr / L); }
    for (const fa of [S.fA, S.fR]) {
      const a = S.Ra / L;
      fs.push(fa - a, fa + a, fa - a + 0.012 / L, fa + a - 0.012 / L);
      for (let i = 1; i < 14; i++) fs.push(fa - a + 2 * a * i / 14);
    }
    for (let i = 0; i <= 6; i++) fs.push(lerp(st.cowl, st.roofF, i / 6));
    for (let i = 0; i <= 8; i++) fs.push(lerp(st.roofR, st.deck, i / 8));
    const hard = [st.cowl, st.roofF, st.roofR]; if (st.deck < 0.985) hard.push(st.deck);
    fs.push(st.cowl + 0.012, st.winRear);
    for (const p of st.pillars) fs.push(p - 0.011, p + 0.011);
    if (st.bed) { fs.push(st.bed[0], st.bed[1]); hard.push(st.bed[0]); }
    fs = fs.concat(hard).filter(f => f >= 0 && f <= 1).sort((a, b) => a - b);
    const F = [fs[0]];
    for (let i = 1; i < fs.length; i++) if (fs[i] - F[F.length - 1] > 0.0016) F.push(fs[i]);
    if (F[F.length - 1] < 1) F[F.length - 1] = 1;
    const dup = F.map(() => false);                    // dup[k]: stations k and k+1 coincide
    for (const h of hard) {
      let bi = 0; for (let i = 1; i < F.length; i++) if (Math.abs(F[i] - h) < Math.abs(F[bi] - h)) bi = i;
      if (bi > 0 && bi < F.length - 1 && !dup[bi] && !dup[bi - 1]) { F.splice(bi, 0, F[bi]); dup.splice(bi, 0, true); }
    }
    // distance travelled along the plan outline: the texture's u coordinate
    const arc = [0];
    for (let k = 1; k < F.length; k++) arc.push(arc[k - 1] + Math.hypot((F[k] - F[k - 1]) * L, S.W2 * (S.cap(F[k]).s - S.cap(F[k - 1]).s)));
    const tot = arc[arc.length - 1];
    const uOfF = (f) => {
      let k = 1; while (k < F.length - 1 && F[k] < f) k++;
      const d = F[k] - F[k - 1];
      return (arc[k - 1] + (arc[k] - arc[k - 1]) * (d > 1e-9 ? U.clamp((f - F[k - 1]) / d, 0, 1) : 0)) / tot;
    };
    return { F, dup, arc, tot, uOfF };
  }

  function buildBody(spec, N) {
    const st = spec.st, S = shape(spec), lay = layout(spec, S, N), F = lay.F, m = META.m, R = 2 * m;
    const pos = [], uv = [], ringStart = [], cabs = [];
    for (let k = 0; k < F.length; k++) {
      const rg = ringAt(spec, S, F[k]), u = lay.arc[k] / lay.tot;
      ringStart.push(pos.length / 3);
      for (let j = 0; j <= m; j++) { const p = rg.pts[j]; pos.push(rg.x(p[1]), p[1], p[0]); uv.push(u, META.vIdx[j] / META.vMax); }
      for (let j = m - 1; j >= 1; j--) { const p = rg.pts[j]; pos.push(rg.x(p[1]), p[1], -p[0]); uv.push(u, META.vIdx[j] / META.vMax); }
      cabs.push(rg.c);
    }
    const buckets = [[], [], []];
    const matOf = (seg, f, c) => {
      if (seg === 0) return UNDER;
      if (seg === 6 && c > 0.14 && f > st.cowl + 0.012 && f < st.winRear) {
        for (const p of st.pillars) if (Math.abs(f - p) < 0.011) return PAINT;
        return GLASS;
      }
      if (seg === 8) {
        if (f > st.cowl + 0.008 && f < st.roofF - 0.004 && c > 0.05) return GLASS;
        if (!st.noRearGlass && f > st.roofR + 0.006 && f < st.deck - 0.008 && c > 0.06) return GLASS;
      }
      return PAINT;
    };
    for (let k = 0; k < F.length - 1; k++) {
      if (lay.dup[k]) continue;                           // zero-length strip between doubled stations
      const fm = (F[k] + F[k + 1]) / 2, c = (cabs[k] + cabs[k + 1]) / 2;
      const a0 = ringStart[k], b0 = ringStart[k + 1];
      for (let i = 0; i < R; i++) {
        const i2 = (i + 1) % R, hi = i < m ? i : R - 1 - i, seg = META.quadSeg[hi];
        if (seg < 0) continue;
        buckets[matOf(seg, fm, c)].push(a0 + i, b0 + i, b0 + i2, a0 + i, b0 + i2, a0 + i2);
      }
    }
    // orientation: make sure normals face outward (positive signed volume)
    let vol = 0;
    const P = pos;
    for (const b of buckets) for (let i = 0; i < b.length; i += 3) {
      const a = b[i] * 3, bb = b[i + 1] * 3, cc = b[i + 2] * 3;
      vol += P[a] * (P[bb + 1] * P[cc + 2] - P[bb + 2] * P[cc + 1]) - P[a + 1] * (P[bb] * P[cc + 2] - P[bb + 2] * P[cc]) + P[a + 2] * (P[bb] * P[cc + 1] - P[bb + 1] * P[cc]);
    }
    const index = [], geo = new THREE.BufferGeometry();
    let start = 0;
    buckets.forEach((b, mi) => {
      if (vol < 0) for (let i = 0; i < b.length; i += 3) { const t = b[i + 1]; b[i + 1] = b[i + 2]; b[i + 2] = t; }
      for (let i = 0; i < b.length; i++) index.push(b[i]);
      geo.addGroup(start, b.length, mi); start += b.length;
    });
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    // the loft collapses to a line at each tip: give those rings clean fore/aft normals
    const na = geo.attributes.normal;
    for (let i = 0; i < R; i++) { na.setXYZ(ringStart[0] + i, 1, 0, 0); na.setXYZ(ringStart[F.length - 1] + i, -1, 0, 0); }
    return { geo, S };
  }

  /* a thin patch lying on the body skin inside an end cap.
     s0→s1: signed width fraction (negative = left side); r0→r1: fractional half-ring rows */
  function patch(spec, S, end, s0, s1, r0, r1, nu, nv, lift) {
    const pos = [], uv = [], idx = [];
    for (let a = 0; a <= nu; a++) {
      const s = lerp(s0, s1, a / nu), sg = s < 0 ? -1 : 1, rg = ringAt(spec, S, S.fOfS(Math.abs(s), end));
      for (let b = 0; b <= nv; b++) {
        const row = lerp(r0, r1, b / nv), j0 = Math.min(META.m - 1, Math.floor(row)), t = row - j0, p = rg.pts[j0], q = rg.pts[j0 + 1];
        const y = lerp(p[1], q[1], t);
        pos.push(rg.x(y), y, sg * lerp(p[0], q[0], t)); uv.push(a / nu, b / nv);
      }
    }
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) { const i = a * (nv + 1) + b, k = i + nv + 1; idx.push(i, k, k + 1, i, k + 1, i + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeVertexNormals();
    const P = g.attributes.position, Nn = g.attributes.normal, ex = end === 'F' ? 1 : -1;
    let facing = 0;
    for (let i = 0; i < P.count; i++) facing += Nn.getX(i) * ex * 0.7 + Nn.getZ(i) * Math.sign(P.getZ(i)) * 0.7;
    if (facing < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + Nn.getX(i) * lift, P.getY(i) + Nn.getY(i) * lift, P.getZ(i) + Nn.getZ(i) * lift);
    return g;
  }

  /* ---- merge helper (positions, normals, vertex colours, uvs) ---- */
  function merge(parts) {
    const pos = [], nor = [], col = [], uvs = [];
    const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const p of parts) {
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
      const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, ca = p.vc ? g.attributes.color : null, c = p.color && p.color.isColor ? p.color : new THREE.Color(p.color == null ? 0xffffff : p.color).convertSRGBToLinear();
      const flip = p.matrix && p.matrix.determinant() < 0;
      if (p.matrix) nm.getNormalMatrix(p.matrix);
      const start = pos.length / 3;
      for (let i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i); if (p.matrix) v.applyMatrix4(p.matrix); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(na, i); if (p.matrix) v.applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
        if (ca) col.push(ca.getX(i), ca.getY(i), ca.getZ(i)); else col.push(c.r, c.g, c.b);
        if (ua) uvs.push(ua.getX(i), ua.getY(i)); else uvs.push(0, 0);
      }
      if (flip) for (let i = start; i < pos.length / 3; i += 3) for (const arr of [pos, nor, col]) for (let k = 0; k < 3; k++) { const a = (i + 1) * 3 + k, b = (i + 2) * 3 + k, t = arr[a]; arr[a] = arr[b]; arr[b] = t; }
      if (flip) for (let i = start; i < pos.length / 3; i += 3) for (let k = 0; k < 2; k++) { const a = (i + 1) * 2 + k, b = (i + 2) * 2 + k, t = uvs[a]; uvs[a] = uvs[b]; uvs[b] = t; }
      if (g !== p.geo) g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    return out;
  }
  Cars.merge = merge;
  const M4 = () => new THREE.Matrix4();
  const TRS = (x, y, z, sx, sy, sz, ry, rz) => {
    const m = M4().makeTranslation(x, y, z);
    if (ry) m.multiply(M4().makeRotationY(ry));
    if (rz) m.multiply(M4().makeRotationZ(rz));
    return m.multiply(M4().makeScale(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
  };

  /* ---------- textures ---------- */
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const texOf = (c, srgb) => TS.Tex.tex(c, { srgb });

  /* body skin: white where the paint shows; panel gaps, plastics and trim drawn in.
     A second canvas carries clearcoat (R), roughness (G) and metalness (B).        */
  const skinCache = {};
  function skin(style) {
    if (skinCache[style]) return skinCache[style];
    const spec = TS.carSpec({ style }), st = spec.st, S = shape(spec), lay = layout(spec, S, 60), L = spec.L;
    const Wd = 2048, Hd = 512, ca = mk(Wd, Hd), co = mk(Wd, Hd), xa = ca.getContext('2d'), xo = co.getContext('2d');
    const X = f => lay.uOfF(U.clamp(f, 0, 1)) * Wd, Y = v => (1 - v) * Hd, vK = META.vK, vB = (k, t) => lerp(vK(k), vK(k + 1), t);
    const PAINT_ORM = 'rgb(255,97,255)', PLASTIC = ['#0e0f11', 'rgb(0,196,0)'], GLOSS = ['#060708', 'rgb(255,46,0)'], GAP = ['#0b0b0c', 'rgb(0,235,0)'];
    xa.fillStyle = '#fff'; xa.fillRect(0, 0, Wd, Hd); xo.fillStyle = PAINT_ORM; xo.fillRect(0, 0, Wd, Hd);
    const fill = (m, f0, f1, v0, v1) => { for (const [x, i] of [[xa, 0], [xo, 1]]) { x.fillStyle = m[i]; x.fillRect(X(f0), Y(v1), X(f1) - X(f0), Y(v0) - Y(v1)); } };
    const line = (pts, wd) => { for (const [x, i] of [[xa, 0], [xo, 1]]) { x.strokeStyle = GAP[i]; x.lineWidth = wd || 2.4; x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, k) => k ? x.lineTo(X(p[0]), Y(p[1])) : x.moveTo(X(p[0]), Y(p[1]))); x.stroke(); } };
    const aL = S.Ra / L;
    // sills, arch lips and lower bumpers in grained plastic
    fill(PLASTIC, 0, 1, vK(1), st.clad ? vB(2, 0.45) : vB(1, 0.5));
    fill(PLASTIC, 0, S.fOfS(0.76, 'F'), vK(2), vB(2, 0.9)); fill(PLASTIC, S.fOfS(0.72, 'R'), 1, vK(2), vB(2, 0.5));
    // window surround and pillars in gloss black
    fill(GLOSS, st.cowl + 0.012, st.winRear, vB(5, 0.5), vK(6));
    for (const p of st.pillars) fill(GLOSS, p - 0.0115, p + 0.0115, vK(6), vK(7));
    if (st.bed) fill(PLASTIC, st.bed[0], st.bed[1], vB(8, 0.1), 1);
    // door shuts
    const cuts = [st.cowl + 0.03].concat(st.pillars);
    if (st.pillars.length < 2) cuts.push(st.winRear + 0.005);
    if (style === 'van') cuts.push(0.6);
    const vDoor = vB(1, 0.78);
    for (const f of cuts) line([[f, vDoor], [f, vK(6)]]);
    line([[cuts[0], vDoor], [cuts[cuts.length - 1], vDoor]]);
    // bumper to wing joints, bonnet, boot or tailgate, fuel flap
    line([[S.fA - aL - 0.012, vK(2)], [S.fA - aL - 0.02, vK(4)]]); line([[S.fR + aL + 0.012, vK(2)], [S.fR + aL + 0.02, vK(5)]]);
    line([[0.035, 1], [0.035, vK(7)], [st.cowl - 0.006, vK(7)], [st.cowl - 0.006, 1]]);
    if (st.deck < 0.9 && !st.bed) line([[0.975, 1], [0.975, vK(7)], [st.deck + 0.012, vK(7)], [st.deck + 0.012, 1]]);
    else if (!st.bed) line([[st.roofR - 0.012, 1], [st.roofR - 0.012, vK(8)], [st.winRear + 0.02, vK(7)], [0.985, vK(6)], [0.985, vK(3)]]);
    const ff = S.fR + 0.2 * aL, fw = 0.028;
    line([[ff, vB(4, 0.15)], [ff + fw, vB(4, 0.15)], [ff + fw, vB(4, 0.9)], [ff, vB(4, 0.9)], [ff, vB(4, 0.15)]], 1.8);
    // parking sensors in the bumpers
    for (const x of [xa, xo]) { x.fillStyle = x === xa ? '#111214' : 'rgb(0,200,0)'; for (const s of [0.3, 0.72]) for (const [e, row] of [['F', vB(2, 0.96)], ['R', vB(3, 0.3)]]) { x.beginPath(); x.arc(X(S.fOfS(s, e)), Y(row), 4.2, 0, 6.3); x.fill(); } }
    const map = texOf(ca, true), orm = texOf(co, false);
    return (skinCache[style] = { map, orm });
  }

  let lampTex = null;
  function lamps() {
    if (lampTex) return lampTex;
    const rr = (x, pts, r) => { x.beginPath(); pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; if (!i) x.moveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); x.arcTo(q[0], q[1], pts[(i + 2) % pts.length][0], pts[(i + 2) % pts.length][1], r); }); x.closePath(); };
    const both = (w, h, draw) => { const a = mk(w, h), e = mk(w, h), xe = e.getContext('2d'); xe.fillStyle = '#000'; xe.fillRect(0, 0, w, h); draw(a.getContext('2d'), xe, w, h); return { map: texOf(a, true), emissiveMap: texOf(e, true) }; };
    const head = both(512, 128, (x, e, w, h) => {
      const shp = [[6, 44], [w - 6, 8], [w - 6, h - 14], [8, h - 22]];
      rr(x, shp, 16); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3a4048'); g.addColorStop(0.5, '#15181c'); g.addColorStop(1, '#262a30'); x.fillStyle = g; x.fill();
      x.save(); x.clip();
      for (let i = 0; i < 40; i++) { x.strokeStyle = 'rgba(200,210,222,' + (0.05 + 0.1 * (i % 3)) + ')'; x.lineWidth = 2; x.beginPath(); x.moveTo(i * 14, 0); x.lineTo(i * 14 - 30, h); x.stroke(); }   // fluted reflector
      for (const [cx, r] of [[188, 34], [318, 38]]) {
        const cy = 60, q = x.createRadialGradient(cx - 6, cy - 8, 2, cx, cy, r);
        q.addColorStop(0, '#f6fbff'); q.addColorStop(0.25, '#b9c6d6'); q.addColorStop(0.7, '#39424e'); q.addColorStop(1, '#0d0f12');
        x.fillStyle = q; x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill();
        x.strokeStyle = '#d7dde5'; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, r + 3, 0, 6.3); x.stroke();
        const q2 = e.createRadialGradient(cx, cy, 0, cx, cy, r); q2.addColorStop(0, '#fffdf4'); q2.addColorStop(0.5, '#8d8a7c'); q2.addColorStop(1, '#000'); e.fillStyle = q2; e.beginPath(); e.arc(cx, cy, r, 0, 6.3); e.fill();
      }
      for (const c of [x, e]) { c.strokeStyle = c === x ? '#f4f8ff' : '#ffffff'; c.lineWidth = 11; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(34, h - 40); c.lineTo(w - 70, h - 30); c.lineTo(w - 30, 34); c.stroke(); }   // running-light blade
      x.fillStyle = '#e08a12'; x.fillRect(400, 30, 52, 20);
      x.restore();
      rr(x, shp, 16); x.strokeStyle = '#0a0b0c'; x.lineWidth = 5; x.stroke();
    });
    const tail = both(512, 128, (x, e, w, h) => {
      const shp = [[6, 30], [w - 6, 6], [w - 6, h - 6], [6, h - 30]];
      rr(x, shp, 18); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7a0a10'); g.addColorStop(1, '#3a0306'); x.fillStyle = g; x.fill();
      x.save(); x.clip();
      for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(255,120,110,0.07)'; x.fillRect(i * 9, 0, 3, h); }
      for (const c of [x, e]) {
        c.strokeStyle = c === x ? '#ff3b2a' : '#ff2a18'; c.lineWidth = 15; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(40, 58); c.lineTo(w - 64, 36); c.lineTo(w - 36, 64); c.lineTo(w - 64, 94); c.lineTo(60, 80); c.stroke();
      }
      x.fillStyle = '#d7dadd'; x.fillRect(96, 92, 120, 14); x.fillStyle = '#e39a1c'; x.fillRect(236, 96, 110, 14);
      x.restore();
      rr(x, shp, 18); x.strokeStyle = '#0a0b0c'; x.lineWidth = 5; x.stroke();
    });
    const rev = both(128, 64, (x, e, w, h) => {
      rr(x, [[4, 6], [w - 4, 6], [w - 4, h - 6], [4, h - 6]], 12); x.fillStyle = '#6f757c'; x.fill(); x.save(); x.clip();
      for (let i = 0; i < 16; i++) { x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(i * 9, 0, 3, h); } x.restore();
      x.strokeStyle = '#0a0b0c'; x.lineWidth = 4; x.stroke();
      e.fillStyle = '#fff'; e.fillRect(8, 10, w - 16, h - 20);
    });
    const gc = mk(512, 192), x = gc.getContext('2d');
    const shp = [[40, 14], [472, 14], [500, 70], [440, 178], [72, 178], [12, 70]];
    rr(x, shp, 22); x.fillStyle = '#050607'; x.fill(); x.save(); x.clip();
    for (let r = 0; r < 12; r++) for (let c = 0; c < 30; c++) { x.fillStyle = '#15171a'; x.beginPath(); x.arc(c * 18 + (r % 2 ? 9 : 0), 10 + r * 16, 5.6, 0, 6.3); x.fill(); }
    x.fillStyle = '#23262b'; for (const y of [58, 100, 142]) x.fillRect(0, y, 512, 7);
    x.restore();
    rr(x, shp, 22); x.strokeStyle = '#aab0b8'; x.lineWidth = 7; x.stroke();
    const bg = x.createRadialGradient(250, 86, 2, 256, 92, 30); bg.addColorStop(0, '#f4f6f8'); bg.addColorStop(0.6, '#8f959d'); bg.addColorStop(1, '#3a3e44');
    x.fillStyle = bg; x.beginPath(); x.arc(256, 92, 27, 0, 6.3); x.fill(); x.strokeStyle = '#111'; x.lineWidth = 3; x.stroke();
    return (lampTex = { head, tail, rev, grille: texOf(gc, true) });
  }

  /* ---------- wheels (geometry cached by size) ---------- */
  const wheelCache = {};
  /* design 0: ten twinned spokes · 1: five broad dark spokes with a bright rim · 2: fifteen fine spokes · 3: steel wheel with a trim */
  function wheelGeo(r, tw, design, lo) {
    const key = r.toFixed(3) + '/' + tw.toFixed(3) + '/' + design + (lo ? '/lo' : ''), SEG = lo ? 16 : 40;      // low detail: a third of the triangles
    if (wheelCache[key]) return wheelCache[key];
    const rimR = r * 0.69, h = tw / 2, V = (a, b) => new THREE.Vector2(a, b);
    // tyre: bead, bulged sidewall, rounded shoulder, tread blocks split by three grooves
    const P = [V(rimR, -h + 0.02), V(rimR + 0.014, -h + 0.006), V(r - 0.062, -h), V(r - 0.03, -h + 0.006), V(r - 0.011, -h + 0.02), V(r - 0.002, -h + 0.036)];
    const t0 = -h + 0.04, t1 = h - 0.04, n = 4, g = 0.0055;
    if (lo) P.push(V(r, t0), V(r, t1)); else for (let i = 0; i < n; i++) {
      const a = lerp(t0, t1, i / n), b = lerp(t0, t1, (i + 1) / n);
      if (i) P.push(V(r - 0.009, a - g + 0.001), V(r - 0.009, a + g - 0.001));
      P.push(V(r, a + (i ? g : 0)), V(r, b - (i < n - 1 ? g : 0)));
    }
    P.push(V(r - 0.002, h - 0.036), V(r - 0.011, h - 0.02), V(r - 0.03, h - 0.006), V(r - 0.062, h), V(rimR + 0.014, h - 0.006), V(rimR, h - 0.02));
    const tire = new THREE.LatheGeometry(P, SEG); tire.rotateX(Math.PI / 2);
    const zf = h - 0.02, parts = [];
    const lathe = (pts, col) => { const gg = new THREE.LatheGeometry(pts, SEG); gg.rotateX(Math.PI / 2); parts.push({ geo: gg, color: col }); };
    lathe([V(rimR, -h + 0.02), V(rimR - 0.014, -h + 0.04), V(rimR - 0.022, 0), V(rimR - 0.016, zf - 0.03), V(rimR - 0.004, zf - 0.004)], 0x34373c);            // barrel
    lathe([V(rimR - 0.004, zf - 0.004), V(rimR + 0.004, zf + 0.003), V(rimR + 0.005, zf - 0.006), V(rimR, zf - 0.016)], 0xe2e5e9);                         // polished lip
    lathe([V(rimR * 0.8, zf - 0.092), V(rimR * 0.8, zf - 0.07), V(rimR * 0.3, zf - 0.07), V(0.02, zf - 0.07)], 0x7d8187);                                  // brake disc
    lathe([V(0.078, zf - 0.07), V(0.074, zf - 0.03), V(0.05, zf - 0.022), V(0.001, zf - 0.02)], 0xc9cdd2);                                                // hub
    const len = rimR * 0.985 - 0.045;
    const D = [{ n: 10, w: 0.03, col: 0xcfd3d8, twin: 0.07 }, { n: 5, w: 0.07, col: 0x2e3136, twin: 0 }, { n: 15, w: 0.018, col: 0xd9dce0, twin: 0 }][design];
    if (D) for (let i = 0; i < D.n; i++) {
      const sp = new THREE.BoxGeometry(len, D.w, 0.022, lo ? 2 : 4, 1, 1), p = sp.attributes.position;
      for (let k = 0; k < p.count; k++) { const t = p.getX(k) / len + 0.5; p.setY(k, p.getY(k) * lerp(1.15, design === 1 ? 0.95 : 0.72, t)); p.setZ(k, p.getZ(k) - 0.045 * (1 - t) * (1 - t) + 0.004 * Math.sin(t * Math.PI)); }
      sp.computeVertexNormals();
      const a = i / D.n * Math.PI * 2 + (D.twin ? (i % 2 ? D.twin : -D.twin) : 0);
      parts.push({ geo: sp, color: D.col, matrix: M4().makeRotationZ(a).multiply(M4().makeTranslation(len / 2 + 0.045, 0, zf - 0.022)) });
    } else {                                               // pressed-steel look: a dished trim with a ring of slots
      lathe([V(rimR - 0.006, zf - 0.006), V(rimR * 0.86, zf + 0.002), V(rimR * 0.45, zf - 0.012), V(0.08, zf - 0.03)], 0xaeb3b9);
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, sl = new THREE.BoxGeometry(0.05, 0.022, 0.006); parts.push({ geo: sl, color: 0x1a1b1d, matrix: M4().makeRotationZ(a).multiply(M4().makeTranslation(rimR * 0.68, 0, zf - 0.002)) }); }
    }
    for (let i = 0; i < 5; i++) {
      const nut = new THREE.CylinderGeometry(0.011, 0.011, 0.016, 6); nut.rotateX(Math.PI / 2);
      const a = i / 5 * Math.PI * 2;
      parts.push({ geo: nut, color: 0x55595f, matrix: M4().makeTranslation(Math.cos(a) * 0.052, Math.sin(a) * 0.052, zf - 0.018) });
    }
    const rim = merge(parts); for (const p of parts) p.geo.dispose();
    const cal = new THREE.BoxGeometry(0.15, 0.085, 0.06);
    return (wheelCache[key] = { tire, rim, cal, rimR, zf });
  }

  let shared = null;
  function sharedMats() {
    if (shared) return shared;
    const lt = lamps();
    shared = {
      glassSolid: new THREE.MeshStandardMaterial({ color: TS.C(0x0b0e11), roughness: 0.06, metalness: 0.2, envMapIntensity: 1.1 }),
      glass: new THREE.MeshStandardMaterial({ color: TS.C(0x020405), roughness: 0.02, metalness: 0, envMapIntensity: 1.15, transparent: true, opacity: 0.8, depthWrite: false }),
      under: new THREE.MeshStandardMaterial({ color: TS.C(0x0b0b0c), roughness: 0.9 }),
      inner: new THREE.MeshStandardMaterial({ color: TS.C(0x17181a), roughness: 0.95, side: THREE.BackSide, envMapIntensity: 0.2 }),
      none: new THREE.MeshBasicMaterial({ visible: false }),
      caster: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
      cabin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.3 }),
      black: new THREE.MeshStandardMaterial({ color: TS.C(0x0f1012), roughness: 0.62, metalness: 0.1 }),
      leather: new THREE.MeshStandardMaterial({ color: TS.C(0x1b1b1d), roughness: 0.52, envMapIntensity: 0.45 }),
      dash: new THREE.MeshStandardMaterial({ color: TS.C(0x1d1e21), roughness: 0.7, envMapIntensity: 0.35, bumpMap: grainTex(), bumpScale: 0.0012 }),
      gloss: new THREE.MeshStandardMaterial({ color: TS.C(0x08090a), roughness: 0.18, envMapIntensity: 0.6 }),
      stack: new THREE.MeshStandardMaterial({ map: cabinTextures().stack, roughness: 0.5, envMapIntensity: 0.3 }),
      alu: new THREE.MeshStandardMaterial({ color: TS.C(0x8d9197), roughness: 0.42, metalness: 0.85, envMapIntensity: 0.55 }),
      cockpit: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, envMapIntensity: 0.35, bumpMap: grainTex(), bumpScale: 0.0012 }),
      gauge: new THREE.MeshBasicMaterial({ map: cabinTextures().gauge, toneMapped: false }),
      screen: new THREE.MeshBasicMaterial({ map: cabinTextures().screen, toneMapped: false }),
      needle: new THREE.MeshBasicMaterial({ color: TS.C(0xff5a2a), toneMapped: false }),
      tire: new THREE.MeshStandardMaterial({ color: TS.C(0x121214), roughness: 0.88, envMapIntensity: 0.5 }),
      rim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.92 }),
      cal: new THREE.MeshStandardMaterial({ color: TS.C(0xb5161b), roughness: 0.45, metalness: 0.3 }),
      chrome: new THREE.MeshStandardMaterial({ color: TS.C(0xc4c8cc), roughness: 0.2, metalness: 1, envMapIntensity: 0.9 }),
      mirror: new THREE.MeshStandardMaterial({ color: TS.C(0xaeb6bd), roughness: 0.03, metalness: 1, envMapIntensity: 1.4 }),
      head: new THREE.MeshStandardMaterial({ map: lt.head.map, emissiveMap: lt.head.emissiveMap, emissive: TS.C(0xfff4de), emissiveIntensity: 0.04, roughness: 0.08, metalness: 0.55, alphaTest: 0.5, transparent: false, envMapIntensity: 1.2 }),
      tail: new THREE.MeshStandardMaterial({ map: lt.tail.map, emissiveMap: lt.tail.emissiveMap, emissive: TS.C(0xffffff), emissiveIntensity: 0.1, roughness: 0.1, metalness: 0.2, alphaTest: 0.5, envMapIntensity: 1.1 }),
      red: new THREE.MeshStandardMaterial({ color: TS.C(0x7d0a0e), emissive: TS.C(0xff1a0c), emissiveIntensity: 0.06, roughness: 0.22, side: THREE.DoubleSide }),
      rev: new THREE.MeshStandardMaterial({ map: lt.rev.map, emissiveMap: lt.rev.emissiveMap, emissive: TS.C(0xffffff), emissiveIntensity: 0, roughness: 0.12, alphaTest: 0.5 }),
      grille: new THREE.MeshStandardMaterial({ map: lt.grille, roughness: 0.4, metalness: 0.3, alphaTest: 0.5, envMapIntensity: 0.9 }),
      blob: new THREE.MeshBasicMaterial({ map: TS.Tex.blob(), transparent: true, depthWrite: false, opacity: 0.82 }),
      well: new THREE.MeshBasicMaterial({ color: TS.C(0x040405) })
    };
    return shared;
  }
  Cars.shared = sharedMats;

  const PLATE_L = 'ABCDEFGHJKLMNPRSTVWXY';
  Cars.plateText = (rand) => {
    const l = () => PLATE_L[Math.floor(rand() * PLATE_L.length)];
    return l() + l() + (10 + Math.floor(rand() * 89)) + ' ' + l() + l() + l();
  };

  /* ---------- where the door mirrors sit (shared by the model, the cameras and the collision shapes) ---------- */
  Cars.mirrorOf = (spec, S) => {
    const fm = spec.st.cowl + 0.035;
    return { x: spec.L / 2 - fm * spec.L, y: S.belt(fm) + 0.085, zc: spec.W / 2 + 0.1, hx: 0.062, hy: 0.058, hz: 0.092 };
  };

  /* How far each door-mirror housing is turned in towards the driver, about the vertical. A mirror only works when its
     glass roughly bisects the line to the driver's eyes and the view straight back, so the near one turns a little and
     the far one a lot. Returns the turn and the centre of the glass, which stands just proud of the housing.        */
  Cars.mirrorGlass = (spec, S, hand, sd) => {
    const mi = Cars.mirrorOf(spec, S), e = Cars.cockpit(spec, S, hand).eye;
    const ex = e[0] - mi.x, ez = e[2] - sd * mi.zc, el = Math.hypot(ex, ez) || 1;
    const nx = ex / el - Math.cos(0.085), nz = ez / el + sd * Math.sin(0.085), yaw = Math.atan2(nz, -nx), d = mi.hx * 0.5 + 0.012;
    return { yaw, c: [mi.x - d * Math.cos(yaw), mi.y, sd * mi.zc + d * Math.sin(yaw)], a: mi.hz * 0.84, b: mi.hy * 0.8 };
  };

  /* where the driver's eyes are, where the steering wheel sits, and where the interior mirror hangs.
     hand: +1 puts the driver on the right of the car (+Z), -1 on the left.                                   */
  Cars.cockpit = (spec, S, hand) => {
    hand = hand || TS.hand || 1;
    const st = spec.st, L = spec.L, W2 = spec.W / 2, xOf = f => L / 2 - f * L, belt = S.belt(0.5);
    const seatX = xOf((st.pillars[0] || st.winRear) - 0.012) + 0.02, x0 = xOf(st.cowl + 0.004), dashY = Math.min(belt, S.top(st.cowl) - 0.02) - 0.03;
    const xe = x0 - 0.3, zs = W2 * 0.42;                       // xe: the edge of the dashboard nearest the driver
    const xw = Math.min(seatX + 0.6, xe - 0.13);
    const eye = [Math.min(seatX + 0.09, xw - 0.5), Math.min(spec.H - 0.17, belt + 0.27), zs * hand];
    // the interior mirror hangs high on the screen, ahead and towards the middle of the car
    const mx = Math.min(eye[0] + 0.45, x0 - 0.12), mf = (L / 2 - mx) / L;
    return {
      hand, eye, x0, xe, dashY, zs, seatX, wheel: [xw, dashY, zs * hand],
      mirror: [mx, Math.min(S.top(mf) - 0.062, eye[1] + 0.13), 0]
    };
  };

  /* ---------- collision footprint, in car-local [x, z] ----------
     The plan outline is the widest line of the loft, so it is exactly the edge you see from above. */
  Cars.outline = (spec, S, squeeze) => {
    S = S || shape(spec);
    const L = spec.L, W2 = spec.W / 2 * (squeeze || 1), right = [], SS = [0, 0.3, 0.52, 0.7, 0.84, 0.94, 1];
    for (const s of SS) right.push([L / 2 - S.fOfS(s, 'F') * L, W2 * s]);
    for (let i = SS.length - 1; i >= 0; i--) right.push([L / 2 - S.fOfS(SS[i], 'R') * L, W2 * SS[i]]);
    const pts = right.slice();
    for (let i = right.length - 2; i >= 1; i--) pts.push([right[i][0], -right[i][1]]);
    return pts;
  };
  /* solid parts with the height band each one occupies: body, cabin, two mirrors, four tyres */
  const partsCache = {};
  Cars.parts = (spec) => {
    const key = spec.style + '|' + spec.L.toFixed(3) + '|' + spec.W.toFixed(3);
    if (partsCache[key]) return partsCache[key];
    const st = spec.st, S = shape(spec), L = spec.L, W2 = spec.W / 2, belt = S.belt(0.5), mi = Cars.mirrorOf(spec, S);
    const parts = [{ name: 'body', poly: Cars.outline(spec, S), y0: st.clr + 0.03, y1: belt - 0.03 },
      { name: 'body', poly: Cars.outline(spec, S, 0.965), y0: belt - 0.03, y1: belt + 0.04 }];                 // the shoulder tucks in under the glass
    const xa = L / 2 - (st.cowl + 0.02) * L, xb = L / 2 - Math.min(st.deck, 0.99) * L, cw = W2 * 0.93, ch = 0.12;
    parts.push({ name: 'cabin', poly: [[xa - ch, -cw], [xa, -cw + ch], [xa, cw - ch], [xa - ch, cw], [xb + ch, cw], [xb, cw - ch], [xb, -cw + ch], [xb + ch, -cw]], y0: belt + 0.04, y1: spec.H });
    for (const sd of [-1, 1]) {
      const z0 = sd * (W2 - 0.02), z1 = sd * (mi.zc + mi.hz), c = 0.03;
      parts.push({ name: 'mirror', side: sd, poly: [[mi.x + mi.hx, z0], [mi.x + mi.hx, z1 - sd * c], [mi.x + mi.hx - c, z1], [mi.x - mi.hx * 0.5 + c, z1], [mi.x - mi.hx * 0.5, z1 - sd * c], [mi.x - mi.hx * 0.5, z0]], y0: mi.y - mi.hy, y1: mi.y + mi.hy });
    }
    const half = Math.sqrt(Math.max(0.01, spec.r * spec.r - Math.pow(spec.r - 0.15, 2)));
    for (const [x, front] of [[spec.xF, true], [spec.xR, false]]) for (const sd of [-1, 1])
      parts.push({ name: 'wheel', front, cx: x, cz: sd * spec.track / 2, hl: half, hw: spec.tw / 2, y0: 0, y1: 0.3 });
    return (partsCache[key] = parts);
  };

  /* ---------- cabin: floor shelf, dash, wheel, seats — enough to read through tinted glass ---------- */
  /* ---------- the driver's own cabin, built to be looked at from the seat ----------
     Floor, sculpted dashboard with an instrument cowl, centre console, bolstered seats, door armrests, vents, visors.
     One merged mesh, coloured per vertex; the parts that move or glow are added separately in build().            */
  function cockpitGeo(spec, S, hand) {
    const st = spec.st, L = spec.L, W2 = spec.W / 2, xOf = f => L / 2 - f * L, parts = [], cp = Cars.cockpit(spec, S, 1);
    const belt = S.belt(0.5), iw = W2 * 0.9, x0 = cp.x0, dashY = cp.dashY, xe0 = cp.xe;
    const yF = st.clr + 0.1, yc = cp.eye[1] - 0.76, seatX = cp.seatX, zs = cp.zs;
    const PLASTIC = 0x1d1e21, PLASTIC_LO = 0x151618, LEATHER = 0x2a2a2d, INSERT = 0x3b3a3c, CARPET = 0x101012, ALU = 0x9a9fa5, GLOSS = 0x060607, CLOTH = 0x7b7e82;
    const box = (w, h, d, x, y, z, col, ry, rz) => parts.push({ geo: new THREE.BoxGeometry(w, h, d), color: col, matrix: TRS(x, y, z, 1, 1, 1, ry, rz) });
    // a side profile pushed across the car: `pts` are [x, y]; z0..z1 is how far it spans
    const slab = (pts, z0, z1, col, bevel) => {
      const sh = new THREE.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])); sh.closePath();
      const b = bevel == null ? 0.014 : bevel;
      const g = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0 - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 4 });
      parts.push({ geo: g, color: col, matrix: M4().makeTranslation(0, 0, z0 + b) });
    };
    // a box seen from the inside: the recess the instruments sit in
    const tub = (w, h, d, x, y, z, col) => {
      const g = new THREE.BoxGeometry(w, h, d); g.scale(-1, 1, 1);
      const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
      parts.push({ geo: g, color: col, matrix: M4().makeTranslation(x, y, z) });
    };
    const fEnd = st.bed ? st.roofR + 0.02 : st.noRearGlass ? 0.36 : Math.min(st.deck - 0.01, st.winRear + 0.06), x1 = xOf(fEnd);
    box(x0 - x1 + 0.3, 0.04, 2 * iw, (x0 + x1) / 2 + 0.15, yF, 0, CARPET);                                    // carpet

    /* Dashboard: one skin lofted across the car. Each station is a side profile running from the base of the screen,
       back over the top, round the brow and down the fascia to the knee roll. The top swells into a hood over the
       instruments and a lower one over the centre stack; the instrument hood is left open at the back.            */
    const sstep = (a, b, v) => { const t = U.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const HD = 0.105, OPEN = 0.185;
    const hump = z => Math.max(HD * (1 - sstep(0.2, 0.3, Math.abs(z - zs))), 0.012 * (1 - sstep(0.16, 0.3, Math.abs(z))));
    const edge = z => xe0 - 0.02 * (1 - sstep(0.15, 0.4, Math.abs(z))) - 0.035 * sstep(iw - 0.22, iw, Math.abs(z));
    const prof = z => {
      const h = hump(z), xe = edge(z);
      return [[x0 + 0.06, dashY + 0.03], [x0 - 0.08, dashY + 0.03 + 0.22 * h], [xe + 0.1, dashY + 0.022 + 0.88 * h], [xe + 0.012, dashY + 0.012 + h],
        [xe - 0.004, dashY - 0.01 + h], [xe - 0.008, dashY - 0.032], [xe - 0.016, dashY - 0.12], [xe - 0.002, dashY - 0.22], [xe + 0.07, dashY - 0.285], [xe + 0.24, dashY - 0.3]];
    };
    {
      const zsn = []; for (let i = 0, n = Math.round(2 * iw / 0.024); i <= n; i++) zsn.push(-iw + 2 * iw * i / n);
      for (const e of [zs - OPEN, zs + OPEN]) { let k = 0; for (let i = 1; i < zsn.length; i++) if (Math.abs(zsn[i] - e) < Math.abs(zsn[k] - e)) k = i; zsn[k] = e; }
      const SUB = 5, K = 10, rows = (K - 1) * SUB + 1, pos = [], colr = [], uv = [], idx = [], base = new THREE.Color(PLASTIC).convertSRGBToLinear();
      for (const z of zsn) {
        const cv = new THREE.SplineCurve(prof(z).map(p => new THREE.Vector2(p[0], p[1]))); let arc = 0, last = null;
        for (let j = 0; j < rows; j++) {
          const t = j / (rows - 1), p = cv.getPoint(t); if (last) arc += Math.hypot(p.x - last.x, p.y - last.y); last = p;
          pos.push(p.x, p.y, z); uv.push(z * 1.6, arc * 1.6);
          const k = (1 - 0.5 * sstep(0.5, 1, t)) * (1 - 0.3 * sstep(0.1, 0, t));            // darker under the screen base and down in the footwell
          colr.push(base.r * k, base.g * k, base.b * k);
        }
      }
      for (let i = 0; i < zsn.length - 1; i++) for (let j = 0; j < rows - 1; j++) {
        const zm = (zsn[i] + zsn[i + 1]) / 2;
        if (j >= 4 * SUB && j < 5 * SUB && Math.abs(zm - zs) < OPEN) continue;               // the opening the dials are seen through
        const a = i * rows + j, b = a + 1, c = a + rows, d = c + 1; idx.push(a, b, c, b, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      parts.push({ geo: g, vc: true });
    }
    for (const sd of [-1, 1]) box(0.3, 0.3, 0.02, x0 - 0.12, dashY - 0.14, sd * (iw + 0.008), PLASTIC_LO);       // closes the ends of the dash against the doors
    tub(0.098, HD + 0.022, 2 * OPEN, xe0 + 0.041, dashY - 0.032 + (HD + 0.022) / 2, zs, 0x040405);
    // round vents at the ends, a bright strip and the glovebox on the passenger's side
    for (const z of [-iw + 0.13, iw - 0.11]) {
      const xv = edge(z) - 0.014, ring = new THREE.TorusGeometry(0.043, 0.0045, 8, 28); ring.rotateY(Math.PI / 2);
      parts.push({ geo: ring, color: 0x5d6167, matrix: TRS(xv, dashY - 0.078, z) });
      const disc = new THREE.CircleGeometry(0.042, 24); disc.rotateY(-Math.PI / 2); parts.push({ geo: disc, color: GLOSS, matrix: TRS(xv - 0.001, dashY - 0.078, z) });
      for (const dy of [-0.02, 0, 0.02]) box(0.008, 0.005, 0.07 - Math.abs(dy) * 0.6, xv - 0.004, dashY - 0.078 + dy, z, 0x2b2d31);
      box(0.012, 0.016, 0.01, xv - 0.007, dashY - 0.078, z, 0x5d6167);
    }
    slab([[xe0 - 0.028, dashY - 0.128], [xe0 - 0.028, dashY - 0.146], [xe0 - 0.014, dashY - 0.146], [xe0 - 0.014, dashY - 0.128]], -iw + 0.2, -0.24, 0x6f7379, 0.003);
    box(0.006, 0.004, iw * 0.62, xe0 - 0.006, dashY - 0.2, -iw * 0.52, GLOSS);
    box(0.014, 0.012, 0.05, xe0 - 0.012, dashY - 0.185, -iw * 0.52, ALU);
    // steering column shroud, running from the wheel down into the dash
    { const xw = cp.wheel[0], yw = cp.wheel[1], run = xe0 + 0.04 - xw, drop = run * 0.376;
      slab([[xw + 0.03, yw + 0.036], [xw + 0.012, yw - 0.07], [xe0 + 0.04, yw - 0.075 - drop], [xe0 + 0.04, yw + 0.036 - drop]], zs - 0.062, zs + 0.062, PLASTIC_LO, 0.022); }
    // centre console: tunnel, gear lever, padded armrest
    slab([[xe0 - 0.13, dashY - 0.31], [xe0 + 0.1, dashY - 0.31], [xe0 + 0.1, yF], [seatX - 0.2, yF], [seatX - 0.2, yc + 0.16], [seatX + 0.2, yc + 0.16], [seatX + 0.42, yc + 0.07]], -0.115, 0.115, PLASTIC, 0.02);
    slab([[seatX - 0.18, yc + 0.165], [seatX - 0.18, yc + 0.205], [seatX + 0.16, yc + 0.205], [seatX + 0.19, yc + 0.165]], -0.105, 0.105, LEATHER, 0.015);
    box(0.16, 0.012, 0.12, seatX + 0.44, yc + 0.085, 0, GLOSS, 0, -0.22);
    parts.push({ geo: new THREE.CylinderGeometry(0.011, 0.014, 0.11, 10), color: ALU, matrix: TRS(seatX + 0.44, yc + 0.14, 0, 1, 1, 1, 0, 0.12) });
    parts.push({ geo: new THREE.SphereGeometry(0.03, 14, 10), color: LEATHER, matrix: TRS(seatX + 0.432, yc + 0.205, 0, 1, 1.15, 1) });
    for (const z of [-0.05, 0.05]) parts.push({ geo: new THREE.CylinderGeometry(0.036, 0.036, 0.01, 16), color: GLOSS, matrix: TRS(seatX + 0.26, yc + 0.165, z) });      // cup holders
    // seats: one profile (cushion and reclined back) pushed sideways, with a lighter centre panel and a headrest on posts
    const seat = (hx, z0, z1, rests) => {
      const hy = yc, P = [[hx + 0.47, hy - 0.12], [hx + 0.49, hy - 0.03], [hx + 0.44, hy + 0.012], [hx + 0.05, hy - 0.012], [hx - 0.005, hy + 0.07], [hx - 0.125, hy + 0.58], [hx - 0.15, hy + 0.635], [hx - 0.205, hy + 0.63], [hx - 0.23, hy + 0.58], [hx - 0.11, hy - 0.12]];
      slab(P, z0, z1, LEATHER, 0.03);
      const mid = (z0 + z1) / 2, half = (z1 - z0) / 2;
      // the centre panel sits a few millimetres proud of the bolsters
      const Q = P.map(p => [hx + (p[0] - hx) * 1.0 + (p[0] > hx ? 0 : 0.006), p[1] + (p[0] > hx ? 0.006 : 0)]);
      slab(Q.slice(1, 9).map((p, i) => i === 0 ? [p[0] - 0.03, p[1]] : p), mid - half * 0.56, mid + half * 0.56, INSERT, 0.012);
      for (const zr of rests) {
        parts.push({ geo: new THREE.SphereGeometry(1, 16, 12), color: LEATHER, matrix: TRS(hx - 0.2, hy + 0.765, zr, 0.062, 0.095, 0.125, 0, -0.12) });
        for (const dz of [-0.05, 0.05]) parts.push({ geo: new THREE.CylinderGeometry(0.006, 0.006, 0.1, 6), color: ALU, matrix: TRS(hx - 0.19, hy + 0.66, zr + dz) });
      }
    };
    seat(seatX + 0.06, zs - 0.25, zs + 0.25, [zs]); seat(seatX + 0.06, -zs - 0.25, -zs + 0.25, [-zs]);
    const fB = (st.pillars[0] || st.winRear) - 0.012;
    if (st.pillars.length >= 2 || (!st.noRearGlass && !st.bed && st.winRear - fB > 0.18)) seat(xOf(Math.min(st.winRear - 0.02, (st.pillars[1] || st.winRear) + 0.05)) + 0.08, -iw * 0.9, iw * 0.9, [-iw * 0.5, iw * 0.5]);
    if (st.noRearGlass) box(0.05, spec.H - 0.07 - yF, 2 * iw, x1 + 0.03, (spec.H - 0.07 + yF) / 2, 0, 0x2a2c30);                 // van bulkhead
    // doors: armrest, grab handle and release on each side
    for (const sd of [-1, 1]) {
      slab([[seatX - 0.12, yc + 0.2], [seatX - 0.12, yc + 0.26], [seatX + 0.5, yc + 0.27], [seatX + 0.56, yc + 0.22], [seatX + 0.5, yc + 0.2]], sd > 0 ? iw - 0.075 : -iw - 0.005, sd > 0 ? iw + 0.005 : -iw + 0.075, PLASTIC, 0.015);
      box(0.16, 0.006, 0.05, seatX + 0.3, yc + 0.274, sd * (iw - 0.04), GLOSS);                                 // window switches
      box(0.1, 0.022, 0.012, seatX + 0.5, belt - 0.1, sd * (iw + 0.012), ALU);                                  // door release
    }
    // sun visors
    const fv = st.roofF + 0.012, yv = S.top(fv) - 0.06;
    for (const sd of [-1, 1]) box(0.15, 0.014, 0.34, xOf(fv) - 0.06, yv, sd * W2 * 0.42, CLOTH, 0, 0.12);
    if (hand < 0) { const mz = M4().makeScale(1, 1, -1); for (const p of parts) p.matrix = p.matrix ? mz.clone().multiply(p.matrix) : mz; }      // left-hand drive is the same cabin, mirrored
    const g = merge(parts); for (const p of parts) p.geo.dispose();
    return g;
  }

  /* what you see on the inside of the shell: headlining above the glass line, door cards below it */
  const innerCache = {};
  function innerSkin(style) {
    if (innerCache[style]) return innerCache[style];
    const spec = TS.carSpec({ style }), st = spec.st, S = shape(spec), lay = layout(spec, S, 60);
    const Wd = 1024, Hd = 256, c = mk(Wd, Hd), x = c.getContext('2d');
    const X = f => lay.uOfF(U.clamp(f, 0, 1)) * Wd, Y = v => (1 - v) * Hd, vK = META.vK, vB = (k, t) => lerp(vK(k), vK(k + 1), t);
    const fill = (col, f0, f1, v0, v1) => { x.fillStyle = col; x.fillRect(X(f0), Y(v1), X(f1) - X(f0), Y(v0) - Y(v1)); };
    x.fillStyle = '#1b1c1f'; x.fillRect(0, 0, Wd, Hd);
    fill('#84878b', st.cowl, 1, vK(6), 1);                                          // headlining and pillar trims
    fill('#111214', 0, st.cowl, 0, 1);                                              // under the bonnet
    fill('#141517', st.cowl, 1, vB(5, 0.4), vK(6));                                 // window ledge
    fill('#34343a', st.cowl + 0.05, st.winRear - 0.015, vB(3, 0.3), vB(4, 0.8));    // padded insert along the doors
    x.strokeStyle = '#6b6d72'; x.lineWidth = 1; x.setLineDash([4, 3]);
    x.strokeRect(X(st.cowl + 0.05) + 3, Y(vB(4, 0.8)) + 3, X(st.winRear - 0.015) - X(st.cowl + 0.05) - 6, Y(vB(3, 0.3)) - Y(vB(4, 0.8)) - 6);   // stitching
    x.setLineDash([]);
    const cuts = [st.cowl + 0.03].concat(st.pillars); if (st.pillars.length < 2) cuts.push(st.winRear + 0.005);
    x.fillStyle = '#0b0b0c';
    for (const f of cuts) x.fillRect(X(f) - 1, Y(vK(6)), 2, Y(vK(1)) - Y(vK(6)));     // door shuts
    for (let i = 0; i < cuts.length - 1; i++) {                                     // a speaker grille low in each door
      const cx = X(cuts[i] + 0.035), cy = Y(vB(2, 0.55));
      for (let a = 0; a < 40; a++) { const r = 2 + (a % 5) * 2.2, t = a * 0.9; x.beginPath(); x.arc(cx + Math.cos(t) * r, cy + Math.sin(t) * r * 0.8, 1, 0, 6.3); x.fill(); }
    }
    return (innerCache[style] = texOf(c, true));
  }

  /* fine grain for cabin plastics and leather: it breaks up the highlights so the surfaces stop looking like flat card */
  function grainTex() {
    const n = 128, c = mk(n, n), x = c.getContext('2d'), im = x.createImageData(n, n), rand = U.rng(313);
    for (let i = 0; i < n * n; i++) { const v = 110 + rand() * 90 + (rand() > 0.93 ? 50 : 0); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
    x.putImageData(im, 0, 0);
    return TS.Tex.tex(c, { srgb: false, repeat: [5, 5] });
  }
  /* instrument faces and the centre display */
  let cabinTex = null;
  function cabinTextures() {
    if (cabinTex) return cabinTex;
    const F = '"Barlow Condensed", Arial, sans-serif';
    /* instrument face, 1024 x 340 for a 350 x 116 mm panel: speed left, revs right, fuel and temperature between, trip display below */
    const g = mk(1024, 340), x = g.getContext('2d');
    x.fillStyle = '#040405'; x.fillRect(0, 0, 1024, 340);
    const ringOf = (cx, cy, R, wd) => {                                   // a bright bezel: lit from above, dark underneath
      const gr = x.createLinearGradient(0, cy - R, 0, cy + R); gr.addColorStop(0, '#f2f4f6'); gr.addColorStop(0.35, '#8d9299'); gr.addColorStop(0.6, '#3d4046'); gr.addColorStop(1, '#b9bdc3');
      x.strokeStyle = gr; x.lineWidth = wd; x.beginPath(); x.arc(cx, cy, R, 0, 6.3); x.stroke();
      const fg = x.createRadialGradient(cx, cy - R * 0.2, R * 0.1, cx, cy, R); fg.addColorStop(0, '#15161a'); fg.addColorStop(1, '#08090a');
      x.fillStyle = fg; x.beginPath(); x.arc(cx, cy, R - wd / 2, 0, 6.3); x.fill();
    };
    for (const [cx, max, step, unit] of [[215, 80, 10, 'km/h'], [809, 6, 1, 'x1000 r/min']]) {
      const cy = 185, R = 122; ringOf(cx, cy, R + 14, 9);
      for (let v = 0; v <= max + 1e-6; v += step / 5) {
        const k = v / step, major = Math.abs(k - Math.round(k)) < 0.01, half = Math.abs(k * 2 - Math.round(k * 2)) < 0.01;
        const a = Math.PI * (1 - (-0.17 + 1.34 * v / max)), r0 = R - (major ? 20 : half ? 13 : 8);
        x.strokeStyle = unit !== 'km/h' && v >= 5 ? '#ff4a3a' : '#eceae2'; x.lineWidth = major ? 4 : half ? 2.4 : 1.4;
        x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, cy - Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * R, cy - Math.sin(a) * R); x.stroke();
        if (major) { x.fillStyle = '#eceae2'; x.font = '600 25px ' + F; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(Math.round(v)), cx + Math.cos(a) * (R - 40), cy - Math.sin(a) * (R - 40)); }
      }
      x.fillStyle = '#8d939c'; x.font = '600 17px ' + F; x.textAlign = 'center'; x.fillText(unit, cx, cy + 62);
    }
    for (const [cx, lab, a0] of [[452, 'E      F', 0.62], [572, 'C      H', 0.46]]) {       // fuel and temperature, needles painted on
      const cy = 76, R = 44; ringOf(cx, cy, R + 8, 6);
      for (let i = 0; i <= 4; i++) { const a = Math.PI * (1 - (0.1 + 0.8 * i / 4)); x.strokeStyle = '#eceae2'; x.lineWidth = i % 2 ? 1.6 : 3; x.beginPath(); x.moveTo(cx + Math.cos(a) * (R - 10), cy - Math.sin(a) * (R - 10)); x.lineTo(cx + Math.cos(a) * R, cy - Math.sin(a) * R); x.stroke(); }
      x.fillStyle = '#8d939c'; x.font = '600 14px ' + F; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(lab, cx, cy + 24);
      const a = Math.PI * (1 - (0.1 + 0.8 * a0)); x.strokeStyle = '#ff5a2a'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx, cy + 6); x.lineTo(cx + Math.cos(a) * (R - 6), cy + 6 - Math.sin(a) * (R - 6)); x.stroke();
      x.fillStyle = '#0c0d0f'; x.beginPath(); x.arc(cx, cy + 6, 6, 0, 6.3); x.fill();
    }
    { const lg = x.createLinearGradient(0, 150, 0, 300); lg.addColorStop(0, '#3a0d08'); lg.addColorStop(1, '#240705'); x.fillStyle = '#1a1b1e'; x.fillRect(430, 144, 164, 160); x.fillStyle = lg; x.fillRect(436, 150, 152, 148);
      x.fillStyle = '#ff7a52'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 40px ' + F; x.fillText('P', 512, 190);
      x.font = '600 17px ' + F; x.fillText('PARKING MANIA', 512, 232); x.font = '500 16px ' + F; x.fillText('012 345 km   21°C', 512, 268); }
    /* centre display */
    const s = mk(480, 270), y = s.getContext('2d');
    const bg = y.createLinearGradient(0, 0, 0, 270); bg.addColorStop(0, '#10151c'); bg.addColorStop(1, '#0a0d12'); y.fillStyle = bg; y.fillRect(0, 0, 480, 270);
    y.save(); y.scale(1.25, 1.25);
    y.strokeStyle = '#27313d'; y.lineWidth = 10; y.lineCap = 'round';
    for (const p of [[20, 150, 150, 120, 250, 150, 370, 90], [90, 20, 130, 110, 110, 200], [300, 20, 250, 150, 280, 210]]) { y.beginPath(); y.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) y.lineTo(p[i], p[i + 1]); y.stroke(); }
    y.strokeStyle = '#3d8bff'; y.lineWidth = 4; y.beginPath(); y.moveTo(110, 200); y.lineTo(130, 110); y.lineTo(150, 120); y.lineTo(250, 150); y.stroke();
    y.fillStyle = '#f5c518'; y.beginPath(); y.moveTo(250, 136); y.lineTo(262, 162); y.lineTo(250, 155); y.lineTo(238, 162); y.fill();
    y.fillStyle = '#1e56b8'; y.fillRect(14, 12, 30, 30); y.fillStyle = '#f1efe6'; y.font = '800 24px ' + F; y.textAlign = 'center'; y.textBaseline = 'middle'; y.fillText('P', 29, 28);
    y.fillStyle = '#c2c1b9'; y.font = '600 15px ' + F; y.textAlign = 'left'; y.fillText('PRACTICE YARD', 54, 28);
    y.fillStyle = 'rgba(12,14,17,0.85)'; y.fillRect(0, 184, 384, 32); y.fillStyle = '#8d939c'; y.fillText('REVERSE TO SEE THE CAMERA', 14, 201);
    y.restore();
    /* centre stack fascia, 692 x 792 for a 346 x 396 mm panel: display flanked by vents, switch row with the hazard button, radio, heater */
    const k = mk(692, 792), z = k.getContext('2d');
    { const pg = z.createLinearGradient(0, 0, 0, 792); pg.addColorStop(0, '#1c1d20'); pg.addColorStop(1, '#131416'); z.fillStyle = pg; z.fillRect(0, 0, 692, 792);
      const rnd = U.rng(77); for (let i = 0; i < 5000; i++) { z.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)'; z.fillRect(rnd() * 692, rnd() * 792, 1.5, 1.5); } }
    const rbox = (X, Y, w, h, r, fill, stroke) => { z.beginPath(); z.moveTo(X + r, Y); z.arcTo(X + w, Y, X + w, Y + h, r); z.arcTo(X + w, Y + h, X, Y + h, r); z.arcTo(X, Y + h, X, Y, r); z.arcTo(X, Y, X + w, Y, r); z.closePath(); if (fill) { z.fillStyle = fill; z.fill(); } if (stroke) { z.strokeStyle = stroke; z.stroke(); } };
    const knob = (X, Y, R) => {
      z.fillStyle = 'rgba(0,0,0,0.55)'; z.beginPath(); z.arc(X + 2, Y + 5, R + 3, 0, 6.3); z.fill();
      const kg = z.createLinearGradient(0, Y - R, 0, Y + R); kg.addColorStop(0, '#d8dbdf'); kg.addColorStop(0.5, '#6c7076'); kg.addColorStop(1, '#a9adb3'); z.fillStyle = kg; z.beginPath(); z.arc(X, Y, R, 0, 6.3); z.fill();
      const ig = z.createRadialGradient(X - R * 0.25, Y - R * 0.3, 1, X, Y, R * 0.82); ig.addColorStop(0, '#3a3c41'); ig.addColorStop(1, '#141517'); z.fillStyle = ig; z.beginPath(); z.arc(X, Y, R * 0.82, 0, 6.3); z.fill();
      z.strokeStyle = '#eceae2'; z.lineWidth = 3; z.beginPath(); z.moveTo(X, Y - R * 0.75); z.lineTo(X, Y - R * 0.35); z.stroke();
    };
    z.lineWidth = 2;
    rbox(96, 26, 500, 290, 10, '#050506', '#2c2e33');                        // display surround; the screen itself is a separate lit panel
    for (const X of [20, 612]) {                                           // upright vents either side
      rbox(X, 30, 60, 282, 12, '#060607', '#8f949b');
      for (let i = 0; i < 9; i++) { const Y = 46 + i * 29, vg = z.createLinearGradient(0, Y, 0, Y + 20); vg.addColorStop(0, '#34363b'); vg.addColorStop(0.3, '#1b1c1f'); vg.addColorStop(1, '#0a0a0b'); z.fillStyle = vg; z.fillRect(X + 6, Y, 48, 20); }
      rbox(X + 22, 150, 16, 44, 4, '#7d8289', '#c9ccd1');
    }
    z.font = '600 15px ' + F; z.textAlign = 'center'; z.textBaseline = 'middle';
    for (let i = 0; i < 5; i++) {                                          // switch row; the middle one is the hazard lights
      const X = 60 + i * 116, hz = i === 2; rbox(X, 338, 104, 48, 8, hz ? '#1d1012' : '#222327', '#3a3c42');
      if (hz) { z.strokeStyle = '#ff3b30'; z.lineWidth = 4; z.beginPath(); z.moveTo(X + 52, 348); z.lineTo(X + 70, 377); z.lineTo(X + 34, 377); z.closePath(); z.stroke(); z.lineWidth = 2; }
      else { z.fillStyle = '#9ea3ab'; z.fillText(['A/C', 'MAX', '', 'REAR', 'AUTO'][i], X + 52, 363); }
    }
    rbox(40, 408, 612, 176, 12, '#18191c', '#34363b');                       // radio
    rbox(190, 424, 312, 74, 6, '#07110d', '#2c2e33'); z.fillStyle = '#7dffb0'; z.font = '600 30px ' + F; z.fillText('FM 1   99.5 MHz', 346, 462);
    knob(110, 470, 44); knob(582, 470, 44);
    z.font = '600 15px ' + F;
    for (let i = 0; i < 6; i++) { rbox(190 + i * 53, 516, 46, 44, 6, '#222327', '#3a3c42'); z.fillStyle = '#9ea3ab'; z.fillText(String(i + 1), 213 + i * 53, 539); }
    rbox(40, 606, 612, 160, 12, '#18191c', '#34363b');                       // heater: three dials
    for (const X of [140, 346, 552]) { knob(X, 686, 52); for (let i = 0; i < 7; i++) { const a = Math.PI * (1.15 - 1.3 * i / 6); z.fillStyle = i < 3 && X === 140 ? '#5aa0ff' : i > 3 && X === 140 ? '#ff6a4a' : '#9ea3ab'; z.beginPath(); z.arc(X + Math.cos(a) * 66, 686 - Math.sin(a) * 66, 3, 0, 6.3); z.fill(); } }
    return (cabinTex = { gauge: texOf(g, true), screen: texOf(s, true), stack: texOf(k, true) });
  }

  function cabinGeo(spec, S, player, hand) {
    if (player) return cockpitGeo(spec, S, hand);
    const st = spec.st, L = spec.L, W2 = spec.W / 2, xOf = f => L / 2 - f * L, parts = [];
    const belt = S.belt(0.5), yS = belt - 0.13, roof = spec.H - 0.07;
    const box = (w, h, d, x, y, z, col, ry, rz) => parts.push({ geo: new THREE.BoxGeometry(w, h, d), color: col, matrix: TRS(x, y, z, 1, 1, 1, ry, rz) });
    const fEnd = st.bed ? st.roofR + 0.02 : st.noRearGlass ? 0.36 : Math.min(st.deck - 0.01, st.winRear + 0.06);
    const x0 = xOf(st.cowl + 0.004), x1 = xOf(fEnd), cw = 2 * W2 * 0.9;
    box(x0 - x1, 0.34, cw, (x0 + x1) / 2, yS - 0.17, 0, 0x141517);                                             // shelf hides the floor pan
    const dashY = Math.min(belt, S.top(st.cowl) - 0.02) - 0.03;
    box(0.3, 0.2, cw, x0 - 0.15, dashY - 0.1, 0, 0x101113);                                                     // dashboard
    box(0.1, 0.06, 0.34, x0 - 0.25, dashY + 0.025, hand * W2 * 0.42, 0x0c0d0e);                                        // binnacle
    const sw = new THREE.TorusGeometry(0.175, 0.017, 8, 22); sw.rotateY(Math.PI / 2);
    if (!player) parts.push({ geo: sw, color: 0x0a0a0b, matrix: TRS(x0 - 0.4, dashY + 0.02, hand * W2 * 0.42, 1, 1, 1, 0, -0.38) }); else sw.dispose();   // the player's wheel is a separate part that turns
    const seat = (x, z, wd) => {
      const top = Math.min(roof - 0.3, belt + 0.33);
      box(0.13, top - yS, wd, x, (top + yS) / 2, z, 0x1d1f22, 0, -0.14);
      box(0.1, 0.15, wd * 0.52, x - 0.04, top + 0.09, z, 0x191a1d, 0, -0.1);
      box(0.46, 0.12, wd, x + 0.26, yS + 0.05, z, 0x1d1f22);
    };
    const fB = (st.pillars[0] || st.winRear) - 0.012;
    seat(xOf(fB) + 0.02, W2 * 0.42, 0.5); seat(xOf(fB) + 0.02, -W2 * 0.42, 0.5);
    if (st.pillars.length >= 2 || (!st.noRearGlass && !st.bed && st.winRear - fB > 0.18)) {
      const xr = xOf(Math.min(st.winRear - 0.02, (st.pillars[1] || st.winRear) + 0.05));
      const top = Math.min(roof - 0.3, belt + 0.28);
      box(0.13, top - yS, cw * 0.9, xr, (top + yS) / 2, 0, 0x1d1f22, 0, -0.2);
      for (const z of [-0.36, 0.36]) box(0.09, 0.13, 0.24, xr - 0.05, top + 0.08, z * W2 * 1.1, 0x191a1d, 0, -0.15);
      box(0.46, 0.12, cw * 0.9, xr + 0.28, yS + 0.05, 0, 0x1d1f22);
    }
    if (st.noRearGlass) box(0.05, roof - yS, cw, x1 + 0.03, (roof + yS) / 2, 0, 0x2a2c30);                      // van bulkhead
    const g = merge(parts); for (const p of parts) p.geo.dispose();
    return g;
  }

  const geoCache = {}, fourCache = {};
  /* Build a complete car. def: {style, L, W, color}. opts: {player, plate} */
  Cars.build = (def, opts) => {
    opts = opts || {};
    const spec = TS.carSpec(def), st = spec.st, sm = sharedMats(), L = spec.L, W2 = spec.W / 2;
    const stock = Math.abs(L - st.L) < 1e-6 && Math.abs(spec.W - st.W) < 1e-6;
    /* Low detail (TS.lowDetail) is for machines that struggle: coarser bodies and wheels, parked cars with dark glass
       and nothing behind it, and paint without its clear coat. The car you drive keeps its cabin.               */
    const lo = !!TS.lowDetail, N = opts.player ? (lo ? 60 : 96) : (lo ? 30 : 60), hand = opts.hand || TS.hand || 1, key = spec.style + '|' + N + '|' + hand;
    const disposables = [];
    // every heavy geometry of a stock-size car is built once and shared
    let G = stock ? geoCache[key] : null;
    if (!G) {
      const { geo, S } = buildBody(spec, N);
      G = { body: geo, S };
      const M = META, tall = st.nose > 0.8;
      const pair = (end, a, b, r0, r1, nu) => merge([{ geo: patch(spec, S, end, a, b, r0, r1, nu, 3, 0.004) }, { geo: patch(spec, S, end, -a, -b, r0, r1, nu, 3, 0.004) }]);
      G.head = pair('F', 0.44, 0.985, M.hi[4] - (tall ? 0.5 : 0.3), M.lo[5] + 0.25, 12);
      G.tail = pair('R', 0.5, 0.992, M.hi[4] - (tall ? 0.8 : 0.5), M.lo[5] + 0.4, 12);
      G.rev = pair('R', 0.36, 0.48, M.hi[4] + 0.15, M.lo[5] - 0.1, 4);
      G.grille = patch(spec, S, 'F', -0.4, 0.4, M.hi[3] + (tall ? -0.3 : 0.35), M.lo[5] + 0.1, 16, 4, 0.004);
      G.cabin = cabinGeo(spec, S, !!opts.player, hand);
      // mirrors, handles, wipers and trim, merged by finish
      const mi = Cars.mirrorOf(spec, S), xOf = f => L / 2 - f * L, pnt = [], blk = [], chr = [], mir = [];
      const ball = new THREE.SphereGeometry(1, 16, 12), bp = ball.attributes.position;
      for (let i = 0; i < bp.count; i++) if (bp.getX(i) < 0) bp.setX(i, bp.getX(i) * 0.5);      // flat back where the glass sits
      ball.computeVertexNormals();
      for (const sd of [-1, 1]) {
        const yaw = Cars.mirrorGlass(spec, S, hand, sd).yaw, turn = (dx) => M4().makeTranslation(mi.x, mi.y, sd * mi.zc).multiply(M4().makeRotationY(yaw)).multiply(M4().makeTranslation(dx, 0, 0));
        pnt.push({ geo: ball, matrix: TRS(mi.x, mi.y, sd * mi.zc, mi.hx, mi.hy, mi.hz, yaw) });
        blk.push({ geo: new THREE.BoxGeometry(0.07, 0.028, 0.07), matrix: TRS(mi.x - 0.005, mi.y - 0.04, sd * (W2 + 0.012)) });
        const pl = new THREE.CircleGeometry(1, 20); pl.rotateY(-Math.PI / 2);          // the glass, facing back
        mir.push({ geo: pl, matrix: turn(-mi.hx * 0.5 - 0.003).multiply(M4().makeScale(1, mi.hy * 0.8, mi.hz * 0.84)) });
        const bk = new THREE.CircleGeometry(1, 20); bk.rotateY(-Math.PI / 2);
        blk.push({ geo: bk, matrix: turn(-mi.hx * 0.5 - 0.001).multiply(M4().makeScale(1, mi.hy * 0.93, mi.hz * 0.95)) });
      }
      const cuts = [st.cowl + 0.03].concat(st.pillars); if (st.pillars.length < 2) cuts.push(st.winRear + 0.005);
      cuts.forEach((f, i) => {
        if (!i) return;
        const rg = ringAt(spec, S, f - 0.03), p = rg.pts[M.hi[5]];
        for (const sd of [-1, 1]) {
          chr.push({ geo: new THREE.BoxGeometry(0.17, 0.022, 0.014), matrix: TRS(xOf(f) + 0.14, p[1] - 0.02, sd * (p[0] - 0.002)) });
          blk.push({ geo: new THREE.BoxGeometry(0.19, 0.045, 0.006), matrix: TRS(xOf(f) + 0.14, p[1] - 0.025, sd * (p[0] - 0.0035)) });
        }
      });
      const fw = st.cowl + 0.016, yw = S.top(fw) + 0.012, slope = Math.atan2(S.top(fw + 0.03) - S.top(fw), 0.03 * L);
      for (const z of [0.3, -0.24]) blk.push({ geo: new THREE.BoxGeometry(0.022, 0.014, W2 * 0.92), matrix: TRS(xOf(fw) - 0.03, yw + 0.006, z * W2, 1, 1, 1, z > 0 ? 0.1 : 0.14, slope) });
      if (spec.style === 'suv') { for (const sd of [-1, 1]) chr.push({ geo: new THREE.BoxGeometry(L * (st.roofR - st.roofF - 0.06), 0.03, 0.035), matrix: TRS(xOf((st.roofF + st.roofR) / 2), spec.H + 0.035, sd * W2 * 0.62) }); }
      else if (spec.style !== 'van' && spec.style !== 'pickup') { const fin = new THREE.SphereGeometry(1, 12, 8); blk.push({ geo: fin, matrix: TRS(xOf(st.roofR - 0.03), S.top(st.roofR - 0.03) + 0.037, 0, 0.09, 0.035, 0.022) }); }
      for (const [x, y, ry] of [[L / 2 + 0.002, S.ybF, 0], [-L / 2 - 0.002, S.ybR, 0]]) blk.push({ geo: new THREE.BoxGeometry(0.012, 0.135, 0.54), matrix: TRS(x, y, 0, 1, 1, 1, ry) });
      if (!st.clad && spec.style !== 'van') for (const sd of [-1, 1]) { const ex = new THREE.CylinderGeometry(0.036, 0.04, 0.12, 14); ex.rotateZ(Math.PI / 2); chr.push({ geo: ex, matrix: TRS(-L / 2 + 0.1, st.clr + 0.075, sd * W2 * 0.56) }); }
      // bright strip along the base of the side glass
      if (spec.style === 'sedan' || spec.style === 'suv' || spec.style === 'hatch') {
        const n = 26, pos = [], idx = [], f0 = st.cowl + 0.016, f1 = st.winRear - 0.004;
        for (let i = 0; i <= n; i++) {
          const rg = ringAt(spec, S, lerp(f0, f1, i / n));
          for (const row of [M.lo[6] - 0.42, M.lo[6]]) { const j0 = Math.floor(row), t = row - j0, p = rg.pts[j0], q = rg.pts[j0 + 1], y = lerp(p[1], q[1], t); pos.push(rg.x(y), y, lerp(p[0], q[0], t) + 0.0025); }
          if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
        }
        const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); sg.computeVertexNormals();
        if (sg.attributes.normal.getZ(0) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } sg.setIndex(idx); sg.computeVertexNormals(); }
        chr.push({ geo: sg }, { geo: sg, matrix: M4().makeScale(1, 1, -1) });
      }
      // red lenses: the high-level brake light and two bumper reflectors
      const red = [], fb = st.bed ? st.roofR - 0.004 : st.roofR + 0.014;
      red.push({ geo: new THREE.BoxGeometry(0.022, 0.014, W2 * 0.34), matrix: TRS(xOf(fb), S.top(fb) + (st.bed ? -0.05 : 0.003), 0) });
      for (const sd of [-1, 1]) red.push({ geo: patch(spec, S, 'R', sd * 0.5, sd * 0.68, M.hi[2] + 1.25, M.hi[2] + 1.8, 3, 1, 0.004) });
      G.red = merge(red);
      G.pnt = merge(pnt); G.blk = merge(blk); G.chr = merge(chr); G.mir = merge(mir);
      for (const l of [pnt, blk, chr, mir]) for (const p of l) if (p.geo !== ball) p.geo.dispose();
      ball.dispose();
      if (stock) geoCache[key] = G; else for (const k in G) if (G[k] && G[k].dispose) disposables.push(G[k]);
    }
    const S = G.S, sk = skin(spec.style);
    const color = new THREE.Color(def.color || '#888');
    // greys and silvers are metallic, white is a solid colour, everything else sits between
    const finish = (c) => { const h = { h: 0, s: 0, l: 0 }; c.getHSL(h); return h.s < 0.16 ? (h.l > 0.8 ? 0.12 : h.l < 0.1 ? 0.45 : 0.82) : 0.5; };
    let metal = finish(color); color.convertSRGBToLinear();
    const paint = new THREE.MeshPhysicalMaterial({
      color, map: sk.map, roughnessMap: sk.orm, metalnessMap: sk.orm, clearcoatMap: sk.orm, metalness: metal, roughness: 1,
      clearcoat: lo ? 0 : 1, clearcoatRoughness: 0.03, envMapIntensity: 0.85
    });
    const paintPlain = new THREE.MeshPhysicalMaterial({ color, metalness: metal, roughness: 0.38, clearcoat: lo ? 0 : 1, clearcoatRoughness: 0.03, envMapIntensity: 1.05 });
    disposables.push(paint, paintPlain);
    const own = opts.player ? { head: sm.head.clone(), tail: sm.tail.clone(), rev: sm.rev.clone(), red: sm.red.clone() } : sm;
    const group = new THREE.Group(), chassis = new THREE.Group();
    group.add(chassis);
    const add = (geo, mat, cast) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !!cast; m.receiveShadow = !!cast; chassis.add(m); return m; };
    const bare = lo && !opts.player;                                 // nothing to see through the glass
    const body = add(G.body, [paint, bare ? sm.glassSolid : sm.glass, sm.under], true);
    if (opts.player) {                                             // the shell shades the cabin, but the sun comes in through the glass
      body.castShadow = false;
      // on low detail the shadows are drawn once and kept, so the one car that moves leaves its own out
      if (!lo) { const sh = add(G.body, [sm.caster, sm.none, sm.caster]); sh.castShadow = true; }
    }
    let innerMat = sm.inner;
    if (opts.player) { innerMat = new THREE.MeshStandardMaterial({ map: innerSkin(spec.style), roughness: 0.93, side: THREE.BackSide, envMapIntensity: 0.25 }); disposables.push(innerMat); }
    if (!bare) add(G.body, [innerMat, sm.none, sm.none]);           // headlining, pillars and door cards, seen from inside or through the glass
    if (!bare) { const cabinMesh = add(G.cabin, opts.player ? sm.cockpit : sm.cabin); if (opts.player) { cabinMesh.castShadow = !lo; cabinMesh.receiveShadow = true; } }
    add(G.pnt, paintPlain, true); add(G.blk, sm.black); add(G.chr, sm.chrome); add(G.mir, sm.mirror);
    add(G.head, own.head); add(G.tail, own.tail); add(G.rev, own.rev); add(G.red, own.red); add(G.grille, sm.grille);

    // wheel-well blocker so you never see through an arch
    const wellH = spec.r + S.Ra - st.clr - 0.02;
    // parked cars get one block between the axles; the car you sit in gets one per axle so the cabin floor stays open
    for (const [xa, xb] of opts.player ? [[spec.xF - S.Ra - 0.03, spec.xF + S.Ra + 0.03], [spec.xR - S.Ra - 0.03, spec.xR + S.Ra + 0.03]] : [[spec.xR - S.Ra, spec.xF + S.Ra]]) {
      const well = new THREE.Mesh(new THREE.BoxGeometry(xb - xa, wellH, 2 * (W2 - spec.tw - 0.06)), sm.well);
      well.position.set((xa + xb) / 2, st.clr + 0.006 + wellH / 2, 0);
      chassis.add(well); disposables.push(well.geometry);
    }

    // wheels
    let wd = 0; if (!opts.player) { const pt = opts.plate || ''; for (let i = 0; i < pt.length; i++) wd += pt.charCodeAt(i); wd = spec.style === 'van' ? 3 : wd % 4; }
    const wg = wheelGeo(Math.round(spec.r * 200) / 200, st.tw, wd, lo), wheels = [];
    if (!opts.player) {                                             // a parked car's wheels never turn, so all four are one tyre mesh and one rim mesh
      const wk = spec.style + '|' + spec.L.toFixed(3) + '|' + spec.W.toFixed(3) + '|' + wd + (lo ? '|lo' : '');
      let four = fourCache[wk];
      if (!four) {
        const at = (g, vc) => merge([[spec.xF, 1], [spec.xF, -1], [spec.xR, 1], [spec.xR, -1]].map(([x, side]) => ({ geo: g, vc, matrix: TRS(x, spec.r, side * spec.track / 2, 1, 1, 1, side < 0 ? Math.PI : 0) })));
        four = fourCache[wk] = { tire: at(wg.tire, false), rim: at(wg.rim, true) };
      }
      const tire = new THREE.Mesh(four.tire, sm.tire), rim = new THREE.Mesh(four.rim, sm.rim); tire.castShadow = true; group.add(tire, rim);
    } else for (const [x, front] of [[spec.xF, true], [spec.xR, false]]) for (const side of [-1, 1]) {
      const pivot = new THREE.Group(), spin = new THREE.Group(), inner = new THREE.Group();
      pivot.position.set(x, spec.r, side * spec.track / 2);
      const tire = new THREE.Mesh(wg.tire, sm.tire), rim = new THREE.Mesh(wg.rim, sm.rim);
      tire.castShadow = true;
      inner.add(tire, rim); if (side < 0) inner.rotation.y = Math.PI;
      spin.add(inner); pivot.add(spin); group.add(pivot);
      if (opts.player) { const c = new THREE.Mesh(wg.cal, sm.cal); c.position.set(-wg.rimR * 0.62, wg.rimR * 0.3, side * (wg.zf - 0.085)); c.rotation.z = -0.45; pivot.add(c); }
      wheels.push({ pivot, spin, front, side });
    }

    // plates
    const pg = new THREE.PlaneGeometry(0.5, 0.115); disposables.push(pg);
    const ptxt = opts.plate || 'PM24 PRK';
    for (const rear of [false, true]) {
      const t = TS.Tex.plate(ptxt, rear); disposables.push(t);
      const pm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }); disposables.push(pm);
      const p = new THREE.Mesh(pg, pm);
      if (rear) { p.position.set(-L / 2 - 0.009, S.ybR, 0); p.rotation.y = -Math.PI / 2; }
      else { p.position.set(L / 2 + 0.009, S.ybF, 0); p.rotation.y = Math.PI / 2; }
      chassis.add(p);
    }

    // soft contact shadow
    const bg = new THREE.PlaneGeometry(L + 0.7, spec.W + 0.6); disposables.push(bg);
    const blob = new THREE.Mesh(bg, sm.blob); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.014; blob.renderOrder = 2;
    group.add(blob);

    // real beams for the player's car after dark
    const beams = [];
    if (opts.player) for (const side of [-1, 1]) {
      const sl = new THREE.SpotLight(TS.C(0xfff1d6), 0, 46, 0.5, 0.7, 1.6);
      sl.position.set(L / 2 - 0.25, 0.68, side * W2 * 0.62); sl.target.position.set(L / 2 + 14, -0.6, side * W2 * 0.9);
      sl.visible = false; group.add(sl, sl.target); beams.push(sl);
    }
    // the driver's own car gets a steering wheel that turns, live instruments, a centre stack with a display, and an interior mirror
    let steerWheel = null, cabin = null;
    const cp = Cars.cockpit(spec, S, hand);
    if (opts.player) {
      const ct = cabinTextures(), x0 = cp.x0, xe = cp.xe, dashY = cp.dashY, zd = cp.eye[2];
      const own2 = (g) => { disposables.push(g); return g; };
      const mesh = (g, m, parent, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.receiveShadow = !m.isMeshBasicMaterial; o.castShadow = o.receiveShadow; parent.add(o); return o; };
      const rrect = (w, h, r) => { const s2 = new THREE.Shape(), a = w / 2, b = h / 2; s2.moveTo(-a + r, -b); s2.lineTo(a - r, -b); s2.quadraticCurveTo(a, -b, a, -b + r); s2.lineTo(a, b - r); s2.quadraticCurveTo(a, b, a - r, b); s2.lineTo(-a + r, b); s2.quadraticCurveTo(-a, b, -a, b - r); s2.lineTo(-a, -b + r); s2.quadraticCurveTo(-a, -b, -a + r, -b); return s2; };
      /* steering wheel: a padded rim on a moulded three-spoke centre. The wheel's plane is local Y-Z; the driver is at -X. */
      const col = new THREE.Group(); col.position.set(cp.wheel[0], cp.wheel[1], cp.wheel[2]); col.rotation.z = -0.36;      // the column runs forward and down, so the wheel faces the driver
      steerWheel = new THREE.Group(); col.add(steerWheel); chassis.add(col);
      const rimG = own2(new THREE.TorusGeometry(0.182, 0.0195, 14, 56)); rimG.rotateY(Math.PI / 2);
      mesh(rimG, sm.leather, steerWheel);
      const spider = new THREE.Shape(), PW = 5, RS = 0.174;
      for (let i = 0; i < 200; i++) {
        const th = i / 200 * Math.PI * 2, c = Math.cos(th), s2 = Math.sin(th);
        let acc = Math.pow(1 / Math.hypot(c / 0.08, s2 / 0.06), PW);                       // the hub, then a straight-sided arm for each spoke
        for (const [a, w] of [[-0.1, 0.03], [Math.PI + 0.1, 0.03], [-Math.PI / 2, 0.021]]) { const d = th - a; if (Math.cos(d) > 0.05) acc += Math.pow(Math.min(RS, w / Math.max(Math.abs(Math.sin(d)), 1e-3)), PW); }
        const r = Math.min(RS, Math.pow(acc, 1 / PW));
        i ? spider.lineTo(c * r, s2 * r) : spider.moveTo(c * r, s2 * r);
      }
      spider.closePath();
      const spG = own2(new THREE.ExtrudeGeometry(spider, { depth: 0.012, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.008, bevelSegments: 3 })); spG.rotateY(-Math.PI / 2); spG.translate(0.02, 0, 0);
      mesh(spG, sm.leather, steerWheel);
      const padG = own2(new THREE.SphereGeometry(1, 24, 16)); const pad = mesh(padG, sm.dash, steerWheel, -0.006); pad.scale.set(0.022, 0.05, 0.068);
      const badgeG = own2(new THREE.CylinderGeometry(0.015, 0.015, 0.004, 20)); badgeG.rotateZ(Math.PI / 2); mesh(badgeG, sm.alu, steerWheel, -0.0275);
      const btnG = own2(new THREE.BoxGeometry(0.004, 0.03, 0.04)), insG = own2(new THREE.BoxGeometry(0.004, 0.06, 0.02));
      for (const sd of [-1, 1]) mesh(btnG, sm.gloss, steerWheel, -0.009, -0.012, sd * 0.118);
      mesh(insG, sm.alu, steerWheel, -0.009, -0.112, 0);
      const stG = own2(new THREE.CylinderGeometry(0.008, 0.011, 0.17, 8)); stG.rotateX(Math.PI / 2);
      for (const sd of [-1, 1]) { const stalk = mesh(stG, sm.black, col, 0.075, 0.012, sd * 0.14); stalk.rotation.y = sd * 0.22; }
      /* instruments in their recess under the hood: a lit face and two needles that follow speed and revs */
      const cl = new THREE.Group(); cl.position.set(xe + 0.066, dashY + 0.026, zd); cl.rotation.y = -Math.PI / 2;
      const tilt = new THREE.Group(); tilt.rotation.x = -0.2; cl.add(tilt); chassis.add(cl);
      mesh(own2(new THREE.PlaneGeometry(0.35, 0.116)), sm.gauge, tilt);
      const nG = own2(new THREE.BoxGeometry(0.003, 0.043, 0.002)); nG.translate(0, 0.0165, 0);
      const capG = own2(new THREE.CircleGeometry(0.0075, 16));
      const needle = (x) => { mesh(capG, sm.gloss, tilt, x, -0.0055, 0.004); return mesh(nG, sm.needle, tilt, x, -0.0055, 0.003); };
      /* centre stack: a pod standing proud of the fascia, bright surround, display at the top, heater and radio below */
      const pod = new THREE.Group(), PW2 = 0.37, PH = 0.42;
      pod.position.set(xe - 0.1, dashY - 0.145, 0); pod.rotation.y = -Math.PI / 2 + 0.1 * hand;
      const face = new THREE.Group(); face.rotation.x = -0.25; pod.add(face); chassis.add(pod);
      const podG = own2(new THREE.ExtrudeGeometry(rrect(PW2, PH, 0.04), { depth: 0.2, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 6 })); podG.translate(0, 0, -0.206);
      mesh(podG, sm.dash, face);
      const ring = rrect(PW2, PH, 0.04); ring.holes.push(rrect(PW2 - 0.024, PH - 0.024, 0.03));
      mesh(own2(new THREE.ExtrudeGeometry(ring, { depth: 0.004, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 6 })), sm.alu, face, 0, 0, 0.001);
      mesh(own2(new THREE.PlaneGeometry(PW2 - 0.024, PH - 0.024)), sm.stack, face, 0, 0, 0.003);
      const sG = own2(new THREE.PlaneGeometry(0.24, 0.135)), sG2 = own2(new THREE.PlaneGeometry(0.24, 0.135));
      { const uv = sG2.attributes.uv; for (let i2 = 0; i2 < uv.count; i2++) uv.setX(i2, 1 - uv.getX(i2)); }       // the camera picture is mirrored, like every reversing camera
      const camMat = new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false }); disposables.push(camMat);
      const screenUI = mesh(sG, sm.screen, face, 0, 0.112, 0.0045), screenCam = mesh(sG2, camMat, face, 0, 0.112, 0.0045); screenCam.visible = false;
      cabin = { speed: needle(-0.1015), revs: needle(0.1015), screenUI, screenCam };
      // interior mirror: a rounded housing on a short stalk from the screen
      const hg = own2(new THREE.ExtrudeGeometry(rrect(0.236, 0.074, 0.024), { depth: 0.014, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.01, bevelSegments: 3, curveSegments: 6 })); hg.rotateY(-Math.PI / 2); hg.translate(0.034, 0, 0);
      const housing = mesh(hg, sm.black, chassis, cp.mirror[0], cp.mirror[1], 0); housing.rotation.y = Math.atan2(cp.eye[2], cp.mirror[0] - cp.eye[0]) / 2;      // half-way round to the driver, like the glass
      const stg = own2(new THREE.CylinderGeometry(0.009, 0.012, 0.09, 8)); stg.rotateZ(-0.9);
      mesh(stg, sm.black, chassis, cp.mirror[0] + 0.055, cp.mirror[1] + 0.032, 0);
    }
    const car = {
      group, chassis, body, wheels, spec, paint, lamps: own, shape: S, steerWheel, cockpit: cp, cabin,
      setPaint(hex) { color.set(hex); metal = finish(color); color.convertSRGBToLinear(); paint.color.copy(color); paintPlain.color.copy(color); paint.metalness = paintPlain.metalness = metal; },
      setLights(head, brake, rev) {
        if (!opts.player) return;
        own.head.emissiveIntensity = head ? 2.6 : 0.45;
        // below the top level the two beams become one down the middle: every light is paid for on every surface
        const one = !!TS.oneBeam;
        beams.forEach((b, i) => { b.visible = !!head && !(one && i); b.intensity = head ? (one ? 15 : 9) : 0; const z = one ? 0 : (i ? 1 : -1) * W2; b.position.z = z * 0.62; b.target.position.z = z * 0.9; b.angle = one ? 0.6 : 0.5; });
        own.tail.emissiveIntensity = brake ? 3.4 : head ? 0.9 : 0.22;
        own.rev.emissiveIntensity = rev ? 2.4 : 0;
        own.red.emissiveIntensity = brake ? 3 : 0.06;
      },
      dispose() { for (const d of disposables) d.dispose(); if (opts.player) { own.head.dispose(); own.tail.dispose(); own.rev.dispose(); own.red.dispose(); } }
    };
    return car;
  };
})();
