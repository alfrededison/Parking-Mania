'use strict';
/* Parking Mania — core: namespace, maths, collision helpers, vehicle catalogue */
const TS = window.TS = {};
// a name from a code or a link must be one of the table's own keys, never 'toString' or 'constructor'
TS.own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
(function () {
  const U = TS.U = {};
  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.smooth = t => { t = U.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  U.rad = d => d * Math.PI / 180;
  U.deg = r => r * 180 / Math.PI;
  U.wrapPi = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
  U.round = (v, step) => Math.round(v / step) * step;
  U.rng = seed => {
    let s = seed >>> 0;
    return () => {
      s = s + 0x6D2B79F5 | 0;
      let t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };
  U.hash3 = (x, y, z) => { const v = Math.sin(Math.round(x * 50) * 12.9898 + Math.round(y * 50) * 78.233 + Math.round(z * 50) * 37.719) * 43758.5453; return v - Math.floor(v); };
  const tr = (s) => typeof s === 'string' && TS.t ? TS.t(s) : s;      // fixed interface text is looked up in the current language
  U.el = (tag, attrs, kids) => {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === 'class') e.className = attrs[k];
      else if (k === 'text') e.textContent = tr(attrs[k]);
      else if (k === 'title' || k === 'aria-label' || k === 'placeholder') e.setAttribute(k, tr(attrs[k]));
      else if (k === 'html') e.innerHTML = attrs[k];
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    if (kids) for (const c of [].concat(kids)) if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(tr(c)) : c);
    return e;
  };
  U.$ = s => document.querySelector(s);

  /* ---------- 2D geometry on the ground plane: points are [x, z] ----------
     heading h: forward = (cos h, sin h), right-hand side = (-sin h, cos h)   */
  U.toWorld = (cx, cz, h, lx, lz) => {
    const c = Math.cos(h), s = Math.sin(h);
    return [cx + lx * c - lz * s, cz + lx * s + lz * c];
  };
  U.toLocal = (cx, cz, h, wx, wz) => {
    const c = Math.cos(h), s = Math.sin(h), dx = wx - cx, dz = wz - cz;
    return [dx * c + dz * s, -dx * s + dz * c];
  };
  /* rectangle of len (along heading) × wid, optional 45° corner chamfer */
  U.rectPoly = (cx, cz, h, len, wid, ch) => {
    const hl = len / 2, hw = wid / 2, pts = [];
    const L = ch ? [[hl - ch, -hw], [hl, -hw + ch], [hl, hw - ch], [hl - ch, hw], [-hl + ch, hw], [-hl, hw - ch], [-hl, -hw + ch], [-hl + ch, -hw]]
      : [[hl, -hw], [hl, hw], [-hl, hw], [-hl, -hw]];
    for (const p of L) pts.push(U.toWorld(cx, cz, h, p[0], p[1]));
    return pts;
  };
  U.circlePoly = (cx, cz, r, n) => {
    const pts = [];
    for (let i = 0; i < (n || 8); i++) { const a = i / (n || 8) * Math.PI * 2 + 0.3; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
    return pts;
  };
  /* Separating-axis test for convex polygons. Returns null or the minimum
     translation {nx,nz,depth} that moves A out of B. */
  U.sat = (A, B) => {
    let best = Infinity, bx = 0, bz = 0;
    for (let p = 0; p < 2; p++) {
      const P = p ? B : A;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length];
        let nx = -(b[1] - a[1]), nz = b[0] - a[0];
        const l = Math.hypot(nx, nz); if (l < 1e-9) continue; nx /= l; nz /= l;
        let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
        for (let k = 0; k < A.length; k++) { const d = A[k][0] * nx + A[k][1] * nz; if (d < minA) minA = d; if (d > maxA) maxA = d; }
        for (let k = 0; k < B.length; k++) { const d = B[k][0] * nx + B[k][1] * nz; if (d < minB) minB = d; if (d > maxB) maxB = d; }
        const o1 = maxA - minB, o2 = maxB - minA;
        if (o1 <= 0 || o2 <= 0) return null;
        if (o1 < best) { best = o1; bx = -nx; bz = -nz; }
        if (o2 < best) { best = o2; bx = nx; bz = nz; }
      }
    }
    return { nx: bx, nz: bz, depth: best };
  };
  function ptSeg(px, pz, a, b, out) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    let t = l2 ? ((px - a[0]) * dx + (pz - a[1]) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    out[1] = a[0] + dx * t; out[2] = a[1] + dz * t;
    out[0] = Math.hypot(px - out[1], pz - out[2]);
  }
  const _ps = [0, 0, 0];
  U.ptSeg = ptSeg;
  /* closest distance between two non-overlapping convex polygons */
  U.polyDist = (A, B) => {
    const best = { d: Infinity, ax: 0, az: 0, bx: 0, bz: 0 };
    for (let k = 0; k < A.length; k++) for (let i = 0; i < B.length; i++) {
      ptSeg(A[k][0], A[k][1], B[i], B[(i + 1) % B.length], _ps);
      if (_ps[0] < best.d) { best.d = _ps[0]; best.ax = A[k][0]; best.az = A[k][1]; best.bx = _ps[1]; best.bz = _ps[2]; }
    }
    for (let k = 0; k < B.length; k++) for (let i = 0; i < A.length; i++) {
      ptSeg(B[k][0], B[k][1], A[i], A[(i + 1) % A.length], _ps);
      if (_ps[0] < best.d) { best.d = _ps[0]; best.ax = _ps[1]; best.az = _ps[2]; best.bx = B[k][0]; best.bz = B[k][1]; }
    }
    return best;
  };
  U.pointInPoly = (x, z, P) => {
    let inside = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const a = P[i], b = P[j];
      if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  };
  U.polyRadius = (P, cx, cz) => { let r = 0; for (const p of P) r = Math.max(r, Math.hypot(p[0] - cx, p[1] - cz)); return r; };

  /* ---------- vehicle catalogue ----------
     Profiles are fractions of length measured from the front bumper.
     Heights are metres. wbr = wheelbase / length.                        */
  TS.STYLES = {
    city: {
      name: 'City car', blurb: 'Short, narrow, turns on the spot', L: 3.62, W: 1.65, H: 1.5, wbr: 0.655, r: 0.292, tw: 0.185, clr: 0.16, lock: 36,
      cowl: 0.27, roofF: 0.435, roofR: 0.85, deck: 0.96, nose: 0.72, cowlY: 0.99, deckY: 1.04, tailY: 0.95, beltR: 1.02, winRear: 0.8, pillars: [0.565], tumble: 0.76
    },
    hatch: {
      name: 'Hatchback', blurb: 'The everyday family five-door', L: 4.28, W: 1.79, H: 1.46, wbr: 0.615, r: 0.318, tw: 0.205, clr: 0.155, lock: 35,
      cowl: 0.27, roofF: 0.425, roofR: 0.83, deck: 0.955, nose: 0.67, cowlY: 0.945, deckY: 1.0, tailY: 0.92, beltR: 0.975, winRear: 0.8, pillars: [0.52, 0.675], tumble: 0.74
    },
    sedan: {
      name: 'Saloon', blurb: 'Long boot you cannot see', L: 4.76, W: 1.85, H: 1.44, wbr: 0.597, r: 0.332, tw: 0.225, clr: 0.15, lock: 34.5,
      cowl: 0.285, roofF: 0.435, roofR: 0.7, deck: 0.86, nose: 0.66, cowlY: 0.93, deckY: 1.02, tailY: 0.95, beltR: 0.95, winRear: 0.795, pillars: [0.5, 0.655], tumble: 0.73
    },
    suv: {
      name: 'SUV', blurb: 'Tall and wide, with fat pillars', L: 4.95, W: 1.98, H: 1.74, wbr: 0.598, r: 0.385, tw: 0.255, clr: 0.215, lock: 34,
      cowl: 0.262, roofF: 0.395, roofR: 0.875, deck: 0.968, nose: 0.9, cowlY: 1.14, deckY: 1.22, tailY: 1.1, beltR: 1.19, winRear: 0.84, pillars: [0.49, 0.67], tumble: 0.77, clad: true
    },
    pickup: {
      name: 'Pickup', blurb: 'Long wheelbase, lazy steering', L: 5.6, W: 2.02, H: 1.86, wbr: 0.615, r: 0.405, tw: 0.265, clr: 0.235, lock: 33,
      cowl: 0.245, roofF: 0.355, roofR: 0.52, deck: 0.562, nose: 0.96, cowlY: 1.2, deckY: 1.25, tailY: 1.22, beltR: 1.23, winRear: 0.5, pillars: [0.425], tumble: 0.79, clad: true, bed: [0.585, 0.982]
    },
    van: {
      name: 'Panel van', blurb: 'No rear window. Mirrors only', L: 5.95, W: 2.05, H: 2.08, wbr: 0.61, r: 0.36, tw: 0.235, clr: 0.19, lock: 33,
      cowl: 0.1, roofF: 0.205, roofR: 0.978, deck: 0.996, nose: 0.92, cowlY: 1.24, deckY: 1.3, tailY: 1.22, beltR: 1.25, winRear: 0.335, pillars: [], tumble: 0.9, noRearGlass: true, capF: 0.3, capR: 0.16
    }
  };
  TS.STYLE_KEYS = ['city', 'hatch', 'sedan', 'suv', 'pickup', 'van'];
  TS.PAINTS = [
    { n: 'Signal red', c: '#b3161d' }, { n: 'Harbour blue', c: '#17479e' }, { n: 'Chalk white', c: '#e9e9e4' },
    { n: 'Gunmetal', c: '#3a3f47' }, { n: 'Taxi yellow', c: '#e8b10c' }, { n: 'Racing green', c: '#12492f' },
    { n: 'Silver', c: '#a9aeb4' }, { n: 'Jet black', c: '#0d0e10' }, { n: 'Burnt orange', c: '#c9520f' }, { n: 'Glacier teal', c: '#1f7f86' }
  ];
  TS.TRAFFIC_PAINTS = ['#e4e4df', '#e4e4df', '#a5aab0', '#a5aab0', '#3c4148', '#101113', '#101113', '#1c3f7a', '#7d1319', '#5b6068', '#283a31', '#8a7a62', '#c8ccd0'];

  /* resolved dimensions for a {style, L, W} choice */
  TS.carSpec = (c) => {
    const st = TS.own(TS.STYLES, c.style) ? TS.STYLES[c.style] : TS.STYLES.sedan;
    const L = c.L || st.L, W = c.W || st.W;
    const sc = L / st.L;                         // wheels scale gently with length
    const r = st.r * U.lerp(1, sc, 0.35);
    const wb = L * st.wbr;
    const fo = (L - wb) * 0.47;                  // front overhang
    const lock = U.rad(st.lock);
    const track = W - st.tw - 0.03;
    const rr = wb / Math.tan(lock);              // rear-axle-centre turn radius at full lock
    const turn = 2 * Math.hypot(rr + track / 2, wb) + st.tw; // kerb-to-kerb circle
    return {
      style: TS.own(TS.STYLES, c.style) ? c.style : 'sedan', st, L, W, H: st.H, wb, r, tw: st.tw, track, lock,
      xF: L / 2 - fo, xR: L / 2 - fo - wb, turn
    };
  };
})();
/* three r128 treats bare hex colours as linear; author everything in sRGB */
TS.C = (hex) => new THREE.Color(hex).convertSRGBToLinear();
