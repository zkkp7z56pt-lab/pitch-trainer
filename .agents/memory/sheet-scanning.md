---
name: Sheet-scanning constraints
description: Privacy and validation decisions for importing photographed music into Composer.
---

Keep sheet-photo recognition on the device; do not introduce a remote recognition service without discussing that change with the user.

**Why:** Pitch Trainer is maintained as a static Cloudflare-hosted app, and the scan feature promises that photos are not uploaded. A remote service changes both that promise and operating requirements.

**How to apply:** Preserve a review step before replacing the student's melody. Recognition must leave uncertain results editable rather than implying every photo was read reliably.

Use real photographed scores alongside clean generated notation when changing recognition.

**Why:** Clean synthetic staffs passed while real printed staffs still failed: removing staff lines split noteheads, and stems, barlines, and accidental symbols were confused with rests.

**How to apply:** Validate the complete sequence of pitches, accidentals, durations, and rests, not only the count of recognized noteheads. Keep written notation separate from the instrument's sounding transposition.
