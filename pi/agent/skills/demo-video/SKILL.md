---
name: demo-video
description: Create narrated technical demo videos of real CLIs, dashboards, and engineering workflows using HyperFrames. Use when building a shareable walkthrough (for Teams, PRs, or talks) with real captured UI, neural voiceover, subtle background audio, on-screen highlight callouts, and word-synced impact captions.
---

# Demo video

Build shareable technical demos as narrated tours of real running software rather than animated slide decks.
Load the `hyperframes` skill alongside this skill for timeline and render rules, and apply the
[writing skill](../writing/SKILL.md) to all spoken and on-screen copy.

Load the reference that applies to the current step:

- [Capture and layout](references/capture-and-layout.md) for live capture, layout patterns, HyperFrames Studio
  compatibility, on-screen highlight boxes, and impact captions.
- [Audio and render](references/audio-and-render.md) for neural voiceover generation with word timestamps,
  ambient background audio, and Teams-ready MP4 export.

## Workflow

1. Pick one real, representative workflow that proves the point end to end. Prefer a single realistic invocation
   over disconnected synthetic steps that undercut how the tool is actually used.
2. Draft the talk track in short beats (5 to 7 beats, roughly 45 to 70 seconds total). Generate the voiceover
   and word timestamps first so visual cuts, highlights, and captions lock to exact spoken timing.
3. Capture real artifacts from the system being demonstrated. Record live footage for dynamic or streaming
   behavior, take full-resolution screenshots for dense inspection views, and pull paired outputs (such as
   terminal output and UI state) from the same run so displayed numbers and state stay consistent.
4. Assemble the composition in HyperFrames with the captured system as the primary canvas. Draw highlight boxes
   and short labels directly over the UI regions being discussed, and layer word-synced impact captions along
   the bottom. Choose a layout that fits the workflow, such as full-screen for a single interface or
   split-screen when pairing a CLI with a UI (dropping the secondary pane once it becomes idle).
5. Verify with `npx hyperframes check --json` and inspect a `npx hyperframes snapshot` contact sheet covering
   every beat before rendering. Fix misaligned boxes, clipped labels, or overlapping captions, then render an
   H.264/AAC MP4.

## Style and tone

Write the talk track as an engineer giving a clear, practical tour to peers:

- Use natural spoken grammar, including articles ("into the dashboard", "in our build tool").
- Drop internal implementation details and incidental counts unless a specific measurement is the point of the
  demo (such as a before-and-after latency or build-time win).
- Keep on-screen labels short (a few words naming what the highlight box frames) and let the voiceover and
  impact captions carry the explanation.
- Show real artifacts for every claim. When a beat explains an external handoff (such as downloading CI
  artifacts or opening a generated report), show those actual files and the transition rather than an unrelated
  screen.
- Keep the final video self-contained: voiceover plus word-synced captions make it work both with sound on and
  muted in chat previews.
