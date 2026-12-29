'use strict';
/* Parking Mania — a real steering wheel and pedals (Logitech G29 and the like), through the browser's Gamepad API.
   Browsers and systems number the axes of the same wheel differently, so nothing is guessed: the set-up asks the
   driver to turn, press and pull each control once and notes which one moved, and how far. Pedals plugged in on
   their own USB lead are fine, since every control remembers the device it is on. The API cannot push back, so
   there is no force feedback.                                                                                    */
(function () {
  const U = TS.U, D = TS.Drive, el = U.el, H = TS.Wheel = {};
  const pads = () => { try { return [...navigator.getGamepads()].filter((p) => p && p.connected); } catch (e) { return []; } };
  H.can = !!navigator.getGamepads;
  // "G29 Driving Force Racing Wheel (Vendor: 046d Product: c24f)", or "046d-c24f-G29 Driving…" in Firefox
  const nice = (id) => id.replace(/\s*\((?=[^)]*(Vendor|STANDARD)).*$/i, '').replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, '').trim() || id;
  const looksLikeWheel = (id) => /wheel|racing|driving force|\bG(25|27|29|920|923)\b|thrustmaster|fanatec|moza|simagic/i.test(id);

  /* One control: { id: device, k: 'a' axis or 'b' button, i: index }, with l and r for the wheel, rest and full for a pedal */
  const raw = (c, list) => {
    const p = c && list.find((q) => q.id === c.id); if (!p) return null;
    const v = c.k === 'a' ? p.axes[c.i] : p.buttons[c.i] && p.buttons[c.i].value;
    return Number.isFinite(v) ? v : null;
  };
  const turnOf = (c, list) => { const v = raw(c, list); return v == null ? null : U.clamp((v - (c.l + c.r) / 2) / ((c.r - c.l) / 2), -1, 1); };
  function pedalOf(c, list) {
    const v = raw(c, list); if (v == null) return 0;
    // an axis reads exactly 0 until it first moves, which on a pedal that rests at 1 or -1 would be half pressed
    if (v === 0 && !c.woke && Math.abs(c.rest) > 0.2) return 0;
    c.woke = true;
    const t = (v - c.rest) / (c.full - c.rest);
    return t < 0.04 ? 0 : t > 0.97 ? 1 : t;
  }
  const isDown = (c, list) => (raw(c, list) || 0) > 0.5;
  // woke belongs to this page load, so it stays out of what is saved
  const keep = (c) => { if (c) Object.defineProperty(c, 'woke', { value: false, writable: true, enumerable: false }); return c; };
  const GEARS = ['D', 'R', 'P'];
  const good = (w) => !!(w && w.steer && w.gas && w.brake && w.steer.l !== w.steer.r && w.gas.rest !== w.gas.full && w.brake.rest !== w.brake.full);
  let cfg = null, busy = false;
  H.load = () => { cfg = good(D.settings.wheel) ? D.settings.wheel : null; if (cfg) { keep(cfg.gas); keep(cfg.brake); } };

  /* ---------- while driving ---------- */
  /* The wheel only takes over the steering once it, or a pedal, has been touched in this attempt: until then the clock
     has not started. A steering key or the on-screen wheel takes it back, until the real wheel is turned again.       */
  let at = null, own = false, from = null, held = {};
  H.poll = (S) => {
    const P = D.pad;
    P.steer = null; P.gas = 0; P.brake = 0;
    if (!cfg || busy) { at = null; return; }
    const list = pads(), t = turnOf(cfg.steer, list), fresh = at !== S;
    if (fresh) { at = S; own = false; from = t; }
    P.gas = pedalOf(cfg.gas, list); P.brake = pedalOf(cfg.brake, list);
    const K = D.keys;
    if (K.KeyA || K.KeyD || K.ArrowLeft || K.ArrowRight || D.input.steer != null) { own = false; from = t; }
    else if (t != null && !own) {
      if (from == null) from = t;
      if (Math.abs(t - from) > 0.015 || (!S.started && (P.gas || P.brake))) own = true;
    }
    if (own) P.steer = t;
    for (const g of GEARS) {
      const down = isDown(cfg[g], list);
      if (down && !held[g] && !fresh) D.shift(g);
      held[g] = down;
    }
  };

  /* ---------- set-up ---------- */
  const STEPS = [
    { k: 'left', text: 'Turn the wheel left, as far as you want full lock to be, and hold it there' },
    { k: 'right', text: 'Now turn it right just as far, and hold it there' },
    { k: 'gas', text: 'Press the accelerator all the way down, then let it go' },
    { k: 'brake', text: 'Press the brake all the way down, then let it go' },
    { k: 'D', text: 'Pull the paddle or press the button for D (drive)', skip: true },
    { k: 'R', text: 'Pull the paddle or press the button for R (reverse)', skip: true },
    { k: 'P', text: 'Press the button for P (park and finish)', skip: true }
  ];
  const HOLD = 1.2, SETTLE = 0.3;
  const same = (a, b) => a && b && a.id === b.id && a.k === b.k && a.i === b.i;
  // every axis and button there is, with its value now
  function controls(list) {
    const out = [];
    for (const p of list) {
      p.axes.forEach((v, i) => out.push({ id: p.id, k: 'a', i, v }));
      p.buttons.forEach((b, i) => out.push({ id: p.id, k: 'b', i, v: b.value }));
    }
    return out;
  }
  /* What one step has seen so far: for each control where it started, the furthest it went from there, and how long it
     has been still. Returns the control the step was asking for, once it is sure of it.                              */
  function watcher(step, got) {
    const seen = new Map();
    return (list, dt) => {
      let best = null;
      for (const c of controls(list)) {
        const key = c.id + c.k + c.i;
        let s = seen.get(key);
        if (!s) seen.set(key, s = { base: c.v, far: c.v, last: c.v, still: 0, stale: c.k === 'a' && c.v === 0, up: c.v < 0.5 });
        if (s.stale && c.v !== 0) { s.stale = false; s.base = s.far = c.v; }          // it read 0 only because it had not moved yet
        if (Math.abs(c.v - s.base) > Math.abs(s.far - s.base)) s.far = c.v;
        if (Math.abs(c.v - s.last) > 0.02) { s.still = 0; s.last = c.v; } else s.still += dt;
        if (step.skip) {
          if (c.k !== 'b' || GEARS.some((g) => same(got[g], c))) continue;
          if (c.v < 0.5) s.up = true; else if (s.up) return { id: c.id, k: 'b', i: c.i };
          continue;
        }
        const turning = step.k === 'left' || step.k === 'right';
        if (turning ? c.k !== 'a' || (step.k === 'right' && !same(got.steer, c)) : same(got.steer, c)) continue;
        const went = Math.abs(s.far - s.base);
        if (went > (turning ? 0.08 : 0.4) && (!best || went > best.went)) best = { c, s, went };
      }
      if (!best) return null;
      const { c, s, went } = best, ref = { id: c.id, k: c.k, i: c.i };
      if (step.k === 'left') return s.still > HOLD && Math.abs(c.v - s.far) < 0.05 ? Object.assign(ref, { l: c.v, mid: s.base }) : null;
      // well past the middle: a wheel that springs back and rests there has not been turned right yet
      if (step.k === 'right') return s.still > HOLD && Math.abs(c.v - s.far) < 0.05 && (got.steer.mid - c.v) / (got.steer.l - got.steer.mid) > 0.5 ? Object.assign(ref, { l: got.steer.l, r: c.v }) : null;
      // a pedal: down, and back up to where it came from
      return s.still > SETTLE && Math.abs(c.v - s.far) > went * 0.85 ? Object.assign(ref, { rest: c.v, full: s.far }) : null;
    };
  }

  // the set-up, drawn into the dialog; done() goes back to the settings page
  H.setup = (openDlg, done) => {
    const root = el('div', { class: 'whl' }); let got = {}, n = -1, look = null, bars = null, last = performance.now();
    const btn = (text, fn, cls) => el('button', { type: 'button', class: 'btn' + (cls ? ' ' + cls : ''), text, onclick: fn });
    const acts = (...b) => el('div', { class: 'actions' }, b);
    function show() {
      root.textContent = ''; bars = null; look = null;
      if (n < 0) {
        const names = pads().map((p) => nice(p.id));
        root.appendChild(el('p', { text: 'Plug the wheel in, turn it a little and press every pedal once, so the browser can see them. Then let go of everything and press Start.' }));
        root.appendChild(el('p', { class: 'whl-dev', text: names.length ? names.join(' · ') : TS.t('No wheel found yet') }));
        root.appendChild(acts(names.length ? btn('Start', () => next(), 'primary') : null, btn('Back', done)));
        root.dataset.names = names.join();
      } else if (n < STEPS.length) {
        const st = STEPS[n]; look = watcher(st, got);
        root.appendChild(el('small', { text: (n + 1) + ' / ' + STEPS.length }));
        root.appendChild(el('p', { class: 'whl-ask', role: 'status', text: st.text }));
        root.appendChild(acts(st.skip ? btn('Skip', () => next()) : null, btn('Start over', begin), btn('Back', done)));
      } else {
        keep(got.gas); keep(got.brake);
        root.appendChild(el('p', { text: 'Try it: turn the wheel and press the pedals. If a bar moves the wrong way, start over.' }));
        bars = {};
        for (const [k, label] of [['steer', 'Steering'], ['gas', 'Gas'], ['brake', 'Brake']]) {
          bars[k] = el('i'); root.appendChild(el('div', { class: 'whl-bar ' + k }, [el('label', { text: label }), el('div', null, [bars[k]])]));
        }
        root.appendChild(acts(btn('Save', () => { D.settings.wheel = got; H.load(); TS.saveSettings(); done(); }, 'primary'), btn('Start over', begin), btn('Back', done)));
      }
    }
    function next() { n++; show(); }
    function begin() { got = {}; n = -1; show(); }
    function tick(now) {
      if (!root.isConnected || root.closest('[hidden]')) { busy = false; return; }       // the dialog was closed, or shows something else
      requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000), list = pads(); last = now;
      if (n < 0) { if (root.dataset.names !== list.map((p) => nice(p.id)).join()) show(); return; }
      if (look) {
        const c = look(list, dt); if (!c) return;
        const k = STEPS[n].k; got[k === 'left' || k === 'right' ? 'steer' : k] = c; D.audio.init(); D.audio.tick(); next();
      } else if (bars) {
        bars.steer.style.left = 50 + (turnOf(got.steer, list) || 0) * 50 + '%';
        bars.gas.style.width = pedalOf(got.gas, list) * 100 + '%'; bars.brake.style.width = pedalOf(got.brake, list) * 100 + '%';
      }
    }
    busy = true;                       // the car must not drive off while the pedals are being tried
    show(); openDlg('Wheel and pedals', root); requestAnimationFrame(tick);
  };

  // the line in Settings: what is set up, whether it is plugged in, and the buttons
  H.row = (openDlg, back) => {
    const there = cfg && pads().some((p) => p.id === cfg.steer.id);
    const state = !H.can ? TS.t('This browser cannot read a steering wheel.')
      : cfg ? TS.t(there ? '{0} is set up.' : '{0} is set up, but not plugged in or not touched yet.', nice(cfg.steer.id))
      : TS.t('Use a real wheel and pedals, such as a Logitech G29. No force feedback.');
    const b = (text, fn) => el('button', { type: 'button', text, onclick: fn });
    return el('div', { class: 'setrow' }, [el('span', { class: 'lbl', text: 'Wheel and pedals' }),
      el('div', { class: 'seg' }, H.can ? [b(cfg ? 'Set up again' : 'Set up', () => H.setup(openDlg, back)), cfg ? b('Remove', () => { D.settings.wheel = null; H.load(); TS.saveSettings(); back(); }) : null] : []),
      el('small', { text: state })]);
  };

  window.addEventListener('gamepadconnected', (e) => {
    const id = e.gamepad.id, mine = cfg && cfg.steer.id === id;
    if (busy || !(mine || looksLikeWheel(id)) || !TS.say) return;
    TS.say(TS.t(mine ? '{0} connected' : '{0} connected. Set it up under Settings, Wheel and pedals', nice(id)));
  });
})();
