[![The concept on desktop and phone, with an isometric green W key being pressed](public/og.png)](https://mkf-website-concept.vercel.app)

# MKF website concept

An unofficial redesign of the website for [MKF](https://github.com/Keychron/MKF), Keychron's open-source firmware for magnetic keyboards.

**[Open the live site](https://mkf-website-concept.vercel.app)**

> This is a personal concept. It is not affiliated with or endorsed by Keychron. The official website is [mkf.gg](https://mkf.gg/).

## What you can try

- **Press any key** and the isometric key in the hero moves with it. Drag the slider to change its actuation point.
- **Eight feature demos**, including Rapid Trigger, SOCD, Gamepad Analog and Response Curve.
- **Light and dark themes**, on desktop and mobile.

The demos are simulations that explain each feature. They don't run the firmware or connect to a keyboard.

## Run it

You need [Node.js](https://nodejs.org/) 22.12 or later.

```sh
npm install
npm run dev
```

`npm run build` writes the static site to `dist/`.

## How it is built

The site uses [Vite](https://vite.dev/) and plain JavaScript, with no framework.

| File | What it does |
| --- | --- |
| `index.html` | All page content. `<!-- icon:name -->` and `<!-- art:name -->` are replaced with SVGs from `src/icons` and `src/art` at build time. |
| `src/keycap.js` | The isometric key used by the hero and the demos. |
| `src/travel.js` | Hero input, spring and actuation. |
| `src/features.js` | The eight demos and their tabs. |
| `src/rapid-trigger.js` | Turns a key movement into presses and releases for the Rapid Trigger demo. |
| `src/style.css` | Both themes, as variables at the top, then the layout. |
| `src/key.js` | An earlier 3D version of the hero, loaded only at `/?key=3d`. |

The build maps the colours in `src/art` to theme variables and stops if it finds one it doesn't know. The map is in `vite.config.js`.

## Credits

Website by [@xeeroo](https://x.com/xeeroo). MKF is made by [Keychron](https://www.keychron.com/).

The code is available under the [MIT license](LICENSE). Names, copy and some assets belong to others: see [NOTICE.md](NOTICE.md).
