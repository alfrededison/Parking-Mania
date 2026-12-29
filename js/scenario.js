'use strict';
/* Parking Mania — scenario model: entity definitions, live 3D views, presets, save codes */
(function () {
  const U = TS.U, Pr = TS.Props, Scn = TS.Scn = {};
  const W = () => TS.World;

  const carFoot = (c) => { const s = TS.carSpec(c); return { l: s.L, w: s.W, ch: 0.17 }; };
  const DEFS = Scn.DEFS = {
    start: { label: 'Your car', foot: () => carFoot(Scn.data.player), fixed: true },
    target: { label: 'Target bay', foot: e => ({ l: e.l, w: e.w }), flat: true, tilt: true, fixed: true },
    car: { label: 'Parked car', foot: e => carFoot(e), solid: 'car', init: () => ({ style: 'hatch', color: TS.TRAFFIC_PAINTS[Math.floor(Math.random() * TS.TRAFFIC_PAINTS.length)] }) },
    cone: { label: 'Cone', foot: () => ({ l: 0.36, w: 0.36 }), solid: 'cone', pad: 0.28, tilt: true, make: Pr.cone },
    bollard: { label: 'Bollard', foot: () => ({ l: 0.22, w: 0.22 }), solid: 'hard', pad: 0.32, make: Pr.bollard },
    barrier: { label: 'Barrier', foot: () => ({ l: 1.5, w: 0.46 }), solid: 'hard', pad: 0.1, tilt: true, make: Pr.barrier, init: () => ({ c: 0 }) },
    wall: { label: 'Wall', foot: e => ({ l: e.len, w: 0.26 }), solid: 'hard', pad: 0.22, tilt: true, make: Pr.wall, init: () => ({ len: 4 }) },
    kerb: {
      label: 'Kerb / pavement', short: 'Kerb', foot: e => ({ l: e.len, w: e.dep }), solid: 'kerb', pad: 0.18, tilt: true, make: Pr.kerb, init: () => ({ len: 6, dep: 0.3 }),
      surfaces: e => [{ l: e.len, w: e.dep, y: 0.14, rel: true, solid: false }]           // what stands on a pavement stands on top of it
    },
    pillar: { label: 'Pillar', foot: () => ({ l: 0.62, w: 0.62 }), solid: 'hard', pad: 0.15, make: Pr.pillar },
    planter: { label: 'Planter', foot: () => ({ l: 1, w: 1 }), solid: 'hard', make: Pr.planter },
    bays: {
      label: 'Bay markings', short: 'Bays', flat: true, tilt: true, make: Pr.bays, init: () => ({ n: 5, w: 2.5, l: 5, ang: 90 }),
      foot: e => { const G = Pr.bayGeom(e); return { l: G.n * G.p + Math.abs(G.dx), w: G.d }; }
    },
    stop: { label: 'Wheel stop', foot: () => ({ l: 1.7, w: 0.15 }), solid: 'stop', pad: 0.2, tilt: true, make: Pr.stop },
    moto: { label: 'Motorbike', foot: () => ({ l: 1.85, w: 0.7 }), solid: 'hard', pad: 0.1, tilt: true, make: Pr.moto, init: () => ({ c: Math.floor(Math.random() * 6) }) },
    tree: { label: 'Tree', foot: () => ({ l: 0.5, w: 0.5 }), solid: 'hard', pad: 0.45, make: Pr.tree, init: () => ({ k: 0, v: Math.floor(Math.random() * 3) }) },
    house: { label: 'House', foot: e => ({ l: e.len, w: e.dep }), solid: 'hard', make: Pr.house, init: () => ({ len: 5, dep: 8, fl: 3, c: Math.floor(Math.random() * 8), sh: 0 }) },
    gate: { label: 'Gate and fence', short: 'Gate', foot: e => ({ l: e.len, w: e.sl ? 0.8 : e.w + 0.1 }), solid: 'hard', make: Pr.gate, init: () => ({ len: 10, w: 3, sl: 0 }) },
    ramp: {
      label: 'Ramp / platform', short: 'Ramp', foot: e => ({ l: e.l, w: e.w }), flat: true, terrain: true, make: Pr.ramp, init: () => ({ l: 10, w: 4.4, h0: 0, h1: 1.2, m: 1 }),
      surfaces: e => [{ l: e.l, w: e.w, y0: e.h0, y1: e.h1, label: e.h0 === e.h1 ? 'Raised floor' : 'Ramp' }]
    },
    garage: {
      label: 'Garage in a house', short: 'Garage', foot: e => ({ l: e.rl + e.l + 0.2, w: e.w + 0.4 }), flat: true, terrain: true, make: Pr.garage,
      init: () => ({ w: 3, l: 6.2, fh: 0.35, rl: 1.8, hd: 2.3, fl: 2, c: Math.floor(Math.random() * 8) }),
      surfaces: e => {
        const G = Pr.garageGeom(e), out = [{ lx: (G.xr + G.Lt / 2) / 2, l: G.Lt / 2 - G.xr, w: G.hw * 2, y0: e.fh, y1: e.fh, label: 'Raised floor' }];
        if (e.rl > 0.05 && e.fh > 0.005) out.push({ lx: G.x0 + e.rl / 2, l: e.rl, w: e.w, y0: 0, y1: e.fh, label: 'Ramp' });
        return out;
      },
      solids: e => {
        const G = Pr.garageGeom(e), roomL = G.Lt / 2 - G.xr, cx = (G.xr + G.Lt / 2) / 2, hw = G.hw, top = G.top + 0.3;
        return [{
          kind: 'hard', label: 'Wall', parts: [P(rect(cx, -hw + 0.1, roomL, 0.2), 0, top), P(rect(cx, hw - 0.1, roomL, 0.2), 0, top), P(rect(G.Lt / 2 - 0.1, 0, 0.2, hw * 2), 0, top),
            P(rect(G.xr + 0.12, 0, 0.24, hw * 2), G.top, top), P(rect(cx, 0, roomL, hw * 2), G.top, G.top + 0.2)]
        }];
      }
    },
    lift: {
      label: 'Two-tier stacker', short: 'Stacker', foot: e => ({ l: e.n * e.sw + 0.3, w: e.l }), terrain: true, make: Pr.lift,
      init: () => ({ n: 4, sw: 2.55, l: 5.4, up: '1111', s: 1 + Math.floor(Math.random() * 9000) }),
      surfaces: e => Pr.liftSlots(e).map(sl => ({ lx: sl.cx, l: e.sw - 0.2, w: e.l - 0.3, y0: Pr.LIFT.pallet, y1: Pr.LIFT.pallet, solid: false })),
      solids: e => {
        const L = Pr.LIFT, half = e.n * e.sw / 2, frame = [], stops = [], cars = [];
        for (let b = 0; b <= e.n; b++) {
          const x = b * e.sw - half;
          frame.push(P(rect(x, -e.l / 2 + 0.1, L.post, L.post), 0, 2.65));
          if (Pr.liftFrontPost(e, b)) frame.push(P(rect(x, e.l / 2 - 0.1, L.post, L.post), 0, 2.65));
        }
        for (const sl of Pr.liftSlots(e)) {
          frame.push(P(rect(sl.cx, 0, e.sw - 0.14, e.l - 0.25), L.deck - 0.03, L.deck + 0.14));
          stops.push(P(rect(sl.cx, -e.l / 2 + L.stop, e.sw - 0.7, 0.14), L.pallet, L.pallet + 0.1));
          if (!sl.up) continue;
          for (const p of TS.Cars.parts(TS.carSpec({ style: sl.style }))) {
            if (p.name === 'wheel') continue;
            cars.push(P(p.poly.map(q => U.toWorld(sl.cx, 0, sl.face * Math.PI / 2, q[0], q[1])), p.y0 + L.deck + 0.03, p.y1 + L.deck + 0.03, p.name));
          }
        }
        const out = [{ kind: 'hard', label: 'Stacker', parts: frame }, { kind: 'stop', label: 'Wheel stop', parts: stops }];
        if (cars.length) out.push({ kind: 'hard', label: 'Parked car', parts: cars });
        return out;
      }
    }
  };
  Scn.PALETTE = ['car', 'cone', 'bollard', 'barrier', 'wall', 'kerb', 'pillar', 'planter', 'bays', 'stop', 'moto', 'tree', 'house', 'gate', 'ramp', 'garage', 'lift'];

  Scn.data = null;
  Scn.root = null;
  Scn.playerCar = null;
  const view = (it) => it._v;
  const setView = (it, v) => Object.defineProperty(it, '_v', { value: v, writable: true, enumerable: false, configurable: true });

  Scn.foot = (it) => DEFS[it.t].foot(it);
  const specOf = (it) => TS.carSpec(it.t === 'start' ? Scn.data.player : it);
  /* plan outline: the real body edge for cars, a padded box when picking */
  Scn.poly = (it, pad) => {
    const f = Scn.foot(it), p = pad || 0, h = U.rad(it.r || 0);
    if (!p && (it.t === 'car' || it.t === 'start')) return TS.Cars.outline(specOf(it)).map(q => U.toWorld(it.x, it.z, h, q[0], q[1]));
    return U.rectPoly(it.x, it.z, h, f.l + p * 2, f.w + p * 2, 0);
  };
  /* What an object is made of, for contact: convex plan shapes, each with the height band it fills.
     A mirror passes over a kerb, a bumper passes over a kerb too, but a tyre does not.            */
  const K12 = 1 / Math.cos(Math.PI / 12);
  const circ = (r) => { const p = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; p.push([Math.cos(a) * r * K12, Math.sin(a) * r * K12]); } return p; };
  const box = (l, w) => [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]];
  const rect = (x, z, l, w) => box(l, w).map(p => [p[0] + x, p[1] + z]);
  const P = (poly, y0, y1, name) => ({ poly, y0, y1, name });
  Scn.localParts = (it) => {
    switch (it.t) {
      case 'start': case 'car': return TS.Cars.parts(specOf(it));
      case 'cone': return [P(box(0.36, 0.36), 0, 0.036), P(circ(0.115), 0.036, 0.36), P(circ(0.06), 0.36, 0.52)];
      case 'bollard': return [P(circ(0.12), 0, 0.04), P(circ(0.073), 0.04, 1.07)];
      case 'barrier': return [P(box(1.5, 0.49), 0, 0.15), P(box(1.5, 0.4), 0.15, 0.34), P(box(1.5, 0.26), 0.34, 0.84)];
      case 'wall': return [P(box(it.len, 0.2), 0, 1.05), P(box(it.len + 0.04, 0.26), 1.05, 1.12)];
      case 'kerb': return [P(box(it.len, it.dep), 0, 0.14)];
      case 'pillar': return [P(box(0.62, 0.62), 0, 1.1), P(box(0.6, 0.6), 1.1, 2.4)];
      case 'planter': return [P(box(1, 1), 0, 0.5)];
      case 'stop': return [P(box(1.7, 0.15), 0, 0.1)];
      case 'moto': return [P(box(1.85, 0.4), 0, 0.95), P(rect(0.5, 0, 0.14, 0.72), 0.95, 1.12)];
      case 'tree': return [P(circ(0.2), 0, 4)];
      case 'house': return [P(box(it.len, it.dep), -5, Pr.houseTop(it) + 1)];
      case 'gate': {
        const G = Pr.gateGeom(it), out = [];
        for (const sd of [-1, 1]) {
          out.push(P(rect(sd * G.px, 0, 0.4, 0.4), 0, 2.6));
          if (G.seg > 0.05) out.push(P(rect(sd * G.segC, 0, G.seg, 0.24), 0, 1.85));
          if (!it.sl) out.push(P(rect(sd * (G.hw - 0.05), -G.hw / 2, 0.08, G.hw - 0.04), 0.05, 1.9));
        }
        if (it.sl) out.push(P(rect(G.hw + it.w / 2 + 0.1, -0.3, it.w, 0.08), 0.05, 1.9));
        return out;
      }
    }
    return [];
  };
  /* what an object is made of, grouped by how contact with it counts: [{kind, label, parts}] in local space */
  Scn.solids = (it) => {
    const d = DEFS[it.t];
    if (d.solids) return d.solids(it);
    if (!d.solid) return [];
    return [{ kind: d.solid, label: d.short || d.label, parts: Scn.localParts(it) }];
  };
  function worldParts(it, parts, wheels, out) {
    const h = U.rad(it.r || 0);
    for (const p of parts) {
      if (p.name === 'wheel') { if (wheels) { const c = U.toWorld(it.x, it.z, h, p.cx, p.cz); out.push({ poly: U.rectPoly(c[0], c[1], h, p.hl * 2, p.hw * 2), y0: p.y0, y1: p.y1, name: p.name }); } continue; }
      out.push({ poly: p.poly.map(q => U.toWorld(it.x, it.z, h, q[0], q[1])), y0: p.y0, y1: p.y1, name: p.name });
    }
    return out;
  }
  Scn.parts = (it, wheels) => {
    const out = [];
    if (it.t === 'start' || it.t === 'car') return worldParts(it, Scn.localParts(it), wheels, out);
    for (const s of Scn.solids(it)) worldParts(it, s.parts, wheels, out);
    return out;
  };
  Scn.solidsWorld = (it) => Scn.solids(it).map(s => ({ kind: s.kind, label: s.label, parts: worldParts(it, s.parts, false, []) }));
  /* the ground plane an object stands on, {x, z, y, gx, gz}: terrain is laid on the yard itself,
     cars rest on their four tyres, and the rest either lies on the slope (tilt) or stands upright on it */
  const _g = {};
  Scn.plane = (it) => {
    const d = DEFS[it.t], G = TS.Ground;
    if (d.terrain || !G.list.length) return { x: it.x, z: it.z, y: 0, gx: 0, gz: 0 };
    if (it.t === 'car' || it.t === 'start') { const p = G.pose(it.x, it.z, U.rad(it.r || 0), specOf(it), _g); return { x: it.x, z: it.z, y: p.y, gx: p.gx, gz: p.gz }; }
    G.sample(it.x, it.z, _g, it.t === 'kerb');
    return { x: it.x, z: it.z, y: _g.y, gx: d.tilt ? _g.gx : 0, gz: d.tilt ? _g.gz : 0 };
  };
  Scn.partsHit = (A, B) => {
    for (const a of A) for (const b of B) { if (a.y1 <= b.y0 || b.y1 <= a.y0) continue; if (U.sat(a.poly, b.poly)) return true; }
    return false;
  };
  Scn.find = (t) => Scn.data.items.find(i => i.t === t);

  function build(it) {
    const d = DEFS[it.t];
    let obj, car = null;
    if (it.t === 'start') {
      car = TS.Cars.build(Scn.data.player, { player: true, plate: 'PM24 PRK' });
      obj = car.group; Scn.playerCar = car;
      car.setLights(W().timeDef.head, false, false);
    } else if (it.t === 'car') {
      car = TS.Cars.build(it, { plate: it.p }); obj = car.group;
    } else if (it.t === 'target') obj = Pr.target(it);
    else obj = d.make(it);
    setView(it, { obj, car });
    Scn.root.add(obj);
    Scn.sync(it);
  }
  function unbuild(it) {
    const v = view(it); if (!v) return;
    Scn.root.remove(v.obj);
    if (v.car) v.car.dispose(); else Pr.dispose(v.obj);
    setView(it, null);
  }
  /* moving a ramp moves everything standing on it */
  Scn.sync = (it) => {
    if (DEFS[it.t].surfaces) { TS.Ground.rebuild(Scn.data.items); if (!Scn.loading) for (const o of Scn.data.items) if (o !== it) place(o); }
    place(it);
  };
  function place(it) {
    const v = view(it); if (!v) return;
    const pl = Scn.plane(it), h = U.rad(it.r || 0), ln = TS.Ground.lean(pl, h);
    v.obj.position.set(it.x, pl.y, it.z); v.obj.rotation.order = 'YZX'; v.obj.rotation.set(ln[0], -h, ln[1]);
    if (v.car) { v.car.chassis.rotation.set(0, 0, 0); v.car.chassis.position.y = 0; for (const w of v.car.wheels) w.pivot.rotation.y = 0; }
    if (it.t === 'cone') { const tip = v.obj.userData.tip; tip.rotation.set(0, 0, 0); tip.position.set(0, 0, 0); }
    if (it.t === 'target') v.obj.userData.beacon.visible = true;
    W().dirtyShadow = true;
  }
  Scn.rebuild = (it) => { unbuild(it); build(it); };
  Scn.rebuildPlayer = () => Scn.rebuild(Scn.find('start'));
  Scn.add = (it) => { Scn.data.items.push(it); build(it); return it; };
  Scn.remove = (it) => {
    const i = Scn.data.items.indexOf(it); if (i < 0) return;
    Scn.data.items.splice(i, 1); unbuild(it); W().dirtyShadow = true;
    if (DEFS[it.t].surfaces) { TS.Ground.rebuild(Scn.data.items); for (const o of Scn.data.items) place(o); }
  };
  Scn.viewOf = view;

  Scn.newItem = (t, x, z) => {
    const d = DEFS[t], it = Object.assign({ t, x, z, r: 0 }, d.init ? d.init() : {});
    if (t === 'car') it.p = TS.Cars.plateText(Math.random);
    return it;
  };

  /* accept anything; return a clean scenario */
  Scn.sanitize = (raw) => {
    const num = (v, d, a, b) => { v = +v; return isFinite(v) ? U.clamp(v, a, b) : d; };
    const d = { name: String(raw && raw.name || 'Untitled yard').slice(0, 48), time: raw && TS.own(TS.World.TIMES, raw.time) ? raw.time : 'day', weather: raw && raw.weather === 'rain' ? 'rain' : 'dry', player: {}, items: [] };
    const p = raw && raw.player || {};
    d.player.style = TS.own(TS.STYLES, p.style) ? p.style : 'sedan';
    const st = TS.STYLES[d.player.style];
    d.player.L = num(p.L, st.L, st.L * 0.86, st.L * 1.14); d.player.W = num(p.W, st.W, st.W * 0.93, st.W * 1.07);
    d.player.color = /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : TS.PAINTS[0].c;
    let hasS = false, hasT = false;
    for (const r of (raw && Array.isArray(raw.items) ? raw.items : []).slice(0, 400)) {
      if (!r || !Object.prototype.hasOwnProperty.call(DEFS, r.t)) continue;
      if (r.t === 'start') { if (hasS) continue; hasS = true; }
      if (r.t === 'target') { if (hasT) continue; hasT = true; }
      const it = { t: r.t, x: num(r.x, 0, -40, 40), z: num(r.z, 0, -30, 30), r: num(r.r, 0, -720, 720) };
      if (r.t === 'target') { it.w = num(r.w, 2.5, 1.6, 6); it.l = num(r.l, 5, 2.5, 12); if (r.dir) it.dir = 1; }      // dir: the car's nose must point the way the bay does
      if (r.t === 'car') {
        it.style = TS.own(TS.STYLES, r.style) ? r.style : 'hatch'; it.color = /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : '#a5aab0';
        it.p = String(r.p || TS.Cars.plateText(Math.random)).slice(0, 9);
      }
      if (r.t === 'barrier') it.c = r.c ? 1 : 0;
      if (r.t === 'wall') it.len = num(r.len, 4, 0.6, 30);
      if (r.t === 'kerb') { it.len = num(r.len, 6, 0.6, 60); it.dep = num(r.dep, 0.3, 0.2, 8); }
      if (r.t === 'stop') { /* fixed size */ }
      if (r.t === 'moto') it.c = Math.round(num(r.c, 0, 0, 5));
      if (r.t === 'tree') { it.k = r.k ? 1 : 0; it.v = Math.round(num(r.v, 0, 0, 2)); }
      if (r.t === 'house') { it.len = num(r.len, 5, 3, 14); it.dep = num(r.dep, 8, 3, 14); it.fl = Math.round(num(r.fl, 3, 1, 6)); it.c = Math.round(num(r.c, 0, 0, 7)); it.sh = Math.round(num(r.sh, 0, 0, 8)); }
      if (r.t === 'gate') { it.w = num(r.w, 3, 2, 5); it.len = num(r.len, 10, it.w + 0.8, 30); it.sl = r.sl ? 1 : 0; }
      if (r.t === 'ramp') { it.l = num(r.l, 10, 1.5, 60); it.w = num(r.w, 4.4, 1.5, 30); it.h0 = num(r.h0, 0, 0, 6); it.h1 = num(r.h1, 1.2, 0, 6); it.m = r.m ? 1 : 0; }
      if (r.t === 'garage') {
        it.w = num(r.w, 3, 2.4, 5); it.l = num(r.l, 6.2, 4, 9); it.fh = num(r.fh, 0.35, 0, 0.8); it.rl = num(r.rl, 1.8, 0, 4);
        it.hd = num(r.hd, 2.3, 1.9, 3); it.fl = Math.round(num(r.fl, 2, 0, 4)); it.c = Math.round(num(r.c, 0, 0, 7));
      }
      if (r.t === 'lift') {
        it.n = Math.round(num(r.n, 4, 1, 8)); it.sw = num(r.sw, 2.55, 2.2, 3.2); it.l = num(r.l, 5.4, 4.6, 6.4);
        it.up = String(r.up || '').replace(/[^01]/g, '').slice(0, it.n).padEnd(it.n, '0'); it.s = Math.round(num(r.s, 1, 1, 9999));
      }
      if (r.t === 'bays') {
        it.n = Math.round(num(r.n, 5, 1, 20)); it.w = num(r.w, 2.5, 1.6, 9); it.l = num(r.l, 5, 1.8, 9); it.ang = num(r.ang, 90, 30, 90);
        if (r.num === false) it.num = false; if (r.yellow) it.yellow = true; if (r.first) it.first = Math.round(num(r.first, 1, 0, 999));
      }
      d.items.push(it);
    }
    if (!hasS) d.items.unshift({ t: 'start', x: -8, z: 4, r: 0 });
    if (!hasT) d.items.push({ t: 'target', x: 6, z: -4, r: 90, w: 2.6, l: 5.2 });
    return d;
  };

  Scn.load = (raw) => {
    if (!Scn.root) { Scn.root = new THREE.Group(); W().scene.add(Scn.root); }
    if (Scn.data) for (const it of Scn.data.items) unbuild(it);
    Scn.data = Scn.sanitize(raw);
    W().weather = Scn.data.weather; W().setTime(Scn.data.time);
    TS.Ground.rebuild(Scn.data.items);                 // lay the ground first so everything is built standing on it
    Scn.loading = true;
    try { for (const it of Scn.data.items) build(it); } finally { Scn.loading = false; }
    W().dirtyShadow = true;
  };
  Scn.serialize = () => JSON.parse(JSON.stringify(Scn.data));

  /* compact share code */
  Scn.toCode = () => {
    const d = Scn.serialize();
    for (const it of d.items) { it.x = +it.x.toFixed(2); it.z = +it.z.toFixed(2); it.r = +(+it.r).toFixed(1); }
    return 'TS1.' + btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/=+$/, '');
  };
  Scn.fromCode = (code) => {
    const m = String(code).trim().match(/^TS1\.([A-Za-z0-9+/]+)$/);
    if (!m) throw new Error('That is not a Parking Mania code. Codes start with "TS1."');
    return JSON.parse(decodeURIComponent(escape(atob(m[1]))));
  };

  /* ---------- presets ---------- */
  function rowCars(items, bay, skip, rand, opts) {
    opts = opts || {};
    const G = Pr.bayGeom(bay), r0 = U.rad(bay.r || 0);
    for (let i = 0; i < G.n; i++) {
      if (skip.includes(i)) continue;
      const style = (opts.styles || ['hatch', 'hatch', 'sedan', 'suv', 'city', 'sedan', 'suv', 'hatch'])[Math.floor(rand() * 8) % (opts.styles ? opts.styles.length : 8)];
      const noseIn = rand() > (opts.noseOut == null ? 0.35 : opts.noseOut);
      const along = (rand() - 0.5) * 0.3, side = (rand() - 0.5) * 0.24;
      const lx = (i + 0.5 - G.n / 2) * G.p + side + along * Math.cos(G.ang), lz = along * Math.sin(G.ang);
      const [x, z] = U.toWorld(bay.x, bay.z, r0, lx, lz);
      const heading = U.deg(r0 + G.ang) + (noseIn ? 180 : 0) + (rand() - 0.5) * 3.5;
      items.push({ t: 'car', x, z, r: heading, style, color: TS.TRAFFIC_PAINTS[Math.floor(rand() * TS.TRAFFIC_PAINTS.length)], p: TS.Cars.plateText(rand) });
    }
  }
  /* a row of town houses filling a street front from a to b along X (axis 'x') or Z (axis 'z') */
  function houseRow(items, axis, a, b, at, r, dep, rand, o) {
    o = o || {};
    const span = b - a, n = Math.max(1, Math.round(span / (o.len || 4.8))), parts = [];
    let tot = 0; for (let i = 0; i < n; i++) { const v = 0.8 + rand() * 0.4; parts.push(v); tot += v; }
    let p = a;
    for (const v of parts) {
      const len = v / tot * span, c = p + len / 2; p += len;
      items.push({
        t: 'house', x: axis === 'x' ? c : at, z: axis === 'x' ? at : c, r, len: +len.toFixed(2), dep,
        fl: (o.minF || 2) + Math.floor(rand() * ((o.maxF || 4) - (o.minF || 2) + 1)), c: Math.floor(rand() * 8), sh: rand() < (o.shops || 0) ? 1 + Math.floor(rand() * 8) : 0
      });
    }
  }
  const paint = (rand) => TS.TRAFFIC_PAINTS[Math.floor(rand() * TS.TRAFFIC_PAINTS.length)];
  // no two trees alike: the shape and the turn come from where it stands
  const tree = (x, z, k) => ({ t: 'tree', x, z, r: Math.abs(Math.round(x * 37 + z * 11)) % 360, k, v: Math.abs(Math.round(x * 3 + z * 7)) % 3 });
  const parked = (rand, x, z, r, style) => ({ t: 'car', x, z, r: r + (rand() - 0.5) * 2.5, style, color: paint(rand), p: TS.Cars.plateText(rand) });
  const PRESETS = Scn.PRESETS = [
    {
      id: 'reverse-bay', name: 'Reverse into a bay', note: 'One free space in a full row. Swing wide, then back in between two cars.',
      make() {
        const rand = U.rng(101), items = [];
        const a = { t: 'bays', x: 0, z: -9.5, r: 0, n: 9, w: 2.5, l: 5, ang: 90 }, b = { t: 'bays', x: 0, z: 2, r: 180, n: 9, w: 2.5, l: 5, ang: 90, first: 10 };
        items.push({ t: 'start', x: -12, z: -3.75, r: 0 }, a, b);
        rowCars(items, a, [4, 7], rand); rowCars(items, b, [1, 2, 6], rand);
        items.push({ t: 'target', x: 0, z: -9.5, r: 90, w: 2.5, l: 5 });
        for (const x of [-12.2, 12.2]) { items.push({ t: 'planter', x, z: -9.5, r: 0 }, { t: 'bollard', x, z: -6.8, r: 0 }, { t: 'planter', x, z: 2, r: 0 }); }
        return { name: this.name, time: 'dusk', weather: 'rain', player: { style: 'sedan', color: '#b3161d' }, items };
      }
    },
    {
      id: 'parallel', name: 'Parallel park at the kerb', note: 'A gap about one and a half car lengths long. Pull alongside the front car and reverse in.',
      make() {
        const rand = U.rng(202), items = [];
        items.push({ t: 'start', x: -14, z: -3.3, r: 0 });
        items.push({ t: 'kerb', x: 0, z: -8.6, r: 0, len: 46, dep: 2.4 }, { t: 'kerb', x: 0, z: 1.4, r: 0, len: 46, dep: 0.3 });
        items.push({ t: 'bays', x: 0, z: -6.3, r: 0, n: 7, w: 6.4, l: 2.2, ang: 90, num: false });
        const cars = [[-18.8, 'suv'], [-12.6, 'hatch'], [-6.1, 'sedan'], [6.0, 'suv'], [12.9, 'city'], [19.0, 'sedan']];
        for (const [x, style] of cars) items.push({ t: 'car', x, z: -6.3 + (rand() - 0.5) * 0.16, r: (rand() - 0.5) * 2.5, style, color: TS.TRAFFIC_PAINTS[Math.floor(rand() * TS.TRAFFIC_PAINTS.length)], p: TS.Cars.plateText(rand) });
        items.push({ t: 'target', x: -0.05, z: -6.3, r: 0, w: 2.2, l: 6.6 });
        for (const x of [-16, -3, 10, 21]) items.push({ t: 'planter', x, z: -9, r: 0 });
        for (const x of [-9.5, 3.4, 16.4]) items.push({ t: 'bollard', x, z: -7.75, r: 0 });
        return { name: this.name, time: 'dusk', player: { style: 'hatch', color: '#17479e' }, items };
      }
    },
    {
      id: 'angled', name: 'Angled bays, nose in', note: 'Sixty-degree bays. Easy to enter, easy to end up crooked.',
      make() {
        const rand = U.rng(303), items = [];
        const a = { t: 'bays', x: 0, z: -9, r: 0, n: 8, w: 2.6, l: 5.2, ang: 60 };
        items.push({ t: 'start', x: 15, z: -3.2, r: 180 }, a);
        rowCars(items, a, [3, 6], rand, { noseOut: 0 });
        items.push({ t: 'target', x: -1.5, z: -9, r: 60, w: 2.6, l: 5.2 });
        items.push({ t: 'wall', x: -6, z: 0.6, r: 0, len: 12 }, { t: 'wall', x: 6.2, z: 0.6, r: 0, len: 12 });
        for (const x of [-13.5, 13.5]) items.push({ t: 'planter', x, z: -9, r: 0 });
        return { name: this.name, time: 'day', player: { style: 'suv', color: '#e9e9e4' }, items };
      }
    },
    {
      id: 'garage', name: 'Multi-storey squeeze', note: 'Narrow bays, concrete pillars and a wall behind you. Mind the corners.',
      make() {
        const rand = U.rng(404), items = [];
        const a = { t: 'bays', x: 0, z: -9.5, r: 0, n: 9, w: 2.4, l: 4.9, ang: 90, yellow: true };
        items.push({ t: 'start', x: 10.5, z: -3.6, r: 180 }, a);
        rowCars(items, a, [3, 6], rand, { styles: ['hatch', 'city', 'sedan', 'suv'] });
        items.push({ t: 'target', x: -2.4, z: -9.5, r: 90, w: 2.4, l: 4.9 });
        for (const x of [-10.8, -3.6, 3.6, 10.8]) items.push({ t: 'pillar', x, z: -6.5, r: 0 });      // at the mouth of the bays, clear of the cars in them
        for (const x of [-8.4, 0, 8.4]) items.push({ t: 'wall', x, z: -12.2, r: 0, len: 8.4 }, { t: 'wall', x, z: -0.3, r: 0, len: 8.4 });
        items.push({ t: 'wall', x: -12.7, z: -6.25, r: 90, len: 12 });
        items.push({ t: 'pillar', x: -3.6, z: -0.75, r: 0 }, { t: 'pillar', x: 3.6, z: -0.75, r: 0 });
        return { name: this.name, time: 'night', weather: 'rain', player: { style: 'hatch', color: '#e8b10c' }, items };
      }
    },
    {
      id: 'cones', name: 'Driving-test cone box', note: 'Slalom through the cones, then reverse into the coned box without touching one.',
      make() {
        const items = [{ t: 'start', x: -20, z: 5, r: 0 }];
        [-13, -7, -1, 5].forEach((x, i) => items.push({ t: 'cone', x, z: 5 + (i % 2 ? 1.1 : -1.1), r: 0 }));
        const bx = 13, bz = -5, w = 2.7, l = 5.6;
        for (const dz of [-l / 2, -l / 6, l / 6, l / 2]) for (const dx of [-w / 2 - 0.2, w / 2 + 0.2]) items.push({ t: 'cone', x: bx + dx, z: bz + dz, r: 0 });
        items.push({ t: 'cone', x: bx, z: bz - l / 2 - 0.25, r: 0 });
        items.push({ t: 'barrier', x: bx - 0.8, z: bz - l / 2 - 1.2, r: 0, c: 0 }, { t: 'barrier', x: bx + 0.8, z: bz - l / 2 - 1.2, r: 0, c: 1 });
        items.push({ t: 'target', x: bx, z: bz, r: 90, w, l });
        return { name: this.name, time: 'day', player: { style: 'city', color: '#c9520f' }, items };
      }
    },
    {
      id: 'roof-deck', name: 'Ramps to the roof deck', note: 'Two steep walled ramps with a cramped landing between them. Turn round on the landing, climb again, then reverse into the last free bay on the roof. Stop on a ramp and the car rolls back.',
      make() {
        const rand = U.rng(505), items = [{ t: 'start', x: -22, z: 4, r: 0 }];
        // first ramp up along +x to a landing 3.2 m up, the second back along -x to a roof deck 5.6 m up
        items.push({ t: 'ramp', x: 10, z: 4, r: 0, l: 20, w: 3.6, h0: 0, h1: 3.2, m: 1 }, { t: 'ramp', x: 24, z: 1.9, r: 0, l: 8, w: 9, h0: 3.2, h1: 3.2, m: 1 });
        items.push({ t: 'ramp', x: 12, z: -0.2, r: 0, l: 16, w: 3.6, h0: 5.6, h1: 3.2, m: 1 }, { t: 'ramp', x: -5.5, z: -4.5, r: 0, l: 19, w: 12.2, h0: 5.6, h1: 5.6, m: 1 });
        // walls just inside every drop
        for (const z of [2.33, 5.67]) items.push({ t: 'wall', x: 10, z, r: 0, len: 20 });
        for (const z of [-1.87, 1.47]) items.push({ t: 'wall', x: 12, z, r: 0, len: 16 });
        items.push({ t: 'wall', x: 27.87, z: 1.9, r: 90, len: 9 }, { t: 'wall', x: 24, z: -2.47, r: 0, len: 8 }, { t: 'wall', x: 24, z: 6.27, r: 0, len: 8 });
        for (const [z, len] of [[-2.17, 0.6], [1.9, 0.86], [5.97, 0.6]]) items.push({ t: 'wall', x: 20.13, z, r: 90, len });
        items.push({ t: 'wall', x: -5.5, z: 1.47, r: 0, len: 19 }, { t: 'wall', x: -5.5, z: -10.47, r: 0, len: 19 }, { t: 'wall', x: -14.87, z: -4.5, r: 90, len: 12 }, { t: 'wall', x: 3.87, z: -6.3, r: 90, len: 8.5 });
        // a full row on the roof, bar one
        const a = { t: 'bays', x: -4.5, z: -7.6, r: 0, n: 5, w: 2.5, l: 5, ang: 90 };
        items.push(a); rowCars(items, a, [2], rand);
        items.push({ t: 'target', x: -4.5, z: -7.6, r: 90, w: 2.5, l: 5 });
        houseRow(items, 'x', -36, 36, 15, 180, 7, rand, { minF: 2, maxF: 3, shops: 0.2 });
        for (const [x, z] of [[-26, 9], [-14, 9.5], [-2, 9], [10, 9.5], [22, 9.5], [33, 3], [33, -6], [-18, -14], [-6, -15], [8, -8], [16, -7], [26, -9]]) items.push(tree(x, z, 0));
        return { name: this.name, time: 'day', player: { style: 'sedan', color: '#b3161d' }, items };
      }
    },
    {
      id: 'hill-street', name: 'Hill street, parallel park', note: 'A 10% street lined with villas. Pull up past the gap, then reverse downhill into it. The car runs back on its own, so keep a foot on the brake.',
      make() {
        const rand = U.rng(606), items = [{ t: 'start', x: -30, z: 1.6, r: 0 }];
        items.push({ t: 'ramp', x: 0, z: -3, r: 0, l: 40, w: 18, h0: 0, h1: 4, m: 0 }, { t: 'ramp', x: 28, z: -3, r: 0, l: 16, w: 18, h0: 4, h1: 4, m: 0 });
        for (const [x, len] of [[-28, 16], [0, 40], [28, 16]]) {
          items.push({ t: 'kerb', x, z: -4.75, r: 0, len, dep: 2.5 }, { t: 'kerb', x, z: 4.3, r: 0, len, dep: 1.6 }, { t: 'wall', x, z: 5.7, r: 0, len });
        }
        items.push({ t: 'wall', x: 35.6, z: -1, r: 90, len: 9 });
        houseRow(items, 'x', -36, -20, -9, 0, 6, rand, { minF: 2, maxF: 3, shops: 0.5 });
        houseRow(items, 'x', -20, 20, -9, 0, 6, rand, { minF: 2, maxF: 3, shops: 0.25 });
        houseRow(items, 'x', 20, 36, -9, 0, 6, rand, { minF: 2, maxF: 3 });
        items.push({ t: 'bays', x: -0.2, z: -2.4, r: 0, n: 6, w: 6.4, l: 2.2, ang: 90, num: false });
        for (const [x, style] of [[-15.6, 'suv'], [-9.6, 'hatch'], [-2.9, 'sedan'], [8.9, 'suv'], [15.2, 'city']]) items.push(parked(rand, x, -2.4 + (rand() - 0.5) * 0.12, 0, style));
        items.push({ t: 'target', x: 3, z: -2.4, r: 0, w: 2.2, l: 6.6 });
        for (const x of [-26, -14, -4, 6, 16, 26]) items.push(tree(x, 4.6, 0));
        return { name: this.name, time: 'dusk', player: { style: 'hatch', color: '#1f7f86' }, items };
      }
    },
    {
      id: 'hill-bays', name: 'Hillside car park', note: 'Bays across a slope. Reverse uphill into the gap: it takes more throttle than you expect.',
      make() {
        const rand = U.rng(707), items = [{ t: 'start', x: -15, z: 16, r: -90 }];
        items.push({ t: 'ramp', x: 0, z: -4, r: -90, l: 24, w: 40, h0: 0, h1: 2.4, m: 0 });
        const a = { t: 'bays', x: 0, z: -11, r: 0, n: 9, w: 2.5, l: 5, ang: 90 }, b = { t: 'bays', x: 0, z: 0.5, r: 180, n: 9, w: 2.5, l: 5, ang: 90, first: 10 };
        items.push(a, b);
        rowCars(items, a, [5, 1], rand); rowCars(items, b, [3, 7], rand);
        items.push({ t: 'target', x: 2.5, z: -11, r: 90, w: 2.5, l: 5 });
        items.push({ t: 'wall', x: 0, z: -15.7, r: 0, len: 40 }, { t: 'wall', x: -19.7, z: -4, r: 90, len: 23.6 }, { t: 'wall', x: 19.7, z: -4, r: 90, len: 23.6 });
        for (const x of [-12.6, 12.6]) items.push({ t: 'planter', x, z: -11, r: 0 }, { t: 'planter', x, z: 0.5, r: 0 });
        for (const x of [-16, -10, -4, 9, 15]) items.push(tree(x, -14.7, 0));
        return { name: this.name, time: 'day', weather: 'rain', player: { style: 'suv', color: '#3a3f47' }, items };
      }
    },
    {
      id: 'alley', name: 'Narrow alley', note: 'Reverse round the corner into a 3.2 m alley between the houses, short of the motorbikes.',
      make() {
        const rand = U.rng(808), items = [{ t: 'start', x: -16, z: 6, r: 0 }];
        items.push({ t: 'kerb', x: -18.8, z: 2.75, r: 0, len: 34.4, dep: 1.5 }, { t: 'kerb', x: 18.8, z: 2.75, r: 0, len: 34.4, dep: 1.5 }, { t: 'kerb', x: 0, z: 12.25, r: 0, len: 72, dep: 1.5 });
        houseRow(items, 'x', -36, -1.6, -1.5, 0, 7, rand, { shops: 0.6, minF: 2, maxF: 4 });
        houseRow(items, 'x', 1.6, 36, -1.5, 0, 7, rand, { shops: 0.6, minF: 2, maxF: 4 });
        houseRow(items, 'z', -22, -5, -5.1, -90, 7, rand, { minF: 2, maxF: 4 });
        houseRow(items, 'z', -22, -5, 5.1, 90, 7, rand, { minF: 2, maxF: 4 });
        items.push({ t: 'house', x: 0, z: -23.5, r: 0, len: 3.2, dep: 3, fl: 3, c: 4, sh: 0 });
        houseRow(items, 'x', -36, 36, 16.5, 180, 7, rand, { shops: 0.5, minF: 2, maxF: 4 });
        for (const z of [-9.6, -11.6, -13.6]) items.push({ t: 'moto', x: 1.08, z, r: 90, c: Math.floor(rand() * 6) });
        items.push({ t: 'moto', x: -1.08, z: -16.5, r: -90, c: 2 });
        for (const x of [-10.4, -9.6, -8.8, 6.2, 7.0, 12.4, -22, -21.2]) items.push({ t: 'moto', x, z: 2.62, r: 90, c: Math.floor(rand() * 6) });
        for (const [x, st] of [[-14, 'hatch'], [-8, 'sedan'], [7.5, 'suv'], [13.5, 'city']]) items.push(parked(rand, x, 10.4, 180, st));
        items.push({ t: 'target', x: 0, z: -3.5, r: 90, w: 2.4, l: 5.3 });
        return { name: this.name, time: 'dusk', player: { style: 'hatch', color: '#e9e9e4' }, items };
      }
    },
    {
      id: 'gate', name: 'Through a narrow gate', note: 'A 6 m lane and a 3 m gate with its leaves swung in. Get the car into the courtyard without touching the gate.',
      make() {
        const rand = U.rng(909), items = [{ t: 'start', x: -18, z: 5.5, r: 0 }];
        houseRow(items, 'x', -36, -4, -1, 0, 7, rand, { shops: 0.3, minF: 2, maxF: 3 });
        houseRow(items, 'x', 8, 36, -1, 0, 7, rand, { shops: 0.3, minF: 2, maxF: 3 });
        items.push({ t: 'gate', x: 2, z: 2.5, r: 0, len: 12, w: 3, sl: 0 });
        items.push({ t: 'wall', x: -4.1, z: -5.3, r: 90, len: 1.6 }, { t: 'wall', x: 8.1, z: -5.3, r: 90, len: 1.6 });
        items.push({ t: 'house', x: 2, z: -9, r: 0, len: 12, dep: 6, fl: 2, c: 4, sh: 0 });
        items.push({ t: 'moto', x: 6.4, z: -1.6, r: 90, c: 0 }, { t: 'planter', x: -2.8, z: -4.6, r: 0 }, { t: 'planter', x: 7, z: -5, r: 0 }, tree(-3, 0.8, 1));
        items.push({ t: 'kerb', x: 0, z: 9.75, r: 0, len: 72, dep: 1.5 });
        houseRow(items, 'x', -36, 36, 14, 180, 7, rand, { shops: 0.4, minF: 2, maxF: 4 });
        items.push(parked(rand, -12, 8.1, 180, 'sedan'));
        for (const x of [9, 9.8, 16]) items.push({ t: 'moto', x, z: 9.9, r: -90, c: Math.floor(rand() * 6) });
        items.push({ t: 'target', x: 2, z: -1.7, r: 90, w: 2.5, l: 5 });
        return { name: this.name, time: 'day', player: { style: 'hatch', color: '#e9e9e4' }, items };
      }
    },
    {
      id: 'home-garage', name: 'Up the ramp into the garage', note: 'Turn off the street, climb the short ramp and stop at the wheel stop inside the house. There is not much room either side.',
      make() {
        const rand = U.rng(1010), items = [{ t: 'start', x: -15, z: 9.5, r: 0 }];
        items.push({ t: 'kerb', x: -18.85, z: 5, r: 0, len: 34.3, dep: 2 }, { t: 'kerb', x: 18.85, z: 5, r: 0, len: 34.3, dep: 2 }, { t: 'kerb', x: 0, z: 14, r: 0, len: 72, dep: 2 });
        houseRow(items, 'x', -36, -1.7, 0, 0, 8, rand, { shops: 0.4, minF: 2, maxF: 4 });
        houseRow(items, 'x', 1.7, 36, 0, 0, 8, rand, { shops: 0.4, minF: 2, maxF: 4 });
        items.push({ t: 'garage', x: 0, z: 1.7, r: -90, w: 3, l: 6.2, fh: 0.35, rl: 1.8, hd: 2.3, fl: 2, c: 2 });
        items.push({ t: 'stop', x: 0, z: -1.5, r: 0 });
        houseRow(items, 'x', -36, 36, 18.5, 180, 7, rand, { shops: 0.5, minF: 2, maxF: 4 });
        for (const [x, st] of [[-11, 'hatch'], [-5, 'city'], [6, 'sedan'], [12, 'suv']]) items.push(parked(rand, x, 11.9, 180, st));
        for (const x of [-4.2, -5, 4.4, 9.5, 10.3]) items.push({ t: 'moto', x, z: 4.95, r: 90, c: Math.floor(rand() * 6) });
        items.push({ t: 'planter', x: 2.7, z: 5, r: 0 }, { t: 'planter', x: -2.7, z: 5, r: 0 });
        items.push({ t: 'target', x: 0, z: 0.25, r: 90, w: 2.5, l: 4.9 });
        return { name: this.name, time: 'night', player: { style: 'hatch', color: '#17479e' }, items };
      }
    },
    {
      id: 'stacker', name: 'Two-tier stacker', note: 'Reverse onto the empty lower pallet of an automated stacker. Mind the steel posts, and the cars parked over your head.',
      make() {
        const rand = U.rng(1111), items = [{ t: 'start', x: -14, z: -2.5, r: 0 }];
        const A = { t: 'lift', x: 0, z: -10, r: 0, n: 5, sw: 2.55, l: 5.4, up: '11111', s: 7 }, B = { t: 'lift', x: 11.9, z: -10, r: 0, n: 4, sw: 2.55, l: 5.4, up: '1101', s: 19 };
        items.push(A, B);
        const styles = ['hatch', 'sedan', 'suv', 'city'];
        for (const [L, skip] of [[A, [2]], [B, []]]) for (let i = 0; i < L.n; i++) {
          if (skip.includes(i)) continue;
          items.push(parked(rand, L.x + (i + 0.5 - L.n / 2) * L.sw, -9.8, rand() < 0.6 ? -90 : 90, styles[Math.floor(rand() * 4)]));
        }
        items.push({ t: 'wall', x: 5.5, z: -13, r: 0, len: 26 }, { t: 'planter', x: -8, z: -10, r: 0 });
        const bays = { t: 'bays', x: 0, z: 4.5, r: 180, n: 8, w: 2.5, l: 5, ang: 90, first: 11 };
        items.push(bays); rowCars(items, bays, [2, 5], rand);
        items.push({ t: 'target', x: 0, z: -10, r: 90, w: 2.4, l: 5.1 });
        return { name: this.name, time: 'day', player: { style: 'sedan', color: '#3a3f47' }, items };
      }
    },
    {
      id: 'basement', name: 'Down to the basement', note: 'Down a walled ramp, round the end of the row between the pillars, then back a big SUV into the one space left on the far aisle.',
      make() {
        const rand = U.rng(1414), items = [{ t: 'start', x: -26, z: 5, r: 0 }];
        // the street is 3 m up; the ramp drops to the basement floor, which is the yard itself
        items.push({ t: 'ramp', x: -25, z: 5, r: 0, l: 14, w: 9, h0: 3, h1: 3, m: 1 }, { t: 'ramp', x: -8, z: 5, r: 0, l: 20, w: 3.9, h0: 3, h1: 0, m: 1 });
        for (const z of [3.18, 6.82]) items.push({ t: 'wall', x: -8, z, r: 0, len: 20 });
        items.push({ t: 'wall', x: -25, z: 0.63, r: 0, len: 14 }, { t: 'wall', x: -25, z: 9.37, r: 0, len: 14 }, { t: 'wall', x: -31.87, z: 5, r: 90, len: 8.5 });
        for (const z of [1.8, 8.2]) items.push({ t: 'wall', x: -18.13, z, r: 90, len: 2.4 });
        const A = { t: 'bays', x: 11, z: -0.4, r: 0, n: 6, w: 2.5, l: 5, ang: 90, yellow: true }, B = { t: 'bays', x: 10.6, z: -11.7, r: 0, n: 6, w: 2.5, l: 5, ang: 90, yellow: true, first: 7 };
        items.push(A, B); rowCars(items, A, [], rand); rowCars(items, B, [1], rand, { styles: ['suv', 'sedan', 'hatch'] });
        items.push({ t: 'target', x: 6.85, z: -11.7, r: 90, w: 2.5, l: 5.1, dir: 1 });
        items.push({ t: 'wall', x: 11, z: -3.1, r: 0, len: 15.4 }, { t: 'wall', x: 14.3, z: -14.6, r: 0, len: 24.4 }, { t: 'wall', x: 14.3, z: 8.2, r: 0, len: 24.4 }, { t: 'wall', x: 26.4, z: -3.2, r: 90, len: 22.6 }, { t: 'wall', x: 2.2, z: -5.8, r: 90, len: 17.6 }, { t: 'wall', x: 2.2, z: 7.6, r: 90, len: 1.4 });
        for (const x of [3.1, 18.9]) items.push({ t: 'pillar', x, z: 1.6, r: 0 });
        for (const x of [2.65, 18.6, 23]) items.push({ t: 'pillar', x, z: -10.4, r: 0 });
        items.push({ t: 'pillar', x: 18.9, z: -3.1, r: 0 });
        return { name: this.name, time: 'night', player: { style: 'suv', color: '#a9aeb4' }, items };
      }
    },
    {
      id: 'loading-dock', name: 'Loading dock at night', note: 'Swing a van across a shallow yard and back it square onto the dock between two others. The dock is a metre high and does not give.',
      make() {
        const rand = U.rng(1515), items = [{ t: 'start', x: -21, z: -4.2, r: 0 }];
        items.push({ t: 'ramp', x: 0, z: -17, r: 0, l: 34, w: 6, h0: 1.1, h1: 1.1, m: 1 });
        for (const x of [-12.75, -4.25, 4.25, 12.75]) items.push({ t: 'house', x, z: -18.5, r: 0, len: 8.5, dep: 3, fl: 1, c: 4, sh: 0 });
        items.push({ t: 'bays', x: 0, z: -10.6, r: 0, n: 9, w: 2.8, l: 6.6, ang: 90, yellow: true });
        for (const [i, st] of [[-4, 'pickup'], [-3, 'van'], [-1, 'van'], [1, 'van'], [2, 'van'], [4, 'pickup']]) items.push(parked(rand, i * 2.8, st === 'van' ? -10.85 : -11, 90, st));
        items.push({ t: 'target', x: 0, z: -10.65, r: 90, w: 2.5, l: 6.4, dir: 1 });
        for (const x of [-7.4, -1.9, 3.6, 10]) items.push({ t: 'planter', x, z: -15.6, r: 0 });
        items.push({ t: 'wall', x: -12, z: -0.4, r: 0, len: 24 }, { t: 'wall', x: 11, z: -0.4, r: 0, len: 22 }, { t: 'wall', x: 21.9, z: -7.1, r: 90, len: 13.6 });
        for (const x of [-9, 9]) items.push({ t: 'barrier', x, z: -0.9, r: 0, c: 0 });
        return { name: this.name, time: 'night', player: { style: 'van', color: '#e8b10c' }, items };
      }
    },
    {
      id: 'steep-street', name: 'Steep street, reverse uphill', note: 'Fifteen per cent, in the rain, from the top. Roll down past the gap, then climb backwards into it. Too little throttle and you slide away; too much and you meet the car behind.',
      make() {
        const rand = U.rng(1616), items = [{ t: 'start', x: 26, z: 1.1, r: 180 }];
        items.push({ t: 'ramp', x: 0, z: -3, r: 0, l: 36, w: 18, h0: 0, h1: 5.4, m: 0 }, { t: 'ramp', x: 26, z: -3, r: 0, l: 16, w: 18, h0: 5.4, h1: 5.4, m: 0 });
        for (const [x, len] of [[-26, 16], [0, 36], [26, 16]]) items.push({ t: 'kerb', x, z: -4.75, r: 0, len, dep: 2.5 }, { t: 'kerb', x, z: 4.1, r: 0, len, dep: 1.6 }, { t: 'wall', x, z: 5.6, r: 0, len });
        items.push({ t: 'wall', x: 33.6, z: -1, r: 90, len: 9 });
        houseRow(items, 'x', -34, -18, -9, 0, 6, rand, { minF: 2, maxF: 3, shops: 0.5 }); houseRow(items, 'x', -18, 18, -9, 0, 6, rand, { minF: 2, maxF: 3, shops: 0.25 }); houseRow(items, 'x', 18, 34, -9, 0, 6, rand, { minF: 2, maxF: 3 });
        for (const [x, st] of [[-14.6, 'city'], [-8.2, 'hatch'], [3, 'suv'], [9.4, 'sedan'], [15.4, 'hatch']]) items.push(parked(rand, x, -2.4, 180, st));
        items.push({ t: 'target', x: -2.75, z: -2.4, r: 0, w: 2.2, l: 5.8 });
        for (const x of [-24, -12, -4, 5, 14, 24]) items.push(tree(x, 4.4, 0));
        return { name: this.name, time: 'dusk', weather: 'rain', player: { style: 'sedan', color: '#12492f' }, items };
      }
    },
    {
      id: 'ferry', name: 'Last car onto the ferry', note: 'Up the ramp, over the sill and down the middle lane, with about twenty centimetres beyond each mirror. Line up on the quay: there is no straightening up once you are in. Back on: the crew wants every nose facing the shore.',
      make() {
        const rand = U.rng(1717), items = [{ t: 'start', x: -5, z: 7.3, r: 0 }];
        items.push({ t: 'ramp', x: 0, z: 1, r: -90, l: 6, w: 3.8, h0: 0, h1: 0.9, m: 1 }, { t: 'ramp', x: 0, z: -12, r: -90, l: 20, w: 8, h0: 0.9, h1: 0.9, m: 1 });
        for (const x of [-3.87, 3.87]) items.push({ t: 'wall', x, z: -12, r: 90, len: 20 });
        items.push({ t: 'wall', x: 0, z: -21.87, r: 0, len: 7.6 });
        for (const x of [-2.95, 2.95]) items.push({ t: 'wall', x, z: -2.13, r: 0, len: 1.7 });
        for (const x of [-2.5, 2.5]) for (const [z, st] of x < 0 ? [[-5.2, 'hatch'], [-10.4, 'suv'], [-15.9, 'sedan']] : [[-5.3, 'sedan'], [-10.7, 'hatch'], [-15.8, 'suv']]) items.push(parked(rand, x, z, 90, st));
        items.push(parked(rand, 0, -18.6, 90, 'hatch'), { t: 'target', x: 0, z: -12.8, r: 90, w: 2.4, l: 5.4, dir: 1 });
        for (const x of [-2.6, 2.6]) items.push({ t: 'bollard', x, z: 4.4, r: 0 });
        for (const x of [-10, -8, -6, 6, 9, 12, 15]) items.push({ t: 'bollard', x, z: 3.8, r: 0 });
        const q = { t: 'bays', x: 0, z: 12.6, r: 180, n: 12, w: 2.6, l: 5, ang: 90, num: false };
        items.push(q); rowCars(items, q, [0, 5, 9], rand);
        for (const x of [-10, 15.6]) [4.7, 6.4, 8.1, 9.8].forEach((z, i) => items.push({ t: 'barrier', x, z, r: 90, c: i % 2 }));
        return { name: this.name, time: 'dusk', player: { style: 'suv', color: '#17479e' }, items };
      }
    },
    {
      id: 'flower-market', name: 'Through the flower market', note: 'The week before Tết. Thread a pickup down a winding lane of flower tubs, a hand or two clear on each side, then reverse in between the growers’ trucks.',
      make() {
        const rand = U.rng(1919), items = [{ t: 'start', x: -26, z: 0, r: 0 }], A = 2.8, K = 4.8, x0 = -20;
        // the lane is a double bend, z = A(1 - cos(x / K)), with a tub every couple of metres along both sides
        for (let i = 0; i <= 14; i++) {
          const x = x0 + i / 14 * 2 * Math.PI * K, u = (x - x0) / K, z = A * (1 - Math.cos(u)), h = Math.atan(A / K * Math.sin(u));
          for (const sd of [-1, 1]) {
            const px = x - Math.sin(h) * sd * 2.15, pz = z + Math.cos(h) * sd * 2.15;
            items.push({ t: 'planter', x: px, z: pz, r: U.deg(h) });
            if (i % 3 === 1) items.push(tree(px - Math.sin(h) * sd * 1.5, pz + Math.cos(h) * sd * 1.5, sd > 0 ? 1 : 0));
            else if (i % 3 === 2) items.push({ t: 'moto', x: px - Math.sin(h) * sd * 1.7, z: pz + Math.cos(h) * sd * 1.7, r: U.deg(h) + 90, c: Math.floor(rand() * 6) });
          }
        }
        // closed off either side of the way in, so the lane is the only way through
        for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) items.push({ t: 'barrier', x: -20.6, z: sd * (3.5 + i * 1.65), r: 90, c: i % 2 });
        for (const [x, st] of [[11.8, 'pickup'], [14.5, 'pickup'], [19.7, 'pickup'], [22.4, 'van']]) items.push(parked(rand, x, -6.4, 90, st));
        items.push({ t: 'target', x: 17.1, z: -6.3, r: 90, w: 2.5, l: 6, dir: 1 });
        for (let x = 12; x <= 26; x += 1.4) items.push({ t: 'planter', x, z: 5.2, r: 0 });
        for (const z of [3.4, 1.6, -0.2, -2]) items.push({ t: 'cone', x: 26, z, r: 0 });
        houseRow(items, 'x', -34, 34, -14.5, 0, 7, rand, { shops: 0.8, minF: 2, maxF: 4 }); houseRow(items, 'x', -34, 34, 15.5, 180, 7, rand, { shops: 0.8, minF: 2, maxF: 4 });
        return { name: this.name, time: 'day', player: { style: 'pickup', color: '#b3161d' }, items };
      }
    },
    {
      id: 'empty', name: 'Empty yard', note: 'Just your car and a bay. Build whatever you need to practise.',
      make() {
        return { name: 'My practice yard', time: 'day', player: { style: 'hatch', color: '#1f7f86' }, items: [{ t: 'start', x: -8, z: 3, r: 0 }, { t: 'target', x: 6, z: -4, r: 90, w: 2.6, l: 5.2 }] };
      }
    }
  ];
})();
