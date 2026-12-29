'use strict';
/* Parking Mania — driving: kinematics, contact, sensors, cameras, HUD, audio, scoring */
(function () {
  const U = TS.U, D = TS.Drive = {}, Scn = TS.Scn, Gd = TS.Ground, $ = U.$, _ = (...a) => TS.t(...a);
  const W = () => TS.World;
  D.settings = { gearbox: 'easy', creep: false, sound: true, guides: true, guideBoth: true, autoPark: false, mirrors: false, bay: true, cam: 'chase', gfx: 'auto', autoQ: '', gfxC: null, fps: false, hand: 'right', hud: 1, mCy: 0, mCp: 0,
    mLy: 0, mLp: 0, mRy: 0, mRp: 0, rTilt: 0,   // mirror / camera aim offsets (rad)
    wheel: null,                                 // a real steering wheel and pedals, as set up in wheel.js
    views: {} };                                 // where each camera was left: see views() below
  D.keys = {};
  D.input = { steer: null, gas: 0, brake: 0 };      // the on-screen wheel and pedals
  D.pad = { steer: null, gas: 0, brake: 0 };        // a real wheel and pedals: filled in by wheel.js
  D.active = false;
  D.replay = null;                      // set while watching a saved attempt
  let S = null, dom = null, aux = null, guide = null;

  /* ================= audio ================= */
  const A = D.audio = { ctx: null };
  A.init = () => {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume().catch(() => { }); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const ctx = A.ctx = new C();
      A.master = ctx.createGain(); A.master.gain.value = D.settings.sound ? 0.9 : 0; A.master.connect(ctx.destination);
      // engine: two detuned oscillators through a low-pass
      A.engF = ctx.createBiquadFilter(); A.engF.type = 'lowpass'; A.engF.frequency.value = 220; A.engF.Q.value = 1.2;
      A.engG = ctx.createGain(); A.engG.gain.value = 0;
      A.o1 = ctx.createOscillator(); A.o1.type = 'sawtooth'; A.o2 = ctx.createOscillator(); A.o2.type = 'square';
      const g2 = ctx.createGain(); g2.gain.value = 0.5;
      A.o1.connect(A.engF); A.o2.connect(g2); g2.connect(A.engF); A.engF.connect(A.engG); A.engG.connect(A.master);
      A.o1.start(); A.o2.start();
      // tyre roll: looped noise
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < len; i++) { last = last * 0.96 + (Math.random() * 2 - 1) * 0.04; d[i] = last * 6; }
      A.noiseBuf = buf;
      const n = ctx.createBufferSource(); n.buffer = buf; n.loop = true;
      A.rollF = ctx.createBiquadFilter(); A.rollF.type = 'bandpass'; A.rollF.frequency.value = 420; A.rollF.Q.value = 0.6;
      A.rollG = ctx.createGain(); A.rollG.gain.value = 0;
      n.connect(A.rollF); A.rollF.connect(A.rollG); A.rollG.connect(A.master); n.start();
      // rain on the roof and the tarmac: the same noise, brighter and steadier
      const rn = ctx.createBufferSource(); rn.buffer = buf; rn.loop = true; rn.playbackRate.value = 1.7;
      const rf = ctx.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 1400;
      A.rainG = ctx.createGain(); A.rainG.gain.value = 0; rn.connect(rf); rf.connect(A.rainG); A.rainG.connect(A.master); rn.start();
      // sensor tone
      A.toneO = ctx.createOscillator(); A.toneO.type = 'square'; A.toneO.frequency.value = 1180;
      A.toneG = ctx.createGain(); A.toneG.gain.value = 0; A.toneO.connect(A.toneG); A.toneG.connect(A.master); A.toneO.start();
    } catch (e) { A.ctx = null; }
  };
  A.rain = (on) => { if (A.ctx && A.rainG) A.rainG.gain.setTargetAtTime(on ? 0.085 : 0, A.ctx.currentTime, 0.4); };
  A.setMute = (m) => { if (A.ctx) A.master.gain.setTargetAtTime(m ? 0 : 0.9, A.ctx.currentTime, 0.03); };
  A.engine = (thr, v, on) => {
    if (!A.ctx) return; const t = A.ctx.currentTime, f = 31 + thr * 34 + Math.abs(v) * 5.5;
    A.o1.frequency.setTargetAtTime(f, t, 0.08); A.o2.frequency.setTargetAtTime(f * 0.501, t, 0.08);
    A.engF.frequency.setTargetAtTime(150 + thr * 420 + Math.abs(v) * 30, t, 0.1);
    A.engG.gain.setTargetAtTime(on ? 0.05 + thr * 0.06 : 0, t, 0.12);
    A.rollG.gain.setTargetAtTime(on ? Math.min(0.16, Math.abs(v) * 0.03) : 0, t, 0.1);
    A.rollF.frequency.setTargetAtTime(300 + Math.abs(v) * 90, t, 0.1);
  };
  A.beep = (dur) => {
    if (!A.ctx) return; const t = A.ctx.currentTime;
    A.toneG.gain.cancelScheduledValues(t); A.toneG.gain.setValueAtTime(0.05, t); A.toneG.gain.setValueAtTime(0, t + dur);
  };
  A.tone = (on) => { if (!A.ctx) return; const t = A.ctx.currentTime; A.toneG.gain.cancelScheduledValues(t); A.toneG.gain.setTargetAtTime(on ? 0.05 : 0, t, 0.01); };
  A.thud = (strength, soft) => {
    if (!A.ctx) return; const ctx = A.ctx, t = ctx.currentTime;
    const n = ctx.createBufferSource(); n.buffer = A.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = soft ? 900 : 260 + strength * 500;
    const g = ctx.createGain(); g.gain.setValueAtTime(Math.min(0.9, 0.25 + strength * 0.5), t); g.gain.exponentialRampToValueAtTime(0.001, t + (soft ? 0.12 : 0.28));
    n.connect(f); f.connect(g); g.connect(A.master); n.start(t, Math.random()); n.stop(t + 0.3);
    if (!soft) {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.2);
      og.gain.setValueAtTime(0.35, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(og); og.connect(A.master); o.start(t); o.stop(t + 0.26);
    }
  };
  A.chime = (good) => {
    if (!A.ctx) return; const ctx = A.ctx, t0 = ctx.currentTime;
    (good ? [523.25, 659.25, 783.99, 1046.5] : [440, 392]).forEach((fq, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + i * 0.11; o.type = 'triangle'; o.frequency.value = fq;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      o.connect(g); g.connect(A.master); o.start(t); o.stop(t + 0.75);
    });
  };
  A.tick = () => {
    if (!A.ctx) return; const ctx = A.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = 240; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    o.connect(g); g.connect(A.master); o.start(t); o.stop(t + 0.08);
  };

  /* ================= set-up ================= */
  const ZONE_PTS = (sp) => {
    const hl = sp.L / 2, hw = sp.W / 2, k = 0.866;
    return [
      [0, hl - 0.05, -hw * 0.8, k, -0.5, 0.42], [1, hl, 0, 1, 0, 0.42], [2, hl - 0.05, hw * 0.8, k, 0.5, 0.42],
      [3, sp.L * 0.3, hw, 0, 1, 0.22], [3, 0, hw, 0, 1, 0.22], [3, -sp.L * 0.3, hw, 0, 1, 0.22],
      [4, -hl + 0.05, hw * 0.8, -k, 0.5, 0.42], [5, -hl, 0, -1, 0, 0.42], [6, -hl + 0.05, -hw * 0.8, -k, -0.5, 0.42],
      [7, sp.L * 0.3, -hw, 0, -1, 0.22], [7, 0, -hw, 0, -1, 0.22], [7, -sp.L * 0.3, -hw, 0, -1, 0.22]
    ];
  };

  D.start = () => {
    const car = Scn.playerCar, sp = car.spec, st = Scn.find('start'), tg = Scn.find('target');
    cacheDom();
    A.tone(false);                      // a restart mid-beep: the new attempt starts with the sensor tone off, so it must really be off
    S = D.S = {
      car, sp, x: st.x, z: st.z, h: U.rad(st.r), v: 0, steer: 0, thr: 0, brk: 0, gear: 'P', easy: true, creep: false, free: false, rec: null,
      t: 0, started: false, moves: 0, lastDir: 0, hits: 0, kerbs: 0, cones: 0, hold: 0, done: false, pitch: 0, roll: 0, accel: 0,
      zones: new Float32Array(8).fill(9), near: 9, beepT: 0, toneOn: false, inBay: false, wrongWay: false, wrongSaid: false, ang: 0, lat: 0, dep: 0,
      rad: Math.hypot(sp.L / 2, sp.W / 2 + 0.22), zonePts: ZONE_PTS(sp), obs: [], local: TS.Cars.parts(sp), outline: TS.Cars.outline(sp),
      T: { x: tg.x, z: tg.z, h: U.rad(tg.r), w: tg.w, l: tg.l, dir: !!tg.dir, it: tg, y: Gd.at(tg.x, tg.z) }, sensT: 0,
      pose: {}, rb: 0, rbOn: false, rollbacks: 0, slopeSaid: false
    };
    // every obstacle stands on a ground plane; its parts' height bands are measured from that plane
    const obstacle = (o, parts, cx, cz) => {
      o.parts = parts; o.cx = cx; o.cz = cz; o.rad = 0; o.last = -9; o.pl = o.pl || Gd.FLAT;
      for (const p of parts) o.rad = Math.max(o.rad, U.polyRadius(p.poly, cx, cz));
      o.sense = o.terrain ? parts : parts.filter(p => p.y0 < 0.6 && p.y1 > 0.25 && p.name !== 'mirror');      // what a bumper sensor can see
      S.obs.push(o);
    };
    for (const it of Scn.data.items) {
      const pl = Scn.plane(it);
      for (const so of Scn.solidsWorld(it)) obstacle({ it, kind: so.kind, label: so.label, pl }, so.parts, it.x, it.z);
    }
    // the sides of ramps and raised floors: solid below their top surface
    for (const g of Gd.list) if (g.solid && g.top > Gd.STEP) obstacle({ kind: g.top < 0.45 ? 'kerb' : 'hard', label: g.label, terrain: true, pl: g.pl }, [{ poly: g.poly, y0: -30, y1: 0 }], g.cx, g.cz);
    const L = W().LOT, hw = L.w / 2, hd = L.d / 2;
    for (const [x, z, l, w] of [[0, -hd - 1, L.w + 4, 2], [0, hd + 1, L.w + 4, 2], [-hw - 1, 0, 2, L.d], [hw + 1, 0, 2, L.d]])
      obstacle({ kind: 'kerb', label: 'Yard kerb' }, [{ poly: U.rectPoly(x, z, 0, l, w), y0: 0, y1: 0.16 }], x, z);
    /* The attempt keeps its own copy of the two settings that change how the car drives, so a replay can use the ones
       it was driven with without touching the viewer's. While driving for real, every frame is recorded (see recFrame). */
    const R = D.replay;
    S.easy = R ? R.rec.easy : D.settings.gearbox === 'easy'; S.creep = R ? R.rec.creep : !!D.settings.creep;
    S.gear = S.easy && !S.creep ? 'D' : 'P';
    if (R) { R.i = 0; R.ii = 0; R.ei = 0; R.fixes = 0; R.ended = false; }
    else S.rec = { v: 1, scn: Scn.serialize(), easy: S.easy, creep: S.creep, dt: [], inp: [], ev: [], cp: [] };
    In = { m: 0, st: null, g: 0, b: 0 }; S.z0 = { x: S.x, z: S.z, h: S.h };
    Gd.pose(S.x, S.z, S.h, sp, S.pose);
    D.review = null; S.lookBack = 0; loadView();
    D.active = true;
    D.input.steer = null; D.input.gas = 0; D.input.brake = 0;
    D.pad.steer = null; D.pad.gas = 0; D.pad.brake = 0;
    for (const k in D.keys) D.keys[k] = false;
    ensureAux(); ensureGuide();
    A.init(); A.rain(W().weather === 'rain');
    // a recording usually starts at the driver's first action (see begin); if the car had already moved by itself
    // then, the frames before it are kept but run through unseen, so watching still starts at that first action
    if (R) { while (R.i < (R.rec.from || 0) && !S.done && !R.ended) simFrame(0); A.engine(0, 0, false); A.tone(false); S.toneOn = false; }
    placeCar(0);
    S.pp = playerParts();
    sense();
    const r = W().rig; r.tx = S.x; r.tz = S.z;
    hud(true);
    toast('');
    snapCam();
  };
  D.stop = () => {
    if (S) settle();
    if (dom && dom.toast.classList.contains('wait')) toast('');      // left while the car was about to park itself
    if (dom) { dom.ui.classList.remove('cabin'); headUi = ''; }
    D.active = false; A.engine(0, 0, false); A.tone(false); A.rain(false); lens(false); Gd.occlude(null);
    if (aux) for (const k in aux.glass) aux.glass[k].visible = false;
    if (guide) guide.mesh.visible = false;
    if (aux) aux.bars.visible = false;
    if (S) { S.car.setLights(W().timeDef.head, false, false); for (const o of S.obs) if (o.it && (o.knocked || o.rock)) Scn.sync(o.it); Scn.sync(Scn.find('start')); if (S.T.it._v) S.T.it._v.obj.userData.setState(false, 0); }
    if (dom) { dom.pipRear.hidden = true; dom.pipL.hidden = true; dom.pipR.hidden = true; }
    D.replay = null;
  };
  D.restart = () => { if (S) for (const o of S.obs) if (o.it && (o.knocked || o.rock)) Scn.sync(o.it); D.start(); };

  function shift(g) {
    if (S.gear === g) return true;
    if (g === 'P' && Math.abs(S.v) > 0.3) return false;
    if (S.gear === 'D' || S.gear === 'R') S.lastDrive = S.gear;
    S.gear = g; S.handP = false; A.tick(); return true;
  }
  // a gear picked by hand: the on-screen selector, the P key, or Q / E. While watching a replay the driver's own
  // hands are off: every control below is ignored, and the recording calls the inner functions instead.
  D.shift = (g) => { if (!S || S.done || D.replay) return; rec('s', g); doShift(g); };
  function doShift(g) {
    if (!S || S.done) return;
    if (S.gear === g) { if (g === 'P') S.handP = true; return; }      // P set by the game (creep switched on) counts once the driver asks for it too
    if (g !== 'N' && Math.abs(S.v) > (g === 'P' ? 0.3 : 0.6)) { toast(_(g === 'P' ? 'Stop before selecting P' : 'Stop before changing gear')); return; }
    if (!shift(g)) return;
    S.handP = g === 'P';                // only P chosen by the driver ends the attempt, not P set by the game (creep switched on)
    if (g === 'P') return;              // P chosen by the driver ends the attempt (see update), so there is nothing to explain
    if (g !== 'N' && S.creep) toast(_(g === 'D' ? 'Drive. Release the brake and it creeps' : 'Reverse. Release the brake and it creeps'));
  }
  D.cycleGear = (dir) => {
    if (!S || S.done || D.replay) return;
    // P ends the attempt, so stepping stops short of it: one press too many on the way to R must not. P has its own key
    if (dir < 0 && S.gear === 'P') return;
    if (dir < 0 && S.gear === 'R') { toast(_('Already in R. Press P to park and finish')); return; }
    const order = ['P', 'R', 'N', 'D'];
    D.shift(order[U.clamp(order.indexOf(S.gear) + dir, 0, 3)]);
  };
  D.toggleCreep = () => {
    if (D.replay) return;
    const s = D.settings; s.creep = !s.creep; TS.syncToggles();
    if (D.active && S && !S.done) { rec('c', s.creep); setCreep(s.creep); }
    else toast(_(s.creep ? 'Creep on: in D or R the car rolls by itself. Press Brake to stop' : 'Creep off: the car waits for the accelerator'));
  };
  function setCreep(on) {
    S.creep = on;
    // switching it on with a gear engaged would roll the car straight away: drop to P first
    if (on && !S.done && S.gear !== 'P' && Math.abs(S.v) < 0.3) { S.gear = 'P'; A.tick(); }
    const touch = document.body.classList.contains('touch');
    toast(_(on ? (touch ? 'Creep on: in D or R the car rolls by itself. Press Brake to stop' : S.easy ? 'Creep on: in D or R the car rolls by itself. Space brakes' : 'Creep on: in D or R the car rolls by itself. S or Space brakes') : 'Creep off: the car waits for the accelerator'));
  }
  // the gearbox changed in Settings in the middle of an attempt
  D.setGearbox = (easy) => { if (!D.active || !S || S.done || D.replay) return; rec('e', easy); S.easy = easy; };
  // the X key, or a finger lifted off the touch wheel: let go of the wheel
  D.letGo = () => { if (!D.active || !S || S.done || D.replay) return; rec('f'); S.free = true; };

  /* ================= recording and replay =================
     A replay is the same attempt simulated again from the same inputs: each frame's time step, the controls held
     during it, and the one-off actions (gear, creep, gearbox, letting go of the wheel) taken before it. Time steps
     and analogue inputs are rounded before the car uses them, so the original and the replay run on identical
     numbers. Every 60 frames the position is noted; a replay that has drifted (another browser's maths) is put
     back on it.                                                                                                    */
  const MAX_FRAMES = 15 * 60 * 120;                // 15 minutes at 120 frames a second
  let In = { m: 0, st: null, g: 0, b: 0 };           // the controls for the frame being simulated
  const rec = (type, val) => { const r = S && S.rec; if (!r) return; begin(r); r.ev.push(val === undefined ? [r.dt.length, type] : [r.dt.length, type, val]); };
  /* The recording starts at the driver's first action: a gear, a pedal, the wheel. Until then nothing is kept; if
     the car has not moved at all (the usual case), what came before is simply dropped and the recording starts
     there, from the car as it stood. If it had rolled by itself (a slope), those frames stay and are skipped when
     watching. */
  const still = () => S.x === S.z0.x && S.z === S.z0.z && S.h === S.z0.h && S.v === 0 && S.steer === 0;
  function begin(r) {
    if (r.begun) return; r.begun = true;
    if (still()) { r.dt.length = 0; r.cp.length = 0; } else r.from = r.dt.length;
  }
  // a frame driven for real: the controls as they are now, rounded, and recorded unless the recording is full
  function recFrame(dt) {
    // rounded to 0.1 ms, carrying what is rounded off into the next frame so the clock does not drift from real time
    const K = D.keys, I = D.input, P = D.pad, q = Math.max(1, Math.round((dt + (S.dtc || 0)) * 1e4)); S.dtc = dt + (S.dtc || 0) - q / 1e4;
    if (S.rec && S.rec.dt.length >= MAX_FRAMES) { S.recFull = true; S.rec = null; }   // too long to keep: it can no longer be saved
    const m = (K.ArrowUp || K.KeyW ? 1 : 0) | (K.ArrowDown || K.KeyS ? 2 : 0) | (K.ArrowLeft || K.KeyA ? 4 : 0) | (K.ArrowRight || K.KeyD ? 8 : 0) | (K.ShiftLeft || K.ShiftRight ? 16 : 0) | (K.Space ? 32 : 0);
    const sw = I.steer != null ? I.steer : P.steer;
    const st = sw == null ? null : Math.round(sw * 1000) / 1000, g = Math.round(Math.max(I.gas, P.gas) * 100) / 100, b = Math.round(Math.max(I.brake, P.brake) * 100) / 100;
    const r = S.rec;
    if (r && !r.begun) { if (m || st != null || g || b) begin(r); else if (r.dt.length >= 600 && still()) { r.dt.length = 0; r.cp.length = 0; } }   // a long wait before moving off costs nothing
    const i = r ? r.dt.length : 0;
    if (r) r.dt.push(q);
    if (m !== In.m || st !== In.st || g !== In.g || b !== In.b) { In = { m, st, g, b }; if (r) r.inp.push([i, m, st, g, b]); }
    return q / 1e4;
  }
  // the next recorded frame: its controls and actions are applied, and its time step returned (or -1 at the end)
  function playFrame() {
    const R = D.replay, r = R.rec, i = R.i;
    if (i >= r.dt.length) return -1;
    while (R.ii < r.inp.length && r.inp[R.ii][0] <= i) { const e = r.inp[R.ii++]; In = { m: e[1], st: e[2], g: e[3], b: e[4] }; }
    while (R.ei < r.ev.length && r.ev[R.ei][0] <= i) {
      const e = r.ev[R.ei++];
      if (e[1] === 's') doShift(e[2]); else if (e[1] === 'c') setCreep(!!e[2]); else if (e[1] === 'e') S.easy = !!e[2]; else if (e[1] === 'f') S.free = true;
    }
    return r.dt[i] / 1e4;
  }
  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  function checkpoint(i) {
    if (i % 60 !== 59) return;
    if (S.rec) { S.rec.cp.push([i, r6(S.x), r6(S.z), r6(S.h), r6(S.v)]); return; }
    const R = D.replay; if (!R) return;
    const cp = R.rec.cp.find(c => c[0] === i); if (!cp) return;
    if (Math.abs(cp[1] - S.x) > 1e-3 || Math.abs(cp[2] - S.z) > 1e-3 || Math.abs(cp[3] - S.h) > 1e-3) {
      S.x = cp[1]; S.z = cp[2]; S.h = cp[3]; S.v = cp[4]; Gd.pose(S.x, S.z, S.h, S.sp, S.pose); R.fixes++;
    }
  }
  // to watch a recording: call before the drive mode starts; D.start then plays it instead of recording
  D.prepareReplay = (r) => { D.replay = { rec: r, i: 0, ii: 0, ei: 0, paused: false, fixes: 0, ended: false }; };
  D.replayPause = (p) => {
    const R = D.replay; if (!R) return;
    R.paused = p == null ? !R.paused : !!p;
    if (R.paused) { A.engine(0, 0, false); A.tone(false); if (S) S.toneOn = false; }
  };
  D.replayRestart = () => { const R = D.replay; if (!R) return; R.paused = false; D.restart(); };
  D.saveable = () => !!(S && S.done && S.rec);
  D.tooLong = () => !!(S && S.recFull);
  D.toggleMirrors = () => {
    D.settings.mirrors = !D.settings.mirrors; TS.syncToggles();
    if (D.settings.mirrors) toast(_('Mirrors on. Drag a mirror to aim it'));
  };

  /* ================= simulation ================= */
  function step(dt) {
    const sp = S.sp, easy = S.easy, creep = S.creep, m = In.m, I = { steer: In.st, gas: In.g, brake: In.b };
    const up = m & 1, down = m & 2, left = m & 4, right = m & 8, slow = m & 16, hb = m & 32;
    let gas = 0, brake = 0;
    if (easy) {
      if (up) { if (S.v < -0.25) brake = 1; else { shift('D'); gas = 1; } }
      if (down) { if (S.v > 0.25) brake = 1; else { shift('R'); gas = 1; } }
      // the on-screen Gas pedal has no direction of its own: out of P or N it carries on in the gear you were using
      if (!up && !down && I.gas > 0 && (S.gear === 'P' || S.gear === 'N')) shift(S.lastDrive || 'D');
    } else { if (up) gas = 1; if (down) brake = 1; }
    gas = Math.max(gas * (slow ? 0.3 : 1), I.gas); brake = Math.max(brake, I.brake);
    if (hb) brake = 1;
    if (!S.started && (gas || left || right || I.steer != null || Math.abs(S.v) > 0.05)) S.started = true;
    if (S.started) S.t += dt;
    S.thr += U.clamp(gas - S.thr, -dt * 5, dt * 1.6);
    S.brk += U.clamp(brake - S.brk, -dt * 9, dt * 6);

    // longitudinal
    const dir = S.gear === 'D' ? 1 : S.gear === 'R' ? -1 : 0;
    const vmax = dir > 0 ? 9 : 4.4, amax = dir > 0 ? 2.9 : 2.3;
    let a = 0;
    if (dir) {
      const frac = Math.max(0, S.v * dir / vmax);
      let ad = S.thr * amax * (1 - frac * frac);
      // idle creep, like a torque-converter automatic: about 5 km/h forwards, 4 km/h in reverse
      if (creep) { const dv = (dir > 0 ? 1.6 : 1.3) - S.v * dir; if (dv > 0) ad = Math.max(ad, Math.min(1.1, dv * 1.5)); }
      a += dir * ad;
    }
    // the slope pulls the car along its length: downhill when nothing holds it
    const pz = S.pose.a || 0;
    a -= 9.81 * pz / Math.sqrt(1 + pz * pz);
    const v0 = S.v;
    let v = S.v + a * dt;
    const coast = easy && gas === 0 && !(creep && dir && Math.abs(v) < 1.9) ? 1.5 : 0;   // easy gears slow down by themselves, except while creeping
    const drag = (0.16 + 0.05 * Math.abs(v) + coast + S.brk * 7.8) * dt;
    if (Math.abs(v) <= drag) v = 0; else v -= Math.sign(v) * drag;
    if (S.gear === 'P') v = 0;
    S.v = v; S.accel = (v - v0) / dt;

    // steering
    const lock = sp.lock, sIn = (right ? 1 : 0) - (left ? 1 : 0);
    // Keys turn the wheel while held; letting go keeps your hands on it, so the angle holds.
    // X lets go of the wheel, exactly like lifting a finger off the touch wheel: it unwinds by itself as the car rolls.
    if (I.steer != null) S.steer += U.clamp(I.steer * lock - S.steer, -dt * 1.9, dt * 1.9);
    else if (sIn) {
      S.free = false;
      const back = !slow && Math.sign(S.steer) === -sIn ? 1.7 : 1;       // unwinding is quicker than winding on; Shift is for fine trimming
      S.steer = U.clamp(S.steer + sIn * dt * back * (slow ? 0.2 : 0.56) / (1 + Math.abs(S.v) * 0.14), -lock, lock);
    } else if (S.free && Math.abs(S.v) > 0.12) {
      const rate = Math.min(0.95, 0.32 * Math.abs(S.v)) * dt;
      S.steer -= Math.sign(S.steer) * Math.min(Math.abs(S.steer), rate);
    }

    // bicycle model about the rear axle
    const ds = S.v * dt, dh = ds / sp.wb * Math.tan(S.steer), hm = S.h + dh / 2;
    let rx = S.x + Math.cos(S.h) * sp.xR + Math.cos(hm) * ds, rz = S.z + Math.sin(S.h) * sp.xR + Math.sin(hm) * ds;
    S.h += dh;
    S.x = rx - Math.cos(S.h) * sp.xR; S.z = rz - Math.sin(S.h) * sp.xR;

    Gd.pose(S.x, S.z, S.h, sp, S.pose);

    // direction changes
    if (Math.abs(S.v) > 0.25) { const d = Math.sign(S.v); if (d !== S.lastDir) { S.moves++; S.lastDir = d; } }
    // running back against the selected gear, on a hill (changing gear while still rolling on the level is not it)
    if (dir && S.v * dir < -0.05 && S.pose.a * dir > 0.03) {
      S.rb += Math.abs(ds);
      if (S.rb > 0.3 && !S.rbOn) { S.rbOn = true; S.rollbacks++; toast(_('Rolling back. Brake, or give it more throttle'), 'warn'); }
    } else if (!dir || S.v * dir > 0.02) { S.rb = 0; S.rbOn = false; }
    if (!S.slopeSaid && S.started) {
      const pct = Math.round(Math.hypot(S.pose.gx, S.pose.gz) * 100);
      if (pct >= 5) { S.slopeSaid = true; toast(_(easy ? 'On a {0}% slope. Easy gears hold the car when you let go' : 'On a {0}% slope. The car rolls unless you brake or accelerate', pct)); }
    }

    // contact: every solid part of the car against every part of each nearby object that shares its height
    const pp = playerParts();
    for (const o of S.obs) {
      if (o.knocked) continue;
      if (Math.hypot(o.cx - S.x, o.cz - S.z) > o.rad + S.rad + 0.05) continue;
      const flat = level(o);
      for (let round = 0; round < 3; round++) {
        let m = null, pa = null, pb = null;
        for (const a of pp) for (const b of o.parts) {
          if (flat && (a.y1 <= b.y0 || b.y1 <= a.y0)) continue;
          const q = U.sat(a.poly, b.poly);
          if (!q || (m && q.depth <= m.depth)) continue;
          if (!flat && !bandHit(a, b, o, contactPt(a.poly, b.poly))) continue;
          m = q; pa = a; pb = b;
        }
        if (!m) break;
        if (o.kind === 'cone') { knock(o, m); break; }
        const dx = m.nx * (m.depth + 0.002), dz = m.nz * (m.depth + 0.002);
        S.x += dx; S.z += dz;
        for (const a of pp) for (const p of a.poly) { p[0] += dx; p[1] += dz; }
        if (round) continue;
        const vx = Math.cos(S.h) * S.v, vz = Math.sin(S.h) * S.v, into = -(vx * m.nx + vz * m.nz), speed = Math.abs(S.v);
        if (into > 0.2 * speed + 0.01) {
          if ((speed > 0.14 || o.kind === 'stop') && speed > 0.04 && S.t - o.last > 1.4) {
            o.last = S.t;
            const kmh = (speed * 3.6).toFixed(0), what = _(o.label).toLowerCase();
            if (o.kind === 'stop') {                        // rolling gently against a wheel stop is what it is for
              if (speed > 0.9) { S.kerbs++; A.thud(speed / 4, true); toast(_('Hit the wheel stop too hard'), 'warn'); } else A.thud(0.12, true);
            } else if (o.kind === 'kerb') { S.kerbs++; A.thud(speed / 4, true); toast(_('Tyre touched the kerb'), 'warn'); }
            else {
              S.hits++; A.thud(speed / (pa.name === 'mirror' ? 6 : 3), pa.name === 'mirror'); flash();
              toast(_(pa.name === 'mirror' ? 'Your mirror clipped the {0} at {1} km/h' : pb.name === 'mirror' ? 'You clipped the mirror of the {0} at {1} km/h' : 'Contact with the {0} at {1} km/h', what, kmh), 'bad');
              if (o.kind === 'car') { const l = U.toLocal(0, 0, U.rad(o.it.r || 0), -m.nx, -m.nz), k = Math.min(0.03, 0.006 + speed * 0.012); o.rock = { t: 0, roll: l[1] * k, pitch: -l[0] * k * 0.6 }; }
            }
          }
          S.v = -S.v * 0.1; if (Math.abs(S.v) < 0.06) S.v = 0;
        } else S.v *= 0.94;
      }
    }
    S.pp = pp;
  }

  /* Height bands are compared on each side's own ground plane, at the point where the two outlines overlap.
     On level ground, with both planes the same, that is the plain band test and level() lets it be used. */
  function level(o) { const p = S.pose; return !o.terrain && !p.gx && !p.gz && Gd.isFlat(o.pl) && Math.abs(o.pl.y - (p.y || 0)) < 1e-6; }
  const _cp = [0, 0];
  function contactPt(A, B) {
    let x = 0, z = 0, n = 0;
    for (const p of A) if (U.pointInPoly(p[0], p[1], B)) { x += p[0]; z += p[1]; n++; }
    for (const p of B) if (U.pointInPoly(p[0], p[1], A)) { x += p[0]; z += p[1]; n++; }
    if (!n) { for (const p of A) { x += p[0] / A.length; z += p[1] / A.length; } for (const p of B) { x += p[0] / B.length; z += p[1] / B.length; } n = 2; }
    _cp[0] = x / n; _cp[1] = z / n; return _cp;
  }
  const carPlane = { x: 0, z: 0, y: 0, gx: 0, gz: 0 };
  function bandHit(a, b, o, c) {
    const p = S.pose; carPlane.x = p.x; carPlane.z = p.z; carPlane.y = p.y || 0; carPlane.gx = p.gx || 0; carPlane.gz = p.gz || 0;
    const ya = Gd.py(carPlane, c[0], c[1]), yb = Gd.py(o.pl, c[0], c[1]);
    if (o.terrain) return yb - (ya + a.y0) > Gd.STEP;          // a raised surface stops whatever is lower than its top by more than a step
    return ya + a.y0 < yb + b.y1 && yb + b.y0 < ya + a.y1;
  }

  /* the car's solid parts in world space for the current pose; front tyres turn with the steering */
  function playerParts() {
    const out = [], sp = S.sp;
    for (const p of S.local) {
      if (p.name === 'wheel') {
        const c = U.toWorld(S.x, S.z, S.h, p.cx, p.cz);
        out.push({ poly: U.rectPoly(c[0], c[1], S.h + (p.front ? S.steer : 0), p.hl * 2, p.hw * 2), y0: p.y0, y1: p.y1, name: p.name });
      } else out.push({ poly: p.poly.map(q => U.toWorld(S.x, S.z, S.h, q[0], q[1])), y0: p.y0, y1: p.y1, name: p.name });
    }
    void sp;
    return out;
  }

  function knock(o, m) {
    o.knocked = true; S.cones++;
    const sp = Math.abs(S.v) * 1.3 + 0.7;
    o.vx = -m.nx * sp; o.vz = -m.nz * sp; o.tip = 0; o.dirA = Math.atan2(o.vz, o.vx);
    A.thud(0.2, true); toast(_('Cone knocked over'), 'warn');
  }
  function animCones(dt) {
    for (const o of S.obs) {
      if (o.rock) {                                   // a nudged car rocks on its springs and settles
        const r = o.rock, c = o.it._v && o.it._v.car; r.t += dt;
        const k = Math.exp(-3.4 * r.t) * Math.sin(13 * r.t);
        if (c) { c.chassis.rotation.x = r.roll * k; c.chassis.rotation.z = r.pitch * k; }
        if (r.t > 2) { if (c) c.chassis.rotation.set(0, 0, 0); o.rock = null; }
      }
      if (!o.knocked || o.rest) continue;
      const v = o.it._v; if (!v) continue;
      const sp = Math.hypot(o.vx, o.vz);
      o.px = (o.px == null ? o.it.x : o.px) + o.vx * dt; o.pz = (o.pz == null ? o.it.z : o.pz) + o.vz * dt;
      const f = Math.max(0, 1 - dt * 3.2); o.vx *= f; o.vz *= f;
      o.tip = Math.min(Math.PI / 2, o.tip + dt * 5.5);
      v.obj.position.set(o.px, 0, o.pz); v.obj.rotation.y = -o.dirA;
      const tip = v.obj.userData.tip; tip.rotation.z = -o.tip; tip.position.y = Math.sin(o.tip) * 0.15;
      if (sp < 0.05 && o.tip >= Math.PI / 2) o.rest = true;
    }
  }

  function sense() {
    const z = S.zones.fill(9), pp = S.pp; let near = 9;
    const out = [0, 0, 0];
    for (const o of S.obs) {
      if (o.knocked) continue;
      if (Math.hypot(o.cx - S.x, o.cz - S.z) > o.rad + S.rad + 2.6) continue;
      // the true nearest gap, mirrors and tyres included
      const flat = level(o);
      for (const a of pp) for (const b of o.parts) {
        if (flat && (a.y1 <= b.y0 || b.y1 <= a.y0)) continue;
        const pd = U.polyDist(a.poly, b.poly); if (pd.d >= near) continue;
        if (!flat) { _cp[0] = (pd.ax + pd.bx) / 2; _cp[1] = (pd.az + pd.bz) / 2; if (!bandHit(a, b, o, _cp)) continue; }
        near = pd.d;
      }
      // a raised floor only shows on the sensors when it is taller than a bumper is high
      if (o.terrain && Gd.py(o.pl, S.x, S.z) - (S.pose.y || 0) < 0.25) continue;
      // what the bumper sensors report
      for (const b of o.sense) for (const p of S.zonePts) {
        const w = U.toWorld(S.x, S.z, S.h, p[1], p[2]);
        let best = 9, bx = 0, bz = 0;
        for (let i = 0; i < b.poly.length; i++) { U.ptSeg(w[0], w[1], b.poly[i], b.poly[(i + 1) % b.poly.length], out); if (out[0] < best) { best = out[0]; bx = out[1]; bz = out[2]; } }
        if (best >= z[p[0]]) continue;
        const n = U.toWorld(0, 0, S.h, p[3], p[4]);
        if (best < 0.02 || ((bx - w[0]) * n[0] + (bz - w[1]) * n[1]) / best > p[5]) z[p[0]] = best;
      }
    }
    S.near = near;
    // target alignment
    const T = S.T, sp = S.sp;
    // the whole body edge must be inside the lines (mirrors may overhang); how far it sticks out past the
    // end lines and the side lines is kept apart, so the alignment panel can say which way is out
    let ovL = -9, ovW = -9;
    for (const q of S.outline) {
      const c = U.toWorld(S.x, S.z, S.h, q[0], q[1]), l = U.toLocal(T.x, T.z, T.h, c[0], c[1]);
      ovL = Math.max(ovL, Math.abs(l[0]) - T.l / 2); ovW = Math.max(ovW, Math.abs(l[1]) - T.w / 2);
    }
    S.ovL = ovL; S.ovW = ovW;
    S.inBay = ovL <= 0.03 && ovW <= 0.03;
    let da = U.wrapPi(S.h - T.h);
    S.wrongWay = T.dir && Math.abs(da) > Math.PI / 2;        // the bay asks for the nose to point one way, and it points the other
    if (Math.abs(da) > Math.PI / 2) da -= Math.sign(da) * Math.PI;
    S.ang = U.deg(da);
    const lc = U.toLocal(T.x, T.z, T.h, S.x, S.z); S.dep = lc[0]; S.lat = lc[1];
    S.dist = Math.hypot(lc[0], lc[1]);
  }

  function beeper(dt) {
    if (S.done || S.gear === 'P' || Math.abs(S.v) < 0.04) { if (S.toneOn) { A.tone(false); S.toneOn = false; } return; }
    const z = S.zones, d = S.v > 0 ? Math.min(z[0], z[1], z[2]) : Math.min(z[4], z[5], z[6]);
    if (d < 0.3) { if (!S.toneOn) { A.tone(true); S.toneOn = true; } return; }
    if (S.toneOn) { A.tone(false); S.toneOn = false; }
    if (d < 1.3) {
      S.beepT -= dt;
      if (S.beepT <= 0) { A.beep(0.055); S.beepT = U.lerp(0.11, 0.6, (d - 0.3) / 1.0); }
    } else S.beepT = 0;
  }

  function placeCar(dt) {
    const car = S.car, sp = S.sp, P0 = S.pose;
    // the body follows the ground, eased a little so a lip is a bump rather than a jump
    const e = dt ? Math.min(1, dt * 18) : 1;
    S.vy = S.vy == null || !dt ? P0.y : S.vy + (P0.y - S.vy) * e;
    S.vp = S.vp == null || !dt ? P0.pitch : S.vp + (P0.pitch - S.vp) * e;
    S.vr = S.vr == null || !dt ? P0.roll : S.vr + (P0.roll - S.vr) * e;
    car.group.position.set(S.x, S.vy, S.z); car.group.rotation.order = 'YZX'; car.group.rotation.set(S.vr, -S.h, S.vp);
    // body motion
    const latA = S.v * S.v * Math.tan(S.steer) / sp.wb;
    const k = Math.min(1, dt * 7);
    S.pitch += (U.clamp(-S.accel * 0.006, -0.035, 0.035) - S.pitch) * k;
    S.roll += (U.clamp(latA * 0.012, -0.04, 0.04) - S.roll) * k;
    car.chassis.rotation.z = S.pitch; car.chassis.rotation.x = S.roll;
    // wheels, with Ackermann geometry on the front axle
    const t = Math.tan(Math.abs(S.steer)), sg = Math.sign(S.steer);
    for (const w of car.wheels) {
      if (w.front) {
        let a = 0;
        if (t > 1e-4) { const R = sp.wb / t, inner = w.side === sg; a = sg * Math.atan(sp.wb / (R + (inner ? -1 : 1) * sp.track / 2)); }
        w.pivot.rotation.y = -a;
      }
      w.spin.rotation.z -= S.v * dt / sp.r;
    }
    if (car.steerWheel) car.steerWheel.rotation.x = S.steer / sp.lock * U.rad(540);
    if (car.cabin) {                                   // needles sweep clockwise from lower left
      const sweep = (v) => Math.PI * (0.67 - 1.34 * U.clamp(v, 0, 1));
      car.cabin.speed.rotation.z = sweep(Math.abs(S.v) * 3.6 / 80);
      car.cabin.revs.rotation.z = sweep((0.8 + S.thr * 2.6 + Math.abs(S.v) * 0.22) / 6);
    }
    car.setLights(W().timeDef.head, S.brk > 0.1, S.gear === 'R');
  }

  /* ================= cameras ================= */
  const CAMS = ['chase', 'drone', 'top', 'cabin'];
  const cabinOn = () => D.settings.cam === 'cabin' && !(S.done && D.review);
  /* after parking: an overhead plan of the bay, or a low walk-round. Drag and zoom still work in both, and leave the
     driving cameras as they were. */
  D.setReview = (mode) => { settle(); D.review = mode; D.camYaw = 0; D.camPitch = null; D.camDist = 1; };
  D.setCam = (m) => {
    if (!CAMS.includes(m)) return;
    settle();                                          // a head still turning lands in the seat's view, not the next camera's
    D.review = null; D.settings.cam = m; loadView();
    TS.saveSettings && TS.saveSettings();
  };
  D.nextCam = () => {
    D.setCam(CAMS[(CAMS.indexOf(D.settings.cam) + 1) % CAMS.length]);
    toast(_({ chase: 'Chase camera', drone: 'High three-quarter camera', top: 'Top-down camera', cabin: document.body.classList.contains('touch') ? 'Driver’s seat. Drag to look round, drag a mirror to aim it' : 'Driver’s seat. Drag to look round, drag a mirror to aim it, hold B to look back' }[D.settings.cam]));
  };
  D.orbit = (dx, dy) => {
    D.turn = null;
    if (cabinOn()) { D.lookYaw = U.clamp(D.lookYaw + dx * 0.0042, -2.75, 2.75); D.lookPitch = U.clamp(D.lookPitch + dy * 0.0034, -0.8, 0.55); }
    else { D.camYaw = U.wrapPi(D.camYaw + dx * 0.006); const base = camBase(); D.camPitch = U.clamp((D.camPitch == null ? base.pitch : D.camPitch) + dy * 0.005, 0.12, 1.555); }
    storeView();
  };
  /* zoom: outside, the camera backs off or closes in; in the driver's seat you stay put and the lens widens
     or narrows instead, no wider across or up than CABIN_MAX, whichever way the screen is held */
  const CABIN_FOV = 70, CABIN_MIN = 25, CABIN_MAX = 125;
  D.lookFov = D.CABIN_FOV = CABIN_FOV;
  const cabinFov = (fov) => {
    const a = W().camera.aspect || 1, half = Math.tan(U.rad(CABIN_MAX) / 2);
    return U.clamp(fov, CABIN_MIN, Math.min(CABIN_MAX, U.deg(2 * Math.atan(half / a))));
  };
  D.zoom = (f) => {
    D.turn = null;
    if (cabinOn()) D.lookFov = cabinFov(U.deg(2 * Math.atan(Math.tan(U.rad(D.lookFov) / 2) * f)));
    else D.camDist = U.clamp(D.camDist * f, 0.45, 3.2);
    storeView();
  };

  /* ----- remembered views -----
     Each camera stays where it was left: its angle and its zoom, through a change of camera, a restart, the editor
     and the next visit. The review views after parking are the exception: they always open fresh.
     The driver's seat also has three head positions, picked with buttons or 1 2 3: the window on the left, straight
     ahead, the window on the right. The far window, across the passenger seat, is shown a little closer. A head
     position keeps the driver's own adjustment, but only while the look stays within its zone: someone who has
     turned right round by dragging has forgotten the buttons, and that look is not what the button should bring back. */
  const HEADS = ['L', 'C', 'R'], HEAD_ZONE = 0.6;
  const num = (v, lo, hi, d) => Number.isFinite(v) ? U.clamp(v, lo, hi) : d;
  const pose = (p) => p && typeof p === 'object' && Number.isFinite(p.yaw) ? { yaw: num(p.yaw, -2.75, 2.75, 0), pitch: num(p.pitch, -0.8, 0.55, 0), fov: num(p.fov, CABIN_MIN, CABIN_MAX, CABIN_FOV) } : null;
  function views() {                                       // the stored views, checked: they come back from storage
    const s = D.settings, v = s.views && typeof s.views === 'object' ? s.views : (s.views = {});
    for (const m of ['chase', 'drone', 'top']) {
      const o = v[m] && typeof v[m] === 'object' ? v[m] : (v[m] = {});
      o.yaw = Number.isFinite(o.yaw) ? U.wrapPi(o.yaw) : 0; o.pitch = num(o.pitch, 0.12, 1.555, null); o.dist = num(o.dist, 0.45, 3.2, 1);
    }
    const c = v.cabin && typeof v.cabin === 'object' ? v.cabin : (v.cabin = {});
    Object.assign(c, pose(c) || { yaw: 0, pitch: 0, fov: CABIN_FOV });
    if (!HEADS.includes(c.head)) c.head = 'C';
    c.poses = c.poses && typeof c.poses === 'object' ? c.poses : {};
    for (const k of HEADS) c.poses[k] = pose(c.poses[k]);
    return v;
  }
  // where a head position looks before anyone has touched it
  function headPose(k) {
    if (k === 'C') return { yaw: 0, pitch: 0, fov: CABIN_FOV };
    const sd = k === 'L' ? 1 : -1, near = (k === 'L') === (S.car.cockpit.hand < 0);      // yaw turns to the left; the driver sits on the `hand` side
    return near ? { yaw: sd * 1.18, pitch: -0.07, fov: CABIN_FOV } : { yaw: sd * 1.3, pitch: -0.05, fov: 56 };
  }
  const inZone = (k, yaw) => Math.abs(yaw - headPose(k).yaw) <= HEAD_ZONE;
  function loadView() {
    settle();
    const v = views(), c = v.cabin, m = D.settings.cam, o = m === 'cabin' || !v[m] ? v.chase : v[m], hand = S.car.cockpit.hand;
    // the steering wheel changed sides since: the near window and the far one swap, and so does what was kept for them
    if (c.hand !== hand) {
      if (c.hand === -hand) {
        const flip = (p) => p && { yaw: -p.yaw, pitch: p.pitch, fov: p.fov };
        [c.poses.L, c.poses.R] = [flip(c.poses.R), flip(c.poses.L)]; c.yaw = -c.yaw; c.head = { L: 'R', R: 'L', C: 'C' }[c.head];
      }
      c.hand = hand;
    }
    D.turn = null;
    D.lookYaw = c.yaw; D.lookPitch = c.pitch; D.lookFov = c.fov; D.head = c.head;
    D.camYaw = o.yaw; D.camPitch = o.pitch; D.camDist = o.dist;
  }
  let saveT = 0;
  function storeView() {
    if (!S || D.review) return;
    const v = views(), m = D.settings.cam;
    if (m === 'cabin') Object.assign(v.cabin, { yaw: D.lookYaw, pitch: D.lookPitch, fov: D.lookFov, head: D.head });
    else if (v[m]) Object.assign(v[m], { yaw: D.camYaw, pitch: D.camPitch, dist: D.camDist });
    clearTimeout(saveT); saveT = setTimeout(() => TS.saveSettings && TS.saveSettings(), 400);
  }
  // a head still turning when the camera changes or the drive ends is put where it was going
  function settle() {
    const t = D.turn; if (!t) return;
    D.turn = null; D.lookYaw = t.yaw; D.lookPitch = t.pitch; D.lookFov = t.fov; storeView();
  }
  D.lookHead = (k) => {
    if (!D.active || !S || !cabinOn() || !HEADS.includes(k)) return;
    const c = views().cabin;
    // keep what was done in the head position being left, unless the look has wandered out of it (or is still on its way)
    if (!D.turn && inZone(D.head, D.lookYaw)) c.poses[D.head] = { yaw: D.lookYaw, pitch: D.lookPitch, fov: D.lookFov };
    D.head = k; D.turn = c.poses[k] || headPose(k);
    storeView();
  };
  /* double-click: the camera goes back to how it started; in the driver's seat, the head position does */
  D.resetCam = () => {
    if (!S) return;
    D.turn = null;
    if (cabinOn()) { const p = headPose(D.head); views().cabin.poses[D.head] = null; D.lookYaw = p.yaw; D.lookPitch = p.pitch; D.lookFov = p.fov; }
    else { D.camYaw = 0; D.camPitch = null; D.camDist = 1; }
    storeView();
  };
  // the head buttons show while you sit in the seat; the one lit is the position you are looking from
  let headUi = '';
  function syncHead() {
    const on = cabinOn() && !S.done, lit = on && (D.turn || inZone(D.head, D.lookYaw)) ? D.head : '', key = on + lit;
    if (key === headUi) return; headUi = key;
    dom.ui.classList.toggle('cabin', on);
    for (const b of dom.look.children) b.setAttribute('aria-pressed', String(b.dataset.h === lit));
  }
  function camBase() {
    const m = D.settings.cam, sc = S.sp.L / 4.6;
    if (S.done && D.review) {
      const span = Math.max(S.T.l, S.sp.L) + 1.5;
      return D.review === 'top' ? { yaw: S.T.h + Math.PI, pitch: 1.545, dist: span * 2.7, ty: 0, rate: 4 } : { yaw: S.T.h + Math.PI + 0.75, pitch: 0.36, dist: span * 1.55, ty: 0.7, rate: 4 };
    }
    if (m === 'chase') return { yaw: S.h + Math.PI, pitch: 0.4, dist: 10.5 * U.lerp(1, sc, 0.6), ty: 1.0, rate: 3.2 };
    if (m === 'drone') return { yaw: Math.PI / 2, pitch: 0.92, dist: 25, ty: 0.5, rate: 6 };
    return { yaw: Math.PI / 2, pitch: 1.553, dist: 30, ty: 0, rate: 6 };
  }
  /* driver's seat: the camera sits at the eye point and turns with the car; the lens is wider and focuses much closer */
  const _eye = new THREE.Vector3(), _eyeL = new THREE.Vector3();
  function lens(cabin) {
    const c = W().camera, fov = cabin ? cabinFov(D.lookFov) : 36, near = cabin ? 0.07 : 0.3;
    if (c.fov !== fov || c.near !== near) { c.fov = fov; c.near = near; c.updateProjectionMatrix(); }
  }
  function cam(dt, snap) {
    const cabin = cabinOn();
    if (cabin && D.turn) {                               // turning the head to one of its positions
      const t = D.turn, k = snap ? 1 : Math.min(1, dt * 9);
      D.lookYaw += (t.yaw - D.lookYaw) * k; D.lookPitch += (t.pitch - D.lookPitch) * k; D.lookFov += (t.fov - D.lookFov) * k;
      if (Math.abs(t.yaw - D.lookYaw) + Math.abs(t.pitch - D.lookPitch) < 0.002 && Math.abs(t.fov - D.lookFov) < 0.1) {
        D.lookYaw = t.yaw; D.lookPitch = t.pitch; D.lookFov = cabinFov(t.fov); D.turn = null; storeView();
      }
    }
    lens(cabin);
    syncHead();
    if (cabin) {
      const c = W().camera, e = S.car.cockpit.eye, r = W().rig;
      const back = D.keys.KeyB ? 1 : 0; S.lookBack += (back - S.lookBack) * (snap ? 1 : Math.min(1, dt * 7));
      // turning right round means leaning: in towards the gap between the seats, or forward to see past the door pillar
      const hand = S.car.cockpit.hand, yaw = D.lookYaw * (1 - S.lookBack) + 2.5 * hand * S.lookBack;
      const lean = U.clamp((Math.abs(yaw) - 1.1) / 1.1, 0, 1), k = lean * lean * (3 - 2 * lean), inward = yaw * hand > 0;
      S.car.group.updateMatrixWorld(); _eye.set(e[0] + 0.1 * k, e[1] + S.pitch * 0.4 - 0.02 * k, e[2] + hand * (inward ? -0.25 : 0.04) * k); S.car.group.localToWorld(_eye);
      c.position.copy(_eye);
      _eul.set(D.lookPitch * (1 - S.lookBack) - 0.03, -Math.PI / 2 + yaw, 0, 'YXZ');      // the look, in the car's own frame, so it tilts with the car on a slope
      c.quaternion.copy(S.car.group.quaternion).multiply(_qt.setFromEuler(_eul));
      r.tx = S.x; r.tz = S.z; r.pitch = 0.1;                 // keeps the wet-ground mirror on and the shadows centred
      W().setShadowFocus(S.x, S.z);
      Gd.occlude(null);
      return;
    }
    const r = W().rig, b = camBase(), k = snap ? 1 : Math.min(1, dt * 9);
    const gy = S.done && D.review ? S.T.y : (S.vy || 0);
    r.tx += (S.x - r.tx) * k; r.tz += (S.z - r.tz) * k; r.ty += (b.ty + gy - r.ty) * k;
    r.yaw += U.wrapPi(b.yaw + D.camYaw - r.yaw) * (snap ? 1 : Math.min(1, dt * b.rate));
    r.pitch += ((D.camPitch == null ? b.pitch : D.camPitch) - r.pitch) * k;
    r.dist += (b.dist * D.camDist - r.dist) * k;
    W().applyRig();
    W().setShadowFocus(S.x, S.z);
    _tgt.set(S.x, (S.vy || 0) + 0.9, S.z);
    Gd.occlude(W().camera.position, _tgt);                 // walls and upper floors in the way step aside
  }
  const _eul = new THREE.Euler(), _qt = new THREE.Quaternion(), _tgt = new THREE.Vector3();
  function snapCam() { cam(0, true); }

  /* ----- reversing camera + mirrors (render targets drawn as mirrored insets) ----- */
  // a picture behind wet glass: used for the inset views and for the mirrors you see from the driver's seat
  function glassMat(tex, aspect, seed, depthTest) {
    return new THREE.ShaderMaterial({
      depthTest: !!depthTest,
      uniforms: { map: { value: tex }, uWet: { value: 0 }, uTime: { value: 0 }, uAspect: { value: aspect }, uSeed: { value: seed } },
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D map; uniform float uWet; uniform float uTime; uniform float uAspect; uniform float uSeed; varying vec2 vUv;
        float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
        vec4 drops(vec2 uv, float scale, float keep, float slide){
          vec2 g = uv * scale, id = floor(g), f = fract(g) - 0.5; float r0 = h1(id);
          if (r0 > keep) return vec4(0.0);
          vec2 c = (vec2(h1(id + 1.3), h1(id + 4.7)) - 0.5) * 0.5;
          c.y += step(r0, keep * slide) * (0.3 - 0.6 * fract(uTime * (0.04 + 0.07 * h1(id + 9.1)) + r0 * 9.0));
          vec2 d = f - c; d.y *= 0.82;
          float rad = 0.1 + 0.17 * h1(id + 2.2), len = length(d), m = smoothstep(rad, rad * 0.5, len);
          float glint = m * smoothstep(0.5, 0.95, dot(d / (len + 1e-4), vec2(-0.6, 0.8))) * smoothstep(rad * 0.25, rad * 0.7, len);   // light catching the upper edge of the bead
          return vec4(-d * m * 1.5 / scale, m, glint);
        }
        void main(){
          vec2 p = vec2(vUv.x * uAspect, vUv.y);
          vec4 a = drops(p, 7.0, 0.5, 0.3) + drops(p + 5.3, 13.0, 0.55, 0.15) + drops(p + 9.1, 24.0, 0.5, 0.0);
          a.z = min(a.z, 1.0);
          vec2 uv = vUv + a.xy * uWet; float b = 0.0065 * uWet * (1.0 - a.z);
          vec3 c = texture2D(map, uv).rgb * 0.34 + (texture2D(map, uv + vec2(b, 0.0)).rgb + texture2D(map, uv - vec2(b, 0.0)).rgb + texture2D(map, uv + vec2(0.0, b * uAspect)).rgb + texture2D(map, uv - vec2(0.0, b * uAspect)).rgb) * 0.165;
          c = mix(c, vec3(0.16, 0.175, 0.19), 0.07 * uWet * (1.0 - a.z)) * (1.0 + 0.45 * a.z * uWet) + vec3(0.42, 0.45, 0.48) * min(a.w, 1.0) * uWet;   // light values are linear here: a little mist goes a long way
          gl_FragColor = vec4(c, 1.0);
          #include <encodings_fragment>
        }`
    });
  }
  function ensureAux() {
    const car = S.car, sp = S.sp;
    if (!aux) {
      aux = { scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1), views: {} };
      const mk = (name, w, h, fov) => {
        const rt = new THREE.WebGLRenderTarget(w, h);
        rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
        const c = new THREE.PerspectiveCamera(fov, w / h, 0.12, 500); c.rotation.order = 'YXZ'; c.layers.enable(2); if (name === 'rear') c.layers.enable(1);
        const g = new THREE.PlaneGeometry(1, 1), uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));          // mirror image, like the real thing
        // In the rain the glass mists over and beads with water: each drop is a small clear lens that bends the picture,
        // and a few of them trickle down. Dry, this is a plain picture.
        const q = new THREE.Mesh(g, glassMat(rt.texture, w / h, name === 'rear' ? 3.1 : name === 'L' ? 11.7 : 23.9, false));
        aux.scene.add(q);
        aux.views[name] = { rt, cam: c, quad: q, w, h };
      };
      const hi = W().lowSpec || TS.lowDetail ? 0.6 : 1;
      mk('rear', Math.round(640 * hi), Math.round(400 * hi), 62); mk('L', Math.round(320 * hi), Math.round(192 * hi), 24); mk('R', Math.round(320 * hi), Math.round(192 * hi), 24);
      mk('C', Math.round(448 * hi), Math.round(130 * hi), 19);
      aux.bars = new THREE.Group();
      // the same pictures as real glass: on the door mirrors and the interior mirror, where the driver sees them
      // each glass lies in its own X-Y plane and faces -Z, with the picture running along +X: the frame mirrorCam() works in
      const disc = new THREE.CircleGeometry(1, 28); disc.rotateY(Math.PI);
      const slab = new THREE.PlaneGeometry(2, 2); slab.rotateY(Math.PI);
      for (const g of [disc, slab]) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); }
      aux.glass = {
        L: new THREE.Mesh(disc, glassMat(aux.views.L.rt.texture, 320 / 192, 11.7, true)), R: new THREE.Mesh(disc, glassMat(aux.views.R.rt.texture, 320 / 192, 23.9, true)),
        C: new THREE.Mesh(slab, glassMat(aux.views.C.rt.texture, 448 / 130, 5.5, true))
      };
      aux.ray = new THREE.Raycaster();
    }
    // (re)attach to the current car
    const V = aux.views, S2 = car.shape;
    car.group.add(V.rear.cam); car.chassis.add(V.L.cam, V.R.cam, V.C.cam);
    const cm = car.cockpit.mirror, hand = car.cockpit.hand;
    // the three mirrors: where the glass is, how big, and where it points when nobody has touched it
    aux.mir = { C: { c: new THREE.Vector3(cm[0], cm[1], cm[2]), a: 0.1, b: 0.029, yaw: 0, pitch: -0.05, wide: 1.4 } };
    for (const [k, sd] of [['L', -1], ['R', 1]]) { const g = TS.Cars.mirrorGlass(sp, S2, hand, sd); aux.mir[k] = { c: new THREE.Vector3(g.c[0], g.c[1], g.c[2]), a: g.a, b: g.b, yaw: sd * 0.085, pitch: -0.13 }; }
    for (const k in aux.mir) { const m = aux.mir[k], gl = aux.glass[k]; m.n = new THREE.Vector3(); m.vr = new THREE.Vector3(); m.vu = new THREE.Vector3(); car.chassis.add(gl); gl.position.copy(m.c); gl.scale.set(m.a, m.b, 1); gl.rotation.set(0, 0, 0); gl.visible = false; }
    V.rear.cam.position.set(-sp.L / 2 - 0.03, S2.ybR + 0.32, 0);
    car.cabin.screenCam.material.map = V.rear.rt.texture; car.cabin.screenCam.material.color.setHex(0xffffff); car.cabin.screenCam.material.needsUpdate = true;
    aimAux();
    // fixed distance bars for the rear camera
    while (aux.bars.children.length) { const c = aux.bars.children.pop(); c.geometry.dispose(); c.material.dispose(); }
    for (const [d, col] of [[0.4, 0xff3b30], [1.0, 0xf5c518], [2.0, 0x3ddc84]]) {
      const g = new THREE.PlaneGeometry(0.07, sp.W + 0.2); g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: TS.C(col), transparent: true, opacity: 0.9, depthTest: false }));
      m.position.set(-sp.L / 2 - d, 0.02, 0); m.layers.set(1); m.renderOrder = 9; aux.bars.add(m);
    }
    car.group.add(aux.bars); aux.bars.visible = true;
  }
  // where each inset looks: a fixed base aim plus the driver's own adjustment
  const AIM = { L: ['mLy', 'mLp'], R: ['mRy', 'mRp'], C: ['mCy', 'mCp'] };
  function aimAux() {
    if (!aux) return;
    const s = D.settings, V = aux.views, n = (k, lo, hi, d) => (s[k] = Number.isFinite(s[k]) ? U.clamp(s[k], lo, hi) : d);
    n('mLp', -0.6, 0.3, 0); n('mLy', -0.5, 0.5, 0); n('mRp', -0.6, 0.3, 0); n('mRy', -0.5, 0.5, 0); n('mCp', -0.3, 0.3, 0); n('mCy', -0.45, 0.45, 0);
    V.rear.cam.rotation.set(-0.52 + n('rTilt', -0.45, 0.4, 0), Math.PI / 2, 0);
    const f = 24, e = S.car.cockpit.eye;          // f: how much a door mirror takes in, top to bottom, in degrees
    /* A mirror is a pane fixed to the car that only tilts. Its setting is the direction the driver sees at its centre;
       the glass is then turned to bisect that direction and the line to the driver's eyes, as you would set it by hand. */
    for (const k in aux.mir) {
      const m = aux.mir[k], gl = aux.glass[k];
      _v1.set(0, 0, -1).applyEuler(_eu.set(m.pitch + s[AIM[k][1]], Math.PI / 2 + m.yaw + s[AIM[k][0]], 0, 'YXZ'));
      m.n.set(e[0], e[1], e[2]).sub(m.c).normalize().add(_v1).normalize();
      m.vu.set(0, 1, 0).addScaledVector(m.n, -m.n.y).normalize(); _v1.copy(m.n).negate(); m.vr.crossVectors(m.vu, _v1);
      gl.quaternion.setFromRotationMatrix(_m4.makeBasis(m.vr, m.vu, _v1));
      // door mirrors are convex, so they take in more than a flat pane of that size would: `wide` is by how much
      const d0 = _v1.set(e[0], e[1], e[2]).sub(m.c).dot(m.n);
      if (k !== 'C') m.wide = Math.max(1, Math.tan(U.rad(f) / 2) * d0 / m.b);
      m.fov = U.deg(2 * Math.atan(m.wide * m.b / d0));
    }
  }
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _eu = new THREE.Euler(), _m4 = new THREE.Matrix4();
  /* What the driver sees in a mirror is the world seen from where their eyes would be behind the glass, through the
     glass as a window. `eye` is in the car's own frame; it moves when the driver leans, the glass does not.        */
  function mirrorCam(k, eye) {
    const m = aux.mir[k], c = aux.views[k].cam;
    // a convex glass shows what a flat one would to eyes that much closer, so bring the eyes in along their own line
    _v1.copy(eye).sub(m.c).multiplyScalar(1 / m.wide); const d = _v1.dot(m.n);
    if (d < 0.01) return false;                                        // looking at the back of it
    c.position.copy(m.c).add(_v1).addScaledVector(m.n, -2 * d); c.quaternion.copy(aux.glass[k].quaternion);
    _v2.copy(m.c).sub(c.position); const ox = _v2.dot(m.vr), oy = _v2.dot(m.vu), a = m.a, b = m.b;
    c.projectionMatrix.makePerspective(ox - a, ox + a, oy + b, oy - b, d, 500); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    return true;
  }
  // dragging an inset moves its picture with the pointer (the image is mirrored, so yaw runs the other way)
  D.aimView = (k, dx, dy, hpx) => {
    const s = D.settings, v = aux && aux.views[k]; if (!v) return;
    const per = U.rad(aux.mir[k] ? aux.mir[k].fov : v.cam.fov) / Math.max(40, hpx);
    if (k === 'rear') s.rTilt += dy * per; else { s[AIM[k][0]] -= dx * per; s[AIM[k][1]] += dy * per; }
    aimAux();
  };
  /* from the driver's seat: which mirror, if any, is under the pointer */
  D.pickMirror = (cx, cy) => {
    if (!D.active || !S || !aux || !cabinOn()) return null;
    const rect = W().renderer.domElement.getBoundingClientRect();
    aux.ray.setFromCamera({ x: (cx - rect.left) / rect.width * 2 - 1, y: -((cy - rect.top) / rect.height) * 2 + 1 }, W().camera);
    for (const k of ['C', 'L', 'R']) { const m = aux.glass[k]; if (m.visible && aux.ray.intersectObject(m, false).length) return k; }
    return null;
  };
  D.resetView = (k) => {
    const s = D.settings; if (!aux) return;
    if (k === 'rear') s.rTilt = 0; else { s[AIM[k][0]] = 0; s[AIM[k][1]] = 0; }
    aimAux(); toast(_(k === 'rear' ? 'Rear camera reset' : 'Mirror reset'));
  };

  /* On a phone or tablet the mirrors take the top corners and the reversing camera opens between them. Upright, it is
     as big as the room allows: no wider than the gap between the mirrors, and short enough that it and the bay
     read-out under it stay clear of the controls lower down; where the gap is too narrow for the read-out, the
     read-out drops below the mirrors. On its side, the two sit next to each other along the top instead. */
  function touchFit(vw, vh, mw, mh, showM, rearOn, now) {
    const cs = getComputedStyle(document.documentElement), px = (k) => parseFloat(cs.getPropertyValue(k)) || 0;
    const bar = dom.bar.getBoundingClientRect(), side = bar.height > bar.width;      // on a phone on its side the top bar is a column down the left
    const top = side ? 8 : Math.round(bar.bottom) + 8, lx = Math.round(10 + (side ? bar.right : px('--sal'))), rx = Math.round(vw - mw - 10 - px('--sar'));
    const rect = (e) => e.getBoundingClientRect(), col = dom.rightCol, alH = dom.align.offsetHeight;
    if (vw > vh) {
      // On its side the screen has little height: the camera and the bay read-out sit side by side in a strip along
      // the top, between the mirrors, and keep out of the middle of the picture. The camera gives way to the read-out.
      const l = showM ? lx + mw + 8 : lx, r = showM ? rx - 8 : Math.round(vw - 10 - px('--sar'));
      const alW = alH ? Math.max(0, Math.min(220, r - l - (rearOn ? 140 + 8 : 0))) : 0;
      let h = Math.min(130, Math.round(vh * 0.3)), w = Math.round(h * 1.6);
      const room = r - l - (alW ? alW + 8 : 0);
      if (w > room) { w = Math.max(96, room); h = Math.round(w / 1.6); }
      const x0 = Math.round((l + r - (rearOn ? w + (alW ? 8 : 0) : 0) - alW) / 2);
      col.classList.add('row'); col.classList.toggle('cam', rearOn); col.style.setProperty('--slotw', alW + 'px');
      col.style.top = top + 'px'; col.style.left = x0 + 'px'; col.style.right = 'auto';
      dom.camSlot.style.cssText = `width:${w}px;height:${h}px`; dom.align.style.marginTop = '';
      return { t: now, key: vw + 'x' + vh + showM + rearOn, top, lx, rx, cx: x0 + w / 2, w, h };
    }
    col.classList.remove('row');
    const cx = vw / 2, half = vw / 2 - 10;
    const span = Math.floor(2 * (showM ? Math.min(half, cx - lx - mw - 8, rx - cx - 8) : half));
    const alW = Math.min(220, span < 170 ? 2 * half : span), alTop0 = showM && span < 170 ? top + mh + 8 : 0;
    const below = [dom.gearPanel, dom.tWheel, dom.sens, dom.speedo, dom.tBrake, dom.tGas].map(rect).filter((q) => q.width && q.top > top);
    const floor = (w) => { let b = vh; for (const q of below) if (q.left < cx + w / 2 && q.right > cx - w / 2) b = Math.min(b, q.top); return b - 8; };
    let w = Math.min(300, span);
    for (let i = 0; i < 20 && w > 96; i++, w *= 0.94) {
      const h = rearOn ? w / 1.6 : 0, alTop = Math.max(alTop0, top + (h ? h + 8 : 0));
      if (top + h <= floor(w) && (!alH || alTop + alH <= floor(alW))) break;
    }
    w = Math.round(w); const h = Math.round(w / 1.6), alTop = Math.max(alTop0, top + (rearOn ? h + 8 : 0));
    col.classList.toggle('cam', rearOn); col.style.setProperty('--slotw', alW + 'px');
    col.style.top = top + 'px'; col.style.left = '0px'; col.style.right = '0px';
    dom.camSlot.style.cssText = `width:${w}px;height:${h}px`;
    dom.align.style.marginTop = (alTop - top - (rearOn ? h + 8 : 0)) + 'px';
    return { t: now, key: vw + 'x' + vh + showM + rearOn, top, lx, rx, cx, w, h };
  }

  D.renderAux = () => {
    if (!D.active || !S) return;
    const R = W().renderer, vw = W().vw, vh = W().vh, V = aux.views;
    const cabin = cabinOn();
    const showRear = S.gear === 'R' && !S.done, showM = D.settings.mirrors && !S.done;
    const touch = document.body.classList.contains('touch'), compact = touch || vw < 760 || vh < 560;
    const rw = Math.round(Math.min(compact ? 210 : 340, vw * 0.5)), rh = Math.round(rw * 0.625);
    const mw = touch ? (vw >= 700 ? 140 : 104) : compact ? 104 : 190, mh = Math.round(mw * 192 / 320), top = 68;
    const rearOn = showRear && (!cabin || showM);      // from the driver's seat the camera is on the car's own display, unless the insets are switched on
    let lay;
    if (touch) {
      // the layout round the controls moves as you drive (the bay read-out grows near the bay), so look now and then
      const now = performance.now();
      if (!aux.fit || now - aux.fit.t > 200 || aux.fit.key !== vw + 'x' + vh + showM + rearOn) aux.fit = touchFit(vw, vh, mw, mh, showM, rearOn, now);
      const f = aux.fit;
      lay = { rear: [Math.round(f.cx - f.w / 2), f.top, f.w, f.h, rearOn], L: [f.lx, f.top, mw, mh, showM], R: [f.rx, f.top, mw, mh, showM] };
    } else lay = { rear: [Math.round((vw - rw) / 2), top, rw, rh, rearOn], L: [12, top, mw, mh, showM], R: [vw - mw - 12, top, mw, mh, showM] };
    let any = false;
    // every picture here is the whole scene drawn again, so when they take turns (Settings) only one of them is refreshed each frame, in turn
    const slow = !!TS.auxTurns, pick = slow ? (aux.turn = (aux.turn || 0) + 1) % Math.max(1, aux.need || 1) : -1; let ri = 0;
    for (const k in aux.glass) aux.glass[k].visible = false;          // a mirror must not be drawn into its own picture
    S.car.cabin.screenCam.visible = false; S.car.cabin.screenUI.visible = !showRear;
    for (const k in V) {
      const v = V[k], l = lay[k] || [0, 0, 0, 0, false], inCar = cabin && (k !== 'rear' || showRear);
      v.quad.visible = l[4];
      const el = k === 'rear' ? dom.pipRear : k === 'L' ? dom.pipL : k === 'R' ? dom.pipR : null;
      if (el && el.hidden === l[4]) el.hidden = !l[4];
      if (!l[4] && !inCar) continue;
      if (l[4]) {
        any = true;
        el.style.cssText = `left:${l[0]}px;top:${l[1]}px;width:${l[2]}px;height:${l[3]}px`;
        v.quad.position.set(l[0] + l[2] / 2, vh - l[1] - l[3] / 2, 0); v.quad.scale.set(l[2], l[3], 1);
        v.quad.material.uniforms.uWet.value = W().wetU.uRain.value; v.quad.material.uniforms.uTime.value = W().wetU.uTime.value;
      }
      // the driver's eyes: the camera itself when you are sitting in the seat, the usual seating position otherwise
      if (aux.mir[k]) { if (cabin) S.car.chassis.worldToLocal(_eyeL.copy(W().camera.position)); else _eyeL.fromArray(S.car.cockpit.eye); if (!mirrorCam(k, _eyeL)) continue; }
      if (slow && ri++ !== pick && v.drawn) continue;
      v.drawn = true;
      W().wetU.uReflOn.value = 0;
      R.setRenderTarget(v.rt); R.render(W().scene, v.cam);
    }
    aux.need = ri;
    S.car.cabin.screenCam.visible = showRear;          // the dashboard display switches to the camera in reverse
    if (cabin) for (const k in aux.glass) {
      const m = aux.glass[k]; m.visible = true;
      m.material.uniforms.uWet.value = k === 'C' ? 0 : W().wetU.uRain.value; m.material.uniforms.uTime.value = W().wetU.uTime.value;   // the interior mirror stays dry
    }
    R.setRenderTarget(null);
    if (!any) return;
    aux.cam.right = vw; aux.cam.top = vh; aux.cam.updateProjectionMatrix();
    R.setViewport(0, 0, vw, vh);
    R.autoClear = false; R.clearDepth(); R.render(aux.scene, aux.cam); R.autoClear = true;
  };

  /* ----- predicted path ribbons ----- */
  const GN = 26, GV = (GN + 1) * 4;                 // steps along a ribbon; vertices in the pair of ribbons at one end of the car
  function ensureGuide() {
    if (guide) { guide.mesh.visible = true; return; }
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(GV * 2 * 3), col = new Float32Array(GV * 2 * 4), idx = [];
    for (let s = 0; s < 4; s++) for (let i = 0; i < GN; i++) { const a = s * (GN + 1) * 2 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    mesh.frustumCulled = false; mesh.renderOrder = 4;
    W().scene.add(mesh);
    guide = { mesh, pos, col, geo };
  }
  // the way the car is about to go, and unless switched off, the other end's path too, fainter: how the wheels are turned shows best at the front
  function updateGuide() {
    const rev = S.gear === 'R', both = D.settings.guideBoth;
    guide.mesh.layers.set(D.settings.guides ? 0 : 1);
    guide.mesh.visible = !S.done && S.gear !== 'P';
    ribbons(0, rev, 0.9);
    if (both) ribbons(1, !rev, 0.5);
    guide.geo.setDrawRange(0, GN * 12 * (both ? 2 : 1));
    guide.geo.attributes.position.needsUpdate = true; guide.geo.attributes.color.needsUpdate = true;
  }
  function ribbons(slot, rev, alpha) {
    const sp = S.sp, step = rev ? -0.22 : 0.22, k = Math.tan(S.steer) / sp.wb;
    let h = S.h, rx = S.x + Math.cos(h) * sp.xR, rz = S.z + Math.sin(h) * sp.xR;
    const lx = rev ? -sp.L / 2 : sp.L / 2, hw = sp.W / 2, wd = 0.075, c = [1, 0.82, 0.1];
    for (let i = 0; i <= GN; i++) {
      const cx = rx - Math.cos(h) * sp.xR, cz = rz - Math.sin(h) * sp.xR;
      const fade = Math.pow(1 - i / GN, 1.3) * alpha;
      for (let s = 0; s < 2; s++) {
        const sg = s ? 1 : -1, o = slot * GV + s * (GN + 1) * 2 + i * 2;
        const a = U.toWorld(cx, cz, h, lx, sg * hw), b = U.toWorld(cx, cz, h, lx, sg * (hw - wd));
        guide.pos.set([a[0], Gd.at(a[0], a[1]) + 0.022, a[1], b[0], Gd.at(b[0], b[1]) + 0.022, b[1]], o * 3);
        guide.col.set([c[0], c[1], c[2], fade, c[0], c[1], c[2], fade], o * 4);
      }
      const dh = step * k, hm = h + dh / 2; rx += Math.cos(hm) * step; rz += Math.sin(hm) * step; h += dh;
    }
  }

  /* ================= HUD ================= */
  function cacheDom() {
    if (dom) return;
    dom = {};
    for (const id of ['hTime', 'hMoves', 'hHits', 'hSpeed', 'steerDeg', 'wheelRot', 'pGas', 'pBrk', 'gearSel', 'sensNear', 'align', 'aAng', 'aLat', 'aDep', 'aAngV', 'aLatV', 'aDepV',
      'aState', 'toast', 'pipRear', 'pipL', 'pipR', 'flash', 'result', 'sensSvg', 'tWheelRot', 'alignDist', 'rightCol', 'camSlot', 'bar', 'gearPanel', 'tWheel', 'sens', 'speedo', 'tBrake', 'tGas', 'ui', 'look']) dom[id] = document.getElementById(id);
    dom.gears = {}; dom.gearSel.querySelectorAll('[data-g]').forEach(e => { dom.gears[e.dataset.g] = e; });
    // the insets are adjustable: drag to aim, double-click to reset
    let saveT = 0; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => TS.saveSettings && TS.saveSettings(), 300); };
    for (const [k, pip] of [['rear', dom.pipRear], ['L', dom.pipL], ['R', dom.pipR]]) {
      let pd = null;
      pip.addEventListener('pointerdown', (e) => { pip.setPointerCapture(e.pointerId); pd = { x: e.clientX, y: e.clientY, id: e.pointerId }; pip.classList.add('aim'); e.preventDefault(); });
      pip.addEventListener('pointermove', (e) => { if (!pd || pd.id !== e.pointerId) return; D.aimView(k, e.clientX - pd.x, e.clientY - pd.y, pip.clientHeight); pd.x = e.clientX; pd.y = e.clientY; });
      const end = () => { if (!pd) return; pd = null; pip.classList.remove('aim'); save(); };
      pip.addEventListener('pointerup', end); pip.addEventListener('pointercancel', end);
      pip.addEventListener('dblclick', () => { D.resetView(k); save(); });
    }
    // sensor graphic: 8 zones × 3 bars around a car outline
    const svg = dom.sensSvg, NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); svg.appendChild(e); return e; };
    mk('rect', { x: 42, y: 42, width: 36, height: 76, rx: 10, class: 's-car' });
    mk('rect', { x: 47, y: 60, width: 26, height: 14, rx: 3, class: 's-glass' }); mk('rect', { x: 48, y: 94, width: 24, height: 9, rx: 3, class: 's-glass' });
    dom.bars = [];
    const zones = [[60, 42, -38, 0], [60, 42, 0, 0], [60, 42, 38, 0], [78, 80, 90, 1], [60, 118, 142, 0], [60, 118, 180, 0], [60, 118, 218, 0], [42, 80, 270, 1]];
    zones.forEach((z, zi) => {
      const arr = [];
      for (let k = 0; k < 3; k++) {
        const r = 9 + k * 9, a = (z[2] - 90) * Math.PI / 180, len = z[3] ? 46 - k * 2 : 15 + k * 5;
        const cx = z[0] + Math.cos(a) * r, cy = z[1] + Math.sin(a) * r, tx = -Math.sin(a) * len / 2, ty = Math.cos(a) * len / 2;
        const ox = z[3] ? 0 : Math.cos(a) * 0, oy = zi < 3 ? -2 : zi >= 4 && zi <= 6 ? 2 : 0;
        arr.push(mk('line', { x1: (cx - tx + ox).toFixed(1), y1: (cy - ty + oy).toFixed(1), x2: (cx + tx + ox).toFixed(1), y2: (cy + ty + oy).toFixed(1), class: 's-bar' }));
      }
      dom.bars.push(arr);
    });
    dom.barState = new Int8Array(8).fill(-1);
  }
  let toastT = 0;
  function toast(msg, kind) {
    if (!dom) return;
    dom.toast.textContent = msg || ''; dom.toast.dataset.kind = kind || ''; dom.toast.classList.toggle('on', !!msg); dom.toast.classList.remove('wait');
    clearTimeout(toastT); if (msg) toastT = setTimeout(() => dom.toast.classList.remove('on'), 2400);
  }
  D.toast = toast;
  function flash() { dom.flash.classList.remove('on'); void dom.flash.offsetWidth; dom.flash.classList.add('on'); }
  const fmtT = (t) => Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60).toFixed(1);
  D.fmtT = fmtT;
  const last = {};
  const set = (el, key, val) => { if (last[key] !== val) { last[key] = val; el.textContent = val; } };
  function hud(force) {
    if (force) for (const k in last) delete last[k];
    set(dom.hTime, 't', fmtT(S.t)); set(dom.hMoves, 'm', String(S.moves)); set(dom.hHits, 'h', String(S.hits + S.cones + S.kerbs));
    set(dom.hSpeed, 'v', String(Math.round(Math.abs(S.v) * 3.6)));
    const wheelDeg = S.steer / S.sp.lock * 540;
    dom.wheelRot.style.transform = 'rotate(' + wheelDeg.toFixed(1) + 'deg)';
    if (dom.tWheelRot) dom.tWheelRot.style.transform = 'rotate(' + wheelDeg.toFixed(1) + 'deg)';
    set(dom.steerDeg, 'sd', (wheelDeg > 0 ? _('R ') : wheelDeg < 0 ? _('L ') : '') + Math.abs(Math.round(wheelDeg)) + '°');
    dom.pGas.style.height = (S.thr * 100).toFixed(0) + '%'; dom.pBrk.style.height = (S.brk * 100).toFixed(0) + '%';
    if (last.g !== S.gear) { last.g = S.gear; for (const g in dom.gears) dom.gears[g].classList.toggle('on', g === S.gear); }
    // sensors
    for (let i = 0; i < 8; i++) {
      const d = S.zones[i], lvl = d < 0.35 ? 3 : d < 0.8 ? 2 : d < 1.5 ? 1 : 0;
      if (dom.barState[i] !== lvl) {
        dom.barState[i] = lvl;
        // far → outer bar only; closer → fills inward
        dom.bars[i][2].setAttribute('class', 's-bar' + (lvl >= 1 ? ' l' + lvl : ''));
        dom.bars[i][1].setAttribute('class', 's-bar' + (lvl >= 2 ? ' l' + lvl : ''));
        dom.bars[i][0].setAttribute('class', 's-bar' + (lvl >= 3 ? ' l3' : ''));
      }
    }
    set(dom.sensNear, 'n', S.near > 3 ? _('Clear') : S.near < 0.01 ? _('Touching') : Math.round(S.near * 100) + ' cm');
    dom.sensNear.dataset.lvl = S.near < 0.35 ? 3 : S.near < 0.8 ? 2 : S.near < 1.5 ? 1 : 0;
    // alignment
    const near = S.dist < 9;
    if (last.al !== near) { last.al = near; dom.align.classList.toggle('far', !near); }
    set(dom.alignDist, 'ad', _('{0} m to bay', S.dist.toFixed(1)));
    if (near) {
      const T = S.T, pa = U.clamp(S.ang / 20, -1, 1), pl = U.clamp(S.lat / (T.w / 2), -1, 1), pd = U.clamp(S.dep / (T.l / 2), -1, 1);
      dom.aAng.style.left = (50 + pa * 50) + '%'; dom.aLat.style.left = (50 + pl * 50) + '%'; dom.aDep.style.left = (50 + pd * 50) + '%';
      // Side and Depth only go green while the body is inside those lines as well as near the middle. Once the
      // car's middle is in the bay and the body crosses a line, the bar turns red and reads how far it is over,
      // since being centred no longer helps; further out, the plain distance to the middle says more
      const inBox = Math.abs(S.dep) < T.l / 2 && Math.abs(S.lat) < T.w / 2;
      const outW = inBox && S.ovW > 0.03, outL = inBox && S.ovL > 0.03, over = v => _('{0} cm over', Math.max(1, Math.round(v * 100)));
      dom.aAng.classList.toggle('ok', Math.abs(S.ang) < 1.5);
      dom.aLat.classList.toggle('ok', S.ovW <= 0.03 && Math.abs(S.lat) < 0.1); dom.aLat.classList.toggle('out', outW); dom.aLatV.classList.toggle('out', outW);
      dom.aDep.classList.toggle('ok', S.ovL <= 0.03 && Math.abs(S.dep) < 0.2); dom.aDep.classList.toggle('out', outL); dom.aDepV.classList.toggle('out', outL);
      set(dom.aAngV, 'aa', Math.abs(S.ang).toFixed(1) + '°');
      set(dom.aLatV, 'al2', outW ? over(S.ovW) : Math.round(Math.abs(S.lat) * 100) + ' cm');
      set(dom.aDepV, 'ad2', outL ? over(S.ovL) : Math.round(Math.abs(S.dep) * 100) + ' cm');
      const wrong = S.inBay && S.wrongWay;
      const st = wrong ? (S.done ? 'Parked the wrong way round' : 'Wrong way round: follow the arrow') : S.done ? (S.inBay ? 'Parked' : 'Parked outside the lines') : S.inBay ? (D.settings.autoPark && !D.replay ? 'Inside the lines. Stop and hold still to finish' : Math.abs(S.v) < 0.03 ? 'Inside the lines. Select P to finish' : 'Inside the lines. Stop, then select P') : 'Not fully inside the bay. P ends the attempt';
      set(dom.aState, 'as', _(st)); dom.aState.classList.toggle('in', S.inBay && !wrong); dom.aState.classList.toggle('out', wrong || (S.done && !S.inBay));
    }
  }

  /* ================= scoring ================= */
  function finish() {
    S.done = true; S.v = 0; A.tone(false); S.toneOn = false; A.engine(0, 0, false); toast('');
    D.setReview('top');
    const r = D.rescore();
    A.chime(r.score >= 80);           // the happy chime is for a clean park
    TS.onFinish && TS.onFinish(r);
  }
  /* work the result out from the final position; called again if the language changes while it is on show */
  /* Scoring, on round numbers.
     Grades: A+ from 95, A from 90, B from 80, C from 70, D from 60, E from 50; under 50, outside the bay, or facing against its arrow, is F (failed).
     Getting in the bay without touching anything is the test, the rest is finish: the small faults (angle, centring,
     depth, rolling back, moves, time) cost 20 at most between them, so a clean park never scores under 80, a B.
     Contact comes on top, by the damage it would do: a hit (car, wall, pillar, a mirror clipping anything) costs 30,
     so one hit is never a B; the kerb or a cone costs 15, so one can still make a B and two cannot.               */
  const SMALL = 20, HIT = 30, KERB = 15, CONE = 15;
  D.rescore = () => {
    const rows = [], pen = (label, detail, p) => { rows.push({ label, detail, p: Math.round(p) }); return Math.round(p); };
    let total = 0, left = SMALL;
    const small = (label, detail, p) => { const q = Math.min(Math.round(p), left); left -= q; total += pen(label, detail, q); };   // the 20 is shared out in this order
    const ok = S.inBay && !S.wrongWay;
    if (!S.inBay) total += pen('Bay', _('Not fully inside the lines'), 100);      // parked outside the bay: nothing to score
    else if (S.wrongWay) total += pen('Direction', _('Nose pointing against the arrow'), 100);      // nor the wrong way round, where the bay asks for one
    const a = Math.abs(S.ang), lat = Math.abs(S.lat) * 100, dep = Math.abs(S.dep) * 100;
    if (S.inBay) {                                   // how straight and central only means something once the car is in the bay
      small('Angle', _('{0}° off the bay line', a.toFixed(1)), U.clamp((a - 1) * 2, 0, 10));
      // centring and depth share 5: a point for every 5 cm past the first 5
      const c = Math.round(U.clamp((lat - 5) / 5, 0, 5));
      small('Centring', _('{0} cm off centre', lat.toFixed(0)), c);
      small('Depth', _('{0} cm from the middle', dep.toFixed(0)), U.clamp((dep - 5) / 5, 0, 5 - c));
    }
    if (S.rollbacks) small('Rolling back', _(S.rollbacks > 1 ? '{0} times' : '{0} time', S.rollbacks), S.rollbacks * 5);
    small('Moves', _(S.moves === 1 ? '{0} move (3 are free)' : '{0} moves (3 are free)', S.moves), U.clamp(S.moves - 3, 0, 5));
    small('Time', _('{0} (first minute is free)', fmtT(S.t)), U.clamp((S.t - 60) / 30, 0, 5));
    total += pen('Contacts', S.hits ? _(S.hits > 1 ? '{0} hits' : '{0} hit', S.hits) : _('None'), S.hits * HIT);
    if (S.kerbs) total += pen('Kerb', _(S.kerbs > 1 ? '{0} touches' : '{0} touch', S.kerbs), S.kerbs * KERB);
    if (S.cones) total += pen('Cones', _('{0} knocked over', S.cones), S.cones * CONE);
    const score = Math.max(0, 100 - total), touches = S.hits + S.cones + S.kerbs;
    const grade = !ok || score < 50 ? 'F' : score >= 95 ? 'A+' : score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'E';
    // F from contact is told plainly that it would not do in a real car park
    const danger = ok ? score < 50 : S.hits >= 2;
    const verdict = danger ? 'Dangerous parking. Book a few more lessons before you take a real car out.'
      : !S.inBay ? 'Not in the bay. Restart and try again.'
      : !ok ? 'In the bay, but the wrong way round. Restart and point the nose the way of the arrow.'
      : touches >= 2 ? 'Too many bumps. Slow down and keep an eye on the mirrors.'
      : S.hits ? 'In the bay, but you hit something. Any hit keeps you under B.'
      : touches ? (score >= 80 ? 'Good, apart from one slip. Without it this would score higher.' : 'One slip and a rough finish. Tidy both up to get back to B.')
      : score >= 95 ? 'Textbook. Nothing to fix.' : score >= 90 ? 'Clean park.' : 'Decent. Tidy up the biggest penalty below.';
    return (D.result = { score, grade, verdict, danger, rows, time: S.t, reversed: S.lastDir < 0, inBay: ok });
  };
  /* the cars were rebuilt under us (the steering wheel changed sides): pick up the new one and carry on */
  D.swapCar = () => { if (!D.active || !S) return; S.car = Scn.playerCar; ensureAux(); loadView(); placeCar(0); cam(0, true); };
  D.relabel = () => { if (D.active && S) hud(true); };

  /* ================= frame ================= */
  // one frame of the attempt itself: controls, car, contact, sensors and the finish. Returns the time step it used,
  // or -1 once a replay has run out of recording.
  function simFrame(dt) {
    const R = D.replay; let i = 0;
    // the frame's time step and controls: from the recording when watching, rounded and recorded when driving
    if (R) { i = R.i; const d = playFrame(); if (d < 0) { R.ended = true; A.engine(0, 0, false); A.tone(false); S.toneOn = false; toast(_('End of the recording')); return -1; } dt = d; }
    else { dt = recFrame(dt); if (S.rec) i = S.rec.dt.length - 1; }
    const n = 2; for (let k = 0; k < n; k++) step(dt / n);
    checkpoint(i);
    if (R) R.i++;
    sense();
    // in the bay the wrong way round: say so once, and again only after leaving it
    if (!S.inBay || !S.wrongWay) { if (S.dist > S.T.l / 2) S.wrongSaid = false; }
    else if (!S.wrongSaid) { S.wrongSaid = true; toast(_('Wrong way round. Turn the car so its nose points the way of the arrow'), 'bad'); }
    beeper(dt);
    // selecting P ends the attempt and scores it, wherever the car is: no carrying on afterwards, only a restart
    if (S.gear === 'P' && S.handP && S.started && Math.abs(S.v) < 0.03) { S.hold += dt; if (S.hold > 0.25) finish(); }
    else S.hold = 0;
    A.engine(S.thr, S.v, true);
    return dt;
  }
  /* Settings → Park automatically: once the car stands still inside the lines, the right way round, with the accelerator
     and the wheel left alone for a moment, P is selected for the driver. It goes through D.shift like a P pressed by
     hand, so a recording holds it as one. The brake may stay down: on a slope, or with creep on, it has to.        */
  const AUTO_SAY = 0.4, AUTO_PARK = 2;
  function autoPark(dt) {
    const a = S.auto || (S.auto = { t: 0, steer: 0, said: false });
    const rest = D.settings.autoPark && S.moves > 0 && S.inBay && !S.wrongWay && Math.abs(S.v) < 0.03 && S.thr < 0.02 && Math.abs(S.steer - a.steer) < 0.01;
    if (!rest) { a.t = 0; a.steer = S.steer; if (a.said) { a.said = false; toast(''); } return; }
    const was = a.t, tc = dom.toast.classList; a.t += dt;
    if (a.t > AUTO_SAY && !a.said) { a.said = true; toast(_('Inside the lines. Hold still: parking…'), 'ok'); tc.add('wait'); }
    // the message fills up like the Next button does, and stays for as long as that takes; another message in its place is left alone
    if (tc.contains('wait')) { tc.add('on'); dom.toast.style.setProperty('--fill', U.clamp((a.t - AUTO_SAY) / (AUTO_PARK - AUTO_SAY), 0, 1) * 100 + '%'); }
    if (was <= AUTO_PARK && a.t > AUTO_PARK) D.shift('P');
  }
  D.update = (dt) => {
    if (!D.active) return;
    const R = D.replay, paused = R && (R.paused || R.ended);
    if (!R && !S.done) { if (TS.Wheel) TS.Wheel.poll(S); autoPark(dt); }
    if (!S.done && !paused) { dt = simFrame(dt); if (dt < 0) return; }
    if (paused) dt = 0;                 // a paused replay holds everything still; the camera below still moves
    animCones(dt);
    placeCar(dt);
    updateGuide();
    const tv = S.T.it._v; if (tv) { tv.obj.userData.setState(S.inBay, performance.now() / 1000, S.inBay && S.wrongWay); tv.obj.userData.beacon.visible = !S.done || (S.inBay && S.wrongWay); }
    cam(dt);
    hud();
    { const n = W().shadowEvery; if (n === 1 || (n > 1 && (S.shT = (S.shT || 0) + 1) % n === 0)) W().dirtyShadow = true; }
  };

  D.key = (e, down) => {
    if (!down || e.repeat) return;
    switch (e.code) {
      case 'KeyC': D.nextCam(); break;
      case 'KeyG': D.settings.guides = !D.settings.guides; toast(_(D.settings.guides ? 'Path guides on' : 'Path guides off')); TS.syncToggles(); break;
      case 'KeyM': D.toggleMirrors(); break;
      case 'KeyK': D.toggleCreep(); break;
      case 'KeyE': D.cycleGear(1); break;
      case 'KeyQ': D.cycleGear(-1); break;
      case 'KeyP': D.shift('P'); break;
      case 'Digit1': case 'Numpad1': D.lookHead('L'); break;
      case 'Digit2': case 'Numpad2': D.lookHead('C'); break;
      case 'Digit3': case 'Numpad3': D.lookHead('R'); break;
      case 'KeyX': if (S && !S.done && !D.replay) { D.letGo(); if (Math.abs(S.steer) > 0.01) toast(_(Math.abs(S.v) > 0.12 ? 'Wheel released' : 'Wheel released: it unwinds as you roll')); } break;
    }
  };
})();
