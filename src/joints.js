const { batch } = require("./core");
const joints = [
  [
    "透直榫",
    "Through tenon",
    "榫头沿横向穿过整根立材，端面在另一侧露出。",
    "榫头",
    "通卯",
  ],
  [
    "不透直榫",
    "Stub tenon",
    "短榫插入有底的卯眼，保留立材背面的木料。",
    "短榫",
    "盲卯",
  ],
  [
    "十字搭接榫",
    "Cross lap",
    "两根木材在相交处各去一半厚度，沿上下方向相扣。",
    "下开槽",
    "上开槽",
  ],
  [
    "滑动燕尾榫",
    "Sliding dovetail",
    "梯形榫头从槽端滑入，宽底窄口限制横向脱出。",
    "燕尾榫头",
    "燕尾槽",
  ],
];
function jointModel(i) {
  const a = batch(),
    b = batch(),
    oak = "#be6436",
    pine = "#e8b770",
    edge = "#a74624";
  let move, tip, slot;
  if (i < 2) {
    const depth = i === 0 ? 1.45 : 0.79;
    for (const s of [-1, 1]) {
      b.box(0, s * 0.96, 0, 1.4, 1.22, 1.4, pine);
      b.box(0, 0, s * 0.475, 1.4, 0.7, 0.45, pine);
    }
    // Recess faces, shaded to keep the inside of the mortise legible.
    const back = i ? -0.09 : -0.7;
    for (const sign of [-1, 1]) {
      const z = 0.249 * sign,
        y = 0.349 * sign;
      b.quad(
        [back, -0.35, z],
        [0.7, -0.35, z],
        [0.7, 0.35, z],
        [back, 0.35, z],
        "#744124",
      );
      b.quad(
        [back, y, -0.25],
        [0.7, y, -0.25],
        [0.7, y, 0.25],
        [back, y, 0.25],
        "#88502a",
      );
    }
    if (i) {
      b.box(-0.305, 0, 0, 0.79, 0.7, 0.5, pine);
      b.box(0.091, 0, 0, 0.002, 0.7, 0.5, "#683c24");
    }
    a.box(1.79, 0, 0, 2.18, 1.14, 1.05, oak);
    a.box(0.7 - depth / 2, 0, 0, depth, 0.69, 0.49, edge);
    move = [2.38, 0, 0];
    tip = [0.7 - depth * 0.62, 0.35, 0];
    slot = [0.7, 0, 0.24];
  } else if (i === 2) {
    for (let s of [-1, 1]) {
      a.box(0, 0, s * 1.25, 1, 1, 1.5, oak);
      b.box(s * 1.25, 0, 0, 1.5, 1, 1, pine);
    }
    a.box(0, 0.25, 0, 1, 0.5, 1, edge);
    b.box(0, -0.25, 0, 1, 0.5, 1, pine);
    move = [0, 1.84, 0];
    tip = [0.5, 0.03, 0];
    slot = [0, 0, 0.5];
  } else {
    b.box(0, -0.67, 0, 3.6, 0.54, 1.6, pine);
    for (const s of [-1, 1]) {
      const face = (z) => [
        [0.46 * s, -0.4, z],
        [1.8 * s, -0.4, z],
        [1.8 * s, 0, z],
        [0.27 * s, 0, z],
      ];
      b.prism(face(-0.8), face(0.8), pine);
    }
    const face = (z) => [
      [-0.45, -0.39, z],
      [0.45, -0.39, z],
      [0.26, 0, z],
      [-0.26, 0, z],
    ];
    a.prism(face(-0.8), face(0.8), edge);
    a.box(0, 0.84, 0, 1, 1.68, 1.6, oak);
    move = [0, 0, 2.65];
    tip = [0.42, -0.28, 0.77];
    slot = [0, -0.35, 0.8];
  }
  return { a: a.finish(), b: b.finish(), move, tip, slot };
}
module.exports = { joints, jointModel };
