# Glowmetry

A private face-proportion scanner and glow-up planner, built as a web app for one iPhone.

- **Scan:** take a selfie or pick a photo. Google's open-source MediaPipe face model maps 478 points on the face *on the phone*, then the app straightens the head pose in 3D and measures symmetry, facial thirds, lip-to-chin, eye spacing and tilt, lips, nose, mouth, jaw and face shape, plus a rough skin-evenness read.
- **Plan:** hair, frames and grooming tips for the face shape, a simple skin routine, sleep and training basics, photo tips, a 4-week plan, a sleep log, and six daily habits with a streak.
- **Train:** a daily face routine of about 8 minutes: chin tucks, a wall head hold, gentle tongue posture, nose breathing, cheek lifts, an eye smile, jaw release, a neck stretch and a morning de-puff. He ticks each one; 7 of 9 counts as a day. Holds get longer at level 2 (10 complete days) and level 3 (25). None of it changes bone: it trains posture, breathing, smile and a relaxed jaw. Every exercise has an animated follow-along demo (tap Play): it shows the move, counts reps and holds for his level with optional beeps, and offers to tick the exercise off at the end.
- **Progress:** face-training days per week, how often each exercise was done in the last 28 days, sleep for the last 10 nights, every scan, and a 4-week habit calendar.
- **Skip these:** the risky looksmaxxing "hacks" (bone smashing, crash diets, peptides, DIY peels) and why to avoid them.

No ratings tiers, no paywall, and no attractiveness verdicts: the score is "closeness to typical proportions", and the page says so.

**Still growing (under 18) mode** is on by default (How it works → Settings). Faces change a lot through the teens, so it hides the overall score, points progress at skin and habits, adds teen-specific sleep, skin, training and growth advice, and suggests rescanning every 2 to 3 months instead of daily.

## Privacy

Photos are never uploaded. Scans, small photo thumbnails, face training, sleep and habit ticks are saved only in this browser on this phone (Progress → Delete all my data clears them). The first scan downloads the face model (about 18 MB) from jsDelivr and Google; after that it is cached and works offline.

## Put it on the iPhone

1. Open the GitHub Pages link in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Open it from the new Glowmetry icon. It runs full screen like an app. Needs iOS 16.4 or later.

Saved scans live with the Home Screen app. If it's deleted from the Home Screen, its saved scans go with it.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Page layout and styles |
| `app.js` | Screens, scanning, plan, habits, progress |
| `track.js` | Face training routine, sleep log and their charts |
| `move.js` | Animated demos and the follow-along player for each face exercise |
| `analysis.js` | The measurements (pure functions) |
| `mesh.js` | MediaPipe's canonical face mesh, used for pose correction and the sample scan |
| `sw.js` | Offline cache |

No build step. To run it locally, serve the folder over HTTP (for example `python3 -m http.server`) and open `http://localhost:8000`.

## Credits

Face model and engine: [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) (Apache 2.0), loaded at runtime from `@mediapipe/tasks-vision@1.2.3`. Canonical face mesh from the MediaPipe repository (Apache 2.0).

Not a medical device. Proportions from one photo shift with angle, lens and light.
