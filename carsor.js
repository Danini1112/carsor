// Carsor for any website. Paste one line before </body>:
//   <script src="https://carsor.dadamlab.studio/carsor.js" data-car="elf" async></script>
// Options: data-car, data-paint, data-size (small, medium, large), data-sound ("on"; silent by default).
// This file stays tiny: the car itself loads once the page has finished, and only where there is a mouse.
(() => {
  const VERSION = 'v1'; // raise it (v2, v3…) when embed.js or a file it imports changes: browsers keep each version for a year
  const tag = document.currentScript || document.querySelector('script[src*="/carsor.js"]');
  if (!tag || window.Carsor) return;
  if (!matchMedia('(any-pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const home = new URL('./', tag.src).href, base = home === 'https://carsor.dadamlab.studio/' ? home + VERSION + '/' : home; // a copy hosted elsewhere has no versions
  const options = { ...tag.dataset };
  const ready = new Promise(done => document.readyState === 'complete' ? done() : addEventListener('load', done, { once: true }))
    .then(() => new Promise(done => window.requestIdleCallback ? requestIdleCallback(done, { timeout: 2000 }) : setTimeout(done, 200)))
    .then(() => import(base + 'embed.js'))
    .then(m => new m.Embed(options));
  ready.catch(err => console.warn('Carsor could not start, the normal cursor stays.', err));

  const call = name => (...args) => { ready.then(e => e[name](...args), () => {}); };
  window.Carsor = { set: call('set'), stop: call('stop'), start: call('start') };
})();
