'use strict';
/* Parking Mania — obstacles and ground markings. Every builder returns an Object3D
   centred on the entity origin; local +X is the entity's long axis.            */
(function () {
  const U = TS.U, P = TS.Props = {};
  let M = null;
  const mats = () => {
    if (M) return M;
    const T = TS.Tex;
    M = {
      cone: new THREE.MeshStandardMaterial({ color: TS.C(0xf2540a), roughness: 0.55 }),
      coneBand: new THREE.MeshStandardMaterial({ color: TS.C(0xf4f4ee), roughness: 0.35, emissive: TS.C(0xffffff), emissiveIntensity: 0.12 }),
      rubber: new THREE.MeshStandardMaterial({ color: TS.C(0x141416), roughness: 0.9 }),
      steelY: new THREE.MeshStandardMaterial({ color: TS.C(0xe3b20c), roughness: 0.45, metalness: 0.35 }),
      redRefl: new THREE.MeshStandardMaterial({ color: TS.C(0xc91a14), roughness: 0.35, emissive: TS.C(0xff2010), emissiveIntensity: 0.1 }),
      barR: new THREE.MeshStandardMaterial({ color: TS.C(0xbf2318), roughness: 0.5 }),
      barW: new THREE.MeshStandardMaterial({ color: TS.C(0xe6e3da), roughness: 0.5 }),
      concrete: new THREE.MeshStandardMaterial({ map: T.concrete([1, 1], 158), roughness: 0.92 }),
      kerb: new THREE.MeshStandardMaterial({ map: T.concrete([1, 1], 176), roughness: 0.9 }),
      pavers: new THREE.MeshStandardMaterial({ map: T.pavers([1, 1]), roughness: 0.9 }),
      hazard: new THREE.MeshStandardMaterial({ map: T.hazard(), roughness: 0.6 }),
      timber: new THREE.MeshStandardMaterial({ color: TS.C(0x4b3a2b), roughness: 0.85 }),
      soil: new THREE.MeshStandardMaterial({ color: TS.C(0x1d1611), roughness: 1 }),
      foliage: new THREE.MeshStandardMaterial({ map: T.foliage(), roughness: 0.95 }),
      paintW: new THREE.MeshStandardMaterial({ map: T.paint('#ecebe3'), transparent: true, roughness: 0.62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      paintY: new THREE.MeshStandardMaterial({ map: T.paint('#f0bd12'), transparent: true, roughness: 0.62, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      targetLine: new THREE.MeshBasicMaterial({ color: TS.C(0xf5c518), transparent: true, opacity: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    };
    return M;
  };
  P.mats = mats;
  const shadow = (m, cast, recv) => { m.castShadow = cast !== false; m.receiveShadow = recv !== false; return m; };
  function scaleUV(geo, su, sv) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; }

  /* flat strip of road paint from (x0,z0) to (x1,z1) */
  function stripe(x0, z0, x1, z1, wid, mat, y) {
    const len = Math.hypot(x1 - x0, z1 - z0), g = new THREE.PlaneGeometry(len, wid);
    const off = Math.random();
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 1.6 + off, uv.getY(i) * wid / 1.6 + off * 3.7);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, mat);
    m.position.set((x0 + x1) / 2, y || 0.008, (z0 + z1) / 2);
    m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    m.receiveShadow = true;
    return m;
  }
  P.stripe = stripe;

  const geoCache = {};
  const cached = (k, f) => geoCache[k] || (geoCache[k] = f());

  P.cone = () => {
    const m = mats(), g = new THREE.Group(), tip = new THREE.Group();
    const V = (a, b) => new THREE.Vector2(a, b);
    const base = cached('coneBase', () => new THREE.BoxGeometry(0.36, 0.035, 0.36));
    const body = cached('coneBody', () => new THREE.LatheGeometry([V(0.15, 0.035), V(0.135, 0.05), V(0.03, 0.5), V(0.022, 0.515), V(0, 0.52)], 20));
    const band = cached('coneBand', () => new THREE.LatheGeometry([V(0.094, 0.235), V(0.068, 0.355)], 20));
    const b = shadow(new THREE.Mesh(base, m.cone)); b.position.y = 0.0175;
    const c = shadow(new THREE.Mesh(body, m.cone));
    const w = new THREE.Mesh(band, m.coneBand); w.scale.set(1.04, 1, 1.04);
    tip.add(b, c, w); g.add(tip); g.userData.tip = tip;
    return g;
  };
  P.bollard = () => {
    const m = mats(), g = new THREE.Group();
    const post = shadow(new THREE.Mesh(cached('bolPost', () => new THREE.CylinderGeometry(0.07, 0.07, 1.0, 18)), m.steelY)); post.position.y = 0.5;
    const cap = shadow(new THREE.Mesh(cached('bolCap', () => new THREE.SphereGeometry(0.07, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), m.steelY)); cap.position.y = 1.0;
    const foot = shadow(new THREE.Mesh(cached('bolFoot', () => new THREE.CylinderGeometry(0.11, 0.12, 0.04, 18)), m.rubber)); foot.position.y = 0.02;
    const bandG = cached('bolBand', () => new THREE.CylinderGeometry(0.073, 0.073, 0.09, 18));
    const b1 = new THREE.Mesh(bandG, m.redRefl); b1.position.y = 0.86;
    const b2 = new THREE.Mesh(bandG, m.coneBand); b2.position.y = 0.72;
    g.add(post, cap, foot, b1, b2);
    return g;
  };
  P.barrier = (e) => {
    const m = mats();
    const geo = cached('barrier', () => {
      const s = new THREE.Shape();
      [[-0.225, 0], [0.225, 0], [0.225, 0.13], [0.11, 0.32], [0.085, 0.8], [-0.085, 0.8], [-0.11, 0.32], [-0.225, 0.13]].forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]));
      const g = new THREE.ExtrudeGeometry(s, { depth: 1.46, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
      g.translate(0, 0, -0.73); g.rotateY(Math.PI / 2);
      return g;
    });
    const g = new THREE.Group();
    g.add(shadow(new THREE.Mesh(geo, e.c ? m.barW : m.barR)));
    const plug = new THREE.Mesh(cached('barPlug', () => new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12)), m.rubber); plug.position.set(0.4, 0.815, 0);
    g.add(plug);
    return g;
  };
  P.wall = (e) => {
    const m = mats(), len = e.len || 4, g = new THREE.Group();
    const body = shadow(new THREE.Mesh(scaleUV(new THREE.BoxGeometry(len, 1.05, 0.2), len / 1.6, 0.7), m.concrete)); body.position.y = 0.525;
    const cap = shadow(new THREE.Mesh(scaleUV(new THREE.BoxGeometry(len + 0.04, 0.07, 0.26), len / 1.6, 0.2), m.kerb)); cap.position.y = 1.085;
    g.add(body, cap); g.userData.own = [body.geometry, cap.geometry];
    return g;
  };
  P.kerb = (e) => {
    const m = mats(), len = e.len || 6, dep = e.dep || 0.3, g = new THREE.Group();
    const geo = scaleUV(new THREE.BoxGeometry(len, 0.14, dep), len / 1.2, Math.max(0.25, dep / 1.2));
    const top = dep > 0.7 ? m.pavers : m.kerb;
    const k = shadow(new THREE.Mesh(geo, [m.kerb, m.kerb, top, m.kerb, m.kerb, m.kerb]), true, true); k.position.y = 0.07;
    g.add(k); g.userData.own = [geo];
    return g;
  };
  P.pillar = () => {
    const m = mats(), g = new THREE.Group();
    const lo = shadow(new THREE.Mesh(cached('pilLo', () => scaleUV(new THREE.BoxGeometry(0.62, 1.1, 0.62), 1, 1.8)), m.hazard)); lo.position.y = 0.55;
    const hi = shadow(new THREE.Mesh(cached('pilHi', () => new THREE.BoxGeometry(0.6, 1.3, 0.6)), m.concrete)); hi.position.y = 1.75;
    g.add(lo, hi);
    return g;
  };
  P.planter = () => {
    const m = mats(), g = new THREE.Group();
    const box = shadow(new THREE.Mesh(cached('plBox', () => new THREE.BoxGeometry(1.0, 0.5, 1.0)), m.timber)); box.position.y = 0.25;
    const soil = new THREE.Mesh(cached('plSoil', () => new THREE.BoxGeometry(0.9, 0.02, 0.9)), m.soil); soil.position.y = 0.505;
    // a clipped shrub: leaf cards facing outward over a dark core
    const shrubG = cached('plShrub', () => {
      const rand = U.rng(91), parts = [], up = new THREE.Vector3(0, 0, 1), d = new THREE.Object3D(), v = new THREE.Vector3();
      for (let i = 0; i < 70; i++) {
        const u = rand() * 1.5 - 0.5, a = rand() * 6.283, q = Math.sqrt(Math.max(0, 1 - u * u));
        v.set(q * Math.cos(a), u, q * Math.sin(a)).normalize();
        d.position.set(v.x * 0.4, v.y * 0.34, v.z * 0.4); d.quaternion.setFromUnitVectors(up, v); d.rotateZ(rand() * 6.283); d.rotateX((rand() - 0.5) * 0.7);
        const s = 0.34 + rand() * 0.2; d.scale.set(s, s, s); d.updateMatrix();
        parts.push({ geo: new THREE.PlaneGeometry(1, 1), matrix: d.matrix.clone(), color: new THREE.Color().setHSL(0.26 + rand() * 0.06, 0.45, 0.3 + rand() * 0.22).convertSRGBToLinear() });
      }
      const out = TS.Cars.merge(parts); for (const p of parts) p.geo.dispose(); return out;
    });
    if (!M.leafCard) {
      const lt = TS.Tex.leaves();
      M.leafCard = new THREE.MeshStandardMaterial({ map: lt, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.25 });
      M.leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: lt, alphaTest: 0.45 });
      M.leafCore = new THREE.MeshStandardMaterial({ color: TS.C(0x10200f), roughness: 1, envMapIntensity: 0 });
    }
    const sh = shadow(new THREE.Mesh(shrubG, M.leafCard)); sh.position.y = 0.86; sh.customDepthMaterial = M.leafDepth;
    const core = shadow(new THREE.Mesh(cached('plCore', () => new THREE.IcosahedronGeometry(0.33, 1)), M.leafCore)); core.position.y = 0.84;
    g.add(box, soil, core, sh);
    return g;
  };

  /* ----- painted bays -----
     Row runs along local X; bays open towards local +Z, closed end at −Z. */
  const stencilCache = {};
  P.bayGeom = (e) => {
    const ang = U.rad(U.clamp(e.ang || 90, 30, 90)), n = Math.max(1, e.n | 0), w = e.w || 2.5, l = e.l || 5;
    const d = l * Math.sin(ang), p = w / Math.sin(ang), dx = d / Math.tan(ang);
    return { ang, n, w, l, d, p, dx: Math.abs(dx) < 1e-6 ? 0 : dx };
  };
  P.bays = (e) => {
    const m = mats(), g = new THREE.Group(), G = P.bayGeom(e), own = [];
    const mat = e.yellow ? m.paintY : m.paintW;
    for (let i = 0; i <= G.n; i++) {
      const xi = (i - G.n / 2) * G.p;
      const s = stripe(xi - G.dx / 2, -G.d / 2, xi + G.dx / 2, G.d / 2, 0.1, mat); g.add(s); own.push(s.geometry);
    }
    if (e.back !== false) { const s = stripe(-G.n * G.p / 2 - G.dx / 2, -G.d / 2, G.n * G.p / 2 - G.dx / 2, -G.d / 2, 0.1, mat); g.add(s); own.push(s.geometry); }
    if (e.num !== false && G.w >= 1.6) {
      const pg = cached('numPlane', () => { const q = new THREE.PlaneGeometry(1, 1); q.rotateX(-Math.PI / 2); return q; });
      for (let i = 0; i < G.n; i++) {
        const txt = String((e.first || 1) + i);
        const key = txt + (e.yellow ? 'y' : 'w');
        const mm = stencilCache[key] || (stencilCache[key] = new THREE.MeshStandardMaterial({
          map: TS.Tex.stencil(txt, e.yellow ? '#f0bd12' : '#ecebe3'), transparent: true, roughness: 0.65,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
        }));
        const q = new THREE.Mesh(pg, mm), size = Math.min(0.95, G.l > G.w ? G.w * 0.42 : G.l * 0.42);
        const t = (G.l / 2 - size * 0.75) / G.l;        // fraction of the way to the open end
        q.scale.set(size, 1, size);
        q.position.set((i + 0.5 - G.n / 2) * G.p + G.dx * t, 0.009, G.d * t);
        q.receiveShadow = true;
        g.add(q);
      }
    }
    g.userData.own = own;
    return g;
  };
  P.redrawStencils = () => {
    for (const k in stencilCache) {
      const old = stencilCache[k].map;
      stencilCache[k].map = TS.Tex.stencil(k.slice(0, -1), k.endsWith('y') ? '#f0bd12' : '#ecebe3'); old.dispose();
    }
  };

  /* an arrow lying flat along +X, its middle at the origin */
  const arrowShape = (len, wid) => {
    const h = len / 2, hw = wid / 2, neck = h - Math.min(len * 0.45, wid * 0.8), s = new THREE.Shape();
    [[-h, -hw * 0.4], [neck, -hw * 0.4], [neck, -hw], [h, 0], [neck, hw], [neck, hw * 0.4], [-h, hw * 0.4]].forEach((p, i) => { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); });
    return s;
  };

  /* ----- the goal bay: local X = car axis (length l), local Z = width w. With `dir` set the nose of the car must
     point along +X: an arrow is painted on the floor, and another hangs over the bay in place of the beacon ----- */
  P.target = (e) => {
    const g = new THREE.Group(), l = e.l, w = e.w, own = [], hl = l / 2, hw = w / 2;
    const line = new THREE.MeshBasicMaterial({ color: TS.C(0xf5c518), transparent: true, opacity: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const fill = new THREE.MeshBasicMaterial({ color: TS.C(0xf5c518), transparent: true, opacity: 0.12, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const wallM = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { col: { value: TS.C(0xf5c518) }, a: { value: 0.5 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 col; uniform float a; varying vec2 vUv; void main(){ float f=pow(1.0-vUv.y,2.2); gl_FragColor=vec4(col, f*a); }'
    });
    const addLine = (x0, z0, x1, z1, wd) => { const s = stripe(x0, z0, x1, z1, wd, line, 0.012); s.receiveShadow = false; g.add(s); own.push(s.geometry); };
    const t = 0.09, c = Math.min(0.9, hw * 0.7, hl * 0.5);
    // corner brackets + thin edges
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addLine(sx * hl, sz * hw, sx * (hl - c), sz * hw, t * 1.7);
      addLine(sx * hl, sz * (hw + t * 0.85), sx * hl, sz * (hw - c), t * 1.7);
    }
    addLine(-hl, -hw, hl, -hw, 0.035); addLine(-hl, hw, hl, hw, 0.035); addLine(-hl, -hw, -hl, hw, 0.035); addLine(hl, -hw, hl, hw, 0.035);
    const fg = new THREE.PlaneGeometry(l, w); fg.rotateX(-Math.PI / 2); own.push(fg);
    const fm = new THREE.Mesh(fg, fill); fm.position.y = 0.01; g.add(fm);
    // light curtain so the bay reads from behind parked cars
    for (const [x0, z0, x1, z1] of [[-hl, -hw, hl, -hw], [-hl, hw, hl, hw], [-hl, -hw, -hl, hw], [hl, -hw, hl, hw]]) {
      const len = Math.hypot(x1 - x0, z1 - z0), pg = new THREE.PlaneGeometry(len, 0.55); own.push(pg);
      const q = new THREE.Mesh(pg, wallM); q.position.set((x0 + x1) / 2, 0.275, (z0 + z1) / 2); q.rotation.y = -Math.atan2(z1 - z0, x1 - x0); q.renderOrder = 3; g.add(q);
    }
    if (e.dir) {
      const ag = new THREE.ShapeGeometry(arrowShape(Math.min(l * 0.62, 3.4), Math.min(w * 0.55, 1.4))); ag.rotateX(-Math.PI / 2); own.push(ag);
      const am = new THREE.Mesh(ag, line); am.position.y = 0.013; g.add(am);
    }
    // beacon
    const dg = e.dir ? new THREE.ExtrudeGeometry(arrowShape(1.7, 1), { depth: 0.14, bevelEnabled: false }) : new THREE.OctahedronGeometry(0.28); own.push(dg);
    if (e.dir) dg.rotateX(-Math.PI / 2);
    const bm = new THREE.MeshBasicMaterial({ color: TS.C(0xf5c518) });
    const beacon = new THREE.Mesh(dg, bm); beacon.position.y = 3.1; if (!e.dir) beacon.scale.y = 1.5; g.add(beacon);
    g.userData = {
      own: own.concat([line, fill, wallM, bm]), beacon, fill, line, wallM, bm,
      setState(inside, tsec, wrong) {                    // wrong: inside, but nose and tail the wrong way round
        const col = wrong ? 0xff4a3d : inside ? 0x3ddc84 : 0xf5c518;
        line.color.setHex(col).convertSRGBToLinear(); fill.color.setHex(col).convertSRGBToLinear(); wallM.uniforms.col.value.setHex(col).convertSRGBToLinear(); bm.color.setHex(col).convertSRGBToLinear();
        fill.opacity = (inside ? 0.2 : 0.1) + 0.05 * Math.sin(tsec * 3);
        wallM.uniforms.a.value = 0.38 + 0.14 * Math.sin(tsec * 3);
        if (!e.dir) beacon.rotation.y = tsec * 1.6; beacon.position.y = 3.1 + Math.sin(tsec * 2.2) * 0.14;
      }
    };
    return g;
  };

  P.dispose = (obj) => { const own = obj.userData && obj.userData.own; if (own) for (const o of own) o.dispose(); };
})();
