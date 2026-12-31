// Carsor — the guest version: the same car on a page we know nothing about.
// Rule: the site always comes first. Clicks, text selection, menus and shortcuts are never intercepted.
import { CARS, buildCar } from './cars.js';
import { Engine, TUNE } from './engine.js';
import { SE } from './stage.js';
import { Sound } from './sound.js';

const { abs, cos, sin, round, hypot, min } = Math;
export const SIZES = { small: 24, medium: 33, large: 52 };
export const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-');
const SPAN = 20; // side of the moving 3D canvas, in car units: room for the donut kerbs and the display case
const CONTROLS = 'a,button,input,textarea,select,option,label,summary,video,audio,canvas,iframe,[contenteditable],[draggable=true],[role=button],[role=slider],[role=tab],[role=menuitem]';

const css = (...rules) => { const s = new CSSStyleSheet(); for (const r of rules) try { s.insertRule(r); } catch {} return s; }; // allowed even under a strict style policy
const INSIDE = css(
  ':host{all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;contain:strict}',
  'canvas,i{position:absolute;left:0;top:0;pointer-events:none}',
  '.car{transition:opacity .18s}',
  '.away .car{opacity:0}',
  'i{width:10px;height:10px;margin:-5px;border-radius:50%;background:#1d1d1f;box-shadow:0 0 0 2.5px #fff}',
  'i.hand{width:14px;height:14px;margin:-7px;background:none;box-shadow:inset 0 0 0 2.5px #1d1d1f,0 0 0 2.5px #fff}',
  '[hidden]{display:none}',
  '@media print{:host{display:none!important}}',
);
// The pointer is hidden on the root, and over what shows the hand (links, buttons): there the car's dot becomes a ring. Fields keep their own cursor.
const PAGE = css(':root{cursor:none}', '[data-carsor-hand]{cursor:none!important}', ':modal{cursor:auto}', ':popover-open{cursor:auto}', ':fullscreen:not(:root){cursor:auto}');

export class Embed {
  constructor(options = {}) {
    this.host = document.createElement('carsor-cursor'); this.host.setAttribute('aria-hidden', 'true');
    const root = this.host.attachShadow({ mode: 'open' }); root.adoptedStyleSheets = [INSIDE];
    const add = (tag, name) => { const e = document.createElement(tag); e.className = name; this.box.append(e); return e; };
    this.box = document.createElement('div'); root.append(this.box);
    this.skids = add('canvas', 'skids'); this.canvas = add('canvas', 'car'); this.dot = add('i', 'dot'); this.pen = this.skids.getContext('2d');
    TUNE.hold = .28; // a little longer than on carsor.dadamlab.studio, so that selecting text never starts a donut
    this.sound = new Sound(); this.sound.enabled = false;
    this.E = new Engine(this.canvas, { onEvent: (e, k) => this.sound.play(e, k) }); this.built = new Map();
    this.canvas.addEventListener('webglcontextlost', () => this.stop());
    this.set({ car: CARS[0].id, size: 'small', ...options }); this.start();
  }

  /* ---------- options ---------- */
  set({ car, paint, size, sound } = {}) {
    const E = this.E;
    if (car != null) { const k = slug(car), s = CARS.find(c => c.id === k || slug(c.name) === k) || CARS[0]; if (this.spec !== s) { this.spec = s; paint ??= s.paints[0][0]; if (!this.built.has(s)) this.built.set(s, buildCar(s, 0)); E.setCar(this.built.get(s)); } }
    if (paint != null) { const i = this.spec.paints.findIndex(p => slug(p[0]) === slug(paint)); this.built.get(this.spec).setPaint(i < 0 ? 0 : i); E.hop = 0; }
    if (size != null) { E.unit = SIZES[size] || SIZES.small; const s = this.side = SPAN * E.unit; E.size(s, s); this.canvas.style.width = this.canvas.style.height = s + 'px'; E.hop = 0; }
    if (sound != null) this.sound.toggle(sound === true || sound === 'on');
    this.fit(); this.fresh = true;
  }
  fit() { this.E.W = this.skids.width = innerWidth; this.E.H = this.skids.height = innerHeight; }

  /* ---------- on and off ---------- */
  start() {
    if (this.off) return; this.off = new AbortController(); this.away = true; this.box.className = 'away'; this.dot.hidden = this.skids.hidden = true;
    document.documentElement.append(this.host); this.last = 0; this.held = null;
    const on = (type, f, target = window) => target.addEventListener(type, f, { capture: true, passive: true, signal: this.off.signal });
    on('pointermove', e => this.move(e)); on('pointerover', e => this.over(e)); on('pointerdown', e => this.down(e)); on('pointerup', e => this.up(e));
    on('pointercancel', () => this.drop()); on('dragstart', () => this.drop()); on('blur', () => this.drop());
    on('contextmenu', () => { if (!this.away) this.E.openDoors(); });
    on('wheel', e => { if (!this.away && !e.ctrlKey) this.E.burn(min(.2, abs(e.deltaY) / 1400)); }); // reading speed does nothing, a good spin of the wheel smokes the tyres
    on('scroll', () => this.scrolled()); on('resize', () => this.fit()); on('pointerleave', e => { if (e.target === document.documentElement) this.leave(); }, document.documentElement);
    this.sx = scrollX; this.sy = scrollY; const loop = t => { this.raf = requestAnimationFrame(loop); this.frame(t); }; this.raf = requestAnimationFrame(loop);
  }
  stop() {
    if (!this.off) return; this.off.abort(); this.off = null; cancelAnimationFrame(this.raf); this.drop(); this.leave(); this.host.remove(); this.sound.drive(0, false);
  }
  hide(yes) { const d = document, has = d.adoptedStyleSheets.includes(PAGE); if (yes && !has) d.adoptedStyleSheets = [...d.adoptedStyleSheets, PAGE]; else if (!yes && has) d.adoptedStyleSheets = d.adoptedStyleSheets.filter(s => s !== PAGE); }

  /* ---------- pointer ---------- */
  move(e) {
    if (e.pointerType !== 'mouse') { this.leave(); return; }
    if (e.target.tagName === 'IFRAME') return;
    const E = this.E, x = e.clientX, y = e.clientY;
    if (this.away) { this.away = false; this.box.className = ''; E.N = E.ground(x, y); E.hop = 0; this.hide(true); this.over(e); } // it appears under the pointer
    if (this.held && hypot(x - this.held[0], y - this.held[1]) > (E.mode === 'donut' ? 40 : 8)) this.drop(); // a drag belongs to the site
    for (const c of e.getCoalescedEvents?.() || []) E.move(c.clientX, c.clientY, c.timeStamp); E.move(x, y, e.timeStamp);
    this.dot.style.transform = `translate(${x}px,${y}px)`;
  }
  over(e) { // the dot stands in for the pointer only where the pointer is really hidden
    const t = e.composedPath()[0]; if (!(t instanceof Element)) return; if (t.tagName === 'IFRAME') { this.leave(); return; }
    let c = getComputedStyle(t).cursor; if (c === 'pointer' && !this.away) { t.setAttribute('data-carsor-hand', ''); c = 'none'; }
    this.dot.hidden = this.away || c !== 'none'; this.dot.classList.toggle('hand', t.hasAttribute('data-carsor-hand'));
  }
  down(e) {
    if (e.pointerType !== 'mouse') return; if (this.sound.enabled) this.sound.start(); if (e.button !== 0 || this.away) return;
    this.at = [e.clientX, e.clientY]; const t = e.composedPath()[0]; if (t.closest?.(CONTROLS) || t.closest?.('[data-carsor-hand]') || getComputedStyle(t).cursor === 'pointer') return;
    this.held = this.at; this.E.press();
  }
  up(e) {
    const a = this.at; this.at = this.held = null; if (this.E.release() || !a || this.away || hypot(e.clientX - a[0], e.clientY - a[1]) > 8) return;
    const n = performance.now(); if (n - this.tapped < 330) { this.E.honk(); this.tapped = 0; } else { this.E.tap(); this.tapped = n; }
  }
  drop() { this.held = null; this.E.release(); }
  leave() { if (this.away) return; this.drop(); this.away = true; this.box.className = 'away'; this.dot.hidden = true; this.hide(false); this.E.pointer = null; }
  scrolled() { const dx = scrollX - this.sx, dy = (scrollY - this.sy) / SE; this.sx = scrollX; this.sy = scrollY; for (const s of new Set(this.E.skids.flatMap(s => [s.a, s.b]))) { s.x -= dx; s.z -= dy; } } // skid marks stay on the page

  /* ---------- loop ---------- */
  frame(now) {
    const E = this.E, dt = min(.05, (now - (this.last || now - 16)) / 1000); this.last = now; if (dt <= 0) return;
    if (!this.host.isConnected) document.documentElement.append(this.host); // some sites swap the whole page
    if (this.away) { if (this.fresh) { this.fresh = false; this.draw(); } if (this.gone > .2) { this.wipe(); return; } this.gone += dt; } else this.gone = 0;
    for (let r = dt; r > 1e-4; r -= 1 / 120) E.step(min(r, 1 / 120));
    this.wipe();
    if (this.fresh || this.moving()) this.draw(); this.fresh = false;
    this.sound.drive(this.away || E.mode === 'flip' ? 0 : E.speed + E.rev * 900, !this.away && E.drifting);
  }
  moving() { // a parked car costs nothing
    const E = this.E, busy = E.speed > 1 || E.hop < 1 || E.rev > 0 || E.flashT < .8 || E.doorT < 1.8 || E.kerbs.visible || !(E.mode === 'drive' || E.mode === 'case' && E.mt > 1.6) || E.puffs.some(p => p.visible)
      || abs(E.slip) + abs(E.slipV) + abs(E.roll) + abs(E.pitch) + abs(E.bounce) + abs(E.bounceV) + abs(E.steer) > .004;
    this.rest = busy ? 0 : (this.rest || 0) + 1; return this.rest < 3;
  }
  draw() { // the canvas is a small square that travels with the car
    const E = this.E, c = E.cam, s = this.side, a = E.yaw ?? E.th, d = E.car.half * E.unit, x = round(E.N.x - cos(a) * d - s / 2), y = round((E.N.z - sin(a) * d) * SE - E.unit - s / 2);
    c.left = x; c.right = x + s; c.top = -y; c.bottom = -y - s; c.updateProjectionMatrix(); this.canvas.style.transform = `translate(${x}px,${y}px)`; E.render();
  }
  wipe() { const n = this.E.skids.length; if (n || !this.skids.hidden) { this.skids.hidden = !n; this.E.drawSkids(this.pen); } }
}
