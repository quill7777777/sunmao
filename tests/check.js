const assert = require("node:assert/strict");
const { generate, presets, normalize, limits } = require("../src/core");
const { jointModel } = require("../src/joints");
const { glb, blocks } = require("../src/export");
function validate(g) {
  const a = g.attributes;
  assert.ok(a.position.count > 0 && a.position.count % 3 === 0);
  for (const k of ["position", "normal", "color"]) {
    assert.equal(a[k].count, a.position.count);
    assert.ok(a[k].array.every(Number.isFinite));
  }
}
function readGLB(bytes) {
  const f = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u = (offset) => f.readUInt32LE(offset);
  assert.equal(f.toString("ascii", 0, 4), "glTF");
  assert.equal(u(4), 2);
  assert.equal(u(8), f.length);
  const end = 20 + u(12);
  assert.equal(u(16), 0x4e4f534a);
  assert.equal(u(end + 4), 0x004e4942);
  assert.equal(u(end) + end + 8, f.length);
  const d = JSON.parse(f.toString("utf8", 20, end));
  assert.equal(d.buffers[0].byteLength, u(end));
  assert.equal(d.asset.version, "2.0");
  const attrs =
    d.meshes[d.nodes[d.scenes[d.scene].nodes[0]].mesh].primitives[0].attributes;
  for (const k of ["POSITION", "NORMAL", "COLOR_0"]) {
    const a = d.accessors[attrs[k]],
      v = d.bufferViews[a.bufferView];
    assert.equal(a.count * 12, v.byteLength);
    assert.ok(v.byteOffset + v.byteLength <= u(end));
    assert.equal(a.type, "VEC3");
    assert.equal(a.componentType, 5126);
    const floats = new Float32Array(
      f.buffer,
      f.byteOffset + end + 8 + v.byteOffset,
      a.count * 3,
    );
    assert.ok(floats.every(Number.isFinite));
    if (k === "NORMAL")
      for (let i = 0; i < floats.length; i += 3)
        assert.ok(
          Math.abs(Math.hypot(floats[i], floats[i + 1], floats[i + 2]) - 1) <
            0.001,
          "non-unit normal",
        );
  }
  return d.accessors[attrs.POSITION].count;
}
function readMC(raw) {
  const { blocks, palette } = JSON.parse(raw),
    set = new Set();
  assert.ok(blocks.length);
  for (const row of blocks) {
    const [x, y, z, index] = row,
      key = [x, y, z].join(",");
    assert.equal(row.length, 4);
    assert.ok(row.every(Number.isInteger));
    assert.ok(y >= 0 && palette[index].startsWith("minecraft:"));
    assert.ok(!set.has(key));
    set.add(key);
  }
}
function check() {
  const options = presets[3],
    a = generate(options),
    b = generate(options);
  assert.deepEqual(a.parts, b.parts);
  assert.deepEqual(glb(a.geometry), glb(b.geometry));
  assert.deepEqual(blocks(a.geometry), blocks(b.geometry));
  assert.notDeepEqual(
    a.geometry.attributes.color.array,
    generate({ ...options, seed: 42 }).geometry.attributes.color.array,
  );
  console.log("✓ 同种子字节一致，改种子产生变化");
  for (let i = 0; i < 4; i++) {
    const m = generate(presets[i]),
      g = m.geometry,
      j = jointModel(i);
    validate(g);
    validate(j.a);
    validate(j.b);
    assert.equal(readGLB(glb(g)), g.attributes.position.count);
    readMC(JSON.stringify(blocks(g)));
    assert.equal(m.nodes.length, 4);
    assert.deepEqual(
      normalize(Object.fromEntries(new URLSearchParams(m.p))),
      m.p,
    );
    console.log("✓ 预设", i + 1, "GLB、方块 JSON、参数往返、节点");
  }
  for (const i of [0, 1]) {
    const edge = Object.fromEntries(
      Object.entries(limits).map(([k, v]) => [k, v[i]]),
    );
    validate(generate(edge).geometry);
    for (const k of Object.keys(limits)) {
      assert.equal(normalize({ [k]: i ? 1e10 : -1e10 })[k], edge[k]);
      assert.equal(normalize({ [k]: "invalid" })[k], presets[0][k]);
    }
  }
  for (let roof = 0; roof < 4; roof++)
    validate(
      generate({ ...options, roof, depth: 6, curve: 100, brackets: 0 })
        .geometry,
    );
  console.log("✓ 全最小、全最大、越界、非法值、狭长屋顶");
  for (const [key, names] of Object.entries({
    bays: "柱梁枋",
    depth: "柱梁枋",
    floors: "柱梁枋斗拱",
    brackets: "斗拱",
  })) {
    let last = {};
    const base = { ...options, [key]: limits[key][0] };
    for (let i = 0; i < 3; i++) {
      const p = { ...base, [key]: base[key] + i },
        parts = generate(p).parts;
      assert.equal(parts.柱.count, (p.bays + 1) * (p.depth + 1) * p.floors);
      for (const k of names)
        assert.ok(
          (parts[k]?.count ?? 0) > (last[k]?.count ?? -1),
          key + " / " + k,
        );
      last = parts;
    }
  }
  console.log("✓ 柱网公式与开间、进深、层数、斗拱级数的构件计数单调性");
}
if (require.main === module) check();
module.exports = { readGLB, readMC };
