# Carsor

Your cursor is now a toy car. It drives, drifts and spins donuts.

**Live: https://carsor.dadamlab.studio**

![Carsor](share.png)

## Gestures

| Do this | Get this |
| --- | --- |
| Click | Headlights (a rain light on Apex) |
| Hold | Donuts (Apex spins faster and faster, and the kerbs come out) |
| Right-click | Doors (Apex has none: the driver waves) |
| Double-click | Horn |
| Scroll | Burnout |
| Shake | Barrel roll |
| Wait | Display case |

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
- `sound.js`: synthesised sounds, no audio files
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
