# Carsor

Your cursor is now a toy car. It drives, drifts and spins donuts.

**Live: https://carsor.dadamlab.studio**

![Carsor](share.png)

## Gestures

| Do this | Get this |
| --- | --- |
| Click | Headlights (a rain light on Apex) |
| Hold | Donuts (Apex spins faster and faster, until kerbs flash up) |
| Right-click | Doors (Apex has none: the driver waves) |
| Double-click | Horn |
| Scroll | Burnout |
| Shake | Barrel roll |
| Wait | Display case |

## Add it to your site

Paste one line before `</body>`, or let the [Add to your site](https://carsor.dadamlab.studio/add.html) page write it for you:

```html
<script src="https://carsor.dadamlab.studio/carsor.js" data-car="elf" async></script>
```

| Option | Values |
| --- | --- |
| `data-car` | `elf`, `quaranta`, `stallion`, `breeze`, `ronin`, `toro`, `beast`, `zenith`, `shogun`, `mistral`, `facet`, `apex` |
| `data-paint` | a colour of that car, as written by the page above |
| `data-size` | `small` (default), `medium`, `large` |
| `data-sound` | `on` (silent by default) |

From your own code: `Carsor.set({ car: 'ronin', size: 'medium' })`, `Carsor.stop()`, `Carsor.start()`. `window.Carsor` does not exist on touch screens or with reduced motion, so write `window.Carsor?.stop()`.

If your site has a Content Security Policy, allow `https://carsor.dadamlab.studio` in `script-src`.

## Run it

A static site: plain ES modules, no build step.

```
python3 -m http.server
```

Then open http://localhost:8000.

## Files

- `cars.js`: the twelve car models
- `engine.js`, `stage.js`: motion, camera and rendering
- `clips.js`, `sheet.js`: the animations and their frame-by-frame view
- `menu.js`: the right-click menu of the demo page (on links and selected text), so the car is never stuck behind the browser's. Shift + right-click still opens the browser's
- `thumbs-0.webp` to `thumbs-3.webp`: the pictures of the car row, one file per colour. Open `thumbs.html` to draw them again after changing a car
- `sound.js`: synthesised sounds, no audio files
- `carsor.js`, `embed.js`: the version for other sites. **When you change `embed.js` or a file it imports (`cars.js`, `engine.js`, `stage.js`, `clips.js`, `sound.js`, Three.js), raise `VERSION` in `carsor.js`**, or sites that already use Carsor keep the old one
- `add.html`, `add.js`: the "Add it to your site" page
- `vercel.json`: the long-lived addresses (`/v1/…`) used by other sites
- `site.js`: your links and the analytics switch. If you host your own copy, change the Ko-fi link here
- `desktop.html`: the page about a future desktop app

## Inspiration

Carsor is inspired by [Cat Cursor](https://cat-cursor-xi.vercel.app/) by Bitan ([@bitan_builds](https://x.com/bitan_builds)), a cat that lives on your cursor. Go play with it, and see the desktop app at [catcursor.space](https://www.catcursor.space/).

Carsor is an independent project: its code, cars and sounds are its own.

## Support

Carsor is free. If you like it, you can [buy me a coffee on Ko-fi](https://ko-fi.com/oudamuy).

## License

[MIT](LICENSE). Three.js 0.180 is included under its own [MIT license](LICENSE-three.txt).
The cars are original stylised models, not affiliated with or endorsed by any car maker.
