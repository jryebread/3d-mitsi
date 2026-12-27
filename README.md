# The Stationmaster — character test

An original faceless clay-toy character, and a 15-second test film.
Everything is built in code with three.js: no downloaded models, textures or sounds, no insignia from the reference.

| File | What it is |
|---|---|
| `stationmaster-test.mp4` | the film, 1920×1080, 24 fps, with sound |
| `stationmaster-test-vertical.mp4` | the same film reframed for 1080×1920 |
| `character-sheet.png` | front, three-quarter, back and close-up |

## Change things

- **Character** `src/character.js`: colours are in `M` at the top; body shape is the `PROF` table; the cap, collar, pockets, buttons, belt and moustache each have their own block.
- **World and train** `src/world.js`. **Light and sky** `src/look.js`.
- **Performance and cameras** `src/film.js`: `act(t)` poses him at any second, `camera(t)` holds the five shots.
- **Sound** `sound.py`: timed from the same cue seconds as `film.js`; change both together.

A new character is mostly new colours, a new hat and new props on the same body.

## Render

Needs Node, Python 3 with numpy, ffmpeg, and a headless Chrome at the path set in `lib.mjs`.

```
npm install
node snap.mjs 48 0.5 4.4,9.6          # quick stills at those seconds -> out/dev
node render.mjs out/final 0 359 160   # full film; finished frames are skipped, so delete them after a change
python3 sound.py                      # -> out/sound.wav
ffmpeg -framerate 24 -i out/final/f%04d.png -i out/sound.wav -c:v libx264 -crf 14 -pix_fmt yuv420p -c:a aac -b:a 256k -shortest stationmaster-test.mp4
```

For 9:16: `node render.mjs out/final-v 0 359 160 1 portrait` (`snap.mjs` also takes `portrait` as its last argument).

Run one render at a time: the GPU is the limit, so two at once are no faster and can make macOS drop the graphics
context. `render.mjs` notices that, restarts the browser and redoes the frame. On the M4 a full film takes about
17 to 25 minutes. Run `bash check.sh FILM.mp4` after encoding; it finds black, frozen or flashing frames.

## How the look is made

Each frame is the average of 160 to 256 complete renders. Every one uses a slightly different lens position, instant,
sun position and sky direction, which gives real depth of field, motion blur, soft shadows and shading in the creases
(`src/gl.js`). Light does not bounce between objects; a tinted fill stands in for that.
