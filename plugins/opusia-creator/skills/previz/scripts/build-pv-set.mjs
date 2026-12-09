import { existsSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

const identity = [0, 0, 0, 1];

/** A corridor built from editable meters-based geometry in previz_scene.v1. */
export function buildPvSet() {
  const transform = (t, r = identity) => ({ t, r, s: [1, 1, 1] });
  const box = (id, label, size, t, color, r) => ({
    id,
    label,
    kind: "box",
    size,
    transform: transform(t, r),
    color,
  });
  const nodes = [
    box("floor", "石の床", [8, 0.19, 23], [0, -0.10, -3], "#162b36"),
    box("ceiling", "天井", [7.4, 0.21, 20], [0, 3.72, -3], "#172c3e"),
    box("rear-wall", "回廊の奥の壁", [8, 4.2, 0.28], [0, 2, -12.8], "#192e42"),
    box(
      "rear-throne",
      "奥の壇",
      [3.45, 0.23, 2.75],
      [0, 0.09, -7.2],
      "#314950",
    ),
    box(
      "rear-step",
      "壇の段差",
      [3.65, 0.10, 0.5],
      [0, 0.05, -5.63],
      "#576869",
    ),
  ];
  const add = (...args) => nodes.push(box(...args));
  const bays = [4.4, 1.7, -1.2, -4.4, -8.6];
  for (const [i, z] of bays.entries()) {
    add(`beam-${i}`, "梁", [5.5, 0.28, 0.43], [0, 3.30, z], "#3a4754");
    add(`beam-light-${i}`, "梁の下の細い明かり", [4.4, 0.038, 0.05], [
      0,
      3.14,
      z,
    ], "#e0ac73");
    add(
      `floor-inlay-${i}`,
      "床の切り替え",
      [4.5, 0.008, 0.045],
      [0, 0.007, z],
      "#567a84",
    );
    for (const side of [-1, 1]) {
      const suffix = `${i}-${side < 0 ? "left" : "right"}`;
      const x = side * 2.7;
      add(
        `pillar-${suffix}`,
        "柱",
        [0.45, 3.25, 0.47],
        [x, 1.625, z],
        "#193f50",
      );
      add(
        `plinth-${suffix}`,
        "柱脚",
        [0.69, 0.25, 0.69],
        [x, 0.125, z],
        "#395c65",
      );
      add(`pillar-light-${suffix}`, "柱の暖色灯", [0.095, 1.62, 0.035], [
        x - side * 0.09,
        1.96,
        z + 0.250,
      ], "#e9ba78");
    }
  }
  for (const side of [-1, 1]) {
    const suffix = side < 0 ? "left" : "right";
    add(
      `wall-${suffix}`,
      "側壁",
      [0.25, 3.7, 19.5],
      [side * 3.65, 1.85, -3.0],
      "#213844",
    );
    add(`base-light-${suffix}`, "床に沿う導光", [0.032, 0.012, 17.2], [
      side * 2.04,
      0.010,
      -2.9,
    ], "#66a0a1");
  }
  for (let i = 0; i <= 18; i++) {
    const angle = i * Math.PI / 18;
    const r = 1.62;
    const tangent = angle + Math.PI / 2;
    add(
      `arch-${i}`,
      "奥の半円アーチ",
      [0.324, 0.14, 0.18],
      [r * Math.cos(angle), 1.35 + r * Math.sin(angle), -10.7],
      "#d9a365",
      [0, 0, Math.sin(tangent / 2), Math.cos(tangent / 2)],
    );
  }
  for (const side of [-1, 1]) {
    add(
      `arch-foot-${side < 0 ? "left" : "right"}`,
      "アーチの脚",
      [0.14, 1.35, 0.18],
      [side * 1.62, 0.675, -10.7],
      "#e6ad6b",
    );
  }
  const camera = (start, end, fov, seconds) => ({
    fov,
    near: 0.1,
    far: 38,
    transform: transform(start),
    keys: {
      translation: [
        { t: 0, v: start },
        { t: seconds, v: end, ease: "ease-in-out" },
      ],
    },
  });
  return {
    schema: "previz_scene.v1",
    frame: { width: 1920, height: 1080, fps: 24 },
    world: { background: "#101923", grid: false, unit: "m" },
    render: {
      look: "toon",
      steps: 5,
      outline: false,
      post: { bloom: { intensity: 0.22, threshold: 0.83 } },
    },
    nodes,
    lights: [
      {
        id: "set-fill",
        kind: "hemisphere",
        color: "#cad9ec",
        groundColor: "#5f6877",
        intensity: 1.5,
      },
      {
        id: "set-key",
        kind: "point",
        color: "#ffcf8f",
        intensity: 11,
        transform: transform([0.2, 2.8, -2.9]),
      },
      {
        id: "set-rim",
        kind: "point",
        color: "#9addf6",
        intensity: 14,
        transform: transform([-2.1, 2.4, 2.6]),
      },
    ],
    cuts: [
      {
        id: "walkway",
        key: "C1",
        duration: 3.5,
        notes: "引き。床を走るラインと柱をなめて、奥に視線を導く。",
        camera: camera([0.22, 1.58, 7.1], [-0.44, 1.57, 3.95], 38, 3.5),
      },
      {
        id: "arrival",
        key: "C2",
        duration: 2.5,
        notes: "寄り。奥のアーチが人物を囲む位置でカメラを落ち着かせる。",
        camera: camera([-0.34, 1.26, 3.10], [-0.29, 1.24, 2.9], 31, 2.5),
      },
    ],
  };
}

const script = process.argv[1];
if (
  script && existsSync(script) &&
  import.meta.url === pathToFileURL(realpathSync(script)).href
) {
  process.stdout.write(JSON.stringify(buildPvSet(), null, 2) + "\n");
}
