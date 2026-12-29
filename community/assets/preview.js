'use strict';
/* Parking Mania — 2.5D Architectural Top-Down Preview Renderer
   Pure Canvas 2D with procedural asphalt grain, directional sun/shadows,
   oblique height extrusion, depth sorting, wet rain reflections, and dusk/night glow.
   The game's Scenarios dialog loads this file too (see index.html and sw.js one level up). */
(function () {
  const CAR_DIMS = {
    city: { L: 3.62, W: 1.65, H: 1.5 },
    hatch: { L: 4.28, W: 1.79, H: 1.46 },
    sedan: { L: 4.76, W: 1.85, H: 1.44 },
    suv: { L: 4.95, W: 1.98, H: 1.74 },
    pickup: { L: 5.6, W: 2.02, H: 1.86 },
    van: { L: 5.95, W: 2.05, H: 2.08 },
  };

  // Exact pastel townhouse palette from js/buildings.js
  const HOUSE_WALLS = ['#e7d39a', '#d5e3d8', '#efcfbf', '#c7d7e8', '#ece6d8', '#e4b483', '#bccfa9', '#d6c3df'];
  const HOUSE_SIDES = ['#d9d4c8', '#cfd4cc', '#d8cbc2', '#ccd2d8'];
  const MOTO_COLORS = ['#b32026', '#22487a', '#d9d8d2', '#26292e', '#d6911e', '#2f6b47'];
  const UPPER_CAR_COLORS = ['#d8d9d4', '#8e96a0', '#31363d', '#1c3f7a', '#7d1319', '#5a6068'];
  const AWNING_COLORS = ['#b8322a', '#1e56b8', '#2a7b4f', '#c96f1a', '#7b356e', '#2a6b7a', '#8c3c28', '#3c4959'];

  // Deterministic pseudo-random for stable textures, puddles, and rooftop details
  function hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return [150, 154, 160];
    const v = parseInt(m[1], 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }

  function rgba(rgb, a) {
    return `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${a})`;
  }

  function shade(hex, factor) {
    const [r, g, b] = hexToRgb(hex);
    const clamp = (x) => Math.max(0, Math.min(255, Math.round(x)));
    return `rgb(${clamp(r * factor)},${clamp(g * factor)},${clamp(b * factor)})`;
  }

  function mix(hexA, hexB, t) {
    const a = hexToRgb(hexA), b = hexToRgb(hexB);
    return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
  }

  // Pre-baked procedural tarmac grain tile (shared across all previews)
  let asphaltPatternCanvas = null;
  function getAsphaltTile() {
    if (asphaltPatternCanvas) return asphaltPatternCanvas;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    const img = g.createImageData(128, 128);
    const d = img.data;
    for (let i = 0; i < 128 * 128; i++) {
      const n = hash(i * 1.13);
      const n2 = hash(i * 0.37 + 91.2);
      const v = Math.floor(110 + (n - 0.5) * 44 + (n2 > 0.96 ? 38 : 0) - (n2 < 0.04 ? 28 : 0));
      const p = i * 4;
      d[p] = v;
      d[p + 1] = v;
      d[p + 2] = v + 2;
      d[p + 3] = 28;
    }
    g.putImageData(img, 0, 0);
    asphaltPatternCanvas = c;
    return c;
  }

  // Time-of-day lighting & palette presets
  const ENV = {
    day: {
      bg: '#4b5548',       // soft grassy/paved surround
      tarmac: '#4b5159',
      tarmacEdge: '#3a3f46',
      grid: 'rgba(255,255,255,0.045)',
      shadowCol: 'rgba(14, 19, 28, 0.34)',
      shX: 0.42, shY: 0.48, // crisp midday shadow direction
      tint: 1.0,
      ambientGlow: 'rgba(255, 248, 224, 0.14)',
      headlightAlpha: 0,
      windowGlow: 0,
    },
    dusk: {
      bg: '#3f363c',
      tarmac: '#443e46',
      tarmacEdge: '#2e2932',
      grid: 'rgba(255,205,150,0.05)',
      shadowCol: 'rgba(20, 13, 30, 0.46)',
      shX: 0.85, shY: 0.62, // dramatic golden hour shadow
      tint: 0.92,
      ambientGlow: 'rgba(255, 160, 82, 0.24)',
      headlightAlpha: 0.28,
      windowGlow: 0.55,
    },
    night: {
      bg: '#161b24',
      tarmac: '#232833',
      tarmacEdge: '#151820',
      grid: 'rgba(130,170,255,0.055)',
      shadowCol: 'rgba(4, 6, 12, 0.58)',
      shX: 0.34, shY: 0.38,
      tint: 0.66,
      ambientGlow: 'rgba(92, 130, 210, 0.14)',
      headlightAlpha: 0.52,
      windowGlow: 0.95,
    },
  };

  // Approximate footprint radius for camera auto-fitting
  function itemBounds(it, player) {
    const x = Number(it.x) || 0;
    const z = Number(it.z) || 0;
    const r = (Number(it.r) || 0) * Math.PI / 180;
    let l = 1, w = 1;
    switch (it.t) {
      case 'start': { const d = CAR_DIMS[player.style] || CAR_DIMS.sedan; l = Number(player.L) || d.L; w = Number(player.W) || d.W; break; }
      case 'car': { const d = CAR_DIMS[it.style] || CAR_DIMS.hatch; l = d.L; w = d.W; break; }
      case 'target': l = Number(it.l) || 5; w = Number(it.w) || 2.5; break;
      case 'bays': {
        const ang = Math.max(30, Math.min(90, Number(it.ang) || 90)) * Math.PI / 180;
        const n = Math.max(1, Number(it.n) || 5);
        const bw = Number(it.w) || 2.5, bl = Number(it.l) || 5;
        const d = bl * Math.sin(ang), p = bw / Math.sin(ang);
        l = n * p + Math.abs(d / Math.tan(ang)); w = d;
        break;
      }
      case 'ramp': l = Number(it.l) || 10; w = Number(it.w) || 4.4; break;
      case 'garage': l = (Number(it.rl) || 1.8) + (Number(it.l) || 6.2); w = (Number(it.w) || 3) + 0.6; break;
      case 'lift': l = (Math.max(1, Number(it.n) || 4)) * (Number(it.sw) || 2.55); w = Number(it.l) || 5.4; break;
      case 'house': l = Number(it.len) || 5; w = Number(it.dep) || 8; break;
      case 'wall': l = Number(it.len) || 4; w = 0.5; break;
      case 'kerb': l = Number(it.len) || 6; w = Number(it.dep) || 0.4; break;
      case 'gate': l = Number(it.len) || 10; w = Number(it.w) || 3; break;
      case 'barrier': l = 1.6; w = 0.5; break;
      case 'stop': l = 1.7; w = 0.2; break;
      case 'moto': l = 1.9; w = 0.8; break;
      case 'tree': l = 3.2; w = 3.2; break;
      case 'planter': l = 1.2; w = 1.2; break;
      case 'pillar': l = 0.8; w = 0.8; break;
      default: l = 1; w = 1;
    }
    const c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
    const hw = (l * c + w * s) / 2;
    const hh = (l * s + w * c) / 2;
    return [x - hw, z - hh, x + hw, z + hh];
  }

  function computeCamera(items, player, W, H) {
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const it of items) {
      if (!it || !it.t) continue;
      // Focus camera tightly on playable objects, houses still included gently
      const b = itemBounds(it, player);
      if (b[0] < minX) minX = b[0];
      if (b[1] < minZ) minZ = b[1];
      if (b[2] > maxX) maxX = b[2];
      if (b[3] > maxZ) maxZ = b[3];
    }
    if (!isFinite(minX)) {
      minX = -20; maxX = 20; minZ = -14; maxZ = 14;
    }
    // Comfortable breathing room
    const padX = 4.2, padZ = 3.8;
    minX -= padX; maxX += padX; minZ -= padZ; maxZ += padZ;

    let spanX = Math.max(26, Math.min(78, maxX - minX));
    let spanZ = Math.max(18, Math.min(56, maxZ - minZ));
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;

    const scale = Math.min(W / spanX, H / spanZ);
    return { cx, cz, scale, minX, maxX, minZ, maxZ };
  }

  function rotPt(lx, lz, c, s) {
    return [lx * c - lz * s, lx * s + lz * c];
  }

  function polyPath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
  }

  // Classic oblique 2.5D extrusion: roofs lift slightly toward screen-up (-Z),
  // shadows cast along sun vector (shX, shY).
  const EX = 0.42;

  function drawExtrudedBox(ctx, cx, cz, ang, l, w, h, opts, env) {
    const c = Math.cos(ang), s = Math.sin(ang);
    const hl = l / 2, hw = w / 2;
    const local = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]];
    const base = local.map(([lx, lz]) => {
      const p = rotPt(lx, lz, c, s);
      return [cx + p[0], cz + p[1]];
    });
    const liftY = h * EX;
    const top = base.map(([x, z]) => [x, z - liftY]);

    // 1. Directional cast shadow
    if (opts.shadow !== false) {
      const sdx = h * env.shX;
      const sdy = h * env.shY;
      const shad = base.map(([x, z]) => [x + sdx, z + sdy]);
      // Union hull approx: base + shifted shadow quad
      ctx.fillStyle = env.shadowCol;
      polyPath(ctx, shad);
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        polyPath(ctx, [base[i], base[j], shad[j], shad[i]]);
        ctx.fill();
      }
    }

    // 2. Visible extruded side walls (those facing generally downward +Z)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      // In screen coords with CCW winding, edge normal points outward right -> check (x2-x1) < 0 means facing south (+Z)
      const ex = base[j][0] - base[i][0];
      const ez = base[j][1] - base[i][1];
      // Outward normal for CW rect in screen coords (+X right, +Z down) is (ez, -ex);
      // visible south-facing walls satisfy ny = -ex > 0.
      if (ex < -0.001) {
        const facing = Math.max(0.6, Math.min(1, 0.72 + (-ex / Math.max(0.01, Math.hypot(ex, ez))) * 0.24));
        ctx.fillStyle = opts.sideFn ? opts.sideFn(i, ez) : shade(opts.sideCol || opts.topCol, facing * env.tint);
        polyPath(ctx, [base[i], base[j], top[j], top[i]]);
        ctx.fill();
        if (opts.wallStroke) {
          ctx.strokeStyle = opts.wallStroke;
          ctx.lineWidth = opts.wallLW || 0.05;
          ctx.stroke();
        }
      }
    }

    // 3. Top face
    ctx.fillStyle = opts.topCol;
    polyPath(ctx, top);
    ctx.fill();
    if (opts.topStroke) {
      ctx.strokeStyle = opts.topStroke;
      ctx.lineWidth = opts.topLW || 0.08;
      ctx.stroke();
    }
    return { base, top, liftY };
  }

  function drawCar25D(ctx, it, dims, color, isPlayer, env, rain) {
    const x = Number(it.x) || 0;
    const z = Number(it.z) || 0;
    const ang = (Number(it.r) || 0) * Math.PI / 180;
    const L = dims.L, W = dims.W, H = dims.H || 1.5;
    const hl = L / 2, hw = W / 2;
    const isVan = dims.style === 'van';
    const isPickup = dims.style === 'pickup';
    const isSuv = dims.style === 'suv';

    // Headlight beam cones at dusk/night
    if (env.headlightAlpha > 0) {
      ctx.save();
      ctx.translate(x, z);
      ctx.rotate(ang);
      const beamLen = isPlayer ? 9.5 : 5.2;
      const g = ctx.createLinearGradient(hl, 0, hl + beamLen, 0);
      g.addColorStop(0, isPlayer ? `rgba(255, 245, 200, ${env.headlightAlpha})` : `rgba(255, 232, 175, ${env.headlightAlpha * 0.55})`);
      g.addColorStop(1, 'rgba(255, 235, 180, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(hl - 0.1, -hw * 0.72);
      ctx.lineTo(hl + beamLen, -hw * 2.2);
      ctx.lineTo(hl + beamLen, hw * 2.2);
      ctx.lineTo(hl - 0.1, hw * 0.72);
      ctx.closePath();
      ctx.fill();

      // Soft red tail glow
      const tg = ctx.createRadialGradient(-hl, 0, 0.1, -hl, 0, 2.2);
      tg.addColorStop(0, `rgba(255, 55, 45, ${env.headlightAlpha * 0.52})`);
      tg.addColorStop(1, 'rgba(255, 40, 30, 0)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(-hl, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Player beacon halo ring on the asphalt
    if (isPlayer) {
      ctx.save();
      ctx.translate(x, z);
      ctx.rotate(ang);
      const glow = ctx.createRadialGradient(0, 0, hw * 0.6, 0, 0, hl + 1.9);
      glow.addColorStop(0, 'rgba(61, 220, 132, 0.34)');
      glow.addColorStop(0.65, 'rgba(61, 220, 132, 0.12)');
      glow.addColorStop(1, 'rgba(61, 220, 132, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, 0, hl + 1.9, hw + 1.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(61, 220, 132, 0.92)';
      ctx.lineWidth = 0.2;
      drawRoundedRect(ctx, -hl - 0.48, -hw - 0.48, L + 0.96, W + 0.96, 0.7);
      ctx.stroke();

      // Forward direction chevron ahead of player car
      ctx.fillStyle = '#3ddc84';
      ctx.beginPath();
      ctx.moveTo(hl + 1.85, 0);
      ctx.lineTo(hl + 0.95, -0.68);
      ctx.lineTo(hl + 1.2, 0);
      ctx.lineTo(hl + 0.95, 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Ground cast shadow
    ctx.save();
    ctx.translate(x + H * env.shX * 0.55, z + H * env.shY * 0.55);
    ctx.rotate(ang);
    ctx.fillStyle = env.shadowCol;
    drawRoundedRect(ctx, -hl - 0.08, -hw - 0.06, L + 0.16, W + 0.12, 0.48);
    ctx.fill();
    ctx.restore();

    // Wet ground reflection under car during rain
    if (rain) {
      ctx.save();
      ctx.translate(x, z + 0.6);
      ctx.rotate(ang);
      ctx.fillStyle = rgba(hexToRgb(color), 0.18);
      drawRoundedRect(ctx, -hl, -hw, L, W, 0.45);
      ctx.fill();
      ctx.restore();
    }

    // Layer 1: lower tyres peeking slightly + dark chassis skirt
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(ang);
    ctx.fillStyle = '#181a1e';
    const wOff = hl * 0.6;
    for (const wx of [-wOff, wOff]) {
      for (const wy of [-hw - 0.04, hw - 0.12]) {
        ctx.fillRect(wx - 0.34, wy, 0.68, 0.16);
      }
    }
    ctx.restore();

    // Layer 2: lower painted body skirt (extruded slightly up)
    const bodyLift = 0.22;
    ctx.save();
    ctx.translate(x, z - bodyLift * 0.5);
    ctx.rotate(ang);
    ctx.fillStyle = shade(color, 0.62 * env.tint);
    drawRoundedRect(ctx, -hl, -hw, L, W, 0.42);
    ctx.fill();
    ctx.restore();

    // Main painted body shell
    const topLift = bodyLift + (isVan ? 0.28 : 0.18);
    ctx.save();
    ctx.translate(x, z - topLift * 0.7);
    ctx.rotate(ang);

    // Metallic body gradient across width
    const bg = ctx.createLinearGradient(0, -hw, 0, hw);
    bg.addColorStop(0, shade(color, 1.18 * env.tint));
    bg.addColorStop(0.35, shade(color, 1.02 * env.tint));
    bg.addColorStop(0.75, shade(color, 0.88 * env.tint));
    bg.addColorStop(1, shade(color, 0.7 * env.tint));
    ctx.fillStyle = bg;
    drawRoundedRect(ctx, -hl, -hw, L, W, 0.44);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 0.08;
    ctx.stroke();

    // Subtle hood crease lines
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    ctx.moveTo(hl * 0.35, -hw * 0.55);
    ctx.lineTo(hl * 0.85, -hw * 0.42);
    ctx.moveTo(hl * 0.35, hw * 0.55);
    ctx.lineTo(hl * 0.85, hw * 0.42);
    ctx.stroke();

    // Door mirrors
    ctx.fillStyle = shade(color, 0.9 * env.tint);
    ctx.fillRect(hl * 0.18, -hw - 0.18, 0.26, 0.22);
    ctx.fillRect(hl * 0.18, hw - 0.04, 0.26, 0.22);

    // Headlights (front is +X)
    ctx.fillStyle = env.headlightAlpha > 0 ? '#fff9db' : '#e8eef5';
    drawRoundedRect(ctx, hl - 0.19, -hw * 0.82, 0.18, 0.34, 0.06); ctx.fill();
    drawRoundedRect(ctx, hl - 0.19, hw * 0.82 - 0.34, 0.18, 0.34, 0.06); ctx.fill();
    // Grille
    ctx.fillStyle = 'rgba(18, 20, 24, 0.75)';
    ctx.fillRect(hl - 0.09, -hw * 0.38, 0.08, hw * 0.76);
    // Tail lights
    ctx.fillStyle = env.headlightAlpha > 0 ? '#ff3b30' : '#b82520';
    drawRoundedRect(ctx, -hl + 0.02, -hw * 0.82, 0.13, 0.34, 0.05); ctx.fill();
    drawRoundedRect(ctx, -hl + 0.02, hw * 0.82 - 0.34, 0.13, 0.34, 0.05); ctx.fill();

    // Pickup bed
    if (isPickup) {
      ctx.fillStyle = '#252930';
      drawRoundedRect(ctx, -hl + 0.14, -hw * 0.8, hl * 0.82, hw * 1.6, 0.12);
      ctx.fill();
      ctx.strokeStyle = shade(color, 1.1 * env.tint);
      ctx.lineWidth = 0.09;
      ctx.stroke();
    }

    // Cabin glass greenhouse
    const glassStart = isVan ? hl * 0.44 : (isPickup ? hl * 0.15 : hl * 0.28);
    const glassBack = isVan ? -hl * 0.92 : (isPickup ? -hl * 0.06 : (isSuv ? -hl * 0.86 : -hl * 0.74));
    ctx.fillStyle = '#182433';
    drawRoundedRect(ctx, glassBack, -hw * 0.79, glassStart - glassBack + 0.24, hw * 1.58, 0.22);
    ctx.fill();

    // Windshield reflection gleam
    ctx.fillStyle = 'rgba(180, 215, 255, 0.28)';
    ctx.beginPath();
    ctx.moveTo(glassStart - 0.05, -hw * 0.68);
    ctx.lineTo(glassStart + 0.18, -hw * 0.68);
    ctx.lineTo(glassStart + 0.02, hw * 0.25);
    ctx.lineTo(glassStart - 0.15, hw * 0.25);
    ctx.closePath();
    ctx.fill();

    // Painted roof raised slightly above greenhouse
    const roofFront = isVan ? hl * 0.42 : (isPickup ? hl * 0.12 : hl * 0.12);
    const roofBack = isVan ? -hl * 0.9 : (isPickup ? -hl * 0.02 : (isSuv ? -hl * 0.78 : -hl * 0.56));
    const rg = ctx.createLinearGradient(0, -hw * 0.65, 0, hw * 0.65);
    rg.addColorStop(0, shade(color, 1.26 * env.tint));
    rg.addColorStop(0.55, shade(color, 1.06 * env.tint));
    rg.addColorStop(1, shade(color, 0.84 * env.tint));
    ctx.fillStyle = rg;
    drawRoundedRect(ctx, roofBack, -hw * 0.68, roofFront - roofBack, hw * 1.36, 0.22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 0.05;
    ctx.stroke();

    // Gloss highlight streak along roof
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    drawRoundedRect(ctx, roofBack + 0.22, -hw * 0.48, Math.max(0.4, (roofFront - roofBack) - 0.44), hw * 0.24, 0.08);
    ctx.fill();

    ctx.restore();
  }

  function drawHouse25D(ctx, it, env) {
    const x = Number(it.x) || 0;
    const z = Number(it.z) || 0;
    const ang = (Number(it.r) || 0) * Math.PI / 180;
    const len = Number(it.len) || 5;
    const dep = Number(it.dep) || 8;
    const fl = Math.max(1, Number(it.fl) || 3);
    const cIdx = Math.abs(Math.round(Number(it.c) || 0)) % HOUSE_WALLS.length;
    const wallCol = HOUSE_WALLS[cIdx];
    const sideCol = HOUSE_SIDES[cIdx % HOUSE_SIDES.length];
    const h = Math.min(7.5, fl * 1.65);

    const { top } = drawExtrudedBox(ctx, x, z, ang, len, dep, h, {
      topCol: shade('#8a857c', env.tint),
      sideCol,
      topStroke: shade(wallCol, 0.92 * env.tint),
      topLW: 0.22,
      wallStroke: 'rgba(0,0,0,0.16)',
      wallLW: 0.05,
    }, env);

    // Parapet inner recessed concrete terrace
    ctx.save();
    ctx.translate(x, z - h * EX);
    ctx.rotate(ang);
    const inset = 0.35;
    if (len > inset * 2.5 && dep > inset * 2.5) {
      ctx.fillStyle = shade('#77736b', env.tint);
      ctx.fillRect(-len / 2 + inset, -dep / 2 + inset, len - inset * 2, dep - inset * 2);

      // Subtle corrugated roof stripes / terrace tiles
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 0.07;
      ctx.beginPath();
      for (let lx = -len / 2 + inset + 0.5; lx < len / 2 - inset; lx += 0.65) {
        ctx.moveTo(lx, -dep / 2 + inset);
        ctx.lineTo(lx, dep / 2 - inset);
      }
      ctx.stroke();

      // Vietnamese rooftop stainless water tank (classic detail!)
      const seed = hash(x * 13.7 + z * 7.3);
      if (seed > 0.28) {
        const tx = (seed - 0.5) * (len - 2.2) * 0.6;
        const tz = (hash(x * 3.1 + z * 19.7) - 0.5) * (dep - 2.4) * 0.55;
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(tx + 0.2, tz + 0.22, 0.58, 0.58, 0, 0, Math.PI * 2);
        ctx.fill();
        const tg = ctx.createRadialGradient(tx - 0.18, tz - 0.18, 0.08, tx, tz, 0.55);
        tg.addColorStop(0, shade('#e8edf2', env.tint));
        tg.addColorStop(1, shade('#7b8590', env.tint));
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(tx, tz, 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Shopfront striped awning on front edge (+Z)
    if (it.sh && it.sh > 0) {
      const awCol = AWNING_COLORS[(it.sh - 1) % AWNING_COLORS.length];
      ctx.fillStyle = shade(awCol, env.tint);
      ctx.fillRect(-len / 2 + 0.18, dep / 2 - 0.1, len - 0.36, 0.85);
      ctx.fillStyle = `rgba(255,255,255,${0.25 * env.tint})`;
      for (let ax = -len / 2 + 0.35; ax < len / 2 - 0.35; ax += 0.72) {
        ctx.fillRect(ax, dep / 2 - 0.1, 0.28, 0.85);
      }
    }
    ctx.restore();

    // Glowing warm windows on whichever extruded wall actually faces south (camera-facing)
    if (env.windowGlow > 0) {
      let bestI = 2, bestNy = -1;
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        const ex = top[j][0] - top[i][0];
        const ez = top[j][1] - top[i][1];
        const elen = Math.hypot(ex, ez);
        if (elen < 1.2) continue;
        const ny = -ex / elen;
        if (ny > bestNy) { bestNy = ny; bestI = i; }
      }
      if (bestNy > 0.25) {
        const p0 = top[bestI], p1 = top[(bestI + 1) % 4];
        const edgeLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        const rows = Math.min(3, Math.max(1, Math.floor(fl)));
        const cols = Math.max(1, Math.floor(edgeLen / 1.8));
        const dxU = (p1[0] - p0[0]) / edgeLen;
        const dzU = (p1[1] - p0[1]) / edgeLen;
        ctx.fillStyle = `rgba(255, 206, 118, ${env.windowGlow * 0.8})`;
        for (let rIdx = 0; rIdx < rows; rIdx++) {
          const wy = ((rIdx + 0.5) / rows) * (h * EX * 0.86);
          for (let i = 0; i < cols; i++) {
            if (hash(x + i * 5.7 + rIdx * 13.1 + z) < 0.34) continue;
            const frac = (i + 0.5) / cols;
            const cxW = p0[0] + (p1[0] - p0[0]) * frac;
            const czW = p0[1] + (p1[1] - p0[1]) * frac + wy;
            polyPath(ctx, [
              [cxW - dxU * 0.3, czW - dzU * 0.3 - 0.14],
              [cxW + dxU * 0.3, czW + dzU * 0.3 - 0.14],
              [cxW + dxU * 0.3, czW + dzU * 0.3 + 0.14],
              [cxW - dxU * 0.3, czW - dzU * 0.3 + 0.14],
            ]);
            ctx.fill();
          }
        }
      }
    }
  }

  function drawTree25D(ctx, it, env) {
    const x = Number(it.x) || 0;
    const z = Number(it.z) || 0;
    const isPine = !!it.k;
    const rBase = isPine ? 1.55 : 1.95;
    const seed = hash(x * 9.3 + z * 17.1);

    // Dappled cast shadow
    ctx.fillStyle = env.shadowCol;
    ctx.beginPath();
    ctx.ellipse(x + 2.4 * env.shX * 0.5, z + 2.4 * env.shY * 0.5, rBase * 1.05, rBase * 0.92, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Trunk hint under shadow side
    ctx.fillStyle = shade('#5b4636', env.tint);
    ctx.beginPath();
    ctx.arc(x, z - 0.2, 0.28, 0, Math.PI * 2);
    ctx.fill();

    const cy = z - 0.9;
    if (isPine) {
      // Tiered conifer / pine star canopy (Dalat vibes!)
      const layers = [
        { r: rBase, col: '#224930', off: 0 },
        { r: rBase * 0.74, col: '#2d633f', off: -0.35 },
        { r: rBase * 0.45, col: '#3e8451', off: -0.68 },
      ];
      for (let li = 0; li < layers.length; li++) {
        const L = layers[li];
        ctx.fillStyle = shade(L.col, env.tint);
        ctx.beginPath();
        const spikes = 9;
        for (let i = 0; i < spikes * 2; i++) {
          const a = (i / (spikes * 2)) * Math.PI * 2 + seed * 3 + li * 0.5;
          const rad = (i % 2 === 0 ? L.r : L.r * 0.72);
          const px = x + Math.cos(a) * rad;
          const py = cy + L.off + Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Multi-lobe leafy street tree
      const lobes = 6;
      ctx.fillStyle = shade('#274f2f', env.tint);
      ctx.beginPath();
      ctx.arc(x, cy, rBase * 0.85, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < lobes; i++) {
        const a = (i / lobes) * Math.PI * 2 + seed * 6.2;
        const dist = rBase * 0.46;
        const lx = x + Math.cos(a) * dist;
        const ly = cy + Math.sin(a) * dist;
        const lr = rBase * (0.5 + hash(seed + i * 2.1) * 0.18);
        ctx.fillStyle = shade(i < 3 ? '#3b743f' : '#2d5c34', env.tint);
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Sunlit crown highlight
      ctx.fillStyle = shade('#589b52', env.tint);
      ctx.beginPath();
      ctx.arc(x - rBase * 0.25, cy - rBase * 0.28, rBase * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRamp25D(ctx, it, env) {
    const x = Number(it.x) || 0;
    const z = Number(it.z) || 0;
    const ang = (Number(it.r) || 0) * Math.PI / 180;
    const l = Number(it.l) || 10;
    const w = Number(it.w) || 4.4;
    const h0 = Number(it.h0) || 0;
    const h1 = Number(it.h1) || 0;
    const avgH = (h0 + h1) / 2;
    const hl = l / 2, hw = w / 2;

    // Shadow cast off elevated ramp edges
    if (avgH > 0.1) {
      ctx.save();
      ctx.translate(x + avgH * env.shX * 0.5, z + avgH * env.shY * 0.5);
      ctx.rotate(ang);
      ctx.fillStyle = env.shadowCol;
      ctx.fillRect(-hl, -hw, l, w);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(x, z - avgH * EX * 0.18);
    ctx.rotate(ang);
    const colA = mix('#494e56', '#9a9e9f', Math.min(1, h0 / 5.5));
    const colB = mix('#494e56', '#9a9e9f', Math.min(1, h1 / 5.5));
    const g = ctx.createLinearGradient(-hl, 0, hl, 0);
    g.addColorStop(0, shade(colA, env.tint));
    g.addColorStop(1, shade(colB, env.tint));
    ctx.fillStyle = g;
    ctx.fillRect(-hl, -hw, l, w);

    // Side concrete curbing stripes
    ctx.strokeStyle = shade('#c7ccd1', env.tint);
    ctx.lineWidth = 0.24;
    ctx.strokeRect(-hl, -hw, l, w);

    // Subtle elevation chevrons pointing uphill
    if (Math.abs(h1 - h0) > 0.15) {
      const dir = h1 > h0 ? 1 : -1;
      ctx.strokeStyle = 'rgba(241, 239, 230, 0.26)';
      ctx.lineWidth = 0.2;
      const step = 3.2;
      for (let cx = -hl + 2; cx < hl - 1.5; cx += step) {
        ctx.beginPath();
        ctx.moveTo(cx - dir * 0.7, -Math.min(1.4, hw * 0.55));
        ctx.lineTo(cx + dir * 0.5, 0);
        ctx.lineTo(cx - dir * 0.7, Math.min(1.4, hw * 0.55));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawGarage25D(ctx, it, env) {
    const x = Number(it.x) || 0;
    const z = Number(it.z) || 0;
    const ang = (Number(it.r) || 0) * Math.PI / 180;
    const rl = Number(it.rl) || 1.8;
    const l = Number(it.l) || 6.2;
    const w = Number(it.w) || 3;
    const total = rl + l;
    const c = Math.cos(ang), s = Math.sin(ang);

    // Ramp approach
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(ang);
    ctx.fillStyle = shade('#7e838a', env.tint);
    ctx.fillRect(-total / 2, -w / 2, rl + 0.2, w);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 0.1;
    ctx.strokeRect(-total / 2, -w / 2, rl + 0.2, w);
    // Dark garage threshold glow inside doorway
    ctx.fillStyle = env.headlightAlpha > 0 ? 'rgba(255,215,130,0.22)' : '#252a32';
    ctx.fillRect(-total / 2 + rl, -w / 2, l, w);
    ctx.restore();

    // Extruded house body covering the garage bay
    const gCenterOffset = rl / 2;
    const [gx, gz] = rotPt(gCenterOffset, 0, c, s);
    const cIdx = Math.abs(Math.round(Number(it.c) || 0)) % HOUSE_WALLS.length;
    const h = Math.min(5.2, (Math.max(1, Number(it.fl) || 2)) * 1.45);
    drawExtrudedBox(ctx, x + gx, z + gz, ang, l, w + 0.55, h, {
      topCol: shade('#8a857c', env.tint),
      sideCol: HOUSE_WALLS[cIdx],
      topStroke: shade(HOUSE_WALLS[cIdx], 0.92 * env.tint),
      topLW: 0.22,
    }, env);
  }

  function drawLift25D(ctx, it, env) {
    const x = Number(it.x) || 0;
    const z = Number(it.z) || 0;
    const ang = (Number(it.r) || 0) * Math.PI / 180;
    const n = Math.max(1, Number(it.n) || 4);
    const sw = Number(it.sw) || 2.55;
    const l = Number(it.l) || 5.4;
    const tw = n * sw;
    const up = String(it.up || '');

    // Lower pallet floor
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(ang);
    ctx.fillStyle = shade('#293748', env.tint);
    ctx.fillRect(-tw / 2, -l / 2, tw, l);
    ctx.strokeStyle = shade('#4c8ad0', env.tint);
    ctx.lineWidth = 0.16;
    ctx.strokeRect(-tw / 2, -l / 2, tw, l);
    for (let i = 1; i < n; i++) {
      const px = -tw / 2 + i * sw;
      ctx.beginPath();
      ctx.moveTo(px, -l / 2);
      ctx.lineTo(px, l / 2);
      ctx.stroke();
    }
    ctx.restore();

    // Raised translucent deck & upper-tier cars hinting overhead clearance
    ctx.save();
    ctx.translate(x, z - 0.85);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(54, 108, 168, 0.28)';
    ctx.fillRect(-tw / 2, -l / 2, tw, l);
    ctx.strokeStyle = 'rgba(130, 185, 245, 0.7)';
    ctx.lineWidth = 0.14;
    ctx.strokeRect(-tw / 2, -l / 2, tw, l);

    // Draw corner steel posts
    ctx.fillStyle = shade('#6d9ad0', env.tint);
    for (let i = 0; i <= n; i++) {
      const px = -tw / 2 + i * sw;
      ctx.fillRect(px - 0.14, -l / 2 - 0.1, 0.28, 0.28);
      ctx.fillRect(px - 0.14, l / 2 - 0.18, 0.28, 0.28);
    }

    // Upper cars faintly rendered to signal occupied upper decks
    for (let i = 0; i < n; i++) {
      if (up[i] !== '1') continue;
      const sx = -tw / 2 + (i + 0.5) * sw;
      const col = UPPER_CAR_COLORS[Math.floor(hash((Number(it.s) || 1) + i * 7.7) * UPPER_CAR_COLORS.length)];
      ctx.fillStyle = rgba(hexToRgb(col), 0.48);
      drawRoundedRect(ctx, sx - 0.85, -2.05, 1.7, 4.1, 0.35);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBays(ctx, it, env) {
    ctx.save();
    ctx.translate(Number(it.x) || 0, Number(it.z) || 0);
    ctx.rotate((Number(it.r) || 0) * Math.PI / 180);

    const ang = Math.max(30, Math.min(90, Number(it.ang) || 90)) * Math.PI / 180;
    const n = Math.max(1, Math.min(20, (Number(it.n) || 5) | 0));
    const w = Number(it.w) || 2.5;
    const l = Number(it.l) || 5;
    const d = l * Math.sin(ang);
    const p = w / Math.sin(ang);
    const dx = Math.abs(d / Math.tan(ang)) < 1e-6 ? 0 : d / Math.tan(ang);

    ctx.strokeStyle = it.yellow ? 'rgba(245, 197, 24, 0.88)' : `rgba(241, 239, 230, ${0.72 * env.tint + 0.12})`;
    ctx.lineWidth = 0.14;
    ctx.lineCap = 'square';
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const xi = (i - n / 2) * p;
      ctx.moveTo(xi - dx / 2, -d / 2);
      ctx.lineTo(xi + dx / 2, d / 2);
    }
    if (it.back !== false) {
      ctx.moveTo(-n * p / 2 - dx / 2, -d / 2);
      ctx.lineTo(n * p / 2 - dx / 2, -d / 2);
    }
    ctx.stroke();

    // Painted stencil bay numbers inside each bay
    if (it.num !== false && w >= 1.6) {
      ctx.fillStyle = it.yellow ? 'rgba(245, 197, 24, 0.5)' : 'rgba(241, 239, 230, 0.34)';
      ctx.font = '700 1.25px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const first = Number(it.first) || 1;
      for (let i = 0; i < n; i++) {
        const cx = (i + 0.5 - n / 2) * p + dx * 0.15;
        ctx.fillText(String(first + i), cx, d * 0.2);
      }
    }
    ctx.restore();
  }

  function drawTargetBay(ctx, it) {
    ctx.save();
    ctx.translate(Number(it.x) || 0, Number(it.z) || 0);
    ctx.rotate((Number(it.r) || 0) * Math.PI / 180);
    const l = Number(it.l) || 5;
    const w = Number(it.w) || 2.5;
    const hl = l / 2, hw = w / 2;

    // Soft golden beacon glow
    const glow = ctx.createRadialGradient(0, 0, Math.min(hl, hw) * 0.3, 0, 0, Math.max(hl, hw) * 1.45);
    glow.addColorStop(0, 'rgba(245, 197, 24, 0.42)');
    glow.addColorStop(1, 'rgba(245, 197, 24, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-hl - 2, -hw - 2, l + 4, w + 4);

    // Subtle diagonal hatch inside target bay
    ctx.save();
    ctx.beginPath();
    ctx.rect(-hl, -hw, l, w);
    ctx.clip();
    ctx.fillStyle = 'rgba(245, 197, 24, 0.22)';
    ctx.fillRect(-hl, -hw, l, w);
    ctx.strokeStyle = 'rgba(245, 197, 24, 0.28)';
    ctx.lineWidth = 0.22;
    ctx.beginPath();
    for (let hx = -hl - w; hx < hl + w; hx += 1.0) {
      ctx.moveTo(hx, -hw);
      ctx.lineTo(hx + w, hw);
    }
    ctx.stroke();
    ctx.restore();

    // Crisp outer border + thick corner brackets
    ctx.strokeStyle = '#f5c518';
    ctx.lineWidth = 0.22;
    ctx.strokeRect(-hl, -hw, l, w);

    const k = Math.min(0.8, hw * 0.65);
    ctx.lineWidth = 0.36;
    ctx.beginPath();
    ctx.moveTo(-hl, -hw + k); ctx.lineTo(-hl, -hw); ctx.lineTo(-hl + k, -hw);
    ctx.moveTo(hl - k, -hw); ctx.lineTo(hl, -hw); ctx.lineTo(hl, -hw + k);
    ctx.moveTo(hl, hw - k); ctx.lineTo(hl, hw); ctx.lineTo(hl - k, hw);
    ctx.moveTo(-hl + k, hw); ctx.lineTo(-hl, hw); ctx.lineTo(-hl, hw - k);
    ctx.stroke();

    // Arrow at the end the car's nose must point to, where the bay asks for a direction
    if (it.dir) {
      const ah = Math.min(1.3, hl - 0.95), aw = Math.min(0.85, hw * 0.7), ax = hl - 0.25;
      ctx.fillStyle = '#f5c518';
      ctx.strokeStyle = 'rgba(20, 20, 20, 0.75)';
      ctx.lineWidth = 0.12;
      ctx.beginPath();
      ctx.moveTo(ax - ah, -aw); ctx.lineTo(ax, 0); ctx.lineTo(ax - ah, aw);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Clean small "P" emblem in center
    ctx.fillStyle = 'rgba(30, 86, 184, 0.92)';
    drawRoundedRect(ctx, -0.7, -0.7, 1.4, 1.4, 0.25);
    ctx.fill();
    ctx.strokeStyle = '#f1efe6';
    ctx.lineWidth = 0.1;
    ctx.stroke();
    ctx.fillStyle = '#f1efe6';
    ctx.font = '900 1.05px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', 0, 0.05);

    ctx.restore();
  }

  /* Numbers in a shared code come from whoever wrote it, and some of them set how many times a loop runs:
     hold every field to the bounds Scn.sanitize (js/scenario.js) holds it to in the game */
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const RANGES = {
    '*': { x: [-40, 40], z: [-30, 30], r: [-720, 720] },
    target: { w: [1.6, 6], l: [2.5, 12], dir: [0, 1] },
    wall: { len: [0.6, 30] },
    kerb: { len: [0.6, 60], dep: [0.2, 8] },
    moto: { c: [0, 5] },
    tree: { v: [0, 2] },
    house: { len: [3, 14], dep: [3, 14], fl: [1, 6], c: [0, 7], sh: [0, 8] },
    gate: { w: [2, 5], len: [2.8, 30] },
    ramp: { l: [1.5, 60], w: [1.5, 30], h0: [0, 6], h1: [0, 6] },
    garage: { w: [2.4, 5], l: [4, 9], fh: [0, 0.8], rl: [0, 4], hd: [1.9, 3], fl: [0, 4], c: [0, 7] },
    lift: { n: [1, 8], sw: [2.2, 3.2], l: [4.6, 6.4], s: [1, 9999] },
    bays: { n: [1, 20], w: [1.6, 9], l: [1.8, 9], ang: [30, 90], first: [0, 999] },
  };
  const INT_FIELDS = { n: 1, fl: 1, c: 1, sh: 1, v: 1, s: 1, first: 1 };
  function sanitize(data) {
    const p = data.player && typeof data.player === 'object' ? data.player : {};
    const style = typeof p.style === 'string' && own(CAR_DIMS, p.style) ? p.style : 'sedan';
    const d = CAR_DIMS[style];
    const clampOr = (v, def, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : def; };
    const out = {
      time: typeof data.time === 'string' && own(ENV, data.time) ? data.time : 'day',
      weather: data.weather === 'rain' ? 'rain' : 'dry',
      player: { style, color: p.color, L: clampOr(p.L, d.L, d.L * 0.86, d.L * 1.14), W: clampOr(p.W, d.W, d.W * 0.93, d.W * 1.07) },
      items: [],
    };
    for (const r of data.items.slice(0, 400)) {
      if (!r || typeof r !== 'object' || typeof r.t !== 'string') continue;
      const it = Object.assign({}, r);
      const ranges = Object.assign({}, RANGES['*'], own(RANGES, r.t) ? RANGES[r.t] : null);
      for (const k in ranges) {
        if (!own(r, k) || r[k] == null) continue;
        const [a, b] = ranges[k];
        const v = Number(r[k]);
        it[k] = Number.isFinite(v) ? Math.min(b, Math.max(a, INT_FIELDS[k] ? Math.round(v) : v)) : a;
      }
      if (r.t === 'car' && !(typeof r.style === 'string' && own(CAR_DIMS, r.style))) it.style = 'hatch';
      out.items.push(it);
    }
    return out;
  }

  function drawPreview(canvas, raw) {
    if (!canvas || !raw || !Array.isArray(raw.items)) return;
    const data = sanitize(raw);
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const timeKey = ENV[data.time] ? data.time : 'day';
    const env = ENV[timeKey];
    const rain = data.weather === 'rain';
    const player = data.player || {};
    const items = data.items;

    const cam = computeCamera(items, player, W, H);

    // Outer ambient surround
    ctx.fillStyle = env.bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-cam.cx, -cam.cz);

    // Draw practice yard tarmac slab (72 x 50)
    const lotW = 72, lotD = 50;
    ctx.fillStyle = env.tarmac;
    ctx.fillRect(-lotW / 2, -lotD / 2, lotW, lotD);

    // Apply procedural asphalt grain pattern
    const pat = ctx.createPattern(getAsphaltTile(), 'repeat');
    if (pat) {
      ctx.save();
      ctx.scale(0.08, 0.08);
      ctx.fillStyle = pat;
      ctx.fillRect((-lotW / 2) / 0.08, (-lotD / 2) / 0.08, lotW / 0.08, lotD / 0.08);
      ctx.restore();
    }

    // Perimeter asphalt edge stripe
    ctx.strokeStyle = 'rgba(241, 239, 230, 0.16)';
    ctx.lineWidth = 0.25;
    ctx.strokeRect(-lotW / 2 + 0.6, -lotD / 2 + 0.6, lotW - 1.2, lotD - 1.2);

    // Subtle metric grid
    ctx.strokeStyle = env.grid;
    ctx.lineWidth = 0.1;
    ctx.beginPath();
    for (let x = -30; x <= 30; x += 10) { ctx.moveTo(x, -lotD / 2); ctx.lineTo(x, lotD / 2); }
    for (let z = -20; z <= 20; z += 10) { ctx.moveTo(-lotW / 2, z); ctx.lineTo(lotW / 2, z); }
    ctx.stroke();

    // Wet puddles & glossy sheen during rain
    if (rain) {
      for (let i = 0; i < 6; i++) {
        const px = (hash(i * 19.3 + items.length) - 0.5) * 38;
        const pz = (hash(i * 31.7 + 7) - 0.5) * 24;
        const pr = 2.6 + hash(i * 7.1) * 3.2;
        const pg = ctx.createRadialGradient(px, pz, 0.2, px, pz, pr);
        pg.addColorStop(0, timeKey === 'night' ? 'rgba(95, 130, 190, 0.2)' : 'rgba(180, 210, 240, 0.22)');
        pg.addColorStop(1, 'rgba(120, 150, 200, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(px, pz, pr * 1.4, pr * 0.85, hash(i) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Pass 1: Terrain & elevated decks
    for (const it of items) {
      if (!it || !it.t) continue;
      if (it.t === 'ramp') drawRamp25D(ctx, it, env);
      else if (it.t === 'lift') drawLift25D(ctx, it, env);
      else if (it.t === 'kerb') {
        drawExtrudedBox(ctx, Number(it.x) || 0, Number(it.z) || 0, (Number(it.r) || 0) * Math.PI / 180,
          Number(it.len) || 6, Number(it.dep) || 0.3, 0.22, {
            topCol: shade('#8a8e94', env.tint),
            sideCol: shade('#5e6268', env.tint),
            topStroke: 'rgba(255,255,255,0.22)',
            topLW: 0.08,
          }, env);
      }
    }

    // Pass 2: Painted bay markings & target bay
    for (const it of items) {
      if (it && it.t === 'bays') drawBays(ctx, it, env);
    }
    for (const it of items) {
      if (it && it.t === 'target') drawTargetBay(ctx, it);
    }

    // Pass 3: Depth-sorted 2.5D entities (back-to-front by world Z so taller roofs/trees overlap naturally)
    const elevated = items.filter((it) => it && it.t && !['ramp', 'lift', 'kerb', 'bays', 'target'].includes(it.t));
    elevated.sort((a, b) => (Number(a.z) || 0) - (Number(b.z) || 0));

    for (const it of elevated) {
      const x = Number(it.x) || 0;
      const z = Number(it.z) || 0;
      const ang = (Number(it.r) || 0) * Math.PI / 180;

      switch (it.t) {
        case 'garage':
          drawGarage25D(ctx, it, env);
          break;
        case 'house':
          drawHouse25D(ctx, it, env);
          break;
        case 'wall':
          drawExtrudedBox(ctx, x, z, ang, Number(it.len) || 4, 0.3, 1.15, {
            topCol: shade('#dfddd4', env.tint),
            sideCol: shade('#a5a299', env.tint),
            topStroke: 'rgba(0,0,0,0.22)',
            topLW: 0.06,
          }, env);
          break;
        case 'gate': {
          const len = Number(it.len) || 10;
          const gw = Number(it.w) || 3;
          const seg = Math.max(0.2, (len - gw) / 2);
          const c = Math.cos(ang), s = Math.sin(ang);
          for (const sd of [-1, 1]) {
            const [sx, sz] = rotPt(sd * (gw / 2 + seg / 2), 0, c, s);
            drawExtrudedBox(ctx, x + sx, z + sz, ang, seg, 0.28, 1.6, {
              topCol: shade('#9da3ab', env.tint), sideCol: shade('#747982', env.tint),
            }, env);
            const [px, pz] = rotPt(sd * (gw / 2 + 0.2), 0, c, s);
            drawExtrudedBox(ctx, x + px, z + pz, ang, 0.44, 0.44, 2.2, {
              topCol: shade('#e6e2d6', env.tint), sideCol: shade('#aba69b', env.tint),
            }, env);
            // Swung-in gate leaf hint
            if (!it.sl) {
              const leaf = gw / 2 - 0.12;
              const [lx, lz] = rotPt(sd * (gw / 2 - 0.06), -leaf / 2, c, s);
              drawExtrudedBox(ctx, x + lx, z + lz, ang, 0.1, leaf, 1.3, {
                topCol: shade('#555b66', env.tint), sideCol: shade('#3a3e45', env.tint), shadow: false,
              }, env);
            }
          }
          break;
        }
        case 'pillar':
          drawExtrudedBox(ctx, x, z, ang, 0.68, 0.68, 2.2, {
            topCol: shade('#e4e2d8', env.tint),
            sideCol: shade('#9b9c97', env.tint),
            topStroke: 'rgba(245,197,24,0.65)',
            topLW: 0.09,
          }, env);
          break;
        case 'planter': {
          drawExtrudedBox(ctx, x, z, ang, 1.1, 1.1, 0.55, {
            topCol: shade('#4a3c2e', env.tint),
            sideCol: shade('#b5b3aa', env.tint),
            topStroke: shade('#d8d6cc', env.tint),
            topLW: 0.14,
          }, env);
          ctx.fillStyle = shade('#38703c', env.tint);
          ctx.beginPath(); ctx.arc(x - 0.14, z - 0.34, 0.34, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = shade('#4b8c4e', env.tint);
          ctx.beginPath(); ctx.arc(x + 0.16, z - 0.28, 0.3, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'barrier': {
          const bCol = it.c ? '#f1efe6' : '#ff6a1f';
          const { top } = drawExtrudedBox(ctx, x, z, ang, 1.5, 0.44, 0.72, {
            topCol: shade(bCol, env.tint),
            sideCol: shade(it.c ? '#c8c6be' : '#cc4f12', env.tint),
          }, env);
          // Contrast stripe on top
          ctx.save();
          ctx.translate(x, z - 0.72 * EX);
          ctx.rotate(ang);
          ctx.fillStyle = shade(it.c ? '#ff6a1f' : '#f1efe6', env.tint);
          ctx.fillRect(-0.25, -0.22, 0.5, 0.44);
          ctx.restore();
          void top;
          break;
        }
        case 'stop':
          drawExtrudedBox(ctx, x, z, ang, 1.7, 0.18, 0.12, {
            topCol: shade('#f5c518', env.tint),
            sideCol: shade('#2c2818', env.tint),
          }, env);
          break;
        case 'cone':
          ctx.fillStyle = env.shadowCol;
          ctx.beginPath(); ctx.ellipse(x + 0.18, z + 0.2, 0.28, 0.24, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#24272b';
          ctx.fillRect(x - 0.22, z - 0.22, 0.44, 0.44);
          ctx.fillStyle = shade('#ff6a1f', env.tint);
          ctx.beginPath(); ctx.arc(x, z - 0.08, 0.21, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#f1efe6';
          ctx.beginPath(); ctx.arc(x, z - 0.12, 0.11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = shade('#ff8744', env.tint);
          ctx.beginPath(); ctx.arc(x, z - 0.14, 0.055, 0, Math.PI * 2); ctx.fill();
          break;
        case 'bollard':
          ctx.fillStyle = env.shadowCol;
          ctx.beginPath(); ctx.ellipse(x + 0.26 * env.shX, z + 0.26 * env.shY, 0.2, 0.18, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = shade('#7e848d', env.tint);
          ctx.fillRect(x - 0.12, z - 0.35, 0.24, 0.35);
          ctx.fillStyle = shade('#eceef2', env.tint);
          ctx.beginPath(); ctx.arc(x, z - 0.35, 0.16, 0, Math.PI * 2); ctx.fill();
          break;
        case 'moto': {
          const mc = MOTO_COLORS[Math.abs(Math.round(Number(it.c) || 0)) % MOTO_COLORS.length];
          ctx.save();
          ctx.translate(x + 0.22 * env.shX, z + 0.22 * env.shY);
          ctx.rotate(ang);
          ctx.fillStyle = env.shadowCol;
          drawRoundedRect(ctx, -0.95, -0.26, 1.9, 0.52, 0.2); ctx.fill();
          ctx.restore();
          ctx.save();
          ctx.translate(x, z - 0.14);
          ctx.rotate(ang);
          ctx.fillStyle = '#181b20';
          ctx.fillRect(-0.92, -0.11, 0.56, 0.22);
          ctx.fillRect(0.38, -0.11, 0.54, 0.22);
          ctx.fillStyle = shade(mc, env.tint);
          drawRoundedRect(ctx, -0.65, -0.22, 1.25, 0.44, 0.16); ctx.fill();
          ctx.fillStyle = '#262930';
          drawRoundedRect(ctx, -0.5, -0.15, 0.56, 0.3, 0.1); ctx.fill();
          // Handlebars
          ctx.strokeStyle = '#cfd4da';
          ctx.lineWidth = 0.08;
          ctx.beginPath(); ctx.moveTo(0.45, -0.36); ctx.lineTo(0.45, 0.36); ctx.stroke();
          ctx.restore();
          break;
        }
        case 'tree':
          drawTree25D(ctx, it, env);
          break;
        case 'car': {
          const dims = CAR_DIMS[it.style] || CAR_DIMS.hatch;
          drawCar25D(ctx, it, { L: dims.L, W: dims.W, H: dims.H, style: it.style }, it.color || '#a5aab0', false, env, rain);
          break;
        }
        case 'start': {
          const pStyle = player.style && CAR_DIMS[player.style] ? player.style : 'sedan';
          const d = CAR_DIMS[pStyle];
          drawCar25D(ctx, it, {
            L: Number(player.L) || d.L,
            W: Number(player.W) || d.W,
            H: d.H,
            style: pStyle,
          }, player.color || '#b3161d', true, env, rain);
          break;
        }
      }
    }

    ctx.restore();

    // Screen-space atmospheric sun / sky glow gradient
    const atm = ctx.createRadialGradient(
      timeKey === 'dusk' ? W * 0.12 : W * 0.25,
      timeKey === 'dusk' ? H * 0.18 : H * 0.12,
      10,
      W * 0.5, H * 0.5, W * 0.85
    );
    atm.addColorStop(0, env.ambientGlow);
    atm.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = atm;
    ctx.fillRect(0, 0, W, H);

    // Subtle rain streaks in screen space
    if (rain) {
      ctx.save();
      ctx.strokeStyle = timeKey === 'night' ? 'rgba(170, 205, 255, 0.22)' : 'rgba(220, 236, 255, 0.26)';
      ctx.lineWidth = Math.max(1, W / 550);
      ctx.beginPath();
      const count = Math.round(W / 12);
      for (let i = 0; i < count; i++) {
        const rx = hash(i * 17.3 + 1.2) * (W + 40);
        const ry = hash(i * 41.9 + 5.7) * (H + 40);
        const len = 10 + hash(i * 3.1) * 18;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - len * 0.4, ry + len);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Soft vignette framing for polished diorama feel
    const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.max(W, H) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, timeKey === 'night' ? 'rgba(4, 6, 12, 0.55)' : 'rgba(8, 10, 14, 0.32)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  window.PMPreview = { draw: drawPreview };
})();
