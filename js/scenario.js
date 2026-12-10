'use strict';
/* Parking Mania — scenario model: entity definitions, live 3D views, presets, save codes */
(function () {
  const U = TS.U, Pr = TS.Props, Scn = TS.Scn = {};
  const W = () => TS.World;

  const carFoot = (c) => { const s = TS.carSpec(c); return { l: s.L, w: s.W, ch: 0.17 }; };
  const DEFS = Scn.DEFS = {
    start: { label: 'Your car', foot: () => carFoot(Scn.data.player), fixed: true },
    target: { label: 'Target bay', foot: e => ({ l: e.l, w: e.w }), flat: true, fixed: true },
    car: { label: 'Parked car', foot: e => carFoot(e), solid: 'car', init: () => ({ style: 'hatch', color: TS.TRAFFIC_PAINTS[Math.floor(Math.random() * TS.TRAFFIC_PAINTS.length)] }) },
    cone: { label: 'Cone', foot: () => ({ l: 0.36, w: 0.36 }), solid: 'cone', pad: 0.28, make: Pr.cone },
    bollard: { label: 'Bollard', foot: () => ({ l: 0.22, w: 0.22 }), solid: 'hard', pad: 0.32, make: Pr.bollard },
    barrier: { label: 'Barrier', foot: () => ({ l: 1.5, w: 0.46 }), solid: 'hard', pad: 0.1, make: Pr.barrier, init: () => ({ c: 0 }) },
    wall: { label: 'Wall', foot: e => ({ l: e.len, w: 0.26 }), solid: 'hard', pad: 0.22, make: Pr.wall, init: () => ({ len: 4 }) },
    kerb: { label: 'Kerb / pavement', foot: e => ({ l: e.len, w: e.dep }), solid: 'kerb', pad: 0.18, make: Pr.kerb, init: () => ({ len: 6, dep: 0.3 }) },
    pillar: { label: 'Pillar', foot: () => ({ l: 0.62, w: 0.62 }), solid: 'hard', pad: 0.15, make: Pr.pillar },
    planter: { label: 'Planter', foot: () => ({ l: 1, w: 1 }), solid: 'hard', make: Pr.planter },
    bays: {
      label: 'Bay markings', flat: true, make: Pr.bays, init: () => ({ n: 5, w: 2.5, l: 5, ang: 90 }),
      foot: e => { const G = Pr.bayGeom(e); return { l: G.n * G.p + Math.abs(G.dx), w: G.d }; }
    }
  };
  Scn.PALETTE = ['car', 'cone', 'bollard', 'barrier', 'wall', 'kerb', 'pillar', 'planter', 'bays'];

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
    }
    return [];
  };
  Scn.parts = (it, wheels) => {
    const h = U.rad(it.r || 0), out = [];
    for (const p of Scn.localParts(it)) {
      if (p.name === 'wheel') { if (wheels) { const c = U.toWorld(it.x, it.z, h, p.cx, p.cz); out.push({ poly: U.rectPoly(c[0], c[1], h, p.hl * 2, p.hw * 2), y0: p.y0, y1: p.y1, name: p.name }); } continue; }
      out.push({ poly: p.poly.map(q => U.toWorld(it.x, it.z, h, q[0], q[1])), y0: p.y0, y1: p.y1, name: p.name });
    }
    return out;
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
  Scn.sync = (it) => {
    const v = view(it); if (!v) return;
    v.obj.position.set(it.x, 0, it.z); v.obj.rotation.set(0, -U.rad(it.r || 0), 0);
    if (v.car) { v.car.chassis.rotation.set(0, 0, 0); v.car.chassis.position.y = 0; for (const w of v.car.wheels) w.pivot.rotation.y = 0; }
    if (it.t === 'cone') { const tip = v.obj.userData.tip; tip.rotation.set(0, 0, 0); tip.position.set(0, 0, 0); }
    if (it.t === 'target') v.obj.userData.beacon.visible = true;
    W().dirtyShadow = true;
  };
  Scn.rebuild = (it) => { unbuild(it); build(it); };
  Scn.rebuildPlayer = () => Scn.rebuild(Scn.find('start'));
  Scn.add = (it) => { Scn.data.items.push(it); build(it); return it; };
  Scn.remove = (it) => { const i = Scn.data.items.indexOf(it); if (i >= 0) { Scn.data.items.splice(i, 1); unbuild(it); W().dirtyShadow = true; } };
  Scn.viewOf = view;

  Scn.newItem = (t, x, z) => {
    const d = DEFS[t], it = Object.assign({ t, x, z, r: 0 }, d.init ? d.init() : {});
    if (t === 'car') it.p = TS.Cars.plateText(Math.random);
    return it;
  };

  /* accept anything; return a clean scenario */
  Scn.sanitize = (raw) => {
    const num = (v, d, a, b) => { v = +v; return isFinite(v) ? U.clamp(v, a, b) : d; };
    const d = { name: String(raw && raw.name || 'Untitled yard').slice(0, 48), time: raw && raw.time in TS.World.TIMES ? raw.time : 'day', weather: raw && raw.weather === 'rain' ? 'rain' : 'dry', player: {}, items: [] };
    const p = raw && raw.player || {};
    d.player.style = p.style in TS.STYLES ? p.style : 'sedan';
    const st = TS.STYLES[d.player.style];
    d.player.L = num(p.L, st.L, st.L * 0.86, st.L * 1.14); d.player.W = num(p.W, st.W, st.W * 0.93, st.W * 1.07);
    d.player.color = /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : TS.PAINTS[0].c;
    let hasS = false, hasT = false;
    for (const r of (raw && Array.isArray(raw.items) ? raw.items : []).slice(0, 400)) {
      if (!r || !(r.t in DEFS)) continue;
      if (r.t === 'start') { if (hasS) continue; hasS = true; }
      if (r.t === 'target') { if (hasT) continue; hasT = true; }
      const it = { t: r.t, x: num(r.x, 0, -40, 40), z: num(r.z, 0, -30, 30), r: num(r.r, 0, -720, 720) };
      if (r.t === 'target') { it.w = num(r.w, 2.5, 1.6, 6); it.l = num(r.l, 5, 2.5, 12); }
      if (r.t === 'car') {
        it.style = r.style in TS.STYLES ? r.style : 'hatch'; it.color = /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : '#a5aab0';
        it.p = String(r.p || TS.Cars.plateText(Math.random)).slice(0, 9);
      }
      if (r.t === 'barrier') it.c = r.c ? 1 : 0;
      if (r.t === 'wall') it.len = num(r.len, 4, 0.6, 30);
      if (r.t === 'kerb') { it.len = num(r.len, 6, 0.6, 60); it.dep = num(r.dep, 0.3, 0.2, 8); }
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
    for (const it of Scn.data.items) build(it);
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
        for (const x of [-10.8, -3.6, 3.6, 10.8]) items.push({ t: 'pillar', x, z: -7.5, r: 0 });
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
      id: 'empty', name: 'Empty yard', note: 'Just your car and a bay. Build whatever you need to practise.',
      make() {
        return { name: 'My practice yard', time: 'day', player: { style: 'hatch', color: '#1f7f86' }, items: [{ t: 'start', x: -8, z: 3, r: 0 }, { t: 'target', x: 6, z: -4, r: 90, w: 2.6, l: 5.2 }] };
      }
    }
  ];
})();
