// Carsor — the sounds, all synthesised (no audio files).
export class Sound {
  constructor() { this.enabled = true; }
  start() {
    if (this.a) { if (this.a.state === 'suspended') this.a.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const a = this.a = new A(); this.out = a.createGain(); this.out.gain.value = this.enabled ? .5 : 0; this.out.connect(a.destination);
    const n = this.noise = a.createBuffer(1, a.sampleRate, a.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // plastic rolling: filtered noise whose pitch follows the speed
    const loop = (type, f, q) => { const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(); return { b, g }; };
    this.roll = loop('bandpass', 400, 2.2); this.squeal = loop('bandpass', 1500, 14);
  }
  toggle(v) { this.enabled = v; if (this.out) this.out.gain.value = v ? .5 : 0; }
  drive(speed, drift) { if (!this.a) return; const t = this.a.currentTime, s = Math.min(1, speed / 1800); this.roll.g.gain.setTargetAtTime(s * .16, t, .05); this.roll.b.frequency.setTargetAtTime(260 + s * 1300, t, .05); this.squeal.g.gain.setTargetAtTime(drift ? .1 : 0, t, .04); this.squeal.b.frequency.setTargetAtTime(1250 + s * 500, t, .05); }
  tone(f, d, { type = 'sine', g = .2, at = 0, to = f } = {}) { const a = this.a; if (!a) return; const t = a.currentTime + at, o = a.createOscillator(), v = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .006); v.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(v).connect(this.out); o.start(t); o.stop(t + d + .02); }
  hiss(d, f, g = .2, at = 0, q = 1) { const a = this.a; if (!a) return; const t = a.currentTime + at, s = a.createBufferSource(), b = a.createBiquadFilter(), v = a.createGain(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b).connect(v).connect(this.out); s.start(t, Math.random()); s.stop(t + d); }
  play(e, k = 1) {
    if (!this.a || !this.enabled) return;
    ({
      tap: () => { this.tone(2300, .07, { g: .1 }); this.hiss(.03, 4200, .16); },
      horn: () => { for (const at of [0, .17]) for (const f of [466, 587]) this.tone(f, at ? .3 : .13, { type: 'square', g: .07, at }); },
      kerb: () => { for (let i = 0; i < k / .055; i++) this.hiss(.045, i % 2 ? 210 : 290, .5, i * .055, 1.6); }, // rumble strip, k seconds long
      wave: () => this.hiss(.09, 700, .16),
      door: () => { this.hiss(.05, 900, .5); this.tone(170, .09, { g: .25, to: 90 }); },
      open: () => this.hiss(.09, 1900, .2),
      flip: () => { this.hiss(.5, 800, .14); this.hiss(.08, 600, .7, .6); this.tone(1500, .1, { g: .1, at: .6 }); this.hiss(.06, 600, .5, 2.25); },
      shut: () => { this.tone(1250, .1, { g: .12 }); this.hiss(.05, 1500, .4); },
      pick: () => { this.tone(1800, .06, { g: .1 }); this.hiss(.04, 3000, .2); },
    })[e]?.();
  }
}
