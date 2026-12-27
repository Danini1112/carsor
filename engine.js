// Carsor — the cursor: driving and gestures. It only knows a transparent canvas, a pointer and a car.
import * as THREE from './three.module.min.js';
import { Stage, SE, CE, canvasTex } from './stage.js';
import { doorsAt, flashAt, popAt, flipAt, boxAt, ease, clamp } from './clips.js';
const { sin, cos, abs, min, max, PI, exp, hypot, atan2, sign, random, tanh } = Math;
const wrap = a => atan2(sin(a), cos(a)), mix = (a, b, t) => a + (b - a) * t;

export const TUNE = {
  follow: .05, maxTurn: 15, slipK: 95, slipC: 8.5, slipMax: .62,
  hold: .17, donutSpin: 8.6, shakeStrokes: 5, shakeLen: 55, shakeWithin: 950, boxAfter: 9,
};

export class Engine {
  constructor(canvas, { onEvent = () => {}, reduced = false } = {}) {
    this.canvas = canvas; this.on = onEvent; this.reduced = reduced; this.unit = 30; this.time = 0;
    const r = this.r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); r.setPixelRatio(min(devicePixelRatio || 1, 2));
    this.stage = new Stage(r); this.cam = new THREE.OrthographicCamera(0, 100, 0, -100, 1, 12000);
    const beam = canvasTex(256, 160, g => { const l = g.createLinearGradient(0, 0, 256, 0); l.addColorStop(0, 'rgba(255,214,120,.8)'); l.addColorStop(.4, 'rgba(255,222,140,.3)'); l.addColorStop(1, 'rgba(255,226,150,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(0, 62); g.quadraticCurveTo(160, 34, 256, 6); g.lineTo(256, 154); g.quadraticCurveTo(160, 126, 0, 98); g.fill(); });
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(.5, 0, 0), new THREE.MeshBasicMaterial({ map: beam, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); this.beam.renderOrder = -1; this.stage.scene.add(this.beam);
    // smoke: small puffs that swell, then shrink
    const pm = new THREE.MeshPhysicalMaterial({ color: '#f3f2f0', roughness: .9 }), pg = new THREE.SphereGeometry(1, 16, 12);
    this.puffs = Array.from({ length: 40 }, () => { const p = new THREE.Mesh(pg, pm); p.visible = false; p.userData = { t: 9 }; this.stage.scene.add(p); return p; });
    this.pi = 0; this.skids = []; this.last = {};
    this.N = { x: 400, z: 400 }; this.v = { x: 0, z: 0 }; this.th = -.4; this.slip = 0; this.slipV = 0; this.speed = 0;
    for (const k of ['roll', 'pitch', 'bounce']) this[k] = this[k + 'V'] = 0; this.steer = 0; this.spin = 0; this.rear = 0;
    this.mode = 'drive'; this.mt = 0; this.rev = 0; this.doorT = 9; this.flashT = 9; this.lag = 0; this.idle = 0; this.turn = 1; this.om = 0; this.hop = 1;
    this.pointer = null; this.auto = null; this.autoT = 0; this.shake = { dir: 0, x: 0, hits: [] };
  }
  size(w, h) { this.W = w; this.H = h; this.r.setSize(w, h, false); const c = this.cam; c.right = w; c.bottom = -h; c.position.set(0, SE * 4000, CE * 4000); c.lookAt(0, 0, 0); c.updateProjectionMatrix(); }
  ground(sx, sy) { return { x: sx, z: sy / SE }; }
  setCar(car) { if (this.car && this.car !== car) this.stage.scene.remove(this.car.root); this.car = car; this.hop = 0; }

  /* ---------- pointer and gestures ---------- */
  move(sx, sy, t) {
    const first = !this.pointer; this.pointer = this.ground(sx, sy); this.auto = null; if (first) this.lag = .5;
    if (this.mode !== 'case' || this.mt > 1.3) this.wake();
    // shake: enough back-and-forth strokes, long enough, in a short time
    const S = this.shake, dx = sx - S.x;
    if (S.dir === 0) { S.dir = sign(dx); S.x = sx; }
    else if (sign(dx) === S.dir) S.x = sx;
    else if (abs(dx) > TUNE.shakeLen) { if (abs(dx) > 700) S.hits = []; S.dir = -S.dir; S.x = sx; S.hits.push(t); S.hits = S.hits.filter(h => t - h < TUNE.shakeWithin); if (S.hits.length >= TUNE.shakeStrokes && this.mode === 'drive') { S.hits = []; this.flip(); } }
  }
  set(m) { this.mode = m; this.mt = 0; }
  wake() { this.idle = 0; if (this.mode === 'case') { this.set('uncase'); this.on('open'); } }
  tap() { this.wake(); this.flashT = 0; this.bounceV += 2; this.on('tap'); }
  honk() { this.wake(); this.flashT = 0; this.bounceV += 4; this.on('horn'); }
  openDoors() { this.wake(); this.doorT = 0; this.on('door'); }
  burn(k = 1) { this.wake(); this.rev = min(1.4, this.rev + k); }
  flip() { if (this.mode !== 'drive') return; this.idle = 0; this.set('flip'); this.on('flip'); }
  enterCase() { if (this.mode === 'drive') { this.set('case'); this.shut = false; } }
  donut(time = null) { this.wake(); if (this.mode === 'drive') { this.set('donut'); this.donutFor = time; this.turn = abs(this.om) > .8 ? sign(this.om) : this.turn; } }
  press() { this.wake(); this.pressT = 0; }
  release() { this.pressT = null; if (this.mode === 'donut') { this.endDonut(); return true; } return false; }
  endDonut() { this.set('drive'); this.lag = .25; this.slipV += this.turn * 3; }

  smoke(k = 1) {
    if (this.reduced) return; const u = this.unit, a = this.yaw || 0, R = this.R || this.N, p = this.puffs[this.pi++ % this.puffs.length], s = random() < .5 ? -1 : 1;
    p.position.set(R.x - sin(a) * s * u * .75 - cos(a) * u * .3, u * .16, R.z + cos(a) * s * u * .75 - sin(a) * u * .3); p.visible = true;
    p.userData = { t: 0, life: .42 + random() * .4, s: u * (.17 + random() * .2) * k, vx: -cos(a) * 60 + (random() - .5) * 80, vz: -sin(a) * 60 + (random() - .5) * 80, vy: 30 + random() * 40 };
  }

  /* ---------- one simulation step ---------- */
  step(dt) {
    this.time += dt; this.mt += dt; const u = this.unit, car = this.car, wb = (car.half - car.spec.wheels.r) * u + 8;
    const f = { x: cos(this.th), z: sin(this.th) }, l = { x: -f.z, z: f.x };
    if (this.auto) { this.autoT += dt; this.target = this.auto(this.autoT); } else if (this.pointer) this.target = this.pointer; else this.target ??= { ...this.N };
    const T = this.target; let vx = 0, vz = 0, om = 0; this.lag = max(0, this.lag - dt * .8);
    if (this.pressT != null && this.mode === 'drive') { this.pressT += dt; if (this.pressT > TUNE.hold) { this.pressT = null; this.donut(); } }

    const follow = tau => { const k = 1 - exp(-dt / tau); vx = (T.x - this.N.x) * k / dt; vz = (T.z - this.N.z) * k / dt; this.N.x += vx * dt; this.N.z += vz * dt; };
    if (this.mode === 'drive') {
      follow(TUNE.follow + this.lag * .55); const vl = vx * f.x + vz * f.z, vs = vx * l.x + vz * l.z;
      om = vs / wb; if (vl < -160) om += (vs < 0 ? -1 : 1) * min(9, -vl / 70); // handbrake turn
      om = TUNE.maxTurn * tanh(om / TUNE.maxTurn); if (abs(om) > .8) this.turn = sign(om);
    } else if (this.mode === 'donut') { // the nose stays on the pointer, the rear swings around it
      follow(.09); om = this.turn * TUNE.donutSpin * (this.reduced ? .35 : 1) * ease(this.mt / .35);
      if (this.donutFor && this.mt > this.donutFor) this.endDonut();
    } else if (this.mode === 'flip') { if (this.mt > 2.6) { this.set('drive'); this.lag = .8; } }
    else if (this.mode === 'case') { if (!this.shut && this.mt > .8) { this.shut = true; this.on('shut'); } if (this.auto && this.mt > 4) this.wake(); }
    else if (this.mode === 'uncase' && this.mt > .32) { this.set('drive'); this.lag = .5; }

    const donut = this.mode === 'donut'; this.om = om; this.th = wrap(this.th + om * dt);
    const vl = vx * cos(this.th) + vz * sin(this.th), sp = hypot(vx, vz); this.speed = mix(this.speed, donut ? 750 : sp, 1 - exp(-dt / .05));
    // drift: the rear steps out, then comes back like a spring
    const goal = this.reduced || donut ? 0 : clamp(om * min(sp, 1500) / 13500, -TUNE.slipMax, TUNE.slipMax) + (this.rev > .15 ? sin(this.time * 9) * .13 * min(1, this.rev) : 0);
    this.slipV += ((goal - this.slip) * TUNE.slipK - this.slipV * TUNE.slipC) * dt; this.slip += this.slipV * dt;
    const spring = (p, g, k, c) => { this[p + 'V'] += ((g - this[p]) * k - this[p + 'V'] * c) * dt; this[p] += this[p + 'V'] * dt; };
    const acc = (vl - (this.vl0 || 0)) / dt; this.vl0 = vl;
    spring('roll', donut ? -this.turn * .12 : clamp(-om * vl / 26000, -.17, .17), 210, 13); spring('pitch', clamp(acc / 90000, -.09, .09) + (this.rev > .1 || donut ? .045 : 0), 230, 13); spring('bounce', 0, 420, 13);
    this.rev = max(0, this.rev - dt * .95); this.flashT += dt; this.hop = min(1, this.hop + dt / .38); const was = this.doorT; this.doorT += dt; if (was < 1.6 && this.doorT >= 1.6) this.on('door'); if (was < 1.6) this.bounceV += was + dt >= 1.6 ? 1.4 : 0;
    this.spin += vl / u * dt; this.rear += (vl / u + this.rev * 30 + (donut ? 24 : 0)) * dt;
    this.steer = mix(this.steer, donut ? -this.turn * .5 : clamp(atan2(vx * -sin(this.th) + vz * cos(this.th), abs(vl) + 90), -.55, .55) * (vl < 0 ? -1 : 1), 1 - exp(-dt / .06));

    const yaw = this.yaw = this.th + this.slip; this.R = { x: this.N.x - cos(yaw) * wb, z: this.N.z - sin(yaw) * wb };
    this.drifting = !this.reduced && (donut && this.mt > .12 || this.mode === 'drive' && this.rev > .35); // smoke and skid marks: only during a donut or a burnout
    if (this.drifting) { if ((this.sm = (this.sm || 0) + dt) > .034) { this.sm = 0; this.smoke(); } this.skid(); } else this.last = {};
    if (!this.auto && this.pointer) this.idle += dt; if (this.mode === 'drive' && this.idle > TUNE.boxAfter && this.speed < 8 && this.rev < .05 && this.pressT == null) this.enterCase();
    for (const p of this.puffs) if (p.visible) { const d = p.userData; d.t += dt; if (d.t > d.life) { p.visible = false; continue; } const s = exp(-dt * 2.5); d.vx *= s; d.vz *= s; p.position.x += d.vx * dt; p.position.y += d.vy * dt; p.position.z += d.vz * dt; p.scale.setScalar(max(.01, d.s * Math.pow(sin(PI * Math.pow(d.t / d.life, .55)), .8))); }
    while (this.skids.length && this.time - this.skids[0].t > 2.6) this.skids.shift();
  }
  skid() { const a = this.yaw, R = this.R, w = this.unit * .72; for (const s of [-1, 1]) { const p = { x: R.x - sin(a) * w * s, z: R.z + cos(a) * w * s }, q = this.last[s]; if (q && hypot(p.x - q.x, p.z - q.z) < 90 && this.skids.length < 900) this.skids.push({ a: q, b: p, t: this.time }); this.last[s] = p; } }

  render() {
    const car = this.car, u = this.unit, yaw = this.yaw ?? this.th, d = car.half * u + 8, m = this.mode, P = { yaw, roll: this.roll, pitch: this.pitch, steer: this.steer, spin: this.spin, rear: this.rear, squash: this.bounce * .55, doors: doorsAt(this.doorT), flash: flashAt(this.flashT), pop: popAt(this.flashT) };
    if (this.hop < 1) { P.y = sin(this.hop * PI) * .9; P.squash += .12 * sin(this.hop * PI); }
    if (m === 'flip') Object.assign(P, flipAt(this.mt), { roll: 0 });
    if (m === 'case') { const b = boxAt(this.mt); P.box = b.box; P.lid = b.lid; P.squash += b.squash; } if (m === 'uncase') { P.box = 1 - ease(this.mt / .32); P.lid = 1 - clamp(this.mt / .26); }
    this.stage.apply(car, P, this.N.x - cos(yaw) * d, this.N.z - sin(yaw) * d, u);
    this.beam.material.opacity = m === 'flip' ? 0 : P.flash * .9; this.beam.position.set(this.N.x - cos(yaw) * 9, 1, this.N.z - sin(yaw) * 9); this.beam.rotation.set(-PI / 2, 0, -yaw); this.beam.scale.set(u * 5, u * 3.4, 1);
    this.r.render(this.stage.scene, this.cam);
  }
  drawSkids(g) {
    g.clearRect(0, 0, this.W, this.H); if (!this.skids.length) return; g.save(); g.scale(1, SE); g.lineCap = 'butt'; g.lineWidth = this.unit * .2;
    for (const s of this.skids) { g.strokeStyle = `rgba(29,29,31,${.13 * (1 - (this.time - s.t) / 2.6)})`; g.beginPath(); g.moveTo(s.a.x, s.a.z); g.lineTo(s.b.x, s.b.z); g.stroke(); } g.restore();
  }
}
