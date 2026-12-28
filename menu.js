// Carsor — the page's own right-click menu. The browser's menu is drawn above everything and takes the pointer away: the car would freeze behind it.
// Used by the demo page only. The version for other sites (embed.js) never touches their menu.
const COPIED = 850, EDGE = 8;

export class Menu {
  constructor({ onPick = () => {} } = {}) {
    this.onPick = onPick; const m = this.el = document.createElement('div'); m.id = 'menu'; m.tabIndex = -1; m.hidden = true; m.setAttribute('role', 'menu'); document.body.append(m);
    // one highlight for mouse and keyboard: the focused line
    m.addEventListener('pointermove', e => { const b = e.target.closest('button'); if (b !== document.activeElement) (b || m).focus({ preventScroll: true }); });
    m.addEventListener('pointerleave', () => { if (this.isOpen) m.focus({ preventScroll: true }); });
    m.addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.pick(b); });
    m.addEventListener('keydown', e => this.key(e));
    // a press outside only closes the menu, like a system menu; a right-click outside goes on and opens its own
    addEventListener('pointerdown', e => { this.eat = false; if (!this.isOpen || m.contains(e.target)) return; this.close(); if (e.button === 0) { this.eat = true; e.stopImmediatePropagation(); } }, true);
    addEventListener('click', e => { if (this.eat) { this.eat = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    // press, slide, release: the release picks the line, as on a Mac
    addEventListener('pointerup', e => { if (this.eat) setTimeout(() => { this.eat = false; }); if (!this.isOpen || e.button !== 2 || Math.hypot(e.clientX - this.from[0], e.clientY - this.from[1]) < 6) return; const b = e.target.closest?.('#menu button'); if (b) this.pick(b); });
    for (const k of ['blur', 'resize', 'hashchange', 'popstate']) addEventListener(k, () => this.close(false)); addEventListener('scroll', () => this.close(false), { passive: true });
  }
  get isOpen() { return !this.el.hidden; }
  // items: [label, action]. An action that returns a promise keeps the menu open until its answer has been read.
  open(items, x, y, { label, keyboard = false } = {}) {
    clearTimeout(this.timer); const m = this.el; if (!this.isOpen) this.back = document.activeElement; this.from = [x, y]; this.busy = false;
    m.setAttribute('aria-label', label); m.replaceChildren(...items.map(([text, run]) => { const b = document.createElement('button'); b.setAttribute('role', 'menuitem'); b.tabIndex = -1; b.textContent = text; b.run = run; return b; }));
    m.hidden = false; const w = m.offsetWidth, h = m.offsetHeight, W = document.documentElement.clientWidth, left = x + w + EDGE > W, up = y + h + EDGE > innerHeight;
    m.style.left = Math.max(EDGE, left ? Math.min(x, W - EDGE) - w : x) + 'px'; m.style.top = Math.max(EDGE, up ? y - h : y) + 'px'; m.style.transformOrigin = `${left ? 'right' : 'left'} ${up ? 'bottom' : 'top'}`;
    (keyboard ? m.firstChild : m).focus({ preventScroll: true });
  }
  close(restore = true) { if (!this.isOpen) return; clearTimeout(this.timer); this.el.hidden = true; if (restore) this.back?.focus?.({ preventScroll: true }); }
  async pick(b) {
    if (this.busy) return; this.onPick(); const r = b.run(); if (!r?.then) { this.close(); return; }
    this.busy = true; const said = await r; if (!b.isConnected) return; b.textContent = said; b.setAttribute('role', 'status'); this.timer = setTimeout(() => this.close(), COPIED);
  }
  key(e) {
    const all = [...this.el.children], i = all.indexOf(document.activeElement), n = all.length, to = { ArrowDown: (i + 1) % n, ArrowUp: i < 0 ? n - 1 : (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); all[to].focus(); } else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); this.close(); }
  }
}

const copy = text => async () => { try { await navigator.clipboard.writeText(text); return 'Copied'; } catch { return 'Could not copy'; } };
export function linkItems(a) {
  const tab = ['Open in new tab', () => { window.open(a.href, '_blank', 'noopener'); }], link = ['Copy link', copy(a.href)];
  return a.target === '_blank' ? [tab, link] : [['Open', () => { location.href = a.href; }], tab, link];
}
export const textItems = text => [['Copy', copy(text)]];
