'use strict';
/* Parking Mania — boot, mode switching, storage, dialogs, input routing, frame loop */
(function () {
  const U = TS.U, $ = U.$, el = U.el, W = TS.World, Scn = TS.Scn, E = TS.Editor, D = TS.Drive;
  const ui = $('#ui'), canvas = $('#view');
  let mode = 'edit';
  // storage keys keep the game's first name so saves made before the rename still load
  const LS = { cur: 'tightspot.current', saves: 'tightspot.saves', set: 'tightspot.settings' };
  const lsGet = (k) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  TS.autosave = () => lsSet(LS.cur, Scn.data);
  TS.saveSettings = () => lsSet(LS.set, D.settings);
  TS.syncToggles = () => {
    $('#bGuides').setAttribute('aria-pressed', String(D.settings.guides));
    $('#bMirrors').setAttribute('aria-pressed', String(D.settings.mirrors));
    $('#bSound').setAttribute('aria-pressed', String(D.settings.sound));
    $('#bCreep').setAttribute('aria-pressed', String(D.settings.creep));
    const easy = D.settings.gearbox === 'easy';
    $('#bGearbox').textContent = easy ? TS.t('Easy gears') : 'P-R-N-D';
    $('#keysDrive').textContent = TS.t(easy ? 'Forward / reverse (brakes first)' : 'Gas / brake. Q and E move the selector');
    TS.saveSettings();
  };

  /* ---------- modes ---------- */
  function setMode(m) {
    if (m === 'drive') {
      const hit = E.overlapping();
      if (hit) { E.select(hit); E.focus(Scn.find('start')); flashHint(TS.t('Your car starts inside the {0}. Move one of them first.', TS.t(Scn.DEFS[hit.t].label).toLowerCase())); return; }
      const s = TS.carSpec(Scn.data.player), t = Scn.find('target');
      if (t.w < s.W + 0.04 || t.l < s.L + 0.04) { E.select(t); flashHint(TS.t('The target bay is smaller than your car. Resize it first.')); return; }
    }
    if (mode === 'edit' && m !== 'edit') E.leave();
    if (mode === 'drive' && m !== 'drive') D.stop();
    mode = m; ui.dataset.mode = m; ui.classList.remove('insp-open');
    hideResult();
    if (m === 'edit') E.enter();
    else { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); D.start(); showKeys(true); }
  }
  let hintT = 0;
  function flashHint(msg) {
    const t = $('#toast'); t.textContent = msg; t.dataset.kind = 'warn'; t.classList.add('on');
    clearTimeout(hintT); hintT = setTimeout(() => t.classList.remove('on'), 3600);
  }
  let keysT = 0;
  function showKeys(auto) {
    const k = $('#keys'); k.hidden = false; clearTimeout(keysT);
    if (auto) keysT = setTimeout(() => { k.hidden = true; }, 9000);
  }

  function renderResult(r) {
    $('#rGrade').textContent = r.grade;
    $('#rScore').innerHTML = r.score + '<small> / 100</small>';
    $('#rVerdict').textContent = TS.t(r.verdict) + TS.t(r.reversed ? ' Reversed in.' : ' Drove in forwards.');
    const ul = $('#rRows'); ul.textContent = '';
    for (const row of r.rows) ul.appendChild(el('li', null, [el('b', { text: row.label }), el('span', { text: row.detail }), el('em', { class: row.p ? 'pen' : '', text: row.p ? '−' + row.p : '✓' })]));
  }
  TS.onFinish = (r) => {
    renderResult(r);
    setTimeout(() => {
      if (mode !== 'drive' || !D.S || !D.S.done) return;
      const r = $('#result'), small = W.vw <= 900 || W.vh < 620;          // on a phone the details start folded away so the car stays in view
      r.hidden = false; r.classList.toggle('mini', small); $('#rHide').setAttribute('aria-expanded', String(!small));
      ui.classList.add('done'); syncReview(); shiftForResult();
    }, 650);
  };
  // slide the picture so the car is centred in the space the result panel leaves free
  function shiftForResult() {
    const r = $('#result');
    if (r.hidden || !ui.classList.contains('done')) { if (mode === 'drive') W.setShift(0); return; }
    const b = r.getBoundingClientRect();
    W.setShift(b.width < W.vw * 0.6 ? -(b.right + 8) / 2 : 0);
  }
  function hideResult() { $('#result').hidden = true; ui.classList.remove('done'); if (mode === 'drive') W.setShift(0); }
  function syncReview() { $('#rTop').setAttribute('aria-pressed', String(D.review === 'top')); $('#rOrbit').setAttribute('aria-pressed', String(D.review === 'orbit')); }

  /* ---------- language ---------- */
  // a scenario that still carries one of the ready-made names is renamed with the language
  function followName() {
    const n = Scn.data && Scn.data.name; if (!n) return;
    for (const k of ['My practice yard', 'Untitled yard'].concat(Scn.PRESETS.map(p => p.name))) if (n === k || n === TS.VI[k]) { Scn.data.name = TS.t(k); return; }
  }
  // Page title, description and address follow the language, so each language has its own findable page
  // (?lang=en, ?lang=vi). Skipped when the game is embedded as a Claude artifact.
  const HEAD = {
    en: ['Parking Mania – 3D Car Parking Practice Simulator', 'Free 3D car parking simulator in your browser. Build your own scenario, pick your car, then practise reverse bay, parallel and angled parking with mirrors, a reversing camera and sensors.'],
    vi: ['Parking Mania – Mô phỏng luyện đỗ xe 3D', 'Trò mô phỏng luyện đỗ xe 3D miễn phí trên trình duyệt. Tự dựng tình huống, chọn xe rồi tập lùi chuồng, ghép ngang và đỗ chéo với gương chiếu hậu, camera lùi và cảm biến.']
  };
  function seoHead(explicit) {
    if (window.claude) return;
    try {
      const h = HEAD[TS.lang] || HEAD.en, set = (sel, attr, v) => { const e = document.head.querySelector(sel); if (e) e.setAttribute(attr, v); };
      document.title = h[0];
      set('meta[name="description"]', 'content', h[1]); set('meta[property="og:title"]', 'content', h[0]); set('meta[property="og:description"]', 'content', h[1]);
      set('meta[name="twitter:title"]', 'content', h[0]); set('meta[name="twitter:description"]', 'content', h[1]);
      set('meta[property="og:locale"]', 'content', TS.lang === 'vi' ? 'vi_VN' : 'en_GB'); set('meta[property="og:locale:alternate"]', 'content', TS.lang === 'vi' ? 'en_GB' : 'vi_VN');
      if (!explicit) return;
      const u = new URL(location.href); u.searchParams.set('lang', TS.lang);
      history.replaceState(null, '', u);
      const c = document.head.querySelector('link[rel="canonical"]'); if (c) { const base = c.href.split('?')[0]; c.href = base + '?lang=' + TS.lang; set('meta[property="og:url"]', 'content', c.href); }
    } catch (e) { }
  }
  TS.setLang = (l) => {
    TS.lang = l in TS.LANGS ? l : 'en';
    document.documentElement.lang = TS.lang;
    try { localStorage.setItem('tightspot.lang', TS.lang); } catch (e) { }
    seoHead(true);
    $('#btnLang').textContent = TS.lang.toUpperCase();
    followName(); TS.localize(); E.refreshPalette(); TS.syncToggles();
    if (mode === 'edit') { E.refreshAll(); TS.autosave(); }
    else { D.relabel(); if (!$('#result').hidden) renderResult(D.rescore()); }
  };

  /* ---------- scenarios dialog ---------- */
  function openDlg(title, body) { $('#dlgTitle').textContent = TS.t(title); const b = $('#dlgBody'); b.textContent = ''; b.appendChild(body); $('#dlg').hidden = false; $('#dlgClose').focus(); }
  function closeDlg() { $('#dlg').hidden = true; }
  function applyScenario(data) {
    Scn.load(data); followName(); E.sel = null; E.frameScenario(); E.refreshAll(); E.commit(); closeDlg();
  }
  function scenariosDlg() {
    const root = el('div');
    root.appendChild(el('h4', { text: 'Ready-made' }));
    const grid = el('div', { class: 'presets' });
    for (const p of Scn.PRESETS) grid.appendChild(el('button', { type: 'button', class: 'preset', onclick: () => applyScenario(p.make()) }, [el('b', { text: p.name }), el('span', { text: p.note })]));
    root.appendChild(grid);

    root.appendChild(el('h4', { text: 'Saved in this browser' }));
    const list = el('ul', { class: 'saves' });
    const draw = () => {
      list.textContent = '';
      const saves = lsGet(LS.saves) || [];
      if (!saves.length) list.appendChild(el('li', null, [el('span', { text: 'Nothing saved yet.' })]));
      saves.forEach((s, i) => list.appendChild(el('li', null, [
        el('span', null, [s.name + ' ', el('small', { text: new Date(s.at).toLocaleDateString() })]),
        el('button', { type: 'button', class: 'btn', text: 'Load', onclick: () => applyScenario(s.data) }),
        el('button', { type: 'button', class: 'btn', text: 'Delete', onclick: () => { saves.splice(i, 1); lsSet(LS.saves, saves); draw(); } })
      ])));
    };
    draw(); root.appendChild(list);
    const msg = el('p');
    root.appendChild(el('div', { class: 'inline' }, [el('button', {
      type: 'button', class: 'btn', text: TS.t('Save “{0}”', Scn.data.name), onclick: () => {
        const saves = (lsGet(LS.saves) || []).filter(s => s.name !== Scn.data.name);
        saves.unshift({ name: Scn.data.name, at: Date.now(), data: Scn.serialize() });
        const ok = lsSet(LS.saves, saves.slice(0, 30));
        msg.textContent = TS.t(ok ? 'Saved. It stays in this browser only; use a code to move it elsewhere.' : 'This browser would not store it. Copy the code below instead.');
        msg.className = ok ? '' : 'err'; draw();
      }
    }), msg]));

    root.appendChild(el('h4', { text: 'Share as a code' }));
    const out = el('textarea', { readonly: '', id: 'codeOut', 'aria-label': 'Code for this scenario' }); out.value = Scn.toCode();
    const cmsg = el('p');
    root.appendChild(out);
    root.appendChild(el('div', { class: 'inline' }, [el('button', {
      type: 'button', class: 'btn', text: 'Copy code', onclick: () => {
        out.select();
        (navigator.clipboard ? navigator.clipboard.writeText(out.value) : Promise.reject()).then(() => { cmsg.textContent = TS.t('Copied.'); }, () => { cmsg.textContent = TS.t('Select the text above and copy it by hand.'); });
      }
    }), cmsg]));
    const inp = el('textarea', { id: 'codeIn', placeholder: 'Paste a code that starts with TS1.', 'aria-label': 'Paste a scenario code' });
    const imsg = el('p');
    root.appendChild(el('h4', { text: 'Load a code' })); root.appendChild(inp);
    root.appendChild(el('div', { class: 'inline' }, [el('button', {
      type: 'button', class: 'btn', text: 'Load code', onclick: () => { try { applyScenario(Scn.fromCode(inp.value)); } catch (e) { imsg.textContent = TS.t(e.message && e.message.startsWith('That') ? e.message : 'That code is damaged. Copy the whole thing and try again.'); imsg.className = 'err'; } }
    }), imsg]));
    openDlg('Scenarios', root);
  }
  function helpDlg() {
    const rows = [[['W', '↑'], 'Accelerate (in easy gears: go forward)'], [['S', '↓'], 'Brake (in easy gears: then reverse)'], [['A', 'D'], 'Steer. Let go and the wheel holds its angle'], [['X'], 'Let go of the wheel: it unwinds as you roll'],
      [['Shift'], 'Hold for a gentle crawl and slower, finer steering'], [['Space'], 'Handbrake, and finish once inside the bay'], [['P'], 'Park. You can also click P, R, N or D on the dashboard'],
      [['Q', 'E'], 'Step the selector through P-R-N-D'], [['K'], 'Creep: the car rolls in D or R until you brake'], [['C'], 'Change camera'], [['G'], 'Predicted path lines'],
      [['M'], 'Door mirror views'], [['R'], 'Restart the attempt'], [['Esc'], 'Back to the editor']];
    const g = el('div', { class: 'helpgrid' });
    for (const r of rows) g.appendChild(el('div', null, [el('span', { class: 'k' }, r[0].map(k => el('span', { class: 'kbd', text: k }))), r[1]]));
    const root = el('div', null, [g,
      el('p', { text: 'The steering holds wherever you leave it, as if your hands stayed on the wheel: tap A or D for a little lock, hold for more, and press X to let go, after which the wheel unwinds by itself as the car rolls, faster the quicker you are moving. With a mouse you can also drag round the small steering wheel on the dashboard. The rear camera opens whenever you select reverse and shows a mirror image, with bars at 0.4, 1 and 2 metres.' }),
      el('p', { text: 'Mirrors and the rear camera can be aimed: drag the picture to move it (tilt a mirror down to watch the kerb or the bay line), scroll over a mirror to widen or narrow it, and double-click to put it back. Your aim is remembered.' }),
      el('p', { text: 'Contact is checked against the real shapes: the rounded body corners, the door mirrors at mirror height, and the tyres. A mirror or a bumper will pass over a low kerb, but a tyre will stop against it, and a mirror will clip a wall, a pillar or another car.' }),
      el('p', { text: 'To finish, stop with the whole body inside the yellow lines and hold still. You lose points for angle, being off-centre, contacts, extra shunts and taking over a minute. Selecting P inside the bay finishes straight away. The result opens to one side so you can still orbit round the car and see how it sits.' })]);
    openDlg('Controls', root);
  }

  /* ---------- input ---------- */
  const typing = (e) => { const t = e.target; return t && (t.tagName === 'INPUT' && t.type !== 'range' || t.tagName === 'TEXTAREA'); };
  window.addEventListener('keydown', (e) => {
    if (typing(e)) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); return; }
    if (!$('#dlg').hidden) { if (e.key === 'Escape') closeDlg(); return; }
    if (mode === 'drive') {
      D.keys[e.code] = true;
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Escape') { setMode('edit'); return; }
      if (e.code === 'KeyR') { hideResult(); D.restart(); return; }
      if (e.code === 'KeyH') { const k = $('#keys'); clearTimeout(keysT); k.hidden = !k.hidden; return; }
      if (e.code === 'Enter' && !$('#result').hidden) { e.preventDefault(); hideResult(); D.restart(); canvas.focus(); return; }
      if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'KeyS' || e.code === 'ArrowDown') { clearTimeout(keysT); keysT = setTimeout(() => { $('#keys').hidden = true; }, 2500); }
      D.key(e, true);
    } else {
      if (e.target && e.target.type === 'range' && e.code.startsWith('Arrow')) return;
      E.key(e, true);
    }
  });
  window.addEventListener('keyup', (e) => { D.keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in D.keys) D.keys[k] = false; });

  let camDrag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') document.body.classList.add('touch');
    canvas.setPointerCapture(e.pointerId);
    if (mode === 'edit') E.pointerDown(e);
    else camDrag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (mode === 'edit') { E.pointerMove(e); if (!e.buttons) E.hover(e); }
    else if (camDrag && camDrag.id === e.pointerId) { D.orbit(e.clientX - camDrag.x, e.clientY - camDrag.y); camDrag.x = e.clientX; camDrag.y = e.clientY; }
  });
  const up = (e) => { if (mode === 'edit') E.pointerUp(e); camDrag = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (mode === 'edit') E.wheel(e); else D.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('dblclick', () => { if (mode === 'drive') { D.camYaw = 0; D.camPitch = null; D.camDist = 1; } });

  // Dashboard buttons act on pointer-down, not click: a click is never sent for a second finger,
  // and you change gear with one finger while another holds the brake pedal.
  function press(node, fn) {
    let t = -1e9;
    node.addEventListener('pointerdown', (e) => { if (e.button) return; t = e.timeStamp; fn(e); });
    node.addEventListener('mousedown', (e) => e.preventDefault());                    // keep keyboard focus where it was
    node.addEventListener('click', (e) => { if (e.timeStamp - t > 700) fn(e); });     // keyboard activation
  }

  /* touch driving controls */
  // A steering wheel you turn by dragging round it: the big one on a phone, the small dashboard one with a mouse.
  function wheelControl(wheel) {
    let wa = null;
    const ang = (e) => { const r = wheel.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
    wheel.addEventListener('pointerdown', (e) => {
      wheel.setPointerCapture(e.pointerId); const S = D.S; if (!S || S.done) return;
      wa = { last: ang(e), deg: S.steer / S.sp.lock * 540 }; D.input.steer = wa.deg / 540; e.preventDefault();
    });
    wheel.addEventListener('mousedown', (e) => e.preventDefault());
    wheel.addEventListener('pointermove', (e) => {
      if (!wa) return; const a = ang(e); wa.deg = U.clamp(wa.deg + U.deg(U.wrapPi(a - wa.last)), -540, 540); wa.last = a; D.input.steer = wa.deg / 540;
    });
    // a finger lifted off the wheel lets it unwind; a mouse leaves it where it is
    const wu = (e) => { if (!wa) return; wa = null; D.input.steer = null; D.steerFree = e.pointerType === 'touch'; };
    wheel.addEventListener('pointerup', wu); wheel.addEventListener('pointercancel', wu);
  }
  function touchControls() {
    wheelControl($('#tWheel')); wheelControl($('#wheel'));
    for (const [id, key] of [['#tGas', 'gas'], ['#tBrake', 'brake']]) {
      const p = $(id);
      const val = (e) => { const r = p.getBoundingClientRect(); return U.clamp(1.15 - (e.clientY - r.top) / r.height, 0.25, 1); };
      p.addEventListener('pointerdown', (e) => { p.setPointerCapture(e.pointerId); D.input[key] = val(e); p.classList.add('on'); e.preventDefault(); });
      p.addEventListener('pointermove', (e) => { if (D.input[key]) D.input[key] = val(e); });
      const pu = () => { D.input[key] = 0; p.classList.remove('on'); };
      p.addEventListener('pointerup', pu); p.addEventListener('pointercancel', pu);
    }
    press($('#tGear'), () => { const S = D.S; if (!S) return; D.shift(S.gear === 'D' ? 'R' : 'D'); });
    if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
  }

  /* ---------- buttons ---------- */
  function wire() {
    $('#btnDrive').addEventListener('click', () => setMode('drive'));
    $('#btnLang').addEventListener('click', () => { TS.setLang(TS.lang === 'en' ? 'vi' : 'en'); canvas.focus(); });
    $('#btnScenarios').addEventListener('click', scenariosDlg);
    $('#btnInspector').addEventListener('click', () => ui.classList.toggle('insp-open'));
    $('#dlgClose').addEventListener('click', closeDlg);
    $('#dlg').addEventListener('pointerdown', (e) => { if (e.target.id === 'dlg') closeDlg(); });
    $('#bEdit').addEventListener('click', () => setMode('edit'));
    $('#bRestart').addEventListener('click', () => { hideResult(); D.restart(); canvas.focus(); });
    $('#bCam').addEventListener('click', () => { D.nextCam(); canvas.focus(); });
    $('#bGuides').addEventListener('click', () => { D.settings.guides = !D.settings.guides; TS.syncToggles(); canvas.focus(); });
    $('#bMirrors').addEventListener('click', () => { D.toggleMirrors(); canvas.focus(); });
    press($('#bCreep'), () => D.toggleCreep());
    press($('#gearSel'), (e) => { const b = e.target.closest('[data-g]'); if (b) D.shift(b.dataset.g); });
    $('#bSound').addEventListener('click', () => { D.settings.sound = !D.settings.sound; D.audio.setMute(!D.settings.sound); TS.syncToggles(); canvas.focus(); });
    $('#bGearbox').addEventListener('click', () => {
      D.settings.gearbox = D.settings.gearbox === 'easy' ? 'selector' : 'easy'; TS.syncToggles();
      D.toast(TS.t(D.settings.gearbox === 'easy' ? 'Easy gears: W goes forward, S reverses' : 'Selector: click P R N D, or step with Q and E'));
      if (D.S && D.settings.gearbox === 'easy' && D.S.gear !== 'R') D.shift('D');
      canvas.focus();
    });
    $('#bHelp').addEventListener('click', helpDlg);
    $('#rRetry').addEventListener('click', () => { hideResult(); D.restart(); canvas.focus(); });
    $('#rHide').addEventListener('click', () => { const r = $('#result'), mini = r.classList.toggle('mini'); $('#rHide').setAttribute('aria-expanded', String(!mini)); shiftForResult(); });
    $('#rTop').addEventListener('click', () => { D.setReview('top'); syncReview(); });
    $('#rOrbit').addEventListener('click', () => { D.setReview('orbit'); syncReview(); });
    $('#rEdit').addEventListener('click', () => setMode('edit'));
    $('#rNext').addEventListener('click', () => {
      const i = Scn.PRESETS.findIndex(p => p.name === Scn.data.name || TS.VI[p.name] === Scn.data.name), p = Scn.PRESETS[(i + 1) % Scn.PRESETS.length];
      D.stop(); mode = 'edit'; Scn.load(p.make()); followName(); E.sel = null; E.frameScenario(); E.commit(); setMode('drive');
    });
    touchControls();
  }

  /* ---------- boot ---------- */
  function start(hot) {
    if (!window.THREE) { document.body.appendChild(el('p', { style: 'position:fixed;inset:0;display:grid;place-items:center;padding:24px;text-align:center', text: 'The 3D library did not load. Check your connection and reload the page.' })); return; }
    let gl = null; try { const c = document.createElement('canvas'); gl = c.getContext('webgl2') || c.getContext('webgl'); } catch (e) { }
    if (!gl) { document.body.appendChild(el('p', { style: 'position:fixed;inset:0;display:grid;place-items:center;padding:24px;text-align:center', text: 'This browser has WebGL switched off, so the yard cannot be drawn. Turn on hardware acceleration and reload.' })); return; }
    const set = lsGet(LS.set); if (set) for (const k in D.settings) if (typeof set[k] === typeof D.settings[k]) D.settings[k] = set[k];
    if (set && typeof set.creep !== 'boolean') D.settings.creep = D.settings.gearbox === 'selector';   // settings saved before creep was a switch
    let lang = null, asked = null; try { lang = localStorage.getItem('tightspot.lang'); } catch (e) { }
    try { asked = new URLSearchParams(location.search).get('lang'); } catch (e) { }
    TS.lang = asked in TS.LANGS ? asked : lang in TS.LANGS ? lang : /^vi\b/i.test(navigator.language || '') ? 'vi' : 'en';
    seoHead(asked in TS.LANGS);
    document.documentElement.lang = TS.lang; $('#btnLang').textContent = TS.lang.toUpperCase();
    W.init(canvas);
    Scn.load((hot && hot.scn) || lsGet(LS.cur) || Scn.PRESETS[0].make()); followName();
    E.init(); E.frameScenario(); wire(); TS.syncToggles(); TS.localize();
    setMode('edit'); E.resetHistory();
    if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ scn: Scn.serialize() }));
    // painted numbers and plates use the web fonts: redraw them once the faces arrive
    if (document.fonts && document.fonts.load) {
      Promise.all([document.fonts.load('800 100px "Big Shoulders Stencil"'), document.fonts.load('700 40px "Barlow Condensed"')]).then(() => {
        TS.Props.redrawStencils();
        const old = W.signFaceMat.map; W.signFaceMat.map = TS.Tex.signFace(); old.dispose();
        if (mode === 'edit') for (const it of Scn.data.items) if (it.t === 'car' || it.t === 'start') Scn.rebuild(it);
      }).catch(() => { });
    }
    new ResizeObserver(() => { W.resize(); shiftForResult(); }).observe(canvas);
    window.addEventListener('resize', () => W.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden) D.audio.engine(0, 0, false); });
    let last = performance.now(), acc = 0, cnt = 0, level = 0;
    const frame = (now) => {
      requestAnimationFrame(frame);
      const raw = (now - last) / 1000, dt = Math.min(0.05, Math.max(0.001, raw)); last = now;
      // step quality down once or twice if this machine cannot hold a steady frame rate
      if (raw < 0.25 && !document.hidden) {
        acc += raw; cnt++;
        if (cnt >= 100) {
          if (acc / cnt > 0.03 && level < 3) {
            level++;
            if (level === 1) { W.renderer.setPixelRatio(1); W.resize(); }
            else if (level === 2) { const sh = W.sun.shadow; sh.mapSize.set(2048, 2048); if (sh.map) { sh.map.dispose(); sh.map = null; } W.dirtyShadow = true; }
            else W.setPost(false);
          }
          acc = 0; cnt = 0;
        }
      }
      if (mode === 'drive') D.update(dt); else E.update(dt);
      W.render(); D.renderAux();
    };
    requestAnimationFrame(frame);
    TS.setMode = setMode;
  }
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start);
  else start((window.claude && window.claude.hot && window.claude.hot.data) || {});
})();
