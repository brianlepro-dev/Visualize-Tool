import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ALL_PARTS, MAX_STAGE, STAGES, simModel } from "./model.mjs";

describe("acoustic-guitar-build model", () => {
  it("is deterministic and defaults to the first stage", () => {
    assert.deepEqual(simModel({}), simModel({}));
    assert.equal(simModel({}).stage, 0);
    assert.equal(simModel({}).stageName, "Tonewood");
  });

  it("clamps and rounds invalid stage values", () => {
    assert.equal(simModel({ stage: -4 }).stage, 0);
    assert.equal(simModel({ stage: 99 }).stage, MAX_STAGE);
    assert.equal(simModel({ stage: 2.6 }).stage, 3);
    assert.equal(simModel({ stage: Number.NaN }).stage, 0);
    assert.equal(simModel({ stage: 1 }, "unknown").variant, "dreadnought");
  });

  it("has no non-finite numbers at any stage", () => {
    for (let s = 0; s <= MAX_STAGE; s++) {
      for (const [k, v] of Object.entries(simModel({ stage: s }))) {
        if (typeof v === "number") assert.ok(Number.isFinite(v), `${k} at stage ${s}`);
      }
    }
  });

  it("blanks exist only at stage 0 and are replaced by shaped plates", () => {
    assert.equal(simModel({ stage: 0 }).present.top_blank, true);
    assert.equal(simModel({ stage: 1 }).present.top_blank, false);
    assert.equal(simModel({ stage: 1 }).present.top, false);
    assert.equal(simModel({ stage: 2 }).present.top, true);
    assert.equal(simModel({ stage: 3 }).present.back, true);
  });

  it("adds parts in build order and never removes a fitted structural part", () => {
    let prev = new Set();
    for (let s = 0; s <= MAX_STAGE; s++) {
      const present = simModel({ stage: s }).present;
      for (const p of STAGES[s].adds) assert.equal(present[p], true, `${p} at stage ${s}`);
      for (const p of prev) {
        if (!p.endsWith("_blank")) assert.equal(present[p], true, `${p} removed at ${s}`);
      }
      prev = new Set(ALL_PARTS.filter((p) => present[p]));
    }
  });

  it("only exposes the exploded views on their own stage", () => {
    assert.equal(simModel({ stage: 2 }).topLifted, true);
    assert.equal(simModel({ stage: 3 }).topLifted, false);
    assert.equal(simModel({ stage: 4 }).fretboardLifted, true);
    assert.equal(simModel({ stage: 5 }).fretboardLifted, false);
  });

  it("challenge: box closed but no neck is true only at stage 3", () => {
    const check = (sim) => sim.boxClosed && !sim.hasNeck;
    const passing = [];
    for (let s = 0; s <= MAX_STAGE; s++) if (check(simModel({ stage: s }))) passing.push(s);
    assert.deepEqual(passing, [3]);
  });

  it("is playable only when fully strung", () => {
    assert.equal(simModel({ stage: 4 }).playable, false);
    assert.equal(simModel({ stage: 5 }).playable, true);
    assert.equal(simModel({ stage: 5 }).partsFitted, ALL_PARTS.length - 2);
  });
});
