'use strict';
/* Parking Mania — boot, mode switching, storage, dialogs, input routing, frame loop */
(function () {
  const U = TS.U, $ = U.$, el = U.el, W = TS.World, Scn = TS.Scn, E = TS.Editor, D = TS.Drive;
  const ui = $('#ui'), canvas = $('#view');
  let mode = 'title';
  // storage keys keep the game's first name so saves made before the rename still load
  const LS = { cur: 'tightspot.current', saves: 'tightspot.saves', set: 'tightspot.settings', replays: 'tightspot.replays', base: 'tightspot.base' };
  // the community scenarios page: Scenarios shows a button to it, and leaving this empty hides the button
  TS.COMMUNITY_URL = 'https://alfrededison.heliohost.us/community/';
  const lsGet = (k) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  TS.autosave = () => lsSet(LS.cur, Scn.data);
  /* A fingerprint of the scenario as it was opened or last saved, name left out: the list can then tell a
     ready-made or saved scenario that is open as it was from one that has been changed since */
  const shapeFor = (src) => { const d = JSON.parse(JSON.stringify(src)); delete d.name; const t = JSON.stringify(d); let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + t.length.toString(36); };
  const shapeOf = () => shapeFor(Scn.data);
  let baseShape = null;
  function setBase() { baseShape = shapeOf(); lsSet(LS.base, baseShape); }
  const edited = () => baseShape !== shapeOf();
  /* Put a scenario into Your scenarios without overwriting a different one with the same name. It never
     pushes an older save off the list: when the list is full it saves nothing and returns { full: true }.
     Returns { name } with the name it was saved under, or null when the browser would not store it */
  const MAX_SAVES = 100;
  function saveToCustom(snap) {
    const shape = shapeFor(snap);
    const all = lsGet(LS.saves) || [];
    const sameShape = all.find(s => s && s.data && shapeFor(s.data) === shape);
    if (!sameShape && all.length >= MAX_SAVES) return { full: true };
    let name = String(snap.name || '').trim().slice(0, 48) || TS.t('Untitled yard');
    let rest;
    if (sameShape) {
      // Already saved with identical layout: keep its name and bump it to the top
      name = sameShape.name;
      rest = all.filter(s => s !== sameShape);
    } else {
      const taken = new Set(all.map(s => nameKey(s.name)));
      if (taken.has(nameKey(name))) {
        const base = name;
        let idx = 2;
        while (taken.has(nameKey((base.slice(0, 48 - String(idx).length - 3) + ' (' + idx + ')')))) idx++;
        name = base.slice(0, 48 - String(idx).length - 3) + ' (' + idx + ')';
      }
      rest = all;
    }
    snap.name = name;
    rest.unshift({ name, at: Date.now(), data: snap });
    return lsSet(LS.saves, rest) ? { name } : null;
  }
  function saveCurrentToCustom() {
    const r = saveToCustom(Scn.serialize());
    if (r && r.name) Scn.data.name = r.name;
    return r;
  }
  TS.saveSettings = () => lsSet(LS.set, D.settings);
  // the views are saved a moment after they stop moving: a page closed in that moment still keeps them
  addEventListener('pagehide', () => TS.saveSettings());
  document.addEventListener('visibilitychange', () => { if (document.hidden) TS.saveSettings(); });
  // how strongly the on-screen panels show (Settings): 0.15 to 1, the bar, the mirrors and the rear camera excepted
  TS.applyHud = () => { const s = D.settings; s.hud = U.clamp(Number.isFinite(s.hud) ? s.hud : 1, 0.15, 1); document.body.style.setProperty('--hud-a', s.hud); };
  TS.syncToggles = () => {
    $('#bGuides').setAttribute('aria-pressed', String(D.settings.guides));
    $('#bMirrors').setAttribute('aria-pressed', String(D.settings.mirrors));
    $('#bBay').setAttribute('aria-pressed', String(D.settings.bay)); document.body.classList.toggle('no-bay', !D.settings.bay);
    $('#bCreep').setAttribute('aria-pressed', String(D.settings.creep));
    TS.applyHud();
    const easy = D.settings.gearbox === 'easy';
    $('#keysDrive').textContent = TS.t(easy ? 'Forward / reverse (brakes first)' : 'Gas / brake');
    for (const e of document.querySelectorAll('.keysSel')) e.hidden = easy;      // with easy gears W and S pick the gear themselves
    TS.saveSettings();
  };

  /* ---------- modes ---------- */
  function setMode(m) {
    if (m === 'drive') {
      const hit = E.overlapping(), s0 = TS.carSpec(Scn.data.player), t0 = Scn.find('target');
      if (mode === 'title' && (hit || t0.w < s0.W + 0.04 || t0.l < s0.L + 0.04)) setMode('edit');      // something needs fixing first: show it in the editor
      if (hit) { E.select(hit); E.focus(Scn.find('start')); flashHint(TS.t('Your car starts inside the {0}. Move one of them first.', TS.t(Scn.DEFS[hit.t].label).toLowerCase())); return; }
      const s = TS.carSpec(Scn.data.player), t = Scn.find('target');
      if (t.w < s.W + 0.04 || t.l < s.L + 0.04) { E.select(t); flashHint(TS.t('The target bay is smaller than your car. Resize it first.')); return; }
    }
    const from = mode;
    if (mode === 'edit' && m !== 'edit') E.leave();
    if (mode === 'drive' && m !== 'drive') D.stop();
    $('#intro').classList.remove('on');
    mode = m; ui.dataset.mode = m; ui.classList.remove('insp-open', 'sel-open'); $('#selEdit').setAttribute('aria-pressed', 'false');
    hideResult();
    $('#title').hidden = m !== 'title';
    if (m === 'title') { syncTitle(); $('#tStart').focus({ preventScroll: true }); return; }
    W.setShift(0);
    if (m === 'edit') E.enter();
    else { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); D.start(); showKeys(true); layPager(true); if (from !== 'drive') intro(); }
  }
  // the scenario's name fades in over the yard as a drive begins, or a replay, which says so instead
  function intro() {
    const v = $('#intro');
    v.querySelector('small').textContent = TS.t(ui.classList.contains('replay') ? 'Replay' : 'Scenario');
    v.querySelector('b').textContent = localName(Scn.data.name);
    v.classList.remove('on'); void v.offsetWidth; v.classList.add('on');
  }
  let hintT = 0;
  function flashHint(msg, kind, ms) {
    const t = $('#toast'); t.textContent = msg; t.dataset.kind = kind == null ? 'warn' : kind; t.classList.add('on'); t.classList.remove('wait');
    clearTimeout(hintT); hintT = setTimeout(() => t.classList.remove('on'), ms || 3600);
  }
  TS.say = (msg) => flashHint(msg, '');
  let keysT = 0;
  function showKeys(auto) {
    const k = $('#keys'); k.hidden = false; clearTimeout(keysT);
    if (auto) keysT = setTimeout(() => { k.hidden = true; }, 9000);
  }

  function renderResult(r) {
    $('#rGrade').textContent = r.grade; $('#rGrade').classList.toggle('fail', r.grade === 'F');
    $('#rScore').innerHTML = r.score + '<small> / 100</small>';
    $('#rVerdict').textContent = TS.t(r.verdict) + (r.inBay === false || r.danger ? '' : TS.t(r.reversed ? ' Reversed in.' : ' Drove in forwards.'));
    $('#rVerdict').classList.toggle('danger', !!r.danger);
    const ul = $('#rRows'); ul.textContent = '';
    for (const row of r.rows) ul.appendChild(el('li', null, [el('b', { text: row.label }), el('span', { text: row.detail }), el('em', { class: row.p ? 'pen' : '', text: row.p ? '−' + row.p : '✓' })]));
  }
  /* ---------- on to the next scenario by itself (Settings → Park automatically) ----------
     After a pass the Next button fills up and then presses itself. Touching anything stops it, so the result can be
     read, saved or tried again. Only from a ready-made scenario left as it was: moving on drops an unsaved yard.   */
  const NEXT_WAIT = 5000;
  let nextT = 0;
  const presetAt = () => Scn.PRESETS.findIndex(p => p.name === Scn.data.name || TS.VI[p.name] === Scn.data.name);
  const goodToGo = (r) => { const i = presetAt(); return D.settings.autoPark && !D.replay && r.grade !== 'F' && $('#dlg').hidden && !document.hidden && i >= 0 && i < Scn.PRESETS.length - 1 && !edited(); };
  function startNext() {
    stopNext();
    const b = $('#rNext'); b.style.setProperty('--wait', NEXT_WAIT + 'ms'); b.classList.add('wait');
    nextT = setTimeout(() => { stopNext(); if (mode === 'drive' && !$('#result').hidden) b.click(); }, NEXT_WAIT);
  }
  function stopNext() { clearTimeout(nextT); nextT = 0; $('#rNext').classList.remove('wait'); }
  addEventListener('pointerdown', stopNext, true);
  addEventListener('wheel', stopNext, { capture: true, passive: true });
  addEventListener('keydown', (e) => { if (!e.repeat) stopNext(); }, true);      // a pedal key still held from the drive is not a touch
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopNext(); });

  TS.onFinish = (res) => {
    renderResult(res);
    setTimeout(() => {
      if (mode !== 'drive' || !D.S || !D.S.done) return;
      const r = $('#result'), small = W.vw <= 900 || W.vh < 620;          // on a phone the details start folded away so the car stays in view
      r.hidden = false; r.classList.toggle('mini', small); $('#rHide').setAttribute('aria-expanded', String(!small));
      ui.classList.add('done'); syncReview(); shiftForResult();
      if (goodToGo(res)) startNext();
    }, 650);
    const b = $('#rSave'); b.disabled = !D.saveable(); b.querySelector('.bl').textContent = TS.t('Save replay');
    b.title = D.tooLong() ? TS.t('Too long to save: a replay keeps up to 15 minutes') : TS.t('Save this attempt to watch it again from the title screen');
  };

  /* ---------- saved attempts: kept in this browser, watched from the title screen ---------- */
  const MAX_REPLAYS = 20;
  let replayKeep = null;                           // the scenario that was open before a replay took over the yard
  /* Replays live in IndexedDB: a long one runs to hundreds of KB, which would crowd the saved scenarios out of
     localStorage. Ones saved there by older versions are moved over the first time the store opens */
  const Replays = (() => {
    const STORE = 'replays';
    let dbp = null;
    const newestFirst = (a, b) => (b.at || 0) - (a.at || 0);
    const done = (q) => new Promise((res, rej) => { q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    const finish = (t) => new Promise((res, rej) => { t.oncomplete = () => res(); t.onabort = t.onerror = () => rej(t.error || new Error('aborted')); });
    /* Best effort: if the move fails (no room, say), the store still opens and the old key stays for the next load.
       The old key goes in the same task the move commits in, so a replay deleted later cannot come back */
    function moveOld(db) {
      const old = lsGet(LS.replays);
      const drop = () => { try { localStorage.removeItem(LS.replays); } catch (e) { } };
      if (!Array.isArray(old) || !old.length) { drop(); return db; }
      return new Promise((res) => {
        let t;
        try {
          t = db.transaction(STORE, 'readwrite'); const st = t.objectStore(STORE);
          old.forEach((r, i) => { if (r && r.rec) st.put(Object.assign({}, r, { id: String(r.id || (r.at || 0) + '-' + i) })); });
        } catch (e) { try { if (t) t.abort(); } catch (x) { } console.warn('Replays: could not move the old ones', e); res(db); return; }
        t.oncomplete = () => { drop(); res(db); };
        t.onabort = () => { console.warn('Replays: could not move the old ones', t.error); res(db); };
      });
    }
    function open() {
      if (!dbp) {
        dbp = new Promise((res, rej) => {
          if (!window.indexedDB) return rej(new Error('no IndexedDB'));
          const q = indexedDB.open('parking-mania', 1);
          q.onupgradeneeded = () => q.result.createObjectStore(STORE, { keyPath: 'id' });
          q.onsuccess = () => {
            const db = q.result;
            // the browser may close the connection (storage cleared, a long time in the background): open a new one next time
            db.onclose = () => { dbp = null; };
            db.onversionchange = () => { db.close(); dbp = null; };
            res(db);
          };
          q.onerror = () => rej(q.error);
        }).then(moveOld);
        dbp.catch(() => { dbp = null; });      // a later call tries again
      }
      return dbp;
    }
    // runs fn with the database, once more on a fresh connection if the cached one has gone
    const use = (fn) => open().then(fn).catch((e) => {
      if (!e || e.name !== 'InvalidStateError') throw e;
      dbp = null; return open().then(fn);
    });
    const list = () => use(db => done(db.transaction(STORE).objectStore(STORE).getAll())).then(all => all.sort(newestFirst));
    const remove = (id) => use(db => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).delete(id); return finish(t); });
    // puts one, then lets the oldest others go past the newest MAX_REPLAYS: the new one is never the one let go
    const put = (r) => use(db => {
      const t = db.transaction(STORE, 'readwrite'), st = t.objectStore(STORE);
      st.put(r);
      // a request callback, not a promise: the deletes must be queued while the transaction is still open
      const q = st.getAll();
      q.onsuccess = () => { q.result.filter(o => o.id !== r.id).sort(newestFirst).slice(MAX_REPLAYS - 1).forEach(o => st.delete(o.id)); };
      return finish(t);
    });
    // when the browser runs out of room, the oldest go first
    async function add(r) {
      for (;;) {
        try { return await put(r); } catch (e) {
          if (!e || e.name !== 'QuotaExceededError') throw e;
          const others = (await list()).filter(o => o.id !== r.id);
          if (!others.length) throw e;
          await remove(others[others.length - 1].id);
        }
      }
    }
    return { list, add, remove };
  })();
  function saveReplay() {
    const S = D.S; if (!D.saveable()) return;
    const r = D.result || D.rescore(), b = $('#rSave');
    b.disabled = true;      // one save per attempt, also while this one is being written
    // the answer can come after the driver has moved on to another attempt: then its button is left alone
    const still = () => D.S === S;
    Replays.add({ id: Date.now().toString(36), name: Scn.data.name, at: Date.now(), score: r.score, grade: r.grade, t: S.t, rec: S.rec }).then(() => {
      if (still()) { b.querySelector('.bl').textContent = TS.t('Saved'); flashHint(TS.t('Saved. Watch it from Replays on the title screen.'), 'ok'); }
    }, (e) => {
      console.error(e);
      if (still()) { b.disabled = !D.saveable(); flashHint(TS.t('This browser would not store the replay.'), 'bad'); }
    });
  }
  function replaysDlg() {
    const root = el('div'), list = el('ul', { class: 'saves' });
    const say = (text) => { list.textContent = ''; list.appendChild(el('li', null, [el('span', { text })])); };
    const draw = async () => {
      try {
        const saved = await Replays.list(), items = [];
        for (const s of saved) {
          try {
            items.push(el('li', null, [
              el('b', { class: 'rgrade' + (s.grade === 'F' ? ' fail' : ''), text: s.grade }),
              el('span', { class: 'rinfo' }, [localName(s.name) + ' ', el('small', { text: s.score + '/100 · ' + D.fmtT(s.t) + ' · ' + new Date(s.at).toLocaleString(TS.lang === 'vi' ? 'vi-VN' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) })]),
              el('button', { type: 'button', class: 'btn primary', text: 'Watch', onclick: () => playReplay(s) }),
              el('button', { type: 'button', class: 'btn', text: 'Delete', onclick: () => Replays.remove(s.id).then(draw, (e) => { console.error(e); flashHint(TS.t('This browser would not delete the replay.'), 'bad'); }) })
            ]));
          } catch (e) { console.warn('Replays: skipped a damaged one', e); }      // one damaged entry does not hide the rest
        }
        if (!items.length) say('No attempts saved yet. Save one from the result after you park.');
        else { list.textContent = ''; items.forEach(li => list.appendChild(li)); }
      } catch (e) { console.error(e); say('This browser would not open the saved replays.'); }
    };
    draw(); root.appendChild(list);
    root.appendChild(el('p', { class: 'note', text: 'Saved attempts stay in this browser only. The newest 20 are kept.' }));
    openDlg('Replays', root);
  }
  function playReplay(s) {
    closeDlg();
    withLoading(() => {
      replayKeep = Scn.serialize();
      Scn.load(s.rec.scn); D.prepareReplay(s.rec); ui.classList.add('replay');
      setMode('drive');
      if (mode !== 'drive') leaveReplay();       // the yard could not be driven after all: put things back
      syncReplayBar(true);
    });
  }
  function leaveReplay() {
    ui.classList.remove('replay'); D.replay = null;
    if (replayKeep) { Scn.load(replayKeep); replayKeep = null; }
    followName(); syncTitle();
  }
  function exitReplay() {
    if (!ui.classList.contains('replay')) return;
    withLoading(() => { setMode('title'); leaveReplay(); });
  }
  let rpState = '';
  function syncReplayBar(force) {
    const R = D.replay, st = !R ? '' : (D.S && D.S.done) || R.ended ? 'end' : R.paused ? 'paused' : 'play';
    if (st === rpState && !force) return; rpState = st;
    const b = $('#rpPlay');
    b.querySelector('.bl').textContent = TS.t(st === 'play' ? 'Pause' : 'Play'); b.disabled = st === 'end'; b.setAttribute('aria-pressed', String(st === 'play'));
  }
  // slide the picture so the car is centred in the space the result panel leaves free
  function shiftForResult() {
    const r = $('#result');
    if (r.hidden || !ui.classList.contains('done')) { if (mode === 'drive') W.setShift(0); return; }
    const b = r.getBoundingClientRect();
    W.setShift(b.width < W.vw * 0.6 ? -(b.right + 8) / 2 : 0);
  }
  function hideResult() { stopNext(); $('#result').hidden = true; ui.classList.remove('done'); if (mode === 'drive') W.setShift(0); }
  function syncReview() { $('#rTop').setAttribute('aria-pressed', String(D.review === 'top')); $('#rOrbit').setAttribute('aria-pressed', String(D.review === 'orbit')); }

  /* ---------- language ---------- */
  // a scenario that still carries one of the ready-made names is renamed with the language
  // A ready-made name, with or without the "(edited)" added on saving a changed copy, reads [English name, edited?]
  const EDITED = [' (edited)', ' (đã sửa)'];
  function readName(n) {
    let s = String(n || ''), ed = false;
    for (const x of EDITED) if (s.endsWith(x)) { s = s.slice(0, -x.length); ed = true; break; }
    for (const k of ['My practice yard', 'Untitled yard'].concat(Scn.PRESETS.map(p => p.name))) if (s === k || s === TS.VI[k]) return [k, ed];
    return null;
  }
  // the same name in the current language, and one form for both languages, so a scenario saved in one is found again in the other
  const localName = n => { const r = readName(n); return r ? (TS.t(r[0]) + (r[1] ? TS.t(' (edited)') : '')).slice(0, 48) : n; };
  const nameKey = n => { const r = readName(n); return r ? r[0] + (r[1] ? ' (edited)' : '') : n; };
  function followName() {
    if (Scn.data && Scn.data.name) Scn.data.name = localName(Scn.data.name);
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
    TS.lang = TS.own(TS.LANGS, l) ? l : 'en';
    document.documentElement.lang = TS.lang;
    try { localStorage.setItem('tightspot.lang', TS.lang); } catch (e) { }
    seoHead(true);
    $('#btnLang').textContent = TS.lang.toUpperCase();
    followName(); TS.localize(); E.refreshPalette(); TS.syncToggles(); syncTitle();
    if (mode === 'edit') { E.refreshAll(); TS.autosave(); }
    else { D.relabel(); if (!$('#result').hidden) renderResult(D.rescore()); }
    if (D.replay) syncReplayBar(true);
  };

  /* ---------- scenarios dialog ---------- */
  function openDlg(title, body) { $('#dlgTitle').textContent = TS.t(title); const b = $('#dlgBody'); b.textContent = ''; b.appendChild(body); $('#dlg').hidden = false; $('#dlgClose').focus(); }
  function closeDlg() { $('#dlg').hidden = true; }
  // Building a scenario holds the main thread for a moment: put the veil up and let it paint first,
  // then build and draw one frame behind it (so the shaders compile there too) before lifting it.
  let swapping = false;
  function withLoading(work) {
    if (swapping) return;
    swapping = true;
    const v = $('#swap'); v.hidden = false; void v.offsetWidth; v.classList.add('on');
    setTimeout(() => requestAnimationFrame(() => {
      try { work(); W.render(); } catch (e) { console.error(e); }
      requestAnimationFrame(() => {
        v.classList.remove('on'); swapping = false;
        setTimeout(() => { if (!v.classList.contains('on')) v.hidden = true; }, 200);
      });
    }), 170);
  }
  /* A newly loaded scenario starts its own undo history: undo never steps back into the scenario that was open before */
  function applyScenario(data, saveCustom) {
    closeDlg();
    withLoading(() => {
      Scn.load(data);
      const saved = saveCustom ? saveCurrentToCustom() : null;
      followName(); setBase(); E.sel = null; E.frameScenario(); E.refreshAll(); E.resetHistory(); TS.autosave(); syncTitle();
      if (saved && saved.name) flashHint(TS.t('Saved to your scenarios: {0}', saved.name), '');
      else if (saved && saved.full) flashHint(TS.t('Your scenarios list is full, so this one was not saved. Delete one you no longer need.'), 'warn', 5200);
    });
  }
  /* A small picture of a scenario seen from above, drawn by the community page's own renderer. Each is drawn
     when its card first scrolls into view, so a long list opens at once */
  function previewer() {
    const jobs = new Map(), paint = (cv) => {
      const make = jobs.get(cv); jobs.delete(cv);
      const k = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(cv.clientWidth * k) || 432; cv.height = Math.round(cv.clientHeight * k) || 216;
      try { window.PMPreview.draw(cv, make()); } catch (e) { console.error(e); }
    };
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); paint(e.target); } }, { root: $('#dlg .card'), rootMargin: '200px' });
    return (make) => {
      if (!window.PMPreview) return null;       // the cards still work without their pictures
      const cv = el('canvas', { class: 'pv', 'aria-hidden': 'true' });
      jobs.set(cv, make); io.observe(cv); return cv;
    };
  }
  function scenariosDlg() {
    const root = el('div'), preview = previewer();
    root.appendChild(el('h4', { text: 'Ready-made' }));
    const grid = el('div', { class: 'presets' });
    /* The open scenario is marked in both lists, matched by name in either language. Once it has been
       changed since it was opened or saved, the entry it came from says so instead */
    const same = (a, b) => nameKey(a) === nameKey(b);
    const isPreset = n => Scn.PRESETS.some(p => p.name === nameKey(n));
    const tagFor = (n) => !same(n, Scn.data.name) ? null : edited() ? 'edited' : 'current';
    const mark = (node, n) => {
      const k = tagFor(n);
      node.classList.toggle('current', k === 'current'); node.classList.toggle('edited', k === 'edited');
      if (k === 'current') node.setAttribute('aria-current', 'true'); else node.removeAttribute('aria-current');
      const old = node.querySelector('.cur-tag'); if (old) old.remove();
      if (k) node.appendChild(el('em', { class: 'cur-tag', text: k === 'current' ? 'Open now' : 'Changed' }));
    };
    const cards = Scn.PRESETS.map(p => {
      const b = el('button', { type: 'button', class: 'preset', onclick: () => applyScenario(p.make()) }, [preview(() => p.make()), el('div', { class: 'txt' }, [el('b', { text: p.name }), el('span', { text: p.note })])]);
      grid.appendChild(b); return [b, p.name];
    });
    const markCards = () => { for (const [b, n] of cards) mark(b, n); };
    markCards(); root.appendChild(grid);

    /* The player's own scenarios come first, as cards the same size as the ready-made ones: the whole card
       opens it, and Delete in its corner asks for a second press */
    const mine = el('div', { class: 'presets mine' });
    const about = (d) => {
      const n = (d.items || []).filter(it => it.t === 'car').length, T = W.TIMES[d.time];
      return [TS.t(n === 1 ? '1 parked car' : '{0} parked cars', n), T && TS.t(T.label), d.weather === 'rain' && TS.t('Rain')].filter(Boolean).join(' · ');
    };
    const draw = () => {
      mine.textContent = '';
      // one entry per name in either language, the newest kept: tidies copies saved twice before names followed the language
      const raw = lsGet(LS.saves) || [], seen = new Set(), saves = raw.filter(s => !seen.has(nameKey(s.name)) && seen.add(nameKey(s.name)));
      if (saves.length < raw.length) lsSet(LS.saves, saves);
      if (!saves.length) mine.appendChild(el('p', { class: 'note', text: 'Nothing saved yet.' }));
      saves.forEach((s, i) => {
        const when = new Date(s.at).toLocaleDateString(TS.lang === 'vi' ? 'vi-VN' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        const del = el('button', { type: 'button', class: 'btn del', text: 'Delete' });
        del.addEventListener('click', () => {
          if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = TS.t('Delete?'); return; }
          saves.splice(i, 1); lsSet(LS.saves, saves); draw();
        });
        del.addEventListener('blur', () => { del.classList.remove('sure'); del.textContent = TS.t('Delete'); });
        const card = el('div', { class: 'preset saved' }, [
          el('button', { type: 'button', class: 'pick', onclick: () => applyScenario(s.data) }, [preview(() => s.data || {}), el('div', { class: 'txt' }, [el('b', { text: localName(s.name) }), el('span', { text: about(s.data || {}) })])]),
          el('div', { class: 'foot' }, [el('small', { text: TS.t('Saved {0}', when) }), del])]);
        mark(card, s.name); mine.appendChild(card);
      });
    };
    draw();
    root.insertBefore(mine, root.firstChild); root.insertBefore(el('h4', { text: 'Your scenarios' }), mine);

    /* Save under a name typed here, which also works on phones where the name box in the bar is hidden.
       A changed ready-made scenario is offered a new name, so it is not mistaken for the original */
    const sfx = TS.t(' (edited)');
    const suggest = () => { const n = Scn.data.name; return edited() && isPreset(n) ? (n + sfx).slice(0, 48) : n; };
    const nameIn = el('input', { type: 'text', id: 'saveName', maxlength: '48', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Name to save under' });
    nameIn.value = suggest();
    const msg = el('p');
    let armed = null;
    const saveBtn = el('button', { type: 'button', class: 'btn', text: 'Save' });
    const disarm = () => { armed = null; saveBtn.textContent = TS.t('Save'); saveBtn.classList.remove('sure'); };
    nameIn.addEventListener('input', () => { if (armed) disarm(); });
    saveBtn.addEventListener('blur', () => { if (armed) disarm(); });
    nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveBtn.click(); } });
    saveBtn.addEventListener('click', () => {
      const name = nameIn.value.trim().slice(0, 48) || TS.t('Untitled yard');
      const all = lsGet(LS.saves) || [];
      // writing over another saved scenario of that name asks for a second press first
      if (all.some(s => same(s.name, name)) && !(same(name, Scn.data.name) && !edited()) && armed !== name) {
        armed = name; saveBtn.textContent = TS.t('Replace?'); saveBtn.classList.add('sure'); msg.textContent = ''; msg.className = '';
        return;
      }
      disarm();
      const saves = all.filter(s => !same(s.name, name));
      // a full list asks for a delete first rather than dropping the oldest save
      if (saves.length >= MAX_SAVES) {
        msg.textContent = TS.t('Your scenarios list is full, so this one was not saved. Delete one you no longer need.'); msg.className = 'err';
        out.value = Scn.toCode(); return;
      }
      if (name !== Scn.data.name) { Scn.data.name = name; $('#scnName').value = name; E.commit(); syncTitle(); }
      saves.unshift({ name, at: Date.now(), data: Scn.serialize() });
      const ok = lsSet(LS.saves, saves);
      if (ok) setBase();
      nameIn.value = name;
      msg.textContent = TS.t(ok ? 'Saved. It stays in this browser only; use a code to move it elsewhere.' : 'This browser would not store it. Copy the code below instead.');
      msg.className = ok ? '' : 'err'; draw(); markCards();
      out.value = Scn.toCode();
    });
    root.prepend(el('h4', { text: 'Save this scenario' }), el('div', { class: 'inline save-row' }, [nameIn, saveBtn]), msg);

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
      type: 'button', class: 'btn', text: 'Load code', onclick: () => { try { applyScenario(Scn.fromCode(inp.value), true); } catch (e) { imsg.textContent = TS.t(e.message && e.message.startsWith('That') ? e.message : 'That code is damaged. Copy the whole thing and try again.'); imsg.className = 'err'; } }
    }), TS.COMMUNITY_URL ? el('a', {
      class: 'btn', href: TS.COMMUNITY_URL, target: '_blank', rel: 'noopener', style: 'text-decoration:none', text: 'Browse community'
    }) : null, imsg]));
    openDlg('Scenarios', root);
    // a changed scenario opens on the save row at the top; one open as it was scrolls to its card
    const on = !edited() && root.querySelector('.preset.current'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function helpDlg() {
    const rows = [[['W', '↑'], 'Accelerate (in easy gears: go forward)'], [['S', '↓'], 'Brake (in easy gears: then reverse)'], [['A', 'D'], 'Steer. Let go and the wheel holds its angle'], [['X'], 'Let go of the wheel: it unwinds as you roll'],
      [['Shift'], 'Hold for a gentle crawl and slower, finer steering'], [['Space'], 'Handbrake'], [['P'], 'Park, which ends the attempt and scores it. You can also click P, R, N or D on the dashboard'],
      [['Q', 'E'], 'Step the selector through R, N and D. P has its own key'], [['K'], 'Creep: the car rolls in D or R until you brake'], [['C'], 'Change camera'], [['G'], 'Predicted path lines'],
      [['M'], 'Door mirror views'], [['B'], 'In the driver’s seat: hold to look back over your shoulder'], [['1', '2', '3'], 'In the driver’s seat: look out of the left window, ahead, out of the right window'], [['R'], 'Restart the attempt'], [['F'], 'Full screen'], [['Esc'], 'Back to the editor']];
    const g = el('div', { class: 'helpgrid' });
    for (const r of rows) g.appendChild(el('div', null, [el('span', { class: 'k' }, r[0].map(k => el('span', { class: 'kbd', text: k }))), r[1]]));
    const root = el('div', null, [g,
      el('p', { text: 'The steering holds wherever you leave it, as if your hands stayed on the wheel: tap A or D for a little lock, hold for more, and press X to let go, after which the wheel unwinds by itself as the car rolls, faster the quicker you are moving. With a mouse you can also drag round the small steering wheel on the dashboard. The rear camera opens whenever you select reverse and shows a mirror image, with bars at 0.4, 1 and 2 metres.' }),
      el('p', { text: 'Mirrors and the rear camera can be aimed: drag the picture to move it (tilt a mirror down to watch the kerb or the bay line), and double-click to put it back. Your aim is remembered.' }),
      el('p', { text: 'Every camera stays where you leave it, zoom included, when you change camera, start again or come back another day. In the driver’s seat the arrows at the bottom, or 1, 2 and 3, turn your head to the left window, ahead and the right window. Nudge the view while you are there and the button brings you back to it next time. Double-click the picture to put a view back.' }),
      el('p', { text: 'Contact is checked against the real shapes: the rounded body corners, the door mirrors at mirror height, and the tyres. A mirror or a bumper will pass over a low kerb, but a tyre will stop against it, and a mirror will clip a wall, a pillar or another car.' }),
      el('p', { text: 'To finish, stop with the whole body inside the yellow lines and select P: press P, or tap P on the gear selector. Nothing is scored until you do, so you can shuffle back and forth to straighten up first. P ends the attempt wherever the car is, and there is no carrying on after it: if you are not happy, restart. Small faults (angle, position, rolling back, extra moves, taking over a minute) cost 20 points at most, so a park inside the lines that touches nothing always scores at least 80, a B. A hit costs 30, so even one keeps you under a B; touching the kerb or knocking a cone costs 15, so one can still make a B and two cannot. Grades run A+ (95), A (90), B (80), C (70), D (60), E (50); under 50, outside the bay, or facing against the arrow in a bay that has one, is an F. The result opens to one side so you can still orbit round the car and see how it sits.' })]);
    root.appendChild(el('p', { text: 'With Park automatically on in Settings there is no need for P: stand still inside the lines for two seconds and the attempt is scored. A real steering wheel and pedals can be set up there too.' }));
    root.appendChild(el('p', { text: 'On a phone or tablet you get a steering wheel under your left thumb, pedals under your right, and the gear selector above the wheel, or beside it with the phone on its side. The full-screen button turns the game on its side to fill the screen.' }));
    openDlg('Controls', root);
  }

  /* ---------- full screen ----------
     On a phone this also turns the game on its side, where the browser allows it. Browsers that cannot go full screen
     at all (or an embedding page that forbids it) simply lose the button.                                          */
  const fsRoot = document.documentElement, fsNow = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  const fsCan = !!(fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen) && (document.fullscreenEnabled || document.webkitFullscreenEnabled) !== false;
  const fsSync = () => {
    const on = !!fsNow();
    for (const b of document.querySelectorAll('.fs')) b.setAttribute('aria-pressed', String(on));
    if (!on) { try { screen.orientation && screen.orientation.unlock && screen.orientation.unlock(); } catch (e) { } }
    if (TS.layPager) TS.layPager();      // a browser that cannot go full screen has just lost the button
  };
  TS.fullscreen = async () => {
    if (!fsCan) return;
    try {
      if (fsNow()) { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); fsSync(); return; }
      await (fsRoot.requestFullscreen ? fsRoot.requestFullscreen({ navigationUI: 'hide' }) : fsRoot.webkitRequestFullscreen());
      if (document.body.classList.contains('touch') && screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape').catch(() => { });
    } catch (e) { document.body.classList.add('no-fs'); }
    fsSync();
  };
  if (!fsCan) document.body.classList.add('no-fs');
  document.addEventListener('fullscreenchange', fsSync); document.addEventListener('webkitfullscreenchange', fsSync);

  /* ---------- install to the home screen ----------
     Chrome, Edge and Samsung Internet hand over an install prompt to show when asked. Safari has
     none, so there the button opens the steps instead. Once running as an app, the button goes. */
  let installEvt = null, dismissed = false;      // dismissed: the prompt is spent, so the menu is the way left
  const ua = navigator.userAgent;
  const iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const macSafari = !iOS && /Macintosh/.test(ua) && !/Chrome|Chromium|Edg\/|Firefox|OPR\//.test(ua) && +((ua.match(/Version\/(\d+)/) || [])[1]) >= 17;
  const asApp = matchMedia('(display-mode: standalone)');
  const syncInstall = () => { const b = $('#tInstall'); if (b) b.hidden = asApp.matches || navigator.standalone === true || !(installEvt || dismissed || iOS || macSafari); };
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; syncInstall(); });
  window.addEventListener('appinstalled', () => { installEvt = null; dismissed = false; syncInstall(); flashHint(TS.t('Installed. Open Parking Mania from your home screen.'), 'ok'); });
  if (asApp.addEventListener) asApp.addEventListener('change', syncInstall);
  async function install() {
    if (installEvt) {
      const e = installEvt; installEvt = null;      // a prompt can be shown only once
      try { await e.prompt(); dismissed = (await e.userChoice).outcome !== 'accepted'; } catch (err) { console.warn('Install prompt failed:', err); dismissed = true; }
      syncInstall(); return;
    }
    const steps = iOS
      ? ['Tap the Share button: the square with an arrow pointing up. On newer iPhones it sits under the ⋯ button.', 'Scroll down and choose “Add to Home Screen”, then tap Add.']
      : macSafari ? ['In Safari, open the File menu and choose “Add to Dock”.']
      : ['Open the browser menu (⋮) and choose “Install app” or “Add to Home screen”.'];
    openDlg('Install app', el('div', { class: 'install' }, [
      el('ol', null, steps.map(s => el('li', { text: s }))),
      el('p', { text: 'Parking Mania then opens from its own icon without the browser bars, and plays without a connection once it has loaded.' })]));
  }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    const reg = () => navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Offline play is off:', e));
    if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg);
  }

  /* ---------- the drive buttons in pages, on a phone ----------
     The first page holds the view buttons (camera, guides, mirrors, bay read-out, full screen), the next the rest
     (settings, help, restart, edit). A page takes as many buttons as fit in the bar; what does not fit moves on to the
     next page, and the caret at the end of the bar steps through them and back to the first. Off a phone the page
     boxes are display: contents, so the buttons go back to their own two groups and sit in one row.              */
  const pg = { at: 0, n: 1, sig: '' };
  function layPager(reset) {
    const view = pg.el.querySelector('.pg-view'), track = view.firstElementChild, paged = getComputedStyle(view).display !== 'contents';
    const shown = (list) => list.filter((b) => getComputedStyle(b).display !== 'none');
    let pages = pg.groups;
    if (paged) {
      const col = getComputedStyle(pg.el).flexDirection === 'column', first = pg.groups[0][0];
      const size = col ? first.offsetHeight : first.offsetWidth, room = col ? view.clientHeight : view.clientWidth;
      const gap = parseFloat(getComputedStyle(track.firstElementChild).gap) || 0, cap = Math.max(1, Math.floor((room + gap) / (size + gap)));
      const a = shown(pg.groups[0]), rest = a.slice(cap).concat(shown(pg.groups[1]));
      pages = [a.slice(0, cap)];
      for (let i = 0; i < rest.length; i += cap) pages.push(rest.slice(i, i + cap));
      pages[0] = pages[0].concat(pg.groups.flat().filter((b) => !pages.flat().includes(b)));     // hidden ones ride along out of the way
    }
    const sig = pages.map((p) => p.map((b) => b.id).join()).join('|');
    if (sig !== pg.sig) {
      pg.sig = sig;
      while (track.children.length < Math.max(2, pages.length)) track.appendChild(el('div', { class: 'pg' }));
      while (track.children.length > Math.max(2, pages.length)) track.lastElementChild.remove();
      pages.forEach((p, i) => { for (const b of p) track.children[i].appendChild(b); });
    }
    pg.n = paged ? pages.length : 1; pg.col = paged && getComputedStyle(pg.el).flexDirection === 'column';
    turnTo(reset ? 0 : Math.min(pg.at, pg.n - 1));
  }
  function turnTo(i) {
    const track = pg.el.querySelector('.pg-track');
    pg.at = i;
    [...track.children].forEach((p, k) => p.classList.toggle('on', k === i));
    track.style.transform = i ? `translate${pg.col ? 'Y' : 'X'}(${-100 * i}%)` : '';
    pg.turn.classList.toggle('back', pg.n > 1 && i === pg.n - 1); pg.turn.hidden = pg.n < 2;
  }
  function pagerInit() {
    pg.el = $('#pager'); pg.turn = $('#bPgTurn');
    pg.groups = [...pg.el.querySelectorAll('.pg')].map((p) => [...p.children]);
    pg.turn.addEventListener('click', () => turnTo((pg.at + 1) % pg.n));
    new ResizeObserver(() => layPager()).observe(pg.el.querySelector('.pg-view'));
    TS.layPager = layPager;
  }

  /* ---------- settings page ---------- */
  function settingsDlg() {
    const s = D.settings, root = el('div');
    const row = (label, opts, val, pick, note) => {
      const wrap = el('div', { class: 'seg', role: 'group', 'aria-label': label });
      for (const o of opts) {
        const b = el('button', { type: 'button', class: o.v === val ? 'on' : '', 'aria-pressed': String(o.v === val), text: o.label, 'data-f': label + ':' + o.v });
        b.addEventListener('click', () => { for (const k of wrap.children) { k.classList.toggle('on', k === b); k.setAttribute('aria-pressed', String(k === b)); } pick(o.v); });
        wrap.appendChild(b);
      }
      return el('div', { class: 'setrow' }, [el('span', { class: 'lbl', text: label }), wrap, note ? el('small', { text: note }) : null]);
    };
    const onoff = [{ v: true, label: 'On' }, { v: false, label: 'Off' }];
    root.appendChild(el('h4', { text: 'Display and sound' }));
    root.appendChild(row('Language', Object.keys(TS.LANGS).map(k => ({ v: k, label: TS.LANGS[k] })), TS.lang, (v) => { TS.setLang(v); settingsDlg(); }));
    const gfxBox = el('div'); root.appendChild(gfxBox);
    drawGfx(gfxBox, row); gfxUI = () => { if (gfxBox.isConnected) drawGfx(gfxBox, row); };
    root.appendChild(row('Show frame rate', onoff, s.fps, (v) => { s.fps = v; showFps(); TS.saveSettings(); }));
    root.appendChild(row('Sound', onoff, s.sound, (v) => { s.sound = v; D.audio.setMute(!v); TS.saveSettings(); }));
    const pct = (v) => Math.round(v * 100) + '%', hudOut = el('output', { text: pct(s.hud) });
    const hudIn = el('input', { type: 'range', min: 0.15, max: 1, step: 0.05, value: s.hud, 'aria-label': 'On-screen panels',
      oninput: () => { s.hud = +hudIn.value; hudOut.textContent = pct(s.hud); TS.applyHud(); }, onchange: () => TS.saveSettings() });
    root.appendChild(el('div', { class: 'setrow' }, [el('span', { class: 'lbl', text: 'On-screen panels' }), el('div', { class: 'slide' }, [hudIn, hudOut]),
      el('small', { text: 'Fade the controls and gauges so they hide less of the yard. The one you touch brightens while you hold it. The top bar, the mirrors and the rear camera stay clear.' })]));
    root.appendChild(el('h4', { text: 'Driving' }));
    root.appendChild(row('Gearbox', [{ v: 'easy', label: 'Easy gears' }, { v: 'selector', label: 'P-R-N-D' }], s.gearbox, (v) => {
      s.gearbox = v; TS.syncToggles(); D.setGearbox(v === 'easy'); if (D.S && D.active && v === 'easy' && D.S.gear !== 'R') D.shift('D');
    }, 'Easy gears: W goes forward, S reverses. P-R-N-D: you pick the gear yourself.'));
    root.appendChild(row('Creep mode', onoff, s.creep, (v) => { if (s.creep !== v) D.toggleCreep(); }, 'In D or R the car rolls slowly by itself until you brake. K switches it while you drive.'));
    root.appendChild(row('Park automatically', onoff, s.autoPark, (v) => { s.autoPark = v; TS.saveSettings(); }, 'Stand still inside the lines for two seconds and the car parks itself, without P. After a pass the next ready-made scenario follows; touch anything to stay.'));
    root.appendChild(row('Path guides', onoff, s.guides, (v) => { s.guides = v; TS.syncToggles(); }));
    root.appendChild(row('Guides at', [{ v: false, label: 'The end you drive towards' }, { v: true, label: 'Both ends' }], s.guideBoth, (v) => { s.guideBoth = v; TS.saveSettings(); }, 'Both ends: the front path stays in view while you reverse, so you can see which way the wheels point.'));
    root.appendChild(row('Door mirrors', onoff, s.mirrors, (v) => { s.mirrors = v; TS.syncToggles(); }));
    root.appendChild(row('Steering wheel', [{ v: 'left', label: 'On the left' }, { v: 'right', label: 'On the right' }], s.hand, (v) => {
      if (s.hand === v) return; s.hand = v; TS.hand = v === 'left' ? -1 : 1; TS.saveSettings();
      rebuildCars();
    }, 'Which side of the car you sit on. It shows from the driver’s seat.'));
    root.appendChild(row('Camera', [{ v: 'chase', label: 'Chase' }, { v: 'drone', label: 'Raised' }, { v: 'top', label: 'Top-down' }, { v: 'cabin', label: 'Driver’s seat' }], s.cam, (v) => { if (D.active) D.setCam(v); else { s.cam = v; TS.saveSettings(); } }));
    root.appendChild(TS.Wheel.row(openDlg, settingsDlg));
    openDlg('Settings', root);
  }

  /* ---------- input ---------- */
  const typing = (e) => { const t = e.target; return t && (t.tagName === 'INPUT' && t.type !== 'range' || t.tagName === 'TEXTAREA'); };
  window.addEventListener('keydown', (e) => {
    if (typing(e)) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); return; }
    if (!$('#dlg').hidden) { if (e.key === 'Escape') closeDlg(); return; }
    if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { TS.fullscreen(); return; }
    if (mode === 'title') return;
    if (mode === 'drive' && D.replay) {                 // watching: the car drives itself; the camera is the viewer's
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      D.keys[e.code] = true;
      if (e.repeat) return;
      if (e.code === 'Escape') { exitReplay(); return; }
      if (e.code === 'Space') { D.replayPause(); syncReplayBar(); return; }
      if (e.code === 'KeyR' || (e.code === 'Enter' && !$('#result').hidden)) { hideResult(); D.replayRestart(); syncReplayBar(); return; }
      if (e.code === 'KeyO') { settingsDlg(); return; }
      D.key(e, true); return;
    }
    if (mode === 'drive') {
      D.keys[e.code] = true;
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Escape') { setMode('edit'); return; }
      if (e.code === 'KeyO') { settingsDlg(); return; }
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

  let camDrag = null, camPinch = null;
  const camPts = new Map();                      // fingers on the picture: while driving, two of them pinch to zoom as the wheel does
  const pinchGap = () => { const [a, b] = [...camPts.values()]; return Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') document.body.classList.add('touch');
    canvas.setPointerCapture(e.pointerId);
    if (mode === 'edit') { E.pointerDown(e); return; }
    camPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (mode === 'drive' && camPts.size === 2) {
      if (camDrag && camDrag.mirror) TS.saveSettings();
      camDrag = null; camPinch = pinchGap(); return;
    }
    if (camPts.size === 1) camDrag = { x: e.clientX, y: e.clientY, id: e.pointerId, mirror: mode === 'drive' ? D.pickMirror(e.clientX, e.clientY) : null };   // drive: orbit, look round or aim a mirror; title: swing the view
  });
  canvas.addEventListener('pointermove', (e) => {
    if (camPts.has(e.pointerId)) camPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (mode === 'edit') { E.pointerMove(e); if (!e.buttons) E.hover(e); }
    else if (camPinch && camPts.size === 2) { const d = pinchGap(); D.zoom(camPinch / d); camPinch = d; }
    else if (camDrag && camDrag.id === e.pointerId) {
      if (mode !== 'drive') tAng += (e.clientX - camDrag.x) * 0.006;
      else if (camDrag.mirror) D.aimView(camDrag.mirror, e.clientX - camDrag.x, e.clientY - camDrag.y, 110);
      else D.orbit(e.clientX - camDrag.x, e.clientY - camDrag.y);
      camDrag.x = e.clientX; camDrag.y = e.clientY;
    }
  });
  const up = (e) => {
    if (mode === 'edit') E.pointerUp(e);
    if (camDrag && camDrag.id === e.pointerId) { if (camDrag.mirror) TS.saveSettings(); camDrag = null; }
    camPts.delete(e.pointerId); if (camPts.size < 2) camPinch = null;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (mode === 'edit') E.wheel(e); else if (mode === 'drive') D.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('dblclick', (e) => {
    if (mode !== 'drive') return;
    const k = D.pickMirror(e.clientX, e.clientY);
    if (k) { D.resetView(k); TS.saveSettings(); } else D.resetCam();
  });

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
      wa = { last: ang(e), deg: S.steer / S.sp.lock * 540 }; D.input.steer = wa.deg / 540; wheel.classList.add('on'); e.preventDefault();
    });
    wheel.addEventListener('mousedown', (e) => e.preventDefault());
    wheel.addEventListener('pointermove', (e) => {
      if (!wa) return; const a = ang(e); wa.deg = U.clamp(wa.deg + U.deg(U.wrapPi(a - wa.last)), -540, 540); wa.last = a; D.input.steer = wa.deg / 540;
    });
    // a finger lifted off the wheel lets it unwind; a mouse leaves it where it is
    const wu = (e) => { if (!wa) return; wa = null; wheel.classList.remove('on'); D.input.steer = null; if (e.pointerType === 'touch') D.letGo(); };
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
    if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
  }

  /* ---------- buttons ---------- */
  function wire() {
    $('#btnDrive').addEventListener('click', () => setMode('drive'));
    $('#btnLang').addEventListener('click', () => { TS.setLang(TS.lang === 'en' ? 'vi' : 'en'); canvas.focus(); });
    $('#btnScenarios').addEventListener('click', scenariosDlg);
    // on narrow screens Set-up and the picked object's settings share the space: opening one closes the other
    $('#btnInspector').addEventListener('click', () => {
      ui.classList.remove('sel-open'); $('#selEdit').setAttribute('aria-pressed', 'false');
      ui.classList.toggle('insp-open');
    });
    $('#dlgClose').addEventListener('click', closeDlg);
    $('#dlg').addEventListener('pointerdown', (e) => { if (e.target.id === 'dlg') closeDlg(); });
    $('#bEdit').addEventListener('click', () => setMode('edit'));
    $('#bRestart').addEventListener('click', () => { hideResult(); if (D.replay) { D.replayRestart(); syncReplayBar(); } else D.restart(); canvas.focus(); });
    $('#bCam').addEventListener('click', () => { D.nextCam(); canvas.focus(); });
    $('#bGuides').addEventListener('click', () => { D.settings.guides = !D.settings.guides; TS.syncToggles(); canvas.focus(); });
    $('#bMirrors').addEventListener('click', () => { D.toggleMirrors(); canvas.focus(); });
    $('#bBay').addEventListener('click', () => { D.settings.bay = !D.settings.bay; TS.syncToggles(); canvas.focus(); });
    press($('#bCreep'), () => D.toggleCreep());
    press($('#gearSel'), (e) => { const b = e.target.closest('[data-g]'); if (b) D.shift(b.dataset.g); });
    press($('#look'), (e) => { const b = e.target.closest('[data-h]'); if (b) D.lookHead(b.dataset.h); });
    $('#btnFull').addEventListener('click', TS.fullscreen); $('#bFull').addEventListener('click', TS.fullscreen);
    pagerInit();
    $('#tFull').addEventListener('click', TS.fullscreen);
    $('#tInstall').addEventListener('click', install); syncInstall();
    $('#bSettings').addEventListener('click', settingsDlg); $('#btnSettings').addEventListener('click', settingsDlg);
    $('#btnMenu').addEventListener('click', () => { if (D.replay) exitReplay(); else setMode('title'); });
    $('#tReplays').addEventListener('click', replaysDlg);
    $('#rSave').addEventListener('click', saveReplay);
    $('#rWatchAgain').addEventListener('click', () => { hideResult(); D.replayRestart(); syncReplayBar(); canvas.focus(); });
    $('#rExit').addEventListener('click', exitReplay);
    $('#rpPlay').addEventListener('click', () => { D.replayPause(); syncReplayBar(); canvas.focus(); });
    $('#rpRestart').addEventListener('click', () => { hideResult(); D.replayRestart(); syncReplayBar(); canvas.focus(); });
    $('#rpExit').addEventListener('click', exitReplay);
    $('#tStart').addEventListener('click', () => setMode('drive'));
    $('#tBuild').addEventListener('click', () => setMode('edit'));
    $('#tSettings').addEventListener('click', settingsDlg); $('#tControls').addEventListener('click', helpDlg); $('#tChange').addEventListener('click', scenariosDlg);
    $('#tLang').addEventListener('click', () => TS.setLang(TS.lang === 'en' ? 'vi' : 'en'));
    $('#bHelp').addEventListener('click', helpDlg);
    $('#rRetry').addEventListener('click', () => { hideResult(); D.restart(); canvas.focus(); });
    $('#rHide').addEventListener('click', () => { const r = $('#result'), mini = r.classList.toggle('mini'); $('#rHide').setAttribute('aria-expanded', String(!mini)); shiftForResult(); });
    $('#rTop').addEventListener('click', () => { D.setReview('top'); syncReview(); });
    $('#rOrbit').addEventListener('click', () => { D.setReview('orbit'); syncReview(); });
    $('#rEdit').addEventListener('click', () => setMode('edit'));
    $('#rNext').addEventListener('click', () => {
      const p = Scn.PRESETS[(presetAt() + 1) % Scn.PRESETS.length];
      hideResult();
      withLoading(() => { D.stop(); mode = 'edit'; Scn.load(p.make()); followName(); setBase(); E.sel = null; E.frameScenario(); E.resetHistory(); TS.autosave(); setMode('drive'); });
    });
    touchControls();
  }

  /* ---------- boot ---------- */
  /* ---------- graphics quality ----------
     Every part of the picture has its own setting (Settings → Advanced graphics); High, Medium and Low are presets of
     them all, and anything else is a custom mix. Only High draws the wet ground as a true mirror (the whole scene a
     second time), lights every lamp and redraws the shadows every frame; Medium keeps the effects but not those. Low is
     built for machines that struggle: no effects, small shadows drawn once and kept, simpler cars and textures
     (TS.lowDetail), mirror pictures refreshed in turn, and a picture that drops below the screen's own resolution when
     it has to, so the game holds 24 frames a second or better most of the time.
     Auto is a check, not a level: it starts from what the device says about itself, then measures the frame rate at
     one preset after another, down while it is poor and up while there is plenty to spare, and keeps the preset it
     settles on. It runs by itself on the first visit, and again whenever Auto is chosen in Settings.  */
  const PRESETS = {
    high: { res: 2, dyn: false, post: true, shadows: 'high', refl: true, lamps: 4, detail: 'high', aux: 'all' },
    medium: { res: 1.25, dyn: false, post: true, shadows: 'medium', refl: false, lamps: 2, detail: 'high', aux: 'all' },
    low: { res: 1, dyn: true, post: false, shadows: 'low', refl: false, lamps: 1, detail: 'low', aux: 'turns' }
  };
  const LEVELS = ['high', 'medium', 'low'], NAMES = { high: 'High', medium: 'Medium', low: 'Low', custom: 'Custom' }, MIN_SCALE = 0.5;
  const SHADOWS = { high: { size: 4096, every: 1 }, medium: { size: 2048, every: 2 }, low: { size: 1024, every: 0 } };
  const onoff = [{ v: true, label: 'On' }, { v: false, label: 'Off' }], hml = [{ v: 'high', label: 'High' }, { v: 'medium', label: 'Medium' }, { v: 'low', label: 'Low' }];
  const GFX_PARTS = [
    { k: 'res', label: 'Resolution', opts: [{ v: 2, label: 'High' }, { v: 1.25, label: 'Medium' }, { v: 1, label: 'Low' }], note: 'How finely the picture is drawn on sharp screens. It costs more than anything else.' },
    { k: 'dyn', label: 'Dynamic resolution', opts: onoff, note: 'Softens the picture while the frame rate is low, and sharpens it again when there is room.' },
    { k: 'post', label: 'Effects', opts: onoff, note: 'Soft shading where things meet, a glow round bright lights, haze in the distance and colour grading.' },
    { k: 'shadows', label: 'Shadows', opts: hml, note: 'High: sharp, redrawn every frame. Medium: redrawn every other frame. Low: soft, drawn once and kept.' },
    { k: 'refl', label: 'Wet-ground reflections', opts: onoff, note: 'In the rain, wet tarmac mirrors the cars and buildings. That draws the whole scene a second time.' },
    { k: 'lamps', label: 'Lamps lit', opts: [{ v: 4, label: '4' }, { v: 2, label: '2' }, { v: 1, label: '1' }], note: 'At night, how many of the lamps nearest the car are lit. Below four, the headlights shine as one beam.' },
    { k: 'detail', label: 'Car detail', opts: [{ v: 'high', label: 'High' }, { v: 'low', label: 'Low' }], note: 'Low: coarser bodies and wheels, and parked cars with dark glass and no clear coat.' },
    { k: 'aux', label: 'Mirrors and rear camera', opts: [{ v: 'all', label: 'Every frame' }, { v: 'turns', label: 'In turn' }], note: 'Every mirror picture draws the scene again. In turn refreshes only one of them each frame.' }
  ];
  // a saved custom mix, with anything missing or out of range taken from Medium
  const clean = (c) => { const o = {}; for (const p of GFX_PARTS) o[p.k] = c && p.opts.some((x) => x.v === c[p.k]) ? c[p.k] : PRESETS.medium[p.k]; return o; };
  const presetOf = (c) => LEVELS.find((l) => GFX_PARTS.every((p) => PRESETS[l][p.k] === c[p.k])) || 'custom';
  let liveQ = null, scale = 1, settle = 0, check = null, gfxUI = null, advOpen = false;
  const rebuildCars = () => {
    for (const it of Scn.data.items) if (it.t === 'start' || it.t === 'car' || it.t === 'lift') Scn.rebuild(it);
    if (mode === 'drive') D.swapCar(); else if (mode === 'edit') E.refreshAll();
  };
  // what the device admits to before a single frame is drawn
  function guessLevel() {
    const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8, phone = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    return (phone && (mem <= 4 || cores <= 4)) || mem <= 2 || cores <= 2 ? 'low' : phone || mem <= 4 || cores <= 4 ? 'medium' : 'high';
  }
  // the settings in force: a preset, the custom mix, or whichever preset the Auto check is trying
  const wanted = () => {
    const s = D.settings;
    return s.gfx === 'custom' ? clean(s.gfxC) : PRESETS[check ? check.level : TS.own(PRESETS, s.gfx) ? s.gfx : guessLevel()];
  };
  function applyQuality(boot) {
    const c = wanted(), sh = SHADOWS[c.shadows], lo = c.detail === 'low';
    liveQ = { base: Math.min(window.devicePixelRatio || 1, c.res), pr: c.res, dyn: c.dyn, post: c.post, refl: c.refl, shadow: sh.size, shEvery: sh.every, lamps: c.lamps };
    scale = 1; settle = 2; TS.auxTurns = c.aux === 'turns';
    if (!!TS.lowDetail !== lo) { TS.lowDetail = lo; if (!boot) rebuildCars(); }
    W.setQuality(liveQ); showFps(); calibUI();
  }
  const calibUI = () => { const e = $('#calib'); if (e) e.hidden = !check; };
  /* Auto: try a preset, give it a moment to compile and settle, take the median of three seconds of frame rate, then
     step. A second with a stall in it (a frame four times the second's average, or the loading veil up) says nothing
     about the preset and is not counted.                                                                            */
  function startCheck() {
    D.settings.gfx = 'auto'; TS.saveSettings();          // a page closed mid-check checks again next time
    check = { level: guessLevel(), fps: [], failed: {} };
    applyQuality(); if (gfxUI) gfxUI();
  }
  function stepCheck(fps, worst) {
    const c = check;
    if (swapping || worst > Math.max(0.25, 4 / fps)) return;
    c.fps.push(fps); if (c.fps.length < 3) return;
    const f = c.fps.sort((a, b) => a - b)[1], i = LEVELS.indexOf(c.level); c.fps = [];
    let next = null;
    if (f < 28 && i < 2) { c.failed[c.level] = true; next = f < 18 ? 'low' : LEVELS[i + 1]; }      // under 28, not 30: a screen that refreshes 30 times a second is doing fine
    else if (f >= 55 && i > 0 && !c.failed[LEVELS[i - 1]]) next = LEVELS[i - 1];                    // a preset that failed is never tried again, so this ends
    if (next) { c.level = next; applyQuality(); return; }
    const s = D.settings; check = null; s.gfx = s.autoQ = c.level; TS.saveSettings();
    showFps(); calibUI(); if (gfxUI) gfxUI();
    flashHint(TS.t('Graphics set to {0} for this device', TS.t(NAMES[c.level])), 'ok');
  }
  /* called about once a second with the frame rate over that second and its longest frame */
  function govern(fps, worst) {
    if (settle > 0) { settle--; return; }                       // the first seconds after a change are spent compiling and rebuilding
    if (check) { stepCheck(fps, worst); return; }
    if (!liveQ.dyn) return;
    // the size of the picture follows the frame rate: down quickly when it sags, back up slowly when there is room
    const was = scale;
    if (fps < 26) scale = Math.max(MIN_SCALE, scale * (fps < 18 ? 0.75 : 0.87)); else if (fps > 45) scale = Math.min(1, scale * 1.08);
    if (scale !== was) { liveQ.pr = liveQ.base * scale; W.setQuality(liveQ); settle = 1; }
  }
  /* the graphics part of the settings page: the preset row, then every part on its own under Advanced */
  function drawGfx(box, row) {
    const s = D.settings, cur = wanted(), a = document.activeElement, f = a && box.contains(a) ? a.dataset.f || (a.tagName === 'SUMMARY' && 'adv') : null;
    const set = (gfx, c) => { check = null; s.gfx = gfx; s.autoQ = ''; if (c) s.gfxC = c; TS.saveSettings(); applyQuality(); if (gfxUI) gfxUI(); };
    box.textContent = '';
    const top = row('Graphics', ['auto', 'high', 'medium', 'low', 'custom'].map((v) => ({ v, label: v === 'auto' ? 'Auto' : NAMES[v] })), check ? 'auto' : s.gfx,
      (v) => { if (v === 'auto') startCheck(); else if (v === 'custom') { advOpen = true; set('custom', s.gfx === 'custom' ? null : clean(cur)); } else set(v); },
      'Auto tries the presets for a few seconds and keeps the best one this device runs smoothly. Only High mirrors the scene in wet ground and lights every lamp. Low is for slower machines. Under Advanced you can set each part yourself.');
    const status = check ? TS.t('Checking what this device can do…') : s.gfx === 'custom' ? TS.t('Your own mix of the settings under Advanced.') : s.gfx === s.autoQ ? TS.t('Auto chose {0} for this device.', TS.t(NAMES[s.gfx])) : '';
    if (status) top.appendChild(el('small', { class: 'gstat', text: status }));
    box.appendChild(top);
    const adv = el('details', { class: 'adv' }); adv.open = advOpen;
    adv.addEventListener('toggle', () => { advOpen = adv.open; });
    adv.appendChild(el('summary', { text: 'Advanced graphics' }));
    // a change that lands exactly on a preset shows as that preset
    for (const p of GFX_PARTS) adv.appendChild(row(p.label, p.opts, cur[p.k], (v) => { const c = Object.assign(clean(cur), { [p.k]: v }), l = presetOf(c); set(l, l === 'custom' ? c : null); }, p.note));
    box.appendChild(adv);
    const back = f && (f === 'adv' ? adv.querySelector('summary') : box.querySelector('[data-f="' + CSS.escape(f) + '"]'));
    if (back) back.focus();
  }
  /* frame-rate read-out (Settings → Show frame rate) */
  let fpsNow = 0;
  function showFps() {
    const e = $('#fps'); if (!e) return;
    e.hidden = !D.settings.fps; if (e.hidden) return;
    const name = check ? TS.t('Auto') + '…' : TS.t(NAMES[D.settings.gfx] || 'Medium');
    e.textContent = (fpsNow ? Math.round(fpsNow) : '–') + ' FPS · ' + name + (scale < 0.999 ? ' ' + Math.round(scale * 100) + '%' : '');
    e.dataset.lvl = fpsNow >= 40 ? 1 : fpsNow >= 24 ? 2 : 3;
  }

  /* ---------- title screen: a slow circle round your car ---------- */
  let tAng = 0.9;
  function titleUpdate(dt) {
    const st = Scn.find('start'), tg = Scn.find('target'), r = W.rig, sp = TS.carSpec(Scn.data.player);
    tAng += dt * 0.05;
    r.tx = st.x; r.tz = st.z; r.ty = 0.75; r.dist = 9.5 + sp.L * 1.05; r.pitch = 0.2 + 0.035 * Math.sin(tAng * 1.7); r.yaw = U.rad(st.r) + Math.PI + tAng;
    W.setShift(W.vw > 900 ? -Math.round(W.vw * 0.15) : 0);
    W.applyRig(); W.setShadowFocus(st.x, st.z);
    if (tg._v) tg._v.obj.userData.setState(false, performance.now() / 1000);
  }
  function syncTitle() { $('#tScnName').textContent = localName(Scn.data.name); $('#tLang').textContent = TS.lang.toUpperCase(); }

  /* read a shared TS1. scenario code from #code=... (preferred) or ?code=... and clear it from the URL */
  function readUrlCode() {
    let raw = null, fromHash = false;
    try {
      const h = new URLSearchParams(location.hash.replace(/^#/, ''));
      if (h.has('code')) { raw = h.get('code'); fromHash = true; }
      else {
        const q = new URLSearchParams(location.search);
        if (q.has('code')) raw = q.get('code');
      }
      if (raw != null && history.replaceState) {
        const url = new URL(location.href);
        if (fromHash) {
          h.delete('code');
          url.hash = h.toString() ? '#' + h.toString() : '';
        } else {
          url.searchParams.delete('code');
        }
        history.replaceState(null, '', url.toString());
      }
    } catch (e) { }
    return raw;
  }

  /* ---------- boot: build the world in stages so the bar means something ---------- */
  async function start(hot) {
    const boot = $('#boot'), bar = $('#bootBar'), msg = $('#bootMsg');
    const stage = (text, frac) => new Promise((res) => { msg.textContent = TS.t(text); bar.style.width = Math.round(frac * 100) + '%'; requestAnimationFrame(() => setTimeout(res, 40)); });
    const fail = (text) => { msg.textContent = TS.t(text); boot.classList.add('failed'); };
    let lang = null, asked = null; try { lang = localStorage.getItem('tightspot.lang'); } catch (e) { }
    try { asked = new URLSearchParams(location.search).get('lang'); } catch (e) { }
    TS.lang = TS.own(TS.LANGS, asked) ? asked : TS.own(TS.LANGS, lang) ? lang : /^vi\b/i.test(navigator.language || '') ? 'vi' : 'en';
    seoHead(TS.own(TS.LANGS, asked));
    document.documentElement.lang = TS.lang; $('#btnLang').textContent = TS.lang.toUpperCase();
    if (!window.THREE) return fail('The 3D library did not load. Check your connection and reload the page.');
    let gl = null; try { const c = document.createElement('canvas'); gl = c.getContext('webgl2') || c.getContext('webgl'); } catch (e) { }
    if (!gl) return fail('This browser has WebGL switched off, so the yard cannot be drawn. Turn on hardware acceleration and reload.');
    const set = lsGet(LS.set); if (set) for (const k in D.settings) if (typeof set[k] === typeof D.settings[k]) D.settings[k] = set[k];
    if (!set || (set.hand !== 'left' && set.hand !== 'right')) D.settings.hand = TS.lang === 'vi' ? 'left' : 'right';      // first visit: follow the roads the language comes from
    TS.hand = D.settings.hand === 'left' ? -1 : 1; TS.Wheel.load();
    if (set && typeof set.creep !== 'boolean') D.settings.creep = D.settings.gearbox === 'selector';   // settings saved before creep was a switch
    { const s = D.settings;
      if (s.gfx === 'auto' && TS.own(PRESETS, s.autoQ)) s.gfx = s.autoQ;      // Auto used to be a level that remembered where it had dropped to
      if (!TS.own(PRESETS, s.gfx) && s.gfx !== 'custom') s.gfx = 'auto'; }
    TS.lowDetail = wanted().detail === 'low';      // decided before anything is built, so textures and cars come out right the first time
    try {
      await stage('Laying the tarmac', 0.1);
      W.init(canvas);
      await stage('Parking the cars', 0.5);
      const urlCode = !(hot && hot.scn) ? readUrlCode() : null;
      let shared = null, sharedErr = false, kept = null, blocked = false;
      if (urlCode) {
        try { shared = Scn.fromCode(urlCode); } catch (e) { sharedErr = true; }
      }
      if (shared) {
        // the yard open last time may hold changes never saved: keep it in Your scenarios before the link replaces it,
        // and if there is no room for it, leave it open and do not load the link
        const cur = lsGet(LS.cur), base = lsGet(LS.base);
        if (cur && Array.isArray(cur.items) && (typeof base !== 'string' || shapeFor(cur) !== base)) {
          // a changed ready-made yard gets "(edited)", as the Save row names it, so it is not taken for the original
          if (Scn.PRESETS.some(p => p.name === nameKey(cur.name))) cur.name = (String(cur.name) + TS.t(' (edited)')).slice(0, 48);
          const r = saveToCustom(cur);
          if (r && r.name) kept = r.name; else { shared = null; blocked = true; }
        }
      }
      const stored = !(hot && hot.scn) && !shared && lsGet(LS.cur);
      Scn.load((hot && hot.scn) || shared || stored || Scn.PRESETS[0].make());
      const sharedSaved = shared ? saveCurrentToCustom() : null;
      followName();
      if (stored && typeof lsGet(LS.base) === 'string') baseShape = lsGet(LS.base); else setBase();
      if (shared) TS.autosave();
      await stage('Painting the lines', 0.74);
      E.init(); E.frameScenario(); wire(); TS.syncToggles(); TS.localize(); applyQuality(true); E.resetHistory();
      await stage('Switching on the lights', 0.9);
      setMode('title'); titleUpdate(0.016); W.render();
      await stage('Ready', 1);
      if (shared) {
        const said = [TS.t(sharedSaved && sharedSaved.name ? 'Loaded & saved scenario: {0}' : 'Loaded shared scenario: {0}', Scn.data.name)];
        if (sharedSaved && sharedSaved.full) said.push(TS.t('Your scenarios list is full, so this one was not saved. Delete one you no longer need.'));
        if (kept) said.push(TS.t('The yard you were editing is in Your scenarios as {0}.', kept));
        flashHint(said.join(' '), sharedSaved && sharedSaved.full ? 'warn' : '', said.length > 1 ? 6500 : 3800);
      }
      else if (blocked) flashHint(TS.t('The shared scenario was not opened: your scenarios list is full, and the yard you were editing has not been saved. Save or delete a scenario, then open the link again.'), 'bad', 8000);
      else if (sharedErr) flashHint(TS.t('The scenario link is damaged.'), 'bad');
    } catch (e) { console.error(e); return fail('Something went wrong while building the yard. Reload the page to try again.'); }
    boot.classList.add('done'); setTimeout(() => { boot.hidden = true; }, 700);
    if (D.settings.gfx === 'auto') startCheck();       // the first visit: find the preset this device runs smoothly
    if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ scn: Scn.serialize() }));
    // painted numbers and plates use the web fonts: redraw them once the faces arrive
    if (document.fonts && document.fonts.load) {
      Promise.all([document.fonts.load('800 100px "Big Shoulders Stencil"'), document.fonts.load('700 40px "Barlow Condensed"')]).then(() => {
        TS.Props.redrawStencils();
        const old = W.signFaceMat.map; W.signFaceMat.map = TS.Tex.signFace(); old.dispose();
        if (mode !== 'drive') for (const it of Scn.data.items) if (it.t === 'car' || it.t === 'start') Scn.rebuild(it);
      }).catch(() => { });
    }
    new ResizeObserver(() => { W.resize(); shiftForResult(); }).observe(canvas);
    window.addEventListener('resize', () => W.resize());
    document.addEventListener('visibilitychange', () => { skipF = 3; if (document.hidden) D.audio.engine(0, 0, false); });
    let last = performance.now(), acc = 0, cnt = 0, worst = 0, fAcc = 0, fCnt = 0, skipF = 3;
    const frame = (now) => {
      requestAnimationFrame(frame);
      const raw = (now - last) / 1000, dt = Math.min(0.05, Math.max(0.001, raw)); last = now;
      if (skipF > 0) skipF--; else if (!document.hidden) {       // every frame counts, however slow, except the ones just after the tab comes back
        acc += raw; cnt++; worst = Math.max(worst, raw); fAcc += raw; fCnt++;
        if (fAcc >= 0.5) { fpsNow = fCnt / fAcc; fAcc = 0; fCnt = 0; if (D.settings.fps) showFps(); }
        if (acc >= 1) { govern(cnt / acc, worst); acc = 0; cnt = 0; worst = 0; }
      }
      if (mode === 'drive') { D.update(dt); if (D.replay) syncReplayBar(); } else if (mode === 'edit') E.update(dt); else titleUpdate(dt);
      W.render(); D.renderAux();
    };
    requestAnimationFrame(frame);
    TS.setMode = setMode;
  }
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start);
  else start((window.claude && window.claude.hot && window.claude.hot.data) || {});
})();
