// Carsor — the "Add it to your site" page. The cursor on this page is the very version it hands out.
import { CARS, buildCar } from './cars.js';
import { Sheet } from './sheet.js';
import { Embed, slug } from './embed.js';
import { SITE } from './site.js';

const $ = id => document.getElementById(id), pick = { car: CARS[0], paint: 0, size: 'small', sound: 'off' };
const HOSTS = [
  ['HTML', 'Open your page and paste the line just before <b>&lt;/body&gt;</b>.', 'To cover the whole site, put it in the template or footer shared by all your pages.'],
  ['WordPress', 'Install the free <b>WPCode</b> plugin. In <b>Code Snippets</b>, open <b>Header &amp; Footer</b>, paste the line in the footer box and save.', 'Your WordPress plan needs to allow plugins.'],
  ['Shopify', 'Go to <b>Online Store</b>, <b>Themes</b>, then <b>Edit code</b>. Open <b>theme.liquid</b> and paste the line just before <b>&lt;/body&gt;</b>.', 'Duplicate the theme first, to keep a clean copy.'],
  ['Webflow', 'Go to <b>Site settings</b>, <b>Custom code</b>. Paste the line in <b>Footer code</b>, save, then publish.', 'Custom code needs a paid Site plan or Workspace.'],
  ['Squarespace', 'Open the <b>Code Injection</b> panel, paste the line in the <b>Footer</b> field and save.', 'Available on the Core, Plus and Advanced plans.'],
  ['Wix', 'Go to <b>Settings</b>, <b>Custom Code</b>, then <b>Add Custom Code</b>. Paste the line, choose <b>All pages</b> and <b>Body - end</b>, then apply.', 'Your site must be published on its own domain.'],
  ['Framer', 'Open the project settings, then <b>Custom Code</b>. Add a script, paste the line, place it at the end of the body, then publish.', 'The car shows on the published site, not on the canvas.'],
];

let sheet, cursor; try { sheet = new Sheet(); } catch {} // without WebGL the choices and the line still work
const cars = sheet && CARS.map(s => buildCar(s, 0)), dpr = Math.min(devicePixelRatio || 1, 2);
const line = () => {
  const a = [['data-car', slug(pick.car.name)]]; if (pick.paint) a.push(['data-paint', slug(pick.car.paints[pick.paint][0])]); if (pick.size !== 'small') a.push(['data-size', pick.size]); if (pick.sound === 'on') a.push(['data-sound', 'on']);
  return ['<script src="' + SITE.url + 'carsor.js"', a.map(([k, v]) => ` ${k}="${v}"`).join(''), ' async></' + 'script>'];
};

$('cars').innerHTML = CARS.map((s, i) => `<button data-i="${i}"><canvas width="264" height="176"></canvas>${s.name}</button>`).join('');
$('hosts').innerHTML = HOSTS.map(([n], i) => `<button class="pill" data-i="${i}">${n}</button>`).join('');
const on = (id, f) => { $(id).onclick = e => { const b = e.target.closest('button'); if (b) f(b.dataset); }; };
on('cars', d => { pick.car = CARS[d.i]; pick.paint = 0; ui(); cursor?.set({ car: pick.car.id, paint: pick.car.paints[0][0] }); });
on('paints', d => { pick.paint = +d.i; ui(); cursor?.set({ paint: pick.car.paints[d.i][0] }); });
for (const k of ['size', 'sound']) on(k, d => { pick[k] = d.v; ui(); cursor?.set({ [k]: d.v }); if (d.v === 'on') { cursor?.sound.start(); cursor?.E.honk(); } });
on('hosts', d => where(+d.i));

function ui() {
  const i = CARS.indexOf(pick.car), had = $('paints').contains(document.activeElement) && document.activeElement.dataset.i, press = (id, f) => [...$(id).children].forEach((b, n) => b.setAttribute('aria-pressed', f(b, n)));
  $('name').textContent = pick.car.name;
  $('paints').innerHTML = pick.car.paints.map(([n, h, k], j) => `<button data-i="${j}" aria-label="${n}" title="${n}" style="--c:${h}${k ? `;--d:${k}` : ''}"><i></i></button>`).join(''); if (had) $('paints').children[had]?.focus();
  press('paints', (b, n) => n === pick.paint); press('cars', (b, n) => n === i); for (const k of ['size', 'sound']) press(k, b => b.dataset.v === pick[k]);
  const [a, b, c] = line(), chosen = b.trim().split(' ').map(t => { const e = document.createElement('b'); e.textContent = t; return [e, ' ']; }).flat(); $('code').replaceChildren(a, ' ', ...chosen, c.trim()); done(); // each choice stays in one piece
  if (cars) { cars[i].setPaint(pick.paint); photo(i); big(); }
}
function where(i) { const [, how, note] = HOSTS[i]; $('where').innerHTML = `${how}<span>${note}</span>`; [...$('hosts').children].forEach((b, n) => b.setAttribute('aria-pressed', n === i)); }
function photo(i) { sheet.shot(cars[i], { yaw: .62 }, $('cars').children[i].firstChild.getContext('2d'), 0, 0, 132, 88, { span: 5.5, up: .78, dpr: 2 }); }
function big() { const v = $('big'), w = v.clientWidth, h = Math.round(w * 2 / 3); if (!w) return; v.width = w * dpr; v.height = h * dpr; sheet.shot(cars[CARS.indexOf(pick.car)], { yaw: .62 }, v.getContext('2d'), 0, 0, w, h, { span: 5.3, up: .7, dpr }); }

let timer; const label = $('copy').firstChild, done = () => { clearTimeout(timer); label.textContent = 'Copy'; };
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(line().join('')); label.textContent = 'Copied'; }
  catch { getSelection().selectAllChildren($('code')); label.textContent = 'Press Ctrl+C'; if (/Mac|iP/.test(navigator.platform)) label.textContent = 'Press ⌘C'; } // no clipboard access: the line is selected, ready to copy
  clearTimeout(timer); timer = setTimeout(done, 2400);
};

where(0); ui(); if (cars) { cars.forEach((_, i) => photo(i)); addEventListener('resize', big); }
if (cars && matchMedia('(any-pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) try { cursor = new Embed({ car: pick.car.id }); } catch (err) { console.warn(err); }
