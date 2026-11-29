---
name: Guided practice lifecycle
description: Why guided breaks unmount tools, and how to avoid late microphone capture or lost drafts.
---

Guided activities unmount on breaks, step changes, and exit so their audio and microphone cleanup actually runs.

**Why:** A permission request can finish after a child has already left the activity. Cleanup alone is insufficient: the delayed promise could start recording again after the microphone was supposedly stopped.

**How to apply:** Invalidate asynchronous microphone and audio-resume attempts when leaving a tool. Stop any stream returned by a cancelled attempt before using it, and prevent its animation loop or playback timers from restarting.

Keep the single current Composer draft in tab memory as well as attempting browser persistence.

**Why:** A guided break deliberately unmounts Composer. If browser storage is blocked or full, relying only on component state and a swallowed storage error would discard the student's edits on resume.

**How to apply:** Preserve the current draft across tool remounts, warn when device saving fails, and never imply that an in-memory draft survives reloading or closing the tab. Do not auto-clear a composition when a guided session starts or restarts.
