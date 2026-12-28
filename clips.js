// Carsor — the animations. Each clip is a function of time that returns a pose:
// the cursor uses it live, the Animations view slices it into frames.
const { sin, cos, PI, exp, max, min, floor } = Math, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = t => (t = clamp(t), t * t * (3 - 2 * t)), win = (t, a, b) => clamp((t - a) / (b - a));
const wobble = (t, k = 7, w = 22) => t < 0 ? 0 : exp(-t * k) * sin(t * w);

export const doorsAt = t => ease(t / .28) * (1 - ease((t - 1.35) / .3)) + wobble(t - .24, 9, 26) * .08 * (t < 1.35);
export const waveAt = t => sin(t * 15); // the arm of the open-wheeler's driver
// Kerbs around a donut: block k (0 to 1 along the ring) pops up as the tail sweeps past, stays a moment, then drops.
export const KERB = { sweep: .5, stay: 1.15, end: 1.9 };
export const kerbAt = (t, k) => { const u = t - k * KERB.sweep; return u <= 0 ? 0 : (ease(u / .16) + wobble(u - .1, 10, 26) * .25) * (1 - ease((u - KERB.stay) / .2)); };
export const popAt = t => t < 0 ? 0 : t < .5 ? ease(t / .1) : 1 - ease((t - .5) / .2); // pop-up headlights
export const flashAt = t => t < 0 || t > .5 ? 0 : (t % .25) < .15 ? 1 : 0;
export const flipAt = t => {
  const up = win(t, 0, .62), back = win(t, 1.75, 2.25), rest = up === 1 && back === 0;
  return { over: PI * 3 * ease(up) + PI * ease(back) + (rest ? sin(t * 17) * .1 * exp(-(t - .62) * 1.6) : 0) || .0001, y: sin(up * PI) * 2.3 + sin(back * PI) * 1.3, squash: -wobble(t - .62) * .1 - wobble(t - 2.25) * .16, spin: t * 6 * exp(-t * .5), done: t > 2.6 };
};
export const boxAt = t => ({ box: ease(t / .45), lid: win(t, .35, .8), squash: wobble(t - .8, 9, 30) * .04 });

export const CLIPS = {
  idle: { label: 'Idle', hint: '', dur: 2.4, n: 24, pose: t => ({ squash: sin(t / 2.4 * TAU) * .022 }) },
  drive: { label: 'Drive', hint: 'move', dur: .8, n: 16, pose: t => ({ spin: t / .8 * TAU * .37 * 2, squash: sin(t / .8 * TAU * 2) * .02, pitch: -.012 }) },
  turn: { label: 'Turn', hint: 'steer', dur: 2, n: 32, pose: t => ({ yaw: t / 2 * TAU, steer: .42, roll: -.07, spin: t * 4 }) },
  donut: { label: 'Donuts', hint: 'hold', dur: .8, n: 24, smoke: 1, pose: t => ({ yaw: t / .8 * TAU, steer: -.5, roll: -.11, pitch: .03, spin: t * 1.5, rear: t * 22, orbit: 1 }) },
  flash: { label: 'Headlights', hint: 'click', dur: .7, n: 14, pose: t => ({ flash: flashAt(t), pop: popAt(t), squash: wobble(t, 8, 26) * .07 }) },
  horn: { label: 'Horn', hint: 'double-click', dur: .7, n: 16, pose: t => ({ flash: flashAt(t), pop: popAt(t), squash: wobble(t, 5, 34) * .13 }) },
  doors: { label: 'Doors', hint: 'right-click', dur: 1.9, n: 32, pose: t => ({ doors: doorsAt(t), wave: waveAt(t), squash: wobble(t - 1.6) * .05 }) },
  burn: { label: 'Burnout', hint: 'scroll', dur: 1, n: 20, smoke: 1, pose: t => ({ yaw: sin(t * TAU) * .1, rear: t * 24, pitch: .045, squash: sin(t * TAU * 5) * .012 }) },
  flip: { label: 'Barrel roll', hint: 'shake', dur: 2.7, n: 40, pose: t => flipAt(t) },
  box: { label: 'Display case', hint: 'wait', dur: 1.8, n: 28, pose: t => boxAt(t) },
};
export { ease, clamp, wobble };
