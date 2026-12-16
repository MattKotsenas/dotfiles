# Capture and layout

## Recording real UI and outputs

Capture real tool output at the target canvas resolution (1920x1080) so highlight coordinates stay predictable:

- For dynamic or streaming UI behavior, drive headless Edge over Chrome DevTools Protocol
  (`--headless=new --remote-debugging-port=...`), capture JPEG frames in a loop while the workflow runs, and
  encode to 30 fps H.264 with `ffmpeg`.
- When pairing a CLI with a UI, save stdout and stderr from that exact run so any displayed terminal output
  matches the durations, names, and state shown in the UI.
- For dense inspection views (tables, timelines, graphs, or inspectors), capture static 1920x1080 PNGs from
  the same live session or real imported data. Static captures prevent navigation lag from shifting highlight
  timecodes.
- Hide transient browser banners (such as update or telemetry notice bars) via CDP before capturing so they do
  not crowd the top of the UI.

## Layout patterns

Match the layout to what the viewer needs to watch during each beat:

- Full-screen (`1840x1000` framed on a `1920x1080` canvas): default choice for single-surface walkthroughs
  and dense inspection views where readability matters most.
- Split-screen to full-width: useful when a CLI drives a live UI. Show the terminal beside the UI while
  commands run, then drop the terminal pane and expand the UI to full width once commands finish.

## HyperFrames composition structure

Keep `index.html` compatible with both `hyperframes snapshot`/`render` and the live HyperFrames Studio
editor:

- Place every `<video class="clip">`, `<img class="clip">`, `<audio class="clip">`, and scene host `<div>`
  as a direct child of `#root`. Wrapping `<video class="clip">` inside a nested container `<div>` can render
  in headless `snapshot` while appearing blank in Studio.
- Layer tracks cleanly from back to front:
  1. Optional secondary pane or backdrop (`z-index: 1`, active only while needed).
  2. Primary UI media clips (`z-index: 2`).
  3. On-top highlight boxes and short badges (`z-index: 10`, `pointer-events: none`).
  4. Impact closed captions (`z-index: 20`, `pointer-events: none`).
  5. Voiceover and background audio tracks.

## Highlight boxes and annotations

Draw highlight rectangles directly over the UI regions being discussed, timed to appear only after the target
element is visible on screen:

- Place short monospace badges in open dark space near the highlighted region so they never obscure content,
  timestamps, or inspector panels.
- Inspect a snapshot contact sheet at the midpoint of every beat to verify box alignment and confirm no badge
  clips past the right edge of the 1920x1080 frame.

## Impact closed captions

Build word-synced captions from the voiceover's word-boundary timestamps so the video reads smoothly even when
muted:

- Group spoken words into short chunks of 4 to 5 words, breaking early on beat boundaries or pauses longer
  than 0.35s.
- Render each chunk in a single centered bottom pill (`bottom: 36px`, bold 32px sans-serif, high-contrast dark
  backing) and highlight the active spoken word with a color change and slight scale pop.
- Clamp each chunk's fade-out time strictly before the next chunk's fade-in (leave at least a 0.10s gap) so
  consecutive pills never overlap on screen.
