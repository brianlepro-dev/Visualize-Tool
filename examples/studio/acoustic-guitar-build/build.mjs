#!/usr/bin/env node
// Standalone HTML Studio builder for "acoustic-guitar-build" (3D Physical CAD Studio).
//
//   node build.mjs [--out <page.html>] [--mode interactive|studio]
//
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { studioPage } from "../../../src/studio/director.mjs";
import { buildMode } from "../../../scripts/lib/presentation.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const manifest = new URL("../../../package.json", import.meta.url);
const REPO_ROOT = dirname(fileURLToPath(manifest));
const { buildSync } = createRequire(manifest)("esbuild");

const outArg = process.argv.indexOf("--out");
const out = outArg > 0 ? resolve(process.argv[outArg + 1]) : join(REPO_ROOT, "dist", "acoustic-guitar-build.html");

// Automatically embed offline Kokoro narration when voice.json exists beside build.mjs
const voicePath = join(HERE, "voice.json");
const evidence = JSON.parse(readFileSync(join(HERE, "evidence.json"), "utf8"));
const VOICE = !process.argv.includes("--no-voice") && existsSync(voicePath) ? JSON.parse(readFileSync(voicePath, "utf8")) : null;

const modelSrc = readFileSync(join(HERE, "model.mjs"), "utf8");

const bundleRes = buildSync({
  entryPoints: [join(HERE, "scene.mjs")],
  bundle: true,
  write: false,
  format: "iife",
  platform: "browser",
  target: ["es2022"],
  minify: true,
  nodePaths: [join(REPO_ROOT, "node_modules")],
});
const engineBundle = bundleRes.outputFiles[0].text;

const ALL_PARTS = [
  "top_blank", "back_blank", "sides", "blocks", "top", "bracing", "back", "binding",
  "neck", "truss_rod", "fretboard", "bridge", "strings",
];

// DRAFT storyboard: general steel-string acoustic practice, NOT yet checked against sources.
const STEPS = [
  {
    step: 0,
    tab: "Tonewood",
    title: "Bookmatched plates of tonewood",
    narration:
      "A steel-string acoustic starts as rough tonewood. Each plate is a board sawn through its thickness and opened like a book, so the two halves mirror each other, then glued along a centre seam. Spruce is a common choice for the top; harder woods such as rosewood or mahogany for the back and sides.",
    focus: ["top_blank", "back_blank"],
    accents: { top_blank: "cobalt", back_blank: "cobalt" },
    reveal: ALL_PARTS,
    camera: { preset: "bench", zoom: 0.86 },
    sim: { stage: 0 },
    callouts: [
      { target: "top_blank", label: "Spruce top · two mirrored halves", place: "top" },
      { target: "back_blank", label: "Rosewood back", place: "bottom" },
    ],
    tryOut: null,
  },
  {
    step: 1,
    tab: "Sides",
    title: "Sides bent to the body outline",
    narration:
      "The sides are thin strips of the back wood. Heat, from a hot bending iron or a heated mould, softens them until they hold the curve of the outline. Solid blocks join them at the neck and tail, and notched linings along both edges give the top and back more surface to glue to.",
    focus: ["sides", "blocks"],
    accents: { sides: "cobalt", blocks: "teal" },
    reveal: ALL_PARTS,
    camera: { preset: "sides", zoom: 1.12 },
    sim: { stage: 1 },
    callouts: [
      { target: "sides", label: "Heat-bent sides + linings", place: "top" },
      { target: "blocks", label: "Neck block", place: "right" },
    ],
    tryOut: null,
  },
  {
    step: 2,
    tab: "Bracing",
    title: "X-bracing under the top",
    narration:
      "The top is cut to shape, and the soundhole and rosette are cut in. Underneath, spruce braces are glued in an X that crosses just below the soundhole. Steel strings pull hard on the bridge; the bracing lets a thin top resist that pull and still vibrate. The top is shown lifted so you can see its underside.",
    focus: ["top", "bracing"],
    accents: { top: "cobalt", bracing: "teal" },
    reveal: ALL_PARTS,
    camera: { preset: "under", zoom: 1.0 },
    sim: { stage: 2 },
    callouts: [
      { target: "bracing", label: "X-brace", place: "bottom" },
      { target: "top", label: "Soundhole + rosette", place: "top" },
    ],
    tryOut: null,
  },
  {
    step: 3,
    tab: "Close box",
    title: "Top and back close the box",
    narration:
      "The back, stiffened by its own straight cross braces, is glued to one edge of the sides and the braced top to the other. Binding strips are then set into channels cut around both edges, sealing the end grain and protecting the corners.",
    focus: ["back", "binding"],
    accents: { back: "cobalt", binding: "teal" },
    reveal: ALL_PARTS,
    camera: { preset: "box", zoom: 1.15 },
    sim: { stage: 3 },
    callouts: [
      { target: "binding", label: "Binding seals the edges", place: "top" },
      { target: "back", label: "Back glued to the rim", place: "bottom" },
    ],
    tryOut: null,
  },
  {
    step: 4,
    tab: "Neck",
    title: "Neck, truss rod and fretboard",
    narration:
      "The neck is carved, often from mahogany, with a channel down its length for an adjustable steel truss rod that counters the pull of the strings. A fretboard, often ebony or rosewood, is fretted and glued on top; here it is lifted to show the rod. On this model the neck meets the body at the fourteenth fret.",
    focus: ["neck", "truss_rod", "fretboard"],
    accents: { neck: "cobalt", truss_rod: "teal", fretboard: "cobalt" },
    reveal: ALL_PARTS,
    camera: { preset: "neck", zoom: 1.0 },
    sim: { stage: 4 },
    callouts: [
      { target: "truss_rod", label: "Adjustable truss rod", place: "top" },
      { target: "fretboard", label: "Fretted fretboard", place: "bottom" },
    ],
    tryOut: null,
  },
  {
    step: 5,
    tab: "Finish",
    title: "Finish, bridge and strings",
    narration:
      "Coats of finish seal the wood. The bridge is glued to the top, a bone saddle and nut set the string height, and six steel strings are tuned to pitch. The braced top now turns string vibration into sound. Try it: step the build back to the stage where the box is closed but there is no neck yet.",
    focus: ["bridge", "strings"],
    accents: { bridge: "cobalt", strings: "teal" },
    reveal: ALL_PARTS,
    camera: { preset: "hero", zoom: 1.0 },
    sim: { stage: 5 },
    callouts: [
      { target: "bridge", label: "Bridge + bone saddle", place: "bottom" },
      { target: "strings", label: "Six steel strings", place: "top" },
    ],
    tryOut: {
      prompt: "Open Tune and move Build stage back to where the box is closed but has no neck yet.",
      checkSrc: "(sim) => sim.boxClosed === true && sim.hasNeck === false",
      successText: "Correct: Close box, stage 4 of 6. The body is a sealed, braced box before the neck goes on.",
    },
  },
];

const html = studioPage({
  title: (evidence.draft === true ? "Draft · " : "") + "How an Acoustic Guitar Is Built",
  about: "Steel-string acoustic, from tonewood to strings · 3D build sequence",
  hint: "Drag to orbit · Scroll to zoom",
  sceneId: "acoustic-guitar-build",
  engine: "A",
  mode: buildMode(process.argv, "studio"),
  themeDefault: "light",
  variants: [{ name: "dreadnought", label: "Dreadnought", defaults: {} }],
  controls: [{ id: "stage", label: "Build stage", min: 0, max: 5, step: 1, unit: "" }],
  telemetry: [
    { id: "stageName", label: "Stage", formatSrc: "(s) => `${s.stageNumber}/${s.stageCount} · ${s.stageName}`" },
    { id: "partsFitted", label: "Parts on bench", formatSrc: "(s) => String(s.partsFitted)" },
  ],
  evidence: evidence.draft === true ? null : evidence,
  steps: STEPS,
  voice: VOICE,
  modelSrc,
  engineBundle,
});

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`Built ${out} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
