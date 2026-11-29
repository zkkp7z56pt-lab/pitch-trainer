---
name: Audio attempt cancellation
description: Prevent delayed microphone and audio requests from restarting after a practice tool stops.
---

Invalidate pending audio-resume and microphone permission attempts when their tool is stopped. If a cancelled permission request later returns a stream, stop every returned track before using it. Do not allow its animation loop or playback timers to restart.

**Why:** Browser permission and audio-resume promises can resolve after the student has left a practice tool; cleanup alone does not invalidate those late results.

**How to apply:** Keep cancellation behavior in shared audio tools and modes, and test late completions after explicit stop or unmount.
