// Carsor — the sheets: a second, off-screen studio that photographs the car frame by frame.
import * as THREE from './three.module.min.js';
import { Stage, SE, CE } from './stage.js';
import { CLIPS } from './clips.js';
export class Sheet {
  constructor() {
    this.cv = document.createElement('canvas'); this.r = new THREE.WebGLRenderer({ canvas: this.cv, alpha: true, antialias: true }); this.stage = new Stage(this.r);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200);
  }
  // Renders a pose and copies it into a 2D canvas. span = visible width, in car units.
  shot(car, P, g, x, y, w, h, { span = 5.4, up = .75, dpr = 1 } = {}) {
    const W = Math.round(w * dpr), H = Math.round(h * dpr); if (this.w !== W || this.h !== H) { this.r.setSize(W, H, false); this.w = W; this.h = H; }
    const c = this.cam; c.left = -span / 2; c.right = span / 2; c.top = span / 2 * h / w; c.bottom = -c.top; c.position.set(0, up + SE * 60, CE * 60); c.lookAt(0, up, 0); c.updateProjectionMatrix();
    const home = car.root.parent; this.stage.apply(car, P, 0, 0, 1); this.r.render(this.stage.scene, c); if (home && home !== this.stage.scene) home.add(car.root); else this.stage.scene.remove(car.root);
    g.clearRect(x * dpr, y * dpr, W, H); g.drawImage(this.cv, 0, 0, W, H, x * dpr, y * dpr, W, H);
  }
  frame(id, i) { const c = CLIPS[id]; return c.pose(i / c.n * c.dur); }
}
