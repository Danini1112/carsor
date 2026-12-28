// Carsor — launch settings. A link left empty hides its button.
export const SITE = {
  url: 'https://carsor.dadamlab.studio/', // where this copy lives: used in the line given to other sites
  add: 'add.html',
  kofi: 'https://ko-fi.com/oudamuy',            // e.g. 'https://ko-fi.com/yourname'
  github: 'https://github.com/Danini1112/carsor',
  desktop: 'desktop.html', // visits to this page show how many people want the desktop app
  analytics: true,     // Vercel Web Analytics: turn it on in the Vercel project too
};
for (const a of document.querySelectorAll('[data-link]')) { const u = SITE[a.dataset.link]; if (u) { a.href = u; a.hidden = false; } }
if (SITE.analytics && !/^(localhost|127\.)/.test(location.hostname)) { const s = document.createElement('script'); s.defer = true; s.src = '/_vercel/insights/script.js'; document.head.append(s); }
