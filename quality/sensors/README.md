# Sensor recordings (`quality/sensors/`)

This directory holds accelerometer traces used to verify `StepDetector` (`app/src/walk/steps/`).

## Included files (synthetic only)

All `synthetic-*.json` files are **synthetically generated** waveforms for unit and regression tests. They are **not** real phone recordings and do **not** replace Gate 1 street testing.

| File | Placement | Rate | Duration | Purpose |
| --- | --- | --- | --- | --- |
| `synthetic-hand-30hz.json` | `hand` | 30 Hz | 60 s | Steady hand-held walk (~1.9 Hz cadence); expects fast start and 0 false stops |
| `synthetic-pocket-60hz.json` | `pocket` | 60 Hz | 60 s | Brisker pocket walk (~2.1 Hz cadence, tilted phone orientation) |
| `synthetic-walk-stop-walk-30hz.json` | `hand` | 30 Hz | 35 s | Walk 14 s, stop 8 s, resume walk 13 s; verifies pause and resume transitions |
| `synthetic-still-noise.json` | `hand` | 30 Hz | 20 s | Stationary hand jitter around gravity; expects 0 steps and no false walking |

## JSON format

Exported by `SensorRecorder` in `app/src/platform/motion/sensorRecorder.ts`:

```json
{
  "version": 1,
  "recordedAt": "2026-12-26T14:00:00.000Z",
  "placement": "hand",
  "sampleRateHz": 30,
  "synthetic": true,
  "notes": "...",
  "samples": [
    { "t": 0, "x": 0.12, "y": 9.81, "z": -0.04 }
  ]
}
```

Valid `placement` values: `hand`, `pocket`, `bag`, `desk`, `unknown`.

## Gate 1: adding real phone recordings

1. Open `/debug` on the public HTTPS link **and** inside the Android debug APK (note: Capacitor webview uses `DeviceMotionEvent` when supported; verify real hardware output at Gate 1).
2. Tap **Start motion** (on iOS this triggers `DeviceMotionEvent.requestPermission()` directly from the tap gesture).
3. Record three short street traces:
   - `real-android-hand.json` (walk 30 s, stop 10 s, walk 20 s)
   - `real-android-pocket.json` (walk 30 s, stop 10 s, walk 20 s)
   - `real-ios-hand.json` (walk 30 s, stop 10 s, walk 20 s)
4. Export JSON from `/debug` (powered by `SensorRecorder.toJSON(true)`) and save into this directory without `"synthetic": true`.
5. Replay with `StepDetector` and tune `DEFAULT_STEP_DETECTOR_CONFIG` only if real traces show missed stops or false pauses.

> Do not include personal metadata, GPS coordinates, or route traces in sensor JSON files.
