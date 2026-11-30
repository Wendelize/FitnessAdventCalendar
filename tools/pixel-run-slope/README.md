# Pixel Ski Run slope

`source.png` is the original pixel-art mountain (with the skiers). `build.py` turns it into the
assets used by concept 08:

- `src/assets/pixel-run-slope.png` — skiers and lift cabins removed (the cabins come back as
  animated sprites), the zigzag band repeated three times so the run scrolls, seams hidden under
  pines generated in the art's own palette.
- `src/pixelRunTrail.js` — the trail centreline, the 24 gift positions, the skier stand-points,
  and the scenery the app animates: lift cable curves, sky stars, lodge windows and the chimney.

```
pip install pillow numpy
python tools/pixel-run-slope/build.py          # 3 repeated bands (default)
python tools/pixel-run-slope/build.py 4 --debug  # longer run, plus debug-preview.png
```
