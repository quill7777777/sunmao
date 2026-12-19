const T = require("./three");
// glTF 2.0 single-mesh, non-indexed triangles with linear vertex colors.
function glb(g) {
  const attrs = ["position", "normal", "color"].map(
      (k) => g.attributes[k].array,
    ),
    n = attrs[0].byteLength;
  const doc = {
    asset: { version: "2.0", generator: "Sunmao" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: "榫卯" }],
    meshes: [
      {
        primitives: [
          { attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, material: 0 },
        ],
      },
    ],
    materials: [
      {
        doubleSided: true,
        pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85 },
      },
    ],
    buffers: [{ byteLength: n * 3 }],
    bufferViews: attrs.map((_, i) => ({
      buffer: 0,
      byteOffset: i * n,
      byteLength: n,
      target: 34962,
    })),
    accessors: attrs.map((a, i) => ({
      bufferView: i,
      componentType: 5126,
      count: a.length / 3,
      type: "VEC3",
    })),
  };
  doc.accessors[0].min = g.boundingBox.min.toArray();
  doc.accessors[0].max = g.boundingBox.max.toArray();
  const json = new TextEncoder().encode(JSON.stringify(doc)),
    length = Math.ceil(json.length / 4) * 4;
  const bytes = new Uint8Array(28 + length + 3 * n),
    v = new DataView(bytes.buffer);
  const word = (i, x) => v.setUint32(i, x, true);
  [0x46546c67, 2, bytes.length, length, 0x4e4f534a].forEach((x, i) =>
    word(i * 4, x),
  );
  bytes.fill(32, 20, 20 + length);
  bytes.set(json, 20);
  word(length + 20, n * 3);
  word(length + 24, 0x004e4942);
  attrs.forEach((a, i) =>
    bytes.set(new Uint8Array(a.buffer, a.byteOffset, n), 28 + length + i * n),
  );
  return bytes;
}
function blocks(g) {
  const pal = [
    "polished_andesite",
    "smooth_sandstone",
    "dark_oak_planks",
    "spruce_planks",
    "red_terracotta",
    "warped_planks",
    "deepslate_tiles",
    "polished_deepslate",
    "yellow_terracotta",
    "birch_planks",
    "white_terracotta",
  ];
  const colors = [
    "a09b94",
    "ddd2b9",
    "48291e",
    "83512c",
    "ac3221",
    "206562",
    "343641",
    "566270",
    "ebb04d",
    "dbb581",
    "f7ecda",
  ].map((v) => new T.Color("#" + v));
  const P = g.attributes.position.array,
    C = g.attributes.color.array,
    grid = new Map(),
    cache = new Map(),
    scale = 3;
  const vec = (i) => new T.Vector3().fromArray(P, i).multiplyScalar(scale);
  for (let i = 0; i < P.length; i += 9) {
    const c = new T.Color().fromArray(C, i),
      key = c.getHex();
    if (!cache.has(key)) {
      const ds = colors.map(
        (t) => (t.r - c.r) ** 2 + (t.g - c.g) ** 2 + (t.b - c.b) ** 2,
      );
      cache.set(key, ds.indexOf(Math.min(...ds)));
    }
    const id = cache.get(key),
      a = vec(i),
      b = vec(i + 3),
      d = vec(i + 6);
    // Sweep along the shortest edge, then along each scanline toward the opposite corner.
    const edges = [
      [a, b, d],
      [b, d, a],
      [d, a, b],
    ].sort(([u, v], [x, y]) => u.distanceToSquared(v) - x.distanceToSquared(y));
    const [s, t, r] = edges[0],
      m = Math.max(1, Math.ceil(s.distanceTo(t) * 1.6)),
      q = new T.Vector3(),
      v = new T.Vector3();
    for (let j = 0; j <= m; j++) {
      q.lerpVectors(s, t, j / m);
      const l = Math.max(1, Math.ceil(q.distanceTo(r) * 1.6));
      for (let k = 0; k <= l; k++) {
        v.lerpVectors(q, r, k / l);
        const x = Math.round(v.x),
          y = Math.max(0, Math.round(v.y)),
          z = Math.round(v.z);
        grid.set(x + z * 512 + y * 262144, [x, y, z, id]);
      }
    }
  }
  return {
    format: "sunmao-block-list-v1",
    blocksPerMetre: scale,
    axes: "X right, Y up, +Z front",
    columns: ["x", "y", "z", "paletteIndex"],
    palette: pal.map((s) => "minecraft:" + s),
    blocks: Array.from(grid.values()),
  };
}
module.exports = { glb, blocks };
