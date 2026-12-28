// Carsor — the cars. Each miniature is described by a few side-view profiles,
// then "cast" into a 3D mesh and decorated like a pad-printed toy (a 2D drawing wrapped onto it).
import * as THREE from './three.module.min.js';

const { sin, cos, sqrt, abs, min, max, PI, exp, hypot } = Math;
const clamp = (v, a, b) => max(a, min(b, v));

/* ---------- profiles ---------- */
// Monotone curve through [x, y] points: never a stray bump between two of them.
function curve(pts) {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
  return x => {
    if (x <= pts[0][0]) return pts[0][1];
    if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

/* ---------- decoration atlas ---------- */
// Five views of the car packed into one image: both sides, top, front and rear.
const KX = .93; // lengths very slightly compressed
const K = 260, LX = 2.4, HY = 2.1, WZ = 1.15, AW = 1264, AH = 2 * 546 + 598 + 546 + 598;
const REG = {
  L: { x: 0, y: 0, w: LX * 2 * K, h: HY * K }, R: { x: 0, y: 546, w: LX * 2 * K, h: HY * K },
  T: { x: 0, y: 1092, w: LX * 2 * K, h: WZ * 2 * K },
  G: { x: 0, y: 2236, w: LX * 2 * K, h: WZ * 2 * K }, // top of the cabin: front and rear windows
  F: { x: 0, y: 1690, w: WZ * 2 * K, h: HY * K }, B: { x: 620, y: 1690, w: WZ * 2 * K, h: HY * K },
};
const uvOf = {
  L: p => [(p[0] + LX) * K, (HY - p[1]) * K], R: p => [(LX - p[0]) * K, (HY - p[1]) * K],
  T: p => [(p[0] + LX) * K, (p[2] + WZ) * K], G: p => [(p[0] + LX) * K, (p[2] + WZ) * K],
  F: p => [(WZ - p[2]) * K, (HY - p[1]) * K], B: p => [(p[2] + WZ) * K, (HY - p[1]) * K],
};

class Tampo {
  constructor() {
    this.c = document.createElement('canvas'); this.m = document.createElement('canvas');
    this.k = [1, .75];
    [this.c, this.m].forEach((k, i) => { k.width = Math.round(AW * this.k[i]); k.height = Math.round(AH * this.k[i]); });
    this.ctx = [this.c, this.m].map(k => k.getContext('2d'));
  }
  base(ink) { this.each((g, i) => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = this.ink(ink, i); g.fillRect(0, 0, AW, AH); }); }
  each(f) { this.ctx.forEach(f); }
  ink(k, i) { return i ? `rgb(${Math.round((k.h ?? 1) * 255)},${Math.round(k.r * 255)},0)` : k.c; } // second image: relief in red, roughness in green
  // Draws into a view, in car units. The horizontal axis of the sides is x (front to the right).
  on(view, f) {
    const r = REG[view];
    this.each((g, i) => {
      const q = this.k[i]; g.save(); g.setTransform(q, 0, 0, q, 0, 0); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
      if (view === 'L') g.transform(K * KX, 0, 0, -K, r.x + LX * K, r.y + HY * K);
      if (view === 'R') g.transform(-K * KX, 0, 0, -K, r.x + LX * K, r.y + HY * K);
      if (view === 'T' || view === 'G') g.transform(K * KX, 0, 0, K, r.x + LX * K, r.y + WZ * K);
      if (view === 'F' || view === 'B') g.transform(K, 0, 0, -K, r.x + WZ * K, r.y + HY * K);
      g.lineJoin = g.lineCap = 'round';
      f({
        poly: (pts, k, rnd = 0) => { g.beginPath(); pts.forEach((p, j) => j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = g.strokeStyle = this.ink(k, i); g.fill(); if (rnd) { g.lineWidth = rnd * 2; g.stroke(); } },
        line: (pts, k, w = .018, close) => { g.beginPath(); pts.forEach((p, j) => j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (close) g.closePath(); g.strokeStyle = this.ink(k, i); g.lineWidth = w; g.stroke(); },
        disc: (x, y, r2, k) => { g.beginPath(); g.arc(x, y, r2, 0, 7); g.fillStyle = this.ink(k, i); g.fill(); },
        path: (d, k) => { g.fillStyle = this.ink(k, i); g.fill(new Path2D(d)); },
        text: (s, x, y, h, k, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(view === 'R' ? -1 : 1, view === 'T' ? 1 : -1); g.fillStyle = this.ink(k, i); g.font = '800 100px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.scale(h / 100, h / 100); g.fillText(s, 0, 6); g.restore(); },
      });
      g.restore();
    });
  }
  sides(f) { this.on('L', f); this.on('R', f); }
}

/* ---------- casting: profiles -> mesh ----------
   Every volume follows the real dimensions, measured on blueprints: side view (edge = fender crest, mid = centre line
   of hood and trunk, bot = sill) and top view (plan = half width, bow = roundness of the nose). */
const SIDE = 14, CORNER = 10, TOP = 16;
const smooth01 = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t)), fn = v => typeof v === 'function' ? v : Array.isArray(v) ? curve(v) : () => v;
function loft(o) {
  const { x0, x1, rc = .06, end = .06, endR = end, lean = 0, belt = .5, tuck = 0, arches = [], bow = [0, 0], sweep = 0, ridge = [.3, .8], crown = .02, cuts = [], cap = .8 } = o;
  const edge = fn(o.edge), mid = fn(o.mid || o.edge), bot = fn(o.bot), plan = fn(o.plan), crownAt = fn(crown), rcAt = fn(rc);
  const xs = new Set([x0 + endR, x1 - end]);
  for (const a of arches) for (let i = -12; i <= 12; i++) { const s = sin(i / 12 * PI / 2) * a.R; xs.add(a.x + s); if (abs(i) === 12) xs.add(a.x + s * 1.01); }
  cuts.forEach(c => xs.add(c));
  const keep = [...xs]; // no sliver facets
  for (let i = 0; i <= 90; i++) { const x = x0 + endR + (x1 - x0 - end - endR) * i / 90; if (!keep.some(k => abs(k - x) < .012)) xs.add(x); }
  const st = [], N = 8;
  for (let i = 4; i >= 0; i--) st.push({ x: x0, q: endR, s: 1 - i / 4, f: 'B' });
  for (let i = 1; i < N; i++) { const a = i / N * PI / 2; st.push({ x: x0 + endR * (1 - cos(a)), q: endR * (1 - sin(a)), s: 1, f: 'B' }); }
  for (const x of [...xs].filter(x => x >= x0 + endR - 1e-6 && x <= x1 - end + 1e-6).sort((a, b) => a - b)) st.push({ x, q: 0, s: 1 });
  for (let i = N - 1; i > 0; i--) { const a = i / N * PI / 2; st.push({ x: x1 - end * (1 - cos(a)), q: end * (1 - sin(a)), s: 1, f: 'F' }); }
  for (let i = 0; i <= 4; i++) st.push({ x: x1, q: end, s: 1 - i / 4, f: 'F' });
  const ny = SIDE + CORNER + TOP, grid = [], half = min(.75, (x1 - x0) / 2);
  // the nose rounding stops before the wheel arches and never folds the body over itself
  const sf = arches.length ? min(half, x1 - max(...arches.map(a => a.x + a.R))) : half, sb = arches.length ? min(half, min(...arches.map(a => a.x - a.R)) - x0) : half, lim = (b, w) => Math.sign(b) * min(abs(b), w * .52);
  for (const S of st) {
    const x = clamp(S.x, x0 + .001, x1 - .001), W = plan(x) - S.q, base = bot(x) + S.q * .3;
    let yb = base; for (const a of arches) { const d = abs(x - a.x); if (d < a.R) yb = max(yb, a.y + sqrt(a.R * a.R - d * d)); }
    const ye = max(edge(x) - S.q * cap, yb + .05), yc = max(mid(x) - S.q * cap, yb < base + .01 ? base + .02 : base + .1), r = min(rcAt(x) * .82, (ye - yb) * .8);
    const zAt = y => {
      let z = W - lean * max(0, y - belt) - tuck * clamp((belt - y) / max(belt - base, .01), 0, 1) ** 2;
      for (const a of arches) { const d = hypot(x - a.x, y - a.y); z += (a.flare || 0) * (1 - smooth01((d - a.R - .03) / (a.band || .14))); } // fender: crisp lip around the wheel
      return max(z, .02);
    };
    const row = [], ys = ye - r, zc = zAt(ys);
    for (let j = 0; j < SIDE; j++) { const k = max(0, j - 1) / (SIDE - 1), y = yb + (ys - yb) * k; row.push([0, y, zAt(y) - (j ? 0 : .06)]); }
    for (let j = 0; j <= CORNER; j++) { const a = j / CORNER * PI / 2, y = ys + r * sin(a); row.push([0, y, zc - (lean ? lean * r * sin(a) * .5 : 0) - min(r, zc * .7) * (1 - cos(a))]); }
    const ze = row.at(-1)[2];
    for (let j = 1; j <= TOP; j++) { const u = 1 - j / TOP; row.push([0, yc + (ye - yc) * smooth01((u - ridge[0]) / (ridge[1] - ridge[0])) + crownAt(x) * (1 - u * u), ze * u]); }
    const wf = smooth01((S.x - (x1 - sf)) / sf) * lim(bow[0], sf), wb = smooth01((x0 + sb - S.x) / sb) * lim(bow[1], sb);
    for (const p of row) {
      if (S.s < 1) { p[2] *= S.s; p[1] = yb + (p[1] - yb) * S.s; }
      const k = Math.pow(abs(p[2]) / max(plan(x), .01), 2.2); p[0] = S.x - wf * k + wb * k + sweep * k; p[3] = S.x;
    }
    grid.push(row);
  }
  const ns = st.length, nor = [], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  for (let i = 0; i < ns; i++) {
    nor.push([]);
    for (let j = 0; j <= ny; j++) {
      const back = i < ns / 2, a = sub(grid[min(ns - 1, i + 1)][j], grid[max(0, i - 1)][j]);
      const p = j === ny ? [grid[i][ny - 1][0], grid[i][ny - 1][1], -grid[i][ny - 1][2]] : grid[i][j + 1], b = sub(p, grid[i][max(0, j - 1)]);
      let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const c = grid[i][j], ref = [st[i].f ? (back ? -.6 : .6) : 0, c[1] - min(bot(c[3]) + .1, (bot(c[3]) + edge(c[3])) / 2), c[2] + .01];
      if (n[0] * ref[0] + n[1] * ref[1] + n[2] * ref[2] < 0) n = n.map(v => -v);
      const l = hypot(...n); n = l < 1e-9 ? [back ? -1 : 1, 0, 0] : n.map(v => v / l);
      if (st[i].s < 1 || st[i].q >= (back ? endR : end) - 1e-6) n = [back ? -1 : 1, 0, 0];
      nor[i].push(n);
    }
  }
  return { st, grid, nor, ny };
}

// Turns the castings into BufferGeometry; the "door" region goes into its own moving parts.
function emit(lofts, door, hole) {
  const out = { main: [], doorL: [], doorR: [] };
  for (const { L: { st, grid, nor, ny }, rows, roof, solid } of lofts) {
    for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < ny; j++) for (const s of [1, -1]) {
      const xm = (st[i].x + st[i + 1].x) / 2, f = st[i].f && st[i + 1].f || (st[i].s < 1 || st[i + 1].s < 1 ? st[i].f || st[i + 1].f : null);
      const nx = (nor[i][j][0] + nor[i + 1][j][0] + nor[i][j + 1][0] + nor[i + 1][j + 1][0]) / 4, view = !roof && nx > .75 ? 'F' : !roof && nx < -.5 ? 'B' : j < SIDE + CORNER * .45 ? (s > 0 ? 'L' : 'R') : roof ? 'G' : 'T';
      if (hole && !solid && !f && j >= SIDE + CORNER + 2 && xm > hole[0] && xm < hole[1]) continue; // open cockpit
      const isDoor = door && !f && xm > door[0] && xm < door[1] && j >= rows[0] && j < rows[1];
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => {
        const p = grid[a][b], n = nor[a][b], P = [p[0], p[1], p[2] * s], uv = uvOf[view](view === 'F' || view === 'B' ? P : [p[3], p[1], P[2]]);
        return [...P, n[0], n[1], n[2] * s, (REG[view].x + uv[0]) / AW, 1 - (REG[view].y + uv[1]) / AH];
      });
      const dst = out[isDoor ? (s > 0 ? 'doorL' : 'doorR') : 'main'];
      for (const t of [[0, 1, 2], [0, 2, 3]]) {
        const [a, b, c] = t.map(k => q[k]);
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const area = hypot(...g); if (area < 1e-7) continue;
        const d = g[0] * (a[3] + b[3] + c[3]) + g[1] * (a[4] + b[4] + c[4]) + g[2] * (a[5] + b[5] + c[5]);
        dst.push(...(d < 0 ? [a, c, b] : [a, b, c]));
      }
    }
  }
  return { main: pack(out.main), doorL: pack(out.doorL), doorR: pack(out.doorR) };
}
function pack(list) {
    const g = new THREE.BufferGeometry(), n = list.length, p = new Float32Array(n * 3), no = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    list.forEach((v, i) => { p.set(v.slice(0, 3), i * 3); no.set(v.slice(3, 6), i * 3); uv.set(v.slice(6), i * 2); });
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
}

/* ---------- folding: flat sheets -> mesh ----------
   For a car made of flat metal sheets, a casting would round everything off. Each sheet is [view, outline, door]:
   the outline is a list of [x, y, z] points on one plane, seen from outside; side sheets are mirrored. */
function fold(sheets) {
  const out = { main: [], doorL: [], doorR: [] }, V = p => new THREE.Vector3(p[0] * KX, p[1], p[2]);
  for (const [view, pts, door] of sheets) for (const s of view === 'S' ? [1, -1] : [1]) {
    const P = pts.map(p => V([p[0], p[1], p[2] * s])), n = new THREE.Vector3(); P.forEach((a, i) => { const b = P[(i + 1) % P.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); }); n.normalize();
    const v = view === 'S' ? (s > 0 ? 'L' : 'R') : view, o = { L: n.z, R: -n.z, T: n.y, F: n.x, B: -n.x }[v]; if (o < 0) n.negate();
    const ax = abs(n.z) > .6 ? ['x', 'y'] : abs(n.y) > .6 ? ['x', 'z'] : ['z', 'y'], flat = P.map(q => new THREE.Vector2(q[ax[0]], q[ax[1]])); if (THREE.ShapeUtils.isClockWise(flat)) { flat.reverse(); P.reverse(); }
    for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) {
      let [a, b, c] = t.map(i => P[i]); if (b.clone().sub(a).cross(c.clone().sub(a)).dot(n) < 0) [b, c] = [c, b];
      for (const q of [a, b, c]) { const uv = uvOf[v]([q.x, q.y, q.z]); out[door ? (s > 0 ? 'doorL' : 'doorR') : 'main'].push([q.x, q.y, q.z, n.x, n.y, n.z, (REG[v].x + uv[0]) / AW, 1 - (REG[v].y + uv[1]) / AH]); }
    }
  }
  return { main: pack(out.main), doorL: pack(out.doorL), doorR: pack(out.doorR) };
}
// Solid between two [x, z] outlines at two heights, with flat faces.
function slab(top, bot, y1, y0) {
  const n = top.length, P = [], at = (l, y, i) => [l[i % n][0] * KX, typeof y === 'function' ? y(...l[i % n]) : y, l[i % n][1]];
  for (let i = 0; i < n; i++) { const a = at(top, y1, i), b = at(top, y1, i + 1), c = at(bot, y0, i + 1), d = at(bot, y0, i); P.push(...a, ...b, ...c, ...a, ...c, ...d); if (i > 0 && i < n - 1) P.push(...at(top, y1, 0), ...at(top, y1, i + 1), ...a, ...at(bot, y0, 0), ...d, ...c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}

/* ---------- small parts ---------- */
// Box with rounded edges: each normal starts from the core of the rounding, so the faces stay perfectly flat.
export function rbox(w, h, d, r = .05, n = 3) {
  r = min(r, w / 2.01, h / 2.01, d / 2.01);
  const k = 2 * n + 1, g = new THREE.BoxGeometry(1, 1, 1, k, k, k), p = g.attributes.position, no = g.attributes.normal, H = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < p.count; i++) {
    const t = [p.getX(i), p.getY(i), p.getZ(i)].map(v => { const a = Math.round((v + .5) * k); return a <= n ? [-1, (a - n) / n] : [1, (a - n - 1) / n]; }), l = hypot(...t.map(q => q[1])) || 1;
    const N = t.map(q => q[1] / l); no.setXYZ(i, ...N); p.setXYZ(i, ...t.map((q, c) => q[0] * H[c] + r * N[c]));
  }
  return g;
}
const matte = (color, roughness = .8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
export const MAT = { smoke: new THREE.MeshPhysicalMaterial({ color: '#2a2d33', transparent: true, opacity: .55, roughness: .3, side: THREE.DoubleSide }), black: matte('#1d1e21'), rubber: matte('#232427', .9), rim: matte('#17181b', .6), silver: matte('#d3d5d9', .45, .35), gold: matte('#c79a4b', .5, .3), pipe: matte('#9a9da3', .4, .6), tan: matte('#a9805a', .9), dark: matte('#2c2d31', .9), clad: matte('#45474c', .85), chalk: matte('#e9dfc0', .85), helmet: matte('#f0ba1c', .55), suit: matte('#b9242a', .9) };

// Merges parts that share a material: a detailed wheel only costs a few draw calls.
function fuse(list) {
  const by = new Map(), g = new THREE.Group(); for (const o of list) { o.updateMatrix(); const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix); by.has(o.material) ? by.get(o.material).push(q) : by.set(o.material, [q]); }
  for (const [m, l] of by) { const geo = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const a = l.map(q => q.attributes[k].array), out = new Float32Array(a.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of a) { out.set(x, i); i += x.length; } geo.setAttribute(k, new THREE.BufferAttribute(out, 3)); } g.add(new THREE.Mesh(geo, m)); }
  return g;
}
const DISC = matte('#8b8e94', .35, .7), IRON = matte('#33353a', .45, .3), ALLOY = matte('#c3c6cb', .34, .45), CAST = matte('#2b2d31', .42, .3);
// Rim designs: number of spokes, width at hub and at edge, dish, material, split spokes
const RIMS = { dish: [5, .2, .27, .1, CAST], star: [5, .27, .13, .16, ALLOY], five: [5, .2, .2, .1, ALLOY], mag: [5, .13, .23, .2, ALLOY], six: [6, .13, .12, .14, ALLOY], race: [6, .2, .13, .22, ALLOY], daisy: [7, .14, .15, .1, ALLOY], multi: [10, .06, .05, .12, ALLOY, 1], truck: [6, .2, .27, .08, CAST], slick: [8, .1, .13, .16, ALLOY] };
const wheels = {};
function wheel(kind, r, w) {
  const key = [kind, r, w].join(); if (wheels[key]) return wheels[key].clone();
  const h = w / 2, V = (...p) => new THREE.Vector2(...p), L = [], slick = kind === 'slick', RI = slick ? .56 : kind === 'truck' ? .6 : .68, add = (geo, m, z = 0, x = 0, y = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); L.push(o); return o; };
  const turn = (pts, m) => { const o = add(new THREE.LatheGeometry(pts.map(p => V(p[0] * r, p[1] * h)), 64), m); o.rotation.x = PI / 2; return o; };
  // tyre: slightly bulged sidewall, flat tread, two grooves
  const half = slick ? [[RI, .8], [.6, .9], [.68, .98], [.78, 1], [.89, .97], [.955, .89], [.99, .74], [1, .5], [1, .26]] : [[RI, .8], [.7, .93], [.76, .99], [.84, 1], [.91, .97], [.96, .9], [.988, .8], [1, .66], [1, .36], [.982, .345], [.982, .275], [1, .26]];
  turn([...half, ...half.map(([a, b]) => [a, -b]).reverse()].reverse(), MAT.rubber);
  if (slick) add(new THREE.CircleGeometry(r * .66, 40), MAT.black, -h * .82).rotation.y = PI; // closed at the back: seen through the open suspension
  if (slick) for (const q of [0, 1]) add(new THREE.RingGeometry(r * .765, r * .835, 20, 1, q * PI + .5, 1.15), MAT.chalk, h * 1.004); // painted marks: they show the wheel turning
  const two = m => { const c = m.clone(); c.side = THREE.DoubleSide; return c; }, D = two(IRON), A = two(ALLOY);
  turn([[RI + .005, .8], [RI + .005, .9], [RI - .012, .925], [RI - .035, .9], [RI - .05, .8], [RI - .055, .7]], kind === 'truck' ? D : A);           // polished lip
  if (kind === 'phone') { // disc with five round holes
    const s = new THREE.Shape(); s.absarc(0, 0, r * (RI - .04), 0, PI * 2); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + .3, p = new THREE.Path(); p.absarc(cos(a) * r * .4, sin(a) * r * .4, r * .125, 0, PI * 2, true); s.holes.push(p); }
    add(new THREE.ExtrudeGeometry(s, { depth: h * .14, bevelSize: r * .012, bevelThickness: r * .015, bevelSegments: 2, curveSegments: 28 }), ALLOY, h * .6); turn([[RI - .05, .8], [RI - .06, .2], [.001, .2]], D);
    const c = add(new THREE.SphereGeometry(r * .12, 24, 12), CAST, h * .78); c.scale.z = .45; return wheels[key] = fuse(L);
  }
  turn([[RI - .055, .7], [RI - .07, .1], [.1, .1], [.001, .1]], D);                                                           // dark barrel
  turn([[.17, .12], [.17, .24], [.47, .24], [.48, .2], [.48, .12]], two(kind === 'truck' ? CAST : DISC));                                              // brake disc
  const [n, a0, a1, deep, mat, twin] = RIMS[kind], z1 = h * .72, z0 = z1 - h * deep, r0 = r * .1, r1 = r * (RI - .03), len = r1 - r0;
  const spoke = (() => { const s = new THREE.Shape(), p = a0 * r / 2, q = a1 * r / 2; s.moveTo(0, -p); s.quadraticCurveTo(len * .55, -min(p, q) * .92, len, -q); s.lineTo(len, q); s.quadraticCurveTo(len * .55, min(p, q) * .92, 0, p); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: h * .1, bevelSize: r * .012, bevelThickness: r * .016, bevelSegments: 2, curveSegments: 10 }); })();
  for (let i = 0; i < n; i++) for (const t of twin ? [-.09, .09] : [0]) { const a = i / n * PI * 2 + .3 + t, o = add(spoke, mat, z0, cos(a) * r0, sin(a) * r0); o.rotation.set(0, 0, a); o.rotation.order = 'ZYX'; o.rotation.y = -Math.atan2(z1 - z0, len); }
  const hub = turn([[.2, .5], [.19, .5 + .16], [.15, .68], [.001, .68]].map(([a, b]) => [a, b + (z0 / h - .5)]), two(mat)); void hub;
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + .3 + PI / 5, o = add(new THREE.CylinderGeometry(r * .02, r * .02, h * .08, 8), IRON, z0 + h * .2, cos(a) * r * .13, sin(a) * r * .13); o.rotation.x = PI / 2; }
  const c = add(new THREE.SphereGeometry(r * .075, 24, 12), kind === 'dish' || kind === 'truck' ? CAST : ALLOY, z0 + h * .19); c.scale.z = .5;
  return wheels[key] = fuse(L);
}
const caliper = (r, w, color) => { // caliper: fixed, it does not turn with the wheel
  const s = new THREE.Shape(); s.absarc(0, 0, r * .53, -.42, .42); s.absarc(0, 0, r * .33, .42, -.42, true); s.closePath();
  const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: w * .1, bevelSize: r * .01, bevelThickness: r * .01, bevelSegments: 1, curveSegments: 10 }), matte(color, .45)); o.position.z = w * .1; o.rotation.z = 2.6; return o;
};
const pipe = r => new THREE.LatheGeometry([[r * .72, -.1], [r * .72, .1], [r * .86, .125], [r, .1], [r, -.12]].map(p => new THREE.Vector2(...p)), 32);

/* ---------- inks: colour and roughness ---------- */
const PAINT = .62;
// h: relief, 1 = flush, 0 = recessed
const GLASS = { c: '#24272c', r: .14, h: .6 }, EDGE = { c: '#141517', r: .6, h: .56 }, TRIM = { c: '#141517', r: .75, h: .3 }, REDL = { c: '#a80f1b', r: .2 }, DIM = { c: '#2f3237', r: .5, h: .6 };
const SILVER = { c: '#cfd2d7', r: .3 }, AMB = { c: '#e8831c', r: .22 }, SEAM = { c: 'rgba(0,0,0,.6)', r: .85, h: 0 }, WHITE = { c: '#efede7', r: PAINT };
const pane = (g, pts) => { g.poly(pts, EDGE, .02); g.poly(pts, GLASS, .004); };                         // tinted window and its seal
const wind = (g, pts) => { // windscreen: glass, dark band at the top, two wipers
  pane(g, pts); const b = max(...pts.map(p => p[0])), t = min(...pts.map(p => p[0])), w = max(...pts.map(p => p[1])); g.poly([[t, -w * .8], [t + (b - t) * .12, -w * .84], [t + (b - t) * .12, w * .84], [t, w * .8]], { ...GLASS, c: '#15171a' });
  for (const z of [-.62, .08]) { g.line([[b - .005, z * w], [b - .05, (z + .62) * w]], EDGE, .014); g.line([[b + .015, (z + .1) * w], [b - .03, (z + .3) * w]], EDGE, .018); }
};
const slats = (g, x0, x1, y0, y1, n, k = { c: '#3b3e44', r: .5, h: .8 }) => { for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * (i + .5) / n; g.line([[x0, y], [x1, y]], k, (y1 - y0) / n * .3); } }; // grille
const mix2 = (g, pts, k, r) => { g.poly(pts, k, r); g.poly(pts.map(([x, y]) => [-x, y]), k, r); };       // front and rear views: mirrored
const seam = (g, pts, w = .0085) => g.line(pts, SEAM, w), pair = (g, pts, w) => { seam(g, pts, w); seam(g, pts.map(([x, z]) => [x, -z]), w); };
const box = (x, y, w, h) => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];

// hood stripes: [z0, z1] intervals, laid from one end of the car to the other
const bands = (t, list, k) => { for (const v of ['T', 'G']) t.on(v, g => list.forEach(([a, b]) => g.poly([[-2.8, a], [2.8, a], [2.8, b], [-2.8, b]], k))); for (const v of ['F', 'B']) t.on(v, g => list.forEach(([a, b]) => g.poly([[a, 0], [b, 0], [b, 2], [a, 2]], k))); };
const twin = (a, b) => [[-b, -a], [a, b]], ink = c => ({ c, r: PAINT }), bend = (pts, n = 48) => new THREE.SplineCurve(pts.map(q => new THREE.Vector2(...q))).getPoints(n).map(q => [q.x, q.y]);

// The folded car: corners of the steel sheets [x, y, z] and the planes they define.
// A: top of the roof, F and R: front and rear ends of the crease along the side, N: tip of the nose.
const STEEL = (() => {
  const A = [.262, 1.505, .6], F = [2.27, .925, .815], R = [-2.37, 1.115, .84], tuck = .13, mix = (a, b, t) => a + (b - a) * t, on = (P, Q, x, k) => mix(P[k], Q[k], (x - P[0]) / (Q[0] - P[0]));
  const cr = x => on(R, F, x, 1), wide = x => on(R, F, x, 2), roof = x => x > A[0] ? on(A, F, x, 1) : on(R, A, x, 1), half = x => x > A[0] ? on(A, F, x, 2) : on(R, A, x, 2);
  const lean = (wide(A[0]) - A[2]) / (A[1] - cr(A[0]));
  return { A, F, R, N: [2.385, roof(2.385), .54], cr, roof, half, side: (x, y) => wide(x) - tuck * max(0, cr(x) - y), sail: (x, y) => wide(x) - lean * (y - cr(x)) };
})();

/* ---------- the collection ----------
   Dimensions in metres, measured on blueprints of the real cars (x = 0 in the middle, positive to the front; y = 0 on the ground),
   then pared down to the essentials. No manufacturer logo or name. */
export const CARS = [
  { // 911 Turbo (930)
    id: 'elfe', caliper: '#c4141f', mirror: [.52, .98], name: 'Elf', type: 'The timeless sports car.', wheel: 'dish',
    paints: [['Orange', '#f2920f'], ['Red', '#cf1b22'], ['Black', '#202124'], ['Viper green', '#4b9440']],
    body: {
      x: [-2.12, 2.12], bot: [[-2.12, .3], [-1.6, .22], [1.6, .2], [2.12, .22]], belt: .52, lean: .1, tuck: .05, bow: [.24, .2], end: .07, endR: .09, cap: .5, ridge: [.42, .86],
      edge: [[-2.12, .5], [-2.03, .53], [-1.95, .64], [-1.7, .75], [-1.35, .84], [-.9, .875], [-.3, .87], [.6, .86], [1.0, .85], [1.4, .825], [1.7, .775], [1.8, .72], [1.9, .56], [1.96, .5], [2.12, .47]],
      mid: [[-2.12, .5], [-2.03, .54], [-1.95, .66], [-1.7, .78], [-1.35, .88], [.5, .88], [.8, .85], [1.2, .755], [1.6, .63], [1.88, .53], [1.96, .5], [2.12, .47]],
      plan: [[-2.12, .76], [-1.8, .81], [-1.2, .83], [-.4, .81], [.6, .81], [1.3, .81], [1.75, .8], [2.12, .78]], rc: [[-2.12, .05], [-1.9, .12], [-.9, .1], [.6, .1], [1.0, .13], [1.7, .14], [1.95, .05], [2.12, .04]], crown: .012,
    },
    cabin: {
      x: [-1.84, .84], bot: .55, belt: .86, lean: .5, bow: [.26, .0], end: .02, endR: .02, rc: [[-1.84, .06], [-1.3, .12], [0, .13], [.8, .06]], crown: .035, ridge: [0, 1],
      edge: [[-1.84, .68], [-1.7, .8], [-1.5, .9], [-1.1, 1.06], [-.75, 1.17], [-.3, 1.245], [-.05, 1.25], [.16, 1.215], [.3, 1.13], [.72, .87], [.84, .78]],
      plan: [[-1.98, .5], [-1.5, .55], [-1.0, .63], [-.4, .7], [.3, .7], [.84, .64]],
    },
    extra: [ // "whale tail" spoiler and its base
      { x: [-1.98, -1.4], bot: .7, edge: [[-1.98, .86], [-1.4, .93]], plan: [[-1.98, .5], [-1.4, .46]], rc: .05, end: .1, endR: .08, crown: 0 },
      { x: [-2.14, -1.42], bot: [[-2.14, .92], [-1.42, .92]], edge: [[-2.14, 1.035], [-2.03, 1.03], [-1.93, .995], [-1.42, .985]], plan: [[-2.14, .62], [-1.95, .64], [-1.42, .5]], rc: .035, end: .06, endR: .05, bow: [0, .1], crown: 0, get mat() { return MAT.black; } },
    ],
    wheels: { f: 1.21, r: -1.06, R: .345, Rf: .335, w: .3, ff: .055, fr: .1, band: .15 }, door: [-.44, .68], lamp: { p: [1.795, .665, .6], s: [.055, .115, .11], tilt: .5, yaw: .12 },
    print(t, d) {
      t.sides(g => {
        pane(g, [[-.42, .905], [.62, .9], [.3, 1.13], [.18, 1.185], [-.42, 1.18]]); pane(g, [[-1.04, .93], [-.96, .905], [-.51, .905], [-.51, 1.17], [-.72, 1.115], [-.95, 1.0]]);
        seam(g, [[d[0], .3], [d[0], .88]]); seam(g, [[d[1], .3], [d[1], .87]]); seam(g, [[d[0], .3], [d[1], .3]]); g.line([[-.32, .74], [-.2, .74]], TRIM, .026); seam(g, [[1.6, .5], [2.2, .485]]); seam(g, [[-2.2, .5], [-1.5, .5]]);
      });
      t.on('G', g => { wind(g, [[.27, -.42], [.7, -.52], [.7, .52], [.27, .42]]); pane(g, [[-1.28, -.33], [-.86, -.4], [-.86, .4], [-1.28, .33]]); }); t.on('T', g => { pair(g, [[.86, .52], [1.3, .47], [1.88, .4]]); seam(g, [[1.88, -.4], [1.88, .4]]); });
      t.on('F', g => { for (let i = 0; i < 3; i++) g.poly(box(0, .3 + i * .034, .84, .014), TRIM, .003); });
      t.on('B', g => { g.poly(box(0, .575, 1.34, .062), REDL, .01); for (const x of [-.42, .42]) g.line([[x, .545], [x, .605]], { c: '#5d0810', r: .7 }, .012); seam(g, [[-.8, .5], [.8, .5]]); });
    },
    parts(a) { for (const s of [-1, 1]) a(pipe(.075), MAT.pipe, -1.99, .28, s * .44, 0, 0, PI / 2); },
  },
  { // F40
    id: 'quaranta', caliper: '#e0b41c', mirror: [.72, .86, .11], name: 'Quaranta', type: 'The poster supercar.', wheel: 'star',
    paints: [['Red', '#cc1a20'], ['Yellow', '#f0ba1c'], ['Black', '#202124'], ['White', '#eceae5']],
    body: {
      x: [-2.18, 2.2], bot: [[-2.18, .3], [-1.7, .15], [2.2, .13]], belt: .48, lean: .16, tuck: .03, bow: [.3, .06], end: .05, endR: .03, cap: .5, ridge: [.55, .88],
      edge: [[-2.18, .84], [-1.8, .85], [-1.2, .84], [-.6, .8], [0, .76], [.55, .75], [.95, .775], [1.3, .725], [1.7, .6], [2.05, .465], [2.2, .42]],
      mid: [[-2.18, .84], [-1.7, .86], [-.6, .84], [.6, .8], [.9, .765], [1.3, .675], [1.7, .565], [2.05, .455], [2.2, .41]],
      plan: [[-2.18, .95], [-1.3, .97], [-.7, .91], [.2, .89], [.9, .92], [1.4, .93], [1.9, .87], [2.2, .8]], rc: [[-2.18, .04], [-1, .06], [.4, .07], [1, .1], [2.2, .05]], crown: .01,
    },
    cabin: {
      x: [-1.86, .94], bot: .5, belt: .78, lean: .66, bow: [.32, 0], end: .02, endR: .02, rc: [[-1.86, .05], [-.4, .09], [.9, .05]], crown: .03, ridge: [0, 1],
      edge: [[-1.86, .82], [-1.4, .95], [-1.0, 1.035], [-.6, 1.08], [-.2, 1.095], [.0, 1.09], [.14, 1.045], [.8, .77], [.94, .69]],
      plan: [[-1.86, .56], [-1.0, .66], [-.4, .72], [.2, .73], [.94, .68]],
    },
    extra: [{ x: [-2.2, -1.86], bot: 1.09, edge: [[-2.2, 1.17], [-1.86, 1.15]], plan: .93, rc: .03, end: .04, crown: 0 }],
    wheels: { f: 1.06, r: -1.36, R: .355, Rf: .335, w: .32, ff: .02, fr: .015, band: .08 }, door: [-.5, .58], seat: .42, lamp: { dir: .3, view: .15, o: [[.158, .574, .012], [.168, .73, .06], [.186, .806, .05], [.232, .842, .05], [.34, .846, .012], [.352, .556, .012]], cover: 1, parts: [['head', .588, .682, .208, .288], ['smoke', .7, .812, .222, .28]] },
    print(t, d) {
      t.sides(g => {
        g.line([[-2.4, .47], [1.3, .42], [1.8, .385], [2.4, .372]], TRIM, .02);
        pane(g, [[-.48, .82], [.6, .79], [.16, .985], [.02, 1.02], [-.48, 1.02]]); pane(g, [[-1.0, .85], [-.57, .825], [-.57, 1.015], [-.74, .985]]);
        seam(g, [[d[0], .2], [d[0], .8]]); seam(g, [[d[1], .2], [d[1], .76]]); seam(g, [[d[0], .2], [d[1], .2]]);
        g.poly([[-.84, .24], [-.42, .33], [-.84, .4]], TRIM, .012); g.poly([[-.64, .56], [.16, .655], [-.66, .7]], SEAM, .008); g.poly([[-.66, .575], [-.5, .59], [-.52, .685], [-.67, .69]], TRIM, .01);
        for (let i = 0; i < 4; i++) g.line([[-2.06 + i * .075, .57], [-2.06 + i * .075, .74]], TRIM, .032);
      });
      t.on('G', g => {
        wind(g, [[.12, -.42], [.8, -.55], [.8, .55], [.12, .42]]); pane(g, [[-1.66, -.36], [-.86, -.4], [-.86, .4], [-1.66, .36]]); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.line([[-1.56 + i * .14, s * .05], [-1.56 + i * .14, s * .3]], { c: '#0f1012', r: .9 }, .045); });
      t.on('T', g => {
        for (const s of [-1, 1]) g.poly([[1.1, s * .2], [1.1, s * .34], [1.15, s * .325], [1.22, s * .287], [1.36, s * .28], [1.36, s * .262], [1.22, s * .255], [1.15, s * .215]], TRIM, .006); pair(g, [[.95, .5], [1.5, .5], [2.12, .525]]); for (const s of [-1, 1]) seam(g, [[1.36, s * .555], [1.62, s * .555], [1.69, s * .69], [1.7, s * .82], [1.42, s * .84], [1.41, s * .69], [1.36, s * .555]]);
      });
      t.on('F', g => { g.line([[-1, .372], [1, .372]], TRIM, .022); g.path('M-.5 .325 L.5 .325 C.49 .26 .43 .215 .35 .215 L-.35 .215 C-.43 .215 -.49 .26 -.5 .325Z', TRIM); mix2(g, [[.62, .322], [.77, .322], [.77, .27], [.73, .232], [.62, .232]], TRIM, .008); });
      t.on('B', g => { g.poly(box(0, .665, 1.7, .25), TRIM, .012); for (const s of [-1, 1]) for (const z of [.44, .68]) { g.disc(s * z, .665, .088, REDL); g.disc(s * z, .665, .034, { c: '#e8564e', r: .5 }); } seam(g, [[-.95, .5], [.95, .5]]); });
    },
    parts(a) { for (const s of [-1, 1]) a(rbox(.32, .36, .06, .025), 'paint', -2.0, .98, s * .9, 0, 0, -.0); for (const z of [-.12, 0, .12]) a(pipe(.05), MAT.pipe, -2.1, .32, z, 0, 0, PI / 2); },
  },
  { // Mustang fastback, first generation
    id: 'cavale', mirror: [.5, 1.03], chrome: 1, name: 'Stallion', type: 'American muscle.', wheel: 'mag',
    paints: [['White with blue stripes', '#eceae5', '#234a96'], ['Forest green', '#26513f'], ['Blue with white stripes', '#25468c', '#efede7'], ['Black with gold stripes', '#202124', '#b8934a']],
    body: {
      x: [-2.26, 2.26], bot: [[-2.26, .5], [-2.1, .4], [-1.7, .33], [-1.2, .27], [1.9, .27], [2.1, .34], [2.26, .5]], belt: .72, lean: .14, tuck: .06, bow: [.1, .05], end: .045, endR: .04, cap: .4, ridge: [.6, .9],
      edge: [[-2.26, .93], [-2.0, .945], [-1.4, .975], [-.95, .975], [-.6, .945], [0, .935], [.8, .945], [1.4, .94], [1.9, .905], [2.26, .845]],
      mid: [[-2.26, .955], [-1.5, .985], [.5, .98], [1.0, .985], [1.6, .97], [2.0, .925], [2.26, .86]],
      plan: [[-2.26, .82], [-1.6, .865], [-.6, .86], [1.2, .87], [1.9, .85], [2.26, .8]], rc: .05, crown: .012,
    },
    cabin: {
      x: [-2.12, .86], bot: .75, belt: .95, lean: .42, bow: [.14, .05], end: .02, endR: .02, rc: [[-2.12, .04], [-.6, .09], [.8, .05]], crown: .03, ridge: [0, 1],
      edge: [[-2.12, .94], [-1.7, 1.05], [-1.2, 1.18], [-.75, 1.28], [-.35, 1.335], [-.02, 1.335], [.2, 1.295], [.7, 1.0], [.86, .9]],
      plan: [[-2.12, .58], [-1.2, .69], [-.6, .72], [.3, .72], [.86, .68]],
    },
    extra: [ // thin chrome blades, tight against the body
      { x: [2.1, 2.275], bot: .505, edge: .565, plan: .8, bow: [.12, 0], rc: .025, end: .03, crown: 0, get mat() { return MAT.silver; } },
      { x: [-2.275, -2.1], bot: .53, edge: .59, plan: .81, bow: [0, .06], rc: .025, end: .03, crown: 0, get mat() { return MAT.silver; } },
    ],
    wheels: { f: 1.42, r: -1.3, R: .355, w: .28, ff: .02, fr: .02, band: .07 }, door: [-.56, .62], lamp: { p: [2.215, .72, .665], s: [.045, .1, .1], tilt: 0 },
    print(t, d, c, alt) {
      if (alt) { bands(t, twin(.05, .24), ink(alt)); t.sides(g => { g.line([[-1.0, .345], [1.1, .345]], ink(alt), .06); g.line([[-1.0, .4], [1.1, .4]], ink(alt), .014); }); }
      t.sides(g => {
        pane(g, [[-.52, .99], [.56, .985], [.22, 1.215], [.1, 1.255], [-.5, 1.255]]); pane(g, [[-1.12, 1.02], [-.72, 1.0], [-.76, 1.17], [-.84, 1.18], [-1.1, 1.09]]);
        seam(g, [[d[0], .36], [d[0], .96]]); seam(g, [[d[1], .36], [d[1], .95]]); seam(g, [[d[0], .36], [d[1], .36]]);
        g.line([[2.1, .755], [.8, .755], [-.86, .7]], SEAM, .02); g.line([[-.86, .7], [-.78, .5], [1.05, .47]], SEAM, .02); for (let i = 0; i < 4; i++) g.line([[-.79 + i * .01, .66 - i * .045], [-.68 + i * .01, .66 - i * .045]], TRIM, .02);
        g.line([[-.5, .885], [-.38, .885]], SILVER, .024); g.line([[-1.0, .31], [1.1, .31]], TRIM, .03);
      });
      t.on('G', g => { wind(g, [[.2, -.5], [.7, -.57], [.7, .57], [.2, .5]]); pane(g, [[-1.6, -.44], [-.96, -.48], [-.96, .48], [-1.6, .44]]); }); t.on('T', g => { pair(g, [[.9, .62], [2.2, .6]]); });
      t.on('F', g => { g.poly([[-.5, .6], [.5, .6], [.54, .8], [-.54, .8]], SILVER, .022); g.poly([[-.5, .6], [.5, .6], [.54, .8], [-.54, .8]], TRIM, .004); slats(g, -.5, .5, .6, .8, 9); g.line([[-.44, .7], [.44, .7]], SILVER, .014); g.poly(box(0, .7, .12, .08), SILVER, .012); mix2(g, box(.6, .44, .1, .05), AMB, .012); });
      t.on('B', g => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * (.44 + i * .115); g.poly(box(x, .745, .07, .15), SILVER, .014); g.poly(box(x, .745, .07, .15), REDL, .002); } g.disc(0, .745, .075, SILVER); g.disc(0, .745, .05, TRIM); });
    },
    parts(a) { a(rbox(.1, .04, 1.44, .018), 'paint', -2.17, .975, 0, 0, 0, -.2); for (const s of [-1, 1]) a(pipe(.045), MAT.pipe, -2.08, .36, s * .5, 0, 0, PI / 2); },
  },
  { // MX-5, first generation
    id: 'brise', mirror: [.44, .82], name: 'Breeze', type: 'The little roadster.', wheel: 'daisy',
    paints: [['Red', '#cb1f27'], ['Azure blue', '#2f7fc0'], ['British racing green', '#23513d'], ['Sunburst yellow', '#f2c01d']],
    body: {
      x: [-1.94, 1.98], bot: [[-1.94, .3], [-1.4, .22], [1.5, .17], [1.98, .16]], belt: .47, lean: .14, tuck: .08, bow: [.36, .26], end: .12, endR: .12, cap: .6, ridge: [.5, .92],
      edge: [[-1.94, .7], [-1.75, .76], [-1.3, .8], [-.9, .785], [-.4, .745], [.3, .74], [.75, .77], [1.15, .77], [1.5, .71], [1.8, .635], [1.98, .575]],
      mid: [[-1.94, .72], [-1.7, .78], [-1.2, .825], [-.7, .8], [.4, .8], [.8, .81], [1.2, .775], [1.6, .69], [1.98, .575]],
      plan: [[-1.94, .72], [-1.4, .81], [-.4, .78], [.4, .78], [1.2, .81], [1.6, .79], [1.98, .7]], rc: [[-1.94, .1], [0, .08], [1.2, .11], [1.98, .1]], crown: .015,
    },
    hole: [-.74, .46],
    wheels: { f: 1.16, r: -1.08, R: .31, w: .25, ff: .02, fr: .02, band: .09 }, door: [-.52, .5], seat: .52, lamp: { pop: 1, lid: [1.32, 1.62, .4, .67], h: .22, round: .088 },
    marks: [['edge', [[.507, .392, .03], [.487, .428, .03], [.485, .65, .03], [.505, .69, .03], [.538, .695, .03], [.56, .655, .03], [.563, .54, .3], [.561, .428, .03], [.542, .392, .03]], .006], ['clear', [[.509, .4, .025], [.493, .43, .025], [.491, .646, .025], [.508, .682, .025], [.536, .686, .025], [.554, .65, .025], [.557, .54, .3], [.555, .43, .025], [.54, .4, .025]], .012], ['amber', [[.501, .47, .012], [.499, .6, .012], [.545, .6, .012], [.546, .47, .012]], .016]],
    print(t, d) {
      t.sides(g => { seam(g, [[d[0], .28], [d[0], .8]]); seam(g, [[d[1], .28], [d[1], .8]]); seam(g, [[d[0], .28], [d[1], .28]]); g.line([[-.44, .645], [-.32, .645]], SILVER, .03); seam(g, [[-2.1, .45], [2.1, .435]], .008); g.poly(box(1.66, .385, .1, .035), AMB, .01); });
      t.on('T', g => { pair(g, bend([[.62, .64], [1.0, .69], [1.4, .69]])); seam(g, [[1.655, -.4], [1.655, .4]]); seam(g, [[-1.62, -.56], [-1.62, .56]]); seam(g, [[-1.05, -.6], [-1.05, .6]]); pair(g, [[-1.62, .56], [-1.05, .6]]); });
      t.on('F', g => { g.path('M-.42 .305 C-.42 .335 -.36 .332 -.3 .326 C-.1 .312 .1 .312 .3 .326 C.36 .332 .42 .335 .42 .305 C.42 .25 .3 .212 0 .207 S-.42 .25 -.42 .305Z', TRIM); g.line([[-1, .435], [1, .435]], SEAM, .01); });
      t.on('B', g => { mix2(g, box(.5, .6, .17, .065), TRIM, .045); mix2(g, box(.5, .6, .17, .065), REDL, .03); mix2(g, box(.57, .6, .03, .03), AMB, .025); g.poly(box(0, .59, .32, .1), DIM, .01); seam(g, [[-.75, .47], [.75, .47]]); });
    },
    parts(a) {
      const f = new THREE.CatmullRomCurve3([[.62, .78, -.66], [.38, .95, -.61], [.16, 1.09, -.55], [.1, 1.12, -.42], [.09, 1.13, 0], [.1, 1.12, .42], [.16, 1.09, .55], [.38, .95, .61], [.62, .78, .66]].map(([x, y, z]) => new THREE.Vector3(x * KX, y, z)), false, 'catmullrom', .3);
      a(new THREE.TubeGeometry(f, 80, .024, 10), MAT.black); a(rbox(.015, .5, 1.14, .006), MAT.smoke, .36, .94, 0, 0, 0, .92);
      a(rbox(.22, .12, 1.22, .05), MAT.black, .44, .77, 0); a(rbox(.32, .1, 1.24, .045), MAT.black, -.86, .83, 0); a(rbox(.05, .5, 1.2, .02), MAT.black, -.72, .55, 0);
      a(new THREE.TorusGeometry(.12, .017, 10, 28), MAT.black, .22, .8, .34, 0, PI / 2 - .3, 0); a(pipe(.045), MAT.pipe, -1.8, .28, .42, 0, 0, PI / 2);
    },
  },
  { // Skyline GT-R R34
    id: 'ronin', caliper: '#c4141f', mirror: [.72, 1.0], name: 'Ronin', type: 'The drift legend.', wheel: 'six',
    paints: [['Silver with blue stripes', '#bcc0c6', '#1d50ad'], ['Blue', '#2453ad'], ['Midnight purple', '#46376d'], ['White', '#eceae5']],
    body: {
      x: [-2.24, 2.26], bot: [[-2.24, .3], [-1.7, .24], [-1, .2], [1.6, .2], [1.75, .16], [2.26, .16]], belt: .6, lean: .16, tuck: .03, bow: [.16, .1], end: .05, endR: .04, cap: .4, ridge: [.55, .85],
      edge: [[-2.24, .95], [-1.6, .965], [-1, .95], [0, .905], [.7, .895], [1.2, .88], [1.6, .83], [2.0, .74], [2.26, .66]],
      mid: [[-2.24, .985], [-1.6, 1.0], [.6, .94], [1.0, .935], [1.5, .87], [2.0, .765], [2.26, .68]],
      plan: [[-2.24, .83], [-1.4, .85], [-.4, .835], [.8, .84], [1.6, .85], [2.26, .82]], rc: [[-2.24, .05], [0, .06], [1.2, .07], [2.26, .045]], crown: .015,
    },
    cabin: {
      x: [-1.72, 1.02], bot: .7, belt: .93, lean: .47, bow: [.14, .08], end: .02, endR: .02, rc: [[-1.72, .04], [-.4, .085], [1, .05]], crown: .028, ridge: [0, 1],
      edge: [[-1.72, .95], [-1.5, 1.04], [-1.15, 1.18], [-.85, 1.275], [-.5, 1.305], [-.1, 1.305], [.14, 1.275], [.88, .935], [1.02, .86]],
      plan: [[-1.72, .62], [-1.1, .7], [-.5, .745], [.3, .745], [1.02, .7]],
    },
    extra: [{ x: [1.9, 2.28], bot: .13, edge: .17, plan: .815, bow: [.17, 0], rc: .012, end: .03, crown: 0, get mat() { return MAT.black; } }],
    wheels: { f: 1.35, r: -1.31, R: .355, w: .29, ff: .045, fr: .05, band: .1 }, door: [-.56, .74], lamp: { dir: .3, view: .15, o: [[.262, .415, .02], [.252, .74, .04], [.4, .765, .03], [.374, .415, .02]], cover: 1, parts: [['head', .32, .49, .05], ['head', .322, .612, .055], ['amber', .69, .725, .278, .37]] },
    print(t, d, c, alt) {
      if (alt) { bands(t, twin(.1, .36), ink(alt)); t.sides(g => { g.poly([[-.86, .44], [.9, .32], [.9, .16], [-.86, .16]], ink(alt)); g.line([[-.86, .48], [.9, .36]], ink(alt), .016); }); }
      t.sides(g => {
        pane(g, [[-.5, .965], [.68, .945], [.2, 1.19], [.06, 1.225], [-.42, 1.225]]); pane(g, [[-.98, .985], [-.58, .97], [-.5, 1.22], [-.66, 1.205]]);
        seam(g, [[d[0], .3], [d[0], .95]]); seam(g, [[d[1], .3], [d[1], .91]]); seam(g, [[d[0], .3], [d[1], .3]]); g.line([[-.46, .815], [-.32, .81]], TRIM, .028); g.line([[.86, .56], [.86, .72]], TRIM, .02); seam(g, [[-2.3, .58], [-1.7, .58]]); seam(g, [[1.75, .56], [2.3, .54]]);
      });
      t.on('G', g => { wind(g, [[.2, -.47], [.88, -.59], [.88, .59], [.2, .47]]); pane(g, [[-1.56, -.42], [-.98, -.47], [-.98, .47], [-1.56, .42]]); }); t.on('T', g => { pair(g, [[.98, .66], [2.2, .42]]); seam(g, [[-1.76, -.62], [-1.76, .62]]); });
      t.on('F', g => { g.poly([[-.34, .56], [.34, .56], [.36, .63], [-.36, .63]], TRIM, .01); g.poly([[-.46, .25], [.46, .25], [.42, .45], [-.42, .45]], TRIM, .02); slats(g, -.42, .42, .25, .45, 7); slats(g, -.32, .32, .565, .625, 2); mix2(g, [[.56, .27], [.74, .28], [.74, .36], [.56, .36]], TRIM, .012); mix2(g, box(.64, .49, .1, .04), AMB, .008); });
      t.on('B', g => { for (const s of [-1, 1]) for (const [z, q] of [[.42, .088], [.655, .1]]) { g.disc(s * z, .765, q, TRIM); g.disc(s * z, .765, q - .016, REDL); g.disc(s * z, .765, q * .42, { c: '#e8685f', r: .5 }); g.disc(s * z, .765, q * .2, REDL); } g.poly(box(0, .52, .34, .12), DIM, .01); g.poly([[-.6, .3], [.6, .3], [.55, .38], [-.55, .38]], TRIM, .01); seam(g, [[-.84, .62], [.84, .62]]); });
    },
    parts(a) { a(rbox(.24, .04, 1.44, .018), 'paint', -2.02, 1.2, 0, 0, 0, -.1); for (const s of [-1, 1]) { a(rbox(.24, .1, .03, .012), 'paint', -2.02, 1.2, s * .72); a(rbox(.11, .2, .045, .018), 'paint', -2.0, 1.09, s * .46); } a(pipe(.075), MAT.pipe, -2.12, .27, .46, 0, 0, PI / 2); },
  },
  { // Countach
    id: 'toro', mirror: [.72, .9], name: 'Toro', type: 'The wedge from the future.', wheel: 'phone',
    paints: [['Yellow', '#f0bd1b'], ['White', '#eceae5'], ['Red', '#cc1a20'], ['Black', '#202124']],
    body: {
      x: [-2.05, 2.06], bot: [[-2.05, .46], [-1.7, .24], [-1, .17], [2.06, .16]], belt: .5, lean: .3, tuck: .06, bow: [.1, .02], end: .035, endR: .03, cap: .4, ridge: [.62, .82],
      edge: [[-2.05, .8], [-1.8, .85], [-1.2, .875], [-.5, .855], [.2, .805], [.7, .78], [1.0, .782], [1.3, .72], [1.7, .576], [2.06, .4]],
      mid: [[-2.05, .8], [-1.8, .86], [-.5, .86], [.8, .8], [1.05, .775], [1.4, .68], [1.75, .55], [2.06, .4]],
      plan: [[-2.05, .93], [-1.2, .95], [-.3, .92], [.6, .92], [1.3, .92], [2.06, .82]], rc: [[-2.05, .03], [0, .04], [2.06, .03]], crown: .004,
    },
    cabin: {
      x: [-2.0, 1.14], bot: .5, belt: .82, lean: .8, bow: [.05, 0], end: .02, endR: .02, rc: .035, crown: .008, ridge: [0, 1],
      edge: [[-2.0, .82], [-1.5, .925], [-1.05, 1.0], [-.7, 1.045], [-.1, 1.065], [.2, 1.055], [.33, 1.03], [1.0, .795], [1.14, .73]],
      plan: [[-2.0, .7], [-1.0, .75], [-.3, .77], [.4, .755], [1.14, .62]],
    },
    extra: [{ x: [-1.62, -.62], bot: .8, edge: [[-1.62, .87], [-1.0, .99], [-.62, 1.03]], plan: .84, lean: .5, belt: .85, rc: .03, end: .02, endR: .02, crown: 0, ridge: [0, 1] }],
    wheels: { f: 1.2, r: -1.27, R: .365, Rf: .335, w: .34, ff: .06, fr: .075, band: .1 }, door: [-.32, .72], seat: .38, lamp: { pop: 1, lid: [1.28, 1.58, .45, .76], h: .13 },
    print(t, d) {
      t.sides(g => {
        pane(g, [[-.28, .875], [.78, .835], [.32, .985], [.22, 1.0], [-.28, 1.01]]); g.poly([[-.6, .87], [-.4, .87], [-.4, 1.0], [-.6, .99]], TRIM, .01); 
        seam(g, [[d[0], .24], [d[0], .85]]); seam(g, [[d[1], .24], [d[1], .8]]); seam(g, [[d[0], .24], [d[1], .24]]); g.poly([[-.52, .56], [-.1, .64], [.3, .685], [-.1, .74], [-.52, .79]], TRIM, .012); g.poly([[.04, .67], [.3, .685], [.04, .72]], SEAM, .002);
        g.line([[-.8, .27], [.9, .22]], TRIM, .05);
      });
      t.on('G', g => {
        wind(g, [[.36, -.52], [1.02, -.5], [1.02, .5], [.36, .52]]); for (let i = 0; i < 5; i++) g.line([[-1.62 + i * .13, -.3], [-1.62 + i * .13, .3]], TRIM, .05); });
      t.on('T', g => {
        for (let i = 0; i < 5; i++) { for (const s of [-1, 1]) g.line([[-1.5 + i * .12, s * .62], [-1.5 + i * .12, s * .76]], TRIM, .04); }
        pair(g, [[1.1, .42], [2.0, .3]]); for (const s of [-1, 1]) { g.poly([[1.74, s * .46], [1.86, s * .45], [1.86, s * .74], [1.74, s * .75]], TRIM, .008); }
      });
      t.on('F', g => { g.poly(box(0, .24, .7, .07), TRIM, .01); mix2(g, box(.6, .27, .26, .06), AMB, .01); });
      t.on('B', g => { g.poly([[-.8, .55], [.8, .55], [.76, .75], [-.76, .75]], TRIM, .012); mix2(g, box(.5, .65, .3, .11), REDL, .01); mix2(g, box(.69, .65, .05, .11), AMB, .008); });
    },
    parts(a) {
      const v = new THREE.Shape(); v.moveTo(-1.55, 0); v.quadraticCurveTo(-1.57, .55, -1.68, .87); v.lineTo(-1.97, .87); v.quadraticCurveTo(-1.86, .5, -1.84, 0); v.quadraticCurveTo(-1.86, -.5, -1.97, -.87); v.lineTo(-1.68, -.87); v.quadraticCurveTo(-1.57, -.55, -1.55, 0);
      a(new THREE.ExtrudeGeometry(v, { depth: .02, bevelSize: .012, bevelThickness: .01, bevelSegments: 3, curveSegments: 24 }).rotateX(PI / 2), 'paint', 0, 1.14, 0, 0, 0, 0); // delta wing
      for (const s of [-1, 1]) { a(rbox(.16, .24, .04, .016), 'paint', -1.92, .955, s * .42, 0, 0, -.2); for (const z of [.3, .42]) a(pipe(.045), MAT.pipe, -1.9, .36, s * z, 0, 0, PI / 2); } },
  },
  { // Charger, late 1960s
    id: 'fauve', mirror: [.6, 1.08], chrome: 1, name: 'Beast', type: 'The bad boy.', wheel: 'mag',
    paints: [['Black with white stripe', '#202124', '#efede7'], ['Orange', '#e4601d', '#202124'], ['Purple with white stripe', '#563079', '#efede7'], ['Red with white stripe', '#b5161d', '#efede7']],
    body: {
      x: [-2.44, 2.44], bot: [[-2.44, .47], [-2.2, .37], [-1.6, .3], [-1, .27], [1.2, .28], [1.95, .33], [2.2, .4], [2.44, .5]], belt: .72, lean: .12, tuck: .07, bow: [.05, .06], end: .045, endR: .04, cap: .4, ridge: [.6, .92],
      edge: [[-2.44, .87], [-2.1, .89], [-1.85, .93], [-1.35, 1.0], [-.9, 1.005], [-.35, .985], [.75, .99], [1.3, 1.0], [1.77, .985], [2.14, .94], [2.44, .88]],
      mid: [[-2.44, .885], [-1.85, .95], [-.9, .99], [.75, 1.0], [1.3, 1.02], [1.8, 1.0], [2.14, .955], [2.44, .89]],
      plan: [[-2.44, .83], [-1.8, .885], [-1.1, .905], [-.2, .87], [.6, .87], [1.4, .905], [2.0, .885], [2.44, .84]], rc: .045, crown: .014,
    },
    cabin: {
      x: [-1.9, .94], bot: .75, belt: .98, lean: .38, bow: [.13, .05], end: .02, endR: .02, rc: [[-1.9, .04], [-.8, .08], [.9, .05]], crown: .028, ridge: [0, 1],
      edge: [[-1.9, .92], [-1.45, 1.12], [-1.0, 1.29], [-.8, 1.325], [-.4, 1.345], [.26, 1.35], [.42, 1.32], [.84, 1.035], [.94, .96]],
      plan: [[-1.9, .6], [-1.0, .74], [-.4, .75], [.4, .75], [.94, .71]],
    },
    extra: [
      { x: [2.28, 2.455], bot: .5, edge: .565, plan: .84, bow: [.06, 0], rc: .025, end: .03, crown: 0, get mat() { return MAT.silver; } },
      { x: [-2.455, -2.28], bot: .5, edge: .57, plan: .83, bow: [0, .07], rc: .025, end: .03, crown: 0, get mat() { return MAT.silver; } },
    ],
    wheels: { f: 1.53, r: -1.24, R: .365, w: .3, ff: .02, fr: .02, band: .08 }, door: [-.42, .7], lamp: { hid: [.5, .68], p: [2.43, .72], s: [.03, .062, .062] },
    print(t, d, c, alt) {
      const B = ink(alt); t.sides(g => { g.poly([[-2.26, .2], [-2.02, .2], [-2.02, 1.1], [-2.26, 1.1]], B); for (const x of [-2.3, -1.98]) g.line([[x, .2], [x, 1.1]], B, .018); });
      t.on('T', g => { g.poly([[-2.26, -1], [-2.02, -1], [-2.02, 1], [-2.26, 1]], B); for (const x of [-2.3, -1.98]) g.line([[x, -1], [x, 1]], B, .018); });
      t.sides(g => {
        pane(g, [[-.34, 1.045], [.64, 1.04], [.3, 1.27], [-.34, 1.27]]); pane(g, [[-.88, 1.05], [-.46, 1.045], [-.46, 1.265], [-.62, 1.23]]);
        seam(g, [[d[0], .36], [d[0], 1.0]]); seam(g, [[d[1], .36], [d[1], 1.0]]); seam(g, [[d[0], .36], [d[1], .36]]); g.line([[-.34, .87], [-.2, .87]], SILVER, .024);
        seam(g, [[-1.96, .7], [2.4, .755]], .014); for (const [a, b] of [[.54, .68], [.74, .89]]) seam(g, [[.45, b + .01], [.6, b], [.62, (a + b) / 2], [.6, a], [.42, a - .01]], .022);
        g.poly(box(2.08, .61, .13, .055), AMB, .008); g.poly(box(-2.14, .54, .1, .05), REDL, .008); g.line([[-.85, .32], [1.12, .34]], TRIM, .03);
      });
      t.on('G', g => { wind(g, [[.44, -.52], [.8, -.6], [.8, .6], [.44, .52]]); pane(g, [[-1.44, -.46], [-1.0, -.49], [-1.0, .49], [-1.44, .46]]); });
      t.on('T', g => { pair(g, [[.96, .66], [2.36, .64]]); for (const s of [-1, 1]) seam(g, [[1.5, s * .58], [1.86, s * .56], [1.9, s * .5], [1.9, s * .24], [1.86, s * .18], [1.46, s * .16]], .016); seam(g, [[-1.72, -.6], [-1.72, .6]]); });
      t.on('F', g => { g.poly(box(0, .72, 1.52, .17), SILVER, .024); g.poly(box(0, .72, 1.52, .17), TRIM, .006); g.line([[0, .64], [0, .8]], SILVER, .03); slats(g, -.75, .75, .64, .8, 8); g.line([[0, .64], [0, .8]], SILVER, .03); mix2(g, box(.6, .43, .12, .04), AMB, .008); });
      t.on('B', g => { g.poly(box(0, .72, 1.5, .17), TRIM, .02); mix2(g, box(.4, .72, .6, .06), REDL, .016); });
    },
    parts(a) { for (const s of [-1, 1]) a(pipe(.045), MAT.pipe, -2.26, .36, s * .5, 0, 0, PI / 2); },
  },
  { // Chiron
    id: 'zenith', caliper: '#3d7fd0', mirror: [.66, .98], name: 'Zenith', type: 'Two-tone excess.', wheel: 'multi',
    paints: [['Two-tone blue', '#4386d6', '#16294f'], ['Black and red', '#b5161d', '#202124'], ['White and blue', '#eceae5', '#27519d'], ['Black and orange', '#ea6a1c', '#202124']],
    body: {
      x: [-2.24, 2.26], bot: [[-2.24, .36], [-1.85, .17], [2.0, .15], [2.26, .17]], belt: .5, lean: .22, tuck: .05, bow: [.3, .2], end: .08, endR: .06, cap: .5, ridge: [.45, .92],
      edge: [[-2.24, .8], [-2.0, .87], [-1.4, .935], [-.9, .895], [-.4, .85], [.3, .85], [.8, .865], [1.2, .865], [1.5, .835], [1.85, .76], [2.12, .67], [2.26, .59]],
      mid: [[-2.24, .82], [-1.6, .9], [.9, .88], [1.2, .85], [1.6, .79], [2.0, .705], [2.26, .62]],
      plan: [[-2.24, .84], [-1.85, .92], [-1.35, .945], [-.4, .92], [.4, .92], [1.3, .935], [1.8, .9], [2.26, .82]], rc: [[-2.24, .06], [-1.4, .12], [0, .08], [1.3, .13], [2.26, .07]], crown: .015,
    },
    cabin: {
      x: [-2.06, 1.2], bot: .5, belt: .86, lean: .55, bow: [.42, .1], end: .02, endR: .02, rc: [[-2.06, .05], [-1.0, .12], [.4, .13], [1.2, .04]], crown: .04, ridge: [0, 1],
      edge: [[-2.06, .84], [-1.6, .95], [-1.0, 1.08], [-.5, 1.155], [-.1, 1.175], [.2, 1.155], [.5, 1.08], [.9, .945], [1.2, .83]],
      plan: [[-2.06, .5], [-1.3, .56], [-.7, .67], [0, .72], [.6, .71], [1.2, .62]],
    },
    wheels: { f: 1.33, r: -1.41, R: .365, Rf: .35, w: .34, ff: .03, fr: .035, band: .1 }, door: [-.44, .78], seat: .4,
    lamp: { dir: .55, q: [[2.17, .57, .34], [1.96, .58, .8], [1.86, .665, .81], [2.13, .635, .34]], r: [.015, .03, .02, .015], cover: 1, parts: [['head', .06, .25, .2, .8], ['head', .3, .49, .2, .8], ['head', .54, .73, .2, .8], ['head', .78, .94, .2, .8]] },
    print(t, d, c, alt) {
      const D = ink(alt), C = bend([[.86, .9], [.5, 1.03], [.1, 1.1], [-.3, 1.1], [-.64, 1.03], [-.84, .88], [-.84, .72], [-.68, .53], [-.36, .39], [.1, .315], [.9, .28]], 80);
      t.sides(g => { g.poly([...C, [.9, .1], [-2.6, .1], [-2.6, 1.6], [.86, 1.6]], D); }); t.on('G', g => g.poly(box(0, 0, 6, 3), D)); t.on('T', g => g.poly([[-2.8, -2], [-.7, -2], [-.7, 2], [-2.8, 2]], D)); t.on('B', g => g.poly(box(0, 1, 4, 4), D));
      t.sides(g => {
        pane(g, [[-.38, .885], [.7, .9], [.42, 1.0], [.1, 1.05], [-.38, 1.05]]); pane(g, [[-.74, .89], [-.5, .885], [-.5, 1.03], [-.62, .99]]); g.poly([[-.76, .8], [-.58, .8], [-.4, .5], [-.56, .55], [-.72, .68]], TRIM, .01);
        seam(g, [[d[0], .3], [d[0], .86]]); seam(g, [[d[1], .3], [d[1], .87]]); g.line(C, SILVER, .034); g.line([[-.3, .68], [-.12, .68]], SILVER, .022); g.line([[-1.0, .2], [.92, .2]], TRIM, .05);
      });
      t.on('G', g => { wind(g, [[.46, -.5], [.98, -.56], [1.08, -.3], [1.12, 0], [1.08, .3], [.98, .56], [.46, .5]]); for (const s of [-1, 1]) g.poly(box(-1.12, s * .22, .34, .24), TRIM, .03); g.line([[-2, 0], [.4, 0]], SILVER, .016); });
      t.on('T', g => { pair(g, bend([[1.16, .72], [1.6, .52], [2.0, .26], [2.2, .16]])); });
      t.on('F', g => {
        mix2(g, [[.27, .2], [.76, .22], [.76, .4], [.27, .44]], TRIM, .016); const H = bend([[-.17, .2], [-.21, .36], [-.2, .5], [-.12, .6], [0, .63], [.12, .6], [.2, .5], [.21, .36], [.17, .2]]);
        g.poly(H, SILVER, .034); g.poly(H, TRIM, .004); for (let i = -2; i < 3; i++) g.line([[i * .065, .22], [i * .065, .59 - abs(i) * .03]], DIM, .008);
      });
      t.on('B', g => { g.poly([[-.8, .52], [.8, .52], [.78, .76], [-.78, .76]], TRIM, .02); g.line([[-.78, .67], [.78, .67]], REDL, .034); g.poly([[-.6, .22], [.6, .22], [.66, .42], [-.66, .42]], TRIM, .02); });
    },
    parts(a) { for (const s of [-1, 1]) { const o = a(pipe(.075), MAT.pipe, -2.14, .34, s * .09, 0, 0, PI / 2); o.scale.x = .8; } },
  },
  { // Supra A80
    id: 'shogun', caliper: '#c4141f', mirror: [.6, 1.0], name: 'Shogun', type: 'The tuner star.', wheel: 'five',
    paints: [['Orange with black and green stripe', '#ef6a14', '#202124'], ['White', '#eceae5'], ['Red', '#bf1a22'], ['Black', '#202124']],
    body: {
      x: [-2.24, 2.25], bot: [[-2.24, .34], [-1.8, .22], [-1, .19], [1.8, .16], [2.25, .13]], belt: .55, lean: .14, tuck: .06, bow: [.36, .19], end: .1, endR: .1, cap: .55, ridge: [.45, .92],
      edge: [[-2.24, .86], [-2.0, .93], [-1.5, .95], [-1.0, .93], [-.5, .885], [.2, .865], [.8, .875], [1.2, .87], [1.5, .815], [1.85, .69], [2.1, .575], [2.25, .5]],
      mid: [[-2.24, .89], [-2.0, .96], [-1.4, .98], [.7, .9], [1.0, .885], [1.4, .83], [1.8, .71], [2.1, .58], [2.25, .5]],
      plan: [[-2.24, .76], [-1.8, .85], [-1.2, .875], [-.4, .85], [.6, .85], [1.2, .87], [1.7, .85], [2.02, .8], [2.25, .67]], rc: [[-2.24, .08], [-1.2, .12], [0, .09], [1.2, .13], [2.25, .08]], crown: .018,
    },
    cabin: {
      x: [-1.8, .92], bot: .6, belt: .9, lean: .52, bow: [.24, .12], end: .02, endR: .02, rc: [[-1.8, .05], [-1, .11], [.2, .12], [.92, .05]], crown: .035, ridge: [0, 1],
      edge: [[-1.8, .95], [-1.5, 1.03], [-1.0, 1.165], [-.6, 1.24], [-.3, 1.26], [0, 1.245], [.2, 1.195], [.72, .955], [.92, .85]],
      plan: [[-1.8, .56], [-1.0, .67], [-.4, .725], [.25, .725], [.92, .66]],
    },
    wheels: { f: 1.28, r: -1.27, R: .35, Rf: .34, w: .31, ff: .03, fr: .04, band: .11 }, door: [-.56, .62],
    lamp: { dir: .5, view: .12, tint: 'smoked', o: [[.306, .768, .035], [.385, .768, .06], [.458, .7, .06], [.465, .5, .15], [.455, .38, .05], [.39, .325, .05], [.318, .335, .035], [.291, .4, .04], [.293, .57, .2]], cover: 1, parts: [['head', .38, .434, .067], ['head', .375, .576, .052], ['head', .373, .688, .037]] },
    marks: [['edge', [[.34, .55, .03], [.36, .74, .03], [.26, .75, .06], [.19, .66, .05], [.2, .565, .03]], .004], ['smoke', [[.3, .575, .012], [.312, .69, .012], [.336, .692, .012], [.325, .577, .012]], .009]],
    print(t, d, c, alt) {
      if (alt) t.sides(g => {
        const K = ink(alt), Y = ink('#c9d63a'); g.poly(bend([[-.84, .7], [-.4, .62], [.2, .58], [.82, .6], [.3, .5], [-.3, .42], [-.8, .36]], 70), K);
        g.poly(bend([[-.82, .52], [-.3, .5], [.6, .565], [0, .44], [-.8, .4]], 60), Y);
      });
      t.sides(g => {
        pane(g, [[-.5, .925], [.62, .915], [.24, 1.1], [.02, 1.17], [-.5, 1.185]]); pane(g, [[-1.08, .955], [-.64, .93], [-.64, 1.175], [-.84, 1.1]]);
        seam(g, [[d[0], .28], [d[0], .9]]); seam(g, [[d[1], .28], [d[1], .88]]); seam(g, [[d[0], .28], [d[1], .28]]); g.line([[-.46, .8], [-.32, .8]], TRIM, .026); g.poly([[.8, .4], [.86, .62], [.92, .62], [.86, .4]], TRIM, .006);
      });
      t.on('G', g => { wind(g, [[.26, -.46], [.76, -.56], [.76, .56], [.26, .46]]); pane(g, [[-1.6, -.42], [-.88, -.47], [-.88, .47], [-1.6, .42]]); });
      t.on('T', g => { pair(g, bend([[.86, .7], [1.2, .745], [1.6, .745], [1.86, .715], [1.93, .7]])); seam(g, [[1.985, -.36], [1.985, .36]]); });
      t.on('F', g => { g.path('M-.46 .325 L.46 .325 C.47 .27 .4 .205 .33 .2 L-.33 .2 C-.4 .205 -.47 .27 -.46 .325Z', TRIM); slats(g, -.38, .38, .21, .32, 4); });
      t.on('B', g => { mix2(g, box(.5, .72, .4, .11), TRIM, .035); mix2(g, box(.36, .72, .001, .001), REDL, .058); mix2(g, box(.5, .72, .001, .001), REDL, .058); mix2(g, box(.64, .72, .001, .001), AMB, .05); g.poly(box(0, .56, .34, .1), DIM, .01); seam(g, [[-.8, .5], [.8, .5]]); });
    },
    parts(a) { // one-piece hoop spoiler
      const hoop = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.03, -.3, -.74], [.02, -.16, -.705], [0, -.05, -.635], [-.008, -.008, -.5], [-.01, 0, -.25], [-.01, .004, 0], [-.01, 0, .25], [-.008, -.008, .5], [0, -.05, .635], [.02, -.16, .705], [.03, -.3, .74]].map(p => new THREE.Vector3(...p))), 90, .021, 12); hoop.scale(5, 1, 1); hoop.computeVertexNormals(); a(hoop, 'paint', -1.98, 1.235, 0, 0, 0, -.06); a(pipe(.075), MAT.pipe, -2.1, .28, .46, 0, 0, PI / 2); },
  },
  { // GT40
    id: 'mistral', mirror: [.42, .84], black: 1, name: 'Mistral', type: 'Queen of the 24 Hours.', wheel: 'race',
    paints: [['Sky blue and orange', '#6db3d4', '#e07d1a'], ['Black with silver stripes', '#202124', '#c3c7cc'], ['Red with white stripes', '#b5161d', '#efede7'], ['White with blue stripes', '#eceae5', '#234a96']],
    body: {
      x: [-2.06, 2.09], bot: [[-2.06, .4], [-1.85, .22], [-1.4, .15], [1.85, .15], [2.09, .17]], belt: .46, lean: .16, tuck: .05, bow: [.26, .04], end: .07, endR: .03, cap: .45, ridge: [.42, .9],
      edge: [[-2.06, .75], [-1.8, .785], [-1.4, .865], [-1.0, .825], [-.7, .77], [0, .735], [.5, .73], [.85, .755], [1.15, .745], [1.4, .695], [1.7, .575], [1.95, .475], [2.09, .42]],
      mid: [[-2.06, .74], [-1.8, .765], [-1.4, .8], [-.7, .78], [.7, .74], [1.0, .7], [1.4, .605], [1.8, .505], [2.09, .415]],
      plan: [[-2.06, .74], [-1.75, .855], [-1.3, .875], [-.7, .83], [.4, .82], [1.0, .855], [1.5, .83], [1.85, .745], [2.09, .64]], rc: [[-2.06, .05], [-1.4, .12], [0, .07], [1.1, .13], [2.09, .05]], crown: .012,
    },
    cabin: {
      x: [-1.5, .78], bot: .5, belt: .75, lean: .55, bow: [.3, .06], end: .02, endR: .02, rc: [[-1.5, .04], [-.6, .07], [.1, .07], [.78, .04]], crown: .03, ridge: [0, 1],
      edge: [[-1.5, .81], [-1.25, .88], [-1.0, .945], [-.78, 1.0], [-.55, 1.02], [-.05, 1.02], [.12, .985], [.6, .785], [.78, .7]],
      plan: [[-1.5, .5], [-.9, .62], [-.3, .69], [.2, .71], [.78, .66]],
    },
    wheels: { f: 1.06, r: -1.44, R: .35, Rf: .33, w: .33, ff: .03, fr: .04, band: .1 }, door: [-.54, .46], seat: .36,
    marks: [['edge', [[.487, .61, .003], [.459, .74, .3], [.428, .86, .003], [.452, .86, .003], [.482, .74, .3], [.497, .61, .003]], .007, 0], ['edge', [[.375, .765, .03], [.335, .57, .025], [.205, .56, .045], [.21, .675, .05]], .006], ['glass', [[.362, .74, .025], [.325, .58, .02], [.216, .572, .035], [.221, .668, .04]], .01], ['amber', [[.255, .615, .028], [.255, .671, .028], [.311, .671, .028], [.311, .615, .028]], .016]],
    lamp: { dir: 0, tint: 'bowl', o: [[.49, .555, .04], [.49, .705, .06], [.565, .806, .07], [.655, .817, .03], [.6745, .792, .03], [.6845, .73, .12], [.673, .61, .12], [.648, .515, .03]], cover: 1, pr: .034, parts: [['head', .562, .762, .532, .636]] },
    print(t, d, c, alt) {
      const A = ink(alt), one = c === '#6db3d4'; bands(t, one ? [[-.135, .135]] : twin(.035, .17), A);
      if (one) { // livery: the stripe flares under the headlights and covers the whole bumper
        const e = bend([[1.68, .135], [1.79, .16], [1.87, .25], [1.915, .4], [1.925, .6], [1.9, .95]]), low = [[1.4, .432], [1.66, .44], [1.76, .455], [1.82, .462], [1.92, .488]];
        t.on('T', g => { g.poly([...e, [2.3, .95], [2.3, -.95], ...e.map(([x, z]) => [x, -z]).reverse()], A); for (const s of [-1, 1]) g.line([[.6, s * .135], ...e.map(([x, z]) => [x, s * z])], TRIM, .02); });
        t.on('G', g => { for (const s of [-1, 1]) g.line([[-2, s * .135], [.2, s * .135]], TRIM, .02); });
        t.on('F', g => g.poly(box(0, .3, 4, 1), A)); t.sides(g => { g.poly([[1.4, .1], [2.4, .1], [2.4, .6], [1.96, .6], ...[...low].reverse()], A); g.line(low, TRIM, .018); });
      } else t.sides(g => { g.line([[-1.0, .235], [.72, .235]], A, .06); });
      t.sides(g => {
        pane(g, [[-.48, .775], [.34, .77], [.06, .95], [-.02, .975], [-.48, .98]]); g.poly([[-.76, .52], [-.62, .54], [-.62, .69], [-.8, .7]], TRIM, .012); g.poly([[-1.06, .83], [-.7, .8], [-.7, .93], [-.8, .92]], TRIM, .01);
        g.disc(-.04, .47, .185, WHITE); g.text('6', -.04, .47, .3, TRIM);
        seam(g, [[d[0], .2], [d[0], .76]]); seam(g, [[d[1], .2], [d[1], .74]]); seam(g, [[-2.2, .5], [-1.86, .5]]);
      });
      t.on('G', g => { wind(g, [[.16, -.48], [.64, -.57], [.64, .57], [.16, .48]]); pane(g, [[-1.3, -.38], [-.84, -.43], [-.84, .43], [-1.3, .38]]); });
      t.on('T', g => { // recessed hood panel, with the roundel and the number
        const R = (x0, x1, z, c) => rounded([[x0, -z, c], [x0, z, c], [x1, z * 1.06, c], [x1, -z * 1.06, c]]);
        g.poly(R(1.12, 1.52, .345, .03), { c: 'rgba(0,0,0,.13)', r: PAINT, h: .45 }, .01); g.disc(1.32, 0, .215, WHITE); g.text('6', 1.32, 0, .36, TRIM, -PI / 2);
        g.line([[1.53, -.36], [1.53, .36]], { c: 'rgba(0,0,0,.45)', r: .8, h: .1 }, .02); g.line(R(1.0, 1.68, .4, .05), SEAM, .009, 1);
        for (const s of [-1, 1]) { g.poly([[1.28, s * .5], [1.24, s * .57], [1.33, s * .545]], TRIM, .008); for (const [x, z] of [[1.04, .36], [1.62, .385]]) g.disc(x, s * z, .014, SILVER); }
        g.poly([[.84, -.055], [.84, .055], [.93, 0]], TRIM, .008); for (let i = 0; i < 3; i++) for (const z of [-.2, 0, .2]) g.poly(box(-1.62 + i * .09, z, .035, .09), TRIM, .012); });
      t.on('F', g => { g.poly(box(0, .262, .74, .085), TRIM, .022); g.line([[-.37, .262], [.37, .262]], { c: '#4a4d53', r: .4, h: .8 }, .011); g.disc(0, .25, .024, AMB); mix2(g, [[.47, .235], [.49, .235], [.49, .29], [.47, .29]], TRIM, .022); });
      t.on('B', g => { g.poly([[-.42, .47], [.42, .47], [.42, .63], [-.42, .63]], TRIM, .02); mix2(g, box(.6, .58, .001, .001), TRIM, .075); mix2(g, box(.6, .58, .001, .001), REDL, .06); });
    },
    parts(a) { for (const s of [-1, 1]) a(pipe(.055), MAT.pipe, -2.02, .43, s * .1, 0, 0, PI / 2); },
  },
  { // Cybertruck: flat steel sheets, folded instead of cast (real dimensions x 0.84, to sit next to the others)
    id: 'facette', mirror: [.93, 1.05], black: 1, box: 1, name: 'Facet', type: 'Drawn with a ruler.', wheel: 'truck',
    paints: [['Steel', '#b3b7bc'], ['Stealth black', '#26272a'], ['White', '#eceae5'], ['Copper', '#b8683a']],
    body: { x: [-2.39, 2.39], bot: .3, edge: [[-2.39, 1.11], [.262, 1.505], [2.27, .925], [2.39, .89]], plan: .85 },
    get sheets() {
      const { A, F, R, N, cr, side, sail, roof } = STEEL, [d0, d1] = this.door, lip = .075, L = .045;
      const S = l => l.map(([x, y]) => [x, y, y > cr(x) + 1e-6 ? sail(x, y) : side(x, y)]), arch = a => [[a - .5, .46], [a - .27, .8], [a + .27, .8], [a + .402, .605]], back = a => [[a - .402, .605], [a - .27, .8], [a + .27, .8], [a + .5, .46]], up = x => [x, roof(x) - lip], { f, r } = this.wheels, m = ([x, y, z]) => [x, y, -z];
      return [
        ['S', S([[R[0], R[1]], [R[0], .605], ...back(r), [d0, .46], [d0, cr(d0)]])], ['S', S([[d0, cr(d0)], [d0, .46], [d1, .46], [d1, cr(d1)]]), 1], ['S', S([[d1, cr(d1)], [d1, .46], ...arch(f), [F[0], .605], [F[0], F[1]]])],
        ['S', [R, [d0, cr(d0), side(d0, cr(d0))], ...[up(d0), up(A[0]), up(d1)].map(([x, y]) => [x, y, sail(x, y)]), [d1, cr(d1), side(d1, cr(d1))], F, A]],
        ['S', [[d0, cr(d0), side(d0, cr(d0))], [d1, cr(d1), side(d1, cr(d1))], ...[up(d1), up(A[0]), up(d0)].map(([x, y]) => [x, y, sail(x, y)])], 1],
        ['T', [A, F, N, m(N), m(F), m(A)]], ['T', [R, A, m(A), m(R)]],
        ...[1, -1].map(s => ['F', [[F[0], F[1] - L, F[2] * s], [N[0], N[1] - L, N[2] * s], [N[0], .605, N[2] * s], [F[0], .605, F[2] * s]]]), ['F', [[N[0], N[1] - L, N[2]], [N[0], N[1] - L, -N[2]], [N[0], .605, -N[2]], [N[0], .605, N[2]]]],
        ['B', [R, m(R), [R[0], .605, -side(R[0], .605)], [R[0], .605, side(R[0], .605)]]],
      ];
    },
    wheels: { f: 1.648, r: -1.405, R: .374, w: .3, ff: .03, fr: .03, band: .1 }, door: [.136, 1.018],
    lamp: { get bars() { // the light blade under the hood, and the two slits above the bumper
      const { F, N } = STEEL, L = .045, e = .004, q = (a, b, h, o = 0) => [[a[0] + o, a[1], a[2]], [b[0] + o, b[1], b[2]], [b[0] + o, b[1] - h, b[2]], [a[0] + o, a[1] - h, a[2]]];
      return [q(F, N, L), q(N, [N[0], N[1], 0], L), q([2.322, .596, .775], [2.413, .596, .56], .026, e), q([2.413, .596, .56], [2.413, .596, .4], .026, e)];
    } },
    print(t, d, c) {
      const { cr, roof } = STEEL, up = (x, o) => [x, roof(x) - o], lo = (x, o) => [x, cr(x) + o];
      t.sides(g => {
        const k = .062, G = [lo(-.72, .022), up(-.54, k), up(.262, k), lo(1.62, .022)];
        g.poly(G, EDGE, .012); g.poly([lo(-.66, .035), up(-.51, k + .014), up(.1, k + .014), lo(.1, .035)], GLASS); g.poly([lo(.165, .035), up(.165, k + .014), up(.262, k + .014), up(.985, k + .014), lo(.985, .035)], GLASS); g.poly([lo(1.045, .035), up(1.045, k + .014), lo(1.54, .035)], GLASS);
        for (const x of [...d, -.66]) seam(g, [[x, .4], lo(x, 0)], .011); seam(g, [lo(d[0], 0), up(d[0], .07)], .011);
        g.line([lo(-2.4, 0), lo(2.4, 0)], { c: 'rgba(255,255,255,.4)', r: PAINT }, .012); // light catching the folds
        g.line([up(-2.4, .006), up(.262, .006), up(2.4, .006)], { c: 'rgba(255,255,255,.4)', r: PAINT }, .012);
      });
      t.on('T', g => {
        const w = x => STEEL.half(x), Q = (x0, x1, m0, m1) => [[x0, -w(x0) + m0], [x1, -w(x1) + m1], [x1, w(x1) - m1], [x0, w(x0) - m0]];
        g.poly(Q(-2.33, .262, .055, .05), { c: '#2b2d31', r: .7, h: .8 }); for (let i = 1; i < 22; i++) { const x = -2.33 + i * .078; g.line([[x, -w(x) + .07], [x, w(x) - .07]], { c: '#1b1c1f', r: .8, h: .3 }, .01); } // roller cover of the bed
        g.poly(Q(-.58, 1.76, .05, .06), EDGE); g.poly(Q(-.55, .235, .065, .065), GLASS); g.poly(Q(.29, 1.71, .065, .08), GLASS); g.poly(Q(1.6, 1.71, .08, .08), { ...GLASS, c: '#15171a' });
        g.line([[1.68, w(1.68) - .13], [.42, w(.42) - .1]], EDGE, .03); // the single giant wiper
        seam(g, Q(1.79, 1.8, 0, 0), .01);
      });
      t.on('F', g => { mix2(g, [[.535, .5], [.545, .5], [.545, .9], [.535, .9]], { c: 'rgba(0,0,0,.14)', r: PAINT }); });
      t.on('B', g => { g.poly(box(0, 1.07, 1.62, .07), TRIM, .004); g.line([[-.8, 1.09], [.8, 1.09]], REDL, .022); mix2(g, box(.72, .615, .16, .03), REDL); seam(g, [[-.85, 1.028], [.85, 1.028]]); });
    },
    parts(a) {
      const mir = l => [...l, ...l.map(([x, z]) => [x, -z]).reverse()], K = MAT.clad;
      a(slab(mir([[2.0, .845], [2.29, .845], [2.41, .56]]), mir([[2.1, .87], [2.3, .87], [2.435, .57]]), .604, .56), MAT.dark);                                     // front bumper
      a(slab(mir([[2.05, .87], [2.3, .87], [2.435, .57]]), mir([[2.16, .87], [2.27, .85], [2.39, .56]]), .57, .3), K);
      a(slab(mir([[2.38, .5], [2.437, .5]]), mir([[2.38, .5], [2.425, .5]]), .5, .41), MAT.dark);
      a(slab(mir([[-2.42, .8], [-2.31, .87], [-1.82, .87]]), mir([[-2.34, .74], [-2.26, .84], [-1.93, .87]]), .604, .3), K);                                       // rear bumper
      for (const s of [-1, 1]) {
        const o = l => l.map(([x, z]) => [x, z * s]); a(slab(o([[-.93, .85], [1.17, .85], [1.17, .6], [-.93, .6]]), o([[-.93, .8], [1.17, .8], [1.17, .6], [-.93, .6]]), .47, .27), K);                       // sill
        for (const x of [this.wheels.f, this.wheels.r]) { // angular fenders and dark wheel wells
          const out = [[-.6, .3], [-.585, .47], [-.325, .866], [.325, .866], [.585, .47], [.6, .3]], inn = [[.5, .3], [.5, .46], [.27, .8], [-.27, .8], [-.5, .46], [-.5, .3]], sh = l => { const q = new THREE.Shape(); l.forEach(([u, v], i) => i ? q.lineTo(u * KX, v) : q.moveTo(u * KX, v)); q.closePath(); return q; };
          a(new THREE.ExtrudeGeometry(sh([...out, ...inn]), { depth: .09, bevelSize: .014, bevelThickness: .02, bevelSegments: 1, steps: 1 }), K, x, 0, s > 0 ? .79 : -.88);
          const w = new THREE.ExtrudeGeometry(sh(inn), { depth: .34, bevelEnabled: false }), m = MAT.black.clone(); m.side = THREE.BackSide; a(w, m, x, 0, s > 0 ? .47 : -.81);
        }
      }
    },
  },
  { // open-wheeler, late 1980s
    id: 'apex', name: 'Apex', type: 'The Sunday racer.', wheel: 'slick', formula: 1, wide: 1.5, tall: 1,
    says: { flash: 'Rain light', doors: 'Wave' }, // no headlights and no doors: a red light at the back, and a driver who waves
    paints: [['White and red', '#eceae5', '#dc3322'], ['Red', '#cc1a20', '#26272a'], ['Black and gold', '#202124', '#c9a24a', 'pin'], ['Blue and yellow', '#2350a8', '#f2c01d']],
    body: { // from the tip of the nose to the gearbox
      x: [-2.02, 2.2], bot: [[-2.02, .24], [-1.4, .1], [1.0, .1], [1.5, .15], [2.2, .13]], belt: .3, lean: .12, tuck: .02, bow: [.1, 0], end: .07, endR: .04, cap: .6, ridge: [.5, .95],
      edge: [[-2.02, .4], [-1.6, .45], [-.8, .55], [-.2, .6], [.45, .585], [.9, .53], [1.4, .42], [1.85, .305], [2.2, .235]],
      mid: [[-2.02, .41], [-1.6, .47], [-.8, .6], [.45, .635], [.9, .575], [1.4, .45], [1.85, .325], [2.2, .245]],
      plan: [[-2.02, .13], [-1.5, .18], [-.8, .27], [-.2, .31], [.4, .3], [.9, .255], [1.4, .205], [1.9, .165], [2.2, .145]], rc: [[-2.02, .05], [-.2, .06], [.5, .08], [1.4, .09], [2.2, .05]], crown: .012,
    },
    hole: [-.24, .5],
    extra: [
      { x: [-1.5, .4], bot: .07, belt: .3, lean: .06, tuck: .03, edge: [[-1.5, .34], [-1.1, .4], [-.5, .47], [.1, .5], [.4, .485]], plan: [[-1.5, .4], [-1.2, .5], [-.8, .64], [-.3, .7], [.4, .7]], rc: .07, end: .03, endR: .05, bow: [-.1, 0], crown: .008 }, // side pods
      { x: [-1.72, -.22], bot: .4, belt: .55, lean: .28, edge: [[-1.72, .46], [-1.3, .57], [-.9, .7], [-.5, .81], [-.22, .85]], plan: [[-1.72, .1], [-1.2, .19], [-.7, .255], [-.22, .27]], rc: [[-1.72, .05], [-.7, .12], [-.22, .13]], end: .03, endR: .05, crown: .012 }, // engine cover
    ],
    wheels: { f: 1.2, r: -1.62, R: .335, Rf: .32, w: .4, wf: .3, tf: .87, tr: .82 }, door: [-.2, .4],
    print(t, d, c, alt, pin) {
      const A = ink(alt), area = (g, x0, x1, h) => pin ? [x0, x1].forEach(x => abs(x) < 2 && g.line([[x, -h], [x, h]], A, .022)) : g.poly([[x0, -h], [x1, -h], [x1, h], [x0, h]], A); // blocks of colour, or thin gold lines
      t.on('T', g => {
        area(g, -.24, 1.18, .33); area(g, -2.4, -1.24, .8);
        g.text('7', 1.66, 0, .24, A, -PI / 2); pair(g, [[.4, .33], [-.6, .3]]); seam(g, [[1.42, -.4], [1.42, .4]]);
        for (const s of [1, -1]) for (let i = 0; i < 3; i++) g.line([[-.86 - i * .07, .4 * s], [-.9 - i * .07, .54 * s]], TRIM, .022); // cooling slots
      });
      t.sides(g => {
        if (pin) { g.line([[-1.24, 0], [-1.24, .7]], A, .022); g.line([[1.18, 0], [1.18, .7]], A, .022); g.line([[-1.24, .4], [.42, .43]], A, .018); } else { g.poly([[-.24, .7], [-.24, .505], [.43, .495], [.43, .05], [1.18, .05], [1.18, .7]], A); g.poly(box(-1.82, .35, 1.16, .7), A); }
        g.line([[-1.5, .085], [.4, .085]], TRIM, .05); seam(g, [[1.42, .1], [1.42, .5]]); seam(g, [[-1.6, .52], [-.3, .56]]);
        g.text('7', -.6, .27, .27, A);
      });
      t.on('F', g => mix2(g, [[.37, .15], [.62, .15], [.61, .41], [.37, .42]], TRIM, .02)); // radiator inlets
    },
    parts(a) {
      const V = (x, y, z) => new THREE.Vector3(x * KX, y, z), rod = (p, q, r = .014, m = MAT.black) => { const A = V(...p), B = V(...q), o = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 10); o.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); o.translate(...A.add(B).multiplyScalar(.5)); a(o, m); };
      const plate = (pts, m, z, d = .018) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * KX, y))); a(new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: .006, bevelThickness: .006, bevelSegments: 2 }), m, 0, 0, z - d / 2); };
      // front wing: main plane and flap, on both sides of the nose
      a(rbox(.27, .028, 1.4, .013), 'paint', 2.02, .125, 0, 0, 0, .06); a(rbox(.17, .022, 1.4, .01), 'paint', 1.79, .165, 0, 0, 0, -.3);
      for (const s of [-1, 1]) plate([[2.2, .05], [2.2, .13], [1.72, .36], [1.62, .36], [1.62, .05]], 'trim', s * .71);
      // rear wing: two planes between tall end plates
      a(rbox(.3, .035, 1.0, .016), 'second', -1.98, .87, 0, 0, 0, -.16); a(rbox(.17, .028, 1.0, .013), 'second', -2.18, .955, 0, 0, 0, -.55);
      for (const s of [-1, 1]) { plate([[-1.8, .93], [-2.27, 1.02], [-2.27, .52], [-1.98, .52], [-1.8, .7]], 'trim', s * .505); plate([[-1.9, .86], [-2.02, .86], [-1.96, .36], [-1.82, .36]], MAT.black, s * .07, .012); }
      a(rbox(.14, .025, 1.0, .01), MAT.black, -2.1, .54, 0);
      a(rbox(1.98 * KX, .04, 1.32, .015), MAT.black, -.55, .06, 0);                                                      // flat floor
      a(rbox(.03, .09, .09, .012), 'head', -2.05, .33, 0);                                                              // rain light
      for (const s of [-1, 1]) { // suspension, mirrors
        for (const [x, y] of [[1.42, .4], [1.02, .44]]) rod([x, y, s * .19], [1.2, .41, s * .76]); for (const x of [1.44, .98]) rod([x, .17, s * .17], [1.2, .2, s * .76]); rod([1.18, .43, s * .18], [1.2, .22, s * .74], .011);
        for (const x of [-1.4, -1.86]) { rod([x, .4, s * .13], [-1.62, .42, s * .66]); rod([x, .2, s * .13], [-1.62, .2, s * .66]); } rod([-1.62, .31, s * .1], [-1.62, .33, s * .7], .024);
        rod([.36, .56, s * .27], [.4, .68, s * .4], .01); a(rbox(.07, .06, .13, .02), 'trim', .4, .7, s * .42); a(rbox(.008, .04, .1, .003), LENS.glass, .358, .7, s * .42);
      }
      // cockpit: rim, windscreen, wheel, roll hoop
      a(rbox(.68, .3, .5, .03), MAT.black, .13, .3, 0); a(rbox(.1, .16, .4, .04), MAT.black, -.21, .66, 0);
      const w = new THREE.CylinderGeometry(.17, .275, .17, 32, 1, true, PI * .08, PI * .84); w.scale(1.5, 1, 1); a(w, MAT.smoke, .28, .69, 0);
      a(new THREE.TorusGeometry(.1, .014, 10, 28), MAT.black, .3, .6, 0, 0, PI / 2, 0);
      const h = new THREE.TorusGeometry(.085, .024, 12, 28, PI); h.scale(1, 1.25, 1); a(h, 'paint', -.3, .85, 0, 0, PI / 2, 0);
    },
  },
];

/* ---------- assembly ---------- */
const ball = new THREE.SphereGeometry(1, 32, 20), X = v => typeof v === 'number' ? v * KX : v.map(([x, ...r]) => [x * KX, ...r]);
const scaled = o => { const q = { ...o, x0: o.x[0] * KX, x1: o.x[1] * KX }; for (const k of ['edge', 'mid', 'bot', 'plan', 'rc', 'crown']) if (Array.isArray(q[k])) q[k] = X(q[k]); return q; };
// Part laid on the body: the quad q (points [x, y, z]: inner front, outer front, outer rear,
// inner rear), seen from angle dir, is projected onto the body. part = [_, i0, i1, j0, j1, round].
function patch(mesh, q, dir, part = [0, 0, 1, 0, 1], h = .006, NU = 14, NV = 10) {
  const c = cos(dir), k = sin(dir), ray = new THREE.Raycaster(), pos = [], ix = [], d = new THREE.Vector3(-c, -k, 0), mix = (a, b, t) => a + (b - a) * t, [, i0, i1, j0, j1, round] = part, Q = q.map(([x, y, z]) => [c * y - k * x * KX, z]);
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
    let m = i / NU * 2 - 1, n = j / NV * 2 - 1; if (round) [m, n] = [m * sqrt(1 - n * n / 2), n * sqrt(1 - m * m / 2)];
    const u = mix(i0, i1, (m + 1) / 2), v = mix(j0, j1, (n + 1) / 2), [a, b] = [0, 1].map(e => mix(mix(Q[0][e], Q[1][e], u), mix(Q[3][e], Q[2][e], u), v));
    let o; for (let t = 0; t < 1 && !o; t += .05) { const A = mix(a, Q[3][0], t), B = mix(b, Q[3][1], t); ray.set(new THREE.Vector3(-k * A + c * 6, c * A + k * 6, B), d); o = ray.intersectObject(mesh, false)[0]; } if (!o) return null; // at the edge: step back towards the body
    const up = min(i, NU - i, j, NV - j) ? h : h * .4; const f = o.face.normal, e = f.x * c + f.y * k < 0 ? -up : up; pos.push(o.point.x + f.x * e, o.point.y + f.y * e, o.point.z + f.z * e);
    if (i < NU && j < NV) { const e = i * (NV + 1) + j; ix.push(e, e + 1, e + NV + 1, e + 1, e + NV + 2, e + NV + 1); }
  }
  return s => { // both sides are symmetrical: computed once
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.map((v, i) => i % 3 === 2 ? v * s : v), 3)); g.setIndex(s > 0 ? ix : [...ix].reverse()); g.computeVertexNormals(); return g;
  };
}
// Free outline: a [u, z] loop projected onto the body, slightly domed. Each corner is rounded on its own.
function rounded(P) {
  const out = [], n = P.length;
  P.forEach(([a, b, r = 0], i) => {
    const q = P[(i + n - 1) % n], w = P[(i + 1) % n], la = hypot(q[0] - a, q[1] - b), lb = hypot(w[0] - a, w[1] - b), cut = (l, r2 = 0) => min(r, l * .98 * r / (r + r2 || 1)), da = cut(la, q[2]), db = cut(lb, w[2]), s = [a + (q[0] - a) / la * da, b + (q[1] - b) / la * da], e = [a + (w[0] - a) / lb * db, b + (w[1] - b) / lb * db];
    for (let k = 0; k <= 9; k++) { const t = k / 9; out.push([0, 1].map(c => (1 - t) ** 2 * s[c] + 2 * t * (1 - t) * [a, b][c] + t * t * e[c])); }
    const f = P[(i + 1) % n], r2 = f[2] || 0, g2 = min(r2, lb * .98 * r2 / (r + r2 || 1)), h = [f[0] + (a - f[0]) / lb * g2, f[1] + (b - f[1]) / lb * g2]; for (let k = 1; k < 5; k++) out.push([e[0] + (h[0] - e[0]) * k / 5, e[1] + (h[1] - e[1]) * k / 5]);
  });
  return out;
}
function near(mesh, dir, loop) { // only the body triangles this loop can touch
  const c = cos(dir), k = sin(dir), p = mesh.geometry.attributes.position.array, out = [], lo = [0, 1].map(e => min(...loop.map(q => q[e])) - .02), hi = [0, 1].map(e => max(...loop.map(q => q[e])) + .02);
  for (let i = 0; i < p.length; i += 9) { const A = [0, 3, 6].map(j => c * p[i + j + 1] - k * p[i + j]), B = [2, 5, 8].map(j => p[i + j]); if (max(...A) > lo[0] && min(...A) < hi[0] && max(...B) > lo[1] && min(...B) < hi[1]) for (let j = 0; j < 9; j++) out.push(p[i + j]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); return new THREE.Mesh(g, mesh.material);
}
function cast(mesh, dir, loop, h, scale = 1, inset = 0) {
  const c = cos(dir), k = sin(dir), ray = new THREE.Raycaster(), D = new THREE.Vector3(-c, -k, 0), n = loop.length, C = [0, 1].map(e => loop.reduce((s, p) => s + p[e], 0) / n), pos = [], ix = [], R = 4;
  const hit = (a, b, up) => { let o; for (let t = 0; t < 1 && !o; t += .06) { const A = a + (C[0] - a) * t, B = b + (C[1] - b) * t; ray.set(new THREE.Vector3(-k * A + c * 6, c * A + k * 6, B), D); o = ray.intersectObject(mesh, false)[0]; } if (!o) return false; const f = o.face.normal, e = f.x * c + f.y * k < 0 ? -up : up; pos.push(o.point.x + f.x * e, o.point.y + f.y * e, o.point.z + f.z * e); return true; };
  if (!hit(...C, h * 1.15)) return null;
  for (let r = 1; r <= R; r++) for (const p of loop) { const l = hypot(p[0] - C[0], p[1] - C[1]), t = (r === R ? 1 : r === R - 1 ? .94 : r / (R - .7)) * max(0, scale - inset / l); if (!hit(C[0] + (p[0] - C[0]) * t, C[1] + (p[1] - C[1]) * t, r === R ? h * .3 : h)) return null; }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(0, 1 + i, 1 + j); for (let r = 0; r < R - 1; r++) { const a = 1 + r * n, b = a + n; ix.push(a + i, b + i, b + j, a + i, b + j, a + j); } }
  return s => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.map((v, i) => i % 3 === 2 ? v * s : v), 3)); g.setIndex(s > 0 ? ix : [...ix].reverse()); g.computeVertexNormals(); return g; };
}
const LENS = Object.fromEntries(Object.entries({ glass: ['#1f2226', .12], edge: ['#101113', .7], amber: ['#ee8a1e', .25], chrome: ['#8f959d', .25], smoke: ['#8d6f2e', .25], clear: ['#d9dce0', .2], bowl: ['#7d838b', .3], smoked: ['#5b6067', .22], line: ['#000000', .9] }).map(([k, [color, roughness]]) => [k, new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide, transparent: k === 'line', opacity: k === 'line' ? .5 : 1, depthWrite: k !== 'line' })]));
function front(geo, x) { // the useful triangles: ahead of x, left side, above the bumper
  const p = geo.attributes.position.array, out = []; for (let i = 0; i < p.length; i += 9) if (max(p[i], p[i + 3], p[i + 6]) > x && max(p[i + 2], p[i + 5], p[i + 8]) > .2 && min(p[i + 1], p[i + 4], p[i + 7]) > .12) for (let k = 0; k < 9; k++) out.push(p[i + k]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); return g;
}
// The driver of the open-wheeler. Stage raises the group and swings the arm when the car "waves".
function pilot(body) {
  const g = new THREE.Group(), arm = new THREE.Group(), M = (to, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); to.add(o); return o; };
  M(g, ball, MAT.suit, 0, .5, 0).scale.set(.13, .13, .21);
  M(g, ball, MAT.helmet, .01, .7, 0).scale.set(.15, .14, .128);
  M(g, new THREE.SphereGeometry(1, 28, 10, PI * .62, PI * .76, PI * .37, PI * .2), LENS.glass, .014, .7, 0).scale.set(.153, .143, .131);
  M(arm, new THREE.CapsuleGeometry(.05, .3, 6, 14), MAT.suit, 0, .18, 0); M(arm, ball, MAT.black, 0, .41, 0).scale.set(.06, .09, .075);
  arm.position.set(.02, .52, .17); arm.visible = false; g.add(arm); body.add(g); return { root: g, arm };
}
export function buildCar(spec, paintIndex = 0) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const B = scaled(spec.body), C = spec.cabin && scaled(spec.cabin), W = { ...spec.wheels, f: spec.wheels.f * KX, r: spec.wheels.r * KX }, Rf = W.Rf || W.R, t = new Tampo(), door = X(spec.door.map(v => [v])).map(v => v[0]), hole = spec.hole && spec.hole.map(X), half = B.x1;
  const gap = .035, arches = spec.formula ? [] : [{ x: W.f, y: Rf, R: Rf + gap, flare: W.ff, band: W.band }, { x: W.r, y: W.R, R: W.R + gap, flare: W.fr, band: W.band }];
  const bl = !spec.sheets && loft({ ...B, arches, cuts: [...door, ...(hole || [])] }), cl = C && loft({ ...C, cuts: door });
  const extras = (spec.extra || []).map(e => ({ e, L: loft(scaled(e)), rows: [99, 99], solid: spec.formula }));
  const geo = spec.sheets ? fold(spec.sheets) : emit([{ L: bl, rows: [1, SIDE + CORNER + 2] }, ...(C ? [{ L: cl, rows: [0, SIDE + 1], roof: 1 }] : []), ...extras.filter(k => !k.e.mat)], spec.formula ? null : door, hole);
  const [tex, mr] = [t.c, t.m].map(c => new THREE.CanvasTexture(c)); tex.colorSpace = THREE.SRGBColorSpace; for (const x of [tex, mr]) x.anisotropy = 8;
  const skin = new THREE.MeshStandardMaterial({ map: tex, roughnessMap: mr, bumpMap: mr, bumpScale: 1.2, roughness: 1, side: THREE.DoubleSide }), paint = new THREE.MeshStandardMaterial({ roughness: PAINT }), second = paint.clone(), trim = paint.clone();
  const head = new THREE.MeshPhysicalMaterial({ color: '#aeb4bd', metalness: .6, emissive: '#ffd98a', emissiveIntensity: 0, roughness: .28 }), named = { paint, second, trim, head };
  // the tiny folds at the edge of the arches keep the outer normal: no dark specks
  const chunk = THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0');
  skin.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', chunk); };
  const shell = new THREE.Mesh(geo.main, skin); body.add(shell);
  const plan = fn(B.plan), mid = fn(B.mid || B.edge), wd = plan(door[1]), doors = [];
  for (const [g, s] of spec.formula ? [] : [[geo.doorL, 1], [geo.doorR, -1]]) {
    const hinge = new THREE.Group(); hinge.position.set(door[1], 0, s * wd * .96); g.translate(-door[1], 0, -s * wd * .96);
    hinge.add(new THREE.Mesh(g, skin)); hinge.userData.s = s; body.add(hinge); doors.push(hinge);
  }
  const put = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, named[m] || m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); body.add(o); return o; };
  const add = (g, m, x = 0, y = 0, z = 0, ...r) => put(g, m, x * KX, y, z, ...r);
  for (const k of extras) if (k.e.mat) { const m = k.e.mat.clone(); m.side = THREE.DoubleSide; add(emit([k], null).main, m); }
  if (spec.mirror) for (const [h, s] of [[doors[0], 1], [doors[1], -1]]) { // mirrors, attached to the doors
    const [x, y, e0 = .05] = spec.mirror, cr = !spec.box && (spec.chrome || spec.black), metal = spec.black ? MAT.black : MAT.silver, ray = new THREE.Raycaster(), touch = (o, e, dx, dz) => { ray.set(new THREE.Vector3(x * KX - dx, y - e, s * 3), new THREE.Vector3(0, 0, -s)); const k = ray.intersectObject(o, false)[0]; return k && k.point.z * s + dz; };
    let z0; for (const e of [e0, .08, .11, .14]) z0 ||= touch(h.children[0], e, h.position.x, Math.abs(h.position.z)) || touch(shell, e, 0, 0);
    const z = (z0 || .8) + (cr ? .12 : .16), g = new THREE.Group(), M = (geo, m, a, b, c) => { const o = new THREE.Mesh(geo, m); o.position.set(a, b, c * s); g.add(o); return o; };
    const shell2 = M(cr ? ball : rbox(.11, .105, .19, spec.box ? .012 : .045), cr || spec.box ? metal : paint, 0, 0, 0); if (cr) shell2.scale.set(.045, .055, .07); else shell2.rotation.y = s * .18;
    const gl = M(cr ? ball : rbox(.012, .078, .155, .006), LENS.glass, cr ? -.03 : -.054, 0, 0); if (cr) gl.scale.set(.02, .046, .06); else gl.rotation.y = s * .18;
    const arm = M(rbox(.05, cr ? .02 : .036, cr ? .15 : .21, .009), cr || spec.box ? metal : paint, .01, e0 > .05 ? -.085 : -.05, cr ? -.075 : -.11); arm.rotation.x = s * (e0 > .05 ? -.62 : -.38); g.position.set(x * KX - h.position.x, y, s * z - h.position.z); h.add(g);
  }
  if (!spec.formula) {
    // chassis, wheel wells, cockpit
    const w0 = plan(0), inner = w0 - W.w - .03, fl = fn(B.bot)(0) + .1;
    put(rbox(half * 2 - .4, .1, inner * 2 + .1, .04), MAT.black, 0, fl + .02, 0);
    for (const [x, R] of [[W.f, Rf], [W.r, W.R]]) { const h = min(R * 2 + .01, ...[-.35, 0, .35].map(d => mid(x + d) - .06)); put(rbox(R * 1.9, h - .24, inner * 2 + .06, .05), MAT.black, x, h / 2 + .12, 0); }
    const well = MAT.black.clone(); well.side = THREE.BackSide; // wheel wells: dark half tunnels
    if (!spec.sheets) for (const q of arches) for (const s of [-1, 1]) { const d = plan(q.x) - inner - .07; put(new THREE.CylinderGeometry(q.R + .012, q.R + .012, d, 48, 1, true, PI * .45, PI * 1.1), well, q.x, q.y, s * (inner + d / 2 - .05), PI / 2, 0, 0); }
    put(rbox(1.25, .06, w0 * (spec.sheets ? 1.62 : 1.86), .02), MAT.dark, .02, fl + .04, 0);
    const sx = ((spec.door[0] + spec.door[1]) / 2 - .12) * KX;
    for (const z of [-.44, .44]) { put(rbox(.42, .16, .4, .07), MAT.tan, sx, fl + .17, z * w0); put(rbox(.16, spec.seat || .5, .38, .07), MAT.tan, sx - .24, fl + .14 + (spec.seat || .5) / 2, z * w0, 0, 0, .2); }
  }
  // headlights
  const l = spec.lamp || {}, pops = [];
  head.side = THREE.DoubleSide; if (spec.formula) { head.color.set('#7d0c16'); head.emissive.set('#ff2a22'); } if (l.bars) { head.emissive.set('#eef3ff'); head.color.set('#c9d0dc'); }
  // the part of the body the headlights need: no point casting rays over the whole car
  const nose = new THREE.Mesh(front(geo.main, half * .55), skin), done = {};
  const stick = (q, dir, s, part, m, h, to = body, ...n) => { const g = done[part + h] ??= patch(nose, q, dir, part, h, ...n) || console.warn('headlight off the body', spec.id); if (g) to.add(new THREE.Mesh(g(s), m)); };
  if (!spec.formula) for (const s of [-1, 1]) {
    for (const [i, [m, o, h, only]] of (spec.marks || []).entries()) { const loop = rounded(o), g = done['mark' + i] ??= cast(near(nose, 0, loop), 0, loop, h) || console.warn('marker off the body', spec.id); if (!g) continue; const mark = new THREE.Mesh(g(s), LENS[m]); mark.userData.only = only; body.add(mark); }
    if (l.parts) { // headlight under glass: black seal, dark glass, then the light units
      const c = cos(l.dir), k = sin(l.dir), Q = l.q && l.q.map(([x, y, z]) => [c * y - k * x * KX, z]), at = (u, v) => [0, 1].map(e => (Q[0][e] * (1 - u) + Q[1][e] * u) * (1 - v) + (Q[3][e] * (1 - u) + Q[2][e] * u) * v);
      const lay = (key, loop, m, h, inset = 0) => { const g = done[key] ??= cast(near(nose, l.dir, loop), l.dir, loop, h, 1, inset) || console.warn('headlight off the body', spec.id); if (g) body.add(new THREE.Mesh(g(s), m)); };
      const drop = (x, z) => { const y = new THREE.Raycaster(new THREE.Vector3(x * KX, 6, z), new THREE.Vector3(0, -1, 0)).intersectObject(nose, false)[0]?.point.y; return y === undefined && z > .1 ? drop(x, z - .01) : [c * y - k * x * KX, z]; }; // l.top: outline traced from above
      const see = l.view === undefined ? null : [cos(l.view), sin(l.view)], spot = (v, z, n = 0) => { const [C, S] = see, o = new THREE.Raycaster(new THREE.Vector3(-S * v + C * 6, C * v + S * 6, z), new THREE.Vector3(-C, -S, 0)).intersectObject(nose, false)[0]?.point; return !o && n < 30 ? spot(v - .004, z - .003, n + 1) : o ? [c * o.y - k * o.x, z] : [0, z]; }; // l.view: outline traced on a photo taken from this angle, then laid onto the body
      const O = see ? rounded(l.o).flatMap((p, i, L) => { const q = L[(i + 1) % L.length], n = Math.ceil(hypot(p[0] - q[0], p[1] - q[1]) / .03); return Array.from({ length: n }, (_, j) => spot(p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n)); }) : rounded(l.top ? l.top.map(([x, z, r]) => [...drop(x, z), r]) : l.o || Q.map((p, i) => [...p, l.r[i]])); lay('edge', O, LENS.edge, .006); lay('glass', O, LENS[l.tint || 'glass'], .011, .014);
      l.parts.forEach(([m, u0, u1, v0, v1, round], i) => {
        const P = Q ? at : (z, y) => [y, z], C = l.top ? drop(u0, u1) : see && v1 === undefined && spot(u0, u1), loop = C ? Array.from({ length: 32 }, (_, i) => [C[0] + cos(i / 16 * PI) * v0, C[1] + sin(i / 16 * PI) * v0]) : round ? Array.from({ length: 32 }, (_, i) => P((u0 + u1) / 2 + cos(i / 16 * PI) * (u1 - u0) / 2, (v0 + v1) / 2 + sin(i / 16 * PI) * (v1 - v0) / 2)) : rounded([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)].map(p => [...p, l.pr || .012])).map(p => see ? spot(...p) : p);
        if (m === 'head') lay('rim' + i, loop, LENS.chrome, .014, -.007); lay('part' + i, loop, m === 'head' ? head : LENS[m], m === 'head' ? .021 : .016);
      }); continue;
    }
    if (l.bars) { // light blades: flat strips
      const V = ([x, y, z]) => [x * KX, y, z * s], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.bars.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap(V)), 3)); g.computeVertexNormals(); body.add(new THREE.Mesh(g, head)); continue;
    }
    if (l.hid) { // headlights hidden in the grille: visible only when lit
      const g = new THREE.Group(); g.userData.fix = 1; for (const z of l.hid) { const o = new THREE.Mesh(ball, head); o.position.set(l.p[0] * KX, l.p[1], s * z); o.scale.set(...l.s); g.add(o); } body.add(g); pops.push(g); continue;
    }
    if (!l.pop) { const o = add(ball, head, l.p[0], l.p[1], s * l.p[2]); o.rotation.set(0, -s * (l.yaw || 0), l.tilt || 0, 'YZX'); o.scale.set(...l.s); const b = o.clone(); b.material = l.ring ? MAT.silver : paint; b.scale.set(l.s[0] * .8, l.s[1] * 1.08, l.s[2] * 1.08); body.add(b); continue; }
    // pop-up headlights: the lid sits exactly in its cut-out and tilts on its rear edge
    const [x0, x1, z0, z1] = l.lid, q = [[x1, 0, z0], [x1, 0, z1], [x0, 0, z1], [x0, 0, z0]], ray = new THREE.Raycaster(), yAt = x => { ray.set(new THREE.Vector3(x * KX, 6, (z0 + z1) / 2), new THREE.Vector3(0, -1, 0)); return ray.intersectObject(nose, false)[0].point.y; };
    const e = .012, f = .012; for (const [part, n, m] of [[[0, 0, 1, 0, e * 3], 10, 1], [[0, 0, 1, 1 - e * 3, 1], 10, 1], [[0, 0, f * 3, 0, 1], 1, 10], [[0, 1 - f * 3, 1, 0, 1], 1, 10]]) stick(q, PI / 2, s, part, LENS.line, .007, body, n, m);
    const hole = new THREE.Group(); hole.userData.fix = 1; stick(q, PI / 2, s, [0, 0, 1, 0, 1], LENS.edge, .008, hole); body.add(hole); pops.push(hole);
    const ya = yAt(x0), yb = yAt(x1), w = hypot((x1 - x0) * KX, yb - ya), h = l.h, dz = z1 - z0 - .02, g = new THREE.Group(), flap = new THREE.Mesh(rbox(w, h, dz, .025), paint), rim = new THREE.Mesh(rbox(.012, h * .74, dz * .86, .005), LENS.edge), eye = new THREE.Mesh(l.round ? ball : rbox(.016, h * .56, dz * .72, .006), head);
    flap.position.set(w / 2, -h / 2, 0); rim.position.set(w, -h / 2, 0); eye.position.set(w + .006, -h / 2, 0); g.add(flap, rim, eye);
    if (l.round) { eye.scale.set(.02, l.round, l.round); eye.position.x = w + .012; const ring = new THREE.Mesh(ball, LENS.chrome); ring.scale.set(.016, l.round * 1.12, l.round * 1.12); ring.position.set(w + .006, -h / 2, 0); g.add(ring); }
    g.position.set(x0 * KX, ya, s * (z0 + z1) / 2); g.userData.tilt = Math.atan2(yb - ya, (x1 - x0) * KX); body.add(g); pops.push(g);
  }
  spec.parts(add); const driver = spec.formula && pilot(body);
  const wheels = [];
  for (const [x, front] of [[W.f, 1], [W.r, 0]]) for (const s of [-1, 1]) {
    const R = front ? Rf : W.R, steer = new THREE.Group(), w = front && W.wf || W.w, spin = wheel(spec.wheel, R, w), side = new THREE.Group();
    steer.position.set(x, R, s * (spec.formula ? front ? W.tf : W.tr : plan(x) + (front ? W.ff : W.fr) - W.w / 2 - .005)); side.rotation.y = s < 0 ? PI : 0; side.add(spin); if (spec.wheel !== 'phone' && !spec.formula) side.add(caliper(R, W.w, spec.caliper || '#55585e')); steer.add(side); root.add(steer);
    wheels.push({ steer, spin, r: R, front, s });
  }
  root.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  const car = {
    spec: Object.assign(spec, { len: half * 2 }), root, body, doors, driver, wheels, head, pops, skin, paint: 0, half, tall: spec.tall || max(...(spec.cabin || spec.body).edge.map(p => p[1])), wide: spec.wide || plan(0) * 2,
    setPaint(i) {
      car.paint = i; body.traverse(o => { if (o.userData.only !== undefined) o.visible = o.userData.only === i; }); const c = spec.paints[i][1]; t.base({ c, r: PAINT });
      t.sides(g => { // soft shadow painted around the wheels
        if (!spec.sheets) for (const q of arches) for (let k = 1; k < 7; k++) g.line(Array.from({ length: 25 }, (_, i) => { const a = -.5 + i / 24 * (PI + 1); return [(q.x + cos(a) * q.R) / KX, q.y + sin(a) * q.R]; }), { c: 'rgba(0,0,0,.035)', r: PAINT }, k * .028);
      }); spec.print(t, spec.door, c, ...spec.paints[i].slice(2));
      tex.needsUpdate = mr.needsUpdate = true; paint.color.set(c); trim.color.set(spec.paints[i][2] || c); second.color.set(spec.paints[i][3] ? c : spec.paints[i][2] || c);
    },
    rest() { tex.dispose(); mr.dispose(); }, // frees graphics memory; reloaded automatically the next time the car is shown
    wire(on) { root.traverse(o => { if (o.isMesh) o.material.wireframe = on; }); },
  };
  car.setPaint(paintIndex);
  return car;
}
