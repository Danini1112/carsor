// Carsor — the page: connects the cursor, the sheets, the choices and the sounds.
import { CARS, buildCar } from './cars.js';
import { Engine } from './engine.js';
import { Sheet } from './sheet.js';
import { CLIPS } from './clips.js';
import { SE } from './stage.js';
import { Sound } from './sound.js';
import { Menu, linkItems, textItems } from './menu.js';

const $ = id => document.getElementById(id), $$ = q => [...document.querySelectorAll(q)], root = document.documentElement, KEY = 'carsor-2', PI = Math.PI;
let save = {}; try { save = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
save.paints ??= {}; const SIZES = [['S', 24], ['M', 33], ['L', 52]]; if (!(save.size in SIZES)) save.size = 1;
const snd = new Sound(); snd.enabled = save.sound !== false;
const DPR = Math.min(devicePixelRatio || 1, 2);
let E; try { E = new Engine($('car'), { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, onEvent: (e, k) => snd.play(e, k) }); } catch (err) { $('fail').hidden = false; root.classList.remove('loading'); throw err; }
// Only the chosen car is built before the page shows. The others, and the studio of the sheets, are made on demand or while nothing moves.
const cars = CARS.map(() => null), paintOf = i => CARS[i].paints[save.paints[CARS[i].id]] ? save.paints[CARS[i].id] : 0, car = i => cars[i] ??= buildCar(CARS[i], paintOf(i));
let sheet; const studio = () => sheet ??= new Sheet();
let cur = Math.max(0, CARS.findIndex(s => s.id === save.car)), view = 'play';
window.carsor = E;

/* ---------- choices ---------- */
const MOVES = [['flash', () => E.tap()], ['donut', () => E.donut(CARS[cur].formula ? 5 : 1.7)], ['doors', () => E.openDoors()], ['horn', () => E.honk()], ['burn', () => E.burn(1.3)], ['flip', () => E.flip()], ['box', () => E.enterCase()]];
$('moves').innerHTML = MOVES.map(([k]) => `<button data-m="${k}"><b>${CLIPS[k].label}</b> <span>${CLIPS[k].hint}</span></button>`).join('');
$('moves').onclick = e => { const b = e.target.closest('button'); if (b) { if (b.dataset.m !== 'box') E.wake(); MOVES.find(m => m[0] === b.dataset.m)[1](); } };
for (const c of $$('.cars')) { c.innerHTML = CARS.map((s, i) => `<button data-i="${i}"><canvas width="${132 * 2}" height="${88 * 2}"></canvas>${s.name}</button>`).join(''); c.onclick = e => { const b = e.target.closest('button'); if (b) choose(+b.dataset.i); }; }
for (const c of $$('.paints')) c.onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; save.paints[CARS[cur].id] = i; keep(); cars[cur].setPaint(i); E.hop = 0; snd.play('pick'); thumb(cur); ui(); stale(); };
$('sound').onclick = () => { snd.toggle(!snd.enabled); save.sound = snd.enabled; keep(); ui(); };
$('size').onclick = () => { save.size = (save.size + 1) % 3; keep(); E.unit = unit(); E.hop = 0; snd.play('pick'); ui(); };
const unit = () => SIZES[save.size][1] * (innerWidth < 700 ? .78 : 1);
// The pictures of the row are ready-made, one file per colour (see thumbs.html).
const rows = []; function thumb(i) { const k = paintOf(i), im = rows[k] ??= Object.assign(new Image(), { src: `thumbs-${k}.webp` }); im.decode().then(() => { if (paintOf(i) !== k) return; for (const c of $$('.cars')) { const g = c.children[i].firstChild.getContext('2d'); g.clearRect(0, 0, 264, 176); g.drawImage(im, i * 264, 0, 264, 176, 0, 0, 264, 176); } }, () => { rows[k] = undefined; }); }
function choose(i) { if (i === cur) { E.honk(); return; } cur = i; save.car = CARS[i].id; keep(); if (E.mode !== 'drive') E.set('drive'); E.setCar(car(i)); E.idle = 0; snd.play('pick'); cars.forEach(c => c?.wire(wire && c === cars[cur])); ui(); stale(); }
const label = k => CARS[cur].says?.[k] || CLIPS[k].label; // some cars name a gesture their own way
function ui() {
  const s = CARS[cur]; for (const b of $$('#moves button, #clips button, .strip')) { const k = b.dataset.m || b.dataset.k; (b.querySelector('b') || b).textContent = label(k); b.querySelector('canvas')?.setAttribute('aria-label', label(k) + ', frame by frame'); } $('name').textContent = s.name; $('type').textContent = s.type;
  for (const c of $$('.paints')) { const had = c.contains(document.activeElement) && document.activeElement.dataset.i; c.innerHTML = s.paints.map(([n, h, k], i) => `<button data-i="${i}" aria-pressed="${i === paintOf(cur)}" aria-label="${n}" title="${n}" style="--c:${h}${k ? `;--d:${k}` : ''}"><i></i></button>`).join(''); if (had) c.children[had]?.focus(); }
  for (const c of $$('.cars')) [...c.children].forEach((b, i) => b.setAttribute('aria-pressed', i === cur));
  $('sound').setAttribute('aria-pressed', snd.enabled); $('size').textContent = SIZES[save.size][0]; $('size').setAttribute('aria-label', 'Car size: ' + SIZES[save.size][0]);
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.v === view);
}

/* ---------- views ---------- */
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.v !== view) { try { history.pushState(null, '', b.dataset.v === 'play' ? '#play' : '#animations'); } catch {} show(b.dataset.v); } };
function show(v) {
  view = v; const play = v === 'play'; $('play').hidden = !play; $('sheet').hidden = play; root.classList.toggle('play', play); scrollTo(0, 0); held = null; E.release();
  if (!play && !E.pointer) E.auto = null; if (play && !E.pointer) E.auto = lap; if (!play) { fit(); stale(); } ui();
}
const route = () => show(location.hash === '#animations' ? 'animations' : 'play'); addEventListener('hashchange', route); addEventListener('popstate', route);

/* ---------- sheets ---------- */
let clip = 'donut', at = 0, running = true, speed = 1, dir = .62, wire = false, lastF = -1, dirty = new Set();
const ids = Object.keys(CLIPS), DIRS = [[5, 'up left'], [6, 'up'], [7, 'up right'], [4, 'left'], null, [0, 'right'], [3, 'down left'], [2, 'down'], [1, 'down right']], turned = P => ({ ...P, yaw: (P.yaw || 0) + dir });
$('clips').innerHTML = ids.map(k => `<button class="pill" data-k="${k}">${CLIPS[k].label}</button>`).join('');
$('clips').onclick = e => { const b = e.target.closest('button'); if (b) setClip(b.dataset.k); };
$('dirs').innerHTML = DIRS.map(d => d ? `<button data-d="${d[0]}" aria-label="Facing ${d[1]}"><svg viewBox="0 0 24 24" style="transform:rotate(${d[0] * 45}deg)"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>` : '<span></span>').join('');
$('dirs').onclick = e => { const b = e.target.closest('button'); if (b) { dir = +b.dataset.d * PI / 4 + (b.dataset.d % 2 ? -.12 : 0); lastF = -1; stale(); panel(); } };
$('speed').innerHTML = [.25, .5, 1].map(s => `<button class="pill" data-s="${s}">${s}×</button>`).join('');
$('speed').onclick = e => { const b = e.target.closest('button'); if (b) { speed = +b.dataset.s; panel(); } };
$('wire').onclick = () => { wire = !wire; cars[cur].wire(wire); lastF = -1; stale(); panel(); };
$('run').onclick = () => { running = !running; panel(); }; const nudge = d => { running = false; const n = CLIPS[clip].n; at = ((Math.floor(at) + d + n) % n) + .001; panel(); };
$('prev').onclick = () => nudge(-1); $('next').onclick = () => nudge(1); $('scrub').oninput = e => { running = false; at = +e.target.value + .001; panel(); };
$('rows').innerHTML = ids.map(k => `<button class="strip" data-k="${k}"><b>${CLIPS[k].label}</b><span>${CLIPS[k].n} frames, ${CLIPS[k].dur} s</span><canvas role="img" aria-label="${CLIPS[k].label}, frame by frame"></canvas></button>`).join('');
$('rows').onclick = e => { const b = e.target.closest('button'); if (b) { setClip(b.dataset.k); scrollTo({ top: 0, behavior: E.reduced ? 'auto' : 'smooth' }); } };
function setClip(k) { clip = k; at = 0; running = true; lastF = -1; panel(); }
function panel() { for (const b of $('clips').children) b.setAttribute('aria-pressed', b.dataset.k === clip); for (const b of $('speed').children) b.setAttribute('aria-pressed', +b.dataset.s === speed); for (const b of $$('#dirs button')) b.setAttribute('aria-pressed', Math.abs(+b.dataset.d * PI / 4 - dir) < .2); $('run').setAttribute('aria-pressed', running); $('wire').setAttribute('aria-pressed', wire); $('scrub').max = CLIPS[clip].n - 1; }
const near = new IntersectionObserver(es => es.forEach(e => { e.target.near = e.isIntersecting; }), { rootMargin: '300px' }); $$('.strip').forEach(s => near.observe(s));
function stale() { lastF = -1; dirty = new Set($$('.strip')); }
function fit() { const v = $('view'), w = v.clientWidth; v.width = w * DPR; v.height = w * .75 * DPR; }
function strip(el) { // one row: 6, 10 or 14 frames spread over the whole animation
  const k = el.dataset.k, c = el.querySelector('canvas'), w = c.clientWidth, n = Math.min(CLIPS[k].n, w < 560 ? 6 : w < 900 ? 10 : 14), cw = Math.floor(w / n), h = Math.round(cw * (k === 'flip' || k === 'box' ? 1.3 : .9));
  c.width = w * DPR; c.height = h * DPR; c.style.height = h + 'px'; const g = c.getContext('2d');
  for (let i = 0; i < n; i++) { const P = turned(studio().frame(k, Math.floor(i * CLIPS[k].n / n))); studio().shot(cars[cur], P, g, i * cw, 0, cw, h, { span: 4.9, up: k === 'flip' || k === 'box' ? 1.5 : .72, dpr: DPR }); }
}
function sheetFrame(dt) {
  const c = CLIPS[clip]; if (running) at = (at + dt * speed * c.n / c.dur) % c.n; const f = Math.floor(at) % c.n;
  if (f !== lastF) { lastF = f; const v = $('view'), w = v.width / DPR, h = v.height / DPR; studio().shot(cars[cur], turned(studio().frame(clip, f)), v.getContext('2d'), 0, 0, w, h, { span: 6.4, up: 1.1, dpr: DPR }); $('frame').textContent = `Frame ${f + 1} of ${c.n}`; $('scrub').value = f; }
  for (const el of dirty) if (el.near) { dirty.delete(el); strip(el); break; } // one row per displayed frame, to stay smooth
}

/* ---------- pointer ---------- */
const onUI = e => view !== 'play' || e.target.closest?.('button, a, input, #menu'); let held = null, lastTap = 0, tip = null, touch = false;
const aim = e => { const o = e.pointerType === 'mouse' ? 0 : 46; tip = [e.clientX, e.clientY - o]; for (const c of e.getCoalescedEvents?.() || []) E.move(c.clientX, c.clientY - o, c.timeStamp || performance.now()); E.move(e.clientX, e.clientY - o, e.timeStamp || performance.now()); };
addEventListener('pointermove', e => { if (!E.pointer && !e.clientX && !e.clientY) return; touch = e.pointerType !== 'mouse'; root.classList.toggle('live', !touch); if (touch && (view !== 'play' || onUI(e) && !held)) return; aim(e); }, { passive: true });
addEventListener('pointerdown', e => { snd.start(); touch = e.pointerType !== 'mouse'; if (onUI(e)) return; aim(e); if (e.button !== 0) return; held = [e.clientX, e.clientY]; E.press(); });
addEventListener('pointerup', e => {
  snd.start(); if (!held) return; const d = Math.hypot(e.clientX - held[0], e.clientY - held[1]); held = null; if (E.release()) return;
  if (d < 12) { const n = performance.now(); if (n - lastTap < 330) { E.honk(); lastTap = 0; } else { E.tap(); lastTap = n; } }
});
const drop = () => { held = null; E.release(); }; addEventListener('pointercancel', drop); addEventListener('blur', drop);
// Right-click opens the doors everywhere. On a link or on selected text, it also opens our own menu. Shift + right-click still gives the browser's menu.
const menu = new Menu({ onPick: () => E.tap() }); let keyed = -1e4; addEventListener('keydown', e => { if (e.key === 'ContextMenu' || e.key === 'F10' && e.shiftKey) keyed = performance.now(); }, true);
addEventListener('contextmenu', e => {
  const keyboard = performance.now() - keyed < 600; keyed = -1e4; if (touch && !keyboard) { if (!onUI(e)) e.preventDefault(); return; } if (e.shiftKey && !keyboard) return;
  e.preventDefault(); if (e.target.closest?.('#menu')) return; E.openDoors();
  const a = e.target.closest?.('a[href]'), text = a ? '' : String(getSelection()).trim(); if (!a && !text) return;
  const r = a?.getBoundingClientRect(), [x, y] = keyboard && r ? [r.left, r.bottom + 4] : [e.clientX, e.clientY]; menu.open(a ? linkItems(a) : textItems(text), x, y, { label: a ? a.getAttribute('aria-label') || a.textContent : 'Selected text', keyboard });
});
addEventListener('wheel', e => { if (view === 'play' && !e.target.closest?.('#moves')) E.burn(Math.min(.35, Math.abs(e.deltaY) / 500)); }, { passive: true });
document.addEventListener('pointerleave', () => { tip = null; });

/* ---------- loop ---------- */
// As long as nobody touches the mouse, the car cruises around the name.
const lap = t => { const a = t * .85 + 2.4; return { x: innerWidth * (.5 + .36 * Math.cos(a)), z: innerHeight * (.4 + .23 * Math.sin(a)) / SE }; };
function layout() { E.size(innerWidth, innerHeight); E.unit = unit(); const k = $('skids'); k.width = innerWidth; k.height = innerHeight; if (view !== 'play') { fit(); stale(); } }
let rz; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(layout); });
E.setCar(car(cur)); layout(); { const p = lap(0), q = lap(.05); E.N = { ...p }; E.target = p; E.th = Math.atan2(q.z - p.z, q.x - p.x); E.auto = lap; } cars.forEach((_, i) => thumb(i)); panel(); route();
const sk = $('skids').getContext('2d'), chip = $$('#moves button').map(b => [b, b.dataset.m]); let last = 0, drew = false, quiet = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - (last || now - 16)) / 1000); last = now; if (dt <= 0) return;
  for (let r = dt; r > 1e-4; r -= 1 / 120) E.step(Math.min(r, 1 / 120));
  if (view !== 'play') sheetFrame(dt);
  const seen = view === 'play' || tip && !touch; $('car').hidden = !seen; if (seen) { if (E.skids.length || drew) { E.drawSkids(sk); drew = E.skids.length > 0; } E.render(); }
  // one job at a time, and only while the car stands still: driving never stutters
  quiet = E.speed < 1 && !E.auto && E.mode === 'drive' && !held && view === 'play' ? quiet + dt : 0; if (quiet > .8) { const i = cars.indexOf(null); if (i >= 0) car(i); else studio(); quiet = i < 0 && sheet ? -1e9 : .5; }
  snd.drive(E.mode === 'flip' || !seen ? 0 : E.speed + E.rev * 900, seen && E.drifting);
  const act = { flash: E.flashT < .5, horn: false, donut: E.mode === 'donut', doors: E.doorT < 1.6, burn: E.rev > .1, flip: E.mode === 'flip', box: E.mode === 'case' };
  for (const [b, m] of chip) if (b.was !== act[m]) b.classList.toggle('on', b.was = act[m]);
  const d = $('dot'), on = tip && !touch; d.style.opacity = on ? 1 : 0; if (on) d.style.transform = `translate(${tip[0]}px,${tip[1]}px)`;
}
// the graphics card prepares the car first, without holding the page; the loader leaves with the first picture
E.stage.scene.add(car(cur).root); const go = () => requestAnimationFrame(t => { frame(t); root.classList.remove('loading'); });
Promise.race([E.r.compileAsync(E.stage.scene, E.cam), new Promise(r => setTimeout(r, 2500))]).then(go, go); // never wait for ever
