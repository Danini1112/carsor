// Carsor — the scene shared by the cursor and the sheets: light, shadows, display case, applying a pose.
import * as THREE from './three.module.min.js';
import { rbox } from './cars.js';
const { sin, cos, min, max, PI } = Math, clamp = (v, a, b) => max(a, min(b, v));
export const ELEV = 40 * PI / 180, SE = sin(ELEV), CE = cos(ELEV);

// Photo studio: large light boxes with crisp edges on a grey background. They are what you see gliding over the bodywork.
export function softbox(renderer) {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(20, 32, 20), c = [], p = g.attributes.position, lo = new THREE.Color('#c2c2c6'), mid = new THREE.Color('#c4c5ca'), hi = new THREE.Color('#6d6f75'), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 20; y < 0 ? k.lerpColors(mid, lo, min(1, -y * 1.6)) : k.lerpColors(mid, hi, min(1, y * 1.5)); c.push(k.r, k.g, k.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const lamp = (w, h, at, v) => { const l = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v * .985, v * .96), side: THREE.DoubleSide })); l.position.set(...at); l.lookAt(0, 0, 0); s.add(l); };
  lamp(13, 6.5, [-2, 11, -5], 5.2); lamp(5, 9, [-12, 5, 3], 3.2); lamp(9, 2.4, [6, 5, 11], 2.6); lamp(3, 7, [13, 4, -3], 2.2);
  const m = new THREE.PMREMGenerator(renderer), t = m.fromScene(s, .008).texture; m.dispose(); return t;
}

export function canvasTex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export class Stage {
  constructor(renderer) {
    this.r = renderer; renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    const s = this.scene = new THREE.Scene(); s.environment = softbox(renderer); s.environmentIntensity = .78;
    this.sun = new THREE.DirectionalLight('#fff8ee', 1.35); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.radius = 5; s.add(this.sun, this.sun.target);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: .24, color: '#121216' })); this.floor.rotation.x = -PI / 2; this.floor.receiveShadow = true; this.floor.renderOrder = -3; s.add(this.floor);
    const blob = canvasTex(256, 160, g => { g.shadowColor = '#17121c'; g.shadowBlur = 24; g.shadowOffsetX = 1000; g.fillStyle = '#000'; g.beginPath(); g.roundRect(38 - 1000, 38, 180, 84, 26); g.fill(); });
    this.touch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: .5, depthWrite: false, toneMapped: false })); this.touch.rotation.x = -PI / 2; this.touch.renderOrder = -2;
    this.tg = new THREE.Group(); this.tg.add(this.touch); s.add(this.tg); this.makeCase();
  }
  makeCase() {
    const g = this.box = new THREE.Group(); this.base = new THREE.Group(); this.lid = new THREE.Group(); const M = (geo, m) => new THREE.Mesh(geo, m);
    const p = M(rbox(4.7, .3, 2.6, .12), new THREE.MeshPhysicalMaterial({ color: '#fbfbfd', roughness: .6 })); p.position.y = -.15; p.castShadow = p.receiveShadow = true; this.base.add(p);
    const w = 4.4, h = 2.5, d = 2.35, glass = M(rbox(w, h, d, .16), new THREE.MeshPhysicalMaterial({ color: '#eef3fa', transparent: true, opacity: .14, roughness: .08, clearcoat: 1, depthWrite: false })); glass.position.y = h / 2; glass.renderOrder = 4; this.lid.add(glass);
    const back = M(rbox(w, h, d, .16), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .16, side: THREE.BackSide, depthWrite: false, toneMapped: false })); back.position.y = h / 2; back.renderOrder = -1; this.lid.add(back);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w - .06, h - .06, d - .06)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9, toneMapped: false })); e.position.y = h / 2; e.renderOrder = 5; this.lid.add(e);
    this.lid.traverse(m => { if (m.material) m.userData.o = m.material.opacity; }); g.add(this.base, this.lid); g.visible = false; this.scene.add(g);
  }
  /* A pose describes everything that moves. The cursor and the sheets both go through here. */
  apply(car, P, x, z, u) {
    if (car.root.parent !== this.scene) this.scene.add(car.root);
    const yaw = P.yaw || 0, lift = (P.y || 0) + (P.box || 0) * .3, q = clamp(P.squash || 0, -.2, .2), R = car.root, S = car.body;
    R.scale.setScalar(u); R.position.set(x, lift * u, z); R.rotation.set(0, -yaw, 0);
    if (P.over) { // barrel roll: rotate around the middle of the car
      const c = car.tall / 2, a = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), P.over)), o = new THREE.Vector3(0, -c * u, 0).applyQuaternion(a);
      R.quaternion.copy(a); R.position.set(x + o.x, (lift + c) * u + o.y, z + o.z);
    }
    S.position.y = q * .25; S.scale.set(1 - q * .4, 1 + q, 1 - q * .4); S.rotation.set(P.roll || 0, 0, P.pitch || 0);
    for (const w of car.wheels) { w.steer.rotation.y = w.front ? -(P.steer || 0) : 0; w.spin.rotation.z = -((w.front ? P.spin : P.rear ?? P.spin) || 0) / w.r * w.s; }
    for (const d of car.doors) d.rotation.y = d.userData.s * (P.doors || 0) * 1.05;
    if (car.driver) { const k = P.doors || 0, { root, arm } = car.driver; root.position.y = k * .24; arm.visible = k > .02; arm.scale.setScalar(max(.01, k)); arm.rotation.x = .5 + (P.wave || 0) * .4; }
    for (const g of car.pops) { g.visible = (P.pop || 0) > .02; if (!g.userData.fix) g.rotation.z = g.userData.tilt * (1 - (P.pop || 0)) + (P.pop || 0) * .5; }
    car.head.emissiveIntensity = (P.flash || 0) * 2.2;
    const L = car.spec.len, W = car.wide; this.tg.position.set(x, car.spec.formula ? .012 * u : .4, z); this.tg.rotation.y = -yaw; this.touch.scale.set(L * 1.34 * u, W * 1.72 * u, 1); this.touch.material.opacity = .72 * max(0, 1 - (P.y || 0) * .7) * (1 - (P.box || 0) * .6);
    const b = P.box || 0, k = P.lid || 0; this.box.visible = b > .001; if (this.box.visible) { this.box.position.set(x, 0, z); this.box.rotation.y = -yaw; this.box.scale.set(u * max(1, (L + .36) / 4.4), u, u); /* the case stretches for the long cars */ this.base.position.y = .3 * b; this.base.scale.setScalar(max(.01, .7 + .3 * b)); this.lid.position.y = .3 + (1 - k * k) * 5; this.lid.traverse(m => { if (m.material) m.material.opacity = m.userData.o * k; }); }
    // the sun follows the car: its shadow stays sharp whatever the screen size
    const s = this.sun, c = s.shadow.camera, r = 4.6 * u; s.target.position.set(x, 0, z); s.position.set(x - 5 * u, 11 * u, z + 1.5 * u);
    if (this.u !== u) { this.u = u; c.left = c.bottom = -r; c.right = c.top = r; c.near = u; c.far = 24 * u; c.updateProjectionMatrix(); s.shadow.normalBias = u * .035; s.shadow.bias = -.0006; this.floor.scale.set(r * 2.6, r * 2.6, 1); } this.floor.position.set(x, 0, z);
  }
}
