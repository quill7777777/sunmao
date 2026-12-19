const paths = {
  share:
    "M17 7l-10 5 10 5 M7 12a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 1 1 5.4 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  camera: "M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  sliders: "M3 6h5m4 0h9M3 12h11m4 0h3M3 18h4m4 0h10M8 4v4m8 2v4m-7 2v4",
  reset: "M3 5v6h6M3 11a9 9 0 1 1 2 7",
  list: "M5 4h14v17H5zM9 8h6m-6 4h6m-6 4h4",
  arrow: "M9 6l6 6-6 6",
  cube: "M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10",
  joint: "M4 3h6v5h4V3h6v7h-5v4h5v7h-6v-5h-4v5H4v-7h5v-4H4z",
  plus: "M4 12h16M12 4v16",
  minus: "M4 12h16",
  focus: "M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M8 12h8M12 8v8",
  orbit: "M7 18c-8-2-7-10 5-10s14 9 1 10m3-3-3 3 3 3M12 4v8",
  close: "M5 5l14 14M19 5 5 19",
  copy: "M8 8h12v13H8zM4 15V3h12",
  dice: "M4 3h16q1 0 1 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 1-2 M8 8h.1M16 8h.1M12 12h.1M8 16h.1M16 16h.1",
};
function icons() {
  for (const el of document.querySelectorAll("[data-i]"))
    el.insertAdjacentHTML(
      "afterbegin",
      '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="' +
        paths[el.dataset.i] +
        '"/></svg>',
    );
}
function thumb(i) {
  const colors = ["#ae452b", "#665345", "#985d35", "#994127"],
    roof = ["#424e4d", "#465053", "#524639", "#26685a"][i],
    n = [5, 3, 3, 1][i],
    w = [52, 44, 44, 28][i],
    h = i === 2 ? 31 : 39;
  let out =
    '<svg viewBox="0 0 76 52"><ellipse cx="38" cy="44" rx="35" ry="2.3" fill="#dad6c8"/><path d="M' +
    (34 - w / 2) +
    " " +
    h +
    "h" +
    (w + 8) +
    "v4H" +
    (34 - w / 2) +
    'Z" fill="#afa694"/>';
  if (i !== 3)
    out +=
      '<rect x="' +
      (38 - w / 2) +
      '" y="20" width="' +
      w +
      '" height="' +
      (h - 20) +
      '" fill="' +
      ["#833327", "#fff7dc", "#c78547"][i] +
      '"/>';
  for (let j = 0; j <= n; j++) {
    const x = 38 - w / 2 + (j * w) / n;
    out +=
      '<path d="M' +
      x +
      " 18v" +
      ((i === 2 ? 44 : h) - 18) +
      '" stroke="' +
      colors[i] +
      '" stroke-width="2.8"/>';
    if (j < n && i !== 3)
      out +=
        '<path d="M' +
        (x + 2) +
        " 24v6h" +
        (w / n - 4) +
        'v-6z" fill="' +
        (i === 1 ? "#796347" : "#ffcf7f") +
        '"/>';
  }
  if (i === 1) out += '<path d="M13 31h50v2H13z" fill="' + roof + '"/>';
  out +=
    '<path d="M' +
    (34 - w / 2) +
    " 21h" +
    (w + 8) +
    '" stroke="#9b7140" stroke-width="3"/><path d="M' +
    (30 - w / 2) +
    " 15Q" +
    (36 - w / 2) +
    " 20 " +
    (38 - w * 0.27) +
    " 7h" +
    w * 0.54 +
    "Q" +
    (40 + w / 2) +
    " 20 " +
    (46 + w / 2) +
    " 15l-4 5H" +
    (34 - w / 2) +
    'Z" fill="' +
    roof +
    '"/><path stroke="' +
    roof +
    '" stroke-width="2.5" d="M' +
    (35 - w * 0.27) +
    " 5l3 2h" +
    w * 0.54 +
    'l3-2"/></svg>';
  return out;
}
// Distant ridges are 2D scenery, kept out of model exports.
function landscape(canvas) {
  const W = canvas.clientWidth,
    H = canvas.clientHeight,
    c = canvas.getContext("2d");
  canvas.width = 2 * W;
  canvas.height = 2 * H;
  c.scale(2, 2);
  let seed = 7;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const sunX = 0.815 * W,
    sunY = 0.24 * H;
  c.fillStyle = "#d77a503b";
  c.beginPath();
  c.arc(sunX, sunY, Math.min(W, H) * 0.058, 0, Math.PI * 2);
  c.fill();
  for (let j = 0; j < 4; j++) {
    const grad = c.createLinearGradient(0, H * 0.19, 0, H * (0.58 + 0.035 * j));
    grad.addColorStop(0, "rgba(89,115,103," + (0.15 + j * 0.045) + ")");
    grad.addColorStop(1, "rgba(116,139,129,0)");
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(0, H);
    let drift = 0;
    for (let x = 0; x < W + 2; x++) {
      const u = x / W,
        edge = Math.pow(Math.abs(u - 0.5) * 2, 1.3);
      drift = 0.96 * drift + rand() - 0.5;
      let y =
        0.53 +
        0.049 * j -
        edge *
          (0.2 +
            0.042 * Math.sin(u * 28 + j * 9) +
            0.016 * Math.sin(u * 68 + j) +
            0.007 * Math.cos(u * 150 - j));
      c.lineTo(x, H * y + drift * 1.5);
    }
    c.lineTo(W, H);
    c.fill();
  }
  c.strokeStyle = "#4b5b537a";
  c.lineWidth = 1.3;
  for (let j = 0; j < 5; j++) {
    let x = W * (0.68 + 0.19 * rand()),
      y = H * (0.171 + rand() * 0.087),
      r = 3 + rand() * 5;
    c.beginPath();
    c.moveTo(x - r, y - r * 0.32);
    c.quadraticCurveTo(x - r * 0.3, y - r * 0.3, x, y + r * 0.22);
    c.quadraticCurveTo(x + r * 0.25, y - r * 0.4, x + r, y - r * 0.55);
    c.stroke();
  }
  const glow = c.createRadialGradient(
    W * 0.5,
    H * 0.65,
    0,
    W * 0.5,
    H * 0.65,
    W * 0.39,
  );
  glow.addColorStop(0, "#72614132");
  glow.addColorStop(1, "#847c6100");
  c.save();
  c.translate(0, H * 0.65);
  c.scale(1, 0.31);
  c.translate(0, -H * 0.65);
  c.fillStyle = glow;
  c.fillRect(0, -H, W, H * 3);
  c.restore();
}
module.exports = { icons, thumb, landscape };
