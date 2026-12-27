// Carsor — le tapis de jeu, dessiné pour la taille exacte de la fenêtre.
// Tout est tracé en coordonnées "sol", puis écrasé verticalement comme le ferait la caméra.
import { SE } from './engine.js';
const { min, max, PI, cos, sin, hypot } = Math;
const DAY = { grass: '#45a86c', grass2: '#3d9c62', road: '#4b4f5e', edge: '#f3efe2', line: '#ffffff', water: '#4fb3e6', water2: '#8fd2f2', roof: ['#e8503a', '#f4bd35', '#f3efe2', '#3c6fd8'], tree: '#23794a', tree2: '#5cc07f', lot: '#3f4351', win: '#ffffff' };
const NIGHT = { grass: '#173f39', grass2: '#143832', road: '#23263a', edge: '#6f7894', line: '#aeb6cf', water: '#1c4a7c', water2: '#2d659c', roof: ['#7a2c39', '#7c6330', '#59607c', '#2a3f80'], tree: '#0e2d2a', tree2: '#205249', lot: '#1d2032', win: '#ffd772' };

export function makeMat(W, H, opt) {
  const GH = H / SE, small = W < 700, tight = W < 1000 || opt.bottom - opt.top < 420, rw = tight ? 50 : 74, top = opt.top / SE + rw * .75, bot = opt.bottom / SE - rw * .85, mx = small ? 34 : Math.max(60, W * .06), R = small ? 50 : 96;
  const L = mx, Rr = W - mx, cx = small ? W * .5 : W * .5, midY = (top + bot) / 2;
  const loop = new Path2D(); loop.roundRect(L, top, Rr - L, bot - top, R);
  const ring = min(tight ? 54 : 88, (bot - top) * .2);
  // parcours automatique : la grande boucle, dans le sens des aiguilles
  const w = Rr - L, h = bot - top, segs = [['l', L + R, top, w - 2 * R, 1, 0], ['a', Rr - R, top + R, -PI / 2], ['l', Rr, top + R, h - 2 * R, 0, 1], ['a', Rr - R, bot - R, 0], ['l', Rr - R, bot, w - 2 * R, -1, 0], ['a', L + R, bot - R, PI / 2], ['l', L, bot - R, h - 2 * R, 0, -1], ['a', L + R, top + R, PI]];
  const lens = segs.map(s => s[0] === 'l' ? s[3] : R * PI / 2), total = lens.reduce((a, b) => a + b);
  const path = t => { let d = (t * (small ? 170 : 300) + (small ? h * .9 + w : w * 1.72 + h)) % total, i = 0; while (d > lens[i]) d -= lens[i++]; const s = segs[i]; const q = d / lens[i]; return s[0] === 'l' ? { x: s[1] + s[4] * d, z: s[2] + s[5] * d } : { x: s[1] + cos(s[3] + q * PI / 2) * R, z: s[2] + sin(s[3] + q * PI / 2) * R }; };

  function draw(cv, night) {
    const C = night ? NIGHT : DAY, dpr = min(devicePixelRatio || 1, 2); cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext('2d'); g.scale(dpr, dpr * SE); g.fillStyle = C.grass; g.fillRect(0, 0, W, GH);
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    g.fillStyle = C.grass2; for (let i = 0; i < W * GH / 26000; i++) { g.beginPath(); g.ellipse(rnd() * W, rnd() * GH, 30 + rnd() * 80, 20 + rnd() * 40, rnd() * 3, 0, 7); g.fill(); }
    const road = (p, dash = true) => { g.lineJoin = 'round'; g.strokeStyle = C.edge; g.lineWidth = rw + 10; g.stroke(p); g.strokeStyle = C.road; g.lineWidth = rw; g.stroke(p); };
    const dash = p => { g.setLineDash(small ? [12, 12] : [20, 18]); g.strokeStyle = C.line; g.lineWidth = small ? 2.5 : 3.5; g.stroke(p); g.setLineDash([]); };
    const v = new Path2D(); v.moveTo(cx, top); v.lineTo(cx, GH); const hz = new Path2D(); hz.moveTo(L, midY); hz.lineTo(Rr, midY);
    const all = [v, hz, loop], ro = new Path2D(); ro.arc(cx, midY, ring, 0, 7);
    for (const p of all) { g.strokeStyle = C.edge; g.lineWidth = rw + 10; g.stroke(p); } g.fillStyle = C.edge; g.beginPath(); g.arc(cx, midY, ring + rw * .5 + 5, 0, 7); g.fill();
    for (const p of all) { g.strokeStyle = C.road; g.lineWidth = rw; g.stroke(p); } g.fillStyle = C.road; g.beginPath(); g.arc(cx, midY, ring + rw * .5, 0, 7); g.fill();
    for (const p of all) dash(p);
    // carrefours nettoyés, puis passages piétons
    g.fillStyle = C.road; for (const [x, y] of [[cx, top], [cx, bot], [L, midY], [Rr, midY]]) g.fillRect(x - rw / 2 - (x === cx ? 0 : 0), y - rw / 2, rw, rw);
    g.beginPath(); g.arc(cx, midY, ring + rw * .5, 0, 7); g.fill(); dash(ro);
    const zebra = (x, y, hor) => { g.fillStyle = C.line; const n = 5, s = rw / (n * 2); for (let i = 0; i < n; i++) hor ? g.fillRect(x - rw / 2 + s * .5 + i * s * 2, y - 11, s, 22) : g.fillRect(x - 11, y - rw / 2 + s * .5 + i * s * 2, 22, s); };
    zebra(cx, top + rw * .85, 1); zebra(cx, bot - rw * .85, 1); if (!tight) { zebra(L + rw * .85, midY); zebra(Rr - rw * .85, midY); }
    // rond-point et fontaine
    g.fillStyle = C.edge; g.beginPath(); g.arc(cx, midY, ring - rw * .36, 0, 7); g.fill(); g.fillStyle = C.grass; g.beginPath(); g.arc(cx, midY, ring - rw * .36 - 5, 0, 7); g.fill();
    g.fillStyle = C.edge; g.beginPath(); g.arc(cx, midY, ring * .36, 0, 7); g.fill(); g.fillStyle = C.water; g.beginPath(); g.arc(cx, midY, ring * .29, 0, 7); g.fill(); g.fillStyle = C.water2; g.beginPath(); g.arc(cx, midY, ring * .12, 0, 7); g.fill();

    const tree = (x, y, r) => { if (hypot(x - cx, y - midY) < ring + rw * .5 + r + 14) return; g.fillStyle = 'rgba(0,20,10,.18)'; g.beginPath(); g.arc(x + r * .22, y + r * .3, r, 0, 7); g.fill(); g.fillStyle = C.tree; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; g.moveTo(x, y); g.arc(x + cos(a) * r * .62, y + sin(a) * r * .62, r * .42, 0, 7); } g.fill(); g.fillStyle = C.tree2; g.beginPath(); g.arc(x - r * .2, y - r * .22, r * .42, 0, 7); g.fill(); };
    const house = (x, y, w, h, c, kind) => {
      g.fillStyle = 'rgba(0,20,10,.2)'; g.fillRect(x + 7, y + 9, w, h); g.fillStyle = C.edge; g.fillRect(x - 3, y - 3, w + 6, h + 6); g.fillStyle = C.roof[c]; g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(0,0,0,.13)'; if (kind === 'flat') { g.fillRect(x + 7, y + 7, w - 14, h - 14); g.fillStyle = C.roof[c]; g.fillRect(x + 11, y + 11, w - 22, h - 22); g.fillStyle = C.win; for (let i = 0; i < 3; i++) g.fillRect(x + w * (.24 + i * .2), y + h * .4, w * .11, h * .2); }
      else { g.fillRect(x, y + h / 2, w, h / 2); g.strokeStyle = C.edge; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke(); g.fillStyle = C.edge; g.fillRect(x + w * .7, y + h * .16, 11, 14); g.fillStyle = C.win; g.fillRect(x + w * .2, y + h * .64, w * .16, h * .18); }
    };
    // quatre quartiers : bassin, maisons, terrain de foot, garage
    const p = rw / 2 + (tight ? 16 : 28), box = (l, t, r, b) => ({ x: l + p, y: t + p, w: r - l - 2 * p, h: b - t - 2 * p });
    const Q = [box(L, top, cx, midY), box(cx, top, Rr, midY), box(L, midY, cx, bot), box(cx, midY, Rr, bot)];
    { const q = Q[0]; if (q.h > 40) { g.fillStyle = C.edge; const blob = k => { g.beginPath(); g.ellipse(q.x + q.w * .4, q.y + q.h * .5, max(4, q.w * .3 + k), max(4, q.h * .36 + k), -.12, 0, 7); g.ellipse(q.x + q.w * .55, q.y + q.h * .62, max(4, q.w * .2 + k), max(4, q.h * .28 + k), .2, 0, 7); g.fill(); }; blob(5); g.fillStyle = C.water; blob(0); g.strokeStyle = C.water2; g.lineWidth = 3; g.lineCap = 'round'; for (const [a, b] of [[.28, .42], [.44, .56], [.54, .72], [.36, .7]]) { g.beginPath(); g.moveTo(q.x + q.w * a, q.y + q.h * b); g.quadraticCurveTo(q.x + q.w * a + 10, q.y + q.h * b - 6, q.x + q.w * a + 20, q.y + q.h * b); g.stroke(); } if (!tight) for (const [a, b, r] of [[.86, .24, 24], [.93, .55, 18], [.06, .9, 20], [.8, .86, 26]]) tree(q.x + q.w * a, q.y + q.h * b, r); } }
    { const q = Q[1], n = tight ? 1 : q.w > 420 ? 3 : 2, bw = min(120, q.w / (n + .6)), bh = min(84, q.h * .42); if (q.h > 40) { for (let i = 0; i < n; i++) { house(q.x + (q.w - bw) * (n === 1 ? .5 : i / (n - 1)) * (n === 1 ? 1 : 1), q.y + (i % 2 ? q.h - bh : 0) * .98, bw, bh, [0, 3, 1][i]); } if (!tight) for (const [a, b, r] of [[.05, .86, 22], [.3, .7, 17], [.52, .16, 20], [.72, .8, 24], [.97, .92, 18]]) tree(q.x + q.w * a, q.y + q.h * b, r); } }
    { const q = Q[2]; if (q.h > 40) { const fw = min(q.w * .74, q.h * 1.8), fh = min(q.h * .9, fw * .6), x = q.x + q.w * .1, y = q.y + (q.h - fh) / 2; g.fillStyle = C.tree2; g.fillRect(x, y, fw, fh); g.fillStyle = 'rgba(0,40,20,.12)'; for (let i = 0; i < 6; i += 2) g.fillRect(x + fw * i / 6, y, fw / 6, fh); g.strokeStyle = C.line; g.lineWidth = 3; g.strokeRect(x, y, fw, fh); g.beginPath(); g.moveTo(x + fw / 2, y); g.lineTo(x + fw / 2, y + fh); g.stroke(); g.beginPath(); g.arc(x + fw / 2, y + fh / 2, fh * .18, 0, 7); g.stroke(); g.strokeRect(x, y + fh * .27, fw * .14, fh * .46); g.strokeRect(x + fw * .86, y + fh * .27, fw * .14, fh * .46); if (!tight) for (const [a, b, r] of [[.95, .2, 22], [.98, .7, 26]]) tree(q.x + q.w * a, q.y + q.h * b, r); } }
    { const q = Q[3]; if (q.h > 40) { const bw = min(190, q.w * .5), bh = min(110, q.h * .8); house(q.x + q.w * (tight ? .44 : .06), q.y + (q.h - bh) / 2, bw, bh, 2, 'flat'); if (!tight) { house(q.x + q.w - 110, q.y, 104, min(74, q.h * .4), 0); for (const [a, b, r] of [[.62, .2, 20], [.6, .85, 25], [.8, .82, 19], [.97, .74, 22]]) tree(q.x + q.w * a, q.y + q.h * b, r); } } }
    // parking
    const py = opt.bottom / SE; g.fillStyle = C.edge; g.fillRect(0, py - 6, W, 6); g.fillStyle = C.lot; g.fillRect(0, py, W, GH - py); g.fillStyle = C.road; g.fillRect(cx - rw / 2, py - 8, rw, 9);
    g.strokeStyle = C.line; g.lineWidth = small ? 2.5 : 3.5; g.lineCap = 'butt';
    for (const b of opt.bays) { const y0 = b.top / SE, y1 = b.bot / SE, k = (y1 - y0) * .42; for (const x of [b.x, b.x + b.w]) { g.beginPath(); g.moveTo(x - k / 2, y0); g.lineTo(x + k / 2, y1); g.stroke(); } }
    // la trame du tapis
    g.setTransform(dpr, 0, 0, dpr, 0, 0); const n = document.createElement('canvas'); n.width = n.height = 128; const q = n.getContext('2d');
    for (let y = 0; y < 128; y += 3) for (let x = 0; x < 128; x += 3) { const k = rnd(); q.fillStyle = k > .5 ? `rgba(255,255,255,${(k - .5) * .16})` : `rgba(0,0,0,${(.5 - k) * .2})`; q.fillRect(x + (y / 3 % 2), y, 2, 2.4); } g.fillStyle = g.createPattern(n, 'repeat'); g.fillRect(0, 0, W, H);
  }
  const cones = small ? [] : Array.from({ length: tight ? 3 : 5 }, (_, i) => ({ x: cx + ring + rw * 1.25 + i * min(74, (Rr - cx) * .115), z: midY + (i % 2 ? 9 : -9) }));
  return { draw, path, cones };
}
