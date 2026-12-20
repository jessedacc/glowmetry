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
- **3 or 4 hard sessions a week, built as circuits and alternating:**
  - **A, front and sides:** warm-up, chin tucks, then a main circuit of lying neck curls and side raises; a hold circuit (deep neck flexor hold, sideways hand presses); finishers (curl hold, curl pulses, side hold); a posture circuit (wall angels, cobra); stretches.
  - **B, back and traps:** warm-up, chin tucks, then a main circuit of lying neck extensions, backpack shrugs and towel extensions; a hold circuit (backward and forward hand presses); finishers (extension hold, extension pulses, side presses); a posture circuit (Y-T-W, cobra); upper-back extension; stretch.
- **Intensity:** moves in a circuit run back to back with a few seconds to switch, with 15–30 s rest between rounds. Every rep follows a beat: 1 s up, 1 s squeeze, 2 s down (1 / 0.5 / 1.5 in the Intense phase). From the Build phase the last round of the main circuit is a burnout: hit the target, then keep going until the form breaks.
- **Length:** about 20 minutes in week 1 at Hard, building to 30–35 by the end. Easy is 14–24 minutes, Max 30–40 (an extra round, more reps, shorter rests, burnouts and finishers from week 1). A level picked in Train overrides the questionnaire.
- **Adjusts live and over time:** between rounds he taps Easy / Good / Too hard / Pain. Easy adds 3 reps (5 s on holds) to the remaining rounds straight away; Too hard takes them off. After the session, each circuit's last answer moves that circuit's moves up or down for next time. Pain stops the session and makes those moves easier.
- **No two sessions the same:** each A or B session rotates the order of the moves, swaps in different hold and posture pairs, and runs the main circuit as straight sets, a ladder (reps climb each round), a drop (reps fall each round) or a slow-motion first round, in turn. Every third session the finisher becomes a **record attempt**: one all-out set of the main lift, with the record saved and charted. The daily routine changes its order every day.
- **Music:** original beats generated on the phone (Auto mix, Energy, Trap, Phonk, Chill house, Lo-fi, or off), at 120 BPM so every rep lands on the beat. It drops to a breakdown in rests, builds into each set, hits on the first rep, changes style and key between parts, re-arranges itself every 16 seconds from a new seed each session, and gets quieter while the coach talks. Volume is in Settings.
- **Coach voice with variety:** many versions of every line, form cues and praise mixed into the count, halfway / three left / last rep calls, and a "new record" call.
- **Daily face & posture routine (about 10 minutes):** chin tucks, wall hold, tongue posture, correct swallow, nose breathing, squinch, even smile drill, jaw release, de-puff, neck stretch.
- **Follow-along video for every session:** an animated figure in sync with each rep (up / squeeze / down), hold, switch and rest. Voice counts the reps, beeps mark each phase, the screen stays awake, and the next move is shown during switches and rests.
- **Form guide for every exercise (33):** a looping animated demo, what it trains and why it helps, setup, step-by-step, form checkpoints, common mistakes with the fix, breathing, what you should feel, easier and harder versions, and when to stop. It opens from the exercise library, from any move on a session card (with today's dose), and from the Form guide button during a workout.
- **Safety:** no weights on the head, no neck harness, no bridges; fast up is fine, jerky never is. Health answers (dizziness, tingling, bad headaches, frequent neck pain) lock the hard work to a gentle version. A past concussion or neck injury swaps the head-off-the-bed moves for safer holds until a doctor or physio clears it.
- **Tests every 2 weeks, with charts:** neck-flexor hold (stopwatch), neck size (tape measure), and head-forward angle from a side photo (body-pose model).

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
| `program.js` | 12-week program as circuits: doses, beat, progression, safety, and the second-by-second timeline |
| `moves.js`, `rig.js` | Exercise definitions and the animated figure |
| `form.js` | The full form guide for every exercise |
| `exsheet.js` | Exercise guide sheet: looping demo and form guide |
| `player.js` | Follow-along session player, with live round adjustments and burnouts |
| `music.js` | Workout music generated on the phone: five styles at 120 BPM, locked to the session clock |
| `lines.js` | The coach's lines in many versions, and rest-screen tips |
| `train.js` | Train tab |
| `db.js` | Storage |
| `mesh.js` | MediaPipe canonical face mesh |
| `sw.js` | Offline cache |

No build step. To run it locally, serve the folder over HTTP (for example `python3 -m http.server`) and open `http://localhost:8000`.

## Credits

Face, hair and pose models and engine: [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/guide) (Apache 2.0), loaded at runtime from `@mediapipe/tasks-vision@1.2.3`. Canonical face mesh from the MediaPipe repository (Apache 2.0).

Not a medical device. The measurements are careful estimates from a phone camera, not a medical scan.
