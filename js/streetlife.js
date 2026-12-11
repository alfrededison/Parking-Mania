'use strict';
/* Parking Mania — what stands in the street: trees and parked motorbikes.
   A tree is a trunk with limbs, and foliage made of cards (flat pictures of a bough or a spray of leaves) that
   are lit as if they lay on a rounded crown; each kind is built once in three shapes and shared. */
(function () {
  const U = TS.U, P = TS.Props, T = TS.Tex, S = P.bshared, shadow = S.shadow, cachedGeo = S.cachedGeo, X = P.btexUtil;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };

  /* ---------- textures ---------- */
  // pine bark: fissured plates, tiles both ways
  const bark = () => cachedGeo('texBark', () => {
    const n = 256, c = mk(n), x = c.getContext('2d'), hc = mk(n), hx = hc.getContext('2d'), rand = U.rng(43);
    x.fillStyle = '#5b4838'; x.fillRect(0, 0, n, n); hx.fillStyle = '#c8c8c8'; hx.fillRect(0, 0, n, n);
    for (let i = 0; i < 90; i++) {
      const w = 14 + rand() * 26, h = 40 + rand() * 90, X0 = rand() * n, Y0 = rand() * n;
      x.fillStyle = `hsla(${18 + rand() * 14},${22 + rand() * 18}%,${24 + rand() * 16}%,0.55)`;
      for (const ox of [-n, 0]) for (const oy of [-n, 0]) x.fillRect(X0 + ox, Y0 + oy, w, h);
    }
    for (let i = 0; i < 70; i++) {
      let X0 = rand() * n, Y0 = rand() * n; const len = 50 + rand() * 120, lw = 1.5 + rand() * 3.5, pts = [[X0, Y0]];
      for (let t = 0; t < len; t += 12) { X0 += (rand() - 0.5) * 7; Y0 += 12; pts.push([X0, Y0]); }
      for (const [ctx, col] of [[x, 'rgba(22,15,10,0.85)'], [hx, '#000']]) {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
        for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p[0] + ox, p[1] + oy) : ctx.moveTo(p[0] + ox, p[1] + oy)); ctx.stroke(); }
      }
    }
    return { map: T.tex(c, { repeat: [1, 1] }), normalMap: X.normalMap(X.blur(X.lum(hc), n, 1), n, 5) };
  });
  // a pine bough on a clear ground: a twig running up the card with two side shoots, long needles all along
  const bough = () => cachedGeo('texBough', () => {
    const n = 512, c = mk(n), x = c.getContext('2d'), rand = U.rng(101);
    x.lineCap = 'round';
    const needle = (X0, Y0, a, L, dark) => {
      x.strokeStyle = `hsl(${84 + rand() * 34},${30 + rand() * 22}%,${dark ? 17 + rand() * 10 : 27 + rand() * 20}%)`; x.lineWidth = 1.3 + rand() * 1.1;
      x.beginPath(); x.moveTo(X0, Y0); x.quadraticCurveTo(X0 + Math.cos(a) * L * 0.5 + (rand() - 0.5) * 6, Y0 + Math.sin(a) * L * 0.5 + 4, X0 + Math.cos(a) * L, Y0 + Math.sin(a) * L + L * 0.08); x.stroke();
    };
    const twig = (x0, y0, a, len) => {
      const ex = x0 + Math.cos(a) * len, ey = y0 + Math.sin(a) * len;
      // a soft dark mass under the needles, so the bough still reads from far off
      x.fillStyle = 'rgba(30,52,26,0.62)'; x.beginPath(); x.ellipse((x0 + ex) / 2, (y0 + ey) / 2, len * 0.52, 22, a, 0, 6.3); x.fill();
      x.beginPath(); x.arc(ex, ey, 30, 0, 6.3); x.fill();
      for (let pass = 0; pass < 2; pass++) for (let t = 0.1; t <= 1; t += 0.011) {
        const X0 = x0 + (ex - x0) * t, Y0 = y0 + (ey - y0) * t, L = (36 + rand() * 30) * (0.7 + 0.5 * t);
        for (const sd of [-1, 1]) needle(X0, Y0, a + sd * (0.4 + rand() * 0.9), L, pass === 0);
      }
      for (let i = 0; i < 80; i++) needle(ex, ey, a + (rand() - 0.5) * 2.8, 42 + rand() * 34, i < 30);
      x.strokeStyle = '#3a2a1d'; x.lineWidth = 4; x.beginPath(); x.moveTo(x0, y0); x.lineTo(ex, ey); x.stroke();
    };
    twig(256, 380, -Math.PI / 2 - 0.62, 165); twig(256, 300, -Math.PI / 2 + 0.6, 150); twig(256, 508, -Math.PI / 2, 335);
    return T.tex(c);
  });

  /* ---------- materials ---------- */
  let M = null;
  function mats() {
    if (M) return M;
    const bk = bark(), bo = bough(), lt = T.leaves();
    M = {
      bark: new THREE.MeshStandardMaterial({ map: bk.map, normalMap: bk.normalMap, normalScale: X.NS(1.2), vertexColors: true, roughness: 1, envMapIntensity: 0.3 }),
      needles: new THREE.MeshStandardMaterial({ map: bo, vertexColors: true, alphaTest: 0.3, roughness: 0.85, envMapIntensity: 0.22 }),
      needlesDepth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: bo, alphaTest: 0.3 }),
      leaves: new THREE.MeshStandardMaterial({ map: lt, vertexColors: true, alphaTest: 0.42, roughness: 0.88, envMapIntensity: 0.25 }),
      leavesDepth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: lt, alphaTest: 0.42 }),
      core: new THREE.MeshStandardMaterial({ color: TS.C(0x0d1a0c), roughness: 1, envMapIntensity: 0 }),
      trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 }),
      chrome: new THREE.MeshStandardMaterial({ color: TS.C(0xd5d9dc), roughness: 0.18, metalness: 1 }),
      paint: {}
    };
    return M;
  }

  /* ---------- foliage: cards seen from both sides, with normals that follow the crown ---------- */
  const _c = new THREE.Vector3(), _p = new THREE.Vector3();
  function Foliage(centre, squash, lift) { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.centre = centre; this.squash = squash; this.lift = lift; }
  // o is the middle of the card's lower edge; ax runs across it, ay along it
  Foliage.prototype.card = function (o, ax, ay, w, h, col) {
    const i0 = this.p.length / 3, uv = [0, 0, 1, 0, 1, 1, 0, 1], cs = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]];
    for (let k = 0; k < 4; k++) {
      _p.copy(o).addScaledVector(ax, cs[k][0] * w).addScaledVector(ay, cs[k][1] * h);
      _c.copy(_p).sub(this.centre); _c.y = _c.y * this.squash + this.lift; _c.normalize();
      this.p.push(_p.x, _p.y, _p.z); this.n.push(_c.x, _c.y, _c.z); this.c.push(col.r, col.g, col.b); this.u.push(uv[k * 2], uv[k * 2 + 1]);
    }
    this.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3, i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
  };
  Foliage.prototype.geometry = function () {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i);
    return g;
  };
  // a tapered limb from a to b; the bark picture runs along it once every 1.2 m
  const UP = new THREE.Vector3(0, 1, 0);
  function limb(parts, a, b, ra, rb, tint, sides) {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length(), g = new THREE.CylinderGeometry(rb, ra, len, sides || 7, 1, true), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(ra * 9)), uv.getY(i) * len / 1.2);
    parts.push({ geo: g, matrix: new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1)), color: tint });
  }
  const mergeDone = (parts) => { const out = TS.Cars.merge(parts); for (const q of parts) q.geo.dispose(); return out; };

  /* a hill pine: a tall bare trunk, then whorls of branches that carry long-needled boughs */
  function pine(seed) {
    const rand = U.rng(seed), H = 9 + rand() * 3.5, lx = (rand() - 0.5) * 0.7, lz = (rand() - 0.5) * 0.7, wood = [], limbs = [], tint = new THREE.Color(0.9, 0.84, 0.8);
    const axis = (y) => { const t = y / H; return new THREE.Vector3(lx * t * t, y, lz * t * t); }, rad = (y) => 0.03 + 0.17 * Math.pow(1 - y / H, 0.8);
    for (let i = 0; i < 6; i++) limb(wood, axis(H * i / 6), axis(H * (i + 1) / 6), rad(H * i / 6), rad(H * (i + 1) / 6), tint, 9);
    const y0 = H * (0.42 + rand() * 0.08), F = new Foliage(axis((y0 + H) / 2), 0.6, 0.35), col = new THREE.Color(), d2 = new THREE.Vector3(), wA = new THREE.Vector3(), wB = new THREE.Vector3();
    const tuft = (q, d, size, shade) => {
      wA.crossVectors(d, UP); if (wA.lengthSq() < 0.01) wA.set(1, 0, 0); wA.normalize(); wB.crossVectors(wA, d).normalize();
      const o = new THREE.Vector3().copy(q).addScaledVector(d, -0.22 * size);
      col.setHSL(0.24 + rand() * 0.07, 0.2 + rand() * 0.12, Math.min(0.9, (0.5 + rand() * 0.2) * shade)).convertSRGBToLinear(); F.card(o, wA, d, 1.35 * size, 1.5 * size, col);
      col.setHSL(0.24 + rand() * 0.07, 0.2 + rand() * 0.12, Math.min(0.9, (0.44 + rand() * 0.18) * shade)).convertSRGBToLinear(); F.card(o, wB, d, 1.2 * size, 1.5 * size, col);
    };
    for (let y = y0; y < H - 0.25; y += 0.42 + rand() * 0.3) {
      const t = (y - y0) / (H - y0), nb = t > 0.85 ? 4 : 5 + Math.floor(rand() * 2), a0 = rand() * 6.283, base = axis(y);
      for (let j = 0; j < nb; j++) {
        const az = a0 + j * 6.283 / nb + (rand() - 0.5) * 0.6, el = -0.12 + 0.87 * t + (rand() - 0.5) * 0.24;
        const L = (0.6 + 1.9 * (1 - Math.pow(t, 1.3))) * (0.8 + rand() * 0.4) * (t < 0.12 ? 0.75 : 1);
        const d = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
        d2.set(Math.cos(az) * Math.cos(el + 0.3), Math.sin(el + 0.3), Math.sin(az) * Math.cos(el + 0.3));
        const p1 = new THREE.Vector3().copy(base).addScaledVector(d, L * 0.55), p2 = new THREE.Vector3().copy(p1).addScaledVector(d2, L * 0.45), r0 = 0.045 * (1 - t * 0.5);
        limb(limbs, base, p1, r0, r0 * 0.6, tint, 5); limb(limbs, p1, p2, r0 * 0.6, 0.008, tint, 5);
        const size = 0.78 + 0.3 * (1 - t), shade = 0.62 + 0.4 * Math.min(1, L / 2.2) + 0.12 * t;
        tuft(new THREE.Vector3().lerpVectors(base, p1, 0.72), d, size * Math.min(1, 0.55 + L * 0.3), shade * 0.8);
        if (L > 1.2) tuft(new THREE.Vector3().lerpVectors(p1, p2, 0.35), d2, size, shade * 0.9);
        tuft(p2, d2.clone(), size * 1.05, shade);
      }
    }
    const top = axis(H);
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + rand(); tuft(top, new THREE.Vector3(Math.cos(a) * 0.35, 0.94, Math.sin(a) * 0.35).normalize(), 0.8, 1.1); }
    return { wood: mergeDone(wood), limbs: mergeDone(limbs), leaf: F.geometry() };
  }
  /* a street tree: a short forked trunk under a round crown of leaf sprays, with a dark heart so the sky does not show through */
  function round(seed) {
    const rand = U.rng(seed), H = 2.5 + rand() * 0.9, wood = [], cores = [], tint = new THREE.Color(0.72, 0.72, 0.7), top = new THREE.Vector3((rand() - 0.5) * 0.3, H, (rand() - 0.5) * 0.3);
    limb(wood, new THREE.Vector3(0, 0, 0), top, 0.2, 0.14, tint, 9);
    const blobs = [{ c: new THREE.Vector3(top.x, H + 1.7 + rand() * 0.4, top.z), r: 1.5 + rand() * 0.3 }], nl = 3 + Math.floor(rand() * 2), a0 = rand() * 6.283;
    for (let j = 0; j < nl; j++) {
      const az = a0 + j * 6.283 / nl + (rand() - 0.5) * 0.5, el = 0.6 + rand() * 0.35, L = 1.5 + rand() * 0.6;
      const e = new THREE.Vector3(top.x + Math.cos(az) * Math.cos(el) * L, H + Math.sin(el) * L, top.z + Math.sin(az) * Math.cos(el) * L);
      limb(wood, top, e, 0.11, 0.04, tint, 6);
      blobs.push({ c: new THREE.Vector3(e.x + Math.cos(az) * 0.4, e.y + 0.35, e.z + Math.sin(az) * 0.4), r: 1.15 + rand() * 0.35 });
    }
    const mid = new THREE.Vector3(top.x, H + 1.4, top.z), F = new Foliage(mid, 0.8, 0.3), col = new THREE.Color(), d = new THREE.Object3D(), v = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), ax = new THREE.Vector3(), ay = new THREE.Vector3();
    for (const b of blobs) {
      for (let i = 0; i < 34; i++) {
        const u = rand() * 1.7 - 0.7, a = rand() * 6.283, q = Math.sqrt(Math.max(0, 1 - Math.min(1, u * u)));
        v.set(q * Math.cos(a), Math.max(-1, Math.min(1, u)), q * Math.sin(a)).normalize();
        const k = 0.72 + rand() * 0.34, s = 1.0 + rand() * 0.55;
        d.position.set(b.c.x + v.x * b.r * k, b.c.y + v.y * b.r * k * 0.82, b.c.z + v.z * b.r * k);
        d.quaternion.setFromUnitVectors(Z, v); d.rotateZ(rand() * 6.283); d.rotateX((rand() - 0.5) * 0.9); d.updateMatrix();
        ax.setFromMatrixColumn(d.matrix, 0); ay.setFromMatrixColumn(d.matrix, 1);
        const shade = 0.58 + 0.5 * U.clamp((d.position.y - (H + 0.3)) / 2.8, 0, 1);
        col.setHSL(0.23 + rand() * 0.08, 0.3 + rand() * 0.14, Math.min(0.92, (0.58 + rand() * 0.26) * shade)).convertSRGBToLinear();
        F.card(v.copy(d.position).addScaledVector(ay, -s / 2), ax, ay, s, s, col);
      }
      cores.push({ geo: new THREE.IcosahedronGeometry(b.r * 0.66, 1), matrix: new THREE.Matrix4().makeTranslation(b.c.x, b.c.y, b.c.z) });
    }
    return { wood: mergeDone(wood), leaf: F.geometry(), core: mergeDone(cores) };
  }
  P.tree = (e) => {
    const m = mats(), g = new THREE.Group(), v = (e.v || 0) % 3;
    const t = e.k ? cachedGeo('treeRound' + v, () => round(517 + v * 61)) : cachedGeo('treePine' + v, () => pine(311 + v * 97));
    g.add(shadow(new THREE.Mesh(t.wood, m.bark)));
    const leaf = shadow(new THREE.Mesh(t.leaf, e.k ? m.leaves : m.needles)); leaf.customDepthMaterial = e.k ? m.leavesDepth : m.needlesDepth; g.add(leaf);
    const crown = [leaf];
    if (t.limbs) { const limbs = shadow(new THREE.Mesh(t.limbs, m.bark)); g.add(limbs); crown.push(limbs); }
    if (t.core) { const core = shadow(new THREE.Mesh(t.core, m.core)); g.add(core); crown.push(core); }
    g.userData.occ = [{ box: [-4.8, 4.8, 1.2, 15, -4.8, 4.8], meshes: crown }];         // the crown hides when it blocks the view; the trunk stays
    return g;
  };

  /* ---------- a parked motorbike (an underbone, the kind every street is full of), leaning on its stand ----------
     Wire wheels, a leg shield that wraps round the rider's shins, a pointed front mudguard, the lamp in the
     handlebar cowl, a long seat over a body that sweeps up to the tail, and a bright silencer.
     Three shared geometries: the painted panels, the dark and coloured trim, and the bright metal. */
  const MOTO = ['#b3161d', '#e9e9e4', '#16181b', '#1f4fa0', '#8d939a', '#6b1520'];
  const motoGeo = () => cachedGeo('moto', () => {
    const paint = [], trim = [], chrome = [], V = (x, y, z) => new THREE.Vector3(x, y, z), I = new THREE.Matrix4();
    const TR = (x, y, z, rx, ry, rz, s) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), s ? V(s[0], s[1], s[2]) : V(1, 1, 1));
    const rod = (list, col, a, b, r, r2, seg) => {
      const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
      list.push({ geo: new THREE.CylinderGeometry(r2 == null ? r : r2, r, len, seg || 8), matrix: new THREE.Matrix4().compose(V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), V(1, 1, 1)), color: col });
    };
    // a smooth skin through rows of points; it faces along `dir`, or outward when it closes on itself
    const sheet = (rows, dir) => {
      const C = rows[0].length, pos = [], idx = [], g = new THREE.BufferGeometry();
      for (const r of rows) for (const p of r) pos.push(p[0], p[1], p[2]);
      for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < C - 1; j++) { const a = i * C + j, b = a + 1, c = a + C, d = c + 1; idx.push(a, c, b, b, c, d); }
      const p = pos, c0 = V(0, 0, 0), A = V(), B = V(), D = V(), n = V(); let sum = 0;
      for (let i = 0; i < p.length; i += 3) c0.x += p[i], c0.y += p[i + 1], c0.z += p[i + 2];
      c0.multiplyScalar(3 / p.length);
      for (let t = 0; t < idx.length; t += 3) {
        A.set(p[idx[t] * 3], p[idx[t] * 3 + 1], p[idx[t] * 3 + 2]); B.set(p[idx[t + 1] * 3], p[idx[t + 1] * 3 + 1], p[idx[t + 1] * 3 + 2]); D.set(p[idx[t + 2] * 3], p[idx[t + 2] * 3 + 1], p[idx[t + 2] * 3 + 2]);
        n.subVectors(B, A).cross(D.clone().sub(A)); sum += dir ? n.dot(dir) : n.dot(A.add(B).add(D).multiplyScalar(1 / 3).sub(c0));
      }
      if (sum < 0) for (let t = 0; t < idx.length; t += 3) { const q = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = q; }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
      return g;
    };
    // a rounded body: stations along x, each [x, centre y, half height, half width, centre z]; closed at both ends
    const hull = (st, pw) => {
      const K = 14, S = (v) => Math.sign(v) * Math.pow(Math.abs(v), pw || 0.6), rows = [];
      const ring = (s, k) => { const out = []; for (let i = 0; i <= K; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / K; out.push([s[0], s[1] + s[2] * k * S(Math.sin(a)), (s[4] || 0) + s[3] * k * S(Math.cos(a))]); } return out; };
      rows.push(ring(st[0], 0)); for (const s of st) rows.push(ring(s, 1)); rows.push(ring(st[st.length - 1], 0));
      return sheet(rows, null);
    };
    const BLACK = 0x141516, SEAT = 0x1c1c1f, ENG = 0x3a3d41, SILVER = 0xb4b8bc, RED = 0xa01318, WHITE = 0xe8e8e2, AMBER = 0xd98a1c, AY = 0.285;
    // wire wheels: a narrow tyre on a bright rim, spokes laced from the hub flanges
    for (const wx of [-0.615, 0.615]) {
      trim.push({ geo: new THREE.TorusGeometry(0.243, 0.042, 10, 28), matrix: TR(wx, AY, 0), color: BLACK });
      chrome.push({ geo: new THREE.TorusGeometry(0.203, 0.013, 6, 28), matrix: TR(wx, AY, 0) });
      chrome.push({ geo: new THREE.CylinderGeometry(0.2, 0.2, 0.046, 28, 1, true), matrix: TR(wx, AY, 0, Math.PI / 2) });
      trim.push({ geo: new THREE.CylinderGeometry(0.062, 0.062, 0.09, 16), matrix: TR(wx, AY, 0, Math.PI / 2), color: SILVER });
      for (let k = 0; k < 18; k++) {
        const a = k * 6.283 / 18, sd = k % 2 ? 1 : -1, e = a + sd * 0.5;
        rod(chrome, null, [wx + Math.cos(a) * 0.058, AY + Math.sin(a) * 0.058, sd * 0.04], [wx + Math.cos(e) * 0.198, AY + Math.sin(e) * 0.198, 0], 0.0035, 0.0035, 4);
      }
    }
    // mudguards: a pointed one over the front wheel, a plain black one behind
    const guard = (wx, t0, t1, R0, wMax, beak) => {
      const top = [], under = [];
      for (let i = 0; i <= 12; i++) {
        const th = t0 + (t1 - t0) * i / 12, f = Math.min(1, 0.28 + (th - t0) / 0.55, 0.7 + (t1 - th) / 0.6), w = wMax * f, a = [], b = [];
        for (let j = 0; j <= 6; j++) {
          const sv = -1 + j / 3, r = R0 - 0.045 * sv * sv + (beak && th < t0 + 0.3 ? (t0 + 0.3 - th) * 0.09 : 0);
          a.push([wx + Math.cos(th) * r, AY + Math.sin(th) * r, w * sv]); b.push([wx + Math.cos(th) * (r - 0.007), AY + Math.sin(th) * (r - 0.007), w * sv]);
        }
        top.push(a); under.push(b);
      }
      return [sheet(top, V(0, 1, 0)), sheet(under, V(0, -1, 0))];
    };
    const fg = guard(0.615, 0.22, 2.7, 0.338, 0.078, true), rg = guard(-0.615, 0.7, 2.25, 0.33, 0.075, false);
    paint.push({ geo: fg[0], matrix: I }); trim.push({ geo: fg[1], matrix: I, color: BLACK });
    trim.push({ geo: rg[0], matrix: I, color: BLACK }, { geo: rg[1], matrix: I, color: BLACK });
    // the leg shield: widest at the knees, its wings swept back; painted outside, black within
    const shield = (off) => {
      const rows = [];
      for (let i = 0; i <= 9; i++) {
        const t = i / 9, y = 0.27 + 0.69 * t, xc = 0.335 + 0.15 * t - off, w = 0.2 + 0.3 * t * (1 - t) - 0.08 * t * t, dep = 0.22 - 0.14 * t, row = [];
        for (let j = 0; j <= 10; j++) { const sv = -1 + j / 5; row.push([xc - dep * Math.pow(Math.abs(sv), 1.7), y, w * sv]); }
        rows.push(row);
      }
      return rows;
    };
    paint.push({ geo: sheet(shield(0), V(1, 0, 0)), matrix: I }); trim.push({ geo: sheet(shield(0.012), V(-1, 0, 0)), matrix: I, color: BLACK });
    // forks
    for (const z of [-0.085, 0.085]) { rod(chrome, null, [0.54, 0.54, z], [0.445, 0.86, z], 0.016); rod(trim, SILVER, [0.615, AY, z], [0.54, 0.54, z], 0.023, 0.021); }
    // the handlebar cowl with the lamp in its nose, winkers either side
    paint.push({ geo: hull([[0.3, 1.0, 0.04, 0.1], [0.38, 1.02, 0.075, 0.16], [0.48, 1.02, 0.085, 0.155], [0.57, 1.0, 0.08, 0.13], [0.605, 0.995, 0.06, 0.095]]), matrix: I });
    chrome.push({ geo: new THREE.SphereGeometry(1, 14, 10), matrix: TR(0.596, 0.995, 0, 0, 0, 0, [0.034, 0.07, 0.098]) });
    for (const z of [-0.125, 0.125]) trim.push({ geo: new THREE.SphereGeometry(1, 10, 8), matrix: TR(0.555, 0.975, z, 0, 0, 0, [0.03, 0.028, 0.04]), color: AMBER });
    trim.push({ geo: new THREE.BoxGeometry(0.09, 0.02, 0.13), matrix: TR(0.37, 1.098, 0, 0, 0, 0.2), color: BLACK });
    for (const z of [-1, 1]) {
      rod(trim, BLACK, [0.37, 1.055, z * 0.15], [0.365, 1.055, z * 0.34], 0.016);
      rod(chrome, null, [0.4, 1.04, z * 0.2], [0.43, 1.03, z * 0.33], 0.005, 0.005, 5);                           // the lever
      rod(trim, BLACK, [0.38, 1.07, z * 0.2], [0.365, 1.2, z * 0.265], 0.006, 0.006, 5);
      trim.push({ geo: new THREE.SphereGeometry(1, 12, 8), matrix: TR(0.362, 1.23, z * 0.285, 0, 0, 0, [0.014, 0.042, 0.068]), color: BLACK });
    }
    // the frame cover, the engine slung under it, pegs and stand
    trim.push({ geo: hull([[0.0, 0.5, 0.07, 0.09], [0.16, 0.47, 0.09, 0.1], [0.3, 0.42, 0.09, 0.09]]), matrix: I, color: SILVER });
    trim.push({ geo: hull([[-0.12, 0.31, 0.08, 0.11], [0, 0.31, 0.1, 0.14], [0.14, 0.31, 0.09, 0.13], [0.22, 0.32, 0.06, 0.09]]), matrix: I, color: ENG });
    rod(trim, SILVER, [0.2, 0.33, 0], [0.37, 0.36, 0], 0.058, 0.05, 12); rod(trim, ENG, [0.37, 0.36, 0], [0.4, 0.365, 0], 0.056, 0.056, 12);
    rod(trim, BLACK, [0.02, 0.24, -0.25], [0.02, 0.24, 0.25], 0.011);
    for (const z of [-1, 1]) rod(trim, BLACK, [0.02, 0.24, z * 0.17], [0.02, 0.24, z * 0.255], 0.019);
    rod(trim, BLACK, [-0.02, 0.25, 0.12], [-0.1, 0.012, 0.27], 0.011);
    // the body sweeping up to the tail, a black belly under it, and the long seat
    paint.push({ geo: hull([[0.1, 0.6, 0.1, 0.115], [-0.15, 0.64, 0.11, 0.15], [-0.45, 0.7, 0.1, 0.155], [-0.75, 0.77, 0.07, 0.13], [-0.93, 0.81, 0.04, 0.08]]), matrix: I });
    trim.push({ geo: hull([[0.05, 0.47, 0.05, 0.1], [-0.2, 0.48, 0.06, 0.12], [-0.5, 0.52, 0.05, 0.11], [-0.7, 0.57, 0.03, 0.08]]), matrix: I, color: BLACK });
    trim.push({ geo: hull([[0.15, 0.715, 0.035, 0.1], [0, 0.735, 0.045, 0.135], [-0.3, 0.775, 0.05, 0.15], [-0.6, 0.83, 0.045, 0.14], [-0.74, 0.845, 0.03, 0.1]], 0.75), matrix: I, color: SEAT });
    // grab rail, tail lamp, the long rear mudguard with the plate
    for (const z of [-1, 1]) { rod(trim, BLACK, [-0.5, 0.8, z * 0.155], [-0.93, 0.875, z * 0.125], 0.013); rod(trim, BLACK, [-0.93, 0.875, z * 0.125], [-0.985, 0.87, 0], 0.013); }
    trim.push({ geo: new THREE.SphereGeometry(1, 12, 8), matrix: TR(-0.955, 0.8, 0, 0, 0, 0, [0.04, 0.035, 0.085]), color: RED });
    for (const z of [-0.115, 0.115]) trim.push({ geo: new THREE.SphereGeometry(1, 8, 6), matrix: TR(-0.93, 0.745, z, 0, 0, 0, [0.03, 0.024, 0.035]), color: AMBER });
    trim.push({ geo: new THREE.BoxGeometry(0.018, 0.32, 0.15), matrix: TR(-0.97, 0.6, 0, 0, 0, 0.32), color: BLACK });
    trim.push({ geo: new THREE.BoxGeometry(0.01, 0.115, 0.175), matrix: TR(-0.995, 0.56, 0, 0, 0, 0.32), color: WHITE });
    // swing arm, chain case, spring units
    for (const z of [-0.1, 0.1]) rod(trim, BLACK, [-0.08, 0.3, z], [-0.615, AY, z], 0.02);
    trim.push({ geo: hull([[-0.6, 0.31, 0.04, 0.02, 0.118], [-0.35, 0.34, 0.045, 0.02, 0.118], [-0.08, 0.34, 0.035, 0.02, 0.118]]), matrix: I, color: BLACK });
    for (const z of [-0.13, 0.13]) { rod(chrome, null, [-0.6, 0.33, z], [-0.48, 0.66, z], 0.024); rod(trim, BLACK, [-0.48, 0.66, z], [-0.465, 0.7, z], 0.016); }
    // exhaust: the pipe from the engine, a long tapered silencer and its guard
    rod(chrome, null, [0.27, 0.27, -0.07], [0.0, 0.215, -0.155], 0.018);
    rod(chrome, null, [0.0, 0.215, -0.16], [-0.8, 0.42, -0.178], 0.035, 0.058, 12);
    trim.push({ geo: new THREE.BoxGeometry(0.36, 0.065, 0.012), matrix: TR(-0.46, 0.335, -0.236, 0, 0, -0.25), color: BLACK });
    return { paint: mergeDone(paint), trim: mergeDone(trim), chrome: mergeDone(chrome), helmet: new THREE.SphereGeometry(0.135, 14, 9, 0, 6.283, 0, 1.95) };
  });
  P.moto = (e) => {
    const m = mats(), g = new THREE.Group(), lean = new THREE.Group(), ci = (e.c || 0) % MOTO.length, G = motoGeo();
    const paint = (i) => m.paint[i] || (m.paint[i] = new THREE.MeshStandardMaterial({ color: TS.C(MOTO[i]), roughness: 0.3, metalness: 0.2, envMapIntensity: 1.1 }));
    lean.add(shadow(new THREE.Mesh(G.paint, paint(ci))), shadow(new THREE.Mesh(G.trim, m.trim)), shadow(new THREE.Mesh(G.chrome, m.chrome)));
    if (ci % 3 === 0) { const h = shadow(new THREE.Mesh(G.helmet, paint((ci + 2) % MOTO.length))); h.position.set(-0.3, 0.9, 0); h.rotation.set(0.1, 0.4, -0.12); lean.add(h); }   // a helmet left on the seat
    lean.rotation.x = 0.1; lean.position.z = 0.04;
    g.add(lean);
    return g;
  };
})();
