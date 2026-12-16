# Audio and render

## Neural voiceover with word timestamps

Generate voiceover per beat before wiring visual cuts so every cut and highlight aligns to spoken timing.
`edge-tts` provides Microsoft Azure Neural voices (such as `en-US-AndrewMultilingualNeural`) with millisecond
`WordBoundary` events and requires no local model weights:

1. Install once if missing: `python -m pip install -q edge-tts`.
2. Synthesize each beat separately with `boundary="WordBoundary"` (around `rate="+6%"` to `"+8%"` for crisp
   pacing) and retry transient websocket closes (up to 4 attempts with a short sleep).
3. Measure each beat MP3's exact duration with `ffprobe`, concatenate them with `ffmpeg` using a 0.35s leading
   pad, 0.45s pauses between beats, and a 0.8s tail pad, and save global beat and word timestamps to
   `assets/voiceover-meta.json`.
4. Drive `index.html` clip `data-start`/`data-duration`, highlight timings, and impact caption timelines
   directly from `assets/voiceover-meta.json`.

## Subtle background audio

Avoid dead silence behind the narration. When no licensed track is provided, synthesize a quiet, warm stereo
ambient pad with `ffmpeg` (`aevalsrc` harmonic sine chord through a 640 Hz low-pass filter, 70 Hz high-pass
filter, gentle 1.5s fade-in and fade-out, low gain around `volume=0.10`).

Place both tracks as direct `<audio class="clip">` children of `#root` with the voiceover at `data-volume="1.0"`
and the ambient bed around `data-volume="0.55"`. Confirm `npx hyperframes check --json` reports zero audio
errors or warnings.

## Rendering and sharing in Teams

Render to a standard H.264 + AAC MP4:

```bash
npx hyperframes render --output "<project-dir>/<name>.mp4" --json
```

Verify the output with `ffprobe` (1920x1080, 30 fps, `h264` video, `aac` audio) and check file size (a 60-second
technical UI demo typically lands around 5 to 12 MB). Drag and drop the MP4 directly into Microsoft Teams for
inline playback.

Stop any background preview server (`npx hyperframes preview "<project-dir>" --stop`) when finished; all
project sources and rendered outputs remain on disk.
