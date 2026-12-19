const {
  names,
  roofs,
  presets,
  limits,
  normalize,
  generate,
} = require("./core");
const { glb, blocks } = require("./export");
const { jointModel, joints } = require("./joints");
const { thumb, landscape, icons } = require("./art");
const viewer = require("./scene");
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const labels = {
  bays: "开间数",
  depth: "进深",
  floors: "层数",
  brackets: "斗拱层级",
  height: "柱高",
  curve: "屋面举折",
  base: "台基高度",
};
const units = {
  bays: " 间",
  depth: " 间",
  floors: " 层",
  brackets: " 级",
  height: " m",
  curve: "%",
  base: " m",
};
const state = () =>
  normalize({
    ...presets[0],
    ...Object.fromEntries(new URLSearchParams(location.hash.slice(1))),
  });
let p = state(),
  model,
  toastTimer,
  timer,
  frame,
  preview = false;
function toast(s) {
  $("#toast").hidden = false;
  $("#toast").textContent = s;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 2300);
}
function slider(k) {
  const [min, max, step] = limits[k];
  return (
    '<div><div class="row"><label for="' +
    k +
    '">' +
    labels[k] +
    '</label><output for="' +
    k +
    '"></output></div><input type="range" id="' +
    k +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '"></div>'
  );
}
function buttons(arr) {
  return arr.map((t) => "<button>" + t + "</button>").join("");
}
$("#fields").innerHTML =
  '<div class="group">' +
  ["bays", "depth", "floors"].map(slider).join("") +
  '<div>屋顶型制<div id="roofs">' +
  buttons(roofs) +
  '</div></div></div><div class="group">' +
  ["brackets", "height", "curve", "base"].map(slider).join("") +
  '</div><div class="group"><div class="row"><label for="seed">生成种子</label><input id="seed" min="0" max="999999" type="number"><button id="dice" data-i="dice" title="随机种子"></button></div></div>';
$("#cards").innerHTML = buttons(names.map((n, i) => thumb(i) + n));
$("#tabs").innerHTML = buttons(joints.map((j) => j[0]));
$("#dots").innerHTML = buttons(joints.map((_, i) => i + 1));
icons();
let view;
try {
  view = viewer($("#view"));
} catch (err) {
  $("#hint").textContent = "浏览器未启用 WebGL 2，请开启硬件加速后刷新。";
  throw err;
}
function setActive(s, index) {
  all(s + " button").forEach((b, i) => {
    b.classList.toggle("active", i === index);
    b.setAttribute("aria-pressed", i === index);
  });
}
function fill(el) {
  el.style.setProperty(
    "--v",
    (100 * (el.value - el.min)) / (el.max - el.min) + "%",
  );
}
function sync() {
  for (let k in labels) {
    let el = $("#" + k);
    el.value = p[k];
    fill(el);
    el.previousElementSibling.querySelector("output").textContent =
      (limits[k][2] === 0.1 ? p[k].toFixed(1) : p[k]) + units[k];
  }
  $("#seed").value = p.seed;
  setActive("#roofs", p.roof);
  setActive("#cards", p.style);
  $("h2").textContent = names[p.style];
  $("#seal").textContent = "壹贰叁肆"[p.style];
  $("#stats").textContent =
    roofs[p.roof] +
    "顶　·　" +
    p.bays +
    " 开间　·　进深 " +
    p.depth +
    " 间　·　" +
    p.floors +
    " 层";
}
const hash = () => "#" + new URLSearchParams(p);
function render(fast = false) {
  clearTimeout(timer);
  cancelAnimationFrame(frame);
  frame = 0;
  model = generate(p, fast);
  preview = fast;
  view.shadow(!fast);
  view.set(model.geometry);
  if (!fast) {
    $("#inventory b").textContent =
      "约 " +
      Object.values(model.parts)
        .reduce((s, r) => s + r.count, 0)
        .toLocaleString() +
      " 件";
    if (location.hash !== hash())
      try {
        history.replaceState(null, "", hash());
      } catch {
        location.hash = hash();
      }
  } else timer = setTimeout(() => render(), 220);
}
view.orbit((fast) => {
  render(fast);
  clearTimeout(timer);
});
function ready() {
  if (preview || frame) render();
}
function load(next) {
  p = normalize(next);
  sync();
  view.reset();
  render();
}
window.onhashchange = () => {
  if (location.hash !== hash()) load(state());
};
function place(el, xyz, camera) {
  let [x, y] = camera.project(xyz);
  el.style.left = x + "px";
  el.style.top = y + "px";
}
view.after(() => {
  if (!$("#dots").hidden)
    all("#dots button").forEach((b, i) => place(b, model.nodes[i], view));
});
new ResizeObserver(() => landscape($("#ink"))).observe($("#stage"));
all("#fields input[type=range]").forEach((el) => {
  el.oninput = () => {
    p[el.id] = +el.value;
    sync();
    if (!frame) frame = requestAnimationFrame(() => render(true));
  };
  el.onchange = ready;
});
$("#seed").onchange = (e) => {
  p = normalize({ ...p, seed: e.target.value });
  sync();
  render();
};
$("#dice").onclick = () => {
  p.seed = Math.floor(Math.random() * 1000000);
  sync();
  render();
};
$("#reset").onclick = () => load(presets[p.style]);
all("#cards button").forEach((b, i) => (b.onclick = () => load(presets[i])));
all("#roofs button").forEach(
  (b, i) =>
    (b.onclick = () => {
      p.roof = i;
      sync();
      render();
    }),
);
all("#tools button").forEach(
  (b, i) =>
    (b.onclick = () => {
      if (i === 2) {
        view.reset();
        view.fit();
      } else view.magnify(i === 0 ? 1.22 : 1 / 1.22);
    }),
);
all("#mode button").forEach(
  (b, i) =>
    (b.onclick = () => {
      setActive("#mode", i);
      $("#dots").hidden = !i;
      $("#hint").innerHTML = i
        ? "选择编号，查看榫卯拆解"
        : "拖动旋转 · 滚轮缩放";
      if (i) view.reset();
      view.draw();
    }),
);
let detail, part, active;
function explode() {
  let a = +$("#amount input").value / 100;
  fill($("#amount input"));
  detail.pivot.children[0].position.set(...part.move).multiplyScalar(a);
  detail.fit();
}
function inspect(i) {
  if (!$("#joint").open) $("#joint").showModal();
  if (!detail) detail = viewer($("#exploded"), true);
  active = i;
  part = jointModel(i);
  setActive("#tabs", i);
  const j = joints[i];
  $("#joint article").innerHTML =
    "<b>" +
    j[0] +
    " · " +
    j[1] +
    "</b><p>" +
    j[2] +
    "</p><small>原理示意 · 可拖动旋转，节点位置仅作演示</small>";
  detail.reset();
  detail.set(part.a, part.b);
  detail.after(() => {
    const a = +$("#amount input").value / 100;
    all("#detail em").forEach((el, k) => {
      el.textContent = joints[active][k + 3];
      el.hidden = a < 0.34;
      place(
        el,
        k ? part.slot : part.tip.map((x, n) => x + a * part.move[n]),
        detail,
      );
    });
  });
  $("#amount input").value = 100;
  explode();
}
$("#amount input").oninput = explode;
for (const s of ["#tabs", "#dots"])
  all(s + " button").forEach((b, i) => {
    b.title = joints[i][0];
    b.onclick = () => inspect(i);
  });
all("dialog").forEach((d) => {
  d.querySelector(".bar button").onclick = () => d.close();
  d.onclick = (e) => {
    if (
      (e.target === d && e.clientX < d.getBoundingClientRect().left) ||
      (e.target === d && e.clientX > d.getBoundingClientRect().right)
    )
      d.close();
  };
});
async function copy(text, msg) {
  try {
    await navigator.clipboard.writeText(text);
    toast(msg);
  } catch {
    $("#manual").showModal();
    $("textarea").value = text;
    $("textarea").select();
  }
}
$("#share").onclick = () => {
  ready();
  copy(
    location.href.split("#")[0] + hash(),
    location.protocol === "file:"
      ? "已复制本地链接 · 跨设备分享请先静态部署"
      : "已复制参数链接",
  );
};
$("#inventory").onclick = () => {
  ready();
  const rows = [["构件", "数量", "长度 × 截面 / 直径（mm）"]];
  for (let name of ["柱", "梁", "枋", "斗", "拱", "椽"]) {
    const r = model.parts[name],
      mm = (x) => Math.round(x * 1000);
    rows.push([
      name,
      r?.count || 0,
      r
        ? [
            mm(r.min) + (mm(r.min) !== mm(r.max) ? "–" + mm(r.max) : ""),
            ...r.section.map((x) => (name === "柱" ? "Ø" : "") + mm(x)),
          ].join(" × ")
        : "—",
    ]);
  }
  const title = $("h2").textContent + " · " + $("#stats").textContent,
    note =
      "数量及尺寸均为估算，仅统计这六类构件。椽长沿屋面估算，模型示意椽头。不可作为施工或下料依据。";
  $("#parts article").innerHTML =
    "<b>" +
    title +
    "</b><table>" +
    rows
      .map(
        (r, i) =>
          "<tr>" +
          r
            .map((t) => (i ? "<td>" + t + "</td>" : "<th>" + t + "</th>"))
            .join("") +
          "</tr>",
      )
      .join("") +
    "</table><p>" +
    note +
    "</p>";
  $("#parts").showModal();
  $("#copy").onclick = () => {
    $("#parts").close();
    copy(
      [title, ...rows.map((r) => r.join("\t")), note].join("\n"),
      "已复制构件清单",
    );
  };
};
function download(data, ext) {
  const url = URL.createObjectURL(data),
    a = document.createElement("a");
  a.href = url;
  a.download = "榫卯-" + names[p.style] + "-" + p.seed + "." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
$("#export").onclick = () => ($(".menu").hidden = !$(".menu").hidden);
document.addEventListener("click", (e) => {
  if (!e.target.closest("#export")) $(".menu").hidden = true;
});
$("#glb").onclick = () => {
  ready();
  download(
    new Blob([glb(model.geometry)], { type: "model/gltf-binary" }),
    "glb",
  );
};
$("#mc").onclick = () => {
  ready();
  download(
    new Blob([JSON.stringify(blocks(model.geometry))], {
      type: "application/json",
    }),
    "json",
  );
};
$("#shot").onclick = () => {
  ready();
  view.draw();
  const c = document.createElement("canvas"),
    source = $("#view");
  c.width = source.width;
  c.height = source.height;
  const ctx = c.getContext("2d"),
    bg = ctx.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, "#eeece3");
  bg.addColorStop(0.53, "#f9f7ef");
  bg.addColorStop(1, "#eeeadd");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  for (let el of [$("#ink"), source])
    ctx.drawImage(el, 0, 0, c.width, c.height);
  c.toBlob((b) => download(b, "png"));
};
load(p);
