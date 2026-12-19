const T = require("three");
function viewer(canvas, isJoint = false) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  const ratio = Math.min(1.75, window.devicePixelRatio);
  renderer.setPixelRatio(ratio);
  const gl = renderer.getContext(),
    info = gl.getExtension("WEBGL_debug_renderer_info");
  const software =
    info &&
    /SwiftShader|llvmpipe|software/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    );
  const simple = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  let quick = false,
    ground = null,
    orbitCallback = () => {};
  function quality(full) {
    if (isJoint || quick === !full) return;
    quick = !full;
    ground.visible = full;
    renderer.shadowMap.enabled = full;
    renderer.setPixelRatio(full ? ratio : software ? 0.55 : Math.min(1, ratio));
  }
  function shaded(g) {
    const { color, normal } = g.attributes;
    for (let i = 0; i < color.count; i++) {
      const n = Math.abs(
        -0.4 * normal.getX(i) + 0.73 * normal.getY(i) + 0.52 * normal.getZ(i),
      );
      const l = 0.48 + 0.55 * n;
      color.setXYZ(i, color.getX(i) * l, color.getY(i) * l, color.getZ(i) * l);
    }
  }
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 400),
    scene = new T.Scene(),
    pivot = new T.Group();
  const light = new T.DirectionalLight(0xfff1dd, 2.28);
  scene.add(pivot, new T.HemisphereLight(0xfffbef, 0xded9d5, 1.78), light);
  light.position.set(-20, 38, 25);
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.8,
  });
  if (!isJoint) {
    ground = new T.Mesh(
      new T.PlaneGeometry(200, 200),
      new T.ShadowMaterial({ opacity: 0.14, color: 0x413d32 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.035;
    ground.receiveShadow = true;
    scene.add(ground);
    light.castShadow = true;
    light.shadow.mapSize.set(1536, 1536);
    light.shadow.bias = -0.00032;
    light.shadow.normalBias = 0.025;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
  }
  let yaw,
    pitch,
    zoom,
    target = new T.Vector3(),
    width = 1,
    height = 1,
    scale = 1,
    after = () => {};
  function reset() {
    yaw = isJoint ? 0.77 : 0.52;
    pitch = isJoint ? 0.4 : 0.35;
    zoom = 1;
  }
  reset();
  function draw() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (w !== width || h !== height) {
      width = w;
      height = h;
      renderer.setSize(w, h, false);
    }
    const offset = new T.Vector3(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    );
    camera.position.copy(target).addScaledVector(offset, 120);
    camera.lookAt(target);
    const x = w / (scale * zoom),
      y = h / (scale * zoom),
      shift = isJoint ? 0 : Math.min(38, h * 0.048) / (scale * zoom);
    Object.assign(camera, {
      left: -x / 2,
      right: x / 2,
      top: y / 2 - shift,
      bottom: -y / 2 - shift,
    });
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    after();
  }
  function fit() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || !pivot.children.length) return;
    const bounds = new T.Box3().setFromObject(pivot),
      size = bounds.getSize(new T.Vector3());
    bounds.getCenter(target);
    if (isJoint) {
      scale = (Math.min(w, h) * 0.88) / Math.max(4.9, size.x, size.y, size.z);
    } else {
      const W = size.x * 0.89 + size.z * 0.5,
        H = size.y * 0.94 + (size.z * 0.87 + size.x * 0.5) * 0.283;
      scale = Math.min(
        (w * 0.865) / W,
        ((h - (w < 650 ? 107 : 186)) * 0.96) / H,
        (h * 0.795) / H,
      );
      scale = Math.max(scale, 1);
      target.z *= 0.5;
      const r = Math.max(size.x, size.y, size.z) * 0.9;
      light.position.set(-0.56, 1, 0.7).multiplyScalar(r * 2.3);
      light.target.position.copy(target);
      scene.add(light.target);
      Object.assign(light.shadow.camera, {
        left: -r,
        right: r,
        top: r,
        bottom: -r,
        near: 0.1,
        far: r * 6,
      });
      light.shadow.camera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate = true;
    }
    draw();
  }
  function set(...items) {
    for (const mesh of [...pivot.children]) {
      mesh.geometry.dispose();
      pivot.remove(mesh);
    }
    for (const g of items) {
      if (quick) shaded(g);
      const m = new T.Mesh(g, quick ? simple : mat);
      m.castShadow = m.receiveShadow = true;
      pivot.add(m);
    }
    fit();
  }
  function project(xyz) {
    const q = new T.Vector3(...xyz).project(camera);
    return [((q.x + 1) * width) / 2, ((1 - q.y) * height) / 2];
  }
  function magnify(f) {
    zoom = Math.min(4, Math.max(0.5, zoom * f));
    draw();
  }
  const touches = new Map();
  const gap = () => {
    const [a, b] = [...touches.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, [e.clientX, e.clientY]);
  };
  let rotating = false,
    queued = 0;
  canvas.onlostpointercapture =
    canvas.onpointercancel =
    canvas.onpointerup =
      (e) => {
        touches.delete(e.pointerId);
        if (!touches.size && rotating) {
          rotating = false;
          cancelAnimationFrame(queued);
          queued = 0;
          orbitCallback(false);
        }
      };
  canvas.onpointermove = (e) => {
    const last = touches.get(e.pointerId);
    if (!last) return;
    if (software && !isJoint && !rotating) {
      rotating = true;
      orbitCallback(true);
    }
    let d = touches.size === 2 ? gap() : 0;
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (d) return magnify(gap() / d);
    yaw -= (e.clientX - last[0]) * 0.008;
    pitch = Math.max(
      isJoint ? -1.4 : 0.02,
      Math.min(1.45, pitch + (e.clientY - last[1]) * 0.007),
    );
    if (!queued)
      queued = requestAnimationFrame(() => {
        queued = 0;
        draw();
      });
  };
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      magnify(Math.exp(-e.deltaY * 0.001));
    },
    { passive: false },
  );
  new ResizeObserver(fit).observe(canvas);
  return {
    set,
    fit,
    pivot,
    draw,
    reset,
    magnify,
    project,
    after: (fn) => (after = fn),
    shadow: quality,
    orbit: (fn) => (orbitCallback = fn),
    angle: (a, b) => {
      yaw = a;
      pitch = b;
      draw();
    },
  };
}
module.exports = viewer;
