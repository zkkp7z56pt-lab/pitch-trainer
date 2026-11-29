---
name: GitHub remote sync
description: The local Git tracking branch may lag the connected GitHub repository.
---

Before publishing, resolve the repository's current `main` through the GitHub connection. The local `origin/main` can be stale even when the local worktree is ahead of it.

**Why:** A production push must preserve commits already present on GitHub and avoid replacing them with a branch based on an older local tracking ref.

**How to apply:** Read the current remote ref, use its current tree and commit as the parent, then update the ref without force after confirming it has not moved.
