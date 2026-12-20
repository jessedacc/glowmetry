# Glowmetry

A private face-proportion scanner and glow-up planner, built as a web app for one iPhone.

- **Scan:** take a selfie or pick a photo. Google's open-source MediaPipe face model maps 478 points on the face *on the phone*, then the app straightens the head pose in 3D and measures symmetry, facial thirds, lip-to-chin, eye spacing and tilt, lips, nose, mouth, jaw and face shape, plus a rough skin-evenness read.
- **Plan:** hair, frames and grooming tips for the face shape, a simple skin routine, sleep and training basics, photo tips, a 4-week plan, a sleep log, and six daily habits with a streak.
- **Train:** a 5-minute daily posture routine, and two alternating 25-minute bodyweight workouts (A: push and legs, B: pull and legs). Each exercise has levels to move up through, and the app flags when he's ready for the next one. Plus a strength test every two weeks. Built for a 13 to 14 year old: no weights, form first.
- **Progress:** workouts per week, sleep for the last 10 nights, strength-test charts, every scan, and a 4-week habit calendar.
- **Skip these:** the risky looksmaxxing "hacks" (bone smashing, crash diets, peptides, DIY peels) and why to avoid them.

No ratings tiers, no paywall, and no attractiveness verdicts: the score is "closeness to typical proportions", and the page says so.

**Still growing (under 18) mode** is on by default (How it works → Settings). Faces change a lot through the teens, so it hides the overall score, points progress at skin and habits, adds teen-specific sleep, skin, training and growth advice, and suggests rescanning every 2 to 3 months instead of daily.

## Privacy

Photos are never uploaded. Scans, small photo thumbnails, workouts, tests, sleep and habit ticks are saved only in this browser on this phone (Progress → Delete all my data clears them). The first scan downloads the face model (about 18 MB) from jsDelivr and Google; after that it is cached and works offline.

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
| `track.js` | Workouts, posture routine, strength tests, sleep log and their charts |
| `analysis.js` | The measurements (pure functions) |
| `mesh.js` | MediaPipe's canonical face mesh, used for pose correction and the sample scan |
| `sw.js` | Offline cache |

No build step. To run it locally, serve the folder over HTTP (for example `python3 -m http.server`) and open `http://localhost:8000`.

## Credits

Face model and engine: [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) (Apache 2.0), loaded at runtime from `@mediapipe/tasks-vision@1.2.3`. Canonical face mesh from the MediaPipe repository (Apache 2.0).

Not a medical device. Proportions from one photo shift with angle, lens and light.
