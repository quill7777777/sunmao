const T = require("./three");
const roofs = ["庑殿", "歇山", "悬山", "硬山"];
const limits = {
  bays: [1, 9, 1],
  depth: [1, 6, 1],
  floors: [1, 4, 1],
  brackets: [0, 5, 1],
  height: [2.4, 5.6, 0.1],
  curve: [0, 100, 1],
  base: [0.2, 2.4, 0.1],
  roof: [0, 3, 1],
  style: [0, 3, 1],
  seed: [0, 999999, 1],
};
const names = ["北方官式大殿", "江南民居", "山地吊脚楼", "园林亭"];
const presets = [
  [5, 3, 1, 0, 4, 3.8, 68, 1.2, 1688],
  [3, 2, 2, 3, 0, 3, 32, 0.4, 1024],
  [3, 2, 2, 2, 1, 3, 52, 0.3, 7123],
  [1, 1, 1, 1, 3, 3.3, 93, 0.7, 2026],
].map(
  (
    [bays, depth, floors, roof, brackets, height, curve, base, seed],
    style,
  ) => ({
    bays,
    depth,
    floors,
    roof,
    brackets,
    height,
    curve,
    base,
    seed,
    style,
  }),
);
function normalize(input = {}) {
  const p = {};
  for (const [k, [min, max, s]] of Object.entries(limits)) {
    const v = Number(input[k]);
    p[k] = Number.isFinite(v)
      ? +Math.max(min, Math.min(max, Math.round(v / s) * s)).toFixed(1)
      : presets[0][k];
  }
  return p;
}
const add = (a, b) => a.map((x, i) => x + b[i]),
  sub = (a, b) => a.map((x, i) => x - b[i]),
  mul = (a, n) => a.map((x) => x * n);
const crosses = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
// One flat-shaded triangle batch. Coordinates in metres, Y up, +Z front.
function batch() {
  const positions = [],
    colors = [],
    cache = new Map();
  function tri(a, b, c, col) {
    if (
      (a[0] === b[0] && a[1] === b[1] && a[2] === b[2]) ||
      (b[0] === c[0] && b[1] === c[1] && b[2] === c[2]) ||
      (a[0] === c[0] && a[1] === c[1] && a[2] === c[2])
    )
      return;
    if (!cache.has(col)) cache.set(col, new T.Color(col).toArray());
    const rgb = cache.get(col);
    positions.push(...a, ...b, ...c);
    colors.push(...rgb, ...rgb, ...rgb);
  }
  function quad(a, b, c, d, col) {
    tri(a, b, c, col);
    tri(a, c, d, col);
  }
  function prism(low, high, col) {
    for (let i = 0; i < low.length; i++) {
      let j = (i + 1) % low.length;
      quad(low[i], low[j], high[j], high[i], col);
      if (i > 0 && j) {
        tri(low[0], low[j], low[i], col);
        tri(high[0], high[i], high[j], col);
      }
    }
  }
  function box(x, y, z, w, h, d, c) {
    const face = (t) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) => [x + (i * w) / 2, y + (j * h) / 2, z + (t * d) / 2]);
    prism(face(-1), face(1), c);
  }
  function beam(a, b, w, h, c, n = 4) {
    const dir = unit(sub(b, a)),
      u = unit(crosses(Math.abs(dir[1]) > 0.999 ? [0, 0, 1] : [0, 1, 0], dir)),
      v = crosses(dir, u);
    const ring = Array.from({ length: n }, (_, i) => {
      const angle = ((i + 0.5) * 2 * Math.PI) / n,
        k = n === 4 ? Math.SQRT1_2 : 0.5;
      return add(
        mul(u, k * w * Math.cos(angle)),
        mul(v, k * h * Math.sin(angle)),
      );
    });
    prism(
      ring.map((r) => add(a, r)),
      ring.map((r) => add(b, r)),
      c,
    );
  }
  function finish() {
    const g = new T.BufferGeometry();
    for (let [key, list] of [
      ["position", positions],
      ["color", colors],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(list, 3));
    g.computeVertexNormals();
    g.computeBoundingBox();
    return g;
  }
  return { box, beam, tri, quad, prism, finish };
}
const schemes = [
  ["#a93221", "#6e2118", "#176563", "#f2b451", "#384856", "#536471", "#e7c68e"],
  ["#633f2a", "#422d23", "#544237", "#bc9153", "#303841", "#495059", "#f6efdb"],
  ["#89502c", "#543323", "#804424", "#d59a4e", "#4d4642", "#69605a", "#c28b55"],
  ["#91321e", "#562c21", "#15776a", "#e5ae59", "#245652", "#36766e", "#ffe3a2"],
];
function generate(raw, fast = false) {
  const p = normalize(raw),
    { bays: B, depth: D, height: H, brackets: L, style: S, roof: R } = p;
  let state = p.seed;
  function rng() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const g = batch(),
    { box, beam, quad } = g,
    signs = [-1, 1];
  const [red, dark, green, gold, tile, rib, light] = schemes[S],
    stone = "#b6afa0",
    chalk = "#e0d9c7",
    shadow = "#827f75";
  const parts = {},
    nodes = [];
  function part(name, size, count = 1) {
    let r = (parts[name] ??= {
      count: 0,
      min: Infinity,
      max: 0,
      section: size.slice(1),
    });
    r.count += count;
    r.min = Math.min(size[0], r.min);
    r.max = Math.max(size[0], r.max);
  }
  const step = S === 3 ? 3.8 : 3.2,
    span = S === 3 ? 3.8 : 2.9,
    X = (B * step) / 2,
    Z = (D * span) / 2,
    b = p.base;
  const pad = S === 2 ? 0.65 : 1.3,
    w = 2 * (X + pad),
    d = 2 * (Z + pad);
  box(0, b * 0.5, 0, w - 0.32, b * 0.93, d - 0.32, stone);
  box(0, b * 0.08, 0, w, b * 0.16, d, shadow);
  box(0, b * 0.88, 0, w - 0.08, b * 0.1, d, shadow);
  box(0, b * 0.96, 0, w, b * 0.08, d, chalk);
  const steps = Math.ceil(b / 0.17),
    sw = Math.min(4.2, w * 0.49);
  for (let i = 0; i < steps; i++) {
    const y = (b * (steps - i)) / steps,
      z = d / 2 + 0.15 + i * 0.3;
    box(0, y / 2, z, sw, y, 0.308, stone);
    box(0, y - 0.025, z, sw + 0.03, 0.05, 0.33, chalk);
  }
  for (const a of signs)
    beam(
      [(a * sw) / 2, b + 0.07, d / 2],
      [(a * sw) / 2, 0.07, d / 2 + steps * 0.3],
      0.19,
      0.2,
      chalk,
    );
  // Stone balustrades with an opening for the central stair.
  function rail(x, z, n, len, side, y, isStone) {
    const c = isStone ? chalk : red,
      bar = isStone ? stone : dark;
    const at = (t, h) => [x + (side ? 0 : t), y + h, z + (side ? t : 0)];
    for (const f of [0.18, 0.65]) beam(at(0, f), at(len, f), 0.095, 0.095, c);
    for (let i = 0; i <= n * 3; i++) {
      const t = (len * i) / (n * 3),
        post = i % 3 === 0,
        r = post ? 0.16 : 0.065;
      beam(at(t, 0), at(t, post ? 0.87 : 0.64), r, r, post ? c : bar);
      if (post) box(...at(t, 0.86), 0.2, 0.1, 0.2, isStone ? chalk : gold);
    }
  }
  function surround(y, dx, dz, isStone, open) {
    for (const a of signs) {
      rail(a * dx, -dz, D + 1, 2 * dz, true, y, isStone);
      if (open)
        rail(
          a < 0 ? -dx : sw / 2,
          dz,
          Math.ceil(B / 2),
          dx - sw / 2,
          false,
          y,
          isStone,
        );
    }
    rail(-dx, -dz, B + 1, 2 * dx, false, y, isStone);
    if (!open) rail(-dx, dz, B + 1, 2 * dx, false, y, isStone);
  }
  if (!fast && (S === 0 || S === 3))
    surround(b, w / 2 - 0.18, d / 2 - 0.18, true, true);
  const col = S === 0 ? 0.38 : 0.3;
  function wall(x, z, wide, y, side, door) {
    const piece = (t, h, offset, l, m, r, c) =>
      box(
        x + (side ? offset : t),
        y + h,
        z + (side ? t : offset),
        side ? r : l,
        m,
        side ? l : r,
        c,
      );
    const h = H - 0.28;
    piece(0, h / 2, 0, wide, h, 0.13, S === 1 ? light : dark);
    if (fast) {
      if (S !== 1) piece(0, h * 0.62, 0, wide * 0.84, h * 0.43, 0.21, light);
      return;
    }
    if (S === 1 && side && rng() < 0.55) return;
    const width = wide * (door ? 0.86 : S === 1 ? 0.61 : 0.85),
      bottom = door ? 0.03 : h * 0.27,
      top = h * 0.88;
    for (let f of signs) {
      piece(
        0,
        (bottom + top) / 2,
        f * 0.084,
        width,
        top - bottom,
        0.08,
        door ? red : light,
      );
      for (let k = 0; k <= 4; k++) {
        const t = width * (k / 4 - 0.5);
        piece(t, (bottom + top) / 2, f * 0.14, 0.072, top - bottom, 0.09, red);
        if (k < 4) {
          const cx = t + width / 8;
          piece(
            cx,
            h * 0.62,
            f * 0.127,
            width * 0.25 - 0.08,
            h * 0.43,
            0.04,
            rng() < 0.28 ? "#fbe1a5" : light,
          );
          for (let j of [-1, 0, 1])
            piece(
              cx + (j * width) / 16,
              h * 0.62,
              f * 0.158,
              0.027,
              h * 0.44,
              0.035,
              dark,
            );
          if (door) {
            piece(
              cx,
              h * 0.2,
              f * 0.14,
              width * 0.25 - 0.12,
              h * 0.28,
              0.055,
              dark,
            );
            piece(
              cx,
              h * 0.2,
              f * 0.17,
              width * 0.25 - 0.19,
              h * 0.24,
              0.035,
              red,
            );
          }
        }
      }
      for (let r of [0.395, 0.49, 0.75, 0.84, 0.89])
        piece(0, h * r, f * 0.173, width, 0.045, 0.035, dark);
      if (door)
        for (let a of signs)
          piece(a * 0.11, h * 0.365, f * 0.2, 0.082, 0.095, 0.09, gold);
    }
  }
  let y = b;
  for (let floor = 0; floor < p.floors; floor++) {
    const stilt = S === 2 && floor === 0,
      top = y + H,
      last = floor === p.floors - 1;
    if (floor) {
      box(0, y - 0.12, 0, 2 * X + 1.6, 0.24, 2 * Z + 1.6, dark);
      if (!fast) surround(y, X + 0.72, Z + 0.72, false, false);
    }
    // Column grid and tie beams
    for (let i = 0; i <= B; i++)
      for (let j = 0; j <= D; j++) {
        const x = i * step - X,
          z = j * span - Z,
          outer = !i || !j || i === B || j === D;
        part("柱", [H, col]);
        beam([x, y, z], [x, top, z], col, col, red, fast ? 6 : 16);
        if (!fast)
          for (let [at, r, h, c] of [
            [0.09, 1.43, 0.18, stone],
            [0.21, 1.17, 0.08, chalk],
            [H - 0.38, 1.07, 0.09, gold],
            [H - 0.24, 1.16, 0.16, green],
          ])
            beam(
              [x, y + at - h / 2, z],
              [x, y + at + h / 2, z],
              col * r,
              col * r,
              c,
              12,
            );
        if (i < B) {
          part("枋", [step, 0.23, 0.32]);
          box(x + step / 2, top - 0.17, z, step, 0.32, 0.23, red);
          if (j === D || !j) {
            box(x + step / 2, top - 0.17, z, step - 0.46, 0.21, 0.25, green);
            for (let t of [0.19, 0.5, 0.81])
              box(
                x + step * t,
                top - 0.17,
                z,
                step * (t === 0.5 ? 0.23 : 0.065),
                0.046,
                0.27,
                gold,
              );
            if (!stilt && S !== 3)
              wall(
                x + step / 2,
                z,
                step,
                y,
                false,
                Math.abs(i + 0.5 - B / 2) <= (S === 0 ? 1.1 : 0.55),
              );
          }
        }
        if (j < D) {
          part("梁", [span, 0.26, 0.34]);
          box(x, top - 0.16, z + span / 2, 0.26, 0.34, span, dark);
          if ((!i || i === B) && !stilt && S !== 3)
            wall(x, z + span / 2, span, y, true, false);
        }
        if (stilt && i < B && (j === D || !j))
          for (let a of signs)
            beam(
              [x + step / 2 + (a * step) / 2, y + 0.35, z],
              [x + step / 2 - (a * step) / 2, top - 0.3, z],
              0.13,
              0.13,
              dark,
            );
        if (floor === 0 && j === D && i === 0)
          nodes.push([x, top - 0.16, z], [x, y + 0.26, z]);
        if (floor === 0 && j === D && i === B)
          nodes.push([x, top + 0.1, z], [x, y + 0.23, z]);
        if (fast && outer && L)
          box(x, top + L * 0.12, z, 0.8, L * 0.235, 0.8, green);
        if (!fast && outer)
          for (let k = 0; k < L; k++) {
            let yy = top + k * 0.235,
              len = 0.62 + k * 0.22;
            part("斗", [0.34, 0.34, 0.145]);
            box(x, yy + 0.055, z, 0.34, 0.145, 0.34, k % 2 ? green : red);
            for (const axis of [0, 1]) {
              part("拱", [len, 0.145, 0.13]);
              const point = (t, h) => [
                x + (axis ? 0 : t),
                yy + h,
                z + (axis ? t : 0),
              ];
              for (let a of signs) {
                beam(
                  point(0, 0.142),
                  point(a * len * 0.32, 0.142),
                  0.145,
                  0.13,
                  green,
                );
                beam(
                  point(a * len * 0.32, 0.142),
                  point(a * len * 0.5, 0.23),
                  0.15,
                  0.13,
                  green,
                );
                box(
                  ...point(a * len * 0.47, 0.264),
                  0.155,
                  0.078,
                  0.155,
                  k % 2 ? red : gold,
                );
              }
            }
          }
      }
    let e = top + L * 0.235 + 0.25;
    box(0, e - 0.21, 0, X * 2 + 0.56, 0.26, Z * 2 + 0.56, dark);
    for (let a of signs) {
      box(0, e - 0.24, a * (Z + 0.26), 2 * X + 0.6, 0.17, 0.12, green);
      box(0, e - 0.19, a * (Z + 0.26), 2 * X + 0.61, 0.045, 0.145, gold);
    }
    if (S === 0 && !floor) {
      box(0, top + 0.02, Z + 0.32, 1.5, 0.64, 0.14, gold);
      box(0, top + 0.02, Z + 0.4, 1.43, 0.57, 0.04, "#143e53");
      for (let i of [-1, 0, 1])
        for (let j of [-1, 0, 1])
          box(
            i * 0.35,
            top + 0.02 + j * 0.094,
            Z + 0.43,
            0.17,
            0.046,
            0.03,
            gold,
          );
    }
    if (S !== 2 && !stilt)
      for (let a of signs) {
        const x = a * (X - 0.43),
          z = Z + 0.48;
        beam([x, e - 0.06, z], [x, top - 0.52, z], 0.035, 0.035, dark);
        beam([x, top - 1.02, z], [x, top - 0.51, z], 0.41, 0.41, "#dc4823", 12);
        for (let h of [0.5, 1.03]) box(x, top - h, z, 0.25, 0.07, 0.25, gold);
        beam([x, top - 1.26, z], [x, top - 1.05, z], 0.05, 0.05, red);
      }
    // Each roof face maps horizontal fraction u and slope distance t to the same hip line.
    const over = 1.08 + 0.09 * L,
      A = X + (last && R === 3 ? 0.12 : over),
      C = Z + over;
    const run = Math.min(C, A * 0.81),
      rise = last ? C * (S === 3 ? 0.64 : 0.53) : 0.73,
      bend = p.curve / 100;
    const stop = last ? 1 : 1.04 / C,
      hip = !last || R < 2,
      cut = !last ? stop : R === 1 ? 0.36 : R === 0 ? 1 : 0;
    const width = (t) => A - run * Math.min(t, cut),
      depth = (t) => C * (1 - t);
    const py = (t, u) =>
      e +
      rise * (t * (1 - 0.74 * bend) + 0.74 * bend * t * t) +
      bend *
        (last && R === 3 ? 0.055 : last ? 0.74 : 0.32) *
        Math.pow(Math.abs(u), 4) *
        Math.pow(1 - t, 3);
    const N = last ? (fast ? 5 : 10) : 3,
      ts = Array.from({ length: N + 1 }, (_, i) => (stop * i) / N);
    if (R === 1 && last) ts.splice(fast ? 2 : 4, 0, cut);
    for (const sign of signs) {
      for (const side of [false, true]) {
        if (side && !hip) continue;
        const seq = side ? ts.filter((t) => t <= cut) : ts;
        const pt = (u, t, h = 0) =>
          side
            ? [sign * width(t), py(t, u) + h, u * depth(t)]
            : [u * width(t), py(t, u) + h, sign * depth(t)];
        const n = Math.ceil(((side ? C : A) * 2) / (fast ? 0.74 : 0.247));
        for (let i = 0; i < n; i++) {
          const u = (2 * i) / n - 1,
            v = (2 * (i + 1)) / n - 1;
          const shade = rng() < 0.17 ? rib : tile;
          let len = 0;
          for (let j = 1; j < seq.length; j++) {
            const a = seq[j - 1],
              b = seq[j],
              P = pt(u, a),
              Q = pt(u, b);
            quad(P, pt(v, a), pt(v, b), Q, shade);
            if (!fast)
              beam(pt(u, a, 0.027), pt(u, b, 0.027), 0.078, 0.065, rib);
            len += Math.hypot(...sub(P, Q));
          }
          part("椽", [len, 0.105, 0.12]);
          if (!fast)
            beam(
              pt(u, 0, -0.135),
              pt(u, seq[1], -0.135),
              0.105,
              0.12,
              S === 0 ? gold : red,
            );
          beam(pt(u, 0, -0.071), pt(v, 0, -0.071), 0.18, 0.17, tile);
          beam(pt(u, 0, -0.218), pt(v, 0, -0.218), 0.13, 0.076, dark);
          beam(pt(u, 0, -0.17), pt(v, 0, -0.17), 0.145, 0.035, gold);
        }
        if (side && last && R === 1) {
          const x = sign * width(cut),
            lo = py(cut, 0);
          for (let j = 1; j < ts.length; j++) {
            const a = ts[j - 1],
              b = ts[j];
            if (a < cut) continue;
            for (let k of signs)
              quad(
                [x, lo, k * depth(a)],
                [x, py(a, 1), k * depth(a)],
                [x, py(b, 1), k * depth(b)],
                [x, lo, k * depth(b)],
                red,
              );
          }
          box(x, lo, 0, 0.12, 0.14, depth(cut) * 2, gold);
          box(x, (lo + py(1, 0)) / 2, 0, 0.16, py(1, 0) - lo, 0.12, dark);
        }
        if (!side)
          for (let k of signs) {
            for (let j = 1; j < seq.length; j++) {
              const a = seq[j - 1],
                b = seq[j];
              beam(pt(k, a, 0.105), pt(k, b, 0.105), 0.17, 0.2, rib, 6);
              if (last && R >= 2) {
                const x = k * (X + 0.07);
                quad(
                  [x, e - 0.22, sign * depth(a)],
                  [x, py(a, 1), sign * depth(a)],
                  [x, py(b, 1), sign * depth(b)],
                  [x, e - 0.22, sign * depth(b)],
                  S === 1 ? light : red,
                );
                beam(pt(k, a, -0.11), pt(k, b, -0.11), 0.13, 0.22, dark);
              }
            }
            if (hip) {
              const tip = pt(k, 0, 0.12);
              beam(
                tip,
                add(tip, [0.22 * k, 0.25, 0.22 * sign]),
                0.145,
                0.16,
                rib,
              );
              if (last)
                for (let m = 1; m <= 3; m++) {
                  const pos = pt(k, m * 0.055, 0.16);
                  beam(pos, add(pos, [0, 0.13, 0]), 0.12, 0.11, gold, 6);
                }
            }
          }
      }
    }
    if (last) {
      const a = width(1),
        h = e + rise;
      box(0, h + 0.11, 0, 2 * a + 0.28, 0.28, 0.29, tile);
      box(0, h + 0.245, 0, 2 * a + 0.39, 0.09, 0.33, rib);
      if (R <= 1)
        for (let k of signs) {
          beam(
            [k * (a - 0.12), h + 0.19, 0],
            [k * (a + 0.18), h + 0.67, 0],
            0.26,
            0.24,
            tile,
            6,
          );
          beam(
            [k * (a + 0.18), h + 0.6, 0],
            [k * (a + 0.4), h + 0.8, 0],
            0.14,
            0.13,
            rib,
          );
          box(k * a, h + 0.27, 0, 0.12, 0.21, 0.344, gold);
        }
    } else {
      y = py(stop, 0) + 0.19;
      box(0, (e + y) / 2 - 0.11, 0, 2 * X + 0.34, y - e, 2 * Z + 0.33, red);
    }
  }
  return { p, parts, nodes, geometry: g.finish() };
}
module.exports = { names, roofs, presets, limits, normalize, generate, batch };
