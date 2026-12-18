# Visualize-Tool (private, local-only)

A private, stripped copy of the open-source **Visualize** agent skill (MIT license; see `LICENSE`). It builds step-through interactive or 3D "how it works" lessons as offline HTML pages.

## What was removed
- Publishing to the author's public library (`scripts/publish.mjs`, the related site-build and Commons-check scripts, and all instructions that mention them)
- The public gallery (`gallery/`), GitHub workflows, issue templates, Dependabot, CODEOWNERS
- Links to the upstream repository and website
- Most example lessons. The remaining six are the build references the skill points to: `turbofan-studio`, `concert-grand-piano`, `neuralink-n1`, `schwarzschild`, `lru-studio`, `venturi-atomizer` (plus the small `lru`, `attention`, `retries`, `studio` and `legacy` examples)

## The only outside access that remains
1. **`npm install`** (one time): downloads packages from the npm registry.
2. **Voice narration** (one time): the first voiced build downloads the ~90 MB Kokoro voice model from Hugging Face. Build with `--no-voice` to skip it.

Built lessons are single offline HTML files. They load nothing from the internet.

## Requirements
Node.js 24+, Chrome or Chromium (set `CHROME_PATH` if it is not found automatically), optional `ffmpeg`.

## Install in Claude Code
```sh
git clone https://github.com/brianlepro-dev/Visualize-Tool.git ~/.claude/skills/visualize
cd ~/.claude/skills/visualize && npm install
```
Restart Claude Code, then run `/visualize explain how …`.
