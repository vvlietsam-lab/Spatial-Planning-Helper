/* CityStage · December on the singel · classic script, Three r160 */
(function () {
  'use strict';

  let T,
    live = null,
    generation = 0;
  const listeners = new Set();
  const PI = Math.PI,
    sin = Math.sin,
    cos = Math.cos;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
  const color = (x) => new T.Color(x);
  const xAt = (i) => (i - 7.5) * 4.3 + (Math.floor(i / 4) - 1.5) * 3.6;
  const zAt = (j) => [-40, -35, -26, -21, -12, -7, 7, 12, 21, 26, 35, 40][j];
  const roads = [-41.6, -20.8, 0, 20.8, 41.6];
  const cross = [-44.5, -30.5, -16.5, 16.5, 30.5, 44.5];
  const quadrant = ['Ambient', 'Space market', 'Asset market', 'Construction', 'Stock adjustment'];
  const roman = ['', 'I', 'II', 'III', 'IV'];

  // 1. Core. All GPU objects, observers and timers belong to one mount.
  function randomStream(seed) {
    return function () {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function palette(el) {
    const css = getComputedStyle(el);
    const defaults = {
      course: '#8ad7ed',
      course2: '#b9adff',
      good: '#6be3ae',
      warn: '#ffac61',
      ink: '#f2f6ff',
      bg: '#101927',
    };
    const probe = document.createElement('canvas').getContext('2d');
    for (const key of Object.keys(defaults)) {
      probe.fillStyle = defaults[key];
      probe.fillStyle = css.getPropertyValue('--' + key).trim() || defaults[key];
      defaults[key] = probe.fillStyle;
    }
    return defaults;
  }

  function createCore(el, gl, mode) {
    const renderer = new T.WebGLRenderer({ canvas: gl.canvas, context: gl, alpha: true, antialias: true });
    renderer.setClearColor(0, 0);
    renderer.shadowMap.enabled = false; // Soft contact decals replace shadow maps.
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(42, 1, 0.32, 235);
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const hud = document.createElement('canvas');
    const s = {
      el,
      renderer,
      scene,
      camera,
      media,
      hud,
      ctx: hud.getContext('2d'),
      p: palette(el),
      mode,
      reduced: media.matches,
      lots: [],
      groups: {},
      batches: [],
      resources: new Set(),
      cleanups: [],
      rng: randomStream(7122026),
      time: 0,
      visible: true,
      frame: 0,
      last: 0,
      slow: 0,
      tier: 0,
      width: 0,
      height: 0,
      motion: null,
      labels: [],
      numbers: {},
      lost: false,
      dirty: true,
      viewMix: mode === 'fullscreen' ? 1 : 0,
    };
    const ink = color(s.p.ink);
    s.ink = ink.r * 0.213 + ink.g * 0.715 + ink.b * 0.072 > 0.4 ? s.p.ink : '#f5f8ff';
    for (const canvas of [gl.canvas, hud]) {
      canvas.style.cssText =
        'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
      canvas.setAttribute('aria-hidden', 'true');
    }
    gl.canvas.className = 'citystage-city';
    hud.className = 'citystage-indicators';
    scene.fog = new T.FogExp2(new T.Color('#324667').lerp(color(s.p.bg), 0.23), 0.015);
    scene.add(new T.HemisphereLight(0xd3e0ff, 0x675675, 0.79));
    const moon = new T.DirectionalLight(0xaecfff, 1.13);
    moon.position.set(-25, 40, 16);
    scene.add(moon);
    const amber = new T.DirectionalLight(0xffac73, 0.41);
    amber.position.set(17, 7, -24);
    scene.add(amber);
    return s;
  }

  function resize(s) {
    const w = (s.width = s.el.clientWidth),
      h = (s.height = s.el.clientHeight);
    if (!w || !h) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    s.renderer.setPixelRatio(Math.min(dpr, [1.5, 1, 0.75][s.tier]));
    s.renderer.setSize(w, h, false);
    s.hud.width = Math.round(w * dpr);
    s.hud.height = Math.round(h * dpr);
    s.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    s.camera.aspect = w / h;
    s.camera.updateProjectionMatrix();
    s.dirty = true;
    wake(s);
  }

  function setPresentation(s, mode) {
    s.mode = mode;
    const full = mode === 'fullscreen';
    const canvas = s.renderer.domElement;
    canvas.style.pointerEvents = full ? 'auto' : 'none';
    canvas.style.filter = full ? 'none' : 'contrast(.88) saturate(.88) blur(.55px)';
    for (const c of [s.hud, canvas]) {
      c.style.transition = 'opacity ' + (s.reduced ? '120ms' : '420ms') + ' ease';
      c.style.opacity = full ? '1' : '.35';
    }
    s.dirty = true;
    wake(s);
  }

  function frameCamera(s) {
    const f = s.view.focus,
      a = s.camera.aspect,
      full = s.viewMix;
    const drift = s.reduced ? 0 : 0.095 * sin(s.time * 0.074);
    const yaw = f[4] + drift,
      pitch = ((35 + (s.reduced ? 0 : 1.4 * sin(s.time * 0.12))) * PI) / 180;
    const offset = (1 - full) * (a > 1.08 ? 0.145 : 0);
    const base = f[3] * (1.11 - full * 0.11) * Math.max(1, Math.min(1.8, 0.89 / a));
    // Solve the horizontal perspective constraint using both outer anchors.
    // The envelope itself is interpolated, so a new cue never snaps the lens.
    let distance = base;
    for (const side of [-1, 1]) {
      const dx = f[side < 0 ? 5 : 6],
        dz = f[side < 0 ? 7 : 8];
      const across = dx * cos(yaw) - dz * sin(yaw);
      const depth = (dx * sin(yaw) + dz * cos(yaw)) * cos(pitch) + 2.8;
      const available = 0.85 - 2 * offset * Math.sign(across);
      distance = Math.max(distance, depth + Math.abs(across) / (0.38386 * a * available));
    }
    s.camera.position.set(
      f[0] + sin(yaw) * cos(pitch) * distance,
      f[1] + sin(pitch) * distance,
      f[2] + cos(yaw) * cos(pitch) * distance
    );
    s.camera.lookAt(f[0], f[1], f[2]);
    // Allow room for lesson copy on wide screens without moving the orbit centre.
    s.camera.setViewOffset(s.width, s.height, -s.width * offset, 0, s.width, s.height);
    s.camera.updateMatrixWorld();
    s.scene.fog.density = (0.76 - full * 0.37) / distance;
  }

  function wake(s) {
    if (s === live && !s.frame && !document.hidden && s.visible && !s.lost && s.width && s.height)
      s.frame = requestAnimationFrame((now) => tick(s, now));
  }
  function stop(s) {
    cancelAnimationFrame(s.frame);
    s.frame = s.last = 0;
  }
  function tick(s, now) {
    s.frame = 0;
    if (s !== live || !s.visible || document.hidden || !s.width || !s.height || s.lost) return;
    const elapsed = s.last ? (now - s.last) / 1000 : 0;
    s.last = now;
    const dt = Math.min(0.09, elapsed);
    if (!s.reduced) {
      s.time += dt;
      s.slow = clamp(s.slow + (elapsed > 0.025 ? 1 : -2), 0, 32);
      if (s.slow >= 30 && s.tier < 2) {
        s.tier++;
        s.slow = 0;
        resize(s);
      }
    }
    const toFull = +(s.mode === 'fullscreen');
    s.viewMix = s.reduced ? toFull : mix(s.viewMix, toFull, 1 - Math.exp(-dt * 6));
    const finished = advance(s, elapsed);
    frameCamera(s);
    animateCity(s);
    for (const b of s.batches) b.flush();
    s.renderer.render(s.scene, s.camera);
    drawHUD(s);
    s.dirty = false;
    if (finished) {
      const event = { sceneId: s.lesson.id, stepId: s.step.id, label: s.step.label };
      for (const cb of [...listeners]) {
        try {
          cb({ ...event });
        } catch (e) {
          console.error(e);
        }
      }
    }
    if (!s.reduced || s.motion) wake(s);
    else s.last = 0;
  }

  function observe(s) {
    function listen(target, name, fn) {
      target.addEventListener(name, fn);
      s.cleanups.push(() => target.removeEventListener(name, fn));
    }
    listen(document, 'visibilitychange', () => (document.hidden ? stop(s) : wake(s)));
    listen(window, 'resize', () => resize(s));
    listen(s.media, 'change', () => {
      s.reduced = s.media.matches;
      if (s.motion) s.motion.elapsed = 3;
      setPresentation(s, s.mode);
    });
    const canvas = s.renderer.domElement;
    listen(canvas, 'webglcontextlost', (e) => {
      e.preventDefault();
      s.lost = true;
      stop(s);
    });
    listen(canvas, 'webglcontextrestored', () => {
      s.lost = false;
      resize(s);
    });
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => resize(s));
      ro.observe(s.el);
      s.cleanups.push(() => ro.disconnect());
    }
    if (window.IntersectionObserver) {
      const io = new IntersectionObserver((entries) => {
        s.visible = entries[entries.length - 1].isIntersecting;
        if (s.visible) wake(s);
        else stop(s);
      });
      io.observe(canvas);
      s.cleanups.push(() => io.disconnect());
    }
  }

  // 2. Seeded city. Meshes share primitive geometry and material by layer.
  // Immutable layers are uploaded once. Variable lots retain their matrix slots.
  function batch(s, geometry, material, capacity, dynamic = false) {
    const mesh = new T.InstancedMesh(geometry, material, capacity);
    mesh.frustumCulled = false;
    mesh.count = 0;
    if (dynamic) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    s.scene.add(mesh);
    s.resources.add(geometry);
    s.resources.add(material);
    s.resources.add(mesh);
    const temp = new T.Object3D(),
      tint = color(0);
    let matrixDirty = false,
      colorDirty = false;
    const b = {
      mesh,
      put(x, y, z, w, h, d, c, ry = 0, rz = 0, rx = 0) {
        const id = mesh.count++;
        if (id >= capacity) throw Error('CityStage instance limit ' + capacity);
        temp.position.set(x, y, z);
        temp.scale.set(w, h, d);
        temp.rotation.set(rx, ry, rz, 'YXZ');
        temp.updateMatrix();
        mesh.setMatrixAt(id, temp.matrix);
        matrixDirty = true;
        if (c != null) b.paint(id, c);
        return id;
      },
      paint(id, c) {
        mesh.setColorAt(id, tint.set(c));
        colorDirty = true;
      },
      height(id, y, h) {
        const m = mesh.instanceMatrix.array,
          k = id * 16;
        m[k + 5] = h;
        m[k + 13] = h > 0.0001 ? y : -100;
        matrixDirty = true;
      },
      reset() {
        mesh.count = 0;
      },
      flush() {
        if (matrixDirty) mesh.instanceMatrix.needsUpdate = true;
        if (colorDirty) mesh.instanceColor.needsUpdate = true;
        matrixDirty = colorDirty = false;
      },
    };
    s.batches.push(b);
    return b;
  }

  function falloff(s) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const ctx = cv.getContext('2d'),
      g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [pos, alpha] of [
      [0, 1],
      [0.14, 0.63],
      [0.42, 0.22],
      [1, 0],
    ])
      g.addColorStop(pos, 'rgba(255,255,255,' + alpha + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const map = new T.CanvasTexture(cv);
    s.resources.add(map);
    return map;
  }

  function generate(s) {
    const box = (s.box = new T.BoxGeometry());
    const matte = (s.matte = new T.MeshLambertMaterial());
    const light = (s.light = new T.MeshBasicMaterial());
    const map = falloff(s),
      quad = new T.PlaneGeometry();
    const glow = (s.glowMaterial = new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      opacity: 0.76,
      side: T.DoubleSide,
    }));
    s.fixed = batch(s, box, matte, 12500);
    s.lit = batch(s, box, light, 4000);
    s.halos = batch(s, quad, glow, 1200);
    s.pine = batch(s, new T.ConeGeometry(0.5, 1, 8), matte, 1200);
    s.trunk = batch(s, new T.CylinderGeometry(0.38, 0.5, 1, 6), matte, 600);
    s.round = batch(s, new T.IcosahedronGeometry(0.5, 0), matte, 900);
    s.contact = batch(
      s,
      quad,
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.85 }),
      600
    );
    // Window quads cost two triangles each. Bin the static addresses by
    // block so a close shot can cull whole blocks without a draw per house.
    const blocks = new Map();
    function selectBlock(i, j) {
      const col = i >> 2,
        row = Math.floor(j / 4),
        key = row * 4 + col;
      if (!blocks.has(key)) {
        const walls = batch(s, box, matte, 1300, true);
        const panes = batch(s, quad, light, 2000, true);
        for (const b of [walls, panes]) {
          b.mesh.boundingSphere = new T.Sphere(new T.Vector3((col - 1.5) * 20.8, 7, (row - 1) * 30.5), 19.6);
          b.mesh.frustumCulled = true;
        }
        blocks.set(key, { walls, panes });
      }
      Object.assign(s, blocks.get(key));
    }
    s.detail = batch(s, box, matte, 4500, true);
    s.signals = batch(s, box, light, 1400, true);
    s.mobile = batch(s, box, matte, 1200, true);
    s.bulbs = batch(s, box, light, 650, true);
    s.coins = batch(s, new T.CylinderGeometry(0.5, 0.5, 1, 10), light, 90, true);
    s.sparks = batch(s, quad, glow, 100, true);
    landscape(s);
    for (let j = 0; j < 12; j++)
      for (let i = 0; i < 16; i++) {
        selectBlock(i, j);
        makeLot(s, i, j);
      }
    landmarks(s);
    furnishings(s);
    systems(s);
  }

  function landscape(s) {
    const b = s.fixed.put,
      l = s.lit.put,
      r = s.rng;
    // Winter pasture, drainage strips, distant farmsteads and snow on the verges.
    b(0, -1.05, 0, 255, 1, 220, 0x405e56);
    for (let i = -7; i <= 7; i++)
      for (const k of [-1, 1]) {
        const x = i * 15;
        b(x, -0.56, 77 * k, 14.4, 0.15, 58, r() > 0.5 ? 0x536d65 : 0x5d7169);
        b(x + 7.5, -0.51, 77 * k, 0.55, 0.09, 58, 0x294453);
        b(x, -0.46, 63 * k, 15, 0.07, 0.45, 0x9ca9aa);
        if (r() < 0.55) {
          b(x, 1, 58 * k, 5, 3, 4, 0x78504a);
          b(x, 2.52, 58 * k, 5.4, 0.28, 4.3, 0x9aa9b6);
        }
      }
    for (const k of [-1, 1]) {
      b(0, -0.34, k * 25.55, 94, 0.48, 45, 0x3e4956);
      b(0, -0.29, k * 3.12, 94, 0.65, 0.36, 0x625553);
      b(0, 0.015, k * 3.12, 94, 0.12, 0.43, 0xb7c4c9);
      b(0, -0.06, k * 3.9, 93, 0.12, 1.35, 0x807777);
      for (let j = 0; j < 3; j++)
        for (const x of [-31.2, -10.4, 10.4, 31.2]) {
          b(x, -0.08, k * (9.5 + 14 * j), 17.99, 0.16, 10.95, 0x73767c);
          b(x, 0.005, k * (9.5 + 14 * j), 17.27, 0.05, 9.5, 0x626568);
        }
    }
    // A continuous canal below five bridges, with hand-built streaks of reflected light.
    b(0, -0.52, 0, 204, 0.16, 6.1, 0x234558);
    for (let n = 0; n < 490; n++) {
      const x = r() * 97 - 48.5,
        z = r() * 5.8 - 2.9;
      l(x, -0.426, z, 0.12 + r() * 0.73, 0.012, 0.025 + r() * 0.065, r() > 0.5 ? 0x456473 : 0x324f69);
    }
    for (const x of roads) {
      b(x, -0.18, 0, 3.55, 0.33, 6.8, 0x535965);
      for (const k of [-1, 1]) {
        b(x + k * 1.72, 0.45, 0, 0.068, 0.07, 6.6, 0xb7bdc6);
        for (let z = -3; z <= 3; z += 0.75) b(x + k * 1.72, 0.2, z, 0.06, 0.5, 0.06, 0x2d3946);
        b(x + k * 1.53, -0.01, 0, 0.37, 0.09, 7, 0x93949c);
      }
      for (let z = -44; z < 45; z += 2.1) b(x, -0.088, z, 0.065, 0.016, 0.8, 0xc0bda6);
      for (const z of cross)
        for (let t = -1; t <= 1; t += 0.4) b(x + t, -0.078, z + 1.9, 0.2, 0.04, 0.68, 0xb7b9b7);
    }
    for (const z of cross) for (let x = -40; x < 41; x += 2.4) b(x, -0.085, z, 1, 0.026, 0.057, 0xc6bda8);
    // A second canal runs along the rail embankment, then into the polder.
    b(-49.6, -0.49, 0, 4, 0.1, 132, 0x214054);
    for (const k of [-1, 1]) {
      b(-49.6 + k * 2, -0.25, 0, 0.24, 0.63, 93, 0x5c6468);
      b(-49.6 + k * 2, 0.09, 0, 0.25, 0.075, 93, 0xa9bbc0);
    }
    for (const x of [-45, -43.1]) {
      b(x, -0.04, 0, 1.75, 0.15, 101, 0x393e49);
      for (const k of [-1, 1]) b(x + k * 0.52, 0.06, 0, 0.065, 0.09, 101, 0xabb2b9);
      for (let z = -50; z < 50; z += 0.67) b(x, 0.018, z, 1.45, 0.05, 0.15, 0x775c50);
    }
    for (const x of [-34, -13, 11, 32]) {
      const z = x < 0 ? 2.35 : -2.35;
      b(x, -0.22, z, 3.25, 0.43, 0.98, 0x172b3c);
      b(x, 0.06, z, 2.2, 0.46, 0.78, 0xd1cdc0);
      b(x, 0.32, z, 2.32, 0.11, 0.86, 0x5f686a);
      for (let j = -1; j <= 1; j++) l(x + j * 0.55, 0.08, z + 0.4, 0.39, 0.2, 0.04, 0xffc080);
    }
  }

  function makeLot(s, i, j) {
    const x = xAt(i),
      z = zAt(j),
      r = s.rng;
    // Leave room for the market square, church, and railway hall.
    if (
      (j === 5 && (i === 7 || i === 8)) ||
      (j === 4 && i === 7) ||
      (j === 8 && i <= 2) ||
      (j === 3 && i === 6)
    )
      return;
    const edge = i === 0 || j === 0 || i === 15 || j === 11;
    const shop = j === 5 && i >= 2 && i <= 13;
    const office = (j === 3 && i >= 7) || (j === 2 && i >= 8 && i <= 13) || (j === 4 && i >= 12);
    const site = (j === 3 || j === 4) && i >= 1 && i <= 4;
    const bank = j === 3 && i === 9;
    const empty = site && (i === 1 || i === 4 || j === 4);
    const old = (j === 5 && i < 2) || (j === 2 && i < 5);
    const kind = shop
      ? 'shop'
      : office
        ? 'office'
        : site
          ? empty
            ? 'vacant'
            : 'site'
          : old
            ? 'terrace'
            : edge
              ? 'new'
              : r() < 0.17
                ? 'apartment'
                : 'terrace';
    const floors = office
      ? bank
        ? 7
        : j === 2
          ? 7 + Math.floor(r() * 5)
          : 4 + (i % 3)
      : kind === 'apartment'
        ? 4
        : kind === 'new'
          ? 3
          : 2 + Math.floor(r() * 1.42);
    const lot = {
      x,
      z,
      i,
      j,
      kind,
      bank,
      parts: [],
      n: s.lots.length,
      h: floors * 1.21,
      floors,
      occ: site ? 0 : office ? 0.57 : shop ? 0.88 : 0.43 + r() * 0.36,
      grade: office ? (j === 3 ? [0, 5, 1, 6, 2, 4, 0, 3, 5][i - 7] : i % 7) : 0,
    };
    s.lots.push(lot);
    const add = (name) => (s.groups[name] ||= []).push(lot);
    if (office && !bank) {
      add('offices');
      add(lot.grade >= 3 ? 'inefficient' : 'efficient');
    }
    if (j === 3 && office && !bank) {
      add('front');
      add(lot.grade >= 3 ? 'brown' : 'green');
      if (i === 12 || i === 13) add('convert');
    }
    if (bank) add('bank');
    if (shop) {
      add('shops');
      add(i <= 4 || i >= 11 ? 'fringe' : 'core');
    }
    if (site) {
      add('plots');
      if (!empty) add('starts');
      if (j === 4) add('plan');
    }
    if (old) add('obsolete');
    if (j === 6 && i >= 4 && i <= 11) {
      add('homes');
      add(i % 2 ? 'sell' : 'keep');
    }
    if (j >= 6 && j <= 7 && i >= 12) add(i <= 13 ? 'known' : 'surprise');
    const base = site ? 'build' : 'base';
    s.contact.put(x, 0.042, z, 6.6, 6.7, 1, 0x0c1123, 0, 0, -PI / 2);
    if (site) {
      s.fixed.put(x, 0.063, z, 4.14, 0.11, 4.47, 0x85745f);
      lot.h = (4 + (i % 3)) * 1.21;
    }
    model(s, lot, base, site ? 'new' : kind, lot.h);
    if (s.groups.convert?.includes(lot) || s.groups.fringe?.includes(lot))
      model(s, lot, 'reuse', 'apartment', lot.h);
    if (s.groups.convert?.includes(lot)) {
      model(s, lot, 'build', 'new', lot.h + 1.6);
      model(s, lot, 'efficient', 'office', lot.h + 1.6);
    }
  }

  const brick = [0x994e3b, 0x9b624b, 0x6a4846, 0x80504a, 0x805f55, 0xad8065, 0x604448, 0x724637];
  const windows = [0xf8b260, 0xffd392, 0xffda9b, 0xf5a559, 0xe6bc8d];
  function model(s, lot, key, kind, H) {
    const { x, z, bank } = lot,
      r = s.rng;
    const office = kind === 'office',
      shop = kind === 'shop',
      gable = shop || kind === 'terrace';
    const w = office ? 3.78 : gable ? 4.19 : 3.95,
      d = office ? 4.02 : 4.23;
    const wall = office
      ? bank
        ? 0xb6aa92
        : r() < 0.5
          ? 0x526372
          : 0x657a89
      : kind === 'new'
        ? 0x9b9481
        : kind === 'apartment'
          ? 0xb48164
          : brick[Math.floor(r() * brick.length)];
    function piece(b, dx, y, dz, sx, sy, sz, tint, angle = 0, threshold = -1) {
      const side = b === s.panes && sx < sz;
      const id = b.put(x + dx, y, z + dz, side ? sz : sx, sy, sz, tint, side ? PI / 2 : 0, angle);
      const m = b.mesh.instanceMatrix.array,
        k = 16 * id;
      lot.parts.push({ b, id, key, y, sy: m[k + 5], xy: m[k + 1], base: color(tint), threshold });
    }
    const solid = (...args) => piece(s.walls, ...args);
    const pane = (x, y, z, w, h, d, c, t) => piece(s.panes, x, y, z, w, h, d, c, 0, t);
    solid(0, H / 2, 0, w, H, d, wall);
    solid(0, H - 0.1, 0, w + 0.12, 0.17, d + 0.11, 0xcac2af);
    solid(0, 0.19, 0, w + 0.04, 0.28, d + 0.06, 0x454451);
    const levels = Math.round(H / 1.21),
      dy = H / levels;
    for (let floor = 0; floor < levels; floor++) {
      const y = (floor + 0.56) * dy;
      if (shop && floor === 0) {
        solid(0, 0.77, 2.14, w, 0.99, 0.15, lot.i % 2 ? 0x284944 : 0x752f32);
        for (let a = -1; a <= 1; a++) pane(a * 1.21, 0.66, 2.23, 1.08, 0.87, 0.04, 0xffc473, 0.12);
        for (let a = -4; a <= 4; a++)
          solid(a * 0.44, 1.22, 2.36, 0.44, 0.17, 0.62, a % 2 ? 0xa64e3d : 0xe6c79e);
        continue;
      }
      const cols = office ? 5 : 4;
      for (let n = 0; n < cols; n++) {
        const a = ((n - (cols - 1) / 2) * (w - 0.38)) / cols;
        const door = n === 1 && !floor && !office;
        const cw = office ? 0.58 : 0.49,
          ch = door ? 1.03 : office ? 0.68 : 0.71;
        const lamp = windows[Math.floor(r() * windows.length)];
        pane(a, door ? 0.56 : y, d / 2 + 0.022, cw, ch, 0.048, lamp, door ? 0.92 : r());
        if (!office) solid(a, y - 0.4, d / 2 + 0.05, 0.63, 0.057, 0.12, 0xb6a99b);
        if (office || !gable || lot.i % 4 === 3 || lot.i % 4 === 0) {
          pane(w / 2 + 0.024, y, a, 0.05, 0.64, cw * 0.97, lamp, r());
        }
      }
      if (office || !gable)
        solid(0, floor * dy + 0.09, 0, w + 0.14, 0.105, d + 0.15, office ? 0x344351 : 0xddd4c6);
      if (bank) for (let j = -1; j <= 1; j++) solid(j * 1.39, y, 2.1, 0.19, dy, 0.21, 0xc5c2b9);
    }
    if (gable) {
      // Two narrow Dutch houses share a lot, with alternating bell/stepped gables.
      for (const k of [-1, 1]) {
        const cx = (k * w) / 4,
          stepped = r() < 0.44,
          tiles = r() < 0.5 ? 0x644a4a : 0x414753;
        for (const sign of [-1, 1]) {
          solid(cx + sign * 0.53, H + 0.56, 0, 1.65, 0.18, 4.38, tiles, -sign * 0.82);
          solid(
            cx + sign * 0.53,
            H + 0.65,
            0,
            1.61,
            0.062,
            4.41,
            sign < 0 ? 0xc0cbd2 : 0x8e9ba8,
            -sign * 0.82
          );
        }
        for (let a = 0; a < 4; a++) {
          const width = (stepped ? 1.91 : 1.55) - 0.43 * a;
          solid(cx, H + 0.146 + a * 0.28, stepped ? 2.146 : 2.081, width, 0.302, stepped ? 0.16 : 0.11, wall);
          if (stepped) solid(cx, H + 0.29 + a * 0.28, 2.17, width + 0.09, 0.07, 0.22, 0xc8c3b9);
        }
        pane(cx, H + 0.44, stepped ? 2.246 : 2.16, 0.34, 0.45, 0.04, 0xffc584, r());
        solid(cx + 0.54, H + 0.99, -1.12, 0.29, 1.13, 0.37, 0x775451);
        solid(cx + 0.54, H + 1.59, -1.12, 0.38, 0.1, 0.43, 0xbcc3ca);
      }
    } else {
      solid(0, H + 0.05, 0, w + 0.17, 0.16, d + 0.15, 0x99acbe);
      solid(0.42, H + 0.33, -0.55, w * 0.53, 0.46, d * 0.42, 0x566373);
      solid(0.42, H + 0.59, -0.55, w * 0.55, 0.08, d * 0.44, 0xb9c7d0);
      if (bank) {
        solid(0, H + 0.58, 0, w * 0.86, 1.03, d * 0.88, 0xbca987);
        solid(0, H + 1.17, 0, w * 0.93, 0.24, d * 0.93, 0xe1d6b7);
        pane(0, H + 0.67, 1.8, 2.64, 0.33, 0.06, 0xffd691, 0.15);
      }
    }
  }

  function landmarks(s) {
    const b = s.fixed.put,
      l = s.lit.put,
      p = s.pine.put;
    // Canal-side church with lantern, clock faces, belfry and copper spire.
    const x = xAt(7),
      z = -12;
    b(x, 3.8, z, 3.1, 7.6, 3.5, 0x906557);
    for (const k of [-1, 1])
      for (const m of [-1, 1]) {
        b(x + k * 1.49, 4, z + m * 1.7, 0.3, 8.2, 0.3, 0xb79a80);
        p(x + k * 1.49, 8.7, z + m * 1.7, 0.57, 1.54, 0.57, 0x324951);
      }
    for (const y of [2.4, 5.3, 7.79, 10.15]) b(x, y, z, 3.39, 0.24, 3.75, 0xcac4af);
    b(x, 8.9, z, 2.64, 2.31, 2.77, 0x725046);
    for (const k of [-1, 0, 1]) {
      l(x + 0.71 * k, 8.97, z + 1.4, 0.33, 1.42, 0.09, 0xffbb60);
      l(x + 1.34, 8.97, z + 0.71 * k, 0.09, 1.42, 0.33, 0xea9d48);
    }
    for (let n = 0; n < 12; n++)
      l(x + 0.69 * sin((n * PI) / 6), 6.58 + 0.69 * cos((n * PI) / 6), z + 1.79, 0.11, 0.14, 0.08, 0xffdc92);
    l(x, 6.88, z + 1.81, 0.08, 0.61, 0.09, 0xffcf73);
    l(x + 0.18, 6.49, z + 1.81, 0.45, 0.08, 0.09, 0xffcf73, 0, -0.46);
    p(x, 11.38, z, 4.12, 2.4, 4.12, 0x31535a);
    b(x, 12.53, z, 1.18, 1.49, 1.18, 0xa89576);
    p(x, 15.09, z, 1.96, 4.35, 1.96, 0x304955);
    b(x, 17.33, z, 0.067, 1.36, 0.067, 0xf1ad52);
    l(x, 17.66, z, 0.64, 0.064, 0.067, 0xffde9c);

    // Tree, garlands and star on the square.
    b(0, 0.03, -6.69, 11.71, 0.16, 4.65, 0x908885);
    b(0, 0.37, -6.7, 1, 0.6, 1, 0x876951);
    for (let j = 0; j < 5; j++) p(0, 1.84 + j * 0.93, -6.7, 4.55 - j * 0.69, 3.1, 4.55 - j * 0.69, 0x164637);
    for (let n = 0; n < 128; n++) {
      const h = n / 128,
        a = n * 0.361,
        radius = (1 - h) * 2.12 + 0.14;
      const xx = sin(a) * radius,
        zz = -6.7 + cos(a) * radius,
        yy = 0.62 + h * 6.11;
      l(xx, yy, zz, 0.111, 0.111, 0.111, n % 5 ? 0xffdb7a : 0xf46d45);
      if (n % 4 === 0) s.halos.put(xx, yy, zz, 0.71, 0.71, 1, 0xff903a);
    }
    for (let n = 0; n < 4; n++) l(0, 6.99, -6.7, 0.105, 1.06, 0.12, 0xffdc79, 0, (n * PI) / 4);
    s.halos.put(0, 7, -6.7, 2.5, 2.5, 1, 0xffb453);
    s.shopGlow = s.halos.mesh.count;
    for (const shop of s.groups.shops) {
      s.halos.put(shop.x, 0.87, shop.z + 2.35, 5.1, 2.8, 1, 0xff963a);
      s.halos.put(shop.x, 0.085, shop.z + 2.88, 5.8, 3.8, 1, 0xff9a41, 0, 0, -PI / 2);
    }
    for (let span = -5; span < 5; span++) {
      const x = span * 5.2;
      if (span) b(x, 1.58, -3.69, 0.062, 3.16, 0.062, 0x283544);
      for (let k = 0; k < 14; k++) {
        const t = k / 14,
          y = 3.12 - 0.69 * sin(t * PI);
        b(x + t * 5.2, y, -3.69, 0.41, 0.035, 0.034, 0x303443, 0, -0.37 * cos(t * PI));
        l(x + t * 5.2, y - 0.09, -3.69, 0.094, 0.148, 0.094, 0xffdb8a);
        s.halos.put(x + t * 5.2, y - 0.09, -3.69, 0.62, 0.62, 1, 0xff9637);
      }
    }

    // Station concourse and blue enamel NS-style platform boards.
    b(-36, 1.96, 21, 10.91, 3.9, 4.2, 0x835044);
    b(-36, 4, 21, 11.43, 0.31, 4.73, 0x9caab5);
    for (let n = 0; n < 12; n++) l(-40.97 + n * 0.9, 2, 23.12, 0.69, 2.79, 0.065, 0xe6a765);
    b(-36, 3.3, 23.3, 5.02, 0.92, 0.35, 0x26456f);
    b(-43, 3.5, 21, 6, 0.22, 21, 0x8597a8);
    for (let j = 12; j <= 30; j += 3) {
      b(-41.94, 1.7, j, 0.13, 3.5, 0.15, 0x33475e);
      l(-42.45, 3.32, j, 1, 0.13, 1.34, 0xffda97);
    }
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#153863';
    ctx.fillRect(0, 0, 512, 96);
    ctx.font = 'bold 59px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'white';
    ctx.fillText('CENTRAAL', 256, 70);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const sign = new T.Mesh(new T.PlaneGeometry(5, 0.9), new T.MeshBasicMaterial({ map }));
    sign.position.set(-36, 3.3, 23.49);
    s.scene.add(sign);
    for (const obj of [sign.material, sign.geometry, map]) s.resources.add(obj);
  }

  function furnishings(s) {
    const r = s.rng,
      b = s.fixed.put,
      l = s.lit.put;
    function lamp(x, z, quay) {
      b(x, 1.04, z, 0.064, 2.16, 0.064, 0x242b37);
      b(x, 2.34, z, 0.4, 0.072, 0.38, 0x242b37);
      l(x, 2.18, z, 0.219, 0.29, 0.219, 0xffdb92);
      s.halos.put(x, 2.2, z, 2.32, 2.32, 1, 0xffae57);
      s.halos.put(x, 0.09, z, 3.22, 3.22, 1, 0xd18c45, 0, 0, -PI / 2);
      if (quay)
        for (let n = 0; n < 17; n++)
          l(
            x + r() * 0.39 - 0.19,
            -0.395,
            Math.sign(z) * (2.91 - r() * 2.9),
            0.17 + r() * 0.41,
            0.018,
            0.036,
            0xcb8d56
          );
    }
    function tree(x, z, h) {
      s.trunk.put(x, h * 0.37, z, 0.17, h * 0.74, 0.17, 0x493c3c);
      if (r() < 0.61) {
        for (let j = 0; j < 2; j++) {
          s.pine.put(
            x,
            h * (0.56 + 0.21 * j),
            z,
            h * (0.54 - 0.1 * j),
            h * 0.66,
            h * (0.54 - 0.1 * j),
            0x23433f
          );
          s.pine.put(x, h * (0.75 + 0.21 * j), z, h * 0.237, h * 0.31, h * 0.237, 0x9aaeb0);
        }
      } else {
        for (const k of [-1, 1]) b(x + k * 0.28, h * 0.64, z, 0.086, h * 0.47, 0.081, 0x493c3c, 0, k * 0.48);
        s.round.put(x, h * 0.85, z, h * 0.47, h * 0.51, h * 0.47, 0x42544b);
        s.round.put(x, h * 1.01, z, h * 0.36, h * 0.21, h * 0.36, 0x91a1a1);
      }
    }
    for (const z of [...cross, -3.4, 3.4]) {
      for (let i = 0; i < 16; i++) {
        const x = xAt(i);
        if (i % 2) lamp(x, z + (Math.abs(z) > 4 ? 1.37 : 0), Math.abs(z) < 4);
        else if (z !== -3.4) tree(x, z + (Math.abs(z) > 4 ? -1.31 : 0), 2.3 + r() * 1.5);
      }
    }
    for (const x of roads) for (let z = -40; z <= 41; z += 7) if (Math.abs(z) > 4) lamp(x + 1.35, z);
    for (let j = 0; j < 170; j++) {
      const k = r() < 0.5 ? 1 : -1;
      if (j % 2) tree(k * (52 + r() * 15), r() * 107 - 53, 2 + r() * 4);
      else tree(r() * 99 - 49, k * (48 + r() * 9), 2 + r() * 4);
    }
  }

  // 3. Indicators and movement.
  const grades = ['#41e47e', '#88db61', '#bdd755', '#ffd45e', '#fca04c', '#fd7655', '#eb4748'];
  function systems(s) {
    const r = s.rng;
    s.walkers = Array.from({ length: 220 }, (_, i) => ({
      u: r(),
      side: i % 2 ? 1 : -1,
      speed: 0.54 + r() * 0.49,
      lane: r(),
      coat: [0xba583d, 0x263244, 0xcc8d36, 0x548383, 0x68516c, 0x303b4f][i % 6],
    }));
    s.cars = Array.from({ length: 42 }, (_, i) => ({
      u: r(),
      side: i % 2 ? 1 : -1,
      speed: 2.55 + r() * 1.68,
      paint: [0xc3b9ab, 0x394252, 0x465977, 0x9c4844, 0x273440, 0x566868, 0xba8846][i % 7],
    }));
    const waterGeo = new T.BoxGeometry(18.9, 1, 14.4);
    const waterMat = new T.MeshBasicMaterial({
      color: 0x459cd6,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    });
    s.water = new T.Mesh(waterGeo, waterMat);
    s.scene.add(s.water);
    s.resources.add(waterGeo);
    s.resources.add(waterMat);
    const flakes = new Float32Array(1500 * 3);
    for (let i = 0; i < flakes.length; i += 3) {
      flakes[i] = r() * 92 - 46;
      flakes[i + 1] = r() * 34;
      flakes[i + 2] = r() * 92 - 46;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(flakes, 3));
    const mat = new T.PointsMaterial({
      color: 0xf2f7ff,
      opacity: 0.72,
      transparent: true,
      depthWrite: false,
      size: 0.114,
      sizeAttenuation: true,
    });
    s.snow = new T.Points(geo, mat);
    s.snow.frustumCulled = false;
    s.scene.add(s.snow);
    s.resources.add(geo);
    s.resources.add(mat);
    s.dark = color(0x263444);
    s.gray = color(0x666d77);
    s.tint = color(0);
  }

  function updateLot(s, lot, v) {
    const old = lot.previous;
    if (
      old &&
      old.base === v.base &&
      old.efficient === v.efficient &&
      old.build === v.build &&
      old.reuse === v.reuse &&
      old.occ === v.occ &&
      old.gray === v.gray
    )
      return;
    for (const part of lot.parts) {
      const { b, id, key, y, base, threshold } = part,
        scale = v[key];
      if (!old || scale !== old[key]) {
        b.height(id, y * scale, part.sy * scale);
        b.mesh.instanceMatrix.array[id * 16 + 1] = part.xy * scale;
      }
      if (threshold >= 0) {
        const power = ease((v.occ - threshold) * 10 + 0.5) * clamp(v.occ * 10);
        b.paint(id, s.tint.copy(s.dark).lerp(base, power));
      } else if (!old || old.gray !== v.gray) {
        b.paint(id, s.tint.copy(base).lerp(s.gray, v.gray));
      }
    }
    lot.previous = { ...v };
  }

  function border(b, x, z, w, d, y, c, sw = 0.086) {
    for (const k of [-1, 1]) {
      b(x + (k * w) / 2, y, z, sw, sw, d, c);
      b(x, y, z + (k * d) / 2, w, sw, sw, c);
    }
  }

  function structures(s) {
    const b = s.detail.put,
      l = s.signals.put,
      V = s.view;
    s.detail.reset();
    s.signals.reset();
    for (const lot of s.lots) {
      const v = V.lots[lot.n],
        { x, z, h } = lot;
      if (s.dirty) updateLot(s, lot, v);
      const H = (lot.roof = Math.max(
        h * v.base,
        h * v.reuse,
        (h + (lot.kind === 'office' ? 1.6 : 0)) * Math.max(v.build, v.efficient)
      ));
      const band = v.warm + v.cool + v.accent;
      if (band > 0.01) {
        const c = v.warm > v.cool && v.warm > v.accent ? s.p.warn : v.cool > v.accent ? s.p.good : s.p.course;
        border(l, x, z, 4.14, 4.43, H + 0.24, c, 0.105 * band);
        l(x, Math.max(0.26, H - 0.29), z + 2.25, 3.54, 0.18 * band, 0.075, c);
      }
      if (v.label > 0.01) {
        const c = grades[Math.round(v.grade)];
        l(x + 1.55, H * 0.54, z + 2.19, 0.47, H * 0.76 * v.label, 0.11, c);
        l(x, H + 0.21, z, 3.88, 0.125 * v.label, 4.1, c);
      }
      if (v.rubble > 0.01)
        for (let j = 0; j < 11; j++) {
          const a = j * 7.9;
          b(
            x + 1.53 * sin(a),
            0.12,
            z + 1.47 * cos(a * 1.6),
            0.74,
            (0.18 + j * 0.04) * v.rubble,
            0.53,
            j % 2 ? 0xa29883 : 0x6d5448,
            a
          );
        }
      if (v.fence > 0.02) {
        for (const k of [-1, 1])
          for (let n = -2; n <= 2; n++) {
            b(x + n, 0.6 * v.fence, z + k * 2.15, 0.065, 1.18 * v.fence, 0.065, 0xe3b64c);
            b(x + k * 2, 0.6 * v.fence, z + n, 0.065, 1.18 * v.fence, 0.065, 0xe3b64c);
          }
        for (const y of [0.26, 0.59, 1.08]) border(l, x, z, 4, 4.29, y * v.fence, s.p.warn, 0.069);
      }
      if (v.scaffold > 0.01) {
        const height = (H + 0.84) * v.scaffold;
        for (const k of [-1, 1])
          for (let n = -2; n <= 2; n++) {
            b(x + n, height / 2, z + k * 2.25, 0.085, height, 0.085, 0xe0c098);
            b(x + k * 2.03, height / 2, z + n, 0.085, height, 0.085, 0xd7b891);
          }
        for (let y = 0.4; y < height; y += 0.94) {
          border(b, x, z, 4.16, 4.5, y, 0xeeb15a, 0.106);
          b(x, y, z + 2.19, 4.13, 0.1, 0.38, 0xc79462);
        }
      }
      if (v.queue > 0.01)
        for (let n = 0; n < 3; n++) {
          b(x + 0.12 * n, 0.46 + n * 0.42, z, 1.45, 0.38 * v.queue, 1.02, 0xc4bda9);
          l(x + 0.12 * n, 0.46 + n * 0.42, z + 0.53, 1.1, 0.07, 0.03, s.p.warn);
        }
      if (v.crane > 0.015) crane(s, lot, v, b, l);
      if (v.zone > 0.01) border(l, x, z, 4.09, 4.36, 0.19, s.p.course, 0.129 * v.zone);
    }
    if (s.dirty)
      s.groups.shops.forEach((lot, i) => {
        const v = V.lots[lot.n];
        s.tint.set(0xff963a).multiplyScalar(v.occ * v.base);
        s.halos.paint(s.shopGlow + i * 2, s.tint);
        s.halos.paint(s.shopGlow + i * 2 + 1, s.tint);
      });
    if (V.line > 0.01) {
      border(l, -29.03, -16.5, 13.18, 13.82, 0.21, s.p.course, 0.24 * V.line);
      for (let j = 0; j <= 13; j++) l(-22.44, 0.78 * V.line, -23 + j, 0.12, 1.55 * V.line, 0.12, s.p.course);
    }
    if (V.flood > 0.01) {
      border(l, 26.96, 9.5, 8.78, 11.43, V.flood + 0.22, s.p.course, 0.17);
      s.water.visible = true;
      s.water.position.set(31.3, V.flood / 2 - 0.07, 9.5);
      s.water.scale.y = V.flood;
      for (let j = 0; j < 45; j++) {
        const t = j * 1.51;
        l(
          31.3 + 8.81 * sin(t),
          V.flood - 0.042,
          9.5 + 6.78 * cos(t * 4.48),
          0.43 + 0.2 * sin(t + s.time),
          0.02,
          0.04,
          0x9ad5e4
        );
      }
    } else s.water.visible = false;
  }

  function crane(s, lot, v, b, l) {
    const x = lot.x - 1.6,
      z = lot.z - 1.54,
      H = (lot.h + 4.3) * v.crane;
    const c = v.stop > 0.5 ? 0x9b8270 : 0xf4af42;
    for (const k of [-1, 1])
      for (const m of [-1, 1]) b(x + k * 0.21, H / 2, z + m * 0.21, 0.086, H, 0.086, c);
    for (let y = 0.4; y < H; y += 0.76) {
      b(x, y, z + 0.23, 0.07, 0.85, 0.063, c, 0, Math.floor(y / 0.76) % 2 ? 0.49 : -0.49);
      b(x, y, z, 0.51, 0.07, 0.51, c);
    }
    const a = lot.n * 1.51 + sin(lot.clock || 0) * 0.71;
    const arm = (u, y, w, h, d, tint) => b(x + u * cos(a), H + y, z - u * sin(a), w, h, d, tint, a);
    arm(1.7, 0, 8.34, 0.24, 0.38, c);
    arm(1.7, 0.34, 8.34, 0.086, 0.14, c);
    for (let j = -2; j < 6; j += 0.55) arm(j, 0.2, 0.08, 0.42, 0.13, c);
    arm(-1.88, -0.38, 1.12, 0.62, 0.77, 0x586073);
    arm(0.42, -0.57, 0.79, 0.87, 0.7, 0xf7ba4f);
    const hook = 1.95 + 0.76 * cos((lot.clock || 0) * 2.6);
    arm(4.4, -hook / 2, 0.045, hook, 0.05, 0x302a31);
    arm(4.4, -hook, 0.48, 0.22, 0.38, c);
    l(x, H + 0.51, z, 0.19, 0.19, 0.19, 0xff5841);
  }

  function animateCity(s) {
    const t = s.time,
      V = s.view,
      quality = [1, 0.68, 0.44][s.tier];
    structures(s);
    for (const lot of s.lots) {
      const v = V.lots[lot.n];
      if (v.crane && !s.reduced) lot.clock = (lot.clock || 0) + 0.34 * (1 - v.stop) * (t - (s.lastTime || 0));
    }
    s.lastTime = t;
    s.contact.mesh.visible = s.tier === 0;
    s.mobile.reset();
    s.bulbs.reset();
    s.coins.reset();
    s.sparks.reset();
    const m = s.mobile.put,
      l = s.bulbs.put;
    const people = Math.min(220, Math.round(quality * V.crowd));
    for (let i = 0; i < people; i++) {
      const p = s.walkers[i],
        moving = p.u + (t * p.speed * p.side) / 80;
      const core = i % 3 !== 0,
        len = core ? 78 - 55 * V.core : 79;
      let x = ((((((moving * 80) / len) % 1) + 1) % 1) - 0.5) * len;
      if (!core && i % 2 === 0) x = 16 + (((((moving * 2.15) % 1) + 1) % 1) - 0.5) * 41;
      const z = core ? -3.48 - p.lane * 0.97 : i % 2 === 0 ? -18.03 + p.lane * 0.36 : 3.5 + p.lane * 0.82;
      const y = 0.32 + 0.025 * sin(i + t * 7);
      m(x, y, z, 0.225, 0.42, 0.21, p.coat);
      m(x, y + 0.284, z, 0.174, 0.17, 0.174, 0xd3a385);
      for (const k of [-1, 1])
        m(x + k * 0.064, 0.117, z, 0.075, 0.22, 0.1, 0x283140, 0, k * 0.46 * sin(i + t * 7));
    }
    for (let i = 0; i < Math.floor(s.cars.length * quality); i++) {
      const car = s.cars[i],
        k = car.side,
        vertical = i % 3 !== 0;
      const route = vertical ? roads[i % 5] : cross[Math.floor(i / 3) % 6];
      const u = (((car.u + (t * car.speed) / 90) % 1) - 0.5) * 90 * k;
      const x = vertical ? route - 0.74 * k : u,
        z = vertical ? u : route + 0.73 * k;
      const yaw = vertical ? 0 : PI / 2;
      m(x, 0.21, z, 0.81, 0.39, 1.59, car.paint, yaw);
      m(x, 0.49, z, 0.695, 0.29, 0.88, 0x425265, yaw);
      m(x, 0.65, z, 0.68, 0.05, 0.79, car.paint, yaw);
      for (const a of [-1, 1]) {
        l(
          x + (vertical ? a * 0.25 : k * 0.81),
          0.24,
          z + (vertical ? k * 0.81 : a * 0.25),
          0.166,
          0.112,
          0.055,
          0xffe6af,
          yaw
        );
        l(
          x + (vertical ? a * 0.25 : -k * 0.81),
          0.24,
          z + (vertical ? -k * 0.81 : a * 0.25),
          0.143,
          0.09,
          0.055,
          0xff6146,
          yaw
        );
      }
    }
    const train = ((t * 4.3 + 69) % 139) - 69;
    for (let i = 0; i < 4; i++) {
      const z = train - i * 6.86;
      m(-45, 0.92, z, 1.57, 1.65, 6.65, 0xe4ac42);
      m(-45, 1.82, z, 1.6, 0.24, 6.6, 0xc1bcb0);
      m(-45, 1.06, z, 1.6, 0.68, 6.67, 0x1b477f);
      for (let j = 0; j < 7; j++) l(-44.175, 1.08, z + j * 0.82 - 2.46, 0.04, 0.45, 0.63, 0xffcf84);
    }
    s.snow.visible = !s.reduced;
    if (!s.reduced) {
      const pos = s.snow.geometry.attributes.position;
      const count = Math.floor(pos.count * quality);
      s.snow.geometry.setDrawRange(0, count);
      const dt = t - (s.lastSnow ?? t);
      for (let i = 0; i < count; i++) {
        const y = pos.getY(i) - dt * (1.17 + 0.12 * (i % 6));
        pos.setY(i, y < 0 ? 34 : y);
      }
      s.lastSnow = t;
      s.snow.position.x = 2.3 * sin(t * 0.4);
      pos.needsUpdate = true;
      if (V.money > 0.01) cash(s, t, V.money, quality);
    }
  }

  function cash(s, t, intensity, quality) {
    const bank = s.groups.bank[0];
    for (let i = 0; i < Math.round(68 * intensity * quality); i++) {
      const u = (i * 0.618 + t * 0.35) % 1,
        target = s.groups.front[i % s.groups.front.length];
      const rain = i % 3 === 0;
      const x = rain ? bank.x + sin(i * 14) * 3.1 : mix(bank.x, target.x, u);
      const y = rain ? bank.h + 7 - u * 9 : mix(bank.h + 1, target.h + 1, u) + 4 * sin(u * PI);
      const z = rain ? bank.z + cos(i * 13) * 3 : mix(bank.z, target.z, u) + 2.38 * sin(u * PI);
      s.coins.put(x, y, z, 0.35, 0.08, 0.35, 0xffd468, t * 3 + i, 1.11);
      s.sparks.put(x, y, z, 1.27, 1.27, 1, 0xffa232);
    }
  }

  // Project the anchors into one high-DPI canvas. Labels stay crisp even if
  // the quality manager lowers the drawing buffer resolution of the city.
  function roundBox(c, x, y, w, h, r, fill, line) {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, r);
    else c.rect(x, y, w, h);
    c.fillStyle = fill;
    c.fill();
    if (line) {
      c.strokeStyle = line;
      c.lineWidth = 1;
      c.stroke();
    }
  }
  function text(c, str, x, y, fill, size, weight = 600, align = 'center', max = 1000) {
    c.fillStyle = fill;
    c.font = weight + ' ' + size + 'px system-ui, sans-serif';
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(str, x, y, max);
  }
  function widget(s, small) {
    const { ctx: c, width: w, p } = s,
      q = s.step.q;
    const W = small ? 120 : 174,
      H = small ? 92 : 118,
      x = w - W - 14,
      y = 14;
    const cx = x + W * 0.5,
      cy = y + H * 0.5;
    c.save();
    roundBox(c, x, y, W, H, 13, 'rgba(9,20,34,.91)', '#455465');
    for (let n = 1; n <= 4; n++) {
      const dx = n === 1 || n === 4 ? 1 : -1,
        dy = n < 3 ? -1 : 1;
      const xx = cx + dx * W * 0.24,
        yy = cy + dy * H * 0.24,
        active = q === n;
      if (active) {
        c.globalAlpha = 0.19;
        roundBox(c, xx - W * 0.233, yy - H * 0.224, W * 0.466, H * 0.448, 7, p.course);
        c.globalAlpha = 1;
      }
      text(c, roman[n], xx, yy - 7, active ? p.course : '#9aadc2', small ? 11 : 13, 750);
      text(
        c,
        ['', 'Rent', 'Price', 'Build', 'Stock'][n],
        xx,
        yy + 8,
        active ? '#ffffff' : '#bcc9db',
        small ? 10 : 12,
        550
      );
    }
    c.strokeStyle = '#4b5c70';
    c.beginPath();
    c.moveTo(cx, y + 7);
    c.lineTo(cx, y + H - 7);
    c.moveTo(x + 7, cy);
    c.lineTo(x + W - 7, cy);
    c.stroke();
    if (s.lesson.id === 'market-clearing') {
      const a = W * 0.457,
        b = H * 0.444;
      const path = [
        [a, -b],
        [-a, -b],
        [-a, b],
        [a, b],
        [a, -b],
      ];
      c.strokeStyle = p.good;
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(cx + a, cy - b);
      for (let j = 0; j < 4; j++) {
        const f = clamp(s.view.loop - j);
        c.lineTo(cx + mix(path[j][0], path[j + 1][0], f), cy + mix(path[j][1], path[j + 1][1], f));
      }
      c.stroke();
    }
    c.restore();
    return { x: x - 6, y: 0, w: W + 20, h: H + 23 };
  }

  function drawHUD(s) {
    const { ctx: c, width: w, height: h, p } = s,
      small = w < 600 || h < 410;
    const ink = s.ink;
    c.clearRect(0, 0, w, h);
    const avoid = s.step.q ? [widget(s, small)] : [];
    const full = s.mode === 'fullscreen';
    const bottom = h - (full ? (small ? 79 : 64) : 10);
    if (full) {
      const q = s.step.q,
        label = s.step.label;
      const prefix = q ? roman[q] + '  /  ' + quadrant[q] : 'December evening';
      const cw = Math.min(w - 22, Math.max(240, label.length * 7.9 + 46)),
        ch = small ? 62 : 49;
      roundBox(c, (w - cw) / 2, h - ch - 11, cw, ch, 11, 'rgba(8,19,32,.93)', '#486074');
      text(c, prefix.toUpperCase(), w / 2, h - ch + 2, p.course, 10, 750);
      if (small && label.length * 6.6 > cw - 24) {
        const n = label.indexOf(' ', Math.floor(label.length * 0.42));
        text(c, label.slice(0, n), w / 2, h - 41, ink, 12, 550, 'center', cw - 17);
        text(c, label.slice(n + 1), w / 2, h - 25, ink, 12, 550, 'center', cw - 17);
      } else text(c, label, w / 2, h - 27, ink, small ? 12 : 14, 550, 'center', cw - 16);
    }
    const project = new T.Vector3();
    const placed = [];
    for (const tag of s.labels) {
      if (tag.alpha < 0.015) continue;
      const lot = tag.lot;
      project.set(lot.x, lot.roof + 0.78, lot.z).project(s.camera);
      const ax = ((project.x + 1) * w) / 2,
        ay = ((1 - project.y) * h) / 2;
      if (project.z > 1 || project.z < -1 || ax < 0 || ax > w || ay > h || ay < 0) continue;
      const size = small ? 11 : 13,
        H = small ? 26 : 32;
      c.font = '650 ' + size + 'px system-ui, sans-serif';
      const W = Math.min(w - 18, Math.ceil(c.measureText(tag.str).width) + 24);
      const X = clamp(ax - W / 2, 8, w - W - 8);
      let box = null;
      for (let row = 0; row < 14 && !box; row++) {
        const y = clamp(ay - H - 21 - (row % 2 ? -1 : 1) * Math.ceil(row / 2) * (H + 5), 9, bottom - H);
        for (const shift of [0, -0.55, 0.55, -1, 1]) {
          const x = clamp(X + W * shift, 8, w - W - 8);
          if (
            !avoid.some((a) => x < a.x + a.w + 5 && x + W + 5 > a.x && y < a.y + a.h + 4 && y + H + 4 > a.y)
          ) {
            box = { x, y, w: W, h: H };
            break;
          }
        }
      }
      if (!box) continue;
      avoid.push(box);
      placed.push({ box, tag });
      c.globalAlpha = tag.alpha * 0.9;
      c.strokeStyle = p[tag.tint];
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(box.x + W / 2, box.y + H / 2);
      c.stroke();
      c.fillStyle = p[tag.tint];
      c.beginPath();
      c.arc(ax, ay, 3.3, 0, PI * 2);
      c.fill();
    }
    for (const {
      box: { x, y, w: W, h: H },
      tag,
    } of placed) {
      c.globalAlpha = tag.alpha;
      const bright = p[tag.tint];
      roundBox(c, x, y, W, H, 7, 'rgba(10,21,34,.96)', bright);
      text(c, tag.str, x + W / 2, y + H / 2 + 0.5, bright, sizeFor(w, h), 650, 'center', W - 14);
    }
    c.globalAlpha = 1;
  }
  const sizeFor = (w, h) => (w < 600 || h < 410 ? 11 : 13);

  // 4. Scene score. Each cue patches the preceding state; evaluating a prefix
  // off-screen makes a direct jump deterministic, including reverse navigation.
  const town = [0, 4.7, -5, 50, 0.41],
    offices = [17.6, 4, -21, 37, 0.32],
    works = [-26, 3, -16, 34, 0.32],
    street = [0, 2, -6.5, 35, 0.27],
    rental = [0, 2, 7, 30, 0.35],
    low = [31, 2, 9, 25, 0.35],
    conversion = [26, 4, -21, 23, 0.32],
    west = [-29, 3, -20, 35, 0.31],
    centre = [12, 4, -17, 42, 0.34];
  const cue = (id, q, label, focus, run) => ({ id, q, label, focus, run });
  const lesson = (id, title, ...steps) => ({ id, title, steps });
  const up = { warm: 1, cool: 0, accent: 0 },
    down = { cool: 0, warm: 0, accent: 1 };
  const green = { cool: 1, warm: 0, accent: 0 },
    plain = { cool: 0, warm: 0, accent: 0 };
  const start = { build: 0.42, crane: 1, scaffold: 1, stop: 0, occ: 0, ...green };
  const complete = { build: 1, crane: 0, scaffold: 0, occ: 0.73, ...green };
  const clear = { crane: 0, build: 0, scaffold: 0, occ: 0, ...plain };
  const scores = [
    lesson(
      'q4-demand-up',
      'Demand for space rises',
      cue('arrivals', 1, 'More households and firms fill space. Rents rise.', centre, (a) => {
        a.world({ crowd: 210 });
        a.set('offices', { occ: 0.99, ...up });
        a.set('shops', { occ: 1 });
        a.tag('front', 1, 'Rent ▲ {rent|€250/m²}', 'warn');
        a.tag('front', 4, 'Occupied ▲ {occupancy|98%}', 'warn');
      }),
      cue('values', 2, 'Higher rent lifts asset prices at the same cap rate.', offices, (a) => {
        a.tag('front', 1, 'Price ▲ {price|€5,000/m²}', 'warn');
        a.tag('front', 5, 'Cap rate  {yield|5%}');
      }),
      cue('starts', 3, 'Higher values make new construction viable.', works, (a) => {
        a.set('front', plain);
        a.set('plots', start);
        a.tag('plan', 1, 'Starts ▲ {starts|8 sites}', 'good');
      }),
      cue('delivery', 4, 'Completed buildings increase the available stock.', works, (a) => {
        a.set('plots', complete);
        a.tag('plan', 2, 'Stock ▲ {stock|+8 buildings}', 'good');
      }),
      cue('settle', 1, 'Rents ease back towards replacement cost.', centre, (a) => {
        a.set('plots', plain);
        a.set('offices', { occ: 0.84, ...green });
        a.tag('front', 2, 'Rent ▼ {rent|€218/m²}', 'good');
      })
    ),
    lesson(
      'q4-demand-down',
      'Telework reduces office demand',
      cue('telework', 1, 'Offices empty as firms take less space. Rents fall.', offices, (a) => {
        a.world({ crowd: 41 });
        a.set('offices', { occ: 0.07, ...down });
        a.tag('front', 1, 'TE HUUR / FOR RENT');
        a.tag('front', 4, 'Rent ▼ {rent|€155/m²}');
        a.tag('front', 6, 'TE HUUR');
      }),
      cue('markdown', 2, 'Lower office rents reduce asset values.', offices, (a) => {
        a.tag('front', 2, 'Value ▼ {price|€3,100/m²}');
        a.tag('front', 5, 'FOR RENT');
      }),
      cue('retreat', 3, 'Developers cancel starts and remove cranes.', works, (a) => {
        a.set('plots', { crane: 0, stop: 1, accent: 1 });
        a.tag('starts', 1, 'Starts ▼ {starts|0}');
      }),
      cue('sticky-stock', 4, 'Stock barely shrinks. Vacant offices remain.', offices, (a) => {
        a.set('front', { gray: 0.6 });
        a.tag('front', 0, 'TE HUUR');
        a.tag('front', 3, 'Vacancy ▲ {vacancy|29%}', 'warn');
        a.tag('front', 6, 'Stock  {stock|−0.2%}');
      })
    ),
    lesson(
      'capital-qe',
      'Bond purchases and real estate prices',
      cue('bids', 2, 'QE lowers cap rates. Investors bid up prices.', offices, (a) => {
        a.set('front', up);
        a.world({ money: 1 });
        a.tag('bank', 0, 'Central bank · QE', 'course2');
        a.tag('front', 3, 'Cap rate ▼ {yield|4%}');
        a.tag('front', 6, 'Price ▲ {price|€5,500/m²}', 'warn');
      }),
      cue('pipeline', 3, 'Cheaper capital brings more projects forward.', works, (a) => {
        a.world({ money: 0 });
        a.set('plots', start);
        a.tag('plan', 1, 'Starts ▲ {starts|8 sites}', 'good');
      }),
      cue('expansion', 4, 'New supply arrives while demand stays flat.', works, (a) => {
        a.set('plots', { ...complete, occ: 0.37 });
        a.tag('plan', 3, 'Stock ▲ {stock|+8 buildings}', 'good');
      }),
      cue('oversupply', 1, 'Extra space raises vacancy and pushes rents down.', offices, (a) => {
        a.set('offices', { occ: 0.24, ...down });
        a.set('plots', { occ: 0.25, ...down });
        a.tag('front', 1, 'Vacancy ▲ {vacancy|18%}', 'warn');
        a.tag('front', 4, 'Rent ▼ {rent|€182/m²}');
        a.tag('front', 6, 'TE HUUR');
      })
    ),
    lesson(
      'costs-up',
      'Construction costs rise',
      cue('pause', 3, 'Higher costs stop cranes and deter new starts.', works, (a) => {
        a.set('starts', { stop: 1, ...up });
        a.tag('starts', 1, 'Cost ▲ {cost|+22%}', 'warn');
        a.tag('plan', 3, 'Starts ▼ {starts|0}');
      }),
      cue('withdrawals', 4, 'Old buildings leave the stock faster than delivery.', west, (a) => {
        a.set('obsolete', { base: 0, rubble: 1, occ: 0, ...down });
        a.tag('obsolete', 2, 'Stock ▼ {stock|−7 buildings}');
      }),
      cue('scarcity', 1, 'Scarcer space commands higher rents.', offices, (a) => {
        a.set('offices', { occ: 0.96, ...up });
        a.tag('front', 3, 'Rent ▲ {rent|€260/m²}', 'warn');
      }),
      cue('repricing', 2, 'Rising rents lift the value of standing buildings.', offices, (a) => {
        a.tag('front', 3, 'Value ▲ {price|€5,200/m²}', 'warn');
      })
    ),
    lesson(
      'energy-label',
      'A minimum energy label for offices',
      cue('closure', 4, 'D–G offices close. Only A–C space stays in use.', offices, (a) => {
        a.set('offices', { label: 1 });
        a.set('inefficient', { gray: 1, occ: 0 });
        a.set('green', { occ: 0.82 });
        a.tag('front', 1, 'F · Closed', 'warn');
        a.tag('front', 2, 'G · Closed', 'warn');
        a.tag('front', 4, 'E · Closed', 'warn');
        a.tag('front', 6, 'D · Closed', 'warn');
      }),
      cue('compliant', 1, 'Tenants compete for A–C offices. Rents rise.', offices, (a) => {
        a.set('green', { occ: 1, ...up });
        a.tag('green', 0, 'A · Rent ▲ {rent|€270/m²}', 'good');
        a.tag('green', 1, 'C · Rent ▲ {rentC|€248/m²}', 'good');
      }),
      cue('spread', 2, 'Values reflect a green premium and a brown discount.', offices, (a) => {
        a.tag('green', 1, 'C · Premium ▲ {premium|+12%}', 'good');
        a.tag('brown', 3, 'D · Discount ▼ {discount|−26%}', 'warn');
      }),
      cue(
        'retrofit',
        3,
        'Retrofitting begins and new efficient offices rise.',
        [20, 4, -20, 34, 0.31],
        (a) => {
          a.set('brown', { scaffold: 1, gray: 0.44, grade: 1, occ: 0.21 });
          a.set('convert', { base: 0, efficient: 1, grade: 0, gray: 0, crane: 1, scaffold: 0.6, ...green });
          a.tag('brown', 1, 'Retrofit → B', 'good');
          a.tag('convert', 1, 'New · A', 'good');
        }
      )
    ),
    lesson(
      'zoning-inelastic',
      'Strict zoning and slow permits',
      cue('pressure', 1, 'Demand rises against supply elasticity of 0.10.', centre, (a) => {
        a.world({ crowd: 207 });
        a.set('offices', { occ: 1, ...up });
        a.tag('front', 1, 'Rent ▲ {rent|+24%}', 'warn');
        a.tag('front', 4, 'Elasticity  {elasticity|0.10}');
      }),
      cue('permits', 3, 'The plan boundary blocks starts. Permits queue.', works, (a) => {
        a.world({ line: 1 });
        a.set('plan', { queue: 1 });
        a.set('starts', { stop: 1 });
        a.tag('plan', 1, 'Permits · {permits|4 waiting}');
        a.tag('plan', 3, 'Outside plan', 'warn');
      }),
      cue('limited', 4, 'Only one site opens. Stock hardly grows.', works, (a) => {
        a.one('starts', 0, complete);
        a.tag('starts', 0, 'Stock ▲ {stock|+1 building}', 'good');
        a.tag('plan', 3, 'Blocked', 'warn');
      }),
      cue('gap', 2, 'Prices climb far above construction cost.', offices, (a) => {
        a.tag('front', 1, 'Price ▲ {price|€6,800/m²}', 'warn');
        a.tag('front', 5, 'Cost  {cost|€3,400/m²}');
      })
    ),

    lesson(
      'stalled-sites',
      'Why zoned land can stay empty',
      cue('zoned', 3, 'Zoning allows homes, but plots are still empty.', works, (a) => {
        a.set('plots', clear);
        a.set('plan', { zone: 1 });
        a.tag('plan', 1, 'Zoned · {capacity|4 plots}');
      }),
      cue('barriers', 3, 'Protected species and site problems delay work.', works, (a) => {
        a.set('plan', { fence: 1 });
        a.tag('plan', 0, 'Protected habitat', 'warn');
        a.tag('plan', 3, 'Site remediation', 'warn');
      }),
      cue('overpaid', 2, 'Land price exceeds residual value. The developer waits.', works, (a) => {
        a.tag('plan', 1, 'LP {landPrice|€1.2m} > LV {landValue|€0.9m}', 'warn');
      }),
      cue('release', 3, 'Owners bank land and release one plot at a time.', works, (a) => {
        a.one('plan', 0, { ...start, fence: 0 });
        a.tag('plan', 0, 'Released · 1', 'good');
        a.tag('plan', 2, 'Banked · 3', 'warn');
      })
    ),
    lesson(
      'hysteresis',
      'The lasting effects of a crisis',
      cue('crash', 2, 'Prices fall and cranes leave quickly.', works, (a) => {
        a.set('starts', { crane: 0, scaffold: 0, stop: 1, ...down });
        a.set('offices', { occ: 0.25, ...down });
        a.world({ crowd: 44 });
        a.tag('starts', 1, 'Price ▼ {price|−32%}');
        a.tag('plan', 3, 'Starts ▼ {starts|0}');
      }),
      cue('recovery', 2, 'Prices recover before the construction workforce.', offices, (a) => {
        a.set('offices', { occ: 0.9, ...up });
        a.world({ crowd: 150 });
        a.tag('front', 3, 'Price ▲ {price|€4,800/m²}', 'warn');
      }),
      cue('lag', 3, 'With workers gone, construction restarts slowly.', works, (a) => {
        a.one('starts', 0, { ...start, build: 0.49 });
        a.tag('starts', 0, 'Restart · 1 crew', 'good');
        a.tag('plan', 3, 'Workers needed', 'warn');
      }),
      cue('shortage', 1, 'A lasting shortage keeps rents high.', centre, (a) => {
        a.set('offices', { occ: 1 });
        a.tag('front', 2, 'Rent ▲ {rent|€275/m²}', 'warn');
      })
    ),
    lesson(
      'transformation',
      'From offices to homes',
      cue('empty', 1, 'Vacant offices earn little rental income.', conversion, (a) => {
        a.set('convert', { occ: 0, gray: 0.8, ...down });
        a.tag('convert', 0, 'TE HUUR / FOR RENT');
        a.tag('convert', 1, 'Vacant');
      }),
      cue('convert', 2, 'Housing value covers office value plus conversion cost.', conversion, (a) => {
        a.one('convert', 0, { base: 0, reuse: 1, scaffold: 1, gray: 0, ...green });
        a.tag('convert', 0, 'Home {home|€4k} ≥ office {office|€2.5k} + cost {cost|€1k}', 'good');
        a.tag('convert', 1, 'Alternative site');
      }),
      cue('rebuild', 3, 'The second site is demolished and rebuilt.', conversion, (a) => {
        a.one('convert', 0, { scaffold: 0 });
        a.one('convert', 1, { ...complete, base: 0, gray: 0, occ: 0 });
        a.tag('convert', 0, 'Converted', 'good');
        a.tag('convert', 1, 'Demolish + rebuild', 'course2');
      }),
      cue('move-in', 4, 'Residents move into both buildings.', conversion, (a) => {
        a.world({ crowd: 204 });
        a.set('convert', { occ: 0.98, ...green });
        a.tag('convert', 0, 'Residents ▲ {residents|+48}', 'good');
        a.tag('convert', 1, 'Occupied ▲ {occupancy|98%}', 'good');
      })
    ),
    lesson(
      'retail-agglomeration',
      'The shopping street',
      cue('footfall', 1, 'Shoppers cluster in the core. Edges are quieter.', street, (a) => {
        a.world({ core: 0.88, crowd: 194 });
        a.set('fringe', { occ: 0.48 });
        a.set('core', { occ: 1, ...green });
        a.tag('core', 1, 'Busy core', 'good');
        a.tag('fringe', 3, 'Quiet edge');
      }),
      cue('online', 1, 'Online shopping grows. Edge shops close first.', [5, 2, -7, 42, 0.27], (a) => {
        a.world({ core: 1, crowd: 104 });
        a.set('fringe', { occ: 0, gray: 0.87, ...down });
        a.tag('fringe', 2, 'TE HUUR');
        a.tag('fringe', 4, 'Closed', 'warn');
      }),
      cue('adapt', 4, 'The core survives. Edge shops become homes.', [5, 2, -7, 42, 0.27], (a) => {
        a.set('fringe', { base: 0, reuse: 1, gray: 0, occ: 0.76, ...green });
        a.tag('core', 1, 'Retail cluster', 'good');
        a.tag('fringe', 4, 'New homes', 'good');
      })
    ),
    lesson(
      'rental-sell-off',
      'Rental homes for sale',
      cue('for-sale', 2, 'Investors list rental homes one by one.', rental, (a) => {
        a.set('sell', up);
        a.tag('sell', 0, 'TE KOOP', 'warn');
        a.tag('sell', 1, 'TE KOOP', 'warn');
        a.tag('sell', 2, 'TE KOOP', 'warn');
        a.tag('sell', 3, 'TE KOOP', 'warn');
      }),
      cue('tenure', 4, 'Sales to owner-occupiers shrink the rental stock.', rental, (a) => {
        a.set('sell', { occ: 0.8, ...plain });
        a.set('keep', down);
        a.tag('sell', 0, 'Sold');
        a.tag('keep', 2, 'Rentals ▼ {stock|−4}');
      }),
      cue('remaining', 1, 'Rents rise on the remaining rental homes.', rental, (a) => {
        a.set('keep', { occ: 1, ...up });
        a.tag('keep', 1, 'Rent ▲ {rent|€1,420/mo}', 'warn');
        a.tag('keep', 3, 'Rent ▲ {change|+12%}', 'warn');
      })
    ),
    lesson(
      'flood-shock',
      'A flood reveals climate risk',
      cue('inundation', 4, 'Floodwater spreads beyond the mapped risk zone.', low, (a) => {
        a.world({ flood: 1.52 });
        a.set('known', down);
        a.set('surprise', up);
        a.tag('known', 0, 'Mapped zone');
        a.tag('surprise', 0, 'Outside zone', 'warn');
      }),
      cue('new-news', 2, 'Prices fall most where flooding was unexpected.', low, (a) => {
        a.tag('known', 0, 'Mapped ▼ {inside|−4%}');
        a.tag('surprise', 1, 'Unexpected ▼ {outside|−16%}', 'warn');
      }),
      cue('risk', 2, 'A risk premium raises cap rates and occupancy falls.', low, (a) => {
        a.world({ flood: 0.33 });
        a.set('surprise', { occ: 0.07, gray: 0.62 });
        a.set('known', { occ: 0.38 });
        a.tag('surprise', 0, 'Cap rate ▲ {yield|6.2%}', 'warn');
        a.tag('known', 1, 'Occupied ▼ {occupancy|78%}');
      })
    ),
    lesson(
      'market-clearing',
      'Long-run equilibrium',
      cue('rent', 1, 'Demand matches the space available at this rent.', town, (a) => {
        a.tag('core', 2, 'Rent  {rent|€200/m²}');
      }),
      cue('capitalise', 2, 'Capitalised rent determines the asset price.', town, (a) => {
        a.tag('front', 1, '{rent|€200} ÷ {yield|5%} = {price|€4,000}');
      }),
      cue('replace', 3, 'Construction just replaces withdrawals.', town, (a) => {
        a.tag('core', 0, 'Build = withdrawals', 'good');
      }),
      cue('balance', 4, 'Net stock change is zero. The 4Q rectangle closes.', town, (a) => {
        a.tag('core', 2, 'Δ stock = {net|0}', 'good');
      })
    ),
    lesson(
      'idle',
      'December evening',
      cue('evening', 0, 'Evening on the canal', town, () => {})
    ),
  ];

  function snapshot(s, lesson, index, numbers) {
    const view = {
      focus: lesson.steps[index].focus.slice(),
      crowd: 92,
      core: 0,
      money: 0,
      line: 0,
      flood: 0,
      loop: lesson.id === 'market-clearing' ? index + 1 : 0,
      lots: s.lots.map((lot) => ({
        base: +(lot.kind !== 'site' && lot.kind !== 'vacant'),
        reuse: 0,
        efficient: 0,
        build: lot.kind === 'site' ? 0.32 : 0,
        crane: +(lot.kind === 'site'),
        scaffold: +(lot.kind === 'site'),
        grade: lot.grade,
        occ: lot.occ,
        warm: 0,
        cool: 0,
        accent: 0,
        label: 0,
        gray: 0,
        rubble: 0,
        queue: 0,
        stop: 0,
        fence: 0,
        zone: 0,
      })),
    };
    const labels = [],
      used = new Set();
    let active = false;
    const api = {
      world: (patch) => Object.assign(view, patch),
      set: (group, patch) => s.groups[group].forEach((lot) => Object.assign(view.lots[lot.n], patch)),
      one: (group, n, patch) => Object.assign(view.lots[s.groups[group][n].n], patch),
      tag(group, n, str, tint = 'course') {
        if (!active) return;
        str = str.replace(/\{(\w+)\|([^}]+)\}/g, (_, key, fallback) => {
          used.add(key);
          return Object.hasOwn(numbers, key) ? String(numbers[key]) : fallback;
        });
        labels.push({ lot: s.groups[group][n], str, tint, alpha: 1 });
      },
    };
    for (let i = 0; i <= index; i++) {
      active = i === index;
      lesson.steps[i].run(api);
    }
    const extra = Object.entries(numbers).filter(([key]) => !used.has(key));
    if (extra.length) {
      const lot = labels[0]?.lot || s.groups.core[1];
      for (const [key, val] of extra) labels.push({ lot, str: key + '  ' + val, tint: 'course2', alpha: 1 });
    }
    const anchors = labels.map((t) => t.lot).sort((a, b) => a.x - b.x);
    const f = view.focus;
    const left = anchors[0],
      right = anchors[anchors.length - 1];
    if (left) f.push(left.x - f[0], right.x - f[0], left.z - f[2], right.z - f[2]);
    else f.push(0, 0, 0, 0);
    return { view, labels };
  }

  // Keep the current interpolated state when interrupted. Only changed lots
  // participate, and a tag retained by the next step stays in place.
  const globals = ['crowd', 'core', 'money', 'line', 'flood', 'loop'];
  function transition(s, lesson, index, numbers) {
    const target = snapshot(s, lesson, index, numbers);
    const step = lesson.steps[index],
      old = s.step,
      same = lesson === s.lesson;
    const from = s.view,
      to = target.view;
    s.lesson = lesson;
    s.index = index;
    s.step = step;
    s.numbers = numbers;
    const changes = [];
    to.lots.forEach((v, n) => {
      const keys = Object.keys(v).filter((k) => from.lots[n][k] !== v[k]);
      if (keys.length) changes.push({ n, keys });
    });
    const tags = s.labels.filter((t) => t.alpha > 0.001).map((t) => ({ ...t, initial: t.alpha, end: 0 }));
    for (const t of target.labels) {
      const match = tags.find((x) => x.lot === t.lot && x.str === t.str && x.tint === t.tint);
      if (match) match.end = 1;
      else tags.push({ ...t, initial: 0, end: 1, alpha: 0 });
    }
    const rebuild =
      lesson.id === 'transformation' && step.id === 'rebuild' && from.lots[s.groups.convert[1].n].base > 0.85;
    s.motion = {
      from,
      to,
      changes,
      tags,
      target,
      rebuild,
      elapsed: 0,
      duration: s.reduced
        ? 0.22
        : rebuild
          ? 2.85
          : step.id === 'lag'
            ? 2.8
            : step.id === 'crash'
              ? 1.55
              : same
                ? 1.92
                : 2.28,
    };
    s.view = { ...from, focus: from.focus.slice(), lots: from.lots.slice() };
    for (const { n } of changes) s.view.lots[n] = { ...from.lots[n] };
    s.labels = tags;
    if (s.reduced && old) {
      for (const canvas of [s.hud, s.renderer.domElement]) {
        if (!canvas.animate) continue;
        const alpha = s.mode === 'fullscreen' ? 1 : 0.35;
        canvas.animate([{ opacity: alpha }, { opacity: 0.02 }, { opacity: alpha }], { duration: 220 });
      }
    }
    s.dirty = true;
    wake(s);
  }

  function advance(s, dt) {
    const m = s.motion;
    if (!m) return false;
    s.dirty = true;
    const { from, to, changes, tags } = m;
    const u = clamp((m.elapsed += dt) / m.duration),
      t = s.reduced ? +(u >= 0.5) : ease(u);
    for (const k of globals) s.view[k] = mix(from[k], to[k], t);
    for (let i = 0; i < to.focus.length; i++) s.view.focus[i] = mix(from.focus[i], to.focus[i], t);
    for (const { n, keys } of changes) {
      const v = s.view.lots[n],
        a = from.lots[n],
        b = to.lots[n];
      let f = t;
      if (!s.reduced && s.lesson.id === 'rental-sell-off' && s.step.id === 'for-sale')
        f = ease((u - s.groups.sell.indexOf(s.lots[n]) * 0.16) * 2);
      for (const k of keys) v[k] = mix(a[k], b[k], f);
      if (!s.reduced && m.rebuild && n === s.groups.convert[1].n) {
        v.base = a.base * (1 - ease(u * 3.4));
        v.rubble = ease(u * 4) * (1 - ease((u - 0.35) * 4));
        v.build = ease((u - 0.39) / 0.61);
        v.crane = v.scaffold = ease((u - 0.24) * 5) * (1 - ease((u - 0.82) / 0.18));
      } else if (a.base === 1 && b.reuse === 1) {
        // A conversion retains its envelope while the façade is replaced.
        v.base = +(f < 0.5);
        v.reuse = 1 - v.base;
      } else if (a.reuse === 1 && b.base === 1) {
        v.reuse = +(f < 0.5);
        v.base = 1 - v.reuse;
      }
    }
    for (const tag of tags) {
      const stagger = s.step.id === 'for-sale' ? Math.max(0, s.groups.sell.indexOf(tag.lot)) * 0.15 : 0;
      tag.alpha = mix(
        tag.initial,
        tag.end,
        s.reduced ? t : tag.end ? ease((u - 0.21 - stagger) * 3.1) : ease(u * 3.8)
      );
    }
    if (u < 1) return false;
    s.view = to;
    s.labels = m.target.labels;
    s.motion = null;
    return true;
  }

  // 5. Public API. Import only after a detached context succeeds. A superseded
  // or failed mount must not alter either the target or the current instance.
  function dispose(s) {
    stop(s);
    for (const fn of s.cleanups) fn();
    for (const resource of s.resources) resource.dispose();
    s.scene.clear();
    s.renderer.dispose();
    if (s.renderer.getContext().getExtension('WEBGL_lose_context')) s.renderer.forceContextLoss();
    s.renderer.domElement.remove();
    s.hud.remove();
    if (s.restorePosition && s.el.style.position === 'relative') {
      if (s.position) s.el.style.setProperty('position', s.position, s.priority);
      else s.el.style.removeProperty('position');
      if (!s.hadStyle && !s.el.style.length) s.el.removeAttribute('style');
    }
  }

  async function mount(el, { mode = 'background' } = {}) {
    const token = ++generation;
    if (!(el instanceof HTMLElement) || !['background', 'fullscreen'].includes(mode)) return false;
    let gl, s;
    try {
      const canvas = document.createElement('canvas'),
        attrs = { alpha: true, antialias: true };
      gl = canvas.getContext('webgl2', attrs) || canvas.getContext('webgl', attrs);
      if (!gl) return false;
      const hadMarker = '__THREE__' in window;
      T = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
      // r160 adds a revision marker even when imported as a module.
      if (!hadMarker && window.__THREE__ === T.REVISION) delete window.__THREE__;
      if (token !== generation) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return false;
      }
      s = createCore(el, gl, mode);
      generate(s);
      s.lesson = scores[scores.length - 1];
      s.index = 0;
      s.step = s.lesson.steps[0];
      s.view = snapshot(s, s.lesson, 0, {}).view;
      resize(s);
      if (live) dispose(live);
      live = s;
      s.hadStyle = el.hasAttribute('style');
      s.priority = el.style.getPropertyPriority('position');
      s.position = el.style.position;
      s.restorePosition = getComputedStyle(el).position === 'static';
      if (s.restorePosition) el.style.setProperty('position', 'relative', s.priority);
      el.append(canvas, s.hud);
      observe(s);
      setPresentation(s, mode);
      return true;
    } catch (error) {
      if (s) dispose(s);
      else if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
      if (live === s) live = null;
      console.warn('CityStage could not start.', error);
      return false;
    }
  }

  function play(sceneId, { step = 0, numbers = {} } = {}) {
    const lesson = scores.find((item) => item.id === sceneId);
    if (!live || !lesson) return;
    const i = typeof step === 'string' ? lesson.steps.findIndex((item) => item.id === step) : step;
    if (!Number.isInteger(i) || !lesson.steps[i]) return;
    transition(live, lesson, i, { ...numbers });
  }
  function move(delta) {
    if (live && live.lesson.steps[live.index + delta])
      play(live.lesson.id, { step: live.index + delta, numbers: live.numbers });
  }

  window.CityStage = Object.freeze({
    mount,
    setMode(mode) {
      if (live && ['background', 'fullscreen'].includes(mode)) setPresentation(live, mode);
    },
    play,
    next: () => move(1),
    prev: () => move(-1),
    scenes: () =>
      scores.map(({ id, title, steps }) => ({
        id,
        title,
        steps: steps.map(({ id, label }) => ({ id, label })),
      })),
    onStep(callback) {
      if (typeof callback !== 'function') throw new TypeError('Expected a function');
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    idle: () => play('idle'),
    destroy() {
      generation++;
      if (live) dispose(live);
      live = null;
      listeners.clear();
    },
  });
})();
