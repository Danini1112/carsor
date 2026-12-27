# Carsor

Live: https://carsor.dadamlab.studio

Your cursor is now a toy car. A static site: plain ES modules, no build step.

- `site.js`: links (Ko-fi, desktop page) and analytics switch
- `cars.js`: the ten car models
- `engine.js`, `stage.js`: motion, camera and rendering
- `desktop.html`: interest page for the desktop app

Run locally: `python3 -m http.server`, then open http://localhost:8000.

Three.js 0.180 is vendored (MIT licence).
