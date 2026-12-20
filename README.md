# Glowmetry

A private deep face scan, glow-up plan and neck & posture training app, built as a web app for one iPhone. Version 2.

## Scan tab

- **Guided camera scan (about 4 minutes).** The phone is propped at eye level and a voice guides seven steps: straight ahead, a slow turn left, a slow turn right, chin up, chin down, a big smile, and (optional) hair pushed back. Each step checks light, distance, centring and steadiness and finishes by itself. Around 150 frames are kept.
- **Or photos:** pick 5–20 selfies (straight on, turned both ways, one smiling).
- **Analysis on the phone:**
  - head angle of every frame;
  - the phone's lens, learned from the head turns;
  - a 3D rebuild of the face from all angles at once, with real camera perspective;
  - millimetre scale from the iris (about 11.7 mm across in nearly everyone);
  - 44 measurements, each with a 95% ± range (the scan is re-measured six times with a different part left out);
  - hairline from a hair-segmentation model, and a skin read by zone (texture, blotchiness, spots, redness, shine, under-eyes, tone);
  - smile width, corner lift and evenness.
- **Coach questions** (about 45; skip any or finish later): age, goals, hair, skin, eyes, teeth, neck health, sleep, food, style, photos. It's a built-in question flow, not an online chatbot.
- **Report:**
  - the five biggest wins;
  - a plan sorted by impact: hair (the exact cut and what to say to the barber), skin routine, jaw/neck/posture, sleep and food, smile, eyes and brows, style and colours, photos, mindset;
  - a daily checklist;
  - the face in 3D, every measurement explained, skin zones on the photo, side profile with the E-line;
  - risky trends to skip, what to expect and when, how accurate it is, and history to compare scans.

No overall attractiveness rating. The client is 13, so the app focuses on what he can change and tracks growth.

## Train tab

- **12-week neck, jaw & posture program:** Foundation (weeks 1–4), Build (5–8), Intense (9–12); weeks 4 and 8 are lighter.
- **Three hard sessions a week, alternating:**
  - **A, front and sides:** chin tucks, deep neck flexor holds, lying neck curls, lying side raises, hand-press holds, wall angels, stretches.
  - **B, back and traps:** lying neck extensions, hand-press holds, backpack shrugs, towel extensions, Y-T-W raises, cobra, upper-back extension.
- **Length:** 20–45 minutes depending on week and level (easier / hard / max).
- **Daily face & posture routine (about 13 minutes):** chin tucks, wall hold, tongue posture, nose breathing, correct swallow, squinch, even smile drill, jaw release, de-puff, neck stretch.
- **Follow-along video for every session:** an animated figure in sync with each rep (up / hold / down tempo), hold and rest. Voice counts the reps, beeps mark each phase, the screen stays awake, and the next move is shown during rests.
- **Adjusts over time:** after each main move he taps Easy / Good / Too hard / Pain. Easy twice in a row makes it harder; Too hard or Pain makes it easier, and Pain stops the session.
- **Safety:** no weights on the head, no neck harness, no bridges. Health answers (dizziness, tingling, bad headaches, frequent neck pain) lock the hard work to a gentle version. A past concussion or neck injury swaps the head-off-the-bed moves for safer holds until a doctor or physio clears it.
- **Tests every 2 weeks, with charts:** neck-flexor hold (stopwatch), neck size (tape measure), and head-forward angle from a side photo (body-pose model).
- **Exercise library:** every move can be previewed on its own.

## Privacy

Everything runs on the phone. Photos, measurements, answers and training logs are stored only in this app (IndexedDB and localStorage). Settings → Delete everything clears them.

The first scan downloads the face engine and model (about 19 MB) from jsDelivr and Google. The hair model (0.8 MB) and body model (9 MB) download the first time they're needed. The offline cache keeps them, so later scans work offline.

## Put it on the iPhone

1. Open the GitHub Pages link in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Open it from the Glowmetry icon. Needs iOS 16.4 or later.

To update after a new version: close the app fully (swipe it away) and open it again with internet.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Layout and styles |
| `app.js` | Tabs, scan flow, settings |
| `scanner.js` | Guided camera scan and photo import |
| `mp.js` | Loads the MediaPipe models with download progress |
| `analyze.js` | Runs hair, geometry (in `worker.js`), skin and posture reads |
| `worker.js` | Lens calibration, 3D rebuild, measurements and ± ranges, off the main thread |
| `measure.js` | Geometry: pose, perspective reconstruction, measurements, precision |
| `metrics.js` | The measurement catalogue: names, typical ranges, explanations, tips |
| `skin.js` | Skin zones, hairline and posture reads |
| `coach.js` | The question flow |
| `advice.js` | Builds the plan from the scan and answers |
| `report.js` | The report screen |
| `face3d.js` | The 3D face view |
| `program.js` | 12-week program, doses, progression, safety |
| `moves.js`, `rig.js` | Exercise definitions and the animated figure |
| `player.js` | Follow-along session player |
| `train.js` | Train tab |
| `db.js` | Storage |
| `mesh.js` | MediaPipe canonical face mesh |
| `sw.js` | Offline cache |

No build step. To run it locally, serve the folder over HTTP (for example `python3 -m http.server`) and open `http://localhost:8000`.

## Credits

Face, hair and pose models and engine: [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/guide) (Apache 2.0), loaded at runtime from `@mediapipe/tasks-vision@1.2.3`. Canonical face mesh from the MediaPipe repository (Apache 2.0).

Not a medical device. The measurements are careful estimates from a phone camera, not a medical scan.
