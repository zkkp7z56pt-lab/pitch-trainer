---
name: Easy Composer notation
description: Preserve standard clef anchors and readable eighth-note engraving in Easy Composer.
---

In Easy Composer, match the Tone Trainer's clef glyph baselines: the treble spiral centers on the G line and the bass dots straddle the F line. Draw eighth-note flags on the correct side for stem direction, and beam adjacent eighth notes in pairs without crossing barlines.

Use inline SVG for selectable rhythm symbols rather than relying on Unicode music glyphs; unsupported fonts can render note choices as missing-glyph boxes.

**Why:** the user requested standard-looking notation, and browser font fallback rendered a half-note selection as a box.

**How to apply:** preserve these engraving rules when changing score layout, note spacing, clef rendering, or rhythm grouping. Use self-contained SVG shapes for note symbols shown in controls.
