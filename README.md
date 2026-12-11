# Parking Mania

**English** · [Tiếng Việt](README.vi.md)

**▶ Play now: <https://alfrededison.github.io/Parking-Mania/>**

![Driving at golden hour with shops and an office behind the yard](docs/screenshots/en/dusk.jpg)

Parking Mania is a 3D car-parking practice simulator that runs in the browser. You build the scenario yourself: pick your car, place parked cars and obstacles on the yard, mark the bay, then drive in and get a score.

There is nothing to install and no build step. Every model and texture is generated in code when the page loads.

## What it does

- **Start screen and settings:** a title screen over the live yard, with a settings page (language, graphics quality, sound, gearbox, creep, guides, mirrors, steering-wheel side, camera) and a controls page.
- **Your car:** six body styles (city car, hatchback, saloon, SUV, pickup, panel van), each with adjustable length and width and a choice of paint.
- **Scenario editor:** drag parked cars, cones, bollards, barriers, walls, kerbs, pillars, planters and painted bay rows onto the yard. Rotate, duplicate, undo and redo. Six ready-made scenarios are included.
- **Driving:** keyboard, mouse or touch. Choose between easy gears and a P-R-N-D selector, with optional creep. The steering holds its angle when you let go of the keys.
- **Driver aids:** reversing camera, adjustable door mirrors, parking sensors and predicted-path lines.
- **Driver’s seat view:** sit in a modelled cabin with a dashboard, live instruments, a steering wheel that turns, and a centre display that switches to the reversing camera in reverse. The interior mirror and both door mirrors are true reflections worked out from the driver’s eyes; drag one to tilt its glass. The steering wheel can be on the left or the right.
- **Contact that matches what you see:** collisions use the real body outline with rounded corners, door mirrors at mirror height, and the tyres. A bumper passes over a low kerb; a tyre does not.
- **Scoring:** graded A+ to E on angle, centring, depth, contacts, cones, number of moves and time. Afterwards you can view the parked car from above or walk round it.
- **Day, golden hour and night** lighting, each dry or in the rain: wet tarmac that mirrors the cars and lamps, puddles with ripples, falling rain, and mirrors and a reversing camera that mist over and bead with water.
- **English and Vietnamese** interface, switched with the EN / VI button.
- **Save and share:** scenarios are saved in the browser and can be exported as a text code.

## Screenshots

| | |
|---|---|
| ![Scenario editor](docs/screenshots/en/editor.jpg) Scenario editor | ![Reversing with camera and mirrors](docs/screenshots/en/reversing.jpg) Reversing with the camera and both mirrors |
| ![Result with the overhead view](docs/screenshots/en/result.jpg) Result with the overhead view | ![Walking round the parked car](docs/screenshots/en/walk-round.jpg) Walking round the parked car |
| ![Midday close-up](docs/screenshots/en/day.jpg) Midday | ![Night](docs/screenshots/en/night.jpg) Night |
| ![Title screen](docs/screenshots/en/title.jpg) Title screen | ![Settings page](docs/screenshots/en/settings.jpg) Settings |
| ![Reversing in the rain with wet mirrors](docs/screenshots/en/rain.jpg) Rain: wet tarmac and beaded mirrors | ![Reversing from the driver’s seat](docs/screenshots/en/cabin.jpg) From the driver’s seat |

## Controls

| Key | Action |
|---|---|
| `W` `S` or `↑` `↓` | Accelerate / brake (easy gears: forward / reverse) |
| `A` `D` or `←` `→` | Steer. The wheel holds where you leave it |
| `X` | Let go of the wheel: it unwinds as the car rolls |
| `Shift` | Gentle crawl and finer steering |
| `Space` | Handbrake. Finishes the attempt once inside the bay |
| `P` · `Q` `E` | Park · step the selector through P-R-N-D |
| `K` | Creep on / off |
| `C` `G` `M` | Camera · path guides · door mirrors |
| `B` | From the driver’s seat: hold to look back |
| `R` · `Esc` · `H` | Restart · back to the editor · show the controls |
| `O` · `F` | Settings · full screen |
| Drag · scroll | Look around · zoom. From the driver’s seat, drag a mirror to aim it |

On a phone or tablet there is an on-screen steering wheel, pedals and gear selector. The full-screen button also turns the game on its side where the browser allows it. The Bay alignment button hides or shows the bay alignment read-out. The blue P sign in the corner takes you back to the title screen.

## Run it locally

The game is plain static files. Serve the folder with any web server, for example:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` straight from disk also works in most browsers.

It needs a browser with WebGL and an internet connection on first load, because three.js and the fonts come from public CDNs.

## How it is built

- `index.html`: page shell and all styles.
- `js/core.js`: maths, collision helpers, vehicle catalogue.
- `js/i18n.js`: English → Vietnamese dictionary and the translation helper.
- `js/textures.js`, `js/cars.js`, `js/props.js`, `js/world.js`: procedural textures, vehicles, obstacles, the yard, sky, lighting and post-processing.
- `js/scenario.js`, `js/editor.js`: scenario data, presets, share codes and the editor.
- `js/drive.js`: vehicle dynamics, contact, sensors, cameras, HUD, sound and scoring.
- `js/main.js`: start-up, mode switching, dialogs and input.

Rendering uses [three.js](https://threejs.org/) r128.

## Licence

[CC BY-NC-SA 4.0](LICENSE). In short:

- free to use, copy and modify;
- you must credit this project and link back to it;
- no commercial use;
- anything you build from it must be published under the same licence, with its source.

Because commercial use is not allowed, this is a share-alike, source-available licence, not an "open source" licence in the strict OSI sense. three.js (MIT) and the fonts (SIL OFL) are loaded from CDNs and keep their own licences.
