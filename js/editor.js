'use strict';
/* Parking Mania — scenario editor: place, move, rotate, resize; car set-up; undo */
(function () {
  const U = TS.U, E = TS.Editor = {}, Scn = TS.Scn, $ = U.$, el = U.el;
  const W = () => TS.World;
  E.sel = null; E.snap = true; E.undo = []; E.redo = []; E.active = false;
  let giz = null, drag = null, pending = null, lastJSON = '', goal = null;
  const pointers = new Map();
  let pinch = null;

  /* ---------- pictograms ---------- */
  const ICON = {
    car: '<rect x="11" y="4" width="14" height="28" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="14" y="10" width="8" height="5" rx="1.5" fill="currentColor"/><rect x="14" y="23" width="8" height="3.5" rx="1.5" fill="currentColor"/>',
    cone: '<rect x="8" y="8" width="20" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="18" r="6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="18" r="1.8" fill="currentColor"/>',
    bollard: '<circle cx="18" cy="18" r="7" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="18" r="3" fill="currentColor"/>',
    barrier: '<rect x="4" y="13" width="28" height="10" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 13v10M18 13v10M25 13v10" stroke="currentColor" stroke-width="2"/>',
    wall: '<rect x="3" y="15" width="30" height="6" fill="currentColor"/>',
    kerb: '<rect x="3" y="12" width="30" height="12" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 20h30" stroke="currentColor" stroke-width="2"/><path d="M10 12v8M18 12v8M26 12v8" stroke="currentColor" stroke-width="1.2"/>',
    pillar: '<rect x="9" y="9" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 21l12-12M15 27l12-12M9 15l6-6M21 27l6-6" stroke="currentColor" stroke-width="2"/>',
    planter: '<rect x="7" y="7" width="22" height="22" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="18" r="7" fill="currentColor" opacity=".55"/><circle cx="15" cy="15" r="3" fill="currentColor"/>',
    bays: '<path d="M4 8h28M4 8v20M11 8v20M18 8v20M25 8v20M32 8v20" fill="none" stroke="currentColor" stroke-width="2"/>',
    stop: '<rect x="5" y="15" width="26" height="6" rx="1.5" fill="currentColor"/><path d="M9 28h18" stroke="currentColor" stroke-width="2" opacity=".5"/>',
    moto: '<circle cx="9" cy="24" r="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="27" cy="24" r="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 24l6-8h7l5 8M22 16l2-5h4" fill="none" stroke="currentColor" stroke-width="2"/>',
    tree: '<path d="M18 4l9 12h-5l7 9H7l7-9H9z" fill="currentColor" opacity=".8"/><rect x="16.5" y="25" width="3" height="7" fill="currentColor"/>',
    house: '<path d="M6 32V12h24v20M6 12l12-7 12 7" fill="none" stroke="currentColor" stroke-width="2"/><rect x="11" y="16" width="5" height="5" fill="currentColor"/><rect x="20" y="16" width="5" height="5" fill="currentColor"/><rect x="14" y="24" width="8" height="8" fill="currentColor"/>',
    gate: '<rect x="3" y="10" width="5" height="20" fill="currentColor"/><rect x="28" y="10" width="5" height="20" fill="currentColor"/><path d="M8 14l7 6v10M28 14l-7 6v10M11 16v12M25 16v12" fill="none" stroke="currentColor" stroke-width="2"/>',
    ramp: '<path d="M3 28h30V14z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 25l3-1M19 22l3-1M26 19l3-1" stroke="currentColor" stroke-width="2"/>',
    garage: '<path d="M4 32V13L18 5l14 8v19" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 32V18h16v14M10 22h16M10 26h16" fill="none" stroke="currentColor" stroke-width="2"/>',
    lift: '<path d="M5 6v26M31 6v26M18 6v26M5 16h26" fill="none" stroke="currentColor" stroke-width="2"/><rect x="7" y="10" width="9" height="4" rx="1" fill="currentColor"/><rect x="20" y="10" width="9" height="4" rx="1" fill="currentColor"/><rect x="20" y="26" width="9" height="4" rx="1" fill="currentColor"/>'
  };
  const svgIcon = (t) => '<svg viewBox="0 0 36 36" width="30" height="30" aria-hidden="true">' + ICON[t] + '</svg>';

  /* side silhouette drawn from the same profile data the 3D body uses */
  function silhouette(styleKey) {
    const spec = TS.carSpec({ style: styleKey }), S = TS.Cars.shapeOf(spec), L = spec.L, pts = [];
    for (let i = 0; i <= 60; i++) { const f = i / 60, c = S.cap(f); pts.push([(f * L).toFixed(3), (2.35 - Math.max(S.top(f) - (c.end ? 0.12 * c.u * c.u : 0), 0.4)).toFixed(3)]); }
    for (let i = 60; i >= 0; i--) { const f = i / 60, c = S.cap(f); pts.push([(f * L).toFixed(3), (2.35 - (S.bottom(f) + (c.end ? 0.2 * Math.pow(c.u, 3) : 0))).toFixed(3)]); }
    const d = 'M' + pts.map(p => p.join(' ')).join('L') + 'Z';
    const wx = [L / 2 - spec.xF, L / 2 - spec.xR];
    const glass = [];
    for (let i = 0; i <= 30; i++) { const f = U.lerp(spec.st.cowl + 0.02, spec.st.winRear, i / 30); glass.push([(f * L).toFixed(3), (2.35 - (S.belt(f) + 0.9 * (S.top(f) - S.belt(f)) - 0.02)).toFixed(3)]); }
    for (let i = 30; i >= 0; i--) { const f = U.lerp(spec.st.cowl + 0.02, spec.st.winRear, i / 30); glass.push([(f * L).toFixed(3), (2.35 - S.belt(f) - 0.03).toFixed(3)]); }
    return `<svg viewBox="-0.1 0.1 6.2 2.3" preserveAspectRatio="xMinYMax meet" aria-hidden="true"><path d="${d}" fill="currentColor"/><path d="M${glass.map(p => p.join(' ')).join('L')}Z" fill="var(--asphalt-900)" opacity=".75"/>` +
      wx.map(x => `<circle cx="${x.toFixed(3)}" cy="${(2.35 - spec.r).toFixed(3)}" r="${spec.r.toFixed(3)}" fill="var(--asphalt-900)"/><circle cx="${x.toFixed(3)}" cy="${(2.35 - spec.r).toFixed(3)}" r="${(spec.r * 0.55).toFixed(3)}" fill="currentColor"/>`).join('') + '</svg>';
  }

  /* ---------- form helpers ---------- */
  let fid = 0;
  function range(label, val, min, max, step, fmt, onInput) {
    const id = 'f' + (++fid), out = el('output', { for: id, text: fmt(val) });
    const inp = el('input', {
      type: 'range', id, min, max, step, value: val,
      oninput: () => { const v = +inp.value; out.textContent = fmt(v); onInput(v, false); },
      onchange: () => { onInput(+inp.value, true); }
    });
    return el('div', { class: 'fld' }, [el('label', { for: id, text: label }), out, inp]);
  }
  function seg(label, opts, val, onPick) {
    const wrap = el('div', { class: 'seg', role: 'group', 'aria-label': label });
    for (const o of opts) wrap.appendChild(el('button', { type: 'button', class: o.v === val ? 'on' : '', text: o.label, 'aria-pressed': String(o.v === val), onclick: () => onPick(o.v) }));
    return el('div', { class: 'fld' }, [el('span', { class: 'lbl', text: label }), wrap]);
  }
  function swatches(label, cols, val, onPick) {
    const wrap = el('div', { class: 'swatches', role: 'group', 'aria-label': label });
    for (const c of cols) {
      const b = el('button', { type: 'button', class: 'sw' + (c.c.toLowerCase() === String(val).toLowerCase() ? ' on' : ''), title: c.n, 'aria-label': c.n, onclick: () => onPick(c.c) });
      b.style.background = c.c; wrap.appendChild(b);
    }
    return el('div', { class: 'fld' }, [el('span', { class: 'lbl', text: label }), wrap]);
  }
  const cm = v => Math.round(v * 100) + ' cm', m2 = v => v.toFixed(2) + ' m', m1 = v => v.toFixed(1) + ' m', dg = v => Math.round(v) + '°';

  /* ---------- inspector ---------- */
  E.refreshCar = () => {
    const box = $('#inspCar'), p = Scn.data.player, spec = TS.carSpec(p), st = spec.st;
    box.textContent = '';
    const cards = el('div', { class: 'styles' });
    for (const k of TS.STYLE_KEYS) {
      const s = TS.STYLES[k];
      const b = el('button', {
        type: 'button', class: 'style' + (k === p.style ? ' on' : ''), 'aria-pressed': String(k === p.style),
        onclick: () => { if (p.style === k) return; p.style = k; p.L = s.L; p.W = s.W; Scn.rebuildPlayer(); E.refreshCar(); E.refreshSel(); E.commit(); }
      });
      b.innerHTML = silhouette(k) + `<b>${TS.t(s.name)}</b><i>${s.L.toFixed(2)} × ${s.W.toFixed(2)}</i>`;
      cards.appendChild(b);
    }
    box.appendChild(cards);
    box.appendChild(el('p', { class: 'note', text: TS.t(st.blurb) + '.' }));
    const live = (commit) => { Scn.rebuildPlayer(); readout(); if (commit) { E.refreshSel(); E.commit(); } };
    box.appendChild(range('Length', p.L, +(st.L * 0.88).toFixed(2), +(st.L * 1.12).toFixed(2), 0.01, m2, (v, c) => { p.L = v; live(c); }));
    box.appendChild(range('Width', p.W, +(st.W * 0.94).toFixed(2), +(st.W * 1.06).toFixed(2), 0.01, m2, (v, c) => { p.W = v; live(c); }));
    const ro = el('dl', { class: 'facts' });
    const readout = () => {
      const s = TS.carSpec(p);
      ro.innerHTML = `<div><dt>${TS.t('Wheelbase')}</dt><dd>${s.wb.toFixed(2)} m</dd></div><div><dt>${TS.t('Turning circle')}</dt><dd>${s.turn.toFixed(1)} m</dd></div><div><dt>${TS.t('Full lock')}</dt><dd>${Math.round(U.deg(s.lock))}°</dd></div>`;
    };
    readout(); box.appendChild(ro);
    box.appendChild(swatches('Paint', TS.PAINTS, p.color, (c) => { p.color = c; Scn.playerCar.setPaint(c); E.refreshCar(); E.commit(); }));
  };

  /* the narrow-screen bar for the picked object: rotate, open just its settings, delete, let go */
  function syncSelBar() {
    const it = E.sel, ui = $('#ui');
    $('#selBar').hidden = $('#selPanel').hidden = !it;
    if (!it) { ui.classList.remove('sel-open'); $('#selEdit').setAttribute('aria-pressed', 'false'); return; }
    $('#selName').textContent = TS.t(Scn.DEFS[it.t].label);
    $('#selDel').hidden = !!Scn.DEFS[it.t].fixed;
  }
  E.refreshSel = () => {
    syncSelBar();
    const box = $('#inspSel'), it = E.sel;
    box.textContent = '';
    if (!it) return;
    const def = Scn.DEFS[it.t];
    box.appendChild(el('h3', { text: def.label }));
    const rebuild = (commit) => { Scn.rebuild(it); if (commit) E.commit(); };
    const rot = ((Math.round(it.r) % 360) + 360) % 360;
    const rr = range('Rotation', rot, 0, 359, 1, dg, (v, c) => { it.r = v; Scn.sync(it); if (c) E.commit(); });
    box.appendChild(rr);
    box.appendChild(el('div', { class: 'row2' }, [
      el('button', { type: 'button', class: 'ghost', text: '↺ 90°', onclick: () => E.rotate(-90) }),
      el('button', { type: 'button', class: 'ghost', text: '↻ 90°', onclick: () => E.rotate(90) }),
      el('button', { type: 'button', class: 'ghost', text: 'Flip 180°', onclick: () => E.rotate(180) })
    ]));
    if (it.t === 'car') {
      box.appendChild(seg('Body', TS.STYLE_KEYS.map(k => ({ v: k, label: (k === 'van' ? TS.t('Van') : TS.t(TS.STYLES[k].name)) })), it.style, (v) => { it.style = v; rebuild(true); E.refreshSel(); }));
      const seen = {}, cols = TS.TRAFFIC_PAINTS.filter(c => !seen[c] && (seen[c] = 1)).map(c => ({ c, n: c }));
      box.appendChild(swatches('Paint', cols, it.color, (c) => { it.color = c; rebuild(true); E.refreshSel(); }));
    } else if (it.t === 'target') {
      const s = TS.carSpec(Scn.data.player), room = el('p', { class: 'note' });
      const upd = () => {
        const sw = (it.w - s.W) / 2, sl = (it.l - s.L) / 2;
        room.textContent = sw < 0 || sl < 0 ? TS.t('Your car does not fit this bay. Make it bigger or pick a smaller car.') : TS.t('Room around your car: {0} each side, {1} each end.', cm(sw), cm(sl));
        room.classList.toggle('bad', sw < 0 || sl < 0);
      };
      box.appendChild(range('Bay width', it.w, 1.6, 5, 0.05, m2, (v, c) => { it.w = v; upd(); rebuild(c); }));
      box.appendChild(range('Bay length', it.l, 2.8, 10, 0.05, m2, (v, c) => { it.l = v; upd(); rebuild(c); }));
      upd(); box.appendChild(room);
      box.appendChild(seg('Parking direction', [{ v: 0, label: 'Either way' }, { v: 1, label: 'As the arrow' }], it.dir ? 1 : 0, (v) => { if (v) it.dir = 1; else delete it.dir; rebuild(true); E.refreshSel(); }));
      if (it.dir) box.appendChild(el('p', { class: 'note', text: 'The car’s nose must point the way of the arrow. Flip 180° turns the arrow round.' }));
      box.appendChild(el('div', { class: 'row2' }, [
        el('button', { type: 'button', class: 'ghost', text: 'Snug fit', title: '25 cm each side', onclick: () => { it.w = +(s.W + 0.5).toFixed(2); it.l = +(s.L + 0.5).toFixed(2); rebuild(true); E.refreshSel(); } }),
        el('button', { type: 'button', class: 'ghost', text: 'Standard bay', title: '2.5 × 5.0 m', onclick: () => { it.w = Math.max(2.5, +(s.W + 0.3).toFixed(2)); it.l = Math.max(5, +(s.L + 0.3).toFixed(2)); rebuild(true); E.refreshSel(); } })
      ]));
    } else if (it.t === 'bays') {
      box.appendChild(range('Bays', it.n, 1, 14, 1, v => String(v), (v, c) => { it.n = v; rebuild(c); }));
      box.appendChild(range('Bay width', it.w, 1.8, 8, 0.05, m2, (v, c) => { it.w = v; rebuild(c); }));
      box.appendChild(range('Bay depth', it.l, 1.8, 7, 0.05, m2, (v, c) => { it.l = v; rebuild(c); }));
      box.appendChild(range('Angle', it.ang, 45, 90, 5, dg, (v, c) => { it.ang = v; rebuild(c); }));
      box.appendChild(seg('Paint', [{ v: false, label: 'White' }, { v: true, label: 'Yellow' }], !!it.yellow, (v) => { if (v) it.yellow = true; else delete it.yellow; rebuild(true); E.refreshSel(); }));
      box.appendChild(seg('Numbers', [{ v: true, label: 'On' }, { v: false, label: 'Off' }], it.num !== false, (v) => { if (v) delete it.num; else it.num = false; rebuild(true); E.refreshSel(); }));
    } else if (it.t === 'wall') {
      box.appendChild(range('Length', it.len, 1, 24, 0.1, m1, (v, c) => { it.len = v; rebuild(c); }));
    } else if (it.t === 'kerb') {
      box.appendChild(range('Length', it.len, 1, 50, 0.1, m1, (v, c) => { it.len = v; rebuild(c); }));
      box.appendChild(range('Depth', it.dep, 0.3, 6, 0.1, m1, (v, c) => { it.dep = v; rebuild(c); }));
      box.appendChild(el('p', { class: 'note', text: 'Deeper than 0.7 m becomes a paved island.' }));
    } else if (it.t === 'barrier') {
      box.appendChild(seg('Colour', [{ v: 0, label: 'Red' }, { v: 1, label: 'White' }], it.c ? 1 : 0, (v) => { it.c = v; rebuild(true); E.refreshSel(); }));
    } else if (it.t === 'ramp') {
      const note = el('p', { class: 'note' }), upd = () => { note.textContent = TS.t(it.h0 === it.h1 ? 'A flat platform {0} high. Its edges are solid.' : 'Slope {0}%. The end height is at the round handle’s end.', it.h0 === it.h1 ? m2(it.h0) : Math.round(Math.abs(it.h1 - it.h0) / it.l * 100)); };
      box.appendChild(range('Length', it.l, 2, 50, 0.1, m1, (v, c) => { it.l = v; upd(); rebuild(c); }));
      box.appendChild(range('Width', it.w, 2, 24, 0.1, m1, (v, c) => { it.w = v; rebuild(c); }));
      box.appendChild(range('Start height', it.h0, 0, 5, 0.05, m2, (v, c) => { it.h0 = v; upd(); rebuild(c); }));
      box.appendChild(range('End height', it.h1, 0, 5, 0.05, m2, (v, c) => { it.h1 = v; upd(); rebuild(c); }));
      box.appendChild(seg('Surface', [{ v: 0, label: 'Asphalt' }, { v: 1, label: 'Concrete' }], it.m ? 1 : 0, (v) => { it.m = v; rebuild(true); E.refreshSel(); }));
      upd(); box.appendChild(note);
    } else if (it.t === 'garage') {
      box.appendChild(range('Inside width', it.w, 2.4, 5, 0.05, m2, (v, c) => { it.w = v; rebuild(c); }));
      box.appendChild(range('Inside depth', it.l, 4, 9, 0.1, m1, (v, c) => { it.l = v; rebuild(c); }));
      box.appendChild(range('Floor height', it.fh, 0, 0.8, 0.05, cm, (v, c) => { it.fh = v; rebuild(c); }));
      box.appendChild(range('Ramp length', it.rl, 0, 4, 0.1, m1, (v, c) => { it.rl = v; rebuild(c); }));
      box.appendChild(range('Headroom', it.hd, 1.9, 3, 0.05, m2, (v, c) => { it.hd = v; rebuild(c); }));
      box.appendChild(range('Floors above', it.fl, 0, 4, 1, v => String(v), (v, c) => { it.fl = v; rebuild(c); }));
      box.appendChild(range('Paint', it.c, 0, 7, 1, v => String(v + 1), (v, c) => { it.c = v; rebuild(c); }));
    } else if (it.t === 'house') {
      box.appendChild(range('Frontage', it.len, 3, 14, 0.1, m1, (v, c) => { it.len = v; rebuild(c); }));
      box.appendChild(range('Depth', it.dep, 3, 14, 0.1, m1, (v, c) => { it.dep = v; rebuild(c); }));
      box.appendChild(range('Floors', it.fl, 1, 6, 1, v => String(v), (v, c) => { it.fl = v; rebuild(c); }));
      box.appendChild(range('Paint', it.c, 0, 7, 1, v => String(v + 1), (v, c) => { it.c = v; rebuild(c); }));
      box.appendChild(range('Shop sign', it.sh, 0, 8, 1, v => v ? String(v) : TS.t('None'), (v, c) => { it.sh = v; rebuild(c); }));
      box.appendChild(el('p', { class: 'note', text: 'With the round handle ahead of you, the front is on your right.' }));
    } else if (it.t === 'gate') {
      box.appendChild(range('Opening', it.w, 2, 5, 0.05, m2, (v, c) => { it.w = v; it.len = Math.max(it.len, v + 0.8); rebuild(c); E.refreshSel(); }));
      box.appendChild(range('Fence length', it.len, it.w + 0.8, 30, 0.1, m1, (v, c) => { it.len = v; rebuild(c); }));
      box.appendChild(seg('Gate', [{ v: 0, label: 'Swings in' }, { v: 1, label: 'Slides' }], it.sl ? 1 : 0, (v) => { it.sl = v; rebuild(true); E.refreshSel(); }));
    } else if (it.t === 'lift') {
      box.appendChild(range('Slots', it.n, 1, 8, 1, v => String(v), (v, c) => { it.n = v; it.up = (it.up || '').slice(0, v).padEnd(v, '1'); rebuild(c); if (c) E.refreshSel(); }));
      box.appendChild(range('Slot width', it.sw, 2.2, 3.2, 0.05, m2, (v, c) => { it.sw = v; rebuild(c); }));
      box.appendChild(range('Slot length', it.l, 4.6, 6.4, 0.05, m2, (v, c) => { it.l = v; rebuild(c); }));
      const ups = el('div', { class: 'seg', role: 'group', 'aria-label': TS.t('Cars on the upper deck') });
      for (let i = 0; i < it.n; i++) ups.appendChild(el('button', { type: 'button', class: it.up[i] === '1' ? 'on' : '', text: String(i + 1), 'aria-pressed': String(it.up[i] === '1'),
        onclick: () => { const a = it.up.split(''); a[i] = a[i] === '1' ? '0' : '1'; it.up = a.join(''); rebuild(true); E.refreshSel(); } }));
      box.appendChild(el('div', { class: 'fld' }, [el('span', { class: 'lbl', text: 'Cars on the upper deck' }), ups]));
      box.appendChild(el('p', { class: 'note', text: 'The upper deck is 1.95 m up: a panel van will not fit underneath.' }));
    } else if (it.t === 'moto') {
      box.appendChild(range('Paint', it.c, 0, 5, 1, v => String(v + 1), (v, c) => { it.c = v; rebuild(c); }));
    } else if (it.t === 'tree') {
      box.appendChild(seg('Kind', [{ v: 0, label: 'Pine' }, { v: 1, label: 'Round' }], it.k ? 1 : 0, (v) => { it.k = v; rebuild(true); E.refreshSel(); }));
    } else if (it.t === 'start') {
      box.appendChild(el('p', { class: 'note', text: 'This is where you start, and which way you face. Change the car itself under “Your car”.' }));
    }
    if (!def.fixed) box.appendChild(el('div', { class: 'row2' }, [
      el('button', { type: 'button', class: 'ghost', text: 'Duplicate', onclick: () => E.duplicate() }),
      el('button', { type: 'button', class: 'ghost danger', text: 'Delete', onclick: () => E.remove() })
    ]));
  };

  E.refreshYard = () => {
    const box = $('#inspYard'); box.textContent = '';
    box.appendChild(seg('Light', Object.keys(W().TIMES).map(k => ({ v: k, label: W().TIMES[k].label })), Scn.data.time, (v) => {
      Scn.data.time = v; W().setTime(v); Scn.playerCar.setLights(W().timeDef.head, false, false); E.refreshYard(); E.commit();
    }));
    box.appendChild(seg('Weather', [{ v: 'dry', label: 'Dry' }, { v: 'rain', label: 'Rain' }], Scn.data.weather, (v) => {
      Scn.data.weather = v; W().setWeather(v); Scn.playerCar.setLights(W().timeDef.head, false, false); E.refreshYard(); E.commit();
    }));
    box.appendChild(seg('Snapping', [{ v: true, label: '10 cm / 5°' }, { v: false, label: 'Free' }], E.snap, (v) => { E.snap = v; E.refreshYard(); }));
  };

  /* ---------- selection gizmo ---------- */
  function buildGizmo() {
    const mat = new THREE.MeshBasicMaterial({ color: TS.C(0xf5c518), depthTest: false, transparent: true, opacity: 0.95 });
    const g = new THREE.Group(), edges = [];
    const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(pg, mat); m.renderOrder = 20; g.add(m); edges.push(m); }
    const stem = new THREE.Mesh(pg, mat); stem.renderOrder = 20; g.add(stem);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 1, 28), mat); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 21; g.add(ring);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), mat); dot.rotation.x = -Math.PI / 2; dot.renderOrder = 21; g.add(dot);
    g.visible = false; W().scene.add(g);
    giz = { g, edges, stem, ring, dot, hx: 0, hz: 0 };
  }
  function syncGizmo() {
    const it = E.sel;
    giz.g.visible = !!it && E.active;
    if (!giz.g.visible) return;
    const f = Scn.foot(it), pad = 0.12, hl = f.l / 2 + pad, hw = f.w / 2 + pad, t = Math.max(0.035, W().rig.dist * 0.0032), y = 0.05;
    giz.y = Scn.plane(it).y;
    giz.g.position.set(it.x, giz.y, it.z); giz.g.rotation.y = -U.rad(it.r);
    giz.edges[0].position.set(0, y, -hw); giz.edges[0].scale.set(hl * 2 + t, 1, t);
    giz.edges[1].position.set(0, y, hw); giz.edges[1].scale.set(hl * 2 + t, 1, t);
    giz.edges[2].position.set(-hl, y, 0); giz.edges[2].scale.set(t, 1, hw * 2 + t);
    giz.edges[3].position.set(hl, y, 0); giz.edges[3].scale.set(t, 1, hw * 2 + t);
    const hr = W().rig.dist * 0.016, arm = hr * 2.6;
    giz.stem.position.set(hl + arm / 2, y, 0); giz.stem.scale.set(arm, 1, t);
    giz.ring.position.set(hl + arm + hr, y, 0); giz.ring.scale.set(hr, hr, 1);
    giz.dot.position.copy(giz.ring.position); giz.dot.scale.set(hr, hr, 1);
    const hw2 = U.toWorld(it.x, it.z, U.rad(it.r), hl + arm + hr, 0); giz.hx = hw2[0]; giz.hz = hw2[1];
  }

  /* ---------- actions ---------- */
  E.select = (it) => { E.sel = it || null; E.refreshSel(); hint(); };
  E.commit = () => {
    const js = JSON.stringify(Scn.data);
    if (js === lastJSON) return;
    E.undo.push(lastJSON); if (E.undo.length > 100) E.undo.shift();
    E.redo.length = 0; lastJSON = js;
    TS.autosave(); syncUndoButtons();
  };
  E.resetHistory = () => { E.undo.length = 0; E.redo.length = 0; lastJSON = JSON.stringify(Scn.data); syncUndoButtons(); };
  function restore(js) {
    const idx = E.sel ? Scn.data.items.indexOf(E.sel) : -1;
    Scn.load(JSON.parse(js)); lastJSON = JSON.stringify(Scn.data);
    E.sel = idx >= 0 && Scn.data.items[idx] ? Scn.data.items[idx] : null;
    E.refreshAll(); TS.autosave(); syncUndoButtons();
  }
  E.doUndo = () => { if (!E.undo.length) return; E.redo.push(lastJSON); restore(E.undo.pop()); };
  E.doRedo = () => { if (!E.redo.length) return; E.undo.push(lastJSON); restore(E.redo.pop()); };
  function syncUndoButtons() { $('#btnUndo').disabled = !E.undo.length; $('#btnRedo').disabled = !E.redo.length; }
  E.refreshAll = () => { $('#scnName').value = Scn.data.name; E.refreshCar(); E.refreshSel(); E.refreshYard(); hint(); };

  E.rotate = (d) => { const it = E.sel; if (!it) return; it.r = (((it.r + d) % 360) + 360) % 360; Scn.sync(it); E.refreshSel(); E.commit(); };
  E.remove = () => { const it = E.sel; if (!it || Scn.DEFS[it.t].fixed) return; Scn.remove(it); E.select(null); E.commit(); };
  E.duplicate = () => {
    const it = E.sel; if (!it || Scn.DEFS[it.t].fixed) return;
    const f = Scn.foot(it), c = JSON.parse(JSON.stringify(it)), off = U.toWorld(0, 0, U.rad(it.r), 0, Math.min(f.w + 0.4, 3));
    c.x = U.clamp(it.x + off[0], -35, 35); c.z = U.clamp(it.z + off[1], -24, 24);
    if (c.t === 'car') c.p = TS.Cars.plateText(Math.random);
    Scn.add(c); E.select(c); E.commit();
  };
  E.place = (t, x, z) => {
    const it = Scn.newItem(t, U.clamp(x, -35, 35), U.clamp(z, -24, 24));
    Scn.add(it); E.select(it); return it;
  };
  E.focus = (it) => { if (!it) return; goal = Object.assign(goal || {}, { tx: it.x, tz: it.z }); E.select(it); };
  E.view = (top) => { goal = Object.assign(goal || {}, top ? { pitch: 1.553, yaw: Math.PI / 2 } : { pitch: U.rad(47), yaw: Math.PI / 2 }); };
  E.overlapping = () => {
    const A = Scn.parts(Scn.find('start'), true);
    for (const it of Scn.data.items) { if (!Scn.DEFS[it.t].solid) continue; if (Scn.partsHit(A, Scn.parts(it))) return it; }
    return null;
  };

  /* ---------- picking ---------- */
  function pick(x, z) {
    let best = null, bestA = Infinity;
    for (let pass = 0; pass < 2 && !best; pass++) for (const it of Scn.data.items) {
      const def = Scn.DEFS[it.t];
      if ((pass === 0) === !!def.flat) continue;       // solids first, markings second
      if (!U.pointInPoly(x, z, Scn.poly(it, def.pad || 0.06))) continue;
      const f = Scn.foot(it), a = f.l * f.w;
      if (a < bestA) { bestA = a; best = it; }
    }
    return best;
  }
  function handleHit(cx, cy) {
    if (!E.sel) return false;
    const rect = W().renderer.domElement.getBoundingClientRect(), p = W().project(giz.hx, (giz.y || 0) + 0.05, giz.hz);
    return Math.hypot(p[0] - (cx - rect.left), p[1] - (cy - rect.top)) < 20;
  }
  const snapV = (v, alt) => E.snap && !alt ? U.round(v, 0.1) : v;

  /* ---------- pointer ---------- */
  E.pointerDown = (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size > 2) return;
    goal = null;
    if (pointers.size === 2) {
      if (drag && drag.moved) E.commit();
      drag = null;
      const [a, b] = [...pointers.values()];
      pinchStart(a, b);
      return;
    }
    if (e.button === 2 || e.button === 1) { drag = { mode: 'orbit', x: e.clientX, y: e.clientY }; return; }
    const g = W().groundPoint(e.clientX, e.clientY); if (!g) return;
    if (handleHit(e.clientX, e.clientY)) { drag = { mode: 'rotate', it: E.sel, sx: e.clientX, sy: e.clientY, slop: e.pointerType === 'mouse' ? 4 : 10 }; return; }
    const tp = W().terrainPoint(e.clientX, e.clientY) || g, it = pick(tp[0], tp[1]);
    if (it) { E.select(it); drag = { mode: 'move', it, ox: it.x - tp[0], oz: it.z - tp[1], sx: e.clientX, sy: e.clientY, slop: e.pointerType === 'mouse' ? 4 : 10 }; }
    else { E.select(null); drag = { mode: 'pan', gx: g[0], gz: g[1] }; }
  };
  E.pointerMove = (e) => {
    const p = pointers.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; }
    if (pinch && pointers.size === 2) { pinchMove(); return; }
    if (pending && !pending.it) {
      const c = W().renderer.domElement.getBoundingClientRect();
      const over = document.elementFromPoint(e.clientX, e.clientY) === W().renderer.domElement;
      if (over && e.clientX > c.left) {
        const g = W().groundPoint(e.clientX, e.clientY);
        if (g) { pending.it = E.place(pending.t, snapV(g[0]), snapV(g[1])); drag = { mode: 'move', it: pending.it, ox: 0, oz: 0, moved: true }; }
      }
    }
    if (!drag) return;
    const r = W().rig;
    if (drag.mode === 'orbit') {
      r.yaw += (e.clientX - drag.x) * 0.006; r.pitch = U.clamp(r.pitch + (e.clientY - drag.y) * 0.005, 0.22, 1.553);
      drag.x = e.clientX; drag.y = e.clientY; W().applyRig(); return;
    }
    /* a press that only selects an item must not move it: the slight shake of a click or a tap would snap it to the grid,
       record an edit and throw away everything that could still be redone. It moves once the pointer has really travelled. */
    if (drag.slop && !drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < drag.slop) return;
    const g = drag.mode === 'pan' ? W().groundPoint(e.clientX, e.clientY) : W().terrainPoint(e.clientX, e.clientY); if (!g) return;
    if (drag.mode === 'pan') {
      r.tx = U.clamp(r.tx + drag.gx - g[0], -40, 40); r.tz = U.clamp(r.tz + drag.gz - g[1], -30, 30); W().applyRig();
    } else if (drag.mode === 'move') {
      const it = drag.it;
      it.x = U.clamp(snapV(g[0] + drag.ox, e.altKey), -35.5, 35.5); it.z = U.clamp(snapV(g[1] + drag.oz, e.altKey), -24.5, 24.5);
      Scn.sync(it); drag.moved = true;
    } else if (drag.mode === 'rotate') {
      const it = drag.it; let a = U.deg(Math.atan2(g[1] - it.z, g[0] - it.x));
      if (E.snap && !e.altKey) a = U.round(a, e.shiftKey ? 45 : 5);
      it.r = ((a % 360) + 360) % 360; Scn.sync(it); drag.moved = true;
    }
  };
  /* two fingers: pinch zooms, twist turns the yard and the midpoint pans, all about the ground under the midpoint;
     sliding both fingers up or down together tilts instead. The gesture picks one of the two once the fingers have moved. */
  function twoFingers(a, b) {
    return { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), ang: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }
  function pinchStart(a, b) {
    W().camera.updateMatrixWorld();
    const G = W().groundPoint, ga = G(a.x, a.y), gb = G(b.x, b.y);
    // the spots of ground under the two fingers: the yard is turned, zoomed and panned to keep them there
    const held = ga && gb && Math.hypot(gb[0] - ga[0], gb[1] - ga[1]) > 0.05 ? { a: ga, b: gb } : null;
    pinch = { mode: null, a0: { x: a.x, y: a.y }, b0: { x: b.x, y: b.y }, held, ...twoFingers(a, b) };
  }
  function pinchMove() {
    const [a, b] = [...pointers.values()], now = twoFingers(a, b), r = W().rig, cam = W().camera, G = W().groundPoint;
    if (!pinch.mode) {
      // each finger reports its own moves, so wait until both have moved (or one has gone far, as in a pinch about a still finger)
      const ay = a.y - pinch.a0.y, by = b.y - pinch.b0.y, ma = Math.hypot(a.x - pinch.a0.x, ay), mb = Math.hypot(b.x - pinch.b0.x, by);
      if (Math.min(ma, mb) < 8 && Math.max(ma, mb) < 30) return;
      const sideBySide = Math.abs(a.x - b.x) > Math.abs(a.y - b.y);
      const together = ay * by > 0 && Math.min(Math.abs(ay), Math.abs(by)) > Math.max(Math.abs(ay), Math.abs(by)) * 0.5;
      const steady = Math.abs(now.d - pinch.d) < Math.min(Math.abs(ay), Math.abs(by)) * 0.6 && Math.abs(U.wrapPi(now.ang - pinch.ang)) < 0.12;
      pinch.mode = sideBySide && together && steady ? 'tilt' : 'map';
    }
    if (pinch.mode === 'tilt') {
      r.pitch = U.clamp(r.pitch + (now.my - pinch.my) * 0.005, 0.22, 1.553);
      W().applyRig();
    } else {
      // compare the ground now under the fingers with the ground they took hold of; on screen only when that fails
      const h = pinch.held, na = G(a.x, a.y), nb = G(b.x, b.y);
      let scale = pinch.d / now.d, turn = U.wrapPi(now.ang - pinch.ang), g0 = G(pinch.mx, pinch.my);
      if (h && na && nb && Math.hypot(nb[0] - na[0], nb[1] - na[1]) > 0.05) {
        scale = Math.hypot(h.b[0] - h.a[0], h.b[1] - h.a[1]) / Math.hypot(nb[0] - na[0], nb[1] - na[1]);
        turn = U.wrapPi(Math.atan2(nb[1] - na[1], nb[0] - na[0]) - Math.atan2(h.b[1] - h.a[1], h.b[0] - h.a[0]));
        g0 = [(h.a[0] + h.b[0]) / 2, (h.a[1] + h.b[1]) / 2];
      }
      r.dist = U.clamp(r.dist * scale, 8, 110);
      r.yaw = U.wrapPi(r.yaw - turn);
      W().applyRig(); cam.updateMatrixWorld();
      const g1 = G(now.mx, now.my);
      if (g0 && g1) { r.tx = U.clamp(r.tx + g0[0] - g1[0], -40, 40); r.tz = U.clamp(r.tz + g0[1] - g1[1], -30, 30); W().applyRig(); }
    }
    cam.updateMatrixWorld();
    Object.assign(pinch, now);
  }
  E.hover = (e) => {
    if (drag || pending || e.pointerType !== 'mouse') return;
    const c = W().renderer.domElement, g = W().groundPoint(e.clientX, e.clientY);
    const tp = g && W().terrainPoint(e.clientX, e.clientY);
    c.style.cursor = handleHit(e.clientX, e.clientY) ? 'crosshair' : tp && pick(tp[0], tp[1]) ? 'move' : 'grab';
  };
  E.pointerUp = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pending) {
      if (!pending.it) { const r = W().rig; E.place(pending.t, snapV(r.tx + (Math.random() - 0.5) * 2), snapV(r.tz + (Math.random() - 0.5) * 2)); }
      pending = null; E.commit(); E.refreshSel();
    }
    if (drag && drag.moved) { E.commit(); E.refreshSel(); }
    drag = null;
  };
  E.wheel = (e) => {
    const r = W().rig, g0 = W().groundPoint(e.clientX, e.clientY);
    goal = null;
    r.dist = U.clamp(r.dist * Math.exp(e.deltaY * 0.0012), 8, 110); W().applyRig();
    const g1 = W().groundPoint(e.clientX, e.clientY);
    if (g0 && g1) { r.tx = U.clamp(r.tx + g0[0] - g1[0], -40, 40); r.tz = U.clamp(r.tz + g0[1] - g1[1], -30, 30); W().applyRig(); }
  };

  E.key = (e, down) => {
    if (!down) return;
    const mod = e.ctrlKey || e.metaKey, it = E.sel;
    if (mod && e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? E.doRedo() : E.doUndo(); return; }
    if (mod && e.code === 'KeyY') { e.preventDefault(); E.doRedo(); return; }
    if (mod && e.code === 'KeyD') { e.preventDefault(); E.duplicate(); return; }
    if (mod) return;
    switch (e.code) {
      case 'Delete': case 'Backspace': E.remove(); e.preventDefault(); break;
      case 'KeyQ': E.rotate(e.shiftKey ? -45 : e.altKey ? -1 : -5); break;
      case 'KeyE': E.rotate(e.shiftKey ? 45 : e.altKey ? 1 : 5); break;
      case 'KeyR': E.rotate(90); break;
      case 'Escape': E.select(null); break;
      case 'ArrowLeft': case 'ArrowRight': case 'ArrowUp': case 'ArrowDown':
        if (it) {
          const s = e.shiftKey ? 0.5 : 0.1; e.preventDefault();
          it.x = U.clamp(+(it.x + (e.code === 'ArrowLeft' ? -s : e.code === 'ArrowRight' ? s : 0)).toFixed(3), -35.5, 35.5);
          it.z = U.clamp(+(it.z + (e.code === 'ArrowUp' ? -s : e.code === 'ArrowDown' ? s : 0)).toFixed(3), -24.5, 24.5);
          Scn.sync(it); E.commit();
        }
        break;
    }
  };

  function hint() {
    const h = $('#hint'); if (!h) return;
    const touch = matchMedia('(pointer: coarse)').matches;
    h.textContent = TS.t(E.sel
      ? (touch ? 'Drag to move · drag the round handle to rotate' : 'Drag to move · round handle or Q / E to rotate · arrows nudge · Ctrl+D duplicate · Del remove')
      : (touch ? 'Tap an object to select · drag the ground to pan · two fingers: pinch to zoom, twist to turn, slide up or down to tilt' : 'Drag objects in from the left · drag the ground to pan · right-drag to orbit · scroll to zoom'));
  }

  /* ---------- lifecycle ---------- */
  E.refreshPalette = () => {
    const pal = $('#paletteList'); pal.textContent = '';
    for (const t of Scn.PALETTE) {
      const L = Scn.DEFS[t].label, short = Scn.DEFS[t].short || L;
      const b = el('button', { type: 'button', class: 'pal', html: svgIcon(t) + '<span>' + TS.t(short) + '</span>' });
      b.title = TS.t('Add {0}', TS.t(L).toLowerCase());
      b.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; pending = { t, it: null }; e.preventDefault(); });
      b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const r = W().rig; E.place(t, snapV(r.tx), snapV(r.tz)); E.commit(); } });
      pal.appendChild(b);
    }
  };
  E.init = () => {
    buildGizmo();
    E.refreshPalette();
    window.addEventListener('pointermove', (e) => { if (pending && E.active) E.pointerMove(e); });
    window.addEventListener('pointerup', (e) => { if (pending && E.active) E.pointerUp(e); });
    $('#btnFindCar').addEventListener('click', () => E.focus(Scn.find('start')));
    $('#btnFindBay').addEventListener('click', () => E.focus(Scn.find('target')));
    $('#btnUndo').addEventListener('click', E.doUndo); $('#btnRedo').addEventListener('click', E.doRedo);
    $('#btnTop').addEventListener('click', () => E.view(true)); $('#btn3d').addEventListener('click', () => E.view(false));
    $('#selRotL').addEventListener('click', () => E.rotate(-90));
    $('#selRotR').addEventListener('click', () => E.rotate(90));
    $('#selDel').addEventListener('click', () => E.remove());
    $('#selClose').addEventListener('click', () => E.select(null));
    $('#selEdit').addEventListener('click', () => {
      const ui = $('#ui'), on = !ui.classList.contains('sel-open');
      ui.classList.toggle('sel-open', on); if (on) ui.classList.remove('insp-open'); $('#selEdit').setAttribute('aria-pressed', String(on));
    });
    $('#selPanelClose').addEventListener('click', () => E.select(null));
    $('#scnName').addEventListener('change', (e) => { Scn.data.name = e.target.value.trim().slice(0, 48) || TS.t('Untitled yard'); e.target.value = Scn.data.name; E.commit(); });
  };
  E.enter = () => {
    E.active = true;
    const r = W().rig, s = E.savedRig || { tx: 0, tz: -3, ty: 0, dist: 52, yaw: Math.PI / 2, pitch: U.rad(47) };
    Object.assign(r, s); W().applyRig();
    E.refreshAll(); syncUndoButtons();
  };
  E.leave = () => { TS.Ground.occlude(null); W().setShift(0); W().renderer.domElement.style.cursor = ''; E.active = false; E.savedRig = Object.assign({}, W().rig); giz.g.visible = false; drag = null; pending = null; };
  E.frameScenario = () => {
    const st = Scn.find('start'), tg = Scn.find('target');
    E.savedRig = { tx: (st.x + tg.x) / 2, tz: (st.z + tg.z) / 2 + 1, ty: 0, dist: U.clamp(Math.hypot(st.x - tg.x, st.z - tg.z) * 1.4 + 36, 44, 80), yaw: Math.PI / 2, pitch: U.rad(47) };
    if (E.active) { goal = Object.assign({}, E.savedRig); }
  };
  const tags = {};
  function tag(id, it, y) {
    const t = tags[id] || (tags[id] = document.getElementById(id));
    const p = W().project(it.x, y + TS.Ground.at(it.x, it.z), it.z);
    const on = p[2] < 1 && p[0] > 0 && p[0] < W().vw && p[1] > 60 && p[1] < W().vh;
    t.style.display = on ? '' : 'none';
    if (on) t.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) translate(-50%, -100%)`;
  }
  E.update = (dt) => {
    const r = W().rig;
    if (W().vw > 900) { const a = $('#palette').getBoundingClientRect(), b = $('#inspector').getBoundingClientRect(); W().setShift((W().vw - b.left - a.right) / 2); } else W().setShift(0);
    if (goal) {
      const k = Math.min(1, dt * 7); let rem = 0;
      for (const key in goal) { const d = key === 'yaw' ? U.wrapPi(goal[key] - r[key]) : goal[key] - r[key]; r[key] += d * k; rem += Math.abs(d); }
      if (rem < 0.002) goal = null;
    }
    W().applyRig();
    W().setShadowFocus(r.tx, r.tz);
    syncGizmo();
    const tg = Scn.find('target'), st = Scn.find('start');
    if (tg._v) tg._v.obj.userData.setState(false, performance.now() / 1000);
    tag('tagYou', st, TS.carSpec(Scn.data.player).H + 0.5); tag('tagTarget', tg, 3.9);
    // houses and garages step aside when they hide your car, the bay, or what you are working on
    const look = [];
    for (let k = 0; k <= 4; k++) look.push([U.lerp(st.x, tg.x, k / 4), U.lerp(st.z, tg.z, k / 4)]);      // the whole way from the car to the bay
    if (E.sel && E.sel !== st && E.sel !== tg) look.push([E.sel.x, E.sel.z]);
    for (let i = 0; i < look.length; i++) (lookPts[i] || (lookPts[i] = new THREE.Vector3())).set(look[i][0], TS.Ground.at(look[i][0], look[i][1]) + 0.6, look[i][1]);
    lookPts.length = look.length;
    TS.Ground.occlude(W().camera.position, lookPts, E.sel);
  };
  const lookPts = [];
})();
