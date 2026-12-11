'use strict';
/* Parking Mania — ground height. Ramps, raised floors, lift pallets and pavements are surfaces the car
   can stand on; everything else stands on whatever surface is under its centre. Also hides the
   buildings that come between the camera and the car.                                           */
(function () {
  const U = TS.U, G = TS.Ground = {};
  G.list = [];             // surfaces in world space, rebuilt whenever a terrain object changes
  G.STEP = 0.08;           // a tyre rolls over a lip lower than this; anything taller stops it
  const FLAT = { x: 0, z: 0, y: 0, gx: 0, gz: 0 };
  G.FLAT = FLAT;

  /* height of a plane {x, z, y, gx, gz} at a point: y at (x, z), rising gx per metre in X and gz in Z */
  G.py = (pl, x, z) => pl.y + pl.gx * (x - pl.x) + pl.gz * (z - pl.z);
  G.isFlat = (pl) => pl.gx === 0 && pl.gz === 0;

  /* A surface is a rectangle l × w with heading h whose height runs from y0 at its back edge (local −X)
     to y1 at its front edge (local +X). `rel` surfaces (a pavement) sit that much above the ground under them. */
  function surface(it, s, base) {
    const h0 = U.rad(it.r || 0), c0 = Math.cos(h0), s0 = Math.sin(h0);
    const cx = it.x + (s.lx || 0) * c0 - (s.lz || 0) * s0, cz = it.z + (s.lx || 0) * s0 + (s.lz || 0) * c0;
    const h = h0 + U.rad(s.r || 0), c = Math.cos(h), sn = Math.sin(h);
    const y0 = s.rel ? s.y : s.y0, y1 = s.rel ? s.y : s.y1, ga = (y1 - y0) / s.l;
    const b = base || FLAT;
    const pl = { x: cx, z: cz, y: (y0 + y1) / 2 + G.py(b, cx, cz), gx: ga * c + b.gx, gz: ga * sn + b.gz };
    return {
      it, cx, cz, c, s: sn, hl: s.l / 2, hw: s.w / 2, pl, rel: !!s.rel, solid: s.solid !== false, label: s.label || 'Raised edge',
      poly: U.rectPoly(cx, cz, h, s.l, s.w), top: Math.max(G.py(pl, cx, cz) + Math.abs(ga) * s.l / 2, pl.y)
    };
  }
  const inside = (s, x, z) => { const dx = x - s.cx, dz = z - s.cz; return Math.abs(dx * s.c + dz * s.s) <= s.hl && Math.abs(-dx * s.s + dz * s.c) <= s.hw; };

  /* ground under a point: the highest surface there, or the yard at 0. absOnly ignores pavements. */
  G.sample = (x, z, out, absOnly) => {
    out = out || {}; out.y = 0; out.gx = 0; out.gz = 0; out.s = null;
    for (const s of G.list) {
      if (absOnly && s.rel) continue;
      if (!inside(s, x, z)) continue;
      const y = G.py(s.pl, x, z);
      if (!out.s || y > out.y) { out.y = y; out.gx = s.pl.gx; out.gz = s.pl.gz; out.s = s; }
    }
    return out;
  };
  const _s = {};
  G.at = (x, z) => G.list.length ? G.sample(x, z, _s).y : 0;

  /* rebuild from the scenario: solid ground first, then the surfaces that ride on it */
  G.rebuild = (items) => {
    const DEFS = TS.Scn.DEFS, rel = [];
    G.list = [];
    for (const it of items) {
      const d = DEFS[it.t]; if (!d || !d.surfaces) continue;
      for (const s of d.surfaces(it)) { if (s.rel) rel.push([it, s]); else G.list.push(surface(it, s)); }
    }
    const tmp = {};
    for (const [it, s] of rel) { G.sample(it.x, it.z, tmp, true); G.list.push(surface(it, s, { x: it.x, z: it.z, y: tmp.y, gx: tmp.gx, gz: tmp.gz })); }
  };

  /* How a car sits on the ground: each tyre rests on the highest point under its contact patch. The plane through
     the four gives the body height, pitch (nose up +) and roll (right side down +), and its world slope gx, gz. */
  G.pose = (x, z, h, spec, out) => {
    out = out || {};
    out.x = x; out.z = z;
    if (!G.list.length) { out.y = 0; out.a = out.b = out.gx = out.gz = out.pitch = out.roll = 0; return out; }
    const c = Math.cos(h), s = Math.sin(h), r = spec.r * 0.55, ht = spec.track / 2;
    const wheel = (lx, lz) => {
      let m = -1e9;
      for (let k = -1; k <= 1; k++) { const px = lx + k * r; m = Math.max(m, G.at(x + px * c - lz * s, z + px * s + lz * c)); }
      return m;
    };
    const fl = wheel(spec.xF, -ht), fr = wheel(spec.xF, ht), rl = wheel(spec.xR, -ht), rr = wheel(spec.xR, ht);
    const a = ((fl + fr) - (rl + rr)) / 2 / spec.wb, b = ((fr + rr) - (fl + rl)) / 2 / spec.track;
    out.y = (fl + fr + rl + rr) / 4 - a * (spec.xF + spec.xR) / 2;
    out.a = a; out.b = b; out.pitch = Math.atan(a); out.roll = -Math.atan(b);
    out.gx = a * c - b * s; out.gz = a * s + b * c;
    return out;
  };
  /* the same pitch and roll for any object lying on a plane with slope gx, gz */
  G.lean = (pl, h) => {
    const c = Math.cos(h), s = Math.sin(h);
    return [-Math.atan(-pl.gx * s + pl.gz * c), Math.atan(pl.gx * c + pl.gz * s)];      // [roll about local X, pitch about local Z]
  };

  /* ---------- buildings between the camera and the car are moved to a layer only the shadows see ---------- */
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  function segBox(a, b, x) {
    let t0 = 0, t1 = 1;
    const p = [a.x, a.y, a.z], d = [b.x - a.x, b.y - a.y, b.z - a.z], lo = [x[0], x[2], x[4]], hi = [x[1], x[3], x[5]];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (p[i] < lo[i] || p[i] > hi[i]) return false; continue; }
      let ta = (lo[i] - p[i]) / d[i], tb = (hi[i] - p[i]) / d[i];
      if (ta > tb) { const q = ta; ta = tb; tb = q; }
      if (ta > t0) t0 = ta; if (tb < t1) t1 = tb;
      if (t0 > t1) return false;
    }
    return true;
  }
  const setLayer = (m, hide) => { m.traverse(o => { if (o.isMesh) o.layers.set(hide ? 2 : 0); }); };
  /* eye is a world point, targets one or more world points that must stay in view; `keep` is never hidden.
     Pass no eye to show everything again. */
  const _t = [];
  G.occlude = (eye, targets, keep) => {
    const items = TS.Scn.data ? TS.Scn.data.items : [], list = !targets ? [] : Array.isArray(targets) ? targets : [targets];
    for (const it of items) {
      const v = it._v, occ = v && v.obj.userData.occ; if (!occ) continue;
      const on = !!eye && it !== keep;
      if (on) {
        v.obj.updateMatrixWorld(); _a.copy(eye); v.obj.worldToLocal(_a);
        for (let i = 0; i < list.length; i++) { _t[i] = _t[i] || new THREE.Vector3(); _t[i].copy(list[i]); v.obj.worldToLocal(_t[i]); }
      }
      for (const o of occ) {
        let hide = false;
        if (on) for (let i = 0; i < list.length && !hide; i++) hide = segBox(_a, _t[i], o.box);
        if (o.hidden !== hide) { o.hidden = hide; for (const m of o.meshes) setLayer(m, hide); }
      }
    }
  };
})();
