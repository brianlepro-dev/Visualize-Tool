// Deterministic build-sequence model for "acoustic-guitar-build" (3D Physical CAD Studio).
// Imported by model.test.mjs and embedded verbatim into the standalone HTML via build.mjs.
//
// DRAFT: the build order and part list follow common steel-string acoustic practice as
// described from general knowledge. No source has been pinned yet (network blocked the
// planned references), so every statement here is unverified. See evidence.json.
//
// One control drives everything: `stage` (0-5). Each stage adds parts to the instrument.

export const STAGES = [
  { id: "tonewood", name: "Tonewood", adds: ["top_blank", "back_blank"] },
  { id: "sides", name: "Bend sides", adds: ["sides", "blocks"] },
  { id: "brace", name: "Brace top", adds: ["top", "bracing"] },
  { id: "close", name: "Close box", adds: ["back", "binding"] },
  { id: "neck", name: "Fit neck", adds: ["neck", "truss_rod", "fretboard"] },
  { id: "setup", name: "Finish & string", adds: ["bridge", "strings"] },
];

export const MAX_STAGE = STAGES.length - 1;

// Parts that are consumed (cut into a shaped plate) once the next stage starts.
const CONSUMED_AFTER = { top_blank: 0, back_blank: 0 };

export const ALL_PARTS = STAGES.flatMap((s) => s.adds);

export const VARIANTS = {
  dreadnought: { label: "Dreadnought", stage: 0 },
};

export const BASE_VARIANT = "dreadnought";

function clampStage(v, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(MAX_STAGE, Math.round(n)));
}

/** True when `part` is physically present on the bench at `stage`. */
export function partPresent(part, stage) {
  const idx = STAGES.findIndex((s) => s.adds.includes(part));
  if (idx < 0 || stage < idx) return false;
  const lastStage = CONSUMED_AFTER[part];
  return lastStage === undefined || stage <= lastStage;
}

/**
 * Pure deterministic model.
 * @param {{ stage?: number }} [params]
 * @param {string} [variant]
 */
export function simModel(params = {}, variant = BASE_VARIANT) {
  const v = variant in VARIANTS ? variant : BASE_VARIANT;
  const stage = clampStage(params.stage, VARIANTS[v].stage);
  const present = {};
  for (const part of ALL_PARTS) present[part] = partPresent(part, stage);
  const fitted = ALL_PARTS.filter((p) => present[p]).length;

  return {
    variant: v,
    stage,
    stageName: STAGES[stage].name,
    stageNumber: stage + 1,
    stageCount: STAGES.length,
    present,
    partsFitted: fitted,
    // Top is shown lifted above the rim while it is being braced (exploded view).
    topLifted: stage === 2,
    // Fretboard is shown lifted off the neck while the neck is fitted, exposing the truss rod.
    fretboardLifted: stage === 4,
    boxClosed: stage >= 3,
    hasNeck: stage >= 4,
    playable: stage === MAX_STAGE,
    stringVibration: stage === MAX_STAGE ? 1 : 0,
  };
}
