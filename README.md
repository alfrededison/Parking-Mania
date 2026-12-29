# Parking Mania

**English** · [Tiếng Việt](README.vi.md)

**▶ Play now: <https://alfrededison.github.io/Parking-Mania/>**

![Driving at golden hour with shops and an office behind the yard](docs/screenshots/en/dusk.jpg)

Parking Mania is a 3D car-parking practice simulator that runs in the browser. You build the scenario yourself: pick your car, place parked cars and obstacles on the yard, mark the bay, then drive in and get a score.

There is nothing to install and no build step. Every model and texture is generated in code when the page loads.

## What it does

- **Runs on slower machines:** three graphics presets, and an Advanced section to set resolution, dynamic resolution, effects, shadows, wet-ground reflections, lamps, car detail and mirrors one by one. Auto, run by itself on the first visit, measures the frame rate at each preset and keeps the best one the device runs smoothly. Low simplifies the cars, lighting and mirrors and, when it has to, softens the picture to hold 24 frames a second or better. Only High draws the wet ground as a true mirror and lights every lamp. A frame-rate read-out can be switched on in Settings.
- **Save and watch again:** after an attempt is scored, **Save replay** keeps it, and **Replays** on the title screen plays it back: the car drives itself exactly as you drove it, from your first touch of the controls, while you choose the camera. Play, pause or start it again. Saved attempts stay in this browser (the newest 20).
- **Start screen and settings:** a title screen over the live yard, with a settings page (language, graphics, frame-rate read-out, sound, how faint the on-screen panels are, gearbox, creep, guides, mirrors, steering-wheel side, camera), a controls page and a list of saved replays.
- **Install it and play offline:** Parking Mania can be added to the home screen or installed as an app (the Install app button on the title screen, where the browser offers it, shows how), and after the first visit it plays without a connection.
- **Your car:** six body styles (city car, hatchback, saloon, SUV, pickup, panel van), each with adjustable length and width and a choice of paint.
- **Scenario editor:** drag parked cars, cones, bollards, barriers, walls, kerbs, pillars, planters, painted bay rows, wheel stops, motorbikes, trees, town houses, a gate in a fence, ramps and platforms, a garage inside a house and a two-tier car stacker onto the yard. Rotate, duplicate, undo and redo. The target bay can ask for a parking direction: an arrow shows which way the nose must point. Eighteen ready-made scenarios are included, from a first bay to a ferry deck.
- **Slopes and raised ground:** ramps, platforms, raised garage floors and pavements carry the car, and everything else stands on them. The car pitches and rolls with the ground, and on a slope it runs back unless you brake or accelerate. Easy gears hold it for you when you let go; with P-R-N-D you do it yourself, and rolling back costs points.
- **Streets and buildings:** hill streets, two walled ramps up to a roof car park, narrow alleys between town houses, a gate with its leaves swung in, a garage up a short ramp, and the lower deck of a two-tier stacker with cars parked over your head. House fronts are built piece by piece: recessed windows that reflect the sky and light up after dark, shutters, balconies with pot plants, shop windows under awnings and signs, tin roofs, water tanks and washing lines. Pines and street trees carry real foliage. Walls, upper floors and tree crowns step out of the way when they would hide your car from the camera.
- **Driving:** keyboard, mouse, touch, or a real steering wheel and pedals. Choose between easy gears and a P-R-N-D selector, with optional creep. The steering holds its angle when you let go of the keys.
- **Real wheels:** a wheel such as the Logitech G29 is set up once under Settings → Wheel and pedals: turn it, press each pedal, pull the paddles for D and R. It works through the browser's Gamepad API, so there is no force feedback.
- **Park automatically (off by default):** stand still inside the lines for two seconds and the attempt is scored without pressing P; after a pass the next ready-made scenario follows by itself unless you touch something.
- **Driver aids:** reversing camera, adjustable door mirrors, parking sensors and predicted-path lines at both ends of the car (Settings can limit them to the end you drive towards).
- **Driver’s seat view:** sit in a modelled cabin with a dashboard, live instruments, a steering wheel that turns, and a centre display that switches to the reversing camera in reverse. The interior mirror and both door mirrors are true reflections worked out from the driver’s eyes; drag one to tilt its glass. The steering wheel can be on the left or the right. Keys 1, 2 and 3 (or the buttons on screen) turn your head to the left window, ahead and the right window, and each camera remembers how you left it.
- **Contact that matches what you see:** collisions use the real body outline with rounded corners, door mirrors at mirror height, and the tyres, each measured from the ground it stands on. A bumper passes over a low kerb; a tyre does not. A tall van does not fit under the stacker's upper deck. A wheel stop halts the tyre and only counts against you if you hit it hard.
- **Scoring:** out of 100, graded A+ (95), A (90), B (80), C (70), D (60), E (50) and F (fail: under 50, outside the bay, or facing against the arrow in a bay that has one). Small faults (angle, position, moves, time) cost 20 at most, so a park inside the lines that touches nothing always makes a B. A hit costs 30, so one is never a B; the kerb or a cone costs 15, so one can still make a B and two cannot. An F from contact is told to book a few more lessons. Afterwards you can view the parked car from above or walk round it.
- **Day, golden hour and night** lighting, each dry or in the rain: wet tarmac that mirrors the cars and lamps, puddles with ripples, falling rain, and mirrors and a reversing camera that mist over and bead with water.
- **English and Vietnamese** interface, switched with the EN / VI button.
- **Save and share:** save scenarios in the browser under a name of your own (on phones too), then open them again from cards beside the ready-made ones, each with a small picture of the yard from above, or export them as a text code.

## Screenshots

| | |
|---|---|
| ![Scenario editor](docs/screenshots/en/editor.jpg) Scenario editor | ![Reversing with camera and mirrors](docs/screenshots/en/reversing.jpg) Reversing with the camera and both mirrors |
| ![Result with the overhead view](docs/screenshots/en/result.jpg) Result with the overhead view | ![Walking round the parked car](docs/screenshots/en/walk-round.jpg) Walking round the parked car |
| ![Midday close-up](docs/screenshots/en/day.jpg) Midday | ![Night](docs/screenshots/en/night.jpg) Night |
| ![Title screen](docs/screenshots/en/title.jpg) Title screen | ![Settings page](docs/screenshots/en/settings.jpg) Settings |
| ![Reversing in the rain with wet mirrors](docs/screenshots/en/rain.jpg) Rain: wet tarmac and beaded mirrors | ![Reversing from the driver’s seat](docs/screenshots/en/cabin.jpg) From the driver’s seat |
| ![Watching a saved attempt, paused, with the mirrors and reversing camera](docs/screenshots/en/replay.jpg) Watching a saved attempt | |

### Slopes, streets and garages

| | |
|---|---|
| ![Reversing downhill into a gap on a 10% street](docs/screenshots/en/hill-street.jpg) Hill street: reverse downhill into the gap | ![Turning round on the landing between two steep ramps](docs/screenshots/en/roof-deck.jpg) Ramps to the roof deck: turn round on the landing |
| ![Reversing uphill into a bay in the rain](docs/screenshots/en/hill-bays.jpg) Hillside car park in the rain | ![Reversing into a narrow alley between houses](docs/screenshots/en/alley.jpg) Narrow alley between the houses |
| ![Driving through a 3 m gate into a courtyard](docs/screenshots/en/gate.jpg) Through a narrow gate | ![Climbing the ramp into a garage at night](docs/screenshots/en/garage.jpg) Up the ramp into the garage |
| ![Reversing onto the lower pallet of a two-tier stacker](docs/screenshots/en/stacker.jpg) Two-tier stacker | |

### On a phone

Held upright:

| | | |
|---|---|---|
| ![Reversing on a phone held upright, with both mirrors, the reversing camera, the wheel and the pedals](docs/screenshots/en/phone-p-reverse.jpg) Reversing with the mirrors and camera | ![The result on a phone held upright, with the score at the bottom](docs/screenshots/en/phone-p-result.jpg) The result | ![Editing on a phone held upright: a picked car's settings and its bar](docs/screenshots/en/phone-p-editor.jpg) Editing a parked car |

On its side:

| | |
|---|---|
| ![Reversing on a phone on its side, with both mirrors and the reversing camera](docs/screenshots/en/phone-l-reverse.jpg) Reversing with the mirrors and camera | ![The driver's seat on a phone, with the reversing camera on the centre screen](docs/screenshots/en/phone-l-cabin.jpg) From the driver's seat |
| ![Reversing uphill in the rain at golden hour on a phone](docs/screenshots/en/phone-l-rain.jpg) Hillside car park in the rain | ![Editing on a phone on its side: a picked car's settings and its bar](docs/screenshots/en/phone-l-editor.jpg) Editing a parked car |

## Controls

| Key | Action |
|---|---|
| `W` `S` or `↑` `↓` | Accelerate / brake (easy gears: forward / reverse) |
| `A` `D` or `←` `→` | Steer. The wheel holds where you leave it |
| `X` | Let go of the wheel: it unwinds as the car rolls |
| `Shift` | Gentle crawl and finer steering |
| `Space` | Handbrake |
| `P` · `Q` `E` | Park, which ends the attempt and scores it (outside the bay it scores nothing; restart to try again) · step the selector through R, N and D |
| `K` | Creep on / off |
| `C` `G` `M` | Camera · path guides · door mirrors |
| `B` · `1` `2` `3` | From the driver’s seat: hold to look back · look left, ahead, right |
| `R` · `Esc` · `H` | Restart · back to the editor · show the controls |
| `O` · `F` | Settings · full screen |
| Drag · scroll | Look around · zoom. From the driver’s seat, drag a mirror to aim it |
| `Space` · `R` · `Esc` | While watching a replay: play or pause · from the start · leave |

On a phone or tablet there is an on-screen steering wheel, pedals and gear selector; pinch the picture to zoom, and in the editor twist two fingers to turn the view and slide them to tilt it. Tap an object in the editor to bring up its bar: rotate it, **Adjust** its size and other settings, or delete it. **Set-up** holds the settings for the whole scenario: your car, the light and the weather. The full-screen button also turns the game on its side where the browser allows it. The Bay alignment button hides or shows the bay alignment read-out. The blue P sign in the corner takes you back to the title screen.

## Run it locally

The game is plain static files. Serve the folder with any web server, for example:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` straight from disk also works in most browsers.

It needs a browser with WebGL and an internet connection on first load, because three.js and the fonts come from public CDNs. The offline copy (the service worker) only runs over `http://localhost` or HTTPS.

## How it is built

- `index.html`: page shell and all styles.
- `js/core.js`: maths, collision helpers, vehicle catalogue.
- `js/i18n.js`: English → Vietnamese dictionary and the translation helper.
- `js/textures.js`, `js/cars.js`, `js/props.js`, `js/world.js`: procedural textures, vehicles, obstacles, the yard, sky, lighting and post-processing.
- `js/terrain.js`: ground height under ramps, raised floors and pavements, how a car sits on it, and hiding buildings that block the camera.
- `js/buildings.js`: ramps, the garage, town houses with their fronts built piece by piece, the gate, the two-tier stacker and wheel stops.
- `js/streetlife.js`: trees and parked motorbikes.
- `js/scenario.js`, `js/editor.js`: scenario data, presets, share codes and the editor.
- `js/drive.js`: vehicle dynamics, contact, sensors, cameras, HUD, sound, scoring, and recording and replaying attempts.
- `js/wheel.js`: a real steering wheel and pedals: set-up and reading them.
- `js/main.js`: start-up, mode switching, graphics settings, dialogs, saved replays and input.
- `community/assets/preview.js`: the scenario pictures, shared by the game and the community page.
- `sw.js`, `site.webmanifest`: offline play and installing as an app.

Rendering uses [three.js](https://threejs.org/) r128.

## Licence

[CC BY-NC-SA 4.0](LICENSE). In short:

- free to use, copy and modify;
- you must credit this project and link back to it;
- no commercial use;
- anything you build from it must be published under the same licence, with its source.

Because commercial use is not allowed, this is a share-alike, source-available licence, not an "open source" licence in the strict OSI sense. three.js (MIT) and the fonts (SIL OFL) are loaded from CDNs and keep their own licences.
