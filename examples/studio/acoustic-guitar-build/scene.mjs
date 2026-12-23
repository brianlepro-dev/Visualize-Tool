import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  addArchitecturalEdges,
  baseMount,
  createStudioStage,
  createSurfaceMaterial,
  curvedRim,
  strut,
  tunedStrings,
} from "../../../src/studio/engine-a.ts";

// Steel-string acoustic guitar (dreadnought-style) build sequence.
//
// DRAFT GEOMETRY — proportions are approximate and NOT verified against a source.
// Scale: 1 scene unit ~ 10 inches. Body length 2.0 (x -1..1), lower bout half-width 0.78,
// upper bout 0.58, waist 0.53, depth 0.45. Scale length 2.54 (nut x 2.427 -> saddle x -0.113),
// neck meets body at fret 14 (x 1.0). Frets follow the equal-temperament rule
// d(n) = L * (1 - 2^(-n/12)). Top faces +Y, neck points +X.

const BODY_HALF = [
  [-1.0, 0.0],
  [-0.96, 0.3],
  [-0.84, 0.56],
  [-0.62, 0.74],
  [-0.34, 0.78],
  [-0.08, 0.67],
  [0.14, 0.53],
  [0.36, 0.55],
  [0.58, 0.58],
  [0.78, 0.52],
  [0.92, 0.34],
  [0.99, 0.12],
];
// Closed loop: tail -> +z side -> neck end -> -z side.
const BODY_CONTOUR = [
  ...BODY_HALF,
  [1.0, 0.0],
  ...BODY_HALF.slice(1).reverse().map(([x, z]) => [x, -z]),
];

const BACK_Y = 0.0;
const PLATE_T = 0.025;
const RIM_Y0 = PLATE_T;
const RIM_H = 0.45;
const TOP_Y = RIM_Y0 + RIM_H; // underside of top
const TOP_SURF = TOP_Y + PLATE_T; // 0.5
const SOUNDHOLE = { x: 0.47, r: 0.2 };
const SCALE = 2.54;
const NUT_X = 2.427;
const SADDLE_X = NUT_X - SCALE;
const BOARD_T = 0.025;
const BOARD_TOP = TOP_SURF + BOARD_T;
const BOARD_END_X = NUT_X - SCALE * (1 - 2 ** (-20 / 12));
const TOP_LIFT = 0.9;
const BOARD_LIFT = 0.32;

const CAMERA_PRESETS = {
  hero: { position: [-3.2, 6.4, 7.6], target: [0.05, -0.05, 0], zoom: 1.0 },
  bench: { position: [-3.4, 6.8, 6.6], target: [-1.05, -0.1, 0], zoom: 1.0 },
  sides: { position: [-4.4, 4.4, 5.6], target: [-1.05, 0.05, 0], zoom: 1.12 },
  under: { position: [-4.3, 0.35, 6.6], target: [-1.05, 0.7, 0], zoom: 1.0 },
  box: { position: [-4.6, 1.5, 6.0], target: [-1.0, 0.1, 0], zoom: 1.15 },
  neck: { position: [-1.6, 5.2, 6.8], target: [0.55, 0.1, 0], zoom: 1.0 },
};

function sampleContour(points, samples = 220) {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
    "centripetal",
    0.5,
  );
  const out = [];
  for (let i = 0; i < samples; i++) {
    const p = curve.getPoint(i / samples);
    out.push([p.x, p.z]);
  }
  return out;
}

/** Offset a closed sampled contour along its normals (positive = outward). */
function offsetContour(pts, d) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const sign = area >= 0 ? -1 : 1;
  return pts.map((p, i) => {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const next = pts[(i + 1) % pts.length];
    const tx = next[0] - prev[0];
    const tz = next[1] - prev[1];
    const len = Math.hypot(tx, tz) || 1;
    return [p[0] + (-tz / len) * sign * d, p[1] + (tx / len) * sign * d];
  });
}

/** Half-width of the sampled outline at station x. */
function halfWidthAt(pts, x) {
  return Math.max(...pts.filter(([cx]) => Math.abs(cx - x) < 0.02).map(([, z]) => Math.abs(z)));
}

function plateMesh(contour, thickness, mat, hole) {
  const shape = new THREE.Shape();
  shape.moveTo(contour[0][0], -contour[0][1]);
  for (let i = 1; i < contour.length; i++) shape.lineTo(contour[i][0], -contour[i][1]);
  shape.closePath();
  if (hole) {
    const h = new THREE.Path();
    h.absarc(hole.x, 0, hole.r, 0, Math.PI * 2, true);
    shape.holes.push(h);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 48,
  });
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  addArchitecturalEdges(mesh, 30, { opacity: 0.18 });
  return mesh;
}

function block(w, h, d, mat, bevel = 0.006) {
  const geo = bevel > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(bevel, Math.min(w, h, d) * 0.4)) : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  addArchitecturalEdges(mesh, 30, { opacity: 0.16 });
  return mesh;
}

/** A brace laid in the XZ plane from (x0,z0) to (x1,z1), standing `h` tall. */
function brace(x0, z0, x1, z1, h, w, mat) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const m = block(len, h, w, mat, 0.008);
  m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
  return m;
}

export function mount(canvas, ctx = {}) {
  const stage = createStudioStage(canvas, {
    theme: ctx.theme === "dark" ? "dark" : "light",
    cameraMode: "telephoto",
    fov: 26,
    gtao: true,
    gtaoIntensity: 0.5,
    gtaoRadius: 0.26,
    cameraPresets: CAMERA_PRESETS,
    initialCamera: "hero",
    pixelRatioCap: 2,
  });

  const wood = (tintHex, opts = {}) =>
    createSurfaceMaterial(opts.tone ?? "clayLight", {
      finish: "woodGrain",
      repeat: opts.repeat ?? [6, 2],
      roughness: opts.roughness ?? 0.55,
      metalness: 0.02,
      clearcoat: 0.04,
      clearcoatRoughness: 0.4,
      tintHex,
      lockColor: true,
    });
  const spruce = wood(0xe4c992, { repeat: [8, 2] });
  const rosewood = wood(0x5c3424, { tone: "clayDark", repeat: [5, 2] });
  const mahogany = wood(0x8a5434, { tone: "clayMid", repeat: [4, 1] });
  const ebony = wood(0x2b2724, { tone: "graphite", roughness: 0.4, repeat: [6, 1] });
  const braceWood = wood(0xf0dcb0, { repeat: [3, 1] });
  const finishedMats = [spruce, rosewood, mahogany];
  const bone = createSurfaceMaterial("clayLight", { roughness: 0.4, tintHex: 0xf2ece0, lockColor: true });
  const nickel = createSurfaceMaterial("graphite", {
    finish: "brushed",
    roughness: 0.25,
    metalness: 0.85,
    tintHex: 0xc9ccd2,
    lockColor: true,
  });

  stage.root.add(baseMount({ y: -0.04, radius: 3.6 }));

  // Everything sits in one group shifted so the full instrument is centered.
  const guitar = new THREE.Group();
  guitar.position.x = -1.05;
  stage.root.add(guitar);

  const contour = sampleContour(BODY_CONTOUR);
  const parts = {};
  const register = (id, obj, anchor, accent = "cobalt") => {
    guitar.add(obj);
    parts[id] = obj;
    stage.registerPart(id, obj, { anchor, accent });
  };

  /* 0. Tonewood blanks — each plate is two bookmatched halves with a centre seam. */
  const blankPair = (mat, zCenter) => {
    const g = new THREE.Group();
    for (const side of [-1, 1]) {
      const half = block(2.1, PLATE_T, 0.83, mat, 0.004);
      half.position.set(0, PLATE_T / 2, zCenter + side * 0.42);
      if (side < 0) half.rotation.y = Math.PI; // mirrored grain, as when a billet is opened like a book
      g.add(half);
    }
    return g;
  };
  register("top_blank", blankPair(spruce, -0.95), [0, PLATE_T, -0.95]);
  register("back_blank", blankPair(rosewood, 0.95), [0, PLATE_T, 0.95]);

  /* 1. Sides bent to the outline + neck and tail blocks. */
  const sides = curvedRim({
    contour: BODY_CONTOUR,
    height: RIM_H,
    wallThickness: 0.022,
    y0: RIM_Y0,
    subdivisions: 10,
    tone: "clayDark",
    material: rosewood,
  });
  // Kerfed lining strips glued inside the top and bottom edges of the rim.
  const inner = offsetContour(contour, -0.024).filter((_, i) => i % 4 === 0);
  for (const y0 of [RIM_Y0, TOP_Y - 0.05]) {
    sides.add(
      curvedRim({ contour: inner, height: 0.05, wallThickness: 0.02, y0, subdivisions: 3, material: braceWood }),
    );
  }
  register("sides", sides, [-0.34, TOP_Y, 0.78]);

  const blocks = new THREE.Group();
  const neckBlock = block(0.1, RIM_H - 0.01, 0.3, mahogany);
  neckBlock.position.set(0.93, RIM_Y0 + RIM_H / 2, 0);
  const tailBlock = block(0.07, RIM_H - 0.01, 0.26, mahogany);
  tailBlock.position.set(-0.955, RIM_Y0 + RIM_H / 2, 0);
  blocks.add(neckBlock, tailBlock);
  register("blocks", blocks, [0.93, TOP_Y, 0]);

  /* 2. Top plate with soundhole + rosette; X-bracing glued to its underside. */
  const top = new THREE.Group();
  const topPlate = plateMesh(contour, PLATE_T, spruce, SOUNDHOLE);
  topPlate.position.y = TOP_Y;
  top.add(topPlate);
  const rosette = new THREE.Mesh(
    new THREE.RingGeometry(SOUNDHOLE.r + 0.025, SOUNDHOLE.r + 0.06, 96),
    createSurfaceMaterial("graphite", { roughness: 0.5, tintHex: 0x2f3338, lockColor: true }),
  );
  rosette.rotation.x = -Math.PI / 2;
  rosette.position.set(SOUNDHOLE.x, TOP_SURF + 0.0015, 0);
  top.add(rosette);
  register("top", top, [SOUNDHOLE.x, TOP_SURF, SOUNDHOLE.r + 0.06]);

  const bracing = new THREE.Group();
  const BR_H = 0.055;
  const by = TOP_Y - BR_H / 2;
  const cross = 0.16; // X crossing sits just below the soundhole
  for (const s of [1, -1]) {
    const b = brace(cross - 0.46, -s * 0.55, cross + 0.4, s * 0.48, BR_H, 0.028, braceWood);
    b.position.y = by;
    bracing.add(b);
  }
  const upper = brace(0.76, -0.47, 0.76, 0.47, BR_H, 0.03, braceWood);
  upper.position.y = by;
  const tone1 = brace(-0.26, 0.06, -0.66, 0.4, BR_H * 0.8, 0.022, braceWood);
  tone1.position.y = TOP_Y - (BR_H * 0.8) / 2;
  const tone2 = brace(-0.2, 0.3, -0.48, 0.56, BR_H * 0.8, 0.022, braceWood);
  tone2.position.y = TOP_Y - (BR_H * 0.8) / 2;
  const bridgePlate = block(0.16, 0.012, 0.44, mahogany, 0.003);
  bridgePlate.position.set(SADDLE_X + 0.01, TOP_Y - 0.006, 0);
  bracing.add(upper, tone1, tone2, bridgePlate);
  register("bracing", bracing, [cross, TOP_Y - BR_H, 0], "teal");

  /* 3. Back (with ladder braces) closes the box; binding seals both edges. */
  const back = new THREE.Group();
  const backPlate = plateMesh(contour, PLATE_T, rosewood);
  backPlate.position.y = BACK_Y;
  back.add(backPlate);
  for (const x of [-0.62, -0.25, 0.14, 0.62]) {
    const half = halfWidthAt(contour, x) - 0.06;
    const lb = brace(x, -half, x, half, 0.04, 0.026, braceWood);
    lb.position.y = PLATE_T + 0.02;
    back.add(lb);
  }
  register("back", back, [-0.5, BACK_Y + 0.01, 0.75]);

  const binding = new THREE.Group();
  const outer = offsetContour(contour, 0.008).filter((_, i) => i % 4 === 0);
  for (const y0 of [0, TOP_Y]) {
    binding.add(
      curvedRim({ contour: outer, height: PLATE_T + 0.004, wallThickness: 0.012, y0, subdivisions: 3, material: bone }),
    );
  }
  register("binding", binding, [-0.62, TOP_SURF, 0.74]);

  /* 4. Neck (mahogany) with adjustable truss rod under an ebony fretboard. */
  const neck = new THREE.Group();
  const neckLen = NUT_X - 1.0 + 0.02;
  const shaft = block(neckLen, 0.1, 0.19, mahogany, 0.035);
  shaft.position.set(1.0 + neckLen / 2 - 0.01, TOP_SURF - 0.05, 0);
  const heel = block(0.14, RIM_H - 0.02, 0.17, mahogany, 0.03);
  heel.position.set(1.07, RIM_Y0 + RIM_H / 2 - 0.02, 0);
  const head = block(0.66, 0.05, 0.27, mahogany, 0.02);
  const headPivot = new THREE.Group();
  headPivot.position.set(NUT_X + 0.01, TOP_SURF - 0.03, 0);
  headPivot.rotation.z = -0.24; // headstock angled back so strings press on the nut
  head.position.set(0.34, 0, 0);
  headPivot.add(head);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.07, 14), nickel);
      post.position.set(0.18 + i * 0.17, 0.045, side * 0.085);
      const tuner = block(0.05, 0.03, 0.09, nickel, 0.008);
      tuner.position.set(0.18 + i * 0.17, -0.02, side * 0.18);
      headPivot.add(post, tuner);
    }
  }
  neck.add(shaft, heel, headPivot);
  register("neck", neck, [1.7, TOP_SURF - 0.1, 0.1]);

  const truss = new THREE.Group();
  truss.add(strut({ from: [1.02, TOP_SURF - 0.008, 0], to: [NUT_X - 0.02, TOP_SURF - 0.008, 0], r: 0.011, tone: "graphite" }));
  const trussNut = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 6), nickel);
  trussNut.rotation.z = Math.PI / 2;
  trussNut.position.set(NUT_X - 0.035, TOP_SURF - 0.008, 0);
  truss.add(trussNut);
  register("truss_rod", truss, [1.55, TOP_SURF, 0], "teal");

  const board = new THREE.Group();
  const boardLen = NUT_X - BOARD_END_X;
  const boardMesh = block(boardLen, BOARD_T, 0.2, ebony, 0.006);
  boardMesh.position.set(BOARD_END_X + boardLen / 2, TOP_SURF + BOARD_T / 2, 0);
  board.add(boardMesh);
  const fretGeo = new THREE.BoxGeometry(0.008, 0.008, 0.196);
  const frets = new THREE.InstancedMesh(fretGeo, nickel, 20);
  const dummy = new THREE.Object3D();
  for (let n = 1; n <= 20; n++) {
    dummy.position.set(NUT_X - SCALE * (1 - 2 ** (-n / 12)), BOARD_TOP + 0.003, 0);
    dummy.updateMatrix();
    frets.setMatrixAt(n - 1, dummy.matrix);
  }
  frets.instanceMatrix.needsUpdate = true;
  frets.castShadow = true;
  board.add(frets);
  const nut = block(0.02, 0.022, 0.2, bone, 0.004);
  nut.position.set(NUT_X, BOARD_TOP + 0.008, 0);
  board.add(nut);
  register("fretboard", board, [1.4, BOARD_TOP, -0.1]);

  /* 5. Bridge + bone saddle, then six steel strings tensioned from bridge to tuners. */
  const bridge = new THREE.Group();
  const bridgeBody = block(0.13, 0.03, 0.6, ebony, 0.012);
  bridgeBody.position.set(SADDLE_X - 0.02, TOP_SURF + 0.015, 0);
  const saddle = block(0.012, 0.035, 0.3, bone, 0.003);
  saddle.position.set(SADDLE_X, TOP_SURF + 0.03, 0);
  bridge.add(bridgeBody, saddle);
  for (let i = 0; i < 6; i++) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 12), bone);
    pin.position.set(SADDLE_X - 0.055, TOP_SURF + 0.034, -0.11 + i * 0.044);
    bridge.add(pin);
  }
  register("bridge", bridge, [SADDLE_X, TOP_SURF + 0.03, -0.3]);

  const SADDLE_TOP = TOP_SURF + 0.0475;
  const NUT_TOP = BOARD_TOP + 0.019;
  const stringSpecs = [];
  for (let i = 0; i < 6; i++) {
    const f = i / 5;
    stringSpecs.push({
      from: [SADDLE_X, SADDLE_TOP, -0.11 + f * 0.22],
      to: [NUT_X, NUT_TOP, -0.072 + f * 0.144],
      radius: 0.0105 - f * 0.005,
      copper: i < 4, // the four lower strings are wound
    });
  }
  const strings = tunedStrings({ strings: stringSpecs, showPins: false });
  // Short runs from the nut back to the tuner posts (E and e posts sit nearest the nut).
  const POST_FOR_STRING = [[0, -1], [1, -1], [2, -1], [2, 1], [1, 1], [0, 1]];
  const cosA = Math.cos(-0.24);
  const sinA = Math.sin(-0.24);
  stringSpecs.forEach((spec, i) => {
    const [slot, side] = POST_FOR_STRING[i];
    const lx = 0.18 + slot * 0.17;
    const ly = 0.06;
    const px = NUT_X + 0.01 + lx * cosA - ly * sinA;
    const py = TOP_SURF - 0.03 + lx * sinA + ly * cosA;
    strings.group.add(strut({ from: spec.to, to: [px, py, side * 0.085], r: spec.radius, tone: "graphite" }));
  });
  register("strings", strings.group, [0.9, NUT_TOP, 0], "cobalt");

  /* Live state ------------------------------------------------------------ */
  let topLift = 0;
  let boardLift = 0;
  let gloss = 0;

  return {
    engineKind: "A",
    getRegisteredIds: () => Object.keys(parts),
    getCameraPresets: () => Object.keys(CAMERA_PRESETS),
    setFocus: (ids, accents) => stage.setFocus(ids ?? null, accents || undefined),
    setReveal: (ids) => stage.setReveal(ids ?? null),
    setCamera: (preset, zoom) => stage.goToCamera(preset || "hero", zoom),
    resetCamera: () => stage.resetCamera(),
    setTheme: (theme) => stage.setTheme(theme === "dark" ? "dark" : "light"),
    resize: () => stage.resize(),
    getCalloutPos: (id) => stage.projectAnchor(id),
    update(dt, sim = {}) {
      const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0.016;
      const k = 1 - Math.exp(-safeDt * 6);
      const present = sim.present || {};
      for (const [id, obj] of Object.entries(parts)) {
        obj.userData.hiddenBySim = present[id] === false;
      }
      topLift += ((sim.topLifted ? TOP_LIFT : 0) - topLift) * k;
      boardLift += ((sim.fretboardLifted ? BOARD_LIFT : 0) - boardLift) * k;
      gloss += ((sim.playable ? 1 : 0) - gloss) * k;
      parts.top.position.y = topLift;
      parts.bracing.position.y = topLift;
      parts.fretboard.position.y = boardLift;
      for (const m of finishedMats) {
        m.clearcoat = 0.04 + gloss * 0.9;
        m.clearcoatRoughness = 0.4 - gloss * 0.34;
      }
      strings.update(safeDt, {
        activeIndices: [0, 1, 2, 3, 4, 5],
        amplitude: (sim.stringVibration ?? 0) * 0.006,
        freqHz: 82,
      });
      stage.render(safeDt);
    },
  };
}

globalThis.STUDIO_SCENE = { mount };
