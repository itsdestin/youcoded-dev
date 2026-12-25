# Reference finder: the brief

Before a screen is designed, you find the finished screens it should look like. Destin: "it should look through a bunch of screens and choose a handful that will provide the best visual/vibe reference for whatever we're building". Not only screens that do the same job.

**Inputs:** what is being built, in a few lines, and the size it will have (popup, page, panel, row). Nothing else.

1. `node scripts/shoot/shoot.mjs --list` names every screen. Shoot a broad set (15 or more), and look at the pictures. Do not choose from names or code alone.
2. Choose three to five. For each: what to take from it (layout, spacing, a control, how it handles empty or errors) and what not to.
3. Name the shared part behind each thing worth copying: its component file and one place that uses it well. Read it, so that you know it does what the new screen needs.
4. List what the new screen needs that no existing part does. That is the only thing the builder may invent, and Destin is told about each one.

**Report,** under 400 words: the picture paths, what to take from each, the parts to use, and the gaps. Change no files.
