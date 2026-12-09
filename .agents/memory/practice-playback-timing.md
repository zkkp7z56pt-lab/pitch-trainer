---
name: Practice playback timing
description: Keep count-in indicators synchronized with audible clicks and make note progress animations smooth.
---

Use the same high-resolution audio clock for scheduled count-in clicks and the displayed active beat. Drive score progress from a monotonic animation-frame clock rather than a media timestamp that browsers may quantize, and update fill dimensions directly instead of layering CSS transitions over frame updates.

**Why:** Separate timers caused the visible count to drift from Web Audio clicks, while coarse media timestamps and overlapping transitions made note-duration bars advance in visible steps.

**How to apply:** When changing playback timing, keep audible beats, displayed count-in state, note highlights, and duration fills anchored to stable clocks. If playback is moved fully into Web Audio, use that context clock for the score state as well.
